const { getStore } = require("@netlify/blobs");

function getBlobStore(name) {
  const siteID = process.env.NETLIFY_SITE_ID || process.env.SITE_ID;
  const token = process.env.NETLIFY_BLOBS_TOKEN;
  if (siteID && token) {
    return getStore({ name, siteID, token });
  }
  return getStore(name);
}

const MODEL = "claude-sonnet-4-6";

exports.handler = async (event) => {
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, body: JSON.stringify({ error: "Method not allowed" }) };
  }

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return { statusCode: 500, body: JSON.stringify({ error: "Server is missing ANTHROPIC_API_KEY. Add it under Site settings → Environment variables in Netlify." }) };
  }

  let body;
  try {
    body = JSON.parse(event.body || "{}");
  } catch (e) {
    return { statusCode: 400, body: JSON.stringify({ error: "Invalid JSON body" }) };
  }

  const { filename, mimeType, dataBase64 } = body;
  if (!filename || !mimeType || !dataBase64) {
    return { statusCode: 400, body: JSON.stringify({ error: "filename, mimeType, and dataBase64 are required" }) };
  }

  const isImage = mimeType.startsWith("image/");
  const isPdf = mimeType === "application/pdf";
  if (!isImage && !isPdf) {
    return { statusCode: 400, body: JSON.stringify({ error: "Only images and PDFs are supported right now" }) };
  }

  const today = new Date().toISOString().slice(0, 10);

  const system = `You are a triage assistant for a homeschool family (Da Vinci Connect hybrid charter). You'll be shown a photo, screenshot, or PDF of something a parent just downloaded or photographed — a school flyer, a calendar notice, a permission slip, a lesson plan or curriculum page, or similar. Today's date is ${today}.

Decide which ONE category it belongs to:
- "event": something with a specific date or date range that belongs on the family calendar (no-school days, field trips, due dates, book club, etc.)
- "lesson": curriculum or lesson content that could be run as a homeschool lesson
- "reference": something worth keeping (permission slip, form, handbook page) but not a calendar event or lesson

Reply with ONLY a single JSON object, no markdown fences, no commentary, matching this shape exactly:
{
  "category": "event" | "lesson" | "reference",
  "confidence": "high" | "medium" | "low",
  "summary": "one or two plain sentences describing what this document is",
  "suggestedEvent": { "start": "YYYY-MM-DD", "end": "YYYY-MM-DD", "type": "off" | "due" | "note", "label": "short label" } or null,
  "suggestedLesson": { "subject": "ELA / Fishtank" | "History / Social Studies" | "Science" | "Math" | "Other / Cross-curricular", "who": "both" | "micah" | "aniyah", "notes": "the extracted lesson content, ready to paste into a lesson-planning tool" } or null
}
Only fill in suggestedEvent when category is "event" (otherwise null), and only fill in suggestedLesson when category is "lesson" (otherwise null). If you can't find a clear date for an event, make your best reasonable guess and lower confidence rather than leaving it blank.`;

  const contentBlock = isImage
    ? { type: "image", source: { type: "base64", media_type: mimeType, data: dataBase64 } }
    : { type: "document", source: { type: "base64", media_type: "application/pdf", data: dataBase64 } };

  let aiText;
  try {
    const resp = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01"
      },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: 1000,
        system,
        messages: [{
          role: "user",
          content: [
            contentBlock,
            { type: "text", text: `Filename: ${filename}. Classify this and extract the details as instructed.` }
          ]
        }]
      })
    });
    const data = await resp.json();
    if (!resp.ok) {
      return { statusCode: 502, body: JSON.stringify({ error: (data && data.error && data.error.message) || "Anthropic API error" }) };
    }
    aiText = (data.content || []).filter(b => b.type === "text").map(b => b.text).join("\n").trim();
  } catch (e) {
    return { statusCode: 502, body: JSON.stringify({ error: "Failed to reach the AI: " + e.message }) };
  }

  let parsed;
  try {
    const jsonMatch = aiText.match(/\{[\s\S]*\}/);
    parsed = JSON.parse(jsonMatch ? jsonMatch[0] : aiText);
  } catch (e) {
    parsed = { category: "reference", confidence: "low", summary: aiText.slice(0, 400), suggestedEvent: null, suggestedLesson: null };
  }

  const key = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${filename}`.replace(/[^a-zA-Z0-9._-]/g, "_");
  try {
    const store = getBlobStore("uploads");
    const buffer = Buffer.from(dataBase64, "base64");
    await store.set(key, buffer, { metadata: { filename, mimeType, uploadedAt: new Date().toISOString() } });
  } catch (e) {
    return { statusCode: 500, body: JSON.stringify({ error: "Analyzed the file but couldn't save it: " + e.message, analysis: parsed }) };
  }

  return { statusCode: 200, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ key, analysis: parsed }) };
};

const { getStore } = require("@netlify/blobs");

function getBlobStore(name) {
  const siteID = process.env.NETLIFY_SITE_ID || process.env.SITE_ID;
  const token = process.env.NETLIFY_BLOBS_TOKEN;
  if (siteID && token) {
    return getStore({ name, siteID, token });
  }
  return getStore(name);
}

exports.handler = async (event) => {
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, body: JSON.stringify({ error: "Method not allowed" }) };
  }

  const adminKey = process.env.ADMIN_KEY;
  if (!adminKey) {
    return { statusCode: 500, body: JSON.stringify({ error: "Server is missing ADMIN_KEY. Set it under Site settings → Environment variables in Netlify." }) };
  }

  const headers = event.headers || {};
  const providedAdminKey = headers["x-admin-key"] || headers["X-Admin-Key"];
  if (providedAdminKey !== adminKey) {
    return { statusCode: 401, body: JSON.stringify({ error: "Wrong admin key" }) };
  }

  let body;
  try {
    body = JSON.parse(event.body || "{}");
  } catch (e) {
    return { statusCode: 400, body: JSON.stringify({ error: "Invalid JSON body" }) };
  }

  if (!body || !Array.isArray(body.groups)) {
    return { statusCode: 400, body: JSON.stringify({ error: "Expected { groups: [...] }" }) };
  }

  try {
    const store = getBlobStore("bookclub");
    await store.set("portal-data", JSON.stringify(body));
    return { statusCode: 200, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ok: true }) };
  } catch (e) {
    return { statusCode: 500, body: JSON.stringify({ error: "Couldn't save the portal data: " + e.message }) };
  }
};

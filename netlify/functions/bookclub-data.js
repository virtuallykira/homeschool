const { getStore } = require("@netlify/blobs");
const crypto = require("crypto");

function getBlobStore(name) {
  const siteID = process.env.NETLIFY_SITE_ID || process.env.SITE_ID;
  const token = process.env.NETLIFY_BLOBS_TOKEN;
  if (siteID && token) {
    return getStore({ name, siteID, token });
  }
  return getStore(name);
}

function sign(secret, expiry) {
  return crypto.createHmac("sha256", secret).update(String(expiry)).digest("hex");
}

function verifyToken(secret, token) {
  if (!secret || !token) return false;
  const [expiryStr, sig] = token.split(".");
  const expiry = Number(expiryStr);
  if (!expiry || Date.now() > expiry || !sig) return false;
  const expected = sign(secret, expiry);
  try {
    return crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
  } catch (e) {
    return false;
  }
}

exports.handler = async (event) => {
  if (event.httpMethod !== "GET") {
    return { statusCode: 405, body: JSON.stringify({ error: "Method not allowed" }) };
  }

  const adminKey = process.env.ADMIN_KEY;
  const bookclubPassword = process.env.BOOKCLUB_PASSWORD;

  const headers = event.headers || {};
  const providedAdminKey = headers["x-admin-key"] || headers["X-Admin-Key"];
  const authHeader = headers["authorization"] || headers["Authorization"] || "";
  const token = authHeader.replace(/^Bearer\s+/i, "");

  const isAdmin = adminKey && providedAdminKey && providedAdminKey === adminKey;
  const isParent = verifyToken(bookclubPassword, token);

  if (!isAdmin && !isParent) {
    return { statusCode: 401, body: JSON.stringify({ error: "Not authorized" }) };
  }

  try {
    const store = getBlobStore("bookclub");
    const raw = await store.get("portal-data");
    const data = raw ? JSON.parse(raw) : { groups: [] };
    return { statusCode: 200, headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) };
  } catch (e) {
    return { statusCode: 500, body: JSON.stringify({ error: "Couldn't load the portal data: " + e.message }) };
  }
};

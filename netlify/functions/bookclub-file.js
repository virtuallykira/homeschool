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
  const adminKey = process.env.ADMIN_KEY;
  const bookclubPassword = process.env.BOOKCLUB_PASSWORD;

  const headers = event.headers || {};
  const providedAdminKey = headers["x-admin-key"] || headers["X-Admin-Key"];
  const authHeader = headers["authorization"] || headers["Authorization"] || "";
  const token = authHeader.replace(/^Bearer\s+/i, "");
  const queryToken = (event.queryStringParameters && event.queryStringParameters.token) || "";
  const queryAdminKey = (event.queryStringParameters && event.queryStringParameters.adminKey) || "";

  const isAdmin = adminKey && ((providedAdminKey && providedAdminKey === adminKey) || (queryAdminKey && queryAdminKey === adminKey));
  const isParent = verifyToken(bookclubPassword, token) || verifyToken(bookclubPassword, queryToken);

  if (!isAdmin && !isParent) {
    return { statusCode: 401, body: "Not authorized" };
  }

  const key = event.queryStringParameters && event.queryStringParameters.key;
  if (!key) {
    return { statusCode: 400, body: "Missing key" };
  }

  const store = getBlobStore("bookclub-files");
  const blob = await store.get(key, { type: "arrayBuffer" });
  if (!blob) {
    return { statusCode: 404, body: "Not found" };
  }
  const meta = await store.getMetadata(key);
  const metadata = (meta && meta.metadata) || {};

  return {
    statusCode: 200,
    headers: {
      "Content-Type": metadata.mimeType || "application/octet-stream",
      "Content-Disposition": `inline; filename="${(metadata.filename || key).replace(/"/g, "")}"`
    },
    body: Buffer.from(blob).toString("base64"),
    isBase64Encoded: true
  };
};

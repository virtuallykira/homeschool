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
  const key = event.queryStringParameters && event.queryStringParameters.key;
  if (!key) {
    return { statusCode: 400, body: "Missing key" };
  }

  const store = getBlobStore("uploads");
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

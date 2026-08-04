const { getStore } = require("@netlify/blobs");

exports.handler = async (event) => {
  const key = event.queryStringParameters && event.queryStringParameters.key;
  if (!key) {
    return { statusCode: 400, body: "Missing key" };
  }

  const store = getStore("uploads");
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

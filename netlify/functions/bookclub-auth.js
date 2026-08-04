const crypto = require("crypto");

const TTL_SECONDS = 60 * 60 * 24 * 30; // 30 days

function sign(secret, expiry) {
  return crypto.createHmac("sha256", secret).update(String(expiry)).digest("hex");
}

exports.handler = async (event) => {
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, body: JSON.stringify({ error: "Method not allowed" }) };
  }

  const secret = process.env.BOOKCLUB_PASSWORD;
  if (!secret) {
    return { statusCode: 500, body: JSON.stringify({ error: "Server is missing BOOKCLUB_PASSWORD. Set it under Site settings → Environment variables in Netlify." }) };
  }

  let body;
  try {
    body = JSON.parse(event.body || "{}");
  } catch (e) {
    return { statusCode: 400, body: JSON.stringify({ error: "Invalid JSON body" }) };
  }

  if (body.password !== secret) {
    return { statusCode: 401, body: JSON.stringify({ error: "Wrong password" }) };
  }

  const expiry = Date.now() + TTL_SECONDS * 1000;
  const token = `${expiry}.${sign(secret, expiry)}`;

  return { statusCode: 200, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token, expiry }) };
};

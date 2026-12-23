/* eslint-disable @typescript-eslint/no-require-imports */
const crypto = require("crypto");

// Authenticates calls between the Next.js server and the bot daemon. The token is derived
// from SESSION_SECRET, which both processes already load, so no extra setting is needed.
const HEADER = "x-internal-token";

function internalToken() {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("SESSION_SECRET is required and must be at least 32 characters.");
  }
  return crypto.createHmac("sha256", secret).update("internal-bridge").digest("hex");
}

function internalHeaders() {
  return { "Content-Type": "application/json", [HEADER]: internalToken() };
}

/** @param {unknown} token value of the x-internal-token header */
function isInternalToken(token) {
  const given = Buffer.from(typeof token === "string" ? token : "");
  const expected = Buffer.from(internalToken());
  return given.length === expected.length && crypto.timingSafeEqual(given, expected);
}

module.exports = { HEADER, internalHeaders, isInternalToken };

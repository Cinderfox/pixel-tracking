const crypto = require("crypto");

/**
 * Hardcoded backend password for UI & API protection.
 * Change it directly here or set ADMIN_PASSWORD in Vercel Environment Variables.
 */
const HARDCODED_PASSWORD = process.env.ADMIN_PASSWORD || "pxtrk-admin-2026";
const AUTH_SECRET = process.env.AUTH_SECRET || "pxtrk-internal-hmac-secret-2026";
const SESSION_COOKIE_NAME = "pxtrk_session";
const SESSION_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

function signPayload(payload) {
  return crypto.createHmac("sha256", AUTH_SECRET).update(payload).digest("hex");
}

function verifyPassword(input) {
  if (typeof input !== "string") return false;
  const expected = Buffer.from(HARDCODED_PASSWORD, "utf8");
  const actual = Buffer.from(input, "utf8");
  if (expected.length !== actual.length) return false;
  return crypto.timingSafeEqual(expected, actual);
}

function createSessionToken() {
  const payload = `admin:${Date.now()}`;
  const sig = signPayload(payload);
  return `${payload}.${sig}`;
}

function verifySessionToken(token) {
  if (!token || typeof token !== "string") return false;
  const lastDot = token.lastIndexOf(".");
  if (lastDot === -1) return false;

  const payload = token.slice(0, lastDot);
  const sig = token.slice(lastDot + 1);
  const expectedSig = signPayload(payload);

  const sigBuf = Buffer.from(sig, "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");
  if (sigBuf.length !== expectedBuf.length) return false;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return false;

  const parts = payload.split(":");
  const issuedAt = Number(parts[1]);
  if (!Number.isFinite(issuedAt)) return false;

  return Date.now() - issuedAt < SESSION_MAX_AGE_MS;
}

function getCookie(req, name) {
  const header = req.headers.cookie;
  if (!header) return undefined;
  const pairs = header.split(";");
  for (const pair of pairs) {
    const idx = pair.indexOf("=");
    if (idx === -1) continue;
    const key = pair.slice(0, idx).trim();
    if (key === name) {
      return decodeURIComponent(pair.slice(idx + 1).trim());
    }
  }
  return undefined;
}

function isAuthenticated(req) {
  const token = getCookie(req, SESSION_COOKIE_NAME);
  return verifySessionToken(token);
}

function requireAuth(req, res, next) {
  if (!isAuthenticated(req)) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  next();
}

module.exports = {
  HARDCODED_PASSWORD,
  SESSION_COOKIE_NAME,
  SESSION_MAX_AGE_MS,
  verifyPassword,
  createSessionToken,
  isAuthenticated,
  requireAuth,
};

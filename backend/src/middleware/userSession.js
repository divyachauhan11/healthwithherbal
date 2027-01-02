const User = require("../models/User");
const config = require("../config");
const mongoose = require("mongoose");
const { signHmac, verifyHmac } = require("../utils/crypto");
const { USER_ROLES } = require("../constants/roles");

/** `typ` claim of customer session tokens. */
const CUSTOMER_TOKEN_TYPE = "customer";

function createUserToken(userId) {
  if (config.adminSessionSecret.length < 32) {
    throw new Error(
      "Set an ADMIN_SESSION_SECRET of at least 32 characters in the backend environment first.",
    );
  }
  const payload = Buffer.from(
    JSON.stringify({
      typ: CUSTOMER_TOKEN_TYPE,
      userId: String(userId),
      exp: Date.now() + 30 * 24 * 60 * 60 * 1000,
    }),
  ).toString("base64url");
  return `${payload}.${signHmac(payload, config.adminSessionSecret)}`;
}

/**
 * Resolve the customer a bearer token belongs to.
 * @param {string|undefined} token Raw token from the Authorization header.
 * @returns {Promise<{user: object}|{error: string}>} The active customer, or
 *   the message to show when the token cannot be used.
 */
async function readCustomerSession(token) {
  const [payload, signature] = String(token || "").split(".");
  if (!payload || !signature || !verifyHmac(payload, signature, config.adminSessionSecret)) {
    return { error: "Your session is invalid. Please sign in again." };
  }
  let claims;
  try {
    claims = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
  } catch {
    return { error: "Your session is invalid. Please sign in again." };
  }
  // Admin tokens are signed with the same secret; they must not double as a
  // customer session. Tokens issued before `typ` existed carry no type.
  if (claims.typ ? claims.typ !== CUSTOMER_TOKEN_TYPE : "authVersion" in claims) {
    return { error: "Your session is invalid. Please sign in again." };
  }
  if (!claims.userId || !(claims.exp > Date.now())) {
    return { error: "Your session has expired. Please sign in again." };
  }
  const user = mongoose.isValidObjectId(claims.userId)
    ? await User.findById(claims.userId).select("_id isActive email phone role").lean()
    : null;
  if (!user?.isActive || user.role !== USER_ROLES.CUSTOMER) {
    return { error: "Your account is unavailable. Please sign in again." };
  }
  return { user };
}

const bearerToken = (req) => req.get("authorization")?.replace(/^Bearer\s+/i, "");

/** Require a signed-in customer; sets `req.user` (`_id`, `email`, `phone`, `role`). */
async function requireUserSession(req, res, next) {
  if (config.adminSessionSecret.length < 32) {
    return res
      .status(503)
      .json({ error: "User sessions are not configured on the server." });
  }
  const token = bearerToken(req);
  if (!token) {
    return res.status(401).json({ error: "Please sign in to continue." });
  }
  try {
    const session = await readCustomerSession(token);
    if (session.error) return res.status(401).json({ error: session.error });
    req.user = session.user;
    return next();
  } catch (error) {
    return next(error);
  }
}

/**
 * Set `req.user` when the request carries a valid customer session, and
 * continue as a guest otherwise. For routes that work signed out but must not
 * trust a user id sent by the client.
 */
async function optionalUserSession(req, res, next) {
  const token = bearerToken(req);
  if (!token || config.adminSessionSecret.length < 32) return next();
  try {
    const session = await readCustomerSession(token);
    if (session.user) req.user = session.user;
    return next();
  } catch (error) {
    return next(error);
  }
}

module.exports = { createUserToken, requireUserSession, optionalUserSession };

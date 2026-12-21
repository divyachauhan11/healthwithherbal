const dotenv = require("dotenv");

dotenv.config();

const env = (name, fallback = "") => (process.env[name] ?? fallback).trim();

/**
 * How many reverse proxies sit in front of the API. Express needs this to
 * read the visitor's real IP from `X-Forwarded-For`; without it every visitor
 * appears to come from the proxy and shares one rate-limit bucket.
 * @param {string} value `TRUST_PROXY`: a hop count, "true"/"false", or empty.
 * @param {boolean} production Whether NODE_ENV is production.
 * @returns {number|boolean}
 */
function parseTrustProxy(value, production) {
  if (value === "") return production ? 1 : false;
  if (value === "true") return true;
  if (value === "false") return false;
  const hops = Number(value);
  return Number.isInteger(hops) && hops >= 0 ? hops : production ? 1 : false;
}

const nodeEnv = env("NODE_ENV", "development");
const isProduction = nodeEnv === "production";

const config = {
  nodeEnv,
  isProduction,
  port: Number(env("PORT", "4000")),
  mongoUri: env("MONGODB_URI"),
  webOrigin: env("WEB_ORIGIN", "http://localhost:3000"),
  trustProxy: parseTrustProxy(env("TRUST_PROXY"), isProduction),
  // Which store this deployment is: "INR" (India) or "USD" (international).
  storeCurrency: env("STORE_CURRENCY", "INR").toUpperCase(),
  // Rupees per US dollar, used by the international store to convert amounts
  // that are kept in rupees (products without a USD price, coupons).
  inrPerUsd: Number(env("INR_PER_USD")) || 0,
  // Flat shipping fee of the international store, in USD ("" = converted
  // from the rupee international rate).
  internationalShippingUsd: env("INTERNATIONAL_SHIPPING_USD") === "" ? null : Number(env("INTERNATIONAL_SHIPPING_USD")),
  storeCacheTtlMs: Math.max(0, Number(env("STORE_CACHE_TTL_SECONDS", "60")) || 0) * 1000,
  googleClientId: env("GOOGLE_CLIENT_ID"),
  adminSessionSecret: env("ADMIN_SESSION_SECRET"),
  adminEmail: env("ADMIN_EMAIL"),
  adminPassword: process.env.ADMIN_PASSWORD || "",
  storeTimeZone: env("STORE_TIME_ZONE", "Asia/Kolkata"),
  brevoApiKey: env("BREVO_API_KEY"),
  brevoSenderEmail: env("BREVO_SENDER_EMAIL", "support@healthwithherbal.com"),
  brevoSenderName: env("BREVO_SENDER_NAME", "Health with Herbal"),
  payuKey: env("PAYU_KEY"),
  payuSalt: env("PAYU_SALT"),
  payuEnvironment: env("PAYU_ENVIRONMENT") === "production" ? "production" : "test",
  payuCallbackUrl: env("PAYU_CALLBACK_URL"),
  contactEmail: env("CONTACT_EMAIL", "healthwithherbal.sales@gmail.com"),
  cloudinaryCloudName: env("CLOUDINARY_CLOUD_NAME"),
  cloudinaryApiKey: env("CLOUDINARY_API_KEY"),
  cloudinaryApiSecret: env("CLOUDINARY_API_SECRET"),
  cloudinaryFolder: env("CLOUDINARY_FOLDER", "healthwithherbal"),
};

/** Storefront origins allowed by CORS; the first is the public site URL. */
config.webOrigins = [
  ...new Set([
    ...config.webOrigin.split(",").map((origin) => origin.trim().replace(/\/$/, "")).filter(Boolean),
    ...(isProduction
      ? []
      : [
          "http://localhost:3000",
          "http://localhost:3001",
          "http://127.0.0.1:3000",
          "http://127.0.0.1:3001",
        ]),
  ]),
];

/** Public storefront URL used in redirects and emails (no trailing slash). */
config.publicWebOrigin = config.webOrigins[0];

/**
 * Settings that must be right before the API may serve real customers.
 * @returns {string[]} One message per problem; empty when the config is valid.
 */
function findConfigProblems() {
  const problems = [];
  if (!config.mongoUri) {
    problems.push("MONGODB_URI is required. Copy .env.example to .env and configure MongoDB.");
  }
  if (!Number.isInteger(config.port) || config.port <= 0) {
    problems.push("PORT must be a positive integer.");
  }
  if (!["INR", "USD"].includes(config.storeCurrency)) {
    problems.push('STORE_CURRENCY must be "INR" (Indian store) or "USD" (international store).');
  }
  if (config.storeCurrency === "USD" && !(config.inrPerUsd > 0)) {
    problems.push("INR_PER_USD (rupees per US dollar, e.g. 85) is required when STORE_CURRENCY=USD.");
  }
  if (config.internationalShippingUsd !== null && !(config.internationalShippingUsd >= 0)) {
    problems.push("INTERNATIONAL_SHIPPING_USD must be a number, or empty.");
  }
  if (!isProduction) return problems;

  if (config.adminSessionSecret.length < 32) {
    problems.push("ADMIN_SESSION_SECRET must be at least 32 random characters (it signs every customer and admin session).");
  }
  if (!env("WEB_ORIGIN")) {
    problems.push("WEB_ORIGIN must be set to the public storefront URL, e.g. https://www.example.com.");
  } else if (config.webOrigins.some((origin) => !origin.startsWith("https://"))) {
    problems.push("WEB_ORIGIN must only list https:// origins in production.");
  }
  if (Boolean(config.payuKey) !== Boolean(config.payuSalt)) {
    problems.push("PAYU_KEY and PAYU_SALT must be set together.");
  }
  return problems;
}

/**
 * Optional integrations that are switched off because their keys are missing.
 * @returns {string[]} Human-readable notes for the startup log.
 */
function describeDisabledFeatures() {
  const notes = [];
  if (!config.payuKey || !config.payuSalt) notes.push("PayU payments are disabled (PAYU_KEY / PAYU_SALT not set).");
  if (!config.googleClientId) notes.push("Google sign-in is disabled (GOOGLE_CLIENT_ID not set).");
  if (!config.brevoApiKey) notes.push("Emails are not sent (BREVO_API_KEY not set); OTP emails are only simulated outside production.");
  if (!config.cloudinaryCloudName || !config.cloudinaryApiKey || !config.cloudinaryApiSecret) {
    notes.push("Image uploads to Cloudinary are disabled (CLOUDINARY_* not set).");
  }
  if (config.adminSessionSecret.length < 32) notes.push("Sign-in is disabled (ADMIN_SESSION_SECRET is missing or shorter than 32 characters).");
  return notes;
}

const problems = findConfigProblems();
if (problems.length) {
  throw new Error(`Invalid configuration:\n- ${problems.join("\n- ")}`);
}

config.describeDisabledFeatures = describeDisabledFeatures;

module.exports = config;

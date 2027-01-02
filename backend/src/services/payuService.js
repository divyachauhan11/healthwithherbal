const crypto = require("node:crypto");
const { fetchExternal, readJsonResponse } = require("../utils/http");

function getPayuConfig(config) {
  const production = config.payuEnvironment === "production";
  return {
    key: config.payuKey,
    salt: config.payuSalt,
    paymentUrl: production
      ? "https://secure.payu.in/_payment"
      : "https://test.payu.in/_payment",
    verifyUrl: production
      ? "https://info.payu.in/merchant/postservice.php?form=2"
      : "https://test.payu.in/merchant/postservice?form=2",
  };
}

function isPayuConfigured(config) {
  const callbackUrl = config.payuCallbackUrl || config.publicWebOrigin;
  const secureCallback = callbackUrl?.startsWith("https://");
  return Boolean(config.payuKey && config.payuSalt && callbackUrl && secureCallback);
}

function sha512(value) {
  return crypto.createHash("sha512").update(value, "utf8").digest("hex");
}

function buildPaymentRequest({ config, order, callbackUrl }) {
  if (!isPayuConfigured(config)) {
    const error = new Error("PayU payments are not configured on the server.");
    error.status = 503;
    throw error;
  }

  const credentials = getPayuConfig(config);
  const fields = {
    key: credentials.key,
    txnid: order.orderNumber,
    amount: Number(order.total).toFixed(2),
    productinfo: `Health With Herbal Order ${order.orderNumber}`,
    firstname: order.customer.firstName,
    email: order.customer.email,
    phone: order.customer.phone || "",
    surl: callbackUrl,
    furl: callbackUrl,
    udf1: "",
    udf2: "",
    udf3: "",
    udf4: "",
    udf5: "",
  };
  // A charge in another currency needs multi-currency (international
  // payments) enabled on the PayU merchant account; PayU then also requires
  // the payer's name and billing address. None of these is part of the hash.
  if (order.currency && order.currency !== "INR") {
    fields.transactionCurrency = order.currency;
    fields.lastname = order.customer.lastName || "";
    fields.address1 = String(order.customer.street || "").slice(0, 100);
    fields.city = order.customer.city || "";
    fields.state = order.customer.state || "";
    fields.country = order.customer.country || "";
    fields.zipcode = order.customer.postalCode || "";
  }
  fields.hash = sha512(
    `${fields.key}|${fields.txnid}|${fields.amount}|${fields.productinfo}|${fields.firstname}|${fields.email}|||||||||||${credentials.salt}`,
  );

  return { action: credentials.paymentUrl, fields };
}

function verifyResponseHash(payload, config) {
  const credentials = getPayuConfig(config);
  if (!credentials.salt || !payload?.hash || !payload?.status) return false;

  const reverseHash = [
    credentials.salt,
    payload.status,
    "",
    "",
    "",
    "",
    "",
    payload.udf5 || "",
    payload.udf4 || "",
    payload.udf3 || "",
    payload.udf2 || "",
    payload.udf1 || "",
    payload.email || "",
    payload.firstname || "",
    payload.productinfo || "",
    payload.amount || "",
    payload.txnid || "",
    payload.key || "",
  ].join("|");
  const additionalCharges = payload.additional_charges || payload.additionalCharges;
  const input = additionalCharges
    ? `${additionalCharges}|${reverseHash}`
    : reverseHash;
  const expected = Buffer.from(sha512(input), "hex");
  let received;
  try {
    received = Buffer.from(payload.hash, "hex");
  } catch {
    return false;
  }
  return received.length === expected.length && crypto.timingSafeEqual(received, expected);
}

/**
 * Ask PayU (`verify_payment`) what it knows about a transaction.
 * @param {string} txnid Order number sent to PayU as `txnid`.
 * @param {object} config API configuration.
 * @returns {Promise<{response: Response, data: any, details: object|null}>}
 */
async function queryTransaction(txnid, config) {
  const credentials = getPayuConfig(config);
  const command = "verify_payment";
  const hash = sha512(`${credentials.key}|${command}|${txnid}|${credentials.salt}`);
  const body = new URLSearchParams({
    key: credentials.key,
    command,
    var1: txnid,
    hash,
  });
  const response = await fetchExternal(
    credentials.verifyUrl,
    {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
    },
    { serviceName: "PayU verify_payment", timeoutMs: 10000 },
  );
  const data = await readJsonResponse(response, "PayU verify_payment");
  return { response, data, details: data?.transaction_details?.[txnid] || null };
}

async function verifyTransaction(txnid, config) {
  const { response, data, details } = await queryTransaction(txnid, config);
  if (!response.ok || Number(data?.status) !== 1) {
    throw new Error(`PayU transaction verification failed (HTTP ${response.status}).`);
  }
  return details;
}

/**
 * Like {@link verifyTransaction}, for a payment PayU may never have seen
 * (the shopper left before paying): that is reported as `null`, not an error.
 * @param {string} txnid Order number sent to PayU as `txnid`.
 * @param {object} config API configuration.
 * @returns {Promise<object|null>} PayU's transaction details, or null when it has none.
 */
async function lookupTransaction(txnid, config) {
  const { response, data, details } = await queryTransaction(txnid, config);
  if (!response.ok || !data || typeof data !== "object") {
    throw new Error(`PayU transaction lookup failed (HTTP ${response.status}).`);
  }
  if (Number(data.status) !== 1 || !details) return null;
  if (String(details.status || "").toLowerCase() === "not found") return null;
  return details;
}

module.exports = {
  buildPaymentRequest,
  getPayuConfig,
  isPayuConfigured,
  lookupTransaction,
  verifyResponseHash,
  verifyTransaction,
};

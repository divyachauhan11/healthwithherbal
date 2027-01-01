const config = require("../config");
const Order = require("../models/Order");
const { escapeHtml } = require("../utils/string");
const { sendBrevoEmail } = require("./brevoService");

/**
 * Order confirmation email: sent to the customer once, when PayU confirms
 * the payment and the order is created.
 */

/** PayU payment mode codes as the customer knows them (same labels as the storefront). */
const PAYMENT_MODE_LABELS = Object.freeze({
  CC: "Credit card",
  DC: "Debit card",
  UPI: "UPI",
  NB: "Net banking",
  CASH: "Cash card",
  WALLET: "Wallet",
  EMI: "EMI",
  CLEMI: "Cardless EMI",
  BNPL: "Buy now, pay later",
  NEFTRTGS: "NEFT/RTGS",
  QR: "QR payment",
  LR: "Pay with rewards",
});

const SHIPPING_METHOD_LABELS = Object.freeze({
  // The Indian store has one delivery option, so it is not called "standard".
  standard: config.isInternationalStore ? "Standard shipping" : "Delivery",
  priority: "Priority shipping",
  express: "Express delivery",
  international_express: "International express",
});

/**
 * A re-sent PayU notification must not email the confirmation of an order
 * that was placed long ago (for example before these emails existed).
 */
const MAX_ORDER_AGE_MS = 24 * 60 * 60 * 1000;

/** Colours of the storefront, so the email looks like the shop it came from. */
const COLOR = Object.freeze({
  page: "#f6efe0",
  card: "#fffaf0",
  brand: "#4a2413",
  brandDeep: "#211209",
  gold: "#b47a32",
  cream: "#f3e6c9",
  line: "#d8c9ae",
  ink: "#1c150f",
  muted: "#675b50",
});

const FONT = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";

/**
 * @param {number} amount
 * @param {string} [currency] Defaults to this store's currency.
 * @returns {string} e.g. "₹1,299.00" or "$12.99".
 */
function formatMoney(amount, currency = config.storeCurrency) {
  const value = Number(amount) || 0;
  try {
    return new Intl.NumberFormat(currency === "INR" ? "en-IN" : "en-US", {
      style: "currency",
      currency,
      minimumFractionDigits: 2,
    }).format(value);
  } catch {
    return `${currency} ${value.toFixed(2)}`;
  }
}

/**
 * @param {Date|string|number} [value] Defaults to now.
 * @returns {string} Date in the store's time zone, e.g. "28 Dec 2026".
 */
function formatOrderDate(value) {
  const date = value ? new Date(value) : new Date();
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: config.storeTimeZone || "Asia/Kolkata",
  }).format(Number.isNaN(date.getTime()) ? new Date() : date);
}

/**
 * Small, light version of a product photo for the email. Cloudinary photos
 * are resized on the fly; any other https URL is used as it is.
 * @param {string} url
 * @returns {string} "" when there is no usable photo.
 */
function emailImageUrl(url) {
  const value = String(url || "").trim();
  if (!/^https:\/\//i.test(value)) return "";
  return value.replace(
    /^(https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)(?!w_)/i,
    "$1w_128,h_128,c_pad,b_white,f_jpg,q_auto/",
  );
}

/**
 * @param {object} order
 * @returns {string} e.g. "Paid online · UPI".
 */
function describePayment(order) {
  const code = String(order.paymentMode || "").trim().toUpperCase();
  const label = PAYMENT_MODE_LABELS[code] || String(order.paymentMode || "").trim();
  return label ? `Paid online · ${label}` : "Paid online";
}

/**
 * Delivery address as lines, without empty parts.
 * @param {object} customer `order.customer`.
 * @returns {string[]}
 */
function addressLines(customer = {}) {
  const name = [customer.firstName, customer.lastName].filter(Boolean).join(" ").trim();
  const cityLine = [customer.city, customer.state].filter(Boolean).join(", ");
  return [
    name,
    customer.street,
    [cityLine, customer.postalCode].filter(Boolean).join(" - "),
    customer.country,
    customer.phone ? `Phone: ${customer.phone}` : "",
  ]
    .map((line) => String(line || "").trim())
    .filter(Boolean);
}

/**
 * The amounts under the item list: subtotal, discount (when there is one),
 * delivery and total.
 * @param {object} order
 * @returns {Array<{label: string, value: string, strong?: boolean}>}
 */
function totalRows(order) {
  const currency = order.currency || config.storeCurrency;
  const shipping = Number(order.shipping ?? order.shippingFee) || 0;
  const discount = Number(order.discount) || 0;
  const delivery = SHIPPING_METHOD_LABELS[order.shippingMethod] || "Delivery";
  return [
    { label: "Subtotal", value: formatMoney(order.subtotal, currency) },
    ...(discount > 0
      ? [{
          label: order.couponCode ? `Discount (${order.couponCode})` : "Discount",
          value: `- ${formatMoney(discount, currency)}`,
        }]
      : []),
    { label: delivery, value: shipping > 0 ? formatMoney(shipping, currency) : "Free" },
    { label: "Total paid", value: formatMoney(order.total, currency), strong: true },
  ];
}

/**
 * @param {object} order Order document or plain object.
 * @returns {string} HTML email body.
 */
function buildOrderConfirmationHtml(order) {
  const currency = order.currency || config.storeCurrency;
  const firstName = String(order.customer?.firstName || "").trim();
  const accountUrl = `${config.publicWebOrigin}/account`;
  const cell = `font-family: ${FONT}; color: ${COLOR.ink};`;

  const itemRows = (order.items || [])
    .map((item) => {
      const image = emailImageUrl(item.image);
      const photo = image
        ? `<img src="${escapeHtml(image)}" width="56" height="56" alt="" style="display: block; width: 56px; height: 56px; border: 1px solid ${COLOR.line}; border-radius: 8px; background-color: #ffffff;">`
        : "";
      return `
              <tr>
                <td width="56" valign="top" style="padding: 12px 0; border-bottom: 1px solid ${COLOR.line};">${photo}</td>
                <td valign="top" style="${cell} padding: 12px 12px; border-bottom: 1px solid ${COLOR.line}; font-size: 14px; line-height: 1.45;">
                  <strong style="font-weight: 600;">${escapeHtml(item.title)}</strong><br>
                  <span style="color: ${COLOR.muted}; font-size: 13px;">${escapeHtml(item.brand || "")}${item.brand ? " &middot; " : ""}Qty ${escapeHtml(item.quantity)}</span>
                </td>
                <td valign="top" align="right" style="${cell} padding: 12px 0; border-bottom: 1px solid ${COLOR.line}; font-size: 14px; white-space: nowrap;">${escapeHtml(formatMoney(item.lineTotal, currency))}</td>
              </tr>`;
    })
    .join("");

  const totals = totalRows(order)
    .map(
      (row) => `
              <tr>
                <td style="${cell} padding: ${row.strong ? "12px 0 0" : "4px 0"}; font-size: ${row.strong ? "16px" : "14px"}; ${row.strong ? `font-weight: 700; border-top: 1px solid ${COLOR.line};` : `color: ${COLOR.muted};`}">${escapeHtml(row.label)}</td>
                <td align="right" style="${cell} padding: ${row.strong ? "12px 0 0" : "4px 0"}; font-size: ${row.strong ? "16px" : "14px"}; white-space: nowrap; ${row.strong ? `font-weight: 700; border-top: 1px solid ${COLOR.line};` : ""}">${escapeHtml(row.value)}</td>
              </tr>`,
    )
    .join("");

  const address = addressLines(order.customer).map(escapeHtml).join("<br>");
  const note = String(order.orderNote || "").trim();

  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Your order ${escapeHtml(order.orderNumber)} is confirmed</title>
</head>
<body style="margin: 0; padding: 0; background-color: ${COLOR.page}; font-family: ${FONT}; color: ${COLOR.ink}; -webkit-font-smoothing: antialiased;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: ${COLOR.page}; padding: 32px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width: 580px; background-color: ${COLOR.card}; border: 1px solid ${COLOR.line}; border-radius: 12px; overflow: hidden;">

          <tr>
            <td align="center" style="background-color: ${COLOR.brand}; padding: 28px 28px 24px;">
              <div style="font-family: Georgia, 'Times New Roman', serif; font-size: 24px; color: #ffffff; letter-spacing: 0.02em;">Health with Herbal</div>
              <div style="margin-top: 6px; font-family: ${FONT}; font-size: 11px; color: ${COLOR.cream}; letter-spacing: 0.14em; text-transform: uppercase;">The art of healthy living</div>
            </td>
          </tr>

          <tr>
            <td style="padding: 30px 28px 8px;">
              <h1 style="margin: 0 0 10px; font-family: Georgia, 'Times New Roman', serif; font-size: 24px; font-weight: 400; color: ${COLOR.brand};">Thank you, your order is confirmed</h1>
              <p style="margin: 0; ${cell} font-size: 15px; line-height: 1.6; color: ${COLOR.muted};">
                ${firstName ? `Hello ${escapeHtml(firstName)}, we` : "We"} have received your payment and are getting your order ready. You can follow its progress from your account.
              </p>
            </td>
          </tr>

          <tr>
            <td style="padding: 18px 28px 0;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: ${COLOR.cream}; border-radius: 8px;">
                <tr>
                  <td style="${cell} padding: 14px 16px; font-size: 13px; line-height: 1.5; color: ${COLOR.muted};">
                    Order number<br><strong style="font-size: 15px; color: ${COLOR.ink};">${escapeHtml(order.orderNumber)}</strong>
                  </td>
                  <td align="right" style="${cell} padding: 14px 16px; font-size: 13px; line-height: 1.5; color: ${COLOR.muted};">
                    Order date<br><strong style="font-size: 15px; color: ${COLOR.ink};">${escapeHtml(formatOrderDate(order.createdAt))}</strong>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <tr>
            <td style="padding: 22px 28px 0;">
              <div style="${cell} font-size: 12px; font-weight: 700; letter-spacing: 0.1em; text-transform: uppercase; color: ${COLOR.gold};">Your items</div>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">${itemRows}
              </table>
            </td>
          </tr>

          <tr>
            <td style="padding: 14px 28px 0;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">${totals}
              </table>
            </td>
          </tr>

          <tr>
            <td style="padding: 24px 28px 0;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td valign="top" width="55%" style="${cell} padding-right: 12px; font-size: 14px; line-height: 1.6;">
                    <div style="font-size: 12px; font-weight: 700; letter-spacing: 0.1em; text-transform: uppercase; color: ${COLOR.gold}; margin-bottom: 6px;">Delivering to</div>
                    ${address}
                  </td>
                  <td valign="top" style="${cell} font-size: 14px; line-height: 1.6;">
                    <div style="font-size: 12px; font-weight: 700; letter-spacing: 0.1em; text-transform: uppercase; color: ${COLOR.gold}; margin-bottom: 6px;">Payment</div>
                    ${escapeHtml(describePayment(order))}
                  </td>
                </tr>
              </table>
            </td>
          </tr>
${note ? `
          <tr>
            <td style="padding: 18px 28px 0; ${cell} font-size: 14px; line-height: 1.6;">
              <div style="font-size: 12px; font-weight: 700; letter-spacing: 0.1em; text-transform: uppercase; color: ${COLOR.gold}; margin-bottom: 6px;">Your note</div>
              <span style="white-space: pre-wrap;">${escapeHtml(note)}</span>
            </td>
          </tr>` : ""}
          <tr>
            <td align="center" style="padding: 28px 28px 24px;">
              <a href="${escapeHtml(accountUrl)}" style="display: inline-block; background-color: ${COLOR.brand}; color: #ffffff; text-decoration: none; padding: 13px 30px; border-radius: 999px; font-family: ${FONT}; font-size: 14px; font-weight: 600; letter-spacing: 0.04em;">View your order</a>
              <p style="margin: 12px 0 0; ${cell} font-size: 12.5px; line-height: 1.5; color: ${COLOR.muted};">
                Sign in with this email address to see the order and track its delivery.
              </p>
            </td>
          </tr>

          <tr>
            <td align="center" style="padding: 22px 28px 26px; border-top: 1px solid ${COLOR.line}; ${cell} font-size: 12.5px; line-height: 1.6; color: ${COLOR.muted};">
              Questions about your order? Reply to this email${config.contactEmail ? ` or write to <a href="mailto:${escapeHtml(config.contactEmail)}" style="color: ${COLOR.brand};">${escapeHtml(config.contactEmail)}</a>` : ""}.<br>
              &copy; ${new Date().getFullYear()} Health with Herbal
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`.trim();
}

/**
 * @param {object} order Order document or plain object.
 * @returns {string} Plain-text version of the email.
 */
function buildOrderConfirmationText(order) {
  const currency = order.currency || config.storeCurrency;
  const firstName = String(order.customer?.firstName || "").trim();
  const items = (order.items || []).map(
    (item) => `- ${item.title} x ${item.quantity}: ${formatMoney(item.lineTotal, currency)}`,
  );
  const totals = totalRows(order).map((row) => `${row.label}: ${row.value}`);
  return [
    `Hello${firstName ? ` ${firstName}` : ""},`,
    "",
    "Thank you, your order is confirmed. We have received your payment and are getting your order ready. You can follow its progress from your account.",
    "",
    `Order number: ${order.orderNumber}`,
    `Order date: ${formatOrderDate(order.createdAt)}`,
    "",
    "Your items",
    ...items,
    "",
    ...totals,
    `Payment: ${describePayment(order)}`,
    "",
    "Delivering to",
    ...addressLines(order.customer),
    "",
    `View your order: ${config.publicWebOrigin}/account`,
    "",
    "Health with Herbal",
  ].join("\n");
}

/**
 * Email the confirmation of a paid order to the customer who placed it.
 * @param {object} order Order document or plain object.
 * @returns {Promise<object>} Result of {@link sendBrevoEmail}.
 */
async function sendOrderConfirmationEmail(order) {
  const toEmail = String(order.customer?.email || order.guestEmail || "").trim();
  if (!toEmail) throw new Error(`Order ${order.orderNumber} has no customer email.`);
  const toName = [order.customer?.firstName, order.customer?.lastName].filter(Boolean).join(" ").trim();
  return sendBrevoEmail({
    toEmail,
    toName,
    subject: `Your Health with Herbal order ${order.orderNumber} is confirmed`,
    htmlContent: buildOrderConfirmationHtml(order),
    textContent: buildOrderConfirmationText(order),
    // Replies reach the store's inbox, not the no-reply sender.
    replyTo: config.contactEmail ? { email: config.contactEmail, name: "Health with Herbal" } : undefined,
  });
}

/**
 * Send the confirmation email of an order at most once.
 *
 * PayU reports a payment twice (browser return and webhook), so the order is
 * first claimed in the database: only the caller that sets
 * `confirmationEmailSentAt` sends. When sending fails the claim is released,
 * so PayU's next notification tries again.
 * @param {object} order Order document.
 * @param {object} [deps] Replaceable for tests.
 * @param {object} [deps.OrderModel]
 * @param {(order: object) => Promise<unknown>} [deps.send]
 * @returns {Promise<boolean>} Whether this call sent the email.
 */
async function sendOrderConfirmationOnce(order, { OrderModel = Order, send = sendOrderConfirmationEmail } = {}) {
  const placedAt = new Date(order.createdAt || Date.now()).getTime();
  if (Date.now() - placedAt > MAX_ORDER_AGE_MS) return false;

  const claimed = await OrderModel.findOneAndUpdate(
    { _id: order._id, confirmationEmailSentAt: null },
    { $set: { confirmationEmailSentAt: new Date() } },
  )
    .select("_id")
    .lean();
  if (!claimed) return false;

  try {
    await send(order);
    return true;
  } catch (error) {
    await OrderModel.updateOne(
      { _id: order._id },
      { $set: { confirmationEmailSentAt: null } },
    ).catch(() => {});
    throw error;
  }
}

module.exports = {
  buildOrderConfirmationHtml,
  buildOrderConfirmationText,
  sendOrderConfirmationEmail,
  sendOrderConfirmationOnce,
};

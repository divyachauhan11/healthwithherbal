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

/** Return the customer-facing payment mode, falling back to the gateway name. */
export function formatPaymentMode(mode, paymentMethod) {
  const code = String(mode || "").trim().toUpperCase();
  if (code) return PAYMENT_MODE_LABELS[code] || String(mode).trim();
  return paymentMethod === "payu" ? "PayU" : "—";
}

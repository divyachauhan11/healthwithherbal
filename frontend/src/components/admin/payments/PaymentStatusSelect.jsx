/**
 * Read-only status label for a payment row.
 * @param {{payment: object}} props
 */
export function PaymentStatusSelect({ payment }) {
  const status = String(payment.status || "pending").toLowerCase();
  return <span className={`payment-status-chip ${status}`} aria-label={`Payment status: ${status}`}>{status}</span>;
}

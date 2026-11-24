import { CheckCircle2, CreditCard } from "lucide-react";
import { OrderInfoCard } from "./OrderInfoCard";

/** What a PayU (prepaid) order's customer needs to know, by payment status. */
const PAYU_PAYMENT_NOTES = {
  paid: "Paid online through PayU, so nothing is due when your order arrives.",
  failed: "The online payment through PayU was not completed for this order.",
  refunded: "Your online payment through PayU has been refunded.",
};
const PAYU_PENDING_NOTE = "Your online payment through PayU is being confirmed.";

/**
 * "Payment Method" card with the method badge and payment instructions.
 * @param {object} props
 * @param {string} [props.paymentStatus] Payment status of a prepaid order, e.g. "paid".
 */
export function OrderPaymentMethodCard({ paymentStatus }) {
  return (
    <OrderInfoCard icon={CreditCard} title="Payment Method">
      <div className="payment-type-badge">
        <CheckCircle2 size={15} color="#15803d" />
        <span>
          PayU online payment
        </span>
      </div>
      <p className="payment-instructions">
        {PAYU_PAYMENT_NOTES[paymentStatus] || PAYU_PENDING_NOTE}
      </p>
    </OrderInfoCard>
  );
}

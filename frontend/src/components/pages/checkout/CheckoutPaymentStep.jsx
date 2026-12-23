import { ArrowLeft, CreditCard } from "lucide-react";
import { CheckoutPayuOption } from "./CheckoutPayuOption";
import { CheckoutTrustBadges } from "./CheckoutTrustBadges";

/**
 * Payment step (inside the checkout form): back link, PayU option and trust badges.
 * @param {object} props
 * @param {boolean} props.payuAvailable Whether PayU is configured.
 * @param {boolean} props.submitting An order is being placed.
 * @param {() => void} props.onBack Returns to the address step.
 * @param {() => void} props.onPayWithPayu Selects PayU and submits.
 * @param {import("react").ReactNode} [props.deliveryOptions] Delivery speed choice, shown above the payment method.
 */
export function CheckoutPaymentStep({
  payuAvailable,
  submitting,
  onBack,
  onPayWithPayu,
  deliveryOptions = null,
}) {
  return (
    <>
      <button
        type="button"
        className="checkout-back-to-address"
        onClick={onBack}
      >
        <ArrowLeft size={16} aria-hidden="true" />
        Back to address
      </button>
      {deliveryOptions}
      <h3 className="checkout-section-title">
        <CreditCard size={20} />
        Payment Method
      </h3>

      <CheckoutPayuOption
        selected
        available={payuAvailable}
        submitting={submitting}
        onPayNow={onPayWithPayu}
      />

      <CheckoutTrustBadges />
    </>
  );
}

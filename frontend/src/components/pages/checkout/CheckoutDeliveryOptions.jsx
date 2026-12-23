import { Truck } from "lucide-react";
import { DOMESTIC_SHIPPING_OPTIONS } from "@/components/pages/cart/cart-utils";

/**
 * "Delivery speed" choice at checkout: standard or express delivery.
 * @param {object} props
 * @param {string} props.selectedMethod Method of the selected shipping option.
 * @param {boolean} [props.freeShipping] A free-shipping coupon is applied.
 * @param {(option: object) => void} props.onSelect Selects a shipping option.
 */
export function CheckoutDeliveryOptions({ selectedMethod, freeShipping = false, onSelect }) {
  return (
    <section className="checkout-delivery-section">
      <h3 id="checkout-delivery-title" className="checkout-section-title">
        <Truck size={20} />
        Delivery Speed
      </h3>
      <div
        className="checkout-delivery-options"
        role="radiogroup"
        aria-labelledby="checkout-delivery-title"
      >
      {DOMESTIC_SHIPPING_OPTIONS.map((option) => {
        const selected = selectedMethod === option.method;
        const price = freeShipping ? 0 : option.price;
        return (
          <button
            key={option.method}
            type="button"
            role="radio"
            aria-checked={selected}
            className={`checkout-delivery-option${selected ? " selected" : ""}`}
            onClick={() => onSelect({ ...option })}
          >
            <span
              className={`payment-radio-indicator ${selected ? "checked" : ""}`}
              aria-hidden="true"
            />
            <span className="checkout-delivery-option-copy">
              <strong>{option.name}</strong>
              <small>Delivered in {option.estimatedDays}</small>
            </span>
            <strong className="checkout-delivery-option-price">
              {price === 0 ? "FREE" : `₹${price}`}
            </strong>
          </button>
        );
      })}
      </div>
    </section>
  );
}

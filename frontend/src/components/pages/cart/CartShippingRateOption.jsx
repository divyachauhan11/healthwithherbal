import { formatPrice } from "./cart-utils";

/**
 * One estimated delivery rate: name, delivery time and charge.
 * @param {object} props
 * @param {{name: string, price: number|string, estimatedDays?: string}} props.rate Estimated rate.
 */
export function CartShippingRateOption({ rate }) {
  return (
    <div className="cart-shipping-option">
      <span className="cart-shipping-option-copy">
        <strong>{rate.name}</strong>
        <small>{rate.estimatedDays}</small>
      </span>
      <strong className="cart-shipping-option-price">
        {Number(rate.price) === 0 ? "FREE" : formatPrice(rate.price)}
      </strong>
    </div>
  );
}

import { CartShippingRateOption } from "./CartShippingRateOption";

/**
 * Delivery charge returned by the shipping estimate. There is one delivery
 * option per destination, so this is shown for information, not as a choice.
 * @param {object} props
 * @param {object[]} props.rates Estimated rates.
 */
export function CartShippingRates({ rates }) {
  return (
    <div className="cart-shipping-options">
      <p className="cart-shipping-options-title">Delivery charge</p>
      {rates.map((rate) => (
        <CartShippingRateOption key={rate.name} rate={rate} />
      ))}
    </div>
  );
}

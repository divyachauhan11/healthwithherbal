import { Truck } from "lucide-react";
import { ShippingMethodPicker } from "@/components/pages/shared/ShippingMethodPicker";

/**
 * "Shipping Method" section of checkout, shown when the store offers more
 * than one delivery option (Standard or Priority Shipping in the
 * international store).
 * @param {object} props
 * @param {object[]} props.options Delivery options of the store.
 * @param {string} props.selectedMethod `method` of the chosen option.
 * @param {(option: object) => void} props.onSelect Chooses an option.
 * @param {boolean} [props.disabled] An order is being placed.
 */
export function CheckoutShippingMethod({ options, selectedMethod, onSelect, disabled = false }) {
  return (
    <section className="checkout-shipping-method" aria-labelledby="shipping-method-title">
      <h3 className="checkout-section-title" id="shipping-method-title">
        <Truck size={20} />
        Shipping Method
      </h3>
      <ShippingMethodPicker
        name="checkout-shipping-method"
        options={options}
        selectedMethod={selectedMethod}
        onSelect={onSelect}
        disabled={disabled}
      />
      <p className="checkout-shipping-method-note">
        Orders are dispatched from India within 2 to 3 working days of payment. A mobile
        number on your delivery address is required to ship your parcel.
      </p>
    </section>
  );
}

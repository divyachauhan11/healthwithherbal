"use client";
import { money } from "@/lib/money";

/**
 * Choice between the store's delivery options (the international store's
 * Standard and Priority Shipping), as a group of radio cards showing each
 * option's delivery time and charge.
 * @param {object} props
 * @param {Array<{method: string, name: string, price: number, estimatedDays: string}>} props.options Delivery options, cheapest first.
 * @param {string} props.selectedMethod `method` of the chosen option.
 * @param {(option: object) => void} props.onSelect Chooses an option.
 * @param {string} [props.name] Name of the radio group (unique per page).
 * @param {boolean} [props.disabled] Locks the choice, e.g. while an order is being placed.
 */
export function ShippingMethodPicker({ options, selectedMethod, onSelect, name = "shipping-method", disabled = false }) {
  return (
    <div className="shipping-method-picker" role="radiogroup" aria-label="Shipping method">
      {options.map((option) => {
        const selected = option.method === selectedMethod;
        return (
          <label
            key={option.method}
            className={`shipping-method-option${selected ? " selected" : ""}`}
          >
            <input
              type="radio"
              name={name}
              value={option.method}
              checked={selected}
              disabled={disabled}
              onChange={() => onSelect(option)}
            />
            <span className="shipping-method-copy">
              <strong>{option.name}</strong>
              <small>Delivery in {option.estimatedDays}</small>
            </span>
            <b className="shipping-method-price">
              {Number(option.price) === 0 ? "FREE" : money(option.price)}
            </b>
          </label>
        );
      })}
    </div>
  );
}

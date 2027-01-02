import { Tag } from "lucide-react";
import { couponOffLabel, couponTerms } from "./cart-utils";

/**
 * "Available Offers": each coupon with its description and conditions;
 * clicking one applies it.
 * @param {object} props
 * @param {object[]} props.offers Offers from `toCouponOffers`.
 * @param {string|undefined} props.appliedCode Code of the applied coupon.
 * @param {(code: string) => void} props.onApply Applies a coupon code.
 */
export function CartCouponOffers({ offers, appliedCode, onApply }) {
  return (
    <div className="cart-available-offers-section">
      <span className="cart-offers-heading">
        Available Offers ({offers.length}):
      </span>
      <div className="cart-offers-chips-list">
        {offers.map((c) => {
          const isCurr = appliedCode === c.code;
          const terms = couponTerms(c);
          return (
            <button
              key={c.code}
              type="button"
              className={`cart-offer-chip ${isCurr ? "active" : ""}`}
              onClick={() => onApply(c.code)}
            >
              <span className="cart-offer-chip-head">
                <Tag size={12} />
                <strong>{c.code}</strong>
                <small>
                  (
                  {couponOffLabel(c, "FREE SHIP")}
                  )
                </small>
              </span>
              {c.description && (
                <span className="cart-offer-chip-desc">{c.description}</span>
              )}
              {terms.length > 0 && (
                <span className="cart-offer-chip-terms">{terms.join(" · ")}</span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

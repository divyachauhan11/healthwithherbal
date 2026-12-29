import { couponHeadline, couponTerms } from "@/components/pages/cart/cart-utils";
import { groupedMoney } from "@/lib/money";

/**
 * "Available offers": one card per store coupon with its code, what it gives,
 * the description written in the admin and its conditions. "Apply" uses it;
 * an offer the order is too small for says how much more to add.
 * @param {object} props
 * @param {object[]} props.coupons Store coupons.
 * @param {number} props.subtotal Order subtotal at selling prices.
 * @param {(code: string) => void} props.onApply Applies a coupon code.
 */
export function CheckoutCouponOffers({ coupons, subtotal = 0, onApply }) {
  return (
    <div className="checkout-coupon-suggestions">
      <span className="checkout-coupon-suggestions-label">
        Available offers
      </span>
      <ul className="checkout-coupon-offers">
        {coupons.map((c) => {
          const terms = couponTerms(c);
          const shortfall = Math.max(0, (Number(c.minOrderAmount) || 0) - subtotal);
          return (
            <li key={c._id || c.code} className="checkout-coupon-offer">
              <div className="checkout-coupon-offer-main">
                <div className="checkout-coupon-offer-head">
                  <span className="checkout-coupon-offer-code">{c.code}</span>
                  <strong>{couponHeadline(c)}</strong>
                </div>
                {c.description && (
                  <p className="checkout-coupon-offer-desc">{c.description}</p>
                )}
                {terms.length > 0 && (
                  <p className="checkout-coupon-offer-terms">{terms.join(" · ")}</p>
                )}
                {shortfall > 0 && (
                  <p className="checkout-coupon-offer-note">
                    Add {groupedMoney(Math.ceil(shortfall))} more to use this offer.
                  </p>
                )}
              </div>
              <button
                type="button"
                className="checkout-coupon-offer-apply"
                disabled={shortfall > 0}
                onClick={() => onApply(c.code)}
              >
                Apply
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

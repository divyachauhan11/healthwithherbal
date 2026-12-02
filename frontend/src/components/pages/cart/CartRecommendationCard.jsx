import { Plus } from "lucide-react";
import { cartListPrice, formatPrice } from "./cart-utils";

/**
 * Compact recommended-product card with prices and an add-to-cart button.
 * @param {object} props
 * @param {object} props.product Product to recommend.
 * @param {(id: string|number) => void} props.onAdd Adds the product to the cart.
 * @param {(id: string|number) => void} props.onOpen Opens the product page.
 */
export function CartRecommendationCard({ product, onAdd, onOpen }) {
  const orig = cartListPrice(product);
  const price = Number(product.price);

  return (
    <div className="cart-rec-card">
      <button type="button" className="cart-rec-image-link" onClick={() => onOpen?.(product.id || product._id)} aria-label={`View ${product.title}`}>
        <img src={product.image} alt="" className="cart-rec-thumb" />
      </button>
      <div className="cart-rec-info">
        <button type="button" className="cart-rec-title" title={product.title} onClick={() => onOpen?.(product.id || product._id)}>
          {product.title}
        </button>
        <div className="cart-rec-pricing">
          {orig > price && (
            <span className="cart-rec-strike">
              {formatPrice(orig)}
            </span>
          )}
          <span className="cart-rec-price">
            {formatPrice(price)}
          </span>
        </div>
      </div>
      <button
        type="button"
        className="cart-rec-add-btn"
        onClick={() =>
          onAdd(product.id || product.legacyId)
        }
        aria-label={`Add ${product.title} to cart`}
        title="Add to cart"
      >
        <Plus size={16} strokeWidth={2.6} />
      </button>
    </div>
  );
}

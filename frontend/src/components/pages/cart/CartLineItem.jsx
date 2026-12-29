import { Trash2 } from "lucide-react";
import { formatPrice } from "./cart-utils";
import { CartQuantityStepper } from "./CartQuantityStepper";

/**
 * One product row in the cart: thumbnail, name, delivery estimate, quantity
 * stepper, remove button and line prices.
 * @param {object} props
 * @param {{product: object, quantity: number, originalPrice: number, sellingPrice: number, weight: string}} props.item Line item.
 * @param {{start: string, end: string, text?: string}} props.deliveryDates Estimated delivery window (or its `text`).
 * @param {(id: string|number, change: number) => void} props.onChangeQuantity Changes the quantity by ±1.
 * @param {(id: string|number) => void} props.onRemove Removes the product from the cart.
 * @param {(id: string|number) => void} props.onOpen Opens the product page.
 */
export function CartLineItem({ item, deliveryDates, onChangeQuantity, onRemove, onOpen }) {
  const { product, quantity, originalPrice, sellingPrice, weight } = item;

  return (
    <div className="cart-product-item">
      <button type="button" className="cart-product-image-link" onClick={() => onOpen?.(product.id || product._id)} aria-label={`View ${product.title}`}>
        <img src={product.image} alt="" className="cart-product-thumb" />
      </button>

      <div className="cart-product-middle">
        <button type="button" className="cart-product-name" onClick={() => onOpen?.(product.id || product._id)}>{product.title}</button>
        <p className="cart-product-delivery">
          {deliveryDates.text ? (
            <>{weight}, {deliveryDates.text}</>
          ) : (
            <>
              {weight}, Estimated delivery between{" "}
              {deliveryDates.start} and {deliveryDates.end}. Order
              within 29 minutes.
            </>
          )}
        </p>

        <CartQuantityStepper
          quantity={quantity}
          onDecrease={() => onChangeQuantity(product.id, -1)}
          onIncrease={() => onChangeQuantity(product.id, 1)}
        />
      </div>

      <div className="cart-product-right">
        <button
          type="button"
          className="cart-trash-btn"
          onClick={() => onRemove(product.id)}
          aria-label="Remove item"
        >
          <Trash2 size={17} />
        </button>
        <div className="cart-product-prices">
          {originalPrice > sellingPrice && (
            <span className="cart-price-strike">
              {formatPrice(originalPrice * quantity)}
            </span>
          )}
          <span className="cart-price-selling">
            {formatPrice(sellingPrice * quantity)}
          </span>
        </div>
      </div>
    </div>
  );
}

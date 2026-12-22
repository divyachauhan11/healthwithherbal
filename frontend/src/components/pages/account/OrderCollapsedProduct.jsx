import { OrderItemThumbnail } from "./OrderItemThumbnail";
import { productLinkProps } from "./account-utils";

/**
 * Preview of an order's first product, shown while its card is collapsed.
 * @param {object} props
 * Clicking it opens the product page.
 * @param {object} [props.item] First order line.
 * @param {(id: string|number) => void} [props.onOpenProduct] Opens a product page.
 */
export function OrderCollapsedProduct({ item, onOpenProduct }) {
  const link = productLinkProps(item, onOpenProduct);
  return (
    <div className={link.role ? "order-collapsed-product order-product-link" : "order-collapsed-product"} {...link}>
      <OrderItemThumbnail
        item={item}
        className="order-item-img-placeholder order-collapsed-product-image"
      />
      <div className="order-collapsed-product-info">
        <strong>{item?.title || item?.product?.title || "Ordered product"}</strong>
        <span>{item?.brand || item?.product?.brand || "Health with Herbal"}</span>
        <small>Qty: {item?.quantity || 1}</small>
      </div>
    </div>
  );
}

"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { Rating } from "@/components/pages/shared/primitives";
import { isProductOutOfStock } from "@/components/pages/shared/product-utils";
import { sanitizeProductDescriptionHtml } from "./product-utils";
import { ProductDeliveryNotes } from "./ProductDeliveryNotes";
import { ProductDetailsAccordions } from "./ProductDetailsAccordions";
import { ProductFeatureList } from "./ProductFeatureList";
import { ProductPrice } from "./ProductPrice";
import { ProductPurchaseRow } from "./ProductPurchaseRow";

/**
 * Product details column: brand, title, rating, price, purchase row,
 * delivery notes, promises, the description ("About this item", opened in
 * place by "Read more" when it is long) and details disclosures. Buying comes
 * before reading, so a long description never pushes the buy button away.
 * @param {object} props
 * @param {object} props.product
 * @param {number} props.rating Average rating.
 * @param {number} props.reviewsCount
 * @param {number} props.quantity
 * @param {(quantity: number) => void} props.setQuantity
 * @param {number} props.maxAddQuantity
 * @param {boolean} props.added
 * @param {(id: string|number, quantity: number) => void} props.onAdd
 * @param {Array<string|number>} props.wished
 * @param {(id: string|number) => void} props.onWish
 * @param {object[]} [props.shippingOptions] Delivery options of the store.
 */
export function ProductSummary({
  product,
  rating,
  reviewsCount,
  quantity,
  setQuantity,
  maxAddQuantity,
  added,
  onAdd,
  wished,
  onWish,
  shippingOptions,
}) {
  const [descriptionOpen, setDescriptionOpen] = useState(false);
  // Whether the collapsed description is cut short, i.e. "Read more" has more to show.
  const [descriptionIsLong, setDescriptionIsLong] = useState(true);
  const descriptionRef = useRef(null);
  const description = product.description ||
    "A carefully selected herbal formulation inspired by the ancient science of Ayurveda. Made with plant-based ingredients to gently support your daily wellness ritual.";
  const sanitizedDescription = useMemo(
    () => sanitizeProductDescriptionHtml(description),
    [description],
  );

  useEffect(() => {
    const element = descriptionRef.current;
    if (!element || descriptionOpen) return undefined;
    const measure = () => setDescriptionIsLong(element.scrollHeight > element.clientHeight + 1);
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [sanitizedDescription, descriptionOpen]);

  return (
    <div className="detail-copy">
      <span className="eyebrow">{product.brand}</span>
      <h1>{product.title}</h1>
      <div className="detail-rating">
        <Rating value={rating} reviews={reviewsCount} />
        <span>{isProductOutOfStock(product) ? "Currently out of stock" : "In stock & ready to ship"}</span>
      </div>
      <ProductPrice product={product} />

      <ProductPurchaseRow
        product={product}
        quantity={quantity}
        setQuantity={setQuantity}
        maxAddQuantity={maxAddQuantity}
        added={added}
        onAdd={onAdd}
        wished={wished}
        onWish={onWish}
      />

      <ProductDeliveryNotes shippingOptions={shippingOptions} />

      <ProductFeatureList />

      <div className="detail-description-wrap">
        <h2 className="detail-description-title">About this item</h2>
        <div
          ref={descriptionRef}
          className={`detail-description ${descriptionOpen ? "is-expanded" : "is-collapsed"}`}
          dangerouslySetInnerHTML={{ __html: sanitizedDescription }}
        />
        {(descriptionIsLong || descriptionOpen) && (
          <button
            type="button"
            className="detail-description-toggle"
            aria-expanded={descriptionOpen}
            onClick={() => setDescriptionOpen((open) => !open)}
          >
            {descriptionOpen ? "Show less" : "Read more"}
            {descriptionOpen ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
          </button>
        )}
      </div>

      <ProductDetailsAccordions product={product} />
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { AlertTriangle, X } from "lucide-react";
import { ProductCard } from "@/components/pages/shared/primitives";
import { parseProductBadges } from "@/components/pages/shared/product-utils";
import { ProductGallery, ProductSummary, useProductGallery } from "@/components/pages/product";
import { previewWarnings } from "./product-preview-utils";

const VIEWS = [
  { id: "page", label: "Product page" },
  { id: "card", label: "Shop listing" },
];

const noop = () => {};

/**
 * Full-screen preview of an unsaved product, drawn with the storefront's own
 * components and styles: the product page (photos, price, description,
 * buttons) and the card shown in the shop. Nothing here saves or buys
 * anything. Rendered outside the admin shell so only storefront styles apply.
 * @param {object} props
 * @param {object} props.product Result of `buildPreviewProduct`.
 * @param {object} props.form Form values, for the warnings.
 * @param {() => void} props.onClose
 */
export function ProductPreview({ product, form, onClose }) {
  const [view, setView] = useState("page");
  const [quantity, setQuantity] = useState(1);
  const { galleryImages, displayedImage, setDisplayedImage } = useProductGallery(product);
  const warnings = previewWarnings(product, form);

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  if (typeof document === "undefined") return null;

  return createPortal(
    <div className="product-preview" role="dialog" aria-modal="true" aria-label="Product preview">
      <header className="product-preview-bar">
        <div>
          <strong>Preview</strong>
          <span>How customers will see this product. Not saved yet.</span>
        </div>
        <div className="product-preview-tabs" role="tablist">
          {VIEWS.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={view === item.id}
              className={view === item.id ? "is-active" : ""}
              onClick={() => setView(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
        <button type="button" className="product-preview-close" onClick={onClose}>
          <X size={16} aria-hidden="true" /> Back to editing
        </button>
      </header>

      {warnings.length > 0 && (
        <ul className="product-preview-warnings">
          {warnings.map((warning) => (
            <li key={warning}><AlertTriangle size={14} aria-hidden="true" /> {warning}</li>
          ))}
        </ul>
      )}

      <div className="product-preview-stage app-shell">
        {view === "page" ? (
          <main className="page-width product-page">
            <div className="product-detail">
              <ProductGallery
                product={product}
                badges={parseProductBadges(product.badge)}
                galleryImages={galleryImages}
                displayedImage={displayedImage}
                onSelectImage={setDisplayedImage}
              />
              <ProductSummary
                product={product}
                rating={product.rating}
                reviewsCount={product.reviews}
                quantity={quantity}
                setQuantity={setQuantity}
                maxAddQuantity={product.trackStock ? Math.max(0, product.stockQty) : Number.MAX_SAFE_INTEGER}
                added={false}
                onAdd={noop}
                wished={[]}
                onWish={noop}
              />
            </div>
          </main>
        ) : (
          <main className="page-width product-preview-cards">
            <p>In the shop and on the home page the product appears as this card.</p>
            <div className="products-grid">
              <ProductCard product={product} wished={false} added={false} onWish={noop} onAdd={noop} onOpen={() => setView("page")} onSimilar={noop} />
            </div>
          </main>
        )}
      </div>
    </div>,
    document.body,
  );
}

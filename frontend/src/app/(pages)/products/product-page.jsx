"use client";
import { parseProductBadges } from "@/components/pages/shared/product-utils";
import { ErrorNotice } from "@/components/shared/ErrorNotice";
import {
  ProductGallery,
  ProductPageSkeleton,
  ProductNotFound,
  ProductReviewsSection,
  ProductSummary,
  RelatedProductsSection,
  useProductGallery,
  useProductQuantity,
  useProductReviews,
  useRelatedProducts,
} from "@/components/pages/product";

/**
 * Product detail page: gallery, purchase details, reviews and related products.
 * @param {object} props
 * @param {object|null} props.product Product to show; null renders "Product not found".
 * @param {boolean} [props.loading] The product is not known yet and is being loaded.
 * @param {string} [props.error] Why it could not be loaded (shown with a retry button).
 * @param {() => void} [props.onRetry]
 * @param {(id: string|number, quantity?: number) => void} props.onAdd
 * @param {Array<string|number>} props.wished
 * @param {(id: string|number) => void} props.onWish
 * @param {boolean} props.added Whether the product is already in the bag.
 * @param {Array<string|number>} props.cart
 * @param {(id: string|number) => void} props.openProduct
 * @param {(view: string) => void} [props.openCatalog]
 * @param {Array<object>} [props.products]
 * @param {Array<object>} [props.reviews] Reviews from the store data.
 * @param {object[]} [props.shippingOptions] Delivery options of the store.
 */
export function ProductPage({
  product,
  registerProducts,
  loading,
  error,
  onRetry,
  onAdd,
  wished,
  onWish,
  added,
  cart,
  openProduct,
  openCatalog,
  products = [],
  reviews = [],
  shippingOptions,
}) {
  const { quantity, setQuantity, maxAddQuantity } = useProductQuantity({ product, cart });
  const { galleryImages, displayedImage, setDisplayedImage } = useProductGallery(product);
  const related = useRelatedProducts(product, products, registerProducts);
  const { productReviews, realReviewsCount, realRating } = useProductReviews({ product, reviews });

  if (loading) {
    return (
      <main className="page-width product-page" role="status" aria-busy="true">
        <ProductPageSkeleton />
      </main>
    );
  }
  if (error) {
    return (
      <main className="page-width product-page">
        <ErrorNotice
          title="We couldn’t load this product"
          message={error}
          onRetry={onRetry}
          secondaryLabel="Browse all products"
          onSecondary={() => openCatalog?.("All Products")}
        />
      </main>
    );
  }

  if (!product) {
    return (
      <main className="page-width product-page" style={{ padding: "80px 20px", textAlign: "center" }}>
        <ProductNotFound onBrowse={openCatalog ? () => openCatalog("All Products") : undefined} />
      </main>
    );
  }

  return (
    <main className="page-width product-page fade-in">
      <div className="breadcrumbs"></div>
      <div className="product-detail">
        <ProductGallery
          product={product}
          badges={parseProductBadges(product?.badge)}
          galleryImages={galleryImages}
          displayedImage={displayedImage}
          onSelectImage={setDisplayedImage}
        />

        <ProductSummary
          product={product}
          rating={realRating}
          reviewsCount={realReviewsCount}
          quantity={quantity}
          setQuantity={setQuantity}
          maxAddQuantity={maxAddQuantity}
          added={added}
          onAdd={onAdd}
          wished={wished}
          onWish={onWish}
          shippingOptions={shippingOptions}
        />
      </div>

      <ProductReviewsSection
        product={product}
        reviews={productReviews}
        rating={realRating}
        reviewsCount={realReviewsCount}
      />

      <RelatedProductsSection
        product={product}
        products={related.items}
        loading={related.loading}
        wished={wished}
        cart={cart}
        onWish={onWish}
        onAdd={onAdd}
        openProduct={openProduct}
        openCatalog={openCatalog}
      />
    </main>
  );
}

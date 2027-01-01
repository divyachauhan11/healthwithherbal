"use client";
import { ProductGridSkeleton, SkeletonBlock } from "@/components/shared/Skeleton";
import {
  BestsellersSection,
  BrandsSliderSection,
  ConcernsSection,
  FeaturedCategories,
  HerbalShelfSection,
  HomeHero,
  NewLaunchesSection,
  StorySection,
  TrustStrip,
  WhyHealthWithHerbal,
  useHomeProducts,
} from "@/components/pages/sections/home";

/** Placeholder for a home product row (heading and four cards). */
function HomeProductsSkeleton({ soft = false }) {
  return (
    <section className={soft ? "section soft-section" : "section"}>
      <div className="page-width home-skeleton-section">
        <SkeletonBlock width="min(320px, 70%)" height={30} />
        <SkeletonBlock width="min(440px, 90%)" height={16} />
        <ProductGridSkeleton count={4} />
      </div>
    </section>
  );
}

/**
 * Storefront home page, assembled from the home sections.
 * @param {object} props
 * @param {(view: string, searchTerm?: string) => void} props.openCatalog
 * @param {(page: string) => void} props.openContent
 * @param {(id: string|number) => void} props.onAdd
 * @param {Array<string|number>} props.cart
 * @param {Array<string|number>} props.wished
 * @param {(id: string|number) => void} props.onWish
 * @param {(id: string|number) => void} props.openProduct
 * @param {Array<object>} [props.products]
 * @param {boolean} [props.loading] Store data is still loading and there are no products to show.
 * @param {Array<object>} [props.categories]
 * @param {Array<object>} [props.navigationCategories]
 * @param {Array<string>} [props.featuredCategoryIds]
 * @param {Array<object>} [props.brands]
 * @param {object[]} [props.shippingOptions] Delivery options of the store.
 */
export function HomePage({
  openCatalog,
  openContent,
  onAdd,
  cart,
  wished,
  onWish,
  openProduct,
  products = [],
  loading = false,
  homeProducts = {},
  categories = [],
  navigationCategories = [],
  featuredCategoryIds = [],
  brands = [],
  shippingOptions,
}) {
  const {
    shelf,
    setShelf,
    shelfTabs,
    shelfProducts,
    bestsellerProducts,
    featuredCategories,
    displayedConcerns,
  } = useHomeProducts({ products, categories, navigationCategories, featuredCategoryIds, homeProducts });
  const productActions = { wished, cart, onWish, onAdd, openProduct, openCatalog };

  return (
    <main>
      <HomeHero openCatalog={openCatalog} openContent={openContent} />

      <TrustStrip shippingOptions={shippingOptions} />

      {loading ? (
        // Store data has not arrived yet: hold the shape of the product rows.
        <>
          <HomeProductsSkeleton />
          <HomeProductsSkeleton soft />
        </>
      ) : (
        <>
          <FeaturedCategories categories={featuredCategories} openCatalog={openCatalog} />

          <BestsellersSection products={bestsellerProducts} {...productActions} />
        </>
      )}

      {/* NEW LAUNCHES SECTION */}
      <NewLaunchesSection
        onAdd={onAdd}
        onWish={onWish}
        wished={wished}
        cart={cart}
        openProduct={openProduct}
        openCatalog={openCatalog}
        products={homeProducts.latest || products}
      />

      {/* SUPPORT FOR THE WAY YOU FEEL */}
      {displayedConcerns.length > 0 && (
        <ConcernsSection concerns={displayedConcerns} openCatalog={openCatalog} />
      )}

      <StorySection openContent={openContent} />

      <HerbalShelfSection
        shelf={shelf}
        tabs={shelfTabs}
        onShelfChange={setShelf}
        products={shelfProducts}
        {...productActions}
      />

      {/* Brands We Trust Section */}
      <BrandsSliderSection openCatalog={openCatalog} brands={brands} />

      {/* Why Health with Herbal Section */}
      <WhyHealthWithHerbal />
    </main>
  );
}

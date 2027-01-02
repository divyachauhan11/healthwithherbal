"use client";

import { useEffect, useState } from "react";
import { CatalogHeading } from "@/components/pages/shared/CatalogHeading";
import { ErrorNotice } from "@/components/shared/ErrorNotice";
import { ProductGridSkeleton } from "@/components/shared/Skeleton";
import { ProductGrid } from "@/components/pages/shared/ProductGrid";
import {
  FacetDirectory,
  ProductPagination,
  ShopEmptyState,
  ShopFilters,
  ShopResultsToolbar,
  useShopCatalog,
  useShopFilters,
} from "@/components/pages/shop";

const shopProductId = (product) => product.id || product._id;

/**
 * Catalogue page: heading, brand/concern facets, filter sidebar (search,
 * price slider, category / concern / brand), results
 * toolbar and the filtered product grid.
 * @param {object} props
 * @param {Array<string|number>} props.wished
 * @param {Array<string|number>} props.cart
 * @param {(id: string|number) => void} props.onWish
 * @param {(id: string|number) => void} props.onAdd
 * @param {(id: string|number) => void} props.openProduct
 * @param {string} [props.view] Catalogue view ("All Products", "Brands", "Shop by Concern" or a category/brand).
 * @param {string} [props.initialTerm] Initial search text.
 * @param {(view: string) => void} [props.openCatalog]
 * @param {Array<object>} [props.products]
 * @param {Array<object>} [props.categories]
 * @param {Array<object>} [props.navigationCategories]
 * @param {Array<object>} [props.brands]
 */
export function ShopPage({
  wished,
  cart,
  onWish,
  onAdd,
  openProduct,
  view,
  initialTerm,
  openCatalog,
  registerProducts,
  categories: categoriesProp = [],
  navigationCategories = [],
  brands: brandsProp = [],
}) {
  const filters = useShopFilters({ view, initialTerm, navigationCategories, categories: categoriesProp, brands: brandsProp });
  const [pagination, setPagination] = useState({ query: "", page: 1 });
  const [filtersOpen, setFiltersOpen] = useState(false);
  const currentPage = pagination.query === filters.query ? pagination.page : 1;
  const catalog = useShopCatalog({ query: filters.query, page: currentPage, registerProducts });
  const setPage = (page) => setPagination({ query: filters.query, page });
  const visibleProducts = catalog.items;
  const totalPages = Math.max(1, catalog.pages);
  useEffect(() => {
    if (!catalog.loading && !catalog.refreshing && currentPage > totalPages) {
      setPagination({ query: filters.query, page: totalPages });
    }
  }, [catalog.loading, catalog.refreshing, currentPage, totalPages, filters.query]);

  return (
    <main className="shop-page page-width">
      <CatalogHeading
        eyebrow={filters.content.eyebrow}
        title={filters.content.title}
        copy={filters.content.copy}
      >
        {catalog.total} products
      </CatalogHeading>

      {/* Top Brands Directory Pills */}
      {view === "Brands" && (
        <FacetDirectory
          className="brand-directory"
          options={filters.facetBrands}
          selected={filters.selectedFacet}
          onSelect={filters.selectBrandFacet}
        />
      )}

      {/* Top Concerns Directory Pills */}
      {view === "Shop by Concern" && (
        <FacetDirectory
          className="brand-directory concern-directory"
          options={filters.facetConcerns}
          selected={filters.selectedFacet}
          onSelect={filters.selectConcernFacet}
        />
      )}

      <div className="shop-layout">
        <ShopFilters
          term={filters.term}
          onTermChange={filters.setTerm}
          onClearAll={filters.clearAllFilters}
          hasActiveFilters={filters.hasActiveFilters}
          priceBounds={filters.priceBounds}
          price={filters.price}
          onPriceChange={filters.setPrice}
          open={filtersOpen}
          onClose={() => setFiltersOpen(false)}
          resultCount={catalog.total}
          categoryOptions={filters.activeAyurvedicSubs}
          concernOptions={filters.activeConcernSubs}
          brandOptions={filters.activeBrands}
          filterCounts={filters.filterCounts}
          selectedCategories={filters.selectedCategories}
          selectedConcerns={filters.selectedConcerns}
          selectedBrands={filters.selectedBrands}
          onToggleCategory={filters.toggleCategory}
          onToggleConcern={filters.toggleConcern}
          onToggleBrand={filters.toggleBrand}
        />

        <section className="shop-results">
          <ShopResultsToolbar
            label={filters.activeFilterLabel}
            chips={filters.activeChips}
            showClear={filters.hasActiveFilters}
            onClear={filters.clearAllFilters}
            onOpenFilters={() => setFiltersOpen(true)}
            sort={filters.sort}
            onSortChange={filters.setSort}
          />

          {catalog.loading && <ProductGridSkeleton className="shop-products" count={8} />}
          {catalog.error && (
            <ErrorNotice
              title="We couldn’t load the products"
              message={catalog.error}
              onRetry={catalog.retry}
            />
          )}
          {!catalog.loading && !catalog.error && <ProductGrid
            className={catalog.refreshing ? "shop-products is-refreshing" : "shop-products fade-in"}
            products={visibleProducts}
            getId={shopProductId}
            wished={wished}
            cart={cart}
            onWish={onWish}
            onAdd={onAdd}
            openProduct={openProduct}
            openCatalog={openCatalog}
          >
            {!visibleProducts.length && !catalog.refreshing && (
              <ShopEmptyState onReset={filters.clearAllFilters} />
            )}
          </ProductGrid>}
          {!catalog.loading && !catalog.error && <ProductPagination
            page={currentPage}
            totalPages={totalPages}
            onPageChange={setPage}
          />}
        </section>
      </div>
    </main>
  );
}

export default ShopPage;

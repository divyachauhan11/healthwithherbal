"use client";
import { useMemo, useState } from "react";
import {
  buildShopQuery,
  buildShopViewQuery,
  getCategoryViewNames,
  getInitialShopFilters,
  getBrandOptions,
  getConcernOptions,
  getFormCategoryOptions,
  getShopHeading,
  formatShopPrice,
  getPriceBounds,
  normalizePriceRange,
  toggleListValue,
} from "./shop-utils";
import { useShopFacets } from "./useShopFacets";

/**
 * Options that have at least one product, plus any that are checked.
 * @param {string[]} options
 * @param {Record<string, number>} counts Product counts keyed by lower-cased option.
 * @param {string[]} selected Checked options.
 * @returns {string[]}
 */
const withMatches = (options, counts, selected) =>
  options.filter((option) => counts[option.toLowerCase().trim()] > 0 || selected.includes(option));

/**
 * Owns the shop's search, facet, checkbox filters, price range and sort order, and derives
 * the filter options and the query sent to the backend.
 * @param {object} options
 * @param {string} [options.view] Catalogue view ("All Products", "Brands", "Shop by Concern" or a category/brand).
 * @param {string} [options.initialTerm] Initial search text.
 * @param {Array<object>} options.products
 * @param {Array<object>} options.categories
 * @param {Array<object>} options.brands
 * @returns {object} Filter state, setters/toggles, `content` (heading copy),
 *   options (`activeBrands`, `activeAyurvedicSubs`, `activeConcernSubs`),
 *   `filterCounts`, `filtered`, `sorted`, `activeFilterLabel` and `hasActiveFilters`.
 */
export function useShopFilters({ view, initialTerm, categories, brands, navigationCategories = [] }) {
  const [sort, setSort] = useState("Featured");
  const [term, setTerm] = useState(() => getInitialShopFilters(view, initialTerm).term);
  const [selectedCategories, setSelectedCategories] = useState([]);
  const [selectedConcerns, setSelectedConcerns] = useState(() =>
    view === "Shop by Concern" && initialTerm ? [initialTerm] : []);
  const [selectedBrands, setSelectedBrands] = useState(() =>
    view === "Brands" && initialTerm ? [initialTerm] : []);
  const [priceRange, setPriceRange] = useState({ min: null, max: null });
  // Directory pills and checkboxes share one selection, so they cannot
  // silently apply conflicting filters for the same field.
  const selectedFacet = view === "Brands" && selectedBrands.length === 1
    ? selectedBrands[0]
    : view === "Shop by Concern" && selectedConcerns.length === 1
      ? selectedConcerns[0]
      : "";

  const allBrands = useMemo(() => getBrandOptions(brands), [brands]);
  // Form / Product Category from backend (type === "form" or untyped)
  const allCategories = useMemo(() => getFormCategoryOptions(categories), [categories]);
  // Health Concerns from backend (type === "concern")
  const activeConcernSubs = useMemo(() => getConcernOptions(categories), [categories]);

  const content = useMemo(() => getShopHeading(view), [view]);
  const categoryViewNames = useMemo(
    () => getCategoryViewNames(view, navigationCategories),
    [view, navigationCategories],
  );

  // Counts of the current view (a category, a brand, a picked facet), before
  // the sidebar filters and search. Once they are known, the sidebar offers
  // only categories and brands that have products in this view, so a filter
  // cannot lead to an empty page; a checked option stays listed so it can be
  // unchecked. Concerns are matched by text on the server and are not counted.
  // The picked brand / concern pill is one of those sidebar selections, so it
  // is not part of the view either.
  const viewQuery = buildShopViewQuery({ view, categoryViewNames });
  const facets = useShopFacets(viewQuery);
  const activeBrands = useMemo(
    () => (facets.ready ? withMatches(allBrands, facets.counts.brandMap, selectedBrands) : allBrands),
    [facets.ready, facets.counts, allBrands, selectedBrands],
  );
  const activeAyurvedicSubs = useMemo(
    () =>
      facets.ready
        ? withMatches(allCategories, facets.counts.catMap, selectedCategories)
        : allCategories,
    [facets.ready, facets.counts, allCategories, selectedCategories],
  );

  // Price slider: its ends are the cheapest and dearest product of the view.
  const priceBounds = useMemo(() => getPriceBounds(facets.counts.price), [facets.counts.price]);
  const price = normalizePriceRange(priceRange, priceBounds);
  const setPrice = (next) => setPriceRange(normalizePriceRange(next, priceBounds));

  const query = buildShopQuery({
    view, term, selectedFacet, sort, categoryViewNames,
    selectedCategories, selectedBrands, selectedConcerns,
    minPrice: price.min, maxPrice: price.max,
  });

  const toggleCategory = (cat) => {
    setSelectedCategories((prev) => toggleListValue(prev, cat));
  };
  const toggleConcern = (con) => {
    setSelectedConcerns((prev) => toggleListValue(prev, con));
  };
  const toggleBrand = (b) => {
    setSelectedBrands((prev) => toggleListValue(prev, b));
  };

  const selectBrandFacet = (brand) => {
    setSelectedBrands([brand]);
    setTerm("");
  };
  const selectConcernFacet = (concern) => {
    setSelectedConcerns([concern]);
    setTerm("");
  };

  const clearAllFilters = () => {
    setTerm("");
    setSelectedCategories([]);
    setSelectedConcerns([]);
    setSelectedBrands([]);
    setPriceRange({ min: null, max: null });
  };

  // One removable chip per applied filter, shown above the results.
  const hasPrice = price.min !== null || price.max !== null;
  const activeChips = [
    ...(term.trim() ? [{ key: "term", label: `“${term.trim()}”`, onRemove: () => setTerm("") }] : []),
    ...selectedCategories.map((value) => ({ key: `category:${value}`, label: value, onRemove: () => toggleCategory(value) })),
    ...selectedConcerns.map((value) => ({ key: `concern:${value}`, label: value, onRemove: () => toggleConcern(value) })),
    ...selectedBrands.map((value) => ({ key: `brand:${value}`, label: value, onRemove: () => toggleBrand(value) })),
    ...(hasPrice && priceBounds
      ? [{
        key: "price",
        label: `${formatShopPrice(price.min ?? priceBounds.min)} – ${formatShopPrice(price.max ?? priceBounds.max)}`,
        onRemove: () => setPriceRange({ min: null, max: null }),
      }]
      : []),
  ];

  return {
    sort,
    setSort,
    term,
    setTerm,
    selectedFacet,
    selectedCategories,
    selectedConcerns,
    selectedBrands,
    activeBrands,
    activeAyurvedicSubs,
    activeConcernSubs,
    // Brand / concern pills above the results list every option of the store.
    facetBrands: allBrands,
    facetConcerns: activeConcernSubs,
    filterCounts: facets.counts,
    priceBounds,
    price,
    setPrice,
    activeChips,
    query,
    content,
    activeFilterLabel: term ? `Search: ${term}` : selectedFacet || content.title,
    hasActiveFilters: Boolean(
      term ||
      selectedFacet ||
      selectedCategories.length > 0 ||
      selectedConcerns.length > 0 ||
      selectedBrands.length > 0 ||
      hasPrice,
    ),
    toggleCategory,
    toggleConcern,
    toggleBrand,
    selectBrandFacet,
    selectConcernFacet,
    clearAllFilters,
  };
}

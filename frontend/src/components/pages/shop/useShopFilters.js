"use client";
import { useMemo, useState } from "react";
import {
  countFilterMatches,
  filterShopProducts,
  getCategoryViewNames,
  getBrandOptions,
  getConcernOptions,
  getFormCategoryOptions,
  getShopHeading,
  sortShopProducts,
  toggleListValue,
} from "./shop-utils";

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
 * Owns the shop's search, facet, checkbox filters and sort order, and derives
 * the filter options, their counts and the filtered, sorted products.
 * @param {object} options
 * @param {string} [options.view] Catalogue view ("All Products", "Brands", "Shop by Concern" or a category/brand).
 * @param {string} [options.initialTerm] Initial search text.
 * @param {Array<object>} options.products
 * @param {Array<object>} options.categories
 * @param {Array<object>} options.brands
 * @returns {object} Filter state, setters/toggles, `content` (heading copy),
 *   sidebar options with at least one match in the view (`activeBrands`,
 *   `activeAyurvedicSubs`, `activeConcernSubs`), all facet pills
 *   (`facetBrands`, `facetConcerns`),
 *   `filterCounts`, `filtered`, `sorted`, `activeFilterLabel` and `hasActiveFilters`.
 */
export function useShopFilters({ view, initialTerm, products, categories, brands, navigationCategories = [] }) {
  const [sort, setSort] = useState("Featured");
  const [term, setTerm] = useState(initialTerm || "");
  const [selectedFacet, setSelectedFacet] = useState("");
  const [selectedCategories, setSelectedCategories] = useState([]);
  const [selectedConcerns, setSelectedConcerns] = useState([]);
  const [selectedBrands, setSelectedBrands] = useState([]);

  const content = useMemo(() => getShopHeading(view), [view]);
  const categoryViewNames = useMemo(
    () => getCategoryViewNames(view, navigationCategories),
    [view, navigationCategories],
  );

  // Products of the current view (a category, a brand, a picked facet) before
  // the sidebar filters and search are applied. The sidebar is built from
  // these, so its counts match what a filter can return here and an option
  // that would lead to an empty page is not offered.
  const viewProducts = useMemo(
    () =>
      filterShopProducts(products, {
        view,
        categoryViewNames,
        selectedFacet,
        selectedCategories: [],
        selectedConcerns: [],
        selectedBrands: [],
        term: "",
      }),
    [products, view, categoryViewNames, selectedFacet],
  );

  const allBrands = useMemo(() => getBrandOptions(brands), [brands]);
  const allCategories = useMemo(() => getFormCategoryOptions(categories), [categories]);
  // Health concerns (categories of type "concern")
  const allConcerns = useMemo(() => getConcernOptions(categories), [categories]);

  const filterCounts = useMemo(
    () => countFilterMatches(viewProducts, allConcerns),
    [viewProducts, allConcerns],
  );

  // Options that match at least one product of the view; a checked option
  // stays listed so it can always be unchecked.
  const activeBrands = useMemo(
    () => withMatches(allBrands, filterCounts.brandMap, selectedBrands),
    [allBrands, filterCounts, selectedBrands],
  );
  const activeAyurvedicSubs = useMemo(
    () => withMatches(allCategories, filterCounts.catMap, selectedCategories),
    [allCategories, filterCounts, selectedCategories],
  );
  const activeConcernSubs = useMemo(
    () => withMatches(allConcerns, filterCounts.concernMap, selectedConcerns),
    [allConcerns, filterCounts, selectedConcerns],
  );

  const filtered = filterShopProducts(products, {
    view,
    categoryViewNames,
    selectedFacet,
    selectedCategories,
    selectedConcerns,
    selectedBrands,
    term,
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
    setSelectedFacet(brand);
    setTerm(brand);
  };
  const selectConcernFacet = (concern) => {
    setSelectedFacet(concern);
    setTerm("");
  };

  const clearAllFilters = () => {
    setTerm("");
    setSelectedFacet("");
    setSelectedCategories([]);
    setSelectedConcerns([]);
    setSelectedBrands([]);
  };

  const sorted = sortShopProducts(filtered, sort);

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
    facetConcerns: allConcerns,
    filterCounts,
    content,
    filtered,
    sorted,
    activeFilterLabel: term ? `Search: ${term}` : selectedFacet || content.title,
    hasActiveFilters: Boolean(
      term ||
      selectedFacet ||
      selectedCategories.length > 0 ||
      selectedConcerns.length > 0 ||
      selectedBrands.length > 0,
    ),
    toggleCategory,
    toggleConcern,
    toggleBrand,
    selectBrandFacet,
    selectConcernFacet,
    clearAllFilters,
  };
}

"use client";
import { useMemo, useState } from "react";
import {
  getBestsellers,
  getConcernNames,
  getFeaturedCategories,
  getShelfProducts,
  SHELF_TABS,
} from "./home-utils";

/**
 * Owns the home page's selected herbal-shelf tab and derives the products and
 * categories each home section shows.
 * @param {object} options
 * @param {Array<object>} options.products
 * @param {Array<object>} options.categories
 * @param {Array<object>} options.navigationCategories
 * @param {Array<string>} options.featuredCategoryIds
 * @returns {{
 *   shelf: string, setShelf: Function, shelfTabs: string[], shelfProducts: Array<object>,
 *   bestsellerProducts: Array<object>, featuredCategories: Array<object>,
 *   displayedConcerns: string[],
 * }}
 */
export function useHomeProducts({
  products,
  categories,
  navigationCategories,
  featuredCategoryIds,
  homeProducts = {},
}) {
  const [selectedShelf, setShelf] = useState("Latest");

  const displayedConcerns = getConcernNames(categories);
  const featuredCategories = getFeaturedCategories(
    navigationCategories,
    featuredCategoryIds,
  );

  // High rating products in decreasing order for Our Bestsellers
  const bestsellerProducts = useMemo(
    () => getBestsellers(homeProducts.topRated || products),
    [products, homeProducts.topRated],
  );

  // Each tab is served its own list by the API (`homeProducts`); the loaded
  // products are the fallback while that list is missing (older cached data).
  const shelfSources = useMemo(
    () => ({
      Latest: homeProducts.latest || products,
      "Top rated": homeProducts.topRated || products,
      Featured: homeProducts.featured || products,
    }),
    [homeProducts.latest, homeProducts.topRated, homeProducts.featured, products],
  );
  // Tabs with nothing to show are hidden (no rated products yet, nothing
  // badged "Featured"); if the selected tab disappears, fall back to the
  // first available one.
  const shelfTabs = useMemo(
    () => SHELF_TABS.filter((tab) => getShelfProducts(shelfSources[tab], tab).length > 0),
    [shelfSources],
  );
  const shelf = shelfTabs.includes(selectedShelf) ? selectedShelf : shelfTabs[0] || "Latest";
  const shelfProducts = useMemo(
    () => getShelfProducts(shelfSources[shelf] || products, shelf),
    [shelfSources, products, shelf],
  );

  return {
    shelf,
    setShelf,
    shelfTabs,
    shelfProducts,
    bestsellerProducts,
    featuredCategories,
    displayedConcerns,
  };
}

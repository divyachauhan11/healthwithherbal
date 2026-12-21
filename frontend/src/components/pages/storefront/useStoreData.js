"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { fetchProductsByIds, fetchStoreInit } from "@/lib/api";
import { getCachedStoreData, saveCachedStoreData } from "@/lib/session";
import { STORE_CURRENCY } from "@/lib/money";
import { applyShippingConfig } from "@/lib/store-market";
import { mergeProductCache } from "@/lib/product-cache";
import { normalizeStoreData } from "./storefront-utils";

/**
 * The frontend build and the API must be the same store. A mismatch would
 * show prices under the wrong currency symbol, so it is reported loudly.
 * @param {{currency?: string}} [store] `store` block of `/store/init`.
 */
function warnOnStoreMismatch(store) {
  if (store?.currency && store.currency !== STORE_CURRENCY) {
    console.error(
      `Store mismatch: this site was built for ${STORE_CURRENCY} (NEXT_PUBLIC_STORE_CURRENCY) but the API serves ${store.currency} (STORE_CURRENCY). Prices are shown with the wrong currency.`,
    );
  }
}

/**
 * Owns the storefront catalogue from `/store/init`. On mount it shows the
 * cached copy (if any), then replaces it with the fresh response and caches it.
 * @returns {{
 *   products: Array<object>, categories: Array<object>, navigationCategories: Array<object>,
 *   featuredCategoryIds: Array<string>, brands: Array<object>, coupons: Array<object>,
 *   announcements: Array<string>, returnExchangeEnabled?: boolean, blogs: Array<object>,
 *   reviews: Array<object>,
 * }}
 */
export function useStoreData() {
  const [storeData, setStoreData] = useState({
    products: [],
    categories: [],
    navigationCategories: [],
    featuredCategoryIds: [],
    brands: [],
    coupons: [],
    announcements: [],
    returnExchangeEnabled: true,
    blogs: [],
    reviews: [],
  });

  const productsRef = useRef([]);
  const pending = useRef(new Set());
  const unavailable = useRef(new Set());
  const pinned = useRef(new Set());
  const registerProducts = useCallback((items) => {
    setStoreData((current) => {
      return { ...current, products: mergeProductCache(current.products, items, pinned.current) };
    });
  }, []);
  productsRef.current = storeData.products;
  const ensureProducts = useCallback(async (ids) => {
    ids.forEach((id) => pinned.current.add(String(id)));
    const missing = [...new Set(ids.map(String))].filter((id) =>
      !pending.current.has(id) && !unavailable.current.has(id) &&
      !productsRef.current.some((p) => String(p.id) === id || String(p._id) === id));
    if (!missing.length) return;
    missing.forEach((id) => pending.current.add(id));
    try {
      const items = await fetchProductsByIds(missing);
      missing.forEach((id) => {
        if (!items.some((p) => String(p.id) === id || String(p._id) === id)) unavailable.current.add(id);
      });
      registerProducts(items);
    } finally {
      missing.forEach((id) => pending.current.delete(id));
    }
  }, [registerProducts]);

  useEffect(() => {
    let active = true;
    let hasCachedCatalog = false;
    try {
      const cachedCatalog = getCachedStoreData();
      if (cachedCatalog?.homeProducts && Array.isArray(cachedCatalog.products)) {
        applyShippingConfig(cachedCatalog.shippingConfig);
        cachedCatalog.products.forEach((p) => pinned.current.add(String(p.id)));
        setStoreData(normalizeStoreData(cachedCatalog));
        hasCachedCatalog = true;
      }
    } catch (error) {
      console.warn("Could not restore cached store data:", error);
    }

    fetchStoreInit()
      .then((data) => {
        if (!active || !data) return;
        warnOnStoreMismatch(data.store);
        applyShippingConfig(data.shippingConfig);
        const freshCatalog = normalizeStoreData(data);
        freshCatalog.products.forEach((p) => pinned.current.add(String(p.id)));
        setStoreData((current) => ({ ...freshCatalog, products: mergeProductCache(current.products, freshCatalog.products, pinned.current) }));
        try {
          saveCachedStoreData(freshCatalog);
        } catch (error) {
          console.warn("Could not cache store data:", error);
        }
      })
      .catch((err) => {
        if (hasCachedCatalog) {
          console.warn("Store API is unavailable; showing the last saved catalog:", err);
        } else {
          console.error("Failed to load live store data:", err);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  return { ...storeData, registerProducts, ensureProducts };
}

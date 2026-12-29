"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { fetchProductsByIds, fetchStoreInit } from "@/lib/api";
import { getCachedStoreData, saveCachedStoreData } from "@/lib/session";
import { mergeProductCache } from "@/lib/product-cache";
import { normalizeStoreData } from "./storefront-utils";
import { DEFAULT_SHIPPING_OPTIONS, STORE_MARKET, isOtherStoreData } from "@/lib/store-market";

const EMPTY_STORE_DATA = {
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
  shippingOptions: DEFAULT_SHIPPING_OPTIONS,
};

/** How often an open tab asks for the latest store data. */
const STORE_REFRESH_MS = 5 * 60 * 1000;

/**
 * Owns the storefront catalogue from `/store/init`.
 *
 * The page arrives with the store data rendered by the server
 * (`initialData`), so announcements, menus and home products are there from
 * the first paint. Without it (the API did not answer the server in time, or
 * a client-only route) the last copy saved in this browser is shown until the
 * live response arrives. The data is loaded again when the tab is reopened
 * and every few minutes, so prices and stock follow admin changes.
 *
 * @param {object|null} [initialData] `/store/init` payload loaded by the server.
 * @returns {object} Store data plus:
 *   `status` ("loading" | "ready" | "error"; "error" only when there is nothing to show),
 *   `reload()`, `registerProducts(items, {pin})` and `ensureProducts(ids)`.
 */
export function useStoreData(initialData = null) {
  const [storeData, setStoreData] = useState(() =>
    initialData ? normalizeStoreData(initialData) : EMPTY_STORE_DATA);
  const [status, setStatus] = useState(initialData ? "ready" : "loading");

  const productsRef = useRef([]);
  const pending = useRef(new Set());
  const unavailable = useRef(new Set());
  const pinned = useRef(new Set());
  const hasData = useRef(Boolean(initialData));
  const pin = (items) => items.forEach((product) => {
    if (product?.id != null) pinned.current.add(String(product.id));
    if (product?._id != null) pinned.current.add(String(product._id));
  });

  /**
   * Add products to the in-memory catalogue. `pin` keeps them there however
   * many other products are loaded later (the product being viewed, the bag).
   */
  const registerProducts = useCallback((items, { pin: keep = false } = {}) => {
    if (!Array.isArray(items) || !items.length) return;
    if (keep) pin(items);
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

  const load = useCallback(async () => {
    try {
      const data = await fetchStoreInit();
      if (!data) return;
      if (isOtherStoreData(data)) {
        // Built for one store but connected to the other store's API: its
        // prices are in the wrong currency, so nothing from it is shown.
        console.error(`This site is built for the "${STORE_MARKET}" store but its API serves the "${data.market}" store.`);
        hasData.current = false;
        setStoreData(EMPTY_STORE_DATA);
        setStatus("error");
        return;
      }
      const freshCatalog = normalizeStoreData(data);
      pin(freshCatalog.products);
      hasData.current = true;
      setStoreData((current) => ({
        ...freshCatalog,
        products: mergeProductCache(current.products, freshCatalog.products, pinned.current),
      }));
      setStatus("ready");
      try {
        saveCachedStoreData(freshCatalog);
      } catch (error) {
        console.warn("Could not cache store data:", error);
      }
    } catch (error) {
      if (hasData.current) {
        console.warn("Store API is unavailable; keeping the store data already shown:", error);
      } else {
        console.error("Failed to load live store data:", error);
        setStatus("error");
      }
    }
  }, []);

  /** Try again after a failed first load. */
  const reload = useCallback(() => {
    if (!hasData.current) setStatus("loading");
    return load();
  }, [load]);

  useEffect(() => {
    pin(storeData.products);
    // Server-rendered data is newer than anything saved in this browser.
    if (!hasData.current) {
      try {
        const cachedCatalog = getCachedStoreData();
        if (cachedCatalog?.homeProducts && Array.isArray(cachedCatalog.products) && !isOtherStoreData(cachedCatalog)) {
          pin(cachedCatalog.products);
          setStoreData(normalizeStoreData(cachedCatalog));
          setStatus("ready");
          hasData.current = true;
        }
      } catch (error) {
        console.warn("Could not restore cached store data:", error);
      }
    }
    load();

    // Keep a long-open tab in step with the store.
    let loadedAt = Date.now();
    const refresh = () => {
      if (document.visibilityState !== "visible" || Date.now() - loadedAt < STORE_REFRESH_MS) return;
      loadedAt = Date.now();
      load();
    };
    const timer = setInterval(refresh, 60 * 1000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
    // Runs once: `load` is stable and the initial products are read on mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return { ...storeData, status, reload, registerProducts, ensureProducts };
}

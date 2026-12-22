"use client";
import { useEffect, useMemo, useState } from "react";
import { fetchProductsPage } from "@/lib/api";
import { getRelatedProducts } from "./product-utils";

/**
 * Fetch only a few related products, including on direct product links.
 * @returns {{items: Array<object>, loading: boolean}} `loading` while the
 *   products are being fetched and there are none to show yet.
 */
export function useRelatedProducts(product, products, registerProducts) {
  const [result, setResult] = useState({ id: null, items: [] });
  const [failedId, setFailedId] = useState(null);
  const id = product?._id || product?.id;
  const category = product?.category;
  useEffect(() => {
    if (!id || !category) return;
    const controller = new AbortController();
    fetchProductsPage({ category, limit: 5 }, { signal: controller.signal })
      .then((data) => {
        if (controller.signal.aborted) return;
        registerProducts?.(data.items || []);
        setResult({ id, items: (data.items || []).filter((p) => String(p._id || p.id) !== String(id)).slice(0, 4) });
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        setFailedId(id);
        console.warn("Could not load related products:", error.message);
      });
    return () => controller.abort();
  }, [id, category, registerProducts]);
  const fallback = useMemo(() => getRelatedProducts(product, products), [product, products]);
  const loaded = result.id === id;
  const items = loaded ? result.items : fallback;
  return { items, loading: Boolean(id && category) && !loaded && failedId !== id && items.length === 0 };
}

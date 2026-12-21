"use client";
import { useEffect, useMemo, useState } from "react";
import { fetchProductsPage } from "@/lib/api";
import { getRelatedProducts } from "./product-utils";

/** Fetch only a few related products, including on direct product links. */
export function useRelatedProducts(product, products, registerProducts) {
  const [result, setResult] = useState({ id: null, items: [] });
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
      .catch((error) => { if (!controller.signal.aborted) console.warn("Could not load related products:", error.message); });
    return () => controller.abort();
  }, [id, category, registerProducts]);
  const fallback = useMemo(() => getRelatedProducts(product, products), [product, products]);
  return result.id === id ? result.items : fallback;
}

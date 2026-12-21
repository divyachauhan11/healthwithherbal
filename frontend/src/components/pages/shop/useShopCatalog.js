"use client";
import { useEffect, useState } from "react";
import { fetchProductsPage } from "@/lib/api";

/** Fetch one page; debounce changes and show only the current query's result. */
export function useShopCatalog({ query, page, registerProducts }) {
  const requestKey = `${page}:${query}`;
  const [response, setResponse] = useState(null);
  useEffect(() => {
    const controller = new AbortController();
    setResponse({ key: requestKey, loading: true });
    const timer = setTimeout(() => {
      const params = new URLSearchParams(query);
      params.set("page", String(page));
      params.set("limit", "24");
      fetchProductsPage(params, { signal: controller.signal })
        .then((data) => {
          if (controller.signal.aborted) return;
          registerProducts?.(data.items || []);
          setResponse({ key: requestKey, data, loading: false });
        })
        .catch((error) => {
          if (!controller.signal.aborted) setResponse({ key: requestKey, error: error.message, loading: false });
        });
    }, 250);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [query, page, requestKey, registerProducts]);
  const current = response?.key === requestKey ? response : null;
  return {
    items: current?.data?.items || [],
    total: current?.data?.total || 0,
    pages: current?.data?.pages || 0,
    page,
    loading: current?.loading ?? true,
    error: current?.error || "",
  };
}

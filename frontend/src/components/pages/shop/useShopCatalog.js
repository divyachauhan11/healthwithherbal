"use client";
import { useEffect, useState } from "react";
import { fetchProductsPage } from "@/lib/api";

/**
 * Fetch one page of products; changes are debounced and only the current
 * query's result is used. While the next result loads, the products already
 * on screen are kept (`refreshing`), so the grid does not empty and jump on
 * every filter change or slider move.
 */
export function useShopCatalog({ query, page, registerProducts }) {
  const [attempt, setAttempt] = useState(0);
  const requestKey = `${page}:${query}:${attempt}`;
  const [response, setResponse] = useState(null);
  const [lastData, setLastData] = useState(null);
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
          setLastData(data);
          setResponse({ key: requestKey, data, loading: false });
        })
        .catch((error) => {
          if (!controller.signal.aborted) setResponse({ key: requestKey, error: error.message, loading: false });
        });
    }, 250);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [query, page, requestKey, registerProducts]);
  const current = response?.key === requestKey ? response : null;
  const loading = current?.loading ?? true;
  const data = current?.data || (loading ? lastData : null);
  return {
    items: data?.items || [],
    total: data?.total || 0,
    pages: data?.pages || 0,
    page,
    // First load of the page: nothing to show yet.
    loading: loading && !data,
    // A newer result is on its way; `items` still holds the previous one.
    refreshing: loading && Boolean(data),
    error: current?.error || "",
    /** Load the same page again after an error. */
    retry: () => setAttempt((count) => count + 1),
  };
}

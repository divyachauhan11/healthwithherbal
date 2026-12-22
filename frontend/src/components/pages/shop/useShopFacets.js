"use client";
import { useEffect, useState } from "react";
import { fetchProductFacets } from "@/lib/api";

const NO_COUNTS = Object.freeze({ catMap: {}, concernMap: {}, brandMap: {}, price: null });

/**
 * Product counts per category and brand, and the price range, of the current
 * catalogue view, loaded from the API whenever the view changes.
 * @param {string} viewQuery Result of `buildShopViewQuery`.
 * @returns {{counts: {catMap: object, concernMap: object, brandMap: object, price: {min: number, max: number}|null}, ready: boolean}}
 *   `ready` is false while the counts load and when they could not be
 *   loaded; the sidebar then lists every option without counts.
 */
export function useShopFacets(viewQuery) {
  const [state, setState] = useState({ viewQuery: null, counts: NO_COUNTS });

  useEffect(() => {
    const controller = new AbortController();
    fetchProductFacets(new URLSearchParams(viewQuery), { signal: controller.signal })
      .then((facets) => {
        if (controller.signal.aborted) return;
        setState({
          viewQuery,
          counts: {
            catMap: facets.categories || {},
            brandMap: facets.brands || {},
            concernMap: {},
            price: facets.price || null,
          },
        });
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          console.warn("Could not load filter counts:", error.message);
        }
      });
    return () => controller.abort();
  }, [viewQuery]);

  const ready = state.viewQuery === viewQuery;
  return { counts: ready ? state.counts : NO_COUNTS, ready };
}

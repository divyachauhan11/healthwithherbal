"use client";

import { useEffect } from "react";
import { saveAdminPortalState } from "../../../lib/session";
import { getValidPageName, normalizePageKey } from "./admin-portal-utils";

export const ADMIN_PATH = "/admin";
export const ADMIN_LOGIN_PATH = "/admin/login";

/**
 * Mirrors the active page and search query into the URL (`/admin?page=&q=`)
 * and storage, and follows browser back/forward navigation. While nobody is
 * signed in the address is `/admin/login`; the page asked for is kept in
 * state and returns to the address after sign-in.
 * @param {{page: string, query: string, setPage: Function, setQuery: Function,
 *   sessionReady: boolean, signedIn: boolean}} options
 */
export function useAdminUrlSync({ page, query, setPage, setQuery, sessionReady, signedIn }) {
  // Synchronize active page and search query to URL and localStorage
  useEffect(() => {
    if (typeof window === "undefined" || !sessionReady) return;
    try {
      if (!signedIn) {
        if (window.location.pathname !== ADMIN_LOGIN_PATH || window.location.search) {
          window.history.replaceState(null, "", ADMIN_LOGIN_PATH);
        }
        return;
      }
      saveAdminPortalState(page, query.trim());

      const params = new URLSearchParams(window.location.search);
      const slugPage = normalizePageKey(page);
      params.set("page", slugPage);
      if (query.trim()) {
        params.set("q", query.trim());
      } else {
        params.delete("q");
      }
      const newUrl = `${ADMIN_PATH}?${params.toString()}`;
      window.history.replaceState(null, "", newUrl);
    } catch {
      // Ignore storage/history exceptions if any
    }
  }, [page, query, sessionReady, signedIn]);

  // Handle browser back and forward navigation
  useEffect(() => {
    if (typeof window === "undefined") return;
    const handlePopState = () => {
      if (!signedIn) return;
      try {
        const params = new URLSearchParams(window.location.search);
        const urlPage = getValidPageName(params.get("page") || params.get("tab"));
        if (urlPage && urlPage !== page) {
          setPage(urlPage);
        }
        const urlQuery = params.get("q") || params.get("query") || "";
        if (urlQuery !== query) {
          setQuery(urlQuery);
        }
      } catch {
        // Ignore
      }
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, [page, query, setPage, setQuery, signedIn]);
}

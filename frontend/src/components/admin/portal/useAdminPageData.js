"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { fetchAdminCatalog, fetchAdminDashboard, fetchAdminPageData, isAdminSessionError } from "../../../lib/admin-api";
import { ADMIN_PAGE_IDS } from "../../../constants/admin-pages";
import { filterAdminRows } from "./admin-portal-utils";

const serverPages = [ADMIN_PAGE_IDS.PRODUCTS, ADMIN_PAGE_IDS.LOW_STOCK];
const pagesWithoutData = [ADMIN_PAGE_IDS.SETTINGS, ADMIN_PAGE_IDS.PROFILE];
/** How often the open page is refreshed in the background. */
const AUTO_REFRESH_MS = 30000;
/** Store totals shown next to a list are refreshed at most this often. */
const STATS_MAX_AGE_MS = 10000;
/** …and at most this often by background refreshes, to keep requests low. */
const SILENT_STATS_MAX_AGE_MS = 60000;

export function useAdminPageData({ token, page, query, productCategoryScope, notify, onSessionExpired }) {
  const [data, setData] = useState({});
  const [catalog, setCatalog] = useState({ brands: [], categories: [] });
  // Message of the last failed (non-background) load of each page.
  const [loadErrors, setLoadErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [metadata, setMetadata] = useState({});
  const [controls, setControls] = useState({ key: "", page: 1, limit: 25, sort: "", direction: "asc", stock: "all" });
  const requestIds = useRef({});
  const requestControllers = useRef({});
  const loadingRequest = useRef(0);
  const latestLoad = useRef(null);
  const inFlight = useRef({});
  const statsLoadedAt = useRef(0);
  const serverPage = serverPages.includes(page);
  const key = `${page}:${query}:${productCategoryScope?.id || ""}`;
  const settings = controls.key === key ? controls : { ...controls, key, page: 1 };
  const change = (values) => setControls({ ...settings, ...values });

  /**
   * Load a page's data. A `silent` load is a background refresh: the rows on
   * screen stay where they are until the new ones arrive (no loading state),
   * a refresh already under way is not restarted, and a failed refresh keeps
   * the current data without raising a toast.
   */
  const load = async (target = page, activeToken = token, { silent = false } = {}) => {
    if (!activeToken || pagesWithoutData.includes(target)) return;
    if (silent && inFlight.current[target]) return;
    const paginated = serverPages.includes(target);
    const requestId = (requestIds.current[target] || 0) + 1;
    requestIds.current[target] = requestId;
    requestControllers.current[target]?.abort();
    const controller = new AbortController();
    requestControllers.current[target] = controller;
    const foreground = target === page && !silent;
    const foregroundId = foreground ? ++loadingRequest.current : 0;
    if (foreground) setLoading(true);
    inFlight.current[target] = (inFlight.current[target] || 0) + 1;
    try {
      const result = await fetchAdminPageData(target, {
        token: activeToken, parentCategoryId: productCategoryScope?.id,
        ...settings, q: query, paginated, signal: controller.signal,
      });
      if (controller.signal.aborted || requestIds.current[target] !== requestId) return;
      if (paginated) {
        setData((current) => ({ ...current, [target]: result.items || [] }));
        setMetadata((current) => ({ ...current, [target]: result }));
        if (result.pages > 0 && settings.page > result.pages) change({ page: result.pages });
      } else setData((current) => ({ ...current, [target]: result }));
      setLoadErrors((current) => (current[target] ? { ...current, [target]: "" } : current));
      // Brand and category choices change rarely: load them when a page is
      // opened or saved, not on every background refresh.
      if (!silent && [...serverPages, ADMIN_PAGE_IDS.CATEGORIES, ADMIN_PAGE_IDS.BRANDS].includes(target)) {
        fetchAdminCatalog(activeToken).then(setCatalog).catch((error) => {
          if (error.status !== 403) console.warn("Could not load catalog choices:", error.message);
        });
      }
      if (target === ADMIN_PAGE_IDS.DASHBOARD) statsLoadedAt.current = Date.now();
      else if (!data.Dashboard || Date.now() - statsLoadedAt.current > (silent ? SILENT_STATS_MAX_AGE_MS : STATS_MAX_AGE_MS)) {
        // The stat cards above a list come from the dashboard totals; keep
        // them in step with the list instead of loading them only once.
        statsLoadedAt.current = Date.now();
        fetchAdminDashboard(activeToken).then((dashboard) => {
          setData((current) => ({ ...current, Dashboard: dashboard }));
        }).catch((error) => { if (error.status !== 403) console.warn("Could not load dashboard stats:", error.message); });
      }
    } catch (error) {
      if (controller.signal.aborted) return;
      if (isAdminSessionError(error)) onSessionExpired(error.message);
      else if (silent) { console.warn(`Could not refresh ${target}:`, error.message); return; }
      const message = error.message || "Could not load this page.";
      setLoadErrors((current) => ({ ...current, [target]: message }));
      notify(message, "error");
    } finally {
      inFlight.current[target] -= 1;
      if (foreground && foregroundId === loadingRequest.current) setLoading(false);
    }
  };
  latestLoad.current = load;

  const searchDependency = serverPage ? query : "";
  useEffect(() => {
    // Invalidate the previous search before its replacement is debounced.
    const controllers = requestControllers.current;
    controllers[page]?.abort();
    loadingRequest.current += 1;
    setLoading(Boolean(token) && !pagesWithoutData.includes(page));
    const timer = setTimeout(() => latestLoad.current(page, token), serverPage ? 250 : 0);
    return () => { clearTimeout(timer); controllers[page]?.abort(); };
  }, [token, page, searchDependency, productCategoryScope?.id, serverPage, settings.page, settings.limit, settings.sort, settings.direction, settings.stock]);

  // Keep the open page current. The refresh is silent, so the table is never
  // swapped for loading placeholders while someone is reading or editing it.
  useEffect(() => {
    if (!token || pagesWithoutData.includes(page)) return;
    const refresh = () => {
      if (document.visibilityState === "visible") latestLoad.current(page, token, { silent: true });
    };
    const timer = setInterval(refresh, AUTO_REFRESH_MS);
    window.addEventListener("focus", refresh);
    return () => { clearInterval(timer); window.removeEventListener("focus", refresh); };
  }, [token, page]);

  const filtered = useMemo(() => serverPage ? (data[page] || []) : filterAdminRows(data, page, query), [data, page, query, serverPage]);
  const pagination = serverPage ? {
    page: settings.page, limit: settings.limit, total: metadata[page]?.total || 0,
    stockCounts: metadata[page]?.stockCounts, stock: settings.stock,
    setStock: (stock) => change({ stock, page: 1 }),
    setPage: (page) => change({ page }),
    setPageSize: (limit) => change({ limit, page: 1 }),
    sort: { key: settings.sort || null, direction: settings.direction },
    onSort: (column) => change({ sort: column.key, direction: settings.sort === column.key && settings.direction === "asc" ? "desc" : "asc", page: 1 }),
  } : undefined;
  return { data, setData, catalog, loading, load, filtered, pagination, loadError: loadErrors[page] || "" };
}

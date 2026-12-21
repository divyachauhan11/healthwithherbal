"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { fetchAdminCatalog, fetchAdminDashboard, fetchAdminPageData, isAdminSessionError } from "../../../lib/admin-api";
import { ADMIN_PAGE_IDS } from "../../../constants/admin-pages";
import { filterAdminRows } from "./admin-portal-utils";

const serverPages = [ADMIN_PAGE_IDS.PRODUCTS, ADMIN_PAGE_IDS.LOW_STOCK];

export function useAdminPageData({ token, page, query, productCategoryScope, notify, onSessionExpired }) {
  const [data, setData] = useState({});
  const [catalog, setCatalog] = useState({ brands: [], categories: [] });
  const [loading, setLoading] = useState(false);
  const [metadata, setMetadata] = useState({});
  const [controls, setControls] = useState({ key: "", page: 1, limit: 25, sort: "", direction: "asc", stock: "all" });
  const requestIds = useRef({});
  const requestControllers = useRef({});
  const loadingRequest = useRef(0);
  const latestLoad = useRef(null);
  const serverPage = serverPages.includes(page);
  const key = `${page}:${query}:${productCategoryScope?.id || ""}`;
  const settings = controls.key === key ? controls : { ...controls, key, page: 1 };
  const change = (values) => setControls({ ...settings, ...values });

  const load = async (target = page, activeToken = token) => {
    if (!activeToken || [ADMIN_PAGE_IDS.SETTINGS, ADMIN_PAGE_IDS.PROFILE].includes(target)) return;
    const paginated = serverPages.includes(target);
    const requestId = (requestIds.current[target] || 0) + 1;
    requestIds.current[target] = requestId;
    requestControllers.current[target]?.abort();
    const controller = new AbortController();
    requestControllers.current[target] = controller;
    const foreground = target === page;
    const foregroundId = foreground ? ++loadingRequest.current : 0;
    if (foreground) setLoading(true);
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
      if ([...serverPages, ADMIN_PAGE_IDS.CATEGORIES, ADMIN_PAGE_IDS.BRANDS].includes(target)) {
        fetchAdminCatalog(activeToken).then(setCatalog).catch((error) => {
          if (error.status !== 403) console.warn("Could not load catalog choices:", error.message);
        });
      }
      if (target !== ADMIN_PAGE_IDS.DASHBOARD && !data.Dashboard) {
        fetchAdminDashboard(activeToken).then((dashboard) => {
          setData((current) => ({ ...current, Dashboard: dashboard }));
        }).catch((error) => { if (error.status !== 403) console.warn("Could not load dashboard stats:", error.message); });
      }
    } catch (error) {
      if (controller.signal.aborted) return;
      if (isAdminSessionError(error)) onSessionExpired(error.message);
      notify(error.message || "Could not load this page.", "error");
    } finally {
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
    setLoading(Boolean(token) && ![ADMIN_PAGE_IDS.SETTINGS, ADMIN_PAGE_IDS.PROFILE].includes(page));
    const timer = setTimeout(() => latestLoad.current(page, token), serverPage ? 250 : 0);
    return () => { clearTimeout(timer); controllers[page]?.abort(); };
  }, [token, page, searchDependency, productCategoryScope?.id, serverPage, settings.page, settings.limit, settings.sort, settings.direction, settings.stock]);

  useEffect(() => {
    if (!token || ![...serverPages, ADMIN_PAGE_IDS.DASHBOARD].includes(page)) return;
    const refresh = () => latestLoad.current(page, token);
    const timer = setInterval(refresh, 30000);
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
  return { data, setData, catalog, loading, load, filtered, pagination };
}

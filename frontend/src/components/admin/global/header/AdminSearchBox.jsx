"use client";

import { useEffect, useRef, useState } from "react";
import { Search, X } from "lucide-react";
import { ADMIN_PAGE_IDS } from "@/constants/admin-pages";

/** Sections the header search can jump to, in the order they are offered. */
const SEARCH_TARGETS = [
  ADMIN_PAGE_IDS.ORDERS,
  ADMIN_PAGE_IDS.PRODUCTS,
  ADMIN_PAGE_IDS.CUSTOMERS,
  ADMIN_PAGE_IDS.PAYMENTS,
  ADMIN_PAGE_IDS.RETURNS_EXCHANGES,
  ADMIN_PAGE_IDS.REVIEWS,
];

/** Pages that have no list of their own for the search to filter. */
const PAGES_WITHOUT_LIST = [ADMIN_PAGE_IDS.DASHBOARD, ADMIN_PAGE_IDS.SETTINGS, ADMIN_PAGE_IDS.PROFILE];

/**
 * Global admin search of the header. Typing filters the list of the open
 * page; the menu under the box (and Enter on a page without a list) runs the
 * same search in another section. ⌘K / Ctrl+K focuses the box, Escape clears it.
 * @param {object} props
 * @param {string} props.query
 * @param {(query: string) => void} props.setQuery
 * @param {string} [props.page] Open page.
 * @param {string[]} [props.allowedPages] Pages the staff member may open (undefined: all).
 * @param {(page: string, query: string) => void} [props.onSearchIn] Open `page` filtered by `query`.
 */
export function AdminSearchBox({ query, setQuery, page = "", allowedPages, onSearchIn }) {
  const inputRef = useRef(null);
  const boxRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [shortcut, setShortcut] = useState("Ctrl K");

  useEffect(() => {
    if (/mac|iphone|ipad/i.test(window.navigator.platform || "")) setShortcut("⌘ K");
    const focusOnShortcut = (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        inputRef.current?.focus();
        inputRef.current?.select();
      }
    };
    const closeOnOutsideClick = (event) => {
      if (!boxRef.current?.contains(event.target)) setOpen(false);
    };
    window.addEventListener("keydown", focusOnShortcut);
    document.addEventListener("mousedown", closeOnOutsideClick);
    return () => {
      window.removeEventListener("keydown", focusOnShortcut);
      document.removeEventListener("mousedown", closeOnOutsideClick);
    };
  }, []);

  const text = query.trim();
  const hasList = !PAGES_WITHOUT_LIST.includes(page);
  const targets = SEARCH_TARGETS.filter(
    (target) => target !== page && (!allowedPages || allowedPages.includes(target)),
  );
  const showMenu = open && Boolean(text) && Boolean(onSearchIn) && targets.length > 0;

  const searchIn = (target) => {
    onSearchIn?.(target, text);
    setOpen(false);
    inputRef.current?.blur();
  };

  const onKeyDown = (event) => {
    if (event.key === "Escape") {
      if (query) setQuery("");
      else inputRef.current?.blur();
      setOpen(false);
    } else if (event.key === "Enter") {
      event.preventDefault();
      // The open page's list is already filtered as you type; elsewhere,
      // Enter takes the search to the first section that can run it.
      if (!hasList && text && targets[0]) searchIn(targets[0]);
      else setOpen(false);
    }
  };

  return (
    <div className="admin-search" ref={boxRef}>
      <label className="search">
        <Search size={17} />
        <input
          ref={inputRef}
          type="search"
          value={query}
          onChange={(event) => { setQuery(event.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
          placeholder={hasList ? `Search ${page.toLowerCase()}…` : "Search orders, products, customers…"}
          aria-label="Search the admin portal"
          autoComplete="off"
        />
        {query ? (
          <button
            type="button"
            className="search-clear"
            aria-label="Clear search"
            onClick={() => { setQuery(""); inputRef.current?.focus(); }}
          >
            <X size={14} />
          </button>
        ) : (
          <kbd>{shortcut}</kbd>
        )}
      </label>
      {showMenu && (
        <div className="admin-search-menu" role="listbox" aria-label="Search in another section">
          <p>{hasList ? `Showing matches in ${page}. Search elsewhere:` : "Search in:"}</p>
          {targets.map((target) => (
            <button type="button" role="option" aria-selected="false" key={target} onClick={() => searchIn(target)}>
              <Search size={13} />
              <span>
                <b>{text}</b> in {target}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

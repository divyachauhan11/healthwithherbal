"use client";
import { Search, X } from "lucide-react";

/**
 * Product search form, used for the desktop header search and the mobile
 * search bar. Submitting (Enter or the search button) opens the shop with the
 * matching products; the × empties the box.
 * @param {object} props
 * @param {string} props.className Form class ("header-search" or "mobile-searchbar").
 * @param {string} props.placeholder
 * @param {boolean} [props.autoFocus] Focus the input when it mounts.
 * @param {string} props.query Current search text.
 * @param {(value: string) => void} props.onQueryChange
 * @param {(event: Event) => void} props.onSubmit
 * @param {React.ReactNode} [props.children] Controls after the input (the submit button).
 */
export function HeaderSearchForm({
  className,
  placeholder,
  autoFocus,
  query,
  onQueryChange,
  onSubmit,
  children,
}) {
  return (
    <form className={className} onSubmit={onSubmit} role="search">
      <Search size={18} />
      <input
        type="search"
        name="q"
        autoFocus={autoFocus}
        value={query}
        onChange={(event) => onQueryChange(event.target.value)}
        placeholder={placeholder}
        aria-label="Search products"
        autoComplete="off"
        enterKeyHint="search"
      />
      {query && (
        <button
          type="button"
          className="search-clear"
          aria-label="Clear search"
          onClick={() => onQueryChange("")}
        >
          <X size={15} />
        </button>
      )}
      {children}
    </form>
  );
}

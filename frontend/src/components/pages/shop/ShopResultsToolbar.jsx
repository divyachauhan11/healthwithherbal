"use client";
import { SlidersHorizontal, X } from "lucide-react";
import { SHOP_SORT_OPTIONS } from "./shop-utils";

/**
 * Toolbar above the shop results: the view / search label, a removable chip
 * for every applied filter, the filters button (small screens) and the sort
 * select.
 * @param {object} props
 * @param {string} props.label Active view or search label.
 * @param {Array<{key: string, label: string, onRemove: () => void}>} [props.chips] Applied filters.
 * @param {boolean} props.showClear Whether any filter is active.
 * @param {() => void} props.onClear
 * @param {() => void} [props.onOpenFilters] Opens the filter panel (small screens).
 * @param {string} props.sort One of {@link SHOP_SORT_OPTIONS}.
 * @param {(sort: string) => void} props.onSortChange
 */
export function ShopResultsToolbar({ label, chips = [], showClear, onClear, onOpenFilters, sort, onSortChange }) {
  return (
    <div className="results-tools">
      <div className="results-tools-row">
        <button type="button" className="filters-toggle" onClick={onOpenFilters}>
          <SlidersHorizontal size={15} /> Filters
          {chips.length > 0 && <span className="filters-toggle-count">{chips.length}</span>}
        </button>
        <div className="active-filter">{label}</div>
        <label>
          <span className="sort-label">Sort by</span>
          <select
            aria-label="Sort products"
            value={sort}
            onChange={(event) => onSortChange(event.target.value)}
          >
            {SHOP_SORT_OPTIONS.map((option) => (
              <option key={option} value={option}>{option}</option>
            ))}
          </select>
        </label>
      </div>
      {chips.length > 0 && (
        <div className="filter-chips" aria-label="Applied filters">
          {chips.map((chip) => (
            <button type="button" key={chip.key} onClick={chip.onRemove} aria-label={`Remove filter ${chip.label}`}>
              {chip.label} <X size={13} />
            </button>
          ))}
          {showClear && (
            <button type="button" className="filter-chips-clear" onClick={onClear}>
              Clear all
            </button>
          )}
        </div>
      )}
    </div>
  );
}

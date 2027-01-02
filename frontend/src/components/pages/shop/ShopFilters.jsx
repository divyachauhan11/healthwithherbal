"use client";
import { Search, X } from "lucide-react";
import { FilterGroup } from "./FilterGroup";
import { PriceFilter } from "./PriceFilter";

/**
 * Shop filter sidebar: clear-all, search box, price slider and the category,
 * concern and brand filter groups. On small screens it is a panel opened from
 * the results toolbar.
 * @param {object} props
 * @param {string} props.term Search text.
 * @param {(value: string) => void} props.onTermChange
 * @param {() => void} props.onClearAll
 * @param {boolean} props.hasActiveFilters Whether anything is applied.
 * @param {{min: number, max: number, step: number}|null} props.priceBounds
 * @param {{min: number|null, max: number|null}} props.price
 * @param {(range: {min: number, max: number}) => void} props.onPriceChange
 * @param {string[]} props.categoryOptions
 * @param {string[]} props.concernOptions
 * @param {string[]} props.brandOptions
 * @param {{catMap: object, concernMap: object, brandMap: object}} props.filterCounts
 * @param {string[]} props.selectedCategories
 * @param {string[]} props.selectedConcerns
 * @param {string[]} props.selectedBrands
 * @param {(category: string) => void} props.onToggleCategory
 * @param {(concern: string) => void} props.onToggleConcern
 * @param {(brand: string) => void} props.onToggleBrand
 * @param {boolean} [props.open] Whether the panel is open (small screens).
 * @param {() => void} [props.onClose]
 * @param {number} [props.resultCount] Products matching the filters.
 */
export function ShopFilters({
  term,
  onTermChange,
  onClearAll,
  hasActiveFilters,
  priceBounds,
  price,
  onPriceChange,
  categoryOptions,
  concernOptions,
  brandOptions,
  filterCounts,
  selectedCategories,
  selectedConcerns,
  selectedBrands,
  onToggleCategory,
  onToggleConcern,
  onToggleBrand,
  open = false,
  onClose,
  resultCount = 0,
}) {
  return (
    <>
      {open && <div className="filters-backdrop" onClick={onClose} aria-hidden="true" />}
      <aside className={open ? "filters open" : "filters"} aria-label="Product filters">
        <div className="filter-title">
          <span>Filters</span>
          <div className="filter-title-actions">
            {hasActiveFilters && (
              <button type="button" className="filter-clear" onClick={onClearAll}>
                Clear all
              </button>
            )}
            <button type="button" className="filters-close" onClick={onClose} aria-label="Close filters">
              <X size={18} />
            </button>
          </div>
        </div>

        <label className="filter-search">
          <span>Search products</span>
          <div className="filter-search-box">
            <Search size={15} />
            <input
              type="search"
              value={term}
              onChange={(event) => onTermChange(event.target.value)}
              placeholder="Search products or brands"
            />
            {term && (
              <button type="button" onClick={() => onTermChange("")} aria-label="Clear search">
                <X size={14} />
              </button>
            )}
          </div>
        </label>

        <PriceFilter bounds={priceBounds} value={price} onChange={onPriceChange} />

        {/* Category Filter (All Form Categories from Backend) */}
        <FilterGroup
          label="Category"
          options={categoryOptions}
          counts={filterCounts.catMap}
          selected={selectedCategories}
          onToggle={onToggleCategory}
        />

        {/* Shop by concern Filter (All Concern Categories from Backend - Uncapped) */}
        <FilterGroup
          label="Shop by concern"
          options={concernOptions}
          counts={filterCounts.concernMap}
          selected={selectedConcerns}
          onToggle={onToggleConcern}
        />

        {/* Brand Filter (All Brands from Backend - Uncapped) */}
        <FilterGroup
          label="Brand"
          options={brandOptions}
          counts={filterCounts.brandMap}
          selected={selectedBrands}
          onToggle={onToggleBrand}
        />

        <button type="button" className="filters-apply" onClick={onClose}>
          Show {resultCount} {resultCount === 1 ? "product" : "products"}
        </button>
      </aside>
    </>
  );
}

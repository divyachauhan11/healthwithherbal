import { Search, X } from "lucide-react";

/**
 * Search box of an admin list page, with a clear button while it has text.
 * @param {{value?: string, onChange: (value: string) => void, placeholder?: string}} props
 */
export function SearchField({ value = "", onChange, placeholder = "Search…" }) {
  return (
    <label className="search small">
      <Search size={16} />
      <input
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => { if (event.key === "Escape" && value) onChange(""); }}
        placeholder={placeholder}
        autoComplete="off"
      />
      {value && (
        <button type="button" className="search-clear" aria-label="Clear search" onClick={() => onChange("")}>
          <X size={14} />
        </button>
      )}
    </label>
  );
}

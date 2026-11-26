import { LayoutGrid, List, RefreshCw } from "lucide-react";
import { SearchField } from "@/components/admin/global";

/**
 * Blog manager toolbar: article search, post count, display style and refresh.
 * @param {{query: string, setQuery: Function, totalPosts: number, onRefresh?: () => void, viewMode: "grid"|"list", onViewModeChange: (mode: "grid"|"list") => void}} props
 */
export function BlogManagerToolbar({ query, setQuery, totalPosts, onRefresh, viewMode, onViewModeChange }) {
  return (
    <div className="blog-manager-toolbar">
      <SearchField
        value={query}
        onChange={setQuery}
        placeholder="Search articles by title, category, author, or tag"
      />
      <div className="blog-manager-toolbar-actions">
        <span className="blog-manager-total">Total posts: <strong>{totalPosts}</strong></span>
        <div className="blog-manager-view-toggle" role="group" aria-label="Blog display style">
          <button type="button" className={viewMode === "grid" ? "active" : ""} aria-label="Box view" aria-pressed={viewMode === "grid"} title="Box view" onClick={() => onViewModeChange("grid")}><LayoutGrid size={15} /></button>
          <button type="button" className={viewMode === "list" ? "active" : ""} aria-label="List view" aria-pressed={viewMode === "list"} title="List view" onClick={() => onViewModeChange("list")}><List size={15} /></button>
        </div>
        <button type="button" className="blog-manager-refresh" onClick={() => onRefresh?.()}><RefreshCw size={15} /> Refresh</button>
      </div>
    </div>
  );
}

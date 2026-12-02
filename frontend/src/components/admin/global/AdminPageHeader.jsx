import { Plus } from "lucide-react";

export function AdminPageHeader({
  title,
  description,
  loading = false,
  onAddUser,
  onAddBrand,
  onAddProduct,
  onAddCategory,
  onAddCoupon,
  onCreateArticle,
}) {
  const headerActions = {
    Products: ["Add new product", onAddProduct],
    Categories: ["Add category", onAddCategory],
    Coupons: ["Add coupon", onAddCoupon],
    Blogs: ["Create new article", onCreateArticle],
  };
  const pageAction = headerActions[title];
  return (
    <div className="title-row admin-page-title-row">
      <div>
        <span className="eyebrow">STORE OVERVIEW</span>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {title === "Brands" && onAddBrand ? (
        <button type="button" className="primary add-brand-header-button" onClick={onAddBrand}>
          <Plus size={16} /> Add brand
        </button>
      ) : pageAction?.[1] ? (
        <button type="button" className="primary page-header-action" onClick={pageAction[1]}>
          <Plus size={16} /> {pageAction[0]}
        </button>
      ) : title === "Users" && onAddUser ? (
        <button type="button" className="primary page-header-action" onClick={onAddUser}>
          <span aria-hidden="true">+</span> Add New User
        </button>
      ) : (
        <div className="admin-updated">
          {loading ? "Syncing…" : "Live data"}
          <span className="live-dot" />
        </div>
      )}
    </div>
  );
}

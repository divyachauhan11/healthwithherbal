import { BlogAdminCard } from "./BlogAdminCard";

/**
 * Grid of blog post cards.
 * @param {{blogs: Array<Object>, onEdit?: Function, onDelete?: Function, onManageComments?: Function}} props
 */
export function BlogAdminCardGrid({ blogs, onEdit, onDelete, onManageComments, viewMode = "grid" }) {
  return (
    <div className={`blog-admin-card-grid ${viewMode === "list" ? "is-list" : ""}`}>
      {blogs.map((blog) => (
        <BlogAdminCard
          key={blog._id || blog.slug}
          blog={blog}
          onEdit={onEdit}
          onDelete={onDelete}
          onManageComments={onManageComments}
        />
      ))}
    </div>
  );
}

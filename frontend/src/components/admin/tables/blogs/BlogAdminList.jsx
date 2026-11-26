import { BookOpen } from "lucide-react";
import { dateLabel } from "../../global/admin-utils";
import { BlogAdminCardActions } from "./BlogAdminCardActions";
import { BlogAdminCardMetrics } from "./BlogAdminCardMetrics";

/** Tabular list of blog posts with the same moderation and edit actions as cards. */
export function BlogAdminList({ blogs, onEdit, onDelete, onManageComments }) {
  return (
    <div className="blog-admin-list-wrap">
      <table className="blog-admin-list-table">
        <thead>
          <tr>
            <th scope="col">Article</th>
            <th scope="col">Category</th>
            <th scope="col">Author</th>
            <th scope="col">Status</th>
            <th scope="col">Updated</th>
            <th scope="col">Engagement</th>
            <th scope="col" aria-label="Actions" />
          </tr>
        </thead>
        <tbody>
          {blogs.map((blog) => (
            <tr key={blog._id || blog.slug}>
              <td className="blog-admin-list-article">
                <div className="blog-admin-list-article-content">
                  <span className="blog-admin-list-thumb">
                    {blog.coverImage || blog.image
                      ? <img src={blog.coverImage || blog.image} alt="" />
                      : <BookOpen size={18} />}
                  </span>
                  <span className="blog-admin-list-copy">
                    <strong>{blog.title}</strong>
                    <small>{blog.excerpt || "No excerpt has been added yet."}</small>
                  </span>
                </div>
              </td>
              <td>{blog.category || blog.tags?.[0] || "Wellness"}</td>
              <td>{blog.author || "—"}</td>
              <td><span className={`blog-admin-list-status ${blog.status === "published" ? "published" : "draft"}`}>{blog.status || "draft"}</span></td>
              <td>{dateLabel(blog.publishedAt || blog.updatedAt || blog.createdAt)}</td>
              <td><BlogAdminCardMetrics blog={blog} onManageComments={onManageComments} /></td>
              <td><BlogAdminCardActions blog={blog} onEdit={onEdit} onDelete={onDelete} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

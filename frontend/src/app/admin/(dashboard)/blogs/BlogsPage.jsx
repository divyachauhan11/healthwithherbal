"use client";

import { useEffect, useState } from "react";
import { FormModal } from "@/components/admin/global";
import { BlogTable } from "@/components/admin/tables";
import { BlogCommentsModal, BlogManagerToolbar, useBlogCommentsDialog } from "@/components/admin/blogs";
import BlogCommentsPanel from "./BlogCommentsPanel";

/**
 * Blogs page: article toolbar and table, the article form and the comment manager dialog.
 */
export default function BlogsPage({
  rows = [],
  query,
  setQuery,
  form,
  setForm,
  save,
  busy,
  remove,
  token,
  onRefresh,
}) {
  const { commentsBlog, setCommentsBlog } = useBlogCommentsDialog();
  const [viewMode, setViewMode] = useState(() => {
    if (typeof window === "undefined") return "grid";
    return window.localStorage.getItem("admin-blog-view") === "list" ? "list" : "grid";
  });

  useEffect(() => {
    window.localStorage.setItem("admin-blog-view", viewMode);
  }, [viewMode]);

  return (
    <section className="panel page-panel">
      <BlogManagerToolbar
        query={query}
        setQuery={setQuery}
        totalPosts={rows.length}
        onRefresh={onRefresh}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
      />

      <BlogTable
        rows={rows}
        viewMode={viewMode}
        onEdit={(item) => setForm({ kind: "blogs", item })}
        onDelete={remove ? (item) => remove("blogs", item) : undefined}
        onManageComments={setCommentsBlog}
      />

      <FormModal
        entity="blog"
        isOpen={Boolean(form?.kind === "blogs")}
        initial={form?.item}
        onSave={save}
        onClose={() => setForm(null)}
        busy={busy}
      />

      {commentsBlog && (
        <BlogCommentsModal blog={commentsBlog} onClose={() => setCommentsBlog(null)}>
          <BlogCommentsPanel
            blog={commentsBlog}
            token={token}
            onBack={() => setCommentsBlog(null)}
            onChanged={onRefresh}
          />
        </BlogCommentsModal>
      )}
    </section>
  );
}

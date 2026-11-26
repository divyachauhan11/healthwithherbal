"use client";

import { FormModal, SearchField } from "@/components/admin/global";
import { BrandTable } from "@/components/admin/tables";

/**
 * Brands page: search, add button, brand table and brand form.
 */
export default function BrandsPage({
  rows = [],
  query,
  setQuery,
  form,
  setForm,
  save,
  remove,
  busy,
  onNavigate,
}) {
  return (
    <section className="panel page-panel">
      <div className="page-tools">
        <SearchField value={query} onChange={setQuery} placeholder="Search brands" />
      </div>

      <BrandTable
        rows={rows}
        onEdit={(item) => setForm({ kind: "brands", item })}
        onDelete={(item) => remove("brands", item)}
        onNavigate={onNavigate}
      />

      <FormModal
        entity="brand"
        isOpen={Boolean(form?.kind === "brands")}
        initial={form?.item}
        onSave={save}
        onClose={() => setForm(null)}
        busy={busy}
      />
    </section>
  );
}

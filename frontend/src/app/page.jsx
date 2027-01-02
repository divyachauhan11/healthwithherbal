import Storefront from "./storefront";
import { loadStoreInit } from "@/lib/server/store-init";

export default async function HomePage({ searchParams }) {
  const params = await searchParams;
  const routePage = params?.page || "home";
  const searchParam = Array.isArray(params?.q) ? params.q[0] : params?.q;
  // Announcements, menus and home products are part of the first HTML.
  const initialStoreData = await loadStoreInit({ includeBlogContent: routePage === "blog" });

  return (
    <Storefront
      initialStoreData={initialStoreData}
      initialRoute={{
        page: routePage === "info" ? "content" : routePage,
        productSlug: params?.product || "",
        contentSlug: params?.content || "",
        // `/shop?q=...` opens the shop on that search.
        search: routePage === "shop" ? String(searchParam || "").trim().slice(0, 100) : "",
      }}
    />
  );
}

import Storefront from "./storefront";

export default async function HomePage({ searchParams }) {
  const params = await searchParams;
  const routePage = params?.page || "home";
  const searchParam = Array.isArray(params?.q) ? params.q[0] : params?.q;

  return (
    <Storefront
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

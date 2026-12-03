import Storefront from "./storefront";

export default async function HomePage({ searchParams }) {
  const params = await searchParams;
  const routePage = params?.page || "home";

  return (
    <Storefront
      initialRoute={{
        page: routePage === "info" ? "content" : routePage,
        productSlug: params?.product || "",
        contentSlug: params?.content || "",
      }}
    />
  );
}

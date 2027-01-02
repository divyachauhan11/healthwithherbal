/**
 * The store's public pages, shared by `/sitemap.xml` (for search engines)
 * and the Sitemap page (for visitors).
 */

import { contentSlug } from "@/components/pages/storefront/storefront-utils";

/** Content pages listed in the sitemap ("Terms & Conditions" shows the Disclaimer, so it is left out). */
export const SITEMAP_CONTENT_PAGES = Object.freeze({
  about: ["Our Story", "Contact Us"],
  policies: ["Shipping Policy", "Returns & Refunds", "Privacy Policy", "Disclaimer"],
});

/** Path of a content page, e.g. "/pages/shipping-policy". */
export const contentPagePath = (label) => `/pages/${contentSlug(label)}`;

/** Path of a product page from its slug (or number). */
export const productPath = (slug) => `/product/${encodeURIComponent(slug)}`;

/** Path of a blog article from its slug. */
export const blogPath = (slug) => `/blog/${encodeURIComponent(slug)}`;

/**
 * Pages that exist whatever the catalogue holds, most important first.
 * Account, wishlist and checkout pages are personal and are not listed.
 * @returns {Array<{path: string, changeFrequency: string, priority: number}>}
 */
export function staticSitemapPages() {
  return [
    { path: "/", changeFrequency: "daily", priority: 1 },
    { path: "/shop", changeFrequency: "daily", priority: 0.9 },
    { path: "/blog", changeFrequency: "weekly", priority: 0.6 },
    ...SITEMAP_CONTENT_PAGES.about.map((label) => ({
      path: contentPagePath(label), changeFrequency: "monthly", priority: 0.5,
    })),
    ...SITEMAP_CONTENT_PAGES.policies.map((label) => ({
      path: contentPagePath(label), changeFrequency: "monthly", priority: 0.3,
    })),
    { path: contentPagePath("Sitemap"), changeFrequency: "weekly", priority: 0.2 },
  ];
}

const contentLink = (label) => ({ label, href: contentPagePath(label), target: { type: "content", value: label } });
const catalogLink = (label, view, term = "", nested = false) => ({
  label, href: "/shop", nested, target: { type: "catalog", value: view, term },
});

/**
 * Link groups of the Sitemap page. Every link has a real address (`href`);
 * `target` says how the storefront opens it without reloading the page
 * (see {@link followSitemapLink}).
 * @param {object} [data]
 * @param {Array<object>} [data.categories] Navigation categories of the store.
 * @param {Array<{name: string}>} [data.brands]
 * @param {Array<{slug: string, title: string}>} [data.blogs] Published articles.
 * @returns {Array<{title: string, links: Array<{label: string, href: string, nested?: boolean, target?: object}>}>}
 */
export function buildSitemapGroups({ categories = [], brands = [], blogs = [] } = {}) {
  const named = categories.filter((category) => category?.name);
  const parents = named.filter((category) => category.isParent);
  const parentIds = new Set(parents.map((parent) => String(parent._id)));
  const hasListedParent = (category) => category.parentId && parentIds.has(String(category.parentId));
  // Each parent category followed by its sub-categories, then those without a parent.
  const categoryLinks = [
    ...parents.flatMap((parent) => [
      catalogLink(parent.name, parent.name),
      ...named
        .filter((category) => !category.isParent && String(category.parentId) === String(parent._id))
        .map((child) => catalogLink(child.name, child.name, "", true)),
    ]),
    ...named
      .filter((category) => !category.isParent && !hasListedParent(category))
      .map((category) => catalogLink(category.name, category.name)),
  ];
  const brandLinks = brands
    .filter((brand) => brand?.name)
    .map((brand) => catalogLink(brand.name, "Brands", brand.name));
  const articleLinks = blogs
    .filter((post) => post?.slug && post?.title)
    .map((post) => ({ label: post.title, href: blogPath(post.slug) }));

  return [
    {
      title: "Shop",
      links: [
        { label: "Home", href: "/", target: { type: "page", value: "home" } },
        catalogLink("All products", "All Products"),
        ...categoryLinks,
      ],
    },
    brandLinks.length ? { title: "Brands", links: [catalogLink("All brands", "Brands"), ...brandLinks] } : null,
    {
      title: "About us",
      links: [
        ...SITEMAP_CONTENT_PAGES.about.map(contentLink),
        { label: "Blog", href: "/blog", target: { type: "page", value: "blog" } },
      ],
    },
    {
      title: "Customer care",
      links: [
        { label: "My account", href: "/account", target: { type: "account" } },
        { label: "Wishlist", href: "/wishlist", target: { type: "page", value: "wishlist" } },
        ...SITEMAP_CONTENT_PAGES.policies.map(contentLink),
      ],
    },
    articleLinks.length ? { title: "Articles", links: articleLinks } : null,
  ].filter(Boolean);
}

/**
 * Open a Sitemap page link inside the storefront.
 * @param {{target?: {type: string, value?: string, term?: string}}} link
 * @param {object} actions Storefront navigation: `navigate`, `openCatalog`, `openContent`, `openAccount`.
 * @returns {boolean} false when the link has to be followed by the browser instead.
 */
export function followSitemapLink(link, { navigate, openCatalog, openContent, openAccount } = {}) {
  const target = link?.target;
  if (!target) return false;
  if (target.type === "content" && openContent) {
    openContent(target.value);
    return true;
  }
  if (target.type === "catalog" && openCatalog) {
    openCatalog(target.value, target.term || "");
    return true;
  }
  if (target.type === "page" && navigate) {
    navigate(target.value);
    return true;
  }
  if (target.type === "account" && openAccount) {
    openAccount();
    return true;
  }
  return false;
}

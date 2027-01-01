"use client";
import {
  ContactPageSections,
  ContentBreadcrumb,
  ContentHero,
  ContentHighlights,
  ContentSectionList,
  PolicyAccordion,
  ReturnPolicyContactLink,
  SitemapSections,
  StoryHeroArt,
  StoryHeroLink,
  StoryPageSections,
  useContactForm,
} from "@/components/pages/content";
import {
  getContentPage,
  getContentPageLayout,
  resolveContentPage,
} from "@/components/pages/content/content-utils";
import { buildSitemapGroups, followSitemapLink } from "@/components/pages/content/sitemap-utils";

/**
 * Storefront content page: Our Story, Contact Us, the store policies and the Sitemap.
 * @param {object} props
 * @param {string} props.page Content page label, e.g. "Shipping Policy"; labels without
 *   copy fall back via `resolveContentPage`.
 * @param {{orderNumber?: string}|null} [props.contactContext] Prefills a return request on Contact Us.
 * @param {object[]} [props.shippingOptions] Delivery options of the store; the shipping
 *   policy quotes the shipping charges from them.
 * @param {object} [props.sitemap] What the Sitemap page links to and how it opens the links:
 *   `{categories, brands, blogs, navigate, openCatalog, openContent, openAccount}`.
 */
export function ContentPage({ page: requestedPage, contactContext, shippingOptions, sitemap = {} }) {
  const page = resolveContentPage(requestedPage);
  const content = getContentPage(page, shippingOptions);
  const contactForm = useContactForm();
  const layout = getContentPageLayout(page, shippingOptions);
  const returnOrderNumber = contactContext?.orderNumber || "";
  const openSitemapLink = (event, link) => {
    // A new tab or window is left to the browser, as is a link the storefront cannot open itself.
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (followSitemapLink(link, sitemap)) event.preventDefault();
  };

  return (
    <main className="content-page">
      <ContentHero
        className={layout.heroClassName}
        imageSrc={layout.heroImageSrc}
        content={content}
      >
        {layout.isStoryPage && <StoryHeroLink />}
        {layout.isStoryPage && <StoryHeroArt />}
      </ContentHero>
      {layout.isStoryPage ? (
        <StoryPageSections content={content} />
      ) : (
        <section
          className={`page-width content-body${layout.isPolicyPage ? " policy-body" : ""}${layout.isSitemapPage ? " sitemap-body" : ""}`}
        >
          {layout.isContactPage && (
            <ContactPageSections
              returnOrderNumber={returnOrderNumber}
              form={contactForm}
            />
          )}
          {layout.showPolicyBreadcrumb && (
            <ContentBreadcrumb className="privacy-breadcrumb" current={content.title} />
          )}
          {layout.isPolicyPage && (
            <ContentHighlights
              className="disclaimer-reminders"
              label="Important reminders"
              items={layout.reminders}
            />
          )}
          {layout.isSitemapPage && (
            <SitemapSections groups={buildSitemapGroups(sitemap)} onOpen={openSitemapLink} />
          )}
          {layout.isPolicyPage ? (
            <PolicyAccordion sections={content.sections} />
          ) : (
            <ContentSectionList content={content} />
          )}
          {layout.showReturnContactLink && <ReturnPolicyContactLink />}
        </section>
      )}
    </main>
  );
}

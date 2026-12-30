"use client";

/**
 * Link groups of the Sitemap page: one titled list per part of the store.
 * @param {object} props
 * @param {Array<{title: string, links: Array<{label: string, href: string, nested?: boolean}>}>} props.groups
 *   Result of `buildSitemapGroups`.
 * @param {(event: import("react").MouseEvent, link: object) => void} props.onOpen Called when a link is clicked.
 */
export function SitemapSections({ groups, onOpen }) {
  return (
    <nav className="sitemap-grid" aria-label="Sitemap">
      {groups.map((group) => (
        <section key={group.title} className="sitemap-group">
          <h2>{group.title}</h2>
          <ul>
            {group.links.map((link, index) => (
              <li key={`${link.href}-${link.label}-${index}`} className={link.nested ? "sitemap-nested" : undefined}>
                <a href={link.href} onClick={(event) => onOpen(event, link)}>
                  {link.label}
                </a>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </nav>
  );
}

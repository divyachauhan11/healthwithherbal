"use client";
import { MainNavLink } from "./MainNavLink";
import { MegaMenu } from "./MegaMenu";
import { NavDropdownTrigger } from "./NavDropdownTrigger";

/** Catalogue views that are not a single category. */
const NON_CATEGORY_VIEWS = ["All Products", "Brands", "Shop by Concern"];

/**
 * Desktop main navigation (Home, Category, Brand, Blog) with its mega menu.
 * The menu closes when the pointer leaves the navigation or on Escape.
 * @param {object} props
 * @param {string} props.currentPage Active storefront page.
 * @param {string} [props.catalogView] Catalogue view the shop is showing; marks Category or Brand as current.
 * @param {""|"brand"|"category"} props.activeMegaMenu
 * @param {Function} props.setActiveMegaMenu Mega-menu state setter.
 * @param {(page: string) => void} props.navigate
 * @param {(view: string, searchTerm?: string) => void} props.openCatalog
 * @param {string[]} props.brandNames
 * @param {Array<object>} props.categoryGroups
 * @param {Array<Array<object>>} props.categoryColumns
 * @param {(categoryName: string) => void} props.onSelectCategory
 */
export function MainNav({
  currentPage,
  catalogView = "",
  activeMegaMenu,
  setActiveMegaMenu,
  navigate,
  openCatalog,
  brandNames,
  categoryGroups,
  categoryColumns,
  onSelectCategory,
}) {
  const inShop = currentPage === "shop";
  const browsingBrands = inShop && catalogView === "Brands";
  const browsingCategory = inShop && Boolean(catalogView) && !NON_CATEGORY_VIEWS.includes(catalogView);

  return (
    <nav
      className="main-nav"
      onMouseLeave={() => setActiveMegaMenu("")}
      onKeyDown={(event) => {
        if (event.key === "Escape") setActiveMegaMenu("");
      }}
    >
      <div className="page-width">
        <MainNavLink
          label="Home"
          active={currentPage === "home"}
          onMouseEnter={() => setActiveMegaMenu("")}
          onClick={() => navigate("home")}
        />

        <NavDropdownTrigger
          label="Category"
          active={browsingCategory}
          open={activeMegaMenu === "category"}
          onOpen={() => setActiveMegaMenu("category")}
          onClick={() => setActiveMegaMenu("category")}
        />

        <NavDropdownTrigger
          label="Brand"
          active={browsingBrands}
          open={activeMegaMenu === "brand"}
          onOpen={() => setActiveMegaMenu("brand")}
          onClick={() => {
            openCatalog("Brands");
            setActiveMegaMenu("");
          }}
        />

        <MainNavLink
          label="Blog"
          active={currentPage === "blog"}
          onMouseEnter={() => setActiveMegaMenu("")}
          onClick={() => navigate("blog")}
        />

        {activeMegaMenu && (
          <MegaMenu
            activeMegaMenu={activeMegaMenu}
            setActiveMegaMenu={setActiveMegaMenu}
            brandNames={brandNames}
            categoryGroups={categoryGroups}
            categoryColumns={categoryColumns}
            openCatalog={openCatalog}
            onSelectCategory={onSelectCategory}
          />
        )}
      </div>
    </nav>
  );
}

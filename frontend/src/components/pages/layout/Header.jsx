"use client";
import { AnnouncementMarquee } from "@/components/pages/layout/AnnouncementMarquee";
import { X } from "lucide-react";
import { useHeaderMenus } from "./header/useHeaderMenus";
import {
  HeaderActions,
  HeaderLogo,
  HeaderSearchForm,
  MainNav,
  MobileMenu,
  MobileMenuTrigger,
  balanceCategoryColumns,
  getBrandNames,
  getMenuCategories,
  groupCategoriesByParent,
} from "./header/index.js";

/**
 * Storefront header: announcement marquee, logo, search, account/wishlist/bag
 * actions, desktop navigation with mega menus and the mobile menu drawer.
 * @param {object} props
 * @param {number} props.cartCount
 * @param {number} props.wishlistCount
 * @param {(page: string) => void} props.navigate
 * @param {(view: string, searchTerm?: string) => void} props.openCatalog
 * @param {string} props.currentPage Active storefront page.
 * @param {string} [props.catalogView] Catalogue view the shop is showing.
 * @param {() => void} props.openCart
 * @param {() => void} props.openAuthModal
 * @param {object|null} props.currentUser
 * @param {(query: string) => void} props.onSearch
 * @param {string} [props.searchTerm] Search the shop is showing ("" elsewhere).
 * @param {Array<object|string>} [props.categories]
 * @param {Array<object|string>} [props.navigationCategories]
 * @param {Array<object|string>} [props.brands]
 * @param {string[]} [props.announcements]
 */
export function Header({
  cartCount,
  wishlistCount,
  navigate,
  openCatalog,
  currentPage,
  catalogView = "",
  openCart,
  openAuthModal,
  currentUser,
  onSearch,
  searchTerm = "",
  categories = [],
  navigationCategories: navigationCategoriesProp = [],
  brands: brandsProp = [],
  announcements = [],
}) {
  const menus = useHeaderMenus({ openCatalog, onSearch, navigate, searchTerm });
  const activeBrands = getBrandNames(brandsProp);
  const categoryGroups = groupCategoriesByParent(
    getMenuCategories(navigationCategoriesProp, categories),
  );
  const categoryColumns = balanceCategoryColumns(categoryGroups);

  return (
    <>
      <AnnouncementMarquee announcements={announcements} />

      <header className="site-header">
        <div className="header-main page-width">
          <MobileMenuTrigger onClick={() => menus.setMobile(true)} />

          <HeaderLogo onClick={() => navigate("home")} />

          <HeaderSearchForm
            className="header-search"
            placeholder="Search remedies, brands, concerns..."
            query={menus.query}
            onQueryChange={menus.setQuery}
            onSubmit={menus.submitSearch}
          >
            <button type="submit">Search</button>
          </HeaderSearchForm>

          <HeaderActions
            currentUser={currentUser}
            wishlistCount={wishlistCount}
            cartCount={cartCount}
            onToggleSearch={() => menus.setSearchOpen(!menus.searchOpen)}
            onAccount={() => {
              if (currentUser) {
                navigate("account");
              } else {
                openAuthModal();
              }
            }}
            onWishlist={() => navigate("wishlist")}
            onBag={openCart}
          />
        </div>

        {menus.searchOpen && (
          <div className="mobile-search-overlay" onClick={() => menus.setSearchOpen(false)}>
            <div className="mobile-search-popup" onClick={(event) => event.stopPropagation()}>
              <HeaderSearchForm
                className="mobile-searchbar"
                autoFocus
                placeholder="Search herbal wellness..."
                query={menus.query}
                onQueryChange={menus.setQuery}
                onSubmit={menus.submitSearch}
              />
              <button
                type="button"
                className="mobile-search-close"
                aria-label="Close search"
                onClick={() => menus.setSearchOpen(false)}
              >
                <X size={20} />
              </button>
            </div>
          </div>
        )}

        <MainNav
          currentPage={currentPage}
          catalogView={catalogView}
          activeMegaMenu={menus.activeMegaMenu}
          setActiveMegaMenu={menus.setActiveMegaMenu}
          navigate={navigate}
          openCatalog={openCatalog}
          brandNames={activeBrands}
          categoryGroups={categoryGroups}
          categoryColumns={categoryColumns}
          onSelectCategory={menus.selectCategory}
        />
      </header>

      {menus.mobile && (
        <MobileMenu
          onClose={() => menus.setMobile(false)}
          onNavigate={menus.navigateFromMobileMenu}
          expandedMenu={menus.mobileExpandedMenu}
          onToggleMenu={menus.toggleMobileMenuSection}
          categoryGroups={categoryGroups}
          brandNames={activeBrands}
          onSelectCategory={menus.selectCategory}
          onSelectBrand={menus.selectMobileBrand}
        />
      )}
    </>
  );
}

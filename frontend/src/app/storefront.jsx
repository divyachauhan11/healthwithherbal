"use client";
import { useEffect, useState } from "react";
import { Header, Footer } from "../components/pages/layout";
import { ErrorNotice } from "../components/shared/ErrorNotice";
import { ScrollReveal } from "../components/shared/ScrollReveal";
import { AuthModal, CartDrawer } from "../components/pages/modals";
import {
  FloatingHomeButton,
  StorefrontPages,
  StorefrontToast,
  useCart,
  useCustomerSession,
  useStoreData,
  useStorefrontDialogs,
  useStorefrontNavigation,
  useStorefrontOrders,
  useToast,
  useWishlist,
} from "../components/pages/storefront";

/**
 * Client-side storefront: composes the shell state hooks and renders the
 * header, the active page, the footer, the sign-in modal, the cart drawer and
 * the toast.
 *
 * Keep the hook order: effects run in hook order, so the session is restored
 * before the wishlist loads, `/store/init` is requested before the backend
 * cart, the route is read from the URL before the cart is restored, and the
 * cart is restored before it is synced.
 */
export default function App({ initialRoute, initialStoreData = null }) {
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [orderNote, setOrderNote] = useState("");
  useEffect(() => {
    const clearOrderDraft = () => {
      setAppliedCoupon(null);
      setOrderNote("");
    };
    window.addEventListener("hwh-payment-order-complete", clearOrderDraft);
    return () => window.removeEventListener("hwh-payment-order-complete", clearOrderDraft);
  }, []);
  const { toast, notify } = useToast();
  const dialogs = useStorefrontDialogs();
  const session = useCustomerSession({ notify });
  const { currentUser } = session;
  const { wishlist, toggleWish, handleAuthSuccess, handleLogout } = useWishlist({
    session,
    notify,
    openAuthModal: dialogs.openAuthModal,
  });
  const storeData = useStoreData(initialStoreData);
  const { products, categories, navigationCategories, brands, coupons, ensureProducts } = storeData;
  const navigation = useStorefrontNavigation({
    initialRoute,
    products,
    registerProducts: storeData.registerProducts,
    currentUser,
    sessionReady: session.sessionReady,
    setCartOpen: dialogs.setCartOpen,
    setAuthModalOpen: dialogs.setAuthModalOpen,
    notify,
  });
  const { page, navigate, openCatalog, openContent } = navigation;
  const {
    cart,
    total,
    shippingOption,
    setShippingOption,
    updateCart,
    addToCart,
    removeFromCart,
    changeQuantity,
  } = useCart({
    products,
    ensureProducts,
    notify,
    setCartOpen: dialogs.setCartOpen,
    currentUser,
    sessionReady: session.sessionReady,
    shippingOptions: storeData.shippingOptions,
  });
  useEffect(() => {
    if (wishlist.length) ensureProducts(wishlist).catch((error) => console.warn("Could not load saved products:", error));
  }, [wishlist, ensureProducts]);
  const orders = useStorefrontOrders({ updateCart, navigate, notify });

  return (
    <div className="app-shell">
      <ScrollReveal />
      {page !== "checkout" && <Header
        cartCount={cart.length}
        wishlistCount={wishlist.length}
        navigate={navigate}
        openCatalog={openCatalog}
        currentPage={page}
        catalogView={navigation.catalogView}
        openCart={dialogs.openCart}
        openAuthModal={dialogs.openAuthModal}
        currentUser={currentUser}
        onLogout={handleLogout}
        onSearch={navigation.search}
        searchTerm={page === "shop" && navigation.catalogView === "All Products" ? navigation.catalogSearch : ""}
        categories={categories}
        navigationCategories={navigationCategories}
        brands={brands}
        coupons={coupons}
        announcements={storeData.announcements}
      />}
      {page !== "home" && (
        <FloatingHomeButton
          onClick={() => {
            if (window.history.length > 1) window.history.back();
            else navigate("home");
          }}
        />
      )}
      {storeData.status === "error" && (
        <div className="store-error-banner">
          <ErrorNotice
            compact
            title="We couldn’t load the store"
            message="Check your connection and try again."
            onRetry={storeData.reload}
          />
        </div>
      )}
      <StorefrontPages
        navigation={navigation}
        storeData={storeData}
        appliedCoupon={appliedCoupon}
        onCouponChange={setAppliedCoupon}
        orderNote={orderNote}
        cart={cart}
        total={total}
        shippingOption={shippingOption}
        onSelectShipping={setShippingOption}
        onAdd={addToCart}
        wishlist={wishlist}
        onWish={toggleWish}
        currentUser={currentUser}
        onLogout={handleLogout}
        orders={orders}
        openAuthModal={dialogs.openAuthModal}
        notify={notify}
      />
      {page !== "checkout" && <Footer
        navigate={navigate}
        openCatalog={openCatalog}
        categories={navigationCategories}
        openContent={openContent}
        openOrderHistory={navigation.openOrderHistory}
        openAuthModal={navigation.openAccount}
      />}

      <AuthModal
        isOpen={dialogs.authModalOpen}
        onClose={dialogs.closeAuthModal}
        onSuccess={handleAuthSuccess}
      />

      {dialogs.cartOpen && (
        <CartDrawer
          cart={cart}
          products={products}
          coupons={coupons}
          initialCoupon={appliedCoupon}
          onCouponChange={setAppliedCoupon}
          initialNote={orderNote}
          onOrderNoteChange={setOrderNote}
          currentUser={currentUser}
          shippingOption={shippingOption}
          shippingOptions={storeData.shippingOptions}
          onSelectShipping={setShippingOption}
          close={dialogs.closeCart}
          remove={removeFromCart}
          changeQuantity={changeQuantity}
          checkout={navigation.startCheckout}
          openCatalog={openCatalog}
          openProduct={navigation.openProduct}
          onAdd={addToCart}
          notify={notify}
        />
      )}
      <StorefrontToast message={toast} />
    </div>
  );
}

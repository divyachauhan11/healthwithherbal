"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  fetchAccountCart,
  fetchCartFromBackend,
  saveAccountCart,
  syncCartWithBackend,
} from "@/lib/api";
import {
  getCartOwner,
  getCartSessionId,
  getStoredCart,
  hasStoredCart,
  saveStoredCart,
  setCartOwner,
} from "@/lib/session";
import {
  cartTotal,
  countCartUnits,
  expandCartLines,
  findCartProduct,
  limitCartToStock,
  mergeCartIds,
  normalizeCartIds,
  toCartLines,
} from "./cart-utils";
import { defaultShippingOptionFor } from "@/components/pages/cart/cart-utils";
import { productStockLimit } from "@/components/pages/shared/product-utils";
import { DEFAULT_COUNTRY } from "@/lib/store-market";

/**
 * Owns the shopping bag: the cart (one product ID per unit, capped by stock),
 * its local copy, restoring it on load (`?cart=` link, then the saved local
 * cart, then the backend cart) and the debounced (250 ms) backend sync, plus
 * the selected shipping option.
 *
 * A signed-in customer's bag is saved on their account, so it follows them to
 * every browser and device: it is loaded on sign-in (a guest's bag is merged
 * into it), every change is saved back, and it leaves this browser on sign-out.
 * @param {object} options
 * @param {object|null} options.currentUser Signed-in customer, if any.
 * @param {boolean} options.sessionReady True once the saved session has been read.
 * @param {Array<object>} options.products Catalogue, used for stock limits and prices.
 * @param {(message: string) => void} options.notify
 * @param {(open: boolean) => void} options.setCartOpen Stable cart-drawer state setter.
 * @param {object[]} [options.shippingOptions] Delivery options of the store, with their current charges.
 * @returns {{
 *   cart: Array<string|number>, total: number,
 *   shippingOption: object, setShippingOption: Function,
 *   updateCart: (updater: Array|Function) => void,
 *   addToCart: (id: string|number, quantity?: number) => void,
 *   removeFromCart: (id: string|number) => void,
 *   changeQuantity: (id: string|number, change: number) => void,
 * }}
 */
export function useCart({ products, ensureProducts, notify, setCartOpen, currentUser = null, sessionReady = false, shippingOptions = [] }) {
  const [cart, setCart] = useState([]);
  const cartRef = useRef([]);
  const userId = currentUser?._id ? String(currentUser._id) : "";
  // Account whose saved bag is loaded here; cart changes are saved to it.
  const [linkedAccountId, setLinkedAccountId] = useState("");
  // Counts the changes made in this browser, to spot one made while the account bag loads.
  const cartChangesRef = useRef(0);
  // Lines last read from, or sent to, the account (as JSON).
  const accountCartSnapshotRef = useRef(null);
  // Saves run one after another so an older bag can never land last.
  const accountSaveRef = useRef(Promise.resolve());
  const openedFromCartLinkRef = useRef(false);
  const [cartSessionId, setCartSessionId] = useState("");
  const [cartReady, setCartReady] = useState(false);
  const [selectedShippingOption, setShippingOption] = useState(() => defaultShippingOptionFor(DEFAULT_COUNTRY));
  // The store's current charge for the chosen method wins over the copy kept
  // in state, so a fee changed in the admin portal shows without a reload.
  const shippingOption = useMemo(
    () => shippingOptions.find((option) => option.method === selectedShippingOption.method) || selectedShippingOption,
    [shippingOptions, selectedShippingOption],
  );

  const applyCart = (nextCart) => {
    cartRef.current = nextCart;
    setCart(nextCart);
    try {
      saveStoredCart(nextCart);
    } catch (error) {
      console.warn("Could not save local cart:", error);
    }
  };

  const updateCart = (updater) => {
    const requestedCart = typeof updater === "function" ? updater(cartRef.current) : updater;
    cartChangesRef.current += 1;
    applyCart(limitCartToStock(products, requestedCart));
  };

  useEffect(() => {
    if (cart.length) ensureProducts(cart).catch((error) => console.warn("Could not load bag products:", error));
  }, [cart, products, ensureProducts]);

  // A PayU return page announces a paid order; empty the bag.
  useEffect(() => {
    const clearCartAfterOnlinePayment = () => updateCart([]);
    window.addEventListener("hwh-payment-order-complete", clearCartAfterOnlinePayment);
    return () => window.removeEventListener("hwh-payment-order-complete", clearCartAfterOnlinePayment);
    // Registered once on mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Trim the bag whenever the catalogue's stock levels no longer cover it.
  useEffect(() => {
    if (!products.length || !cart.length) return;
    const withinStock = limitCartToStock(products, cart);
    if (withinStock.length !== cart.length) {
      updateCart(withinStock);
      notify("Your bag was updated to match current stock levels");
    }
    // Runs only when the catalogue or the cart changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [products, cart]);

  // Restore the bag: a `?cart=` link wins, then the saved local cart, then the backend cart.
  useEffect(() => {
    let active = true;
    const sessionId = getCartSessionId("storefront");
    setCartSessionId(sessionId);

    const queryCart = new URLSearchParams(window.location.search).get("cart");
    const queryIds = queryCart ? normalizeCartIds(queryCart.split(",")) : [];
    const hasLocalCart = hasStoredCart();
    let localIds = [];
    try {
      localIds = normalizeCartIds(getStoredCart());
    } catch (error) {
      console.warn("Could not restore local cart:", error);
    }

    openedFromCartLinkRef.current = queryIds.length > 0;
    const preferredIds = queryIds.length ? queryIds : hasLocalCart ? localIds : null;
    if (preferredIds) {
      cartRef.current = preferredIds;
      setCart(preferredIds);
    }

    const restore = async () => {
      try {
        if (!preferredIds) {
          const result = await fetchCartFromBackend(sessionId);
          const restoredIds = expandCartLines(result?.items);
          if (active && cartRef.current.length === 0 && restoredIds.length > 0) {
            cartRef.current = restoredIds;
            setCart(restoredIds);
          }
        }
      } catch (error) {
        console.warn("Could not restore cart from database:", error);
      } finally {
        if (active) setCartReady(true);
      }
    };
    restore();
    return () => { active = false; };
  }, []);

  // Mirror the bag to the backend cart, debounced by 250 ms, once it is restored.
  useEffect(() => {
    if (!cartReady || !cartSessionId) return;
    const items = toCartLines(cart);
    const timeout = window.setTimeout(() => {
      syncCartWithBackend({ sessionId: cartSessionId, items })
        .catch((error) => console.warn("Background cart sync failed:", error.message));
    }, 250);
    return () => window.clearTimeout(timeout);
  }, [cart, cartReady, cartSessionId]);

  // Load the bag saved on the account when a customer signs in (or their
  // session is restored), and hand it back when they sign out.
  useEffect(() => {
    if (!sessionReady || !cartReady) return undefined;
    const readOwner = () => {
      try { return getCartOwner(); } catch { return ""; }
    };
    const writeOwner = (ownerId) => {
      try { setCartOwner(ownerId); } catch {}
    };

    if (!userId) {
      setLinkedAccountId("");
      accountCartSnapshotRef.current = null;
      // Signed out: the bag stays on the account, not in this browser.
      if (readOwner()) {
        writeOwner("");
        applyCart([]);
      }
      return undefined;
    }

    let active = true;
    const owner = readOwner();
    const changesAtStart = cartChangesRef.current;
    fetchAccountCart()
      .then((items) => {
        if (!active) return;
        const accountIds = normalizeCartIds(expandCartLines(items));
        const localIds = cartRef.current;
        let nextIds;
        if (owner === userId && !openedFromCartLinkRef.current) {
          // This browser already mirrors the account, which may have changed
          // on another device; a change made here while loading still wins.
          nextIds = cartChangesRef.current !== changesAtStart ? localIds : accountIds;
        } else if (owner && owner !== userId) {
          // Left behind by a different account: not this customer's bag.
          nextIds = accountIds;
        } else {
          // A guest's bag (or a shared cart link) joins the account's bag.
          nextIds = mergeCartIds(accountIds, localIds);
        }
        openedFromCartLinkRef.current = false;
        accountCartSnapshotRef.current = JSON.stringify(toCartLines(accountIds));
        writeOwner(userId);
        applyCart(nextIds);
        setLinkedAccountId(userId);
      })
      .catch((error) => console.warn("Could not load the bag saved on the account:", error.message));
    return () => { active = false; };
    // Runs when the session is restored, the cart is restored or the account changes.
  }, [sessionReady, cartReady, userId]);

  // Save every change to the account's bag, debounced by 250 ms.
  useEffect(() => {
    if (!linkedAccountId || linkedAccountId !== userId) return undefined;
    const lines = toCartLines(cart);
    const snapshot = JSON.stringify(lines);
    if (snapshot === accountCartSnapshotRef.current) return undefined;
    const timeout = window.setTimeout(() => {
      accountCartSnapshotRef.current = snapshot;
      accountSaveRef.current = accountSaveRef.current
        .then(() => saveAccountCart(lines))
        .catch((error) => {
          // Forget the snapshot so the next change sends the whole bag again.
          if (accountCartSnapshotRef.current === snapshot) accountCartSnapshotRef.current = null;
          console.warn("Could not save the bag to the account:", error.message);
        });
    }, 250);
    return () => window.clearTimeout(timeout);
  }, [cart, linkedAccountId, userId]);

  const total = useMemo(() => cartTotal(cart, products), [cart, products]);

  const addToCart = (id, quantity = 1) => {
    const product = findCartProduct(products, id);
    const stock = productStockLimit(product);
    const inCart = countCartUnits(cartRef.current, id);
    if (stock !== null) {
      const remaining = Math.max(0, stock - inCart);
      const requested = Math.max(1, Math.floor(Number(quantity) || 1));
      if (remaining < requested) {
        notify(remaining > 0
          ? `Only ${remaining} more available for this product`
          : "This product has reached its available stock limit");
        setCartOpen(true);
        return;
      }
    }
    if (cart.includes(id)) {
      setCartOpen(true);
      notify("This product is already in your bag");
      return;
    }
    updateCart((current) => [...current, ...Array(quantity).fill(id)]);
    notify(
      quantity > 1
        ? `${quantity} products added to your bag`
        : "Added to your bag",
    );
  };

  const removeFromCart = (id) =>
    updateCart((current) => current.filter((item) => String(item) !== String(id)));

  const changeQuantity = (id, change) => {
    const currentQuantity = countCartUnits(cartRef.current, id);
    const product = findCartProduct(products, id);
    const stock = productStockLimit(product);
    if (change > 0 && stock !== null && currentQuantity >= stock) {
      notify("You have reached the available stock limit for this product");
      return;
    }
    updateCart((current) => {
      if (change > 0) return [...current, id];
      const index = current.findLastIndex((item) => String(item) === String(id));
      return index === -1 ? current : current.filter((_, itemIndex) => itemIndex !== index);
    });
  };

  return {
    cart,
    total,
    shippingOption,
    setShippingOption,
    updateCart,
    addToCart,
    removeFromCart,
    changeQuantity,
  };
}

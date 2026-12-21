"use client";

import { useRef, useState } from "react";
import {
  createAdminUser,
  fetchAdminProduct,
  saveAdminRecord,
  setAdminProductActive,
  updateAdminUser,
} from "../../../lib/admin-api";
import { ADMIN_PAGE_IDS } from "../../../constants/admin-pages";
import { canViewAdminPage, singularKind } from "./admin-portal-utils";

/**
 * Owns the open record form (`{kind, item, ...}`) and the write actions of the
 * admin pages: save a record, create/update staff users and toggle product
 * visibility (optimistically), each reloading the affected page and showing a toast.
 * @param {object} options
 * @param {string} options.token Admin token.
 * @param {string} options.page Active page.
 * @param {(target?: string) => Promise<void>} options.load Reloads a page's data.
 * @param {Function} options.setData Setter of the loaded page data.
 * @param {(message: string, type?: string) => void} options.notify
 * @param {(busy: boolean) => void} options.setBusy Shared portal busy flag.
 * @returns {{
 *   form: object|null, setForm: Function, save: (body: object) => Promise<*>,
 *   createStaffUser: (body: object) => Promise<boolean>,
 *   updateStaffUser: (id: string, body: object) => Promise<boolean>,
 *   toggleProductActive: (product: object) => Promise<void>,
 * }}
 */
export function useAdminMutations({ token, user, page, load, setData, notify, setBusy }) {
  const [form, updateForm] = useState(null);
  const formRequest = useRef(0);
  const loadingProduct = useRef(false);
  const setForm = async (nextForm) => {
    const request = ++formRequest.current;
    if (nextForm?.kind !== "products" || !nextForm.item?._id) {
      if (loadingProduct.current) { loadingProduct.current = false; setBusy(false); }
      updateForm(nextForm);
      return;
    }
    loadingProduct.current = true;
    setBusy(true);
    try {
      const item = await fetchAdminProduct(nextForm.item._id, token);
      if (request === formRequest.current) updateForm({ ...nextForm, item });
    } catch (error) {
      if (request === formRequest.current) notify(error.message || "Could not load product.", "error");
    } finally {
      if (request === formRequest.current) { loadingProduct.current = false; setBusy(false); }
    }
  };

  const save = async (body) => {
    setBusy(true);
    try {
      const kind = form.kind;
      const result = await saveAdminRecord(kind, form.item?._id, body, token);
      setForm(null);
      await load(page);
      if (kind === "products" && canViewAdminPage(user, ADMIN_PAGE_IDS.DASHBOARD)) {
        await load(ADMIN_PAGE_IDS.DASHBOARD);
      }
      notify(`${singularKind(kind)} saved successfully.`);
      return result;
    } catch (error) {
      notify(error.message, "error");
    } finally {
      setBusy(false);
    }
  };

  const createStaffUser = async (body) => {
    setBusy(true);
    try {
      await createAdminUser(body, token);
      await load("Users");
      notify("User created successfully.");
      return true;
    } catch (error) {
      notify(error.message || "Could not create user.", "error");
      return false;
    } finally {
      setBusy(false);
    }
  };

  const updateStaffUser = async (id, body) => {
    setBusy(true);
    try {
      await updateAdminUser(id, body, token);
      await load("Users");
      notify("User updated successfully.");
      return true;
    } catch (error) {
      notify(error.message || "Could not update user.", "error");
      return false;
    } finally {
      setBusy(false);
    }
  };

  const toggleProductActive = async (product) => {
    if (!product?._id) return;
    const nextActive = product.active === false ? true : false;
    setData((prev) => {
      const currentList = prev[page];
      if (!Array.isArray(currentList)) return prev;
      return {
        ...prev,
        [page]: currentList.map((item) =>
          item._id === product._id ? { ...item, active: nextActive } : item,
        ),
      };
    });

    try {
      await setAdminProductActive(product._id, nextActive, token);
      notify(
        nextActive
          ? `"${product.title || "Product"}" is now unhidden and visible in the store.`
          : `"${product.title || "Product"}" has been paused and hidden from the store.`,
        "success",
      );
      await load(page);
      if (canViewAdminPage(user, ADMIN_PAGE_IDS.DASHBOARD)) {
        await load(ADMIN_PAGE_IDS.DASHBOARD);
      }
    } catch (error) {
      await load(page);
      notify(error.message || "Failed to update product visibility.", "error");
    }
  };

  return {
    form,
    setForm,
    save,
    createStaffUser,
    updateStaffUser,
    toggleProductActive,
  };
}

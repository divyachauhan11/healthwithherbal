"use client";

import { useEffect, useState } from "react";
import { fetchAdminShippingSettings, saveAdminShippingSettings } from "@/lib/admin-api";
import { EDITABLE_SHIPPING_CHARGE, parseShippingCharge, shippingChargeInputValue } from "./settings-utils";

/**
 * Loads the store's delivery options and saves the charge an admin can
 * change: the delivery charge of the Indian store, or the Priority Shipping
 * charge of the international store.
 * @param {string} token Admin session token.
 * @param {boolean} enabled Whether to load the settings at all.
 * @returns {{
 *   options: Array<object>, feeInput: string, savedFee: number|null, loading: boolean, saving: boolean,
 *   message: string, changed: boolean, setFeeInput: (value: string) => void, save: () => Promise<void>
 * }}
 */
export function useShippingSettings(token, enabled = true) {
  const [options, setOptions] = useState([]);
  const [savedFee, setSavedFee] = useState(null);
  const [feeInput, setFeeInputValue] = useState("");
  const [loading, setLoading] = useState(enabled);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  const applySettings = (data) => {
    const saved = data[EDITABLE_SHIPPING_CHARGE.field];
    const fee = saved === null || saved === undefined ? NaN : Number(saved);
    setOptions(Array.isArray(data.options) ? data.options : []);
    setSavedFee(Number.isFinite(fee) ? fee : null);
    setFeeInputValue(Number.isFinite(fee) ? shippingChargeInputValue(fee) : "");
  };

  useEffect(() => {
    if (!enabled) return undefined;
    let active = true;
    fetchAdminShippingSettings(token)
      .then((data) => { if (active) applySettings(data); })
      .catch((error) => { if (active) setMessage(error.message || "Could not load the shipping charges."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [token, enabled]);

  const setFeeInput = (value) => {
    setFeeInputValue(value);
    setMessage("");
  };

  const save = async () => {
    const fee = parseShippingCharge(feeInput);
    if (fee === null) {
      setMessage(`Enter the charge in ${EDITABLE_SHIPPING_CHARGE.unit}, from 0 to ${EDITABLE_SHIPPING_CHARGE.max}.`);
      return;
    }
    setSaving(true);
    setMessage("");
    try {
      applySettings(await saveAdminShippingSettings({ [EDITABLE_SHIPPING_CHARGE.field]: fee }, token));
      setMessage(`${EDITABLE_SHIPPING_CHARGE.name} saved. New orders are charged this amount.`);
    } catch (error) {
      setMessage(error.message || "Could not save the shipping charge.");
    } finally {
      setSaving(false);
    }
  };

  const parsedInput = parseShippingCharge(feeInput);
  return {
    options,
    feeInput,
    savedFee,
    loading,
    saving,
    message,
    changed: parsedInput !== null && parsedInput !== savedFee,
    setFeeInput,
    save,
  };
}

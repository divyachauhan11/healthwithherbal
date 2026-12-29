"use client";

import { useEffect, useState } from "react";
import { fetchAdminShippingSettings, saveAdminShippingSettings } from "@/lib/admin-api";
import { MAX_PRIORITY_SHIPPING_FEE, parsePriorityShippingFee } from "./settings-utils";

/**
 * Loads the store's delivery options and saves the Priority Shipping charge
 * (international store).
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
    const fee = Number(data.priorityShippingFee);
    setOptions(Array.isArray(data.options) ? data.options : []);
    setSavedFee(Number.isFinite(fee) ? fee : null);
    setFeeInputValue(Number.isFinite(fee) ? fee.toFixed(2) : "");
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
    const fee = parsePriorityShippingFee(feeInput);
    if (fee === null) {
      setMessage(`Enter the charge in US dollars, from 0 to ${MAX_PRIORITY_SHIPPING_FEE}.`);
      return;
    }
    setSaving(true);
    setMessage("");
    try {
      applySettings(await saveAdminShippingSettings({ priorityShippingFee: fee }, token));
      setMessage("Priority Shipping charge saved. New orders are charged this amount.");
    } catch (error) {
      setMessage(error.message || "Could not save the shipping charge.");
    } finally {
      setSaving(false);
    }
  };

  const parsedInput = parsePriorityShippingFee(feeInput);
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

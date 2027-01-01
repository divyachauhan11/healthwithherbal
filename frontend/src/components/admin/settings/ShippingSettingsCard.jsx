import { Save, Truck } from "lucide-react";
import { DashboardPanel } from "@/components/admin/dashboard";
import { currencyFixed } from "@/components/admin/global/admin-utils";
import { SettingsCardTitle } from "./SettingsCardTitle";
import { SettingsFeedback } from "./SettingsFeedback";
import { EDITABLE_SHIPPING_CHARGE } from "./settings-utils";

/**
 * "Shipping charges" settings card: the store's delivery options and the
 * charge an admin can change (the delivery charge of the Indian store, the
 * Priority Shipping charge of the international store).
 * @param {{settings: object}} props State and actions returned by `useShippingSettings`.
 */
export function ShippingSettingsCard({ settings }) {
  const { options, feeInput, loading, saving, message, changed } = settings;

  return (
    <DashboardPanel
      title={<SettingsCardTitle eyebrow={<><Truck size={13} /> CHECKOUT</>}>Shipping charges</SettingsCardTitle>}
      description={EDITABLE_SHIPPING_CHARGE.description}
      className="settings-card shipping-settings-card"
      action={<button
          type="button"
          className="primary"
          onClick={settings.save}
          disabled={loading || saving || !changed}
        >
          <Save size={16} /> {saving ? "Saving…" : "Save charge"}
        </button>}
    >
      <SettingsFeedback message={message} />
      {loading ? <p>Loading shipping charges…</p> : (
        <div className="shipping-settings-grid">
          {options.map((option) => (
            <div key={option.method} className="shipping-settings-option">
              <div>
                <strong>{option.name}</strong>
                <p>Delivery in {option.estimatedDays}</p>
              </div>
              {option.method === EDITABLE_SHIPPING_CHARGE.method ? (
                <label className="shipping-settings-fee">
                  <span>{EDITABLE_SHIPPING_CHARGE.inputLabel}</span>
                  <input
                    type="number"
                    inputMode="decimal"
                    min="0"
                    max={EDITABLE_SHIPPING_CHARGE.max}
                    step={EDITABLE_SHIPPING_CHARGE.step}
                    value={feeInput}
                    disabled={saving}
                    onChange={(event) => settings.setFeeInput(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" && changed && !saving) settings.save();
                    }}
                    aria-label={`${EDITABLE_SHIPPING_CHARGE.name} per order in ${EDITABLE_SHIPPING_CHARGE.unit}`}
                  />
                </label>
              ) : (
                <b className="shipping-settings-fixed">
                  {Number(option.price) === 0 ? "FREE" : currencyFixed(option.price)}
                </b>
              )}
            </div>
          ))}
        </div>
      )}
      <small className="announcement-help">{EDITABLE_SHIPPING_CHARGE.help}</small>
    </DashboardPanel>
  );
}

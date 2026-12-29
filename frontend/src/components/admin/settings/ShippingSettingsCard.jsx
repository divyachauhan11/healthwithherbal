import { Save, Truck } from "lucide-react";
import { DashboardPanel } from "@/components/admin/dashboard";
import { currencyFixed } from "@/components/admin/global/admin-utils";
import { SettingsCardTitle } from "./SettingsCardTitle";
import { SettingsFeedback } from "./SettingsFeedback";
import { MAX_PRIORITY_SHIPPING_FEE } from "./settings-utils";

/**
 * "Shipping charges" settings card of the international store: the delivery
 * options customers choose between and the editable Priority Shipping charge.
 * @param {{settings: object}} props State and actions returned by `useShippingSettings`.
 */
export function ShippingSettingsCard({ settings }) {
  const { options, feeInput, loading, saving, message, changed } = settings;

  return (
    <DashboardPanel
      title={<SettingsCardTitle eyebrow={<><Truck size={13} /> CHECKOUT</>}>Shipping charges</SettingsCardTitle>}
      description="Customers choose between these shipping methods when they place an order."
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
              {option.method === "priority" ? (
                <label className="shipping-settings-fee">
                  <span>Charge per order (US$)</span>
                  <input
                    type="number"
                    inputMode="decimal"
                    min="0"
                    max={MAX_PRIORITY_SHIPPING_FEE}
                    step="0.01"
                    value={feeInput}
                    disabled={saving}
                    onChange={(event) => settings.setFeeInput(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" && changed && !saving) settings.save();
                    }}
                    aria-label="Priority Shipping charge per order in US dollars"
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
      <small className="announcement-help">
        Standard Shipping is always free. The Priority Shipping charge applies to orders placed after you save it;
        orders already placed keep the charge they were paid with.
      </small>
    </DashboardPanel>
  );
}

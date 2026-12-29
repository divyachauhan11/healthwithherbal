import { createPortal } from "react-dom";
import { INDIAN_STATES } from "@/constants/indian-states";
import { CartSavedAddressPicker } from "./CartSavedAddressPicker";
import { CartSelectField } from "./CartSelectField";
import { CartShippingRates } from "./CartShippingRates";
import { CartSubmodal } from "./CartSubmodal";
import { ShippingMethodPicker } from "@/components/pages/shared/ShippingMethodPicker";
import { IS_INTERNATIONAL_STORE } from "@/lib/store-market";

/**
 * "Estimate shipping" panel, portalled to `document.body`: saved addresses
 * (signed-in customers), destination fields, the live estimate and the
 * delivery charge it returns.
 * @param {object} props
 * @param {boolean} props.showSavedAddresses Whether to show the saved-address picker.
 * @param {ReturnType<import("./useCartShippingEstimate").useCartShippingEstimate>} props.estimate Shipping estimator state.
 * @param {{options: object[], selectedMethod: string, select: (option: object) => void}} [props.choice]
 *   Delivery options to choose between. The international store shows this
 *   choice instead of the estimator: its charges do not depend on the address.
 * @param {() => void} props.onClose Closes the panel.
 */
export function CartShippingPanel({
  showSavedAddresses,
  estimate,
  choice,
  onClose,
}) {
  if (typeof document === "undefined") return null;

  if (IS_INTERNATIONAL_STORE && choice?.options?.length) {
    return createPortal(
      <CartSubmodal
        title="Shipping method"
        onClose={onClose}
        overlayClassName="cart-submodal-overlay cart-shipping-submodal-overlay"
        cardClassName="cart-submodal-card cart-shipping-submodal-card"
        onOverlayClick={(event) => {
          event.stopPropagation();
          if (event.target === event.currentTarget) onClose();
        }}
      >
        <p className="cart-shipping-intro">
          We ship worldwide from India. Choose how your order is sent:
        </p>
        <ShippingMethodPicker
          name="cart-shipping-method"
          options={choice.options}
          selectedMethod={choice.selectedMethod}
          onSelect={choice.select}
        />
        <p className="cart-shipping-intro">
          You can change this again at checkout. Customs duties or taxes charged in
          your country, if any, are not included.
        </p>
        <button type="button" className="cart-submodal-btn" onClick={onClose}>
          Done
        </button>
      </CartSubmodal>,
      document.body,
    );
  }

  return createPortal(
    <CartSubmodal
      title="Estimate shipping"
      onClose={onClose}
      overlayClassName="cart-submodal-overlay cart-shipping-submodal-overlay"
      cardClassName="cart-submodal-card cart-shipping-submodal-card"
      onOverlayClick={(event) => {
        event.stopPropagation();
        if (event.target === event.currentTarget) onClose();
      }}
    >
      {showSavedAddresses && (
        <CartSavedAddressPicker
          loading={estimate.loadingAddresses}
          addresses={estimate.savedAddresses}
          selectedId={estimate.selectedAddressId}
          selectedAddress={estimate.selectedAddress}
          error={estimate.addressLoadError}
          onSelect={estimate.selectSavedAddress}
        />
      )}

      <CartSelectField
        label="State"
        value={estimate.province}
        options={INDIAN_STATES}
        onChange={estimate.changeProvince}
      />

      <div className="cart-form-group">
        <label className="cart-submodal-label">PIN code</label>
        <input
          type="text"
          className="cart-submodal-input"
          value={estimate.zip}
          onChange={(e) => estimate.changeZip(e.target.value)}
          inputMode="numeric"
          maxLength={6}
          placeholder="e.g. 110001"
        />
      </div>

      <button
        type="button"
        className="cart-submodal-btn"
        onClick={estimate.calculate}
        disabled={estimate.calculating}
      >
        {estimate.calculating ? "Calculating..." : "Calculate"}
      </button>

      {estimate.feedback && (
        <div
          className={`cart-shipping-alert ${estimate.feedback.type}`}
        >
          {estimate.feedback.text}
        </div>
      )}
      {estimate.rates.length > 0 && (
        <CartShippingRates rates={estimate.rates} />
      )}
    </CartSubmodal>,
    document.body,
  );
}

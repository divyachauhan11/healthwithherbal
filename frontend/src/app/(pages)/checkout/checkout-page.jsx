"use client";
import {
  CHECKOUT_FORM_ID,
  CheckoutAddressFormModal,
  CheckoutAddressStep,
  CheckoutHeader,
  CheckoutIntro,
  CheckoutOrderSummary,
  CheckoutPaymentStep,
  CheckoutRemoveAddressModal,
  CheckoutShippingMethod,
  useCheckout,
} from "@/components/pages/checkout";
import { DEFAULT_SHIPPING_OPTION } from "@/components/pages/cart/cart-utils";
import { IS_INTERNATIONAL_STORE } from "@/lib/store-market";

/**
 * Checkout page: delivery address step, then PayU payment beside the order summary.
 * @param {object} props
 * @param {Array<string|number>} props.cart Cart product IDs, one entry per unit.
 * @param {number} [props.total] Storefront cart total (unused; totals are computed here).
 * @param {object[]} [props.products] Store products.
 * @param {object[]} [props.coupons] Store coupons offered as chips.
 * @param {object|null} [props.currentUser] Signed-in customer.
 * @param {object} [props.shippingOption] Delivery option charged on the order.
 * @param {object[]} [props.shippingOptions] Delivery options of the store; more than one shows the shipping method choice.
 * @param {(option: object) => void} [props.onSelectShipping] Chooses a delivery option.
 * @param {(page: string) => void} [props.navigate] Storefront navigation.
 * @param {(label: string) => void} [props.openContent] Opens a content page.
 */
export function CheckoutPage({
  cart,
  products = [],
  coupons = [],
  currentUser = null,
  shippingOption = DEFAULT_SHIPPING_OPTION,
  shippingOptions = [],
  onSelectShipping,
  initialCoupon = null,
  onCouponChange,
  orderNote = "",
  navigate,
  openContent,
}) {
  const {
    step,
    backToAddress,
    error,
    submitting,
    lineItems,
    totals,
    shippingOption: chargedShippingOption,
    coupon,
    addresses,
    payment,
    placeOrder,
    submitDisabled,
    submitStep,
  } = useCheckout({ cart, products, currentUser, shippingOption, initialCoupon, onCouponChange, orderNote });

  return (
    <div className="checkout-flow-page">
      <CheckoutHeader step={step} onLogoClick={() => navigate?.("home")} />

      <main className="checkout-page page-width">
        <div className="checkout-form">
          <CheckoutIntro step={step} />

          {step === "address" && (
            <CheckoutAddressStep
              loading={addresses.loadingAddresses}
              defaultAddress={addresses.defaultAddress}
              otherAddresses={addresses.otherAddresses}
              selectedAddressId={addresses.selectedAddressId}
              error={addresses.addressError}
              onAddAddress={addresses.startNewAddress}
              onSelectAddress={addresses.selectAddress}
              onEditAddress={addresses.editAddress}
              onRemoveAddress={addresses.requestRemoveAddress}
            />
          )}

          {shippingOptions.length > 1 && onSelectShipping && (
            <CheckoutShippingMethod
              options={shippingOptions}
              selectedMethod={chargedShippingOption.method}
              onSelect={onSelectShipping}
              disabled={submitting}
            />
          )}

          <form id={CHECKOUT_FORM_ID} onSubmit={placeOrder}>
            {step === "payment" && (
              <CheckoutPaymentStep
                payuAvailable={payment.payuAvailable}
                submitting={submitting}
                onBack={backToAddress}
                onPayWithPayu={payment.payWithPayu}
              />
            )}
          </form>
        </div>

        <CheckoutOrderSummary
          itemCount={cart.length}
          lineItems={lineItems}
          coupons={coupons}
          orderNote={orderNote}
          coupon={coupon}
          totals={totals}
          shippingLabel={IS_INTERNATIONAL_STORE ? chargedShippingOption.name : "Delivery charge"}
          error={error}
          onOpenContent={openContent}
          step={step}
          submitting={submitting}
          submitDisabled={submitDisabled}
          onSubmitStep={submitStep}
        />
      </main>

      <CheckoutAddressFormModal
        isOpen={addresses.isAddressModalOpen}
        isEditing={Boolean(addresses.editingAddressId)}
        initial={addresses.addressModalInitial}
        busy={addresses.savingAddress}
        error={addresses.addressError}
        onSave={addresses.saveAddress}
        onClose={addresses.closeAddressModal}
      />

      <CheckoutRemoveAddressModal
        address={addresses.addressToDelete}
        loading={addresses.deletingAddress}
        onCancel={addresses.cancelRemoveAddress}
        onConfirm={addresses.confirmRemoveAddress}
      />
    </div>
  );
}

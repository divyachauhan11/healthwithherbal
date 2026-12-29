/**
 * Tax note of the invoice: why there is no GST breakdown (Indian store), or
 * that import charges are not part of the order (international store).
 */

import { IS_INTERNATIONAL_STORE } from "@/lib/store-market";
export function InvoiceTaxNote() {
  if (IS_INTERNATIONAL_STORE) {
    return (
      <div className="invoice-tax-note">
        <strong>Taxes and duties</strong>
        <p>Amounts are in US dollars. Any taxes, duties or customs fees charged in the country of delivery are not included in this invoice and are payable by the customer.</p>
      </div>
    );
  }
  return (
    <div className="invoice-tax-note">
      <strong>Tax information</strong>
      <p>Product HSN codes, GST rates, and seller GST registration details are not stored with this order. This invoice therefore shows the recorded order amounts and does not calculate or represent a GST tax breakdown.</p>
    </div>
  );
}

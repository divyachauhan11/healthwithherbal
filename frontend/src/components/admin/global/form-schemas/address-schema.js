import { IS_INTERNATIONAL_STORE } from "@/lib/money";
import { DEFAULT_COUNTRY, DESTINATION_COUNTRIES, PHONE_RULES } from "@/lib/store-market";

/**
 * Shipping address form fields for `FormModal entity="address"` (storefront
 * checkout and account pages).
 * @param {{isEditing: boolean}} context
 * @returns {{title: string, subtitle: string, fields: Array<object>}}
 */
export function buildAddressSchema({ isEditing }) {
  return {
    title: isEditing ? "Edit Address" : "Add New Address",
    subtitle: isEditing
      ? "Update your delivery recipient details, street address, and preferences."
      : "Add a shipping address for smooth delivery and one-click checkout.",
    fields: [
      {
        name: "fullName",
        label: "Full Name",
        type: "text",
        required: true,
        minLength: 2,
        maxLength: 100,
        pattern: "(?=.*[A-Za-z])[A-Za-z .'-]+",
        title: "Enter a name using letters, spaces, apostrophes, periods, or hyphens.",
        placeholder: "Recipient Full Name (e.g. Aarav Sharma)",
      },
      {
        name: "phone",
        label: "Phone Number",
        type: "tel",
        required: true,
        inputMode: "tel",
        maxLength: 24,
        pattern: PHONE_RULES.pattern,
        title: PHONE_RULES.title,
        placeholder: PHONE_RULES.placeholder,
      },
      {
        name: "tag",
        label: "Address Type / Tag",
        type: "select",
        defaultValue: "Home",
        options: [
          { value: "Home", label: "Home" },
          { value: "Work", label: "Work / Office" },
          { value: "Other", label: "Other" },
        ],
      },
      {
        name: "country",
        label: "Country",
        type: "select",
        required: true,
        defaultValue: DEFAULT_COUNTRY,
        options: DESTINATION_COUNTRIES.map((country) => ({ value: country, label: country })),
      },
      {
        name: "line1",
        label: "Street Address Line 1",
        type: "text",
        span: "wide",
        required: true,
        minLength: 5,
        maxLength: 200,
        pattern: "(?=.*[A-Za-z0-9])[A-Za-z0-9 .,#/'-]+",
        title: "Enter a valid street address using letters, numbers, and common punctuation.",
        placeholder: "House / Flat No., Apartment, Building, Street",
      },
      {
        name: "line2",
        label: "Address Line 2 (Optional)",
        type: "text",
        span: "wide",
        maxLength: 200,
        pattern: "(?=.*[A-Za-z0-9])[A-Za-z0-9 .,#/'-]+",
        title: "Enter a valid address using letters, numbers, and common punctuation.",
        placeholder: "Area, Landmark, Sector, Colony",
      },
      {
        name: "city",
        label: "City",
        type: "text",
        required: true,
        minLength: 2,
        maxLength: 80,
        pattern: "(?=.*[A-Za-z])[A-Za-z .'-]+",
        title: "Enter a city using letters, spaces, apostrophes, periods, or hyphens.",
        placeholder: "City / District",
      },
      {
        name: "state",
        label: "State / Province",
        type: "text",
        minLength: 2,
        maxLength: 80,
        pattern: "(?=.*[A-Za-z])[A-Za-z .'-]+",
        title: "Enter a state using letters, spaces, apostrophes, periods, or hyphens.",
        placeholder: "State / Province",
      },
      {
        name: "postalCode",
        label: IS_INTERNATIONAL_STORE ? "Postal / ZIP Code" : "Postal Code (PIN)",
        type: "text",
        required: true,
        inputMode: IS_INTERNATIONAL_STORE ? "text" : "numeric",
        maxLength: 10,
        pattern: (form) => form.country === "India"
          ? "[1-9][0-9]{5}"
          : "[A-Za-z0-9][A-Za-z0-9 -]{1,9}",
        title: IS_INTERNATIONAL_STORE
          ? "Enter a valid postal code for the selected country."
          : "Enter a 6-digit PIN code for India, or a valid postal code for the selected country.",
        placeholder: IS_INTERNATIONAL_STORE ? "e.g. 10001" : "e.g. 110001",
      },
      {
        name: "isDefault",
        label: "Make this my default shipping address",
        type: "checkbox",
        span: "wide",
        defaultValue: false,
      },
    ],
  };
}

/**
 * Trim address text fields and coerce the default flag (mutates `payload`).
 * @param {object} payload
 */
export function normalizeAddressPayload(payload) {
  if (payload.fullName) payload.fullName = String(payload.fullName).trim();
  if (payload.phone) payload.phone = String(payload.phone).trim();
  if (payload.line1) payload.line1 = String(payload.line1).trim();
  if (payload.line2) payload.line2 = String(payload.line2).trim();
  if (payload.city) payload.city = String(payload.city).trim();
  if (payload.state) payload.state = String(payload.state).trim();
  if (payload.postalCode)
    payload.postalCode = String(payload.postalCode).trim();
  if (payload.country) payload.country = String(payload.country).trim();
  if (payload.tag) payload.tag = String(payload.tag).trim();
  if (payload.isDefault !== undefined)
    payload.isDefault = Boolean(payload.isDefault);
}

import { INDIAN_STATES } from "@/constants/indian-states";
import { INTERNATIONAL_COUNTRIES } from "@/constants/countries";
import { IS_INTERNATIONAL_STORE, PHONE_RULES } from "@/lib/store-market";

/*
 * The `pattern` values below mirror the checks the API makes (see
 * `validateAddressInput` in backend/src/routes/userRoutes.js). Browsers compile
 * them with the regex `v` flag, where "-" and "/" inside [...] must be escaped;
 * unescaped, the whole pattern is ignored and the field is not checked at all.
 */

/**
 * State, postal code and country fields. The Indian store delivers within
 * India only: there is no country field and the state is chosen from a list.
 * The international store asks for the country, an optional state or
 * province and a postal / ZIP code in that country's format.
 */
const REGION_FIELDS = IS_INTERNATIONAL_STORE
  ? [
      {
        name: "state",
        label: "State / Province / Region",
        type: "text",
        maxLength: 80,
        pattern: "(?=.*[\\p{L}\\p{N}])[\\p{L}\\p{M}\\p{N} .'’\\-]+",
        title: "Enter a state, province or region using letters, numbers, spaces, apostrophes, periods, or hyphens.",
        placeholder: "e.g. California (optional)",
        autoComplete: "address-level1",
      },
      {
        name: "postalCode",
        label: "Postal / ZIP Code",
        type: "text",
        required: true,
        maxLength: 12,
        pattern: "[A-Za-z0-9][A-Za-z0-9 \\-]{1,11}",
        title: "Enter the postal or ZIP code of the delivery address.",
        placeholder: "e.g. 94105 or SW1A 1AA",
        autoComplete: "postal-code",
      },
      {
        name: "country",
        label: "Country",
        type: "select",
        required: true,
        placeholder: "Select country",
        options: INTERNATIONAL_COUNTRIES,
        autoComplete: "country-name",
      },
    ]
  : [
      {
        name: "state",
        label: "State",
        type: "select",
        required: true,
        placeholder: "Select state",
        options: INDIAN_STATES,
      },
      {
        name: "postalCode",
        label: "Postal Code (PIN)",
        type: "text",
        required: true,
        inputMode: "numeric",
        maxLength: 6,
        pattern: "[1-9][0-9]{5}",
        title: "Enter a valid 6-digit PIN code.",
        placeholder: "e.g. 110001",
      },
    ];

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
        pattern: "(?=.*\\p{L})[\\p{L}\\p{M} .'’\\-]+",
        title: "Enter a name using letters, spaces, apostrophes, periods, or hyphens.",
        placeholder: IS_INTERNATIONAL_STORE ? "Recipient full name" : "Recipient Full Name (e.g. Aarav Sharma)",
      },
      {
        name: "phone",
        label: "Phone Number",
        type: "tel",
        required: true,
        inputMode: "tel",
        maxLength: IS_INTERNATIONAL_STORE ? 24 : 16,
        pattern: PHONE_RULES.pattern,
        title: PHONE_RULES.title,
        placeholder: PHONE_RULES.placeholder,
        ...(IS_INTERNATIONAL_STORE
          ? { help: "Required by the postal service to deliver your parcel." }
          : {}),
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
        name: "line1",
        label: "Street Address Line 1",
        type: "text",
        span: "wide",
        required: true,
        minLength: 5,
        maxLength: 200,
        pattern: "(?=.*[\\p{L}\\p{N}])[\\p{L}\\p{M}\\p{N} .,#\\/'’\\-]+",
        title: "Enter a valid street address using letters, numbers, and common punctuation.",
        placeholder: IS_INTERNATIONAL_STORE ? "Street address, house or building number" : "House / Flat No., Apartment, Building, Street",
      },
      {
        name: "line2",
        label: "Address Line 2 (Optional)",
        type: "text",
        span: "wide",
        maxLength: 200,
        pattern: "(?=.*[\\p{L}\\p{N}])[\\p{L}\\p{M}\\p{N} .,#\\/'’\\-]+",
        title: "Enter a valid address using letters, numbers, and common punctuation.",
        placeholder: IS_INTERNATIONAL_STORE ? "Apartment, suite, unit, building" : "Area, Landmark, Sector, Colony",
      },
      {
        name: "city",
        label: "City",
        type: "text",
        required: true,
        minLength: 2,
        maxLength: 80,
        pattern: "(?=.*\\p{L})[\\p{L}\\p{M} .'’\\-]+",
        title: "Enter a city using letters, spaces, apostrophes, periods, or hyphens.",
        placeholder: IS_INTERNATIONAL_STORE ? "City / Town" : "City / District",
      },
      ...REGION_FIELDS,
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
  // The Indian store delivers within India only; abroad the customer picks the country.
  payload.country = IS_INTERNATIONAL_STORE ? String(payload.country || "").trim() : "India";
  if (payload.tag) payload.tag = String(payload.tag).trim();
  if (payload.isDefault !== undefined)
    payload.isDefault = Boolean(payload.isDefault);
}

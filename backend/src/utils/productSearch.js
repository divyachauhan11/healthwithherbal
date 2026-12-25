const escapeRegex = require("./escapeRegex");

/** Fields a shopper or admin expects a search word to be found in. */
const NAME_FIELDS = ["title", "brand", "category", "sku"];
const NAME_AND_DESCRIPTION_FIELDS = [...NAME_FIELDS, "description"];

/**
 * Words of a search box value (at most 8, 100 characters in total).
 * @param {*} value
 * @returns {string[]}
 */
const searchTerms = (value) =>
  String(value || "").trim().slice(0, 100).split(/\s+/).filter(Boolean).slice(0, 8);

/**
 * MongoDB filter matching products that contain every search word, in any of
 * `fields`, case-insensitively and anywhere in the text. Unlike a `$text`
 * search this finds partial words, so results appear while the word is still
 * being typed ("ashwa" finds "Ashwagandha") and SKUs match by fragment.
 * @param {*} value Search box value.
 * @param {string[]} [fields]
 * @returns {object|null} Null when there is nothing to search for.
 */
function productSearchFilter(value, fields = NAME_FIELDS) {
  const terms = searchTerms(value);
  if (!terms.length) return null;
  return {
    $and: terms.map((term) => {
      const pattern = new RegExp(escapeRegex(term), "i");
      return { $or: fields.map((field) => ({ [field]: pattern })) };
    }),
  };
}

module.exports = { productSearchFilter, searchTerms, NAME_FIELDS, NAME_AND_DESCRIPTION_FIELDS };

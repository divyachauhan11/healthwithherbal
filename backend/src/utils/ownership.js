/**
 * MongoDB filters that limit a query to the records of the signed-in customer.
 *
 * A record belongs to a customer when it carries their user id, or when it
 * carries their account email (orders and addresses saved before records were
 * linked to a user id). The account email is proven at sign-in (email OTP or
 * Google); the phone number is not, so it is never used to claim records.
 */

const { STORE_ORDERS_FILTER } = require("../services/storeMarket");

const accountEmail = (user) => String(user?.email || "").trim().toLowerCase();

/**
 * @param {{_id: *, email?: string}} user Signed-in customer (`req.user`).
 * @returns {object} Filter for the `Order` collection.
 */
function ownOrdersFilter(user) {
  const email = accountEmail(user);
  return {
    // Each storefront shows the orders placed in it: an order from the other
    // store is in another currency and is handled there.
    ...STORE_ORDERS_FILTER,
    $or: [
      { userId: user._id },
      ...(email
        ? [{ "customer.email": email }, { guestEmail: email }, { "shippingAddress.email": email }]
        : []),
    ],
  };
}

/**
 * @param {{_id: *, email?: string}} user Signed-in customer (`req.user`).
 * @returns {object} Filter for the `Address` collection.
 */
function ownAddressesFilter(user) {
  const email = accountEmail(user);
  return { $or: [{ userId: user._id }, ...(email ? [{ userEmail: email }] : [])] };
}

module.exports = { ownOrdersFilter, ownAddressesFilter };

# Healthwithherbal

Online store for herbal and Ayurvedic products.

| Folder | What it is |
| --- | --- |
| `frontend/` | Next.js 15 storefront and admin portal (`/admin`). Proxies `/api/*` to the API. |
| `backend/` | Express 4 API on MongoDB (Mongoose 9). Payments through PayU hosted checkout, email through Brevo, images on Cloudinary. |

Requirements: Node.js 20.19 or newer, and a MongoDB database.

## Run it locally

```bash
# 1. API
cd backend
cp .env.example .env        # then fill in MONGODB_URI and ADMIN_SESSION_SECRET (see below)
npm ci
npm run db:init             # creates collections and indexes
npm run admin:create        # creates the first admin from ADMIN_EMAIL / ADMIN_PASSWORD
npm run dev                 # http://localhost:4000/api/health

# 2. Storefront (second terminal)
cd frontend
cp .env.example .env.local
npm ci
npm run dev                 # http://localhost:3000, admin portal at /admin
```

Unless `API_SERVER_URL` is set, the storefront talks to the API on
`http://127.0.0.1:4000/api`.
Without a Brevo key, sign-in codes are printed in the API log and returned in
the response so you can sign in; this shortcut is off when `NODE_ENV=production`.

There is no product seed script: a new database starts empty, and products,
categories and brands are added in the admin portal.

Checks: `npm test` in `backend/` (unit tests), `npm run lint` and
`npm run build` in `frontend/`.

## Keys and settings you must add

No secret is stored in this repository. Each app has an `.env.example` listing
every setting; the real values go in `backend/.env` and `frontend/.env.local`
locally (both git-ignored), or in the hosting panel's environment variables in
production. **Never commit a real key.**

### Backend (`backend/.env`)

| Setting | Needed for | Where to get it |
| --- | --- | --- |
| `MONGODB_URI` | Everything. The API does not start without it. | MongoDB Atlas → Connect → Drivers. |
| `ADMIN_SESSION_SECRET` | All sign-ins (customer and admin) and order receipts. Must be 32+ random characters; production refuses to start otherwise. | Generate: `openssl rand -base64 48`. |
| `WEB_ORIGIN` | CORS, links in emails, the redirect after payment. Must be `https://…` in production. | Your public site URL, e.g. `https://www.healthwithherbal.in`. |
| `NODE_ENV=production` | Startup checks; turns off development shortcuts. | — |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Creating the first admin (`npm run admin:create`). | Choose them; password 12+ characters. Can be removed once the admin exists. |
| `PAYU_KEY`, `PAYU_SALT` | Online payment. Without them checkout reports payment as unavailable. | PayU dashboard → Payment Gateway → Integration details. |
| `PAYU_ENVIRONMENT` | `test` (sandbox) or `production`. | Switch to `production` only with the live key and salt. |
| `PAYU_CALLBACK_URL` | Optional; defaults to `<WEB_ORIGIN>/api/orders/payu/callback`. Must be public `https`. | — |
| `BREVO_API_KEY`, `BREVO_SENDER_EMAIL`, `BREVO_SENDER_NAME` | Sign-in codes, password resets, contact and return emails. In production, sign-in codes are refused without it. | Brevo → SMTP & API → API keys. The sender must be a verified sender in Brevo. |
| `CONTACT_EMAIL` | Inbox for contact-form and return/exchange messages. | Your support address. |
| `GOOGLE_CLIENT_ID` | Google sign-in. | Google Cloud Console → APIs & Services → Credentials → OAuth 2.0 Client ID (Web application). |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Image uploads in the admin portal and return photos. | Cloudinary console → API Keys. |
| `STORE_CURRENCY`, `INR_PER_USD`, `INTERNATIONAL_SHIPPING_USD` | Which store this deployment is. See "Indian store and international store". | Your choice of rate and fee. |
| `TRUST_PROXY` | Correct per-visitor rate limits behind a proxy. Default 1 in production. | Number of proxies in front of the API; add 1 if a CDN sits in front of the host's web server. |

On start the API logs one `[config]` line for each optional integration that is
switched off because its keys are missing.

### Frontend (`frontend/.env.local`, or the build environment in production)

These are read when the app is **built**, so rebuild after changing one. None of
them is secret.

| Setting | Needed for |
| --- | --- |
| `API_SERVER_URL` | Where `/api/*` is proxied. Defaults to `http://127.0.0.1:4000/api`; a deployed site must set it to its API (e.g. `https://api.healthwithherbal.in/api`). |
| `NEXT_PUBLIC_STORE_CURRENCY` | `INR` (default) or `USD`; must match the API's `STORE_CURRENCY`. |
| `NEXT_PUBLIC_GOOGLE_CLIENT_ID` | Shows the Google button. Must be the same client ID as the backend's `GOOGLE_CLIENT_ID`. |
| `NEXT_PUBLIC_INSTAGRAM_URL` | Shows the Instagram icon in the footer. Empty (the default) hides it. |
| `NEXT_PUBLIC_FACEBOOK_URL` | Facebook icon in the footer. Empty hides it. |

### Third-party dashboards

These cannot be set from code:

- **Google sign-in**: in the OAuth client, add every site origin under
  *Authorized JavaScript origins* (`https://www.healthwithherbal.in`,
  `http://localhost:3000` for development). A missing origin shows an error
  inside Google's popup.
- **PayU**: set the payment webhook to
  `https://<site>/api/orders/payu/webhook`. The webhook completes orders whose
  browser return failed (closed tab, network drop).
- **Brevo**: verify the sender address or domain, otherwise emails are rejected.
- **MongoDB Atlas**: allow the server's IP under Network Access.

## Indian store and international store

The same code runs two separate stores. Which one a deployment is comes from
two settings that must agree:

| | Indian store (default) | International store |
| --- | --- | --- |
| Backend `STORE_CURRENCY` | `INR` | `USD` |
| Frontend `NEXT_PUBLIC_STORE_CURRENCY` (build time) | `INR` | `USD` |
| Prices | Rupee prices as entered | The product's USD prices |
| Delivers to | India and the countries below | United States, United Kingdom, Canada, Australia, United Arab Emirates (not India) |
| Shipping | Free standard, ₹99 express, ₹450 international | Flat `INTERNATIONAL_SHIPPING_USD` |
| Phone numbers | 10-digit Indian mobile | Any number with its country code |
| Charged through PayU in | INR | USD |

To run the international store, deploy the backend and the frontend a second
time (their own domain, e.g. `global.healthwithherbal.in` and its API) with:

```bash
# backend environment
STORE_CURRENCY=USD
INR_PER_USD=85                    # your rate; required
INTERNATIONAL_SHIPPING_USD=15     # your flat fee; optional
WEB_ORIGIN=https://<international site>

# frontend build environment
NEXT_PUBLIC_STORE_CURRENCY=USD
API_SERVER_URL=https://<international API>/api
```

How it works:

- **USD prices** are entered per product in the admin portal ("International
  regular price" and "International sale price"). A product without them is
  sold in the international store at its rupee price divided by `INR_PER_USD`.
- **Coupons** are entered in rupees. The international store converts fixed
  amounts, minimum order values and caps at `INR_PER_USD`; percentages apply
  as they are.
- **Both stores can use one database** (same `MONGODB_URI`): one catalogue and
  one admin team. Every order records its currency. Each storefront shows a
  customer only the orders placed in that store, and the admin dashboard's
  revenue counts only that store's orders.
- If the frontend and API disagree about the store, the browser console logs a
  "Store mismatch" error and prices appear under the wrong currency symbol.

Before taking USD payments:

- **Ask PayU to enable multi-currency / international payments** on the
  merchant account. The international store sends `transactionCurrency=USD`
  with each payment; without that enablement PayU rejects the payment or
  charges the number as rupees. This could not be tested against PayU, so make
  one real sandbox payment and check the currency in the PayU dashboard first.
- Use a separate PayU key and salt if PayU issues one for the USD account.

Limits of the international store today:

- With a shared database, the admin portal's order, payment, customer and
  return lists show both stores' records. Each amount is labelled with its own
  currency, but totals on those pages (customer "spent", order revenue cards)
  add rupees and dollars together. Only the dashboard separates them.
- Admin catalogue screens always show rupee prices; USD prices are visible in
  the product form.
- The shop's price sorting orders products by their rupee price. A product
  whose USD price is not in line with its rupee price can appear out of order
  in the international store.
- Announcement-bar texts are typed by admins and are shared, so a rupee offer
  written there appears in both stores.
- Tax, customs duties and country-specific address formats are not handled.

## Deploying

1. Set the backend variables above in the host's environment with
   `NODE_ENV=production`, then `npm ci --omit=dev` and `npm start` in `backend/`.
   The API exits with a list of what is wrong if a required setting is missing.
2. Build the frontend with `API_SERVER_URL` and the `NEXT_PUBLIC_*` values set
   (`npm ci && npm run build`), then `npm start`.
3. Point an uptime monitor at `/api/health`; it answers 503 when MongoDB is
   not connected.

After a dependency change, run `npm ci` on the server. The lockfile, not
`package.json`, decides the installed versions.

## How the parts fit

- **Storefront data**: the browser first loads `GET /api/store/init`
  (categories, brands, coupons, settings and the home page's product
  sections). The API keeps that payload in memory
  (`backend/src/services/storeInitService.js`), refreshes it in the background
  and rebuilds it right after any admin change or paid order. The shop loads
  products page by page from `GET /api/products`, with filtering, search and
  sorting done by the API, and reads the sidebar's per-category and per-brand
  counts from `GET /api/products/facets`.
- **Sessions**: signed tokens kept in the browser and sent as
  `Authorization: Bearer …`. Customer and admin tokens are different types and
  are not interchangeable.
- **A customer's data** (orders, addresses, wishlist) is always selected by the
  signed-in session, never by an id or email in the request
  (`backend/src/utils/ownership.js`).
- **Payment**: checkout creates a pending payment and sends the shopper to
  PayU. PayU reports the result twice (browser return and webhook); the API
  verifies it with PayU server-to-server, creates the order once, deducts stock
  once and redirects the shopper to `/order-confirmation`. The redirect carries
  a 24-hour receipt so the shopper can see that order even in a browser where
  they are not signed in.

## Known gaps

Left as they were, in rough order of importance:

- **Coupon usage is reserved when checkout starts**, not when payment succeeds.
  Abandoned checkouts keep the reservation, so a limited coupon can run out
  without being used.
- **Stock is not reserved during payment.** Two shoppers can both pay for the
  last unit; the second order then needs a manual refund.
- **Admin image upload** trusts the browser-reported file type and allows SVG;
  the return-photo upload accepts anonymous uploads (rate limited).
- **Active coupon codes are public** through `/api/coupons` and the store
  payload, by design of the cart's "available offers" list.
- **Customer sessions last 30 days and cannot be revoked** individually;
  changing `ADMIN_SESSION_SECRET` signs everyone out.
- **The store payload cache is per process.** Running several API processes
  works, but each refreshes on its own schedule.
- `GET /api/admin/cloudinary-status` answers 403 for everyone (its page is not
  registered in `backend/src/constants/pages.js`).

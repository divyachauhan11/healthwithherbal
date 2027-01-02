# Healthwithherbal

Online store for herbal and Ayurvedic products.

| Folder | What it is |
| --- | --- |
| `frontend/` | Next.js 15 storefront and admin portal (`/admin`). Proxies `/api/*` to the API. |
| `backend/` | Express 4 API on MongoDB (Mongoose 9). Payments through PayU hosted checkout, email through Brevo, images on Cloudinary. |

Requirements: Node.js 20.19 or newer, and a MongoDB database.

The same code runs two stores, as two separate deployments: the **Indian
store** (rupees, delivery within India) and the **international store** (US
dollars, delivery outside India). See [Two stores](#two-stores-india-and-international).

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
| `STORE_MARKET` | Which store this deployment is: `india` (default) or `international`. | See [Two stores](#two-stores-india-and-international). |
| `MONGODB_URI` | Everything. The API does not start without it. One database per store. | MongoDB Atlas → Connect → Drivers. |
| `ADMIN_SESSION_SECRET` | All sign-ins (customer and admin) and order receipts. Must be 32+ random characters; production refuses to start otherwise. | Generate: `openssl rand -base64 48`. |
| `WEB_ORIGIN` | CORS, links in emails, the redirect after payment. Must be `https://…` in production. | Your public site URL, e.g. `https://www.healthwithherbal.in`. |
| `NODE_ENV=production` | Startup checks; turns off development shortcuts. | — |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Creating the first admin (`npm run admin:create`). | Choose them; password 12+ characters. Can be removed once the admin exists. |
| `PAYU_KEY`, `PAYU_SALT` | Online payment. Without them checkout reports payment as unavailable. | PayU dashboard → Payment Gateway → Integration details. |
| `PAYU_ENVIRONMENT` | `test` (sandbox) or `production`. | Switch to `production` only with the live key and salt. |
| `PAYU_CALLBACK_URL` | Where PayU sends the shopper after paying. Optional; defaults to `<WEB_ORIGIN>/api/orders/payu/callback` (through the storefront's `/api` proxy). Must be public `https`. When the API has its own address, set it to the API itself (e.g. `https://api.healthwithherbal.in/api/orders/payu/callback`) so the payment return does not depend on the storefront build. | — |
| `BREVO_API_KEY`, `BREVO_SENDER_EMAIL`, `BREVO_SENDER_NAME` | Sign-in codes, password resets, contact and return emails. In production, sign-in codes are refused without it. | Brevo → SMTP & API → API keys. The sender must be a verified sender in Brevo. |
| `CONTACT_EMAIL` | Inbox for contact-form and return/exchange messages. | Your support address. |
| `GOOGLE_CLIENT_ID` | Google sign-in. | Google Cloud Console → APIs & Services → Credentials → OAuth 2.0 Client ID (Web application). |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Image uploads in the admin portal and return photos. | Cloudinary console → API Keys. |
| `TRUST_PROXY` | Correct per-visitor rate limits behind a proxy. Default 1 in production. | Number of proxies in front of the API; add 1 if a CDN sits in front of the host's web server. |

On start the API logs one `[config]` line for each optional integration that is
switched off because its keys are missing.

### Frontend (`frontend/.env.local`, or the build environment in production)

These are read when the app is **built**, so rebuild after changing one. None of
them is secret.

| Setting | Needed for |
| --- | --- |
| `NEXT_PUBLIC_STORE_MARKET` | Which store this build is: `india` (default) or `international`. Must match the API's `STORE_MARKET`. |
| `API_SERVER_URL` | Where `/api/*` is proxied. Defaults to `http://127.0.0.1:4000/api`; a deployed site must set it to its API (e.g. `https://api.healthwithherbal.in/api`). An address without a path gets `/api` added. |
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
  `https://<api address>/api/orders/payu/webhook`. The webhook completes orders
  whose browser return failed (closed tab, network drop).
- **Brevo**: verify the sender address or domain, otherwise emails are rejected.
- **MongoDB Atlas**: allow the server's IP under Network Access.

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

## Two stores: India and international

`STORE_MARKET` (API) and `NEXT_PUBLIC_STORE_MARKET` (storefront build) choose
the store. Design, admin portal and features are the same; this differs:

| | Indian store (`india`, the default) | International store (`international`) |
| --- | --- | --- |
| Currency | Rupees (INR) | US dollars (USD) |
| Delivers to | India | Every country except India |
| Shipping | One option, flat ₹100 unless changed in the admin portal | **Standard Shipping**, free, 10-25 business days, or **Priority Shipping**, 3-7 business days, US$12.99 unless changed in the admin portal |
| Address form | Indian state list, 6-digit PIN, Indian mobile number | Country list, optional state/province, postal/ZIP code, mobile number with country code (required) |
| Contact inbox (default) | `healthwithherbal.sales@gmail.com` | `healthwithherbalindia@gmail.com` |
| Site address (sitemap, policies) | `healthwithherbal.in` | `healthwithherbal.com` |

Each store has one shipping charge that is edited in the admin portal under
**Settings → Shipping charges**: the delivery charge of the Indian store
(0 makes delivery free) and the Priority Shipping charge of the international
store. A new charge applies to orders placed after it is saved, and the bag,
checkout, home page, product pages and shipping policy show the charge in force.

Each store publishes `/sitemap.xml` (fixed pages, every product on sale and
every published article), `/robots.txt` and a Sitemap page at
`/pages/sitemap`, all under its own address. Set `NEXT_PUBLIC_SITE_URL` in the
storefront build only when a store is served from another address.

**Nothing is shared between the two stores.** The international store is a
second deployment (its own API process and its own storefront build) with its
own values for every setting:

1. A new, empty MongoDB database → `MONGODB_URI`. Run `npm run db:init` and
   `npm run admin:create` against it. Prices entered in its admin portal are
   in US dollars; nothing is converted from the Indian store.
2. Its own `ADMIN_SESSION_SECRET`, `WEB_ORIGIN` (the international site's
   address) and `PAYU_CALLBACK_URL`.
3. Its own PayU merchant account (`PAYU_KEY`, `PAYU_SALT`), Brevo account
   (`BREVO_API_KEY`, sender) and Cloudinary account or folder.
4. `STORE_MARKET=international` in the API environment and
   `NEXT_PUBLIC_STORE_MARKET=international` plus that API's `API_SERVER_URL`
   in the storefront's build environment.

Two safeguards catch a mix-up: the API records which store a database belongs
to and refuses to start against the other store's database, and a storefront
built for one store shows an error instead of prices when its API is the
other store's.

**PayU and US dollars.** The API sends `transactionCurrency=USD` and the
payer's billing address with each international payment. PayU only charges in
a foreign currency on a merchant account with international payments
(multi-currency) enabled, which PayU switches on per account. Before going
live, make a payment in PayU's test mode and confirm on the PayU dashboard
that it was taken in USD; on an account without that feature the amount could
be charged as rupees.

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
  they are not signed in. A payment that is still pending is asked about again
  at PayU (`backend/src/services/payuSettlement.js`): on every read of the
  confirmation page, and in the background once a minute for payments due a
  check (first after two minutes, then at growing intervals for seven days).
  So a lost return or a bank that confirms late still ends in a paid order.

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

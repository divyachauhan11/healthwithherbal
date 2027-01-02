# Healthwithherbal API

Express 4 API on MongoDB. Setup, the full list of environment variables and
deployment notes are in the [root README](../README.md); `.env.example` in this
folder lists every setting.

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the API and restart on file changes. |
| `npm start` | Start the API. |
| `npm test` | Unit tests (`test/`). |
| `npm run db:init` | Create collections and indexes. |
| `npm run admin:create` | Create the first admin from `ADMIN_EMAIL` / `ADMIN_PASSWORD`. Add `-- --reset-password` to reset an existing one. |
| `npm run test:auth` | End-to-end sign-in and sign-up check against the configured database (expects an existing customer account). |
| `npm run test:cloudinary` | Check the Cloudinary credentials. |

## Layout

| Path | Contents |
| --- | --- |
| `src/server.js` | Process start, graceful shutdown. |
| `src/app.js` | Middleware and route mounting. |
| `src/config.js` | Environment parsing and startup validation. |
| `src/routes/` | One file per API area; `admin*Routes.js` are mounted under `/api/admin` behind admin sign-in and page access. |
| `src/middleware/` | Sessions (`userSession.js`, `adminAuth.js`), validation, error handling. |
| `src/services/` | PayU, Brevo, Cloudinary, inventory, pricing, the cached store payload. |
| `src/models/` | Mongoose models. |
| `src/utils/` | Small shared helpers (ownership filters, order receipts, crypto, caching). |

## PayU hosted checkout

The merchant salt stays on the server. Configure `PAYU_KEY`, `PAYU_SALT` and
`PAYU_ENVIRONMENT`, and make sure the callback URL
(`PAYU_CALLBACK_URL`, default `<WEB_ORIGIN>/api/orders/payu/callback`) is
publicly reachable over HTTPS, including for sandbox testing. Set PayU's
payment webhook to `https://<site>/api/orders/payu/webhook`. Switch
`PAYU_ENVIRONMENT` to `production` and use the live key and salt only after a
successful sandbox payment.

The browser return (`/payu/callback`) always redirects the shopper to the
storefront's `/order-confirmation` page with `payment=success|failed|pending`.
`pending` means the result could not be confirmed yet; the page re-checks and
the webhook completes the order.

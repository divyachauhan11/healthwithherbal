# Catalog loading and deployment

The storefront does not download the complete catalog. `/api/store/init`
returns navigation data and three homepage selections (6 latest, 4 top rated,
4 featured). The shop requests 24 products at a time. Admin Products and Low
Stock request 25 rows by default, with a maximum of 50.

## Deploy

1. Deploy/restart the backend first. Startup creates the Product search and
   sorting indexes before accepting traffic. The MongoDB account needs index
   creation permissions; the first index build can take longer than later starts.
2. Set these frontend **production build** environment variables:
   ```dotenv
   NEXT_PUBLIC_API_URL=/api
   API_SERVER_URL=https://api.healthwithherbal.in/api
   ```
3. Rebuild and deploy the frontend. The new frontend and backend must be deployed
   together because product lists now return page metadata and product editing
   loads a single complete record.

## API

- `GET /api/products?page=1&limit=24&q=amla&sort=price_asc`
  returns `{items, total, page, limit, pages}`. The maximum limit is 48.
- Repeated `category`, `brand` and `concern` parameters support multiple filters.
  `viewCategory` carries the child names of a parent category. Filters and
  search are applied before counting, sorting and paginating.
- Search uses MongoDB's text index (whole words, with stemming), rather than
  scanning product descriptions in the browser. Concern matching retains the
  existing keyword behavior.
- `GET /api/products/:id` supports public numeric IDs, MongoDB IDs and slugs,
  and returns a complete active product, including its description.
- `GET /api/products/lookup?ids=868,869` returns at most 100 active summaries.
  The frontend batches these lookups when restoring cart/wishlist products.
- Authenticated `/api/admin/products` and `/api/admin/low-stock` accept `page`,
  `limit`, `q`, `sort` and `direction`. Low Stock also accepts
  `stock=all|out|critical|warning`. Admin product editing fetches
  `/api/admin/products/:id`, which includes inactive products.
- Dashboard inventory previews are capped at 7; counts and inventory values
  are calculated over the complete database, not over the current page.

## Verification

```sh
npm run test:catalog --prefix backend
npm run test:catalog --prefix frontend
cd backend
npm run test:catalog:integration
```

The integration checks read the configured database without changing product
records; run after the backend has installed its indexes. Client cache tests
include 100,000 synthetic summaries. Database checks use the existing catalog;
these are not a production load test with 100,000 database records. Deep offset
pages and keyword concern filters should be measured as the catalog grows;
query indexes, cursor pagination or a dedicated search service may be needed
for higher traffic.

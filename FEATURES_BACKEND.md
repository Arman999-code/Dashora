# Product, inventory, and admin features

The backend feature is kept in `server/catalog.js`, with a separate integration test in `server/catalog.test.js`. It registers its routes through `createAuthApp` so the existing account routes and their data remain intact. The catalogue tables are created in the existing SQLite database and seeded from the starter catalogue the first time the API starts.

## Local use

```powershell
npm install
npm run dev
```

Open `http://localhost:5173/admin` for the admin workspace. The local-only default admin password is `admin123`. Set `ADMIN_PASSWORD` to a strong value before sharing the local instance. Production mode refuses admin sign-in until `ADMIN_PASSWORD` is configured; serve the app over HTTPS so admin session cookies are secure.

The storefront reads active products from the API. Checkout creates a persisted demo order using server-side prices, validates available stock, and decrements inventory. Orders and inventory updates are visible in the admin workspace. Cancelling an order restores its stock. Payments and real deliveries are not supported.

## REST endpoints

Public:

- `GET /api/products` — active catalogue items with current stock.
- `GET /api/inventory` and `GET /api/inventory/:productId` — inventory quantities.
- `POST /api/orders` — validate and create a demo order from `{ customer, phone, address, items: [{ id, quantity }] }`.

Admin session:

- `POST /api/admin/login` with `{ password }`; `GET /api/admin/me`; `POST /api/admin/logout`.

Admin catalogue and inventory (require the admin session cookie):

- `GET /api/admin/products`
- `POST /api/admin/products`
- `PATCH /api/admin/products/:productId`
- `DELETE /api/admin/products/:productId` — hides the item without deleting order history.
- `PATCH /api/admin/inventory/:productId` with `{ quantity }`

Admin order management:

- `GET /api/admin/orders`
- `PATCH /api/admin/orders/:orderId/status` with `{ status }`. Allowed flow: pending → confirmed → preparing → out for delivery → delivered; pending, confirmed, or preparing orders may instead be cancelled.

## Verification

Run `npm test` for API integration and authentication tests, and `npm run build` for the frontend production build. The API listens on `http://127.0.0.1:3001`; Vite proxies `/api` requests to it.

To keep merges with the storefront branch small, most new work lives in dedicated files. The existing app/router, API factory, storefront catalogue, and checkout have only the integration changes needed to expose and use these features.

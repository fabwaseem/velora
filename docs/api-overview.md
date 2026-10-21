# API overview

Base: `/api/v1` on the API origin (dev: `http://localhost:4000`).
**Interactive docs: Swagger UI at `/api/docs`**, OpenAPI JSON at
`/api/docs-json`. All errors use the envelope
`{ statusCode, error, message, path, timestamp, correlationId }`.
Money fields are integer cents (`…Cents`).

## Public

| Route | Description |
| --- | --- |
| `GET /health` | DB + Redis + memory health |
| `GET /catalog/products` | List — `q, categories, collections, colors, sizes, maxPriceCents, inStockOnly, onSaleOnly, sort (featured\|price-asc\|price-desc\|rating\|newest), page, limit` |
| `GET /catalog/products/:slug` | Product detail |
| `GET /catalog/products/:slug/related` | Related products (≤ 8) |
| `GET /catalog/products/:slug/reviews` | Approved reviews + rating summary |
| `GET /catalog/categories[/:slug]` | Categories (detail includes products) |
| `GET /catalog/collections[/:slug]` | Collections (detail includes products) |
| `GET /catalog/bestsellers` · `/new-arrivals` · `/sale` | Curated lists |
| `GET /catalog/search` | Same semantics as list `q` |
| `GET /catalog/facets` | Filter facets + price range |
| `GET /checkout/shipping-methods` | Active shipping methods |
| `GET /orders/track/:orderNumber?email=` | Public tracking (email must match the order) |
| `POST /payments/webhook/:provider` | Provider webhooks (signature-verified) |
| `POST /auth/sign-up/email`, `POST /auth/sign-in/email`, `POST /auth/sign-out`, `GET /auth/get-session` | Better Auth |

## Authenticated (cookie session)

| Route | Description |
| --- | --- |
| `GET /account/me`, `PATCH /account/me`, `DELETE /account/me` | Profile (delete = soft) |
| `GET/POST /account/addresses`, `PATCH/DELETE /account/addresses/:id`, `POST /account/addresses/:id/default` | Addresses with default handling |
| `GET /account/notifications`, `POST /account/notifications/:id/read`, `POST /account/notifications/read-all` | In-app notifications |
| `GET /account/reviews` | Own reviews incl. pending |
| `GET /cart`, `POST /cart/items`, `PATCH/DELETE /cart/items/:id` | Server cart |
| `POST /cart/merge` | Merge a guest cart into the server cart (on sign-in) |
| `POST /cart/coupon`, `DELETE /cart/coupon` | Attach/detach a coupon |
| `GET /wishlist`, `POST /wishlist`, `DELETE /wishlist/:productSlug` | Server wishlist |
| `POST /reviews`, `POST /reviews/:id/helpful` | Create review (verified-purchase auto-flag), helpful vote |
| `POST /checkout` | Checkout — `Idempotency-Key` header required |
| `GET /orders`, `GET /orders/:orderNumber` | Order history/detail |
| `POST /orders/:orderNumber/cancel` · `/return` | Cancel (restores stock), request return |

## Admin (`ADMIN` role only — everything audit-logged)

| Route | Description |
| --- | --- |
| `GET /admin/stats` | Dashboard aggregates (revenue, orders, customers, status counts, low stock, pending reviews) |
| `GET /admin/reports/revenue?days=` · `/admin/reports/top-products` | Reports from real order data |
| `GET/POST /admin/products`, `GET/PATCH/DELETE /admin/products/:id` | Product CRUD (`:id` = id or slug; delete = deactivate) |
| `POST/DELETE /admin/products/:id/images[/:imageId]`, `POST/PATCH/DELETE /admin/products/:id/variants[/:variantId]` | Images & variants |
| `GET/POST/PATCH/DELETE /admin/categories\|collections\|brands[/:id]` | Taxonomy CRUD |
| `POST /admin/inventory/adjust`, `GET /admin/inventory/low-stock` | Stock adjustments (movement trail) |
| `GET /admin/orders`, `GET /admin/orders/:orderNumber` | Order management |
| `POST /admin/orders/:orderNumber/transition` · `/complete-return` · `/refund` | Lifecycle via the guarded state machine |
| `GET /admin/customers`, `GET /admin/customers/:id`, `POST /admin/customers/:id/role`, `POST /admin/customers/:id/disable` | Customers (self-lockout protected) |
| `GET/POST/PATCH/DELETE /admin/promotions[/:id]`, `POST /admin/promotions/:id/active` | Coupons |
| `GET /admin/reviews`, `POST /admin/reviews/:id/approve` · `/reject` | Review moderation |
| `GET /admin/returns` | Return requests queue |
| `GET /admin/audit-log` | Audit trail |

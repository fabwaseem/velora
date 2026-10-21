# VELORA Admin Dashboard

A full admin console inside the storefront app (`apps/web/app/admin`), built
entirely on the existing Nest admin API (`apps/api/src/modules/admin`). No new
backend endpoints were required — the API already exposed a complete,
role-guarded admin surface.

## Access & security model

- Sign in on the storefront with a user whose `role` is `ADMIN`, then visit
  `/admin`.
- The shell gates the UI by session role (convenience layer). **Authorization
  is enforced by the API**: every `/admin/*` endpoint sits behind
  `RolesGuard` with `@Roles('ADMIN')` and returns 401/403 otherwise
  (verified live: anonymous calls return 401).
- All mutations are audit-logged server-side (`AuditLog`), visible under
  Administration → Audit log.
- Self-lockout protection is enforced by the API (an admin cannot demote or
  disable their own account).
- The console requires API mode (`NEXT_PUBLIC_API_URL` set); in mock mode it
  shows a configuration notice instead of dead screens.

## Modules (all live against real endpoints)

| Route | Module | Backing endpoints |
| --- | --- | --- |
| `/admin` | Overview: revenue/AOV/orders KPIs w/ period deltas, revenue chart, order-mix donut, top products, recent orders, low-stock + review alerts | `GET /admin/stats`, `GET /admin/reports/revenue`, `GET /admin/reports/top-products`, `GET /admin/orders`, `GET /admin/inventory/low-stock` |
| `/admin/products` | Searchable product table, bulk activate/deactivate/delete, CSV export + import | `GET/POST/PATCH/DELETE /admin/products` |
| `/admin/products/[id]` | Editor: details, visibility, collections, badges, brand, images (add/remove), variants + stock (add/edit/delete) | `…/products/:id`, `…/images`, `…/variants` |
| `/admin/orders` | Status-tabbed, searchable, date-ranged order table | `GET /admin/orders` |
| `/admin/orders/[orderNumber]` | Items, totals, address snapshot, timeline, status transitions (carrier/tracking enforced for SHIPPED), complete-return, refunds | `POST …/transition`, `…/complete-return`, `…/refund` |
| `/admin/returns` | Return-request queue by status, complete-return + refund routing | `GET /admin/returns` |
| `/admin/customers` (+`/[id]`) | Directory with segments (VIP/Loyal/Repeat/New), LTV; detail with order history, role management, disable/re-enable | `GET /admin/customers`, `POST …/role`, `POST …/disable` |
| `/admin/inventory` | Low-stock alerts w/ threshold, stock adjustments (delta + mandatory reason, no-negative enforced server-side), variant finder | `GET /admin/inventory/low-stock`, `POST /admin/inventory/adjust` |
| `/admin/marketing` | Coupon CRUD (percent, min spend, windows, usage caps), activate/deactivate, schedule state | `GET/POST/PATCH/DELETE /admin/promotions`, `POST …/active` |
| `/admin/catalog` | Categories / collections / brands CRUD | `/admin/categories`, `/admin/collections`, `/admin/brands` |
| `/admin/reviews` | Moderation queue (pending default), approve/reject | `GET /admin/reviews`, `POST …/approve`, `…/reject` |
| `/admin/analytics` | Revenue trend w/ range comparison, return rate, top products, CSV export | reports + stats endpoints |
| `/admin/settings` | Store profile summary, live shipping methods from checkout API, payments/integrations status | `GET /checkout/shipping-methods` |
| `/admin/administration` | Admin users, your profile, full audit log with entity filter | customers + `GET /admin/audit-log` |

Shared building blocks: `components/admin/` (shell with ⌘K command palette
incl. live search, reusable `DataTable` with pagination/selection/sorting,
SVG charts, stat cards, status badges, confirm dialogs, `useAdminQuery`).

## Backend gaps (endpoints/capabilities still to implement)

1. **Store settings persistence** — no endpoints to edit store profile, tax
   rules, currencies, or shipping zones/rates. Settings page is read-only
   (live shipping methods) + environment notes until a settings module
   (likely a `Setting` model + migration) exists.
2. **Admin notifications** — a `Notification` model exists but there are no
   admin list/read endpoints; no in-console notification centre yet (sidebar
   badges cover pending reviews + low stock).
3. **Customer address book (admin view)** — no endpoint returns a customer's
   saved addresses; the UI uses per-order address snapshots instead.
4. **Server-side sorting & product status filter** — admin list endpoints
   paginate/search but accept no `sort`/`active` params; the table sorts the
   loaded page client-side. Bulk actions loop per item (no bulk endpoint).
5. **Inventory movement history view** — adjustments are recorded
   (`InventoryMovement`) and audit-logged, but no admin endpoint lists
   movements per variant for a history screen.
6. **Direct image upload** — product images are attached by URL; the storage
   infra exists but no admin upload endpoint is wired to the editor.
7. **Richer promotions** — coupons are percent-off only (data model); no
   fixed-amount/BOGO rules, banner or announcement scheduling endpoints.
   Featured merchandising is handled via collections + product assignment.
8. **Deeper reports** — no dedicated customer/refund/inventory report
   endpoints or scheduled exports; Analytics derives from revenue +
   top-products + status aggregates.
9. **Order sub-resources** — no admin endpoints exposing payment attempts or
   shipment event streams on the order detail screen (workflow actions —
   transition/return/refund — are fully covered).
10. **Granular RBAC** — roles are `CUSTOMER`/`ADMIN` only; per-module
    permissions would need schema + guard changes.

## Operations note

Before real launch, rotate the seeded admin password and remove seed
accounts (tracked separately as a security follow-up).

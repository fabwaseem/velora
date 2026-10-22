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
| `/admin/settings` | Fully editable store settings: identity, branding (logo/favicon uploads), announcement bar, socials, SEO defaults, tax rate, free-shipping threshold, email sender + subjects, shipping-method CRUD — all persisted and driving the live storefront | `GET/PUT /admin/settings`, `/admin/shipping-methods` |
| `/admin/settings/payments` | Payment methods: card toggle, Direct Bank Deposit config (bank details, instructions, proof requirement), Cash on Delivery config (fee, min/max, zones) — both work end-to-end in checkout without Stripe credentials | `GET/PUT /admin/settings`, `GET /checkout/payment-methods` |
| `/admin/storefront` | Storefront CMS: homepage sections (add/edit/reorder/enable per type: hero, promo, featured, collections, bestsellers, testimonials, trust badges, newsletter, custom), media library with uploads. (Content pages were removed at the owner's request — About/FAQ/Support are built-in designed pages.) | `/admin/home-sections`, `/admin/media` |
| `/admin/administration` | Admin users, your profile, full audit log with entity filter | customers + `GET /admin/audit-log` |

Shared building blocks: `components/admin/` (shell with ⌘K command palette
incl. live search, reusable `DataTable` with pagination/selection/sorting,
SVG charts, stat cards, status badges, confirm dialogs, `useAdminQuery`).

## Backend gaps (endpoints/capabilities still to implement)

1. **Admin notifications** — a `Notification` model exists but there are no
   admin list/read endpoints; no in-console notification centre yet (sidebar
   badges cover pending reviews + low stock).
2. **Customer address book (admin view)** — no endpoint returns a customer's
   saved addresses; the UI uses per-order address snapshots instead.
3. **Server-side sorting & product status filter** — admin list endpoints
   paginate/search but accept no `sort`/`active` params; the table sorts the
   loaded page client-side. Bulk actions loop per item (no bulk endpoint).
4. **Inventory movement history view** — adjustments are recorded
   (`InventoryMovement`) and audit-logged, but no admin endpoint lists
   movements per variant for a history screen.
5. **Product-editor image upload** — a media library + upload endpoint now
   exists (`/admin/media`, used by Settings branding and the Storefront CMS);
   the product editor still attaches images by URL.
6. **Richer promotions** — coupons are percent-off only (data model); no
   fixed-amount/BOGO rules. Announcement/promo content is CMS-managed.
7. **Deeper reports** — no dedicated customer/refund/inventory report
   endpoints or scheduled exports; Analytics derives from revenue +
   top-products + status aggregates.
8. **Order sub-resources** — no admin endpoints exposing payment attempts or
   shipment event streams on the order detail screen (workflow actions —
   transition/return/refund — are fully covered; bank-transfer proof review
   lives on the order detail Payment panel).
9. **Granular RBAC** — roles are `CUSTOMER`/`ADMIN` only; per-module
   permissions would need schema + guard changes.

## Storefront management (settings / CMS / payments)

- **Settings** live in a singleton `StoreSettings` row; writes are validated
  against the shared zod contracts (`@repo/contracts` `storefront.ts`),
  audit-logged (`admin.settings.update`), and invalidate the Redis settings
  cache immediately. The public endpoint `GET /storefront/settings` exposes
  only storefront-safe fields — payments and email internals are never
  returned; bank details are served only via `GET /checkout/payment-methods`
  to shoppers actively checking out. Secrets stay in env vars.
- **CMS**: ordered `HomeSection` rows drive the homepage (the storefront
  falls back to the built-in section sequence when the API is unreachable,
  so the page never renders blank). The **Reset** button (Admin →
  Storefront → Homepage sections) restores the 11 seeded default sections
  — order, copy and enabled state — via `POST /admin/home-sections/reset`,
  replacing whatever the list currently holds. About/FAQ/Support are built-in designed
  pages; the earlier markdown content-pages feature was removed at the
  owner's request (the `ContentPage` table remains in the schema, unused).
- **Payments**: checkout branches on `paymentMethod`. Bank transfer orders
  sit in `PENDING_PAYMENT` with payment `AWAITING_VERIFICATION`; uploading a
  proof never pays an order — only an admin approval (order detail →
  Payment panel) marks it `SUCCEEDED` and moves the order to `PAID`.
  Rejection requires a note. COD orders collect at delivery, carry the
  configured fee, and may move `PENDING_PAYMENT → PROCESSING` directly;
  delivery settles the COD payment. Proof files are stored privately in
  Postgres and served only to the order owner or an admin.
- Migration: `20261021123000_storefront_management` (apply before deploying
  the API; migrations are not auto-applied on deploy).
- End-to-end coverage: `npm run smoke:storefront` (live) plus API specs for
  settings, checkout payment branches, and pricing rules.

## Operations note

Before real launch, rotate the seeded admin password and remove seed
accounts (tracked separately as a security follow-up).

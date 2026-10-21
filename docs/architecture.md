# VELORA — Phase 2 architecture

## Overview

VELORA is a TurboRepo monorepo:

```
apps/
  web/        Next.js 16 storefront (Phase 1 UI, unchanged)
  api/        NestJS 12 modular monolith — the Phase 2 backend
packages/
  contracts/  @repo/contracts — shared zod schemas + TS types (built to dist)
  eslint-config/, typescript-config/
```

The API is a **modular monolith**: one NestJS process, strict module
boundaries, PostgreSQL (Prisma 7) for data, Redis for cache + BullMQ queues.
The web app talks to it only when `NEXT_PUBLIC_API_URL` is set; otherwise it
runs the Phase 1 mock layer (see `docs/local-setup.md`).

## API layout (`apps/api/src`)

| Area | Contents |
| --- | --- |
| `config/` | zod-validated env (fail-fast boot), pino logging w/ correlation ids, throttler |
| `infra/prisma` | global `PrismaService` (Prisma 7 + `@prisma/adapter-pg`) |
| `infra/redis` | global ioredis client + `CacheService` (JSON cache, `velora:` prefix) |
| `infra/queue` | BullMQ queues: `mail`, `notifications`, `reservations`, `images` + processors |
| `infra/mail` | `EmailProvider` abstraction — console provider (dev), SMTP-shaped skeleton |
| `infra/storage` | `StorageProvider` abstraction — URL-passthrough provider |
| `infra/audit` | `AuditService` — writes `AuditLog` on admin mutations + auth events |
| `common/` | `AllExceptionsFilter` (error envelope), `RolesGuard`, `@Roles`, `@CurrentUser` |
| `modules/auth` | Better Auth (Prisma adapter) mounted at `/api/v1/auth/*` |
| `modules/accounts` | profile, addresses, notifications |
| `modules/catalog` | public catalog reads (Redis-cached), facets, search |
| `modules/reviews` | reviews, verified-purchase flag, moderation, helpful votes |
| `modules/pricing` | pure pricing engine (tax/shipping/discount math) |
| `modules/shop` | server cart, wishlist, coupons |
| `modules/checkout` | transactional checkout + idempotency |
| `modules/orders` | order state machine, reservations, tracking, returns |
| `modules/payments` | provider-agnostic payments, webhooks |
| `modules/admin` | ADMIN-only management + reporting (all audit-logged) |
| `modules/health` | Terminus health (DB + Redis + memory) at `GET /api/v1/health` |

Cross-cutting rules:

- **Global prefix** `/api/v1`; **Swagger UI** at `/api/docs` (OpenAPI JSON at
  `/api/docs-json`).
- **Error envelope** everywhere: `{ statusCode, error, message, path,
  timestamp, correlationId }`. Unknown errors return a generic 500 — internals
  are logged, never leaked.
- **Money is integer cents** in the DB and API. The web converts to dollars at
  its service boundary.
- **The server recomputes every price from the DB.** Client-sent prices or
  totals are ignored.
- **Auth**: Better Auth cookie sessions. The library's guard is global —
  public routes opt out with `@AllowAnonymous()`; role routes add
  `@Roles('ADMIN')` + `RolesGuard`; ownership is enforced by scoping every
  query by the session user id.
- **Rate limiting**: global throttler (120/min) + a stricter Redis-backed
  limiter on auth POSTs (20/10 min/IP).

## Checkout & stock integrity

`POST /api/v1/checkout` requires an `Idempotency-Key` header — a replay with
the same key returns the original order (200) instead of creating a new one.

1. Payment intent created with the provider (idempotent by key).
2. One DB transaction: load server cart → recompute totals from DB prices →
   validate coupon (window, min subtotal, usage + per-user limits) →
   **atomic guarded stock decrement** per line
   (`UPDATE … SET stock = stock - qty WHERE stock >= qty`; 0 rows → 409
   `OUT_OF_STOCK`, whole transaction rolls back) → create order
   (`PENDING_PAYMENT`) + items + `StockReservation(ACTIVE, expiresAt)` rows →
   record coupon redemption → clear cart.
3. Provider confirm: the resulting event goes through the **same idempotent
   pipeline as webhooks** (`PaymentsService.processEvent`). Success → order
   `PAID`, reservations `COMMITTED`, `soldCount` incremented. Failure →
   order `CANCELLED`, reservations released (stock restored), coupon rolled
   back.
4. A BullMQ sweeper (60 s) cancels `PENDING_PAYMENT` orders whose
   reservations expired and releases their stock.

Order lifecycle (guarded by `ORDER_TRANSITIONS`, every change writes
`OrderStatusHistory`):

```
PENDING_PAYMENT → PAID → PROCESSING → SHIPPED → OUT_FOR_DELIVERY → DELIVERED
     │              │          │            │              │            │
     └──────────────┴──────────┴────────────┴──────────────┴──→ CANCELLED (stock restored, refund if paid)
DELIVERED/SHIPPED/OUT_FOR_DELIVERY → RETURN_REQUESTED → RETURNED → REFUNDED
```

## Payments

`PaymentProvider` interface (`createIntent`, `confirm`, `refund`,
`verifyWebhook`, `parseEvent`). Default: `MockPaymentProvider`
(see `docs/payments.md` for test cards). Webhooks:
`POST /api/v1/payments/webhook/:provider` — signature verified (HMAC-SHA256),
events deduplicated by `(provider, providerEventId)`; an order's payment
status changes **only** via verified webhook events or provider
confirmations — never via client redirects. Raw card data is never stored —
only provider tokens/references.

## Caching

Catalog reads (product detail, categories, facets) are cached in Redis
(TTL 300 s, keys `velora:catalog:*`). Admin catalog mutations call
`CatalogService.invalidateCatalog()`.

## Data model

One Prisma schema (`apps/api/prisma/schema.prisma`, 30 models): Better Auth
identity (`User` extended with `role`, `tier`, `memberSince`, `phone`,
soft-delete fields; `Session`, `Account`, `Verification`), catalog
(`Product`, `ProductVariant` w/ per-variant SKU+stock, `Category`,
`Collection`, `Brand`, `Attribute/Value`, `ProductImage`), shopping (`Cart`,
`CartItem`, `WishlistItem`, `Address`, `Coupon`, `CouponRedemption`,
`ShippingMethod`), orders (`Order`, `OrderItem`, `StockReservation`,
`Payment`, `PaymentEvent`, `Shipment`(+events), `OrderStatusHistory`,
`ReturnRequest`), platform (`Notification`, `AuditLog`, `InventoryMovement`,
`Review`, `ReviewVote`).

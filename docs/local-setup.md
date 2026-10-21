# Local setup

## Prerequisites

- Node 24 + npm (workspaces)
- PostgreSQL 16 and Redis 7 — via Docker Compose (recommended) or natively

## 1. Install

```bash
npm install
```

## 2. Data services

**Docker Compose (repo root)** — postgres:16-alpine + redis:7-alpine with
volumes and healthchecks:

```bash
docker compose up -d
```

Dev-only credentials (local use only, **never** production):
`velora` / `velora-dev-password`, databases `velora` and `velora_test`.

**Native alternative:** install PostgreSQL 16 + Redis 7 from your OS package
manager, then create the same user/databases:

```sql
CREATE USER velora WITH PASSWORD 'velora-dev-password' CREATEDB;
CREATE DATABASE velora OWNER velora;
CREATE DATABASE velora_test OWNER velora;
```

## 3. Environment

```bash
cp apps/api/.env.example apps/api/.env   # adjust as needed
cp apps/web/.env.example apps/web/.env.local
```

`apps/api/.env` works out of the box for local dev (defaults point at
`127.0.0.1:5432` / `redis://localhost:6379`).

### Environment variables

| Variable | App | Purpose |
| --- | --- | --- |
| `PORT` | api | API port (default 4000) |
| `DATABASE_URL` | api | PostgreSQL connection string |
| `DATABASE_URL_TEST` | api | Test database (used by the e2e suite) |
| `REDIS_URL` | api | Redis connection string |
| `BETTER_AUTH_SECRET` | api | Session secret, ≥ 32 chars (generate a real one outside dev) |
| `BETTER_AUTH_URL` | api | Public API origin, e.g. `http://localhost:4000` |
| `WEB_ORIGIN` | api | Web origin allowed by CORS (credentials), e.g. `http://localhost:3000` |
| `GOOGLE_CLIENT_ID/SECRET`, `GITHUB_CLIENT_ID/SECRET` | api | Optional social login; providers stay disabled while empty |
| `PAYMENT_PROVIDER` | api | `mock` (default) or `stripe` (skeleton — see docs/payments.md) |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | api | Stripe credentials (only for the stripe provider) |
| `MOCK_WEBHOOK_SECRET` | api | HMAC secret for mock-provider webhooks |
| `EMAIL_PROVIDER` | api | `console` (dev) or `smtp` |
| `EMAIL_FROM`, `SMTP_HOST/PORT/USER/PASS` | api | Mail provider config |
| `STORAGE_PROVIDER` | api | `url` (passthrough) |
| `RESERVATION_TTL_MINUTES` | api | Checkout stock-reservation window (default 30) |
| `NEXT_PUBLIC_API_URL` | web | API origin (e.g. `http://localhost:4000`). **Empty = Phase 1 mock mode** |
| `NEXT_PUBLIC_SITE_URL` | web | Public site URL for metadata |

## 4. Migrate + seed

```bash
cd apps/api
npx prisma migrate dev      # applies apps/api/prisma/migrations
npx prisma db seed          # catalogue + demo users (mirrors the frontend mocks)
```

Seed contents: 32 products / 379 variants, 4 categories, 3 collections,
22 reviews, coupons `WELCOME10` (10%, no minimum) and `ATELIER15` (15%,
subtotal ≥ $300), shipping methods, 3 demo orders.

**Dev-only demo accounts** (local development ONLY — never production):

| Account | Password | Role |
| --- | --- | --- |
| `admin@velora.test` | `Velora-Admin-Dev-1` | ADMIN |
| `amara.shah@example.com` | `Velora-Demo-Dev-1` | CUSTOMER (the Phase 1 mock user) |

## 5. Run

```bash
npm run dev        # turbo: web :3000 + api :4000 (api serves /api/v1, docs at /api/docs)
```

Or individually: `npm run start:dev -w api`, `npm run dev -w web`.

To run the storefront against the API locally, set
`NEXT_PUBLIC_API_URL=http://localhost:4000` in `apps/web/.env.local` and
restart the web dev server. Leave it unset to work in mock mode.

## 6. Tests

```bash
cd apps/api
npm test            # unit suite (vitest) — pricing, state machines, webhooks, guards…
npm run test:e2e    # integration suite against velora_test + real Redis
```

The e2e suite truncates `velora_test` — never point `DATABASE_URL` in the
test environment at a database you care about.

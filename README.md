# VELORA

A premium fashion eCommerce experience — editorial, warm, and considered.
VELORA sells women’s and men’s clothing, accessories, and footwear through a
storefront built to feel like a printed lookbook: ivory paper, deep ink,
a single bronze accent, Fraunces display type, and hairline rules.

**Live demo:** [velora-azure-chi.vercel.app](https://velora-azure-chi.vercel.app) (storefront in mock-data mode)

> **Phase 1:** the complete storefront frontend, running against a typed
> mock data layer.
>
> **Phase 2 (current):** a production-grade NestJS backend in `apps/api`
> (PostgreSQL + Prisma, Redis, BullMQ, Better Auth) with the storefront
> wired to it through the existing service boundary — **env-gated**: with
> `NEXT_PUBLIC_API_URL` unset (as in production today) the storefront keeps
> running the Phase 1 mock layer exactly as before; set it to run against
> the API. See `docs/` for architecture, setup, payments, and the staging
> checklist.

## Monorepo layout

```
apps/
  web/        Next.js storefront (App Router, TypeScript strict)
  api/        NestJS backend — catalog, cart, checkout, orders, payments, admin
packages/
  contracts/           @repo/contracts — shared zod schemas + types (web + api)
  eslint-config/       shared ESLint configs
  typescript-config/   shared tsconfig bases
docs/                  architecture, local setup, API overview, payments,
                       providers, staging checklist
```

## Tech stack

- **Next.js 16** (App Router, Turbopack) + **React 19**
- **Tailwind CSS 4** + **shadcn/ui**, themed to the VELORA palette
- **Motion** (`motion/react`) for drawer/menu/page micro-interactions
- **zustand** (persisted to localStorage) for cart, wishlist, session, orders
- **react-hook-form + zod** for every form, **sonner** for toasts
- **Lucide** icons throughout
- **NestJS 12** API: **Prisma 7 + PostgreSQL 16**, **Redis 7** (cache +
  BullMQ queues), **Better Auth** (cookie sessions, roles), Swagger/OpenAPI
  at `/api/docs`, zod-validated env config, structured logging
- **Turborepo** for the workspace pipeline
- Package manager: **npm workspaces**

## Getting started

```bash
npm install
npm run dev          # web on http://localhost:3000
```

For the full backend setup (Postgres/Redis via Docker Compose, migrations,
seed with demo accounts, running the API, tests), see
**[docs/local-setup.md](docs/local-setup.md)**. In short:

```bash
docker compose up -d                       # postgres + redis
cp apps/api/.env.example apps/api/.env
cd apps/api && npx prisma migrate dev && npx prisma db seed
npm run dev                                # api on :4000, web on :3000
```

Set `NEXT_PUBLIC_API_URL=http://localhost:4000` in `apps/web/.env.local`
to run the storefront against the API; leave it unset for mock mode.

Useful commands from the repo root:

```bash
npm run build        # turbo build — web production build + api nest build
npm run lint         # turbo lint
cd apps/web && npm run check-types   # next typegen && tsc --noEmit
```

## Storefront coverage

Home (editorial hero, collections, bestsellers, new arrivals, testimonials,
newsletter) · shop with URL-driven filters/sort/search · category and
collection pages · full product pages (gallery, variants, size guide,
reviews) · cart + slide-over cart drawer · 4-step checkout with validation
and mock order placement · order confirmation + tracking timeline ·
mock auth (login/register/forgot password) · account dashboard (overview,
orders, wishlist, addresses, settings) · wishlist · sale page with promo
codes (`WELCOME10`, `ATELIER15`) · FAQ, support, about · branded 404/error.

State is fully client-side: cart math, promo validation, free-shipping
threshold ($250), and order history all live in `apps/web/lib/`
(`data/`, `services/`, `shop/`, `store/`).

## Design system

Defined in `apps/web/app/globals.css` (Tailwind v4 `@theme`):

- **Palette** — ivory `#FAF6F0`, parchment `#F2EBDF`, linen `#EDE4D3`,
  ink `#16130E`, taupe/clay neutrals, bronze `#A97C50` (the one accent),
  oxblood `#7A2E22` for sale/error only
- **Type** — Fraunces (display serif, optical sizing) + Manrope (UI/body)
- **Signatures** — announcement marquee, letter-spaced kickers, numbered
  section headings (“01 — Collections”), hairline rules, premium badges
- Motion respects `prefers-reduced-motion`; navigation feedback is
  color-only (no scale effects)

## Imagery

Product and editorial photography is served from the Unsplash CDN
(`images.unsplash.com`, whitelisted in `next.config.js`). Every URL shipped
in the mock data was verified to return HTTP 200; a designed swatch
fallback covers any image that fails to load at runtime.

## License

[MIT](LICENSE)

## Author

Built by [Waseem Anjum](https://fabwaseem.com).

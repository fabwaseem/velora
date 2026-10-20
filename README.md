# VELORA

A premium fashion eCommerce experience — editorial, warm, and considered.
VELORA sells women’s and men’s clothing, accessories, and footwear through a
storefront built to feel like a printed lookbook: ivory paper, deep ink,
a single bronze accent, Fraunces display type, and hairline rules.

> **Phase 1 (this repo state):** the complete storefront frontend, running
> against a typed mock data layer. The NestJS API is scaffolded only —
> Phase 2 wires real data through the existing service boundary
> (`apps/web/lib/services/`), without touching components.

## Monorepo layout

```
apps/
  web/        Next.js storefront (App Router, TypeScript strict)
  api/        NestJS scaffold (Phase 2 backend — no business logic yet)
packages/
  eslint-config/       shared ESLint configs
  typescript-config/   shared tsconfig bases
```

## Tech stack

- **Next.js 16** (App Router, Turbopack) + **React 19**
- **Tailwind CSS 4** + **shadcn/ui**, themed to the VELORA palette
- **Motion** (`motion/react`) for drawer/menu/page micro-interactions
- **zustand** (persisted to localStorage) for cart, wishlist, session, orders
- **react-hook-form + zod** for every form, **sonner** for toasts
- **Lucide** icons throughout
- **NestJS** (API scaffold), **Turborepo** for the workspace pipeline
- Package manager: **npm workspaces**

## Getting started

```bash
npm install
npm run dev          # web on http://localhost:3000
```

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

# Staging / production deployment checklist

The Phase 2 API is **not** deployed yet — the live site
(https://velora.fabwaseem.com) serves the web app in mock mode
(`NEXT_PUBLIC_API_URL` unset there). Deploy the API as a **separate**
Coolify app from the same repo when ready.

## Owner must supply (production-only credentials)

- [ ] PostgreSQL 16 database + connection string (`DATABASE_URL`)
- [ ] Redis 7 instance + `REDIS_URL`
- [ ] `BETTER_AUTH_SECRET` — fresh random ≥ 32 chars (not the dev value)
- [ ] `BETTER_AUTH_URL` — the API's public origin
- [ ] `WEB_ORIGIN` — the web origin (CORS + cookie flows), exact match
- [ ] Mail: SMTP credentials (`SMTP_HOST/PORT/USER/PASS`, `EMAIL_FROM`) and
      a bundled SMTP transport (see docs/providers.md), **or** keep
      `EMAIL_PROVIDER=console` knowing mail only hits logs
- [ ] Payments, when moving off mock: Stripe secret key +
      webhook signing secret (see docs/payments.md), webhook endpoint
      registered in the Stripe dashboard
- [ ] Optional social login: Google and/or GitHub OAuth client id/secret,
      with redirect URLs pointing at `<api-origin>/api/v1/auth/callback/<provider>`

## Deploy steps

1. [ ] Create the API app in Coolify (same repo, root directory
       `apps/api`), build with the workspace Dockerfile pattern used by web
       (install with dev deps available for the build, run
       `npx prisma migrate deploy` on release, start `node dist/main.js`).
2. [ ] Set every env var from the table in `docs/local-setup.md`.
       **No dev values**: rotate `BETTER_AUTH_SECRET`, use a real
       `MOCK_WEBHOOK_SECRET` or switch providers.
3. [ ] Run migrations against the production DB (`prisma migrate deploy`)
       and confirm `GET /api/v1/health` reports `ok`.
4. [ ] Seed production **without** demo users — run a catalogue-only seed
       (the bundled seed creates dev accounts; strip those before any
       production run) and create the real admin via sign-up + a one-off
       role update in SQL.
5. [ ] Smoke the staging API: `node scripts/smoke.mjs <api-origin>`
       (health, Swagger, catalog, auth, checkout with mock provider,
       webhook → PAID, admin stats, 403 check).
6. [ ] Only then point the web app at it: set `NEXT_PUBLIC_API_URL` on the
       **web** app and redeploy web. Unsetting it instantly reverts the
       storefront to mock mode.
7. [ ] Turn on `requireEmailVerification` in `modules/auth/auth.ts` once a
       real mail provider is live.
8. [ ] Confirm rate limits + CORS from the real web origin (sign-in from
       the storefront, cart merge, checkout).

## Rollback

- Web: unset `NEXT_PUBLIC_API_URL` and redeploy — storefront returns to
  Phase 1 mock behavior; the API can be stopped without affecting it.
- API: redeploy the previous commit; migrations are additive in Phase 2 —
  check `apps/api/prisma/migrations` before any destructive rollback.

#!/usr/bin/env node
/**
 * VELORA Phase 2 runtime smoke — real HTTP against a booted API.
 * Usage: node scripts/smoke.mjs [api-origin]   (default http://localhost:4000)
 * Expects the dev seed (catalogue + demo accounts) in the target database
 * and PAYMENT_PROVIDER=mock.
 */
import { createHmac, randomUUID } from 'node:crypto';

const BASE = (process.argv[2] ?? 'http://localhost:4000').replace(/\/$/, '');
const MOCK_SECRET = process.env.MOCK_WEBHOOK_SECRET ?? 'dev-mock-webhook-secret';
let failures = 0;

function check(name, cond, extra = '') {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${extra ? ` — ${extra}` : ''}`);
  if (!cond) failures++;
}

async function req(path, { method = 'GET', cookie, headers = {}, body } = {}) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      // Browsers always send their origin; Better Auth rejects a null origin.
      Origin: process.env.WEB_ORIGIN ?? 'http://localhost:3000',
      ...(cookie ? { Cookie: cookie } : {}),
      ...headers,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let json;
  try { json = JSON.parse(text); } catch { json = text; }
  const setCookie = res.headers.getSetCookie?.() ?? [];
  return { status: res.status, json, cookie: setCookie.map((c) => c.split(';')[0]).join('; ') };
}

// 1. Health
const health = await req('/api/v1/health');
check('health ok', health.status === 200 && health.json.status === 'ok');

// 2. Swagger JSON
const spec = await req('/api/docs-json');
check('swagger json', spec.status === 200 && !!spec.json.paths, `${Object.keys(spec.json.paths ?? {}).length} paths`);

// 3. Catalog
const list = await req('/api/v1/catalog/products?limit=3');
check('catalog list', list.status === 200 && list.json.total >= 3, `total=${list.json.total}`);
const detail = await req('/api/v1/catalog/products/sculpted-wool-coat');
check('catalog detail', detail.status === 200 && detail.json.slug === 'sculpted-wool-coat',
  `${detail.json.name} — ${detail.json.priceCents}¢, ${detail.json.variants?.length} variants`);

// 4. Register → session
const email = `smoke-${Date.now().toString(36)}@velora.test`;
const signup = await req('/api/v1/auth/sign-up/email', {
  method: 'POST',
  body: { email, password: 'Smoke-Pass-1234', name: 'Smoke Tester' },
});
check('sign-up', signup.status === 200, email);
const session = await req('/api/v1/auth/get-session', { cookie: signup.cookie });
check('session', session.status === 200 && session.json.user?.email === email);
const cookie = signup.cookie;

// 5. Cart → coupon
const variantId = detail.json.variants[0].id;
const add = await req('/api/v1/cart/items', { method: 'POST', cookie, body: { variantId, qty: 1 } });
check('add to cart', add.status === 201, `subtotal=${add.json.totals?.subtotalCents}¢`);
const coupon = await req('/api/v1/cart/coupon', { method: 'POST', cookie, body: { code: 'WELCOME10' } });
check('coupon WELCOME10', coupon.status === 201 && coupon.json.totals?.discountCents > 0,
  `discount=${coupon.json.totals?.discountCents}¢ total=${coupon.json.totals?.totalCents}¢`);

// 6. Checkout with mock payment
const idem = `smoke-${randomUUID()}`;
const checkout = await req('/api/v1/checkout', {
  method: 'POST',
  cookie,
  headers: { 'Idempotency-Key': idem },
  body: {
    shippingAddress: {
      fullName: 'Smoke Tester', line1: '1 Smoke Street', city: 'Lahore',
      state: 'Punjab', zip: '54000', country: 'Pakistan', phone: '+92 300 0000000',
    },
    shippingMethodCode: 'standard',
    paymentMethodToken: 'tok_4242424242424242',
  },
});
check('checkout → PAID', checkout.status === 201 && checkout.json.status === 'PAID',
  `order=${checkout.json.orderNumber} total=${checkout.json.totals?.totalCents}¢`);

// 7. Webhook replay of the confirm event → duplicate, no double-processing
const eventPayload = JSON.stringify({
  id: `mock_evt_mock_pi_${idem}_succeeded`,
  type: 'payment.succeeded',
  providerIntentId: `mock_pi_${idem}`,
  orderId: checkout.json.id,
  amountCents: checkout.json.totals?.totalCents,
});
const sig = createHmac('sha256', MOCK_SECRET).update(eventPayload).digest('hex');
const replayRes = await fetch(`${BASE}/api/v1/payments/webhook/mock`, {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    Origin: process.env.WEB_ORIGIN ?? 'http://localhost:3000',
    'x-webhook-signature': sig,
  },
  body: eventPayload,
});
const replay = await replayRes.json();
check('webhook replay idempotent', replayRes.status === 200 && replay.duplicate === true, JSON.stringify(replay));

// 8. Track order
const track = await req(`/api/v1/orders/track/${checkout.json.orderNumber}?email=${encodeURIComponent(email)}`);
check('track order', track.status === 200 && track.body !== null && track.json.status === 'PAID');

// 9. Admin stats + customer 403
const adminLogin = await req('/api/v1/auth/sign-in/email', {
  method: 'POST',
  body: { email: 'admin@velora.test', password: 'Velora-Admin-Dev-1' },
});
check('admin sign-in (seed)', adminLogin.status === 200);
const stats = await req('/api/v1/admin/stats', { cookie: adminLogin.cookie });
check('admin stats', stats.status === 200 && !!stats.json.ordersByStatus,
  `revenue=${stats.json.revenueCents}¢ orders=${stats.json.ordersTotal ?? stats.json.ordersCount}`);
const forbidden = await req('/api/v1/admin/stats', { cookie });
check('customer → admin route = 403', forbidden.status === 403);

console.log(failures === 0 ? '\nSMOKE: ALL PASS' : `\nSMOKE: ${failures} FAILURE(S)`);
process.exit(failures === 0 ? 0 : 1);

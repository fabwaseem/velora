/**
 * VELORA Phase 2 — integration tests (real HTTP via supertest against the
 * full Nest app, `velora_test` PostgreSQL database, real Redis).
 *
 * Covers the critical flows: auth + role guard, catalog, cart persistence,
 * checkout happy path with server-computed totals, price-tampering ignored,
 * oversell race, idempotency replay, webhook idempotency + signature,
 * decline + cancel stock restoration.
 */
import { createHmac } from 'node:crypto';

process.env.DATABASE_URL =
  'postgresql://velora:velora-dev-password@127.0.0.1:5432/velora_test';
process.env.NODE_ENV = 'test';
process.env.BETTER_AUTH_SECRET =
  process.env.BETTER_AUTH_SECRET ??
  'dev-only-better-auth-secret-velora-32chars';
process.env.MOCK_WEBHOOK_SECRET =
  process.env.MOCK_WEBHOOK_SECRET ?? 'dev-mock-webhook-secret';

import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const TEST_DB = process.env.DATABASE_URL;
const stamp = Date.now().toString(36);

let app: INestApplication<App>;
let prisma: any;

const http = () => request(app.getHttpServer());
const cookieOf = (res: request.Response): string => {
  const raw = res.headers['set-cookie'] ?? [];
  const arr = Array.isArray(raw) ? raw : [raw];
  return arr.map((c: string) => c.split(';')[0]).join('; ');
};

async function signUp(email: string, name: string, password = 'Test-Pass-1234') {
  const res = await http()
    .post('/api/v1/auth/sign-up/email')
    .send({ email, password, name });
  expect(res.status, `sign-up ${email}: ${JSON.stringify(res.body)}`).toBe(200);
  return { cookie: cookieOf(res), user: res.body.user };
}

async function signIn(email: string, password = 'Test-Pass-1234') {
  const res = await http()
    .post('/api/v1/auth/sign-in/email')
    .send({ email, password });
  expect(res.status, `sign-in ${email}`).toBe(200);
  return cookieOf(res);
}

/** Fixture catalogue: one category, two products, two coupons. */
async function seedFixtures() {
  const category = await prisma.category.create({
    data: {
      slug: 'test-cat',
      name: 'Test Category',
      tagline: 't',
      description: 't',
      editorial: 't',
      image: 'https://example.com/cat.jpg',
    },
  });
  const coat = await prisma.product.create({
    data: {
      slug: 'test-coat',
      name: 'Test Coat',
      brandLine: 'Test Line',
      description: 'A coat',
      details: ['Wool'],
      priceCents: 20000,
      compareAtPriceCents: 25000,
      categoryId: category.id,
      ratingAvg: 4.5,
      ratingCount: 10,
      soldCount: 3,
      badges: [],
      images: {
        create: [{ src: 'https://example.com/coat.jpg', alt: 'Coat', sortOrder: 0 }],
      },
      variants: {
        create: [
          { size: 'M', colorName: 'Black', colorHex: '#000000', sku: 'TCOAT-M-BLK', stock: 5 },
          { size: 'L', colorName: 'Black', colorHex: '#000000', sku: 'TCOAT-L-BLK', stock: 1 },
        ],
      },
    },
    include: { variants: true },
  });
  await prisma.coupon.createMany({
    data: [
      { code: 'WELCOME10', description: '10% off', percentOff: 10, minSubtotalCents: 0 },
      { code: 'ATELIER15', description: '15% off $300+', percentOff: 15, minSubtotalCents: 30000 },
    ],
  });
  await prisma.shippingMethod.createMany({
    data: [
      { code: 'standard', name: 'Standard', priceCents: 1200, etaText: '3-5 days' },
      { code: 'express', name: 'Express', priceCents: 2400, etaText: '2-3 days' },
    ],
  });
  return { category, coat };
}

let fixtures: Awaited<ReturnType<typeof seedFixtures>>;
let customer: { cookie: string; user: any };
let customer2: { cookie: string; user: any };
let adminCookie: string;

beforeAll(async () => {
  const { AppModule } = await import('../src/app.module.js');
  const { AllExceptionsFilter } = await import(
    '../src/common/filters/all-exceptions.filter.js'
  );
  const { PrismaService } = await import('../src/infra/prisma/prisma.service.js');

  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();
  app = moduleRef.createNestApplication();
  app.setGlobalPrefix('api/v1');
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  app.useGlobalFilters(new AllExceptionsFilter());
  await app.init();

  prisma = app.get(PrismaService);
  // Clean slate on the dedicated test database.
  const tables: { tablename: string }[] = await prisma.$queryRawUnsafe(
    `SELECT tablename FROM pg_tables WHERE schemaname='public' AND tablename NOT LIKE '_prisma%'`,
  );
  for (const { tablename } of tables) {
    await prisma.$executeRawUnsafe(
      `TRUNCATE TABLE "${tablename}" RESTART IDENTITY CASCADE`,
    );
  }
  fixtures = await seedFixtures();

  customer = await signUp(`customer-${stamp}@velora.test`, 'Test Customer');
  customer2 = await signUp(`customer2-${stamp}@velora.test`, 'Second Customer');
  const admin = await signUp(`admin-${stamp}@velora.test`, 'Test Admin');
  await prisma.user.update({
    where: { email: admin.user.email },
    data: { role: 'ADMIN' },
  });
  adminCookie = await signIn(admin.user.email);
}, 120_000);

afterAll(async () => {
  await app?.close();
});

describe('health + catalog (public)', () => {
  it('health reports ok', async () => {
    const res = await http().get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });

  it('lists products with pagination shape', async () => {
    const res = await http().get('/api/v1/catalog/products');
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(1);
    expect(res.body.items[0].slug).toBe('test-coat');
    expect(res.body.items[0].priceCents).toBe(20000);
  });

  it('filters by category and search query', async () => {
    const byCat = await http().get(
      '/api/v1/catalog/products?categories=test-cat',
    );
    expect(byCat.body.total).toBe(1);
    const none = await http().get('/api/v1/catalog/products?q=zzz-nothing');
    expect(none.body.total).toBe(0);
  });

  it('unknown product returns the error envelope', async () => {
    const res = await http().get('/api/v1/catalog/products/does-not-exist');
    expect(res.status).toBe(404);
    expect(res.body).toMatchObject({ statusCode: 404 });
    expect(res.body.correlationId).toBeTruthy();
  });
});

describe('auth + role guard', () => {
  it('get-session returns the signed-in user', async () => {
    const res = await http()
      .get('/api/v1/auth/get-session')
      .set('Cookie', customer.cookie);
    expect(res.status).toBe(200);
    expect(res.body.user.email).toContain('customer-');
  });

  it('protected route without a session is 401', async () => {
    const res = await http().get('/api/v1/cart');
    expect(res.status).toBe(401);
  });

  it('customer is rejected from admin routes with 403', async () => {
    const res = await http()
      .get('/api/v1/admin/stats')
      .set('Cookie', customer.cookie);
    expect(res.status).toBe(403);
  });

  it('admin can read dashboard stats', async () => {
    const res = await http()
      .get('/api/v1/admin/stats')
      .set('Cookie', adminCookie);
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('ordersByStatus');
  });
});

describe('cart persistence + coupons', () => {
  it('adds an item and persists it server-side', async () => {
    const variant = fixtures.coat.variants[0];
    const add = await http()
      .post('/api/v1/cart/items')
      .set('Cookie', customer.cookie)
      .send({ variantId: variant.id, qty: 2 });
    expect(add.status, JSON.stringify(add.body)).toBe(201);
    const cart = await http().get('/api/v1/cart').set('Cookie', customer.cookie);
    expect(cart.body.items).toHaveLength(1);
    expect(cart.body.items[0].qty).toBe(2);
    expect(cart.body.totals.subtotalCents).toBe(40000);
  });

  it('applies WELCOME10 and computes totals like the frontend', async () => {
    const res = await http()
      .post('/api/v1/cart/coupon')
      .set('Cookie', customer.cookie)
      .send({ code: 'WELCOME10' });
    expect(res.status, JSON.stringify(res.body)).toBe(201);
    // subtotal 40000, discount 4000, afterDiscount 36000 >= 25000 → free shipping, tax 2880
    expect(res.body.totals.discountCents).toBe(4000);
    expect(res.body.totals.shippingCents).toBe(0);
    expect(res.body.totals.taxCents).toBe(2880);
    expect(res.body.totals.totalCents).toBe(38880);
  });

  it('rejects an unknown coupon with the frontend message', async () => {
    const res = await http()
      .post('/api/v1/cart/coupon')
      .set('Cookie', customer2.cookie)
      .send({ code: 'NOPE123' });
    expect(res.status).toBe(400);
    expect(res.body.message).toContain("That code doesn't look right");
  });
});

describe('checkout integrity', () => {
  const address = {
    fullName: 'Test Customer',
    line1: '1 Test Street',
    city: 'Lahore',
    state: 'Punjab',
    zip: '54000',
    country: 'Pakistan',
    phone: '+92 300 0000000',
  };

  it('happy path: PAID order, server totals, stock decremented, cart cleared', async () => {
    const res = await http()
      .post('/api/v1/checkout')
      .set('Cookie', customer.cookie)
      .set('Idempotency-Key', `happy-${stamp}`)
      .send({
        shippingAddress: address,
        shippingMethodCode: 'standard',
        paymentMethodToken: 'tok_4242',
        // hostile client-sent pricing — must be ignored:
        totalCents: 1,
        subtotalCents: 1,
        items: [{ priceCents: 1, qty: 99 }],
      });
    expect(res.status, JSON.stringify(res.body)).toBe(201);
    expect(res.body.status).toBe('PAID');
    expect(res.body.totals.subtotalCents).toBe(40000);
    expect(res.body.totals.totalCents).toBe(38880);

    const variant = await prisma.productVariant.findUnique({
      where: { id: fixtures.coat.variants[0].id },
    });
    expect(variant.stock).toBe(3); // 5 - 2

    const cart = await http().get('/api/v1/cart').set('Cookie', customer.cookie);
    expect(cart.body.items).toHaveLength(0);
  });

  it('duplicate Idempotency-Key returns the same order, no second order', async () => {
    // Re-add an item first (cart was cleared by the happy path).
    await http()
      .post('/api/v1/cart/items')
      .set('Cookie', customer.cookie)
      .send({ variantId: fixtures.coat.variants[0].id, qty: 1 });
    const first = await http()
      .post('/api/v1/checkout')
      .set('Cookie', customer.cookie)
      .set('Idempotency-Key', `dup-${stamp}`)
      .send({
        shippingAddress: address,
        shippingMethodCode: 'standard',
        paymentMethodToken: 'tok_4242',
      });
    expect(first.status).toBe(201);
    const second = await http()
      .post('/api/v1/checkout')
      .set('Cookie', customer.cookie)
      .set('Idempotency-Key', `dup-${stamp}`)
      .send({
        shippingAddress: address,
        shippingMethodCode: 'standard',
        paymentMethodToken: 'tok_4242',
      });
    expect(second.status).toBe(200);
    expect(second.body.orderNumber).toBe(first.body.orderNumber);
    const count = await prisma.order.count({
      where: { idempotencyKey: `dup-${stamp}` },
    });
    expect(count).toBe(1);
  });

  it('missing Idempotency-Key is a 400', async () => {
    const res = await http()
      .post('/api/v1/checkout')
      .set('Cookie', customer.cookie)
      .send({
        shippingAddress: address,
        shippingMethodCode: 'standard',
        paymentMethodToken: 'tok_4242',
      });
    expect(res.status).toBe(400);
  });

  it('declined card → 402, order CANCELLED, stock restored', async () => {
    const variantId = fixtures.coat.variants[0].id;
    const before = await prisma.productVariant.findUnique({
      where: { id: variantId },
    });
    await http()
      .post('/api/v1/cart/items')
      .set('Cookie', customer2.cookie)
      .send({ variantId, qty: 1 });
    const res = await http()
      .post('/api/v1/checkout')
      .set('Cookie', customer2.cookie)
      .set('Idempotency-Key', `decline-${stamp}`)
      .send({
        shippingAddress: address,
        shippingMethodCode: 'standard',
        paymentMethodToken: 'tok_4000000000000002',
      });
    expect(res.status, JSON.stringify(res.body)).toBe(402);
    const order = await prisma.order.findUnique({
      where: { idempotencyKey: `decline-${stamp}` },
    });
    expect(order.status).toBe('CANCELLED');
    const after = await prisma.productVariant.findUnique({
      where: { id: variantId },
    });
    expect(after.stock).toBe(before.stock);
  });

  it('oversell: two concurrent checkouts for the last unit — exactly one wins', async () => {
    const lastUnit = fixtures.coat.variants[1]; // stock 1
    const third = await signUp(`customer3-${stamp}@velora.test`, 'Third');
    for (const c of [customer2, third]) {
      const add = await http()
        .post('/api/v1/cart/items')
        .set('Cookie', c.cookie)
        .send({ variantId: lastUnit.id, qty: 1 });
      expect(add.status).toBe(201);
    }
    const attempt = (cookie: string, key: string) =>
      http()
        .post('/api/v1/checkout')
        .set('Cookie', cookie)
        .set('Idempotency-Key', key)
        .send({
          shippingAddress: address,
          shippingMethodCode: 'standard',
          paymentMethodToken: 'tok_4242',
        });
    const [a, b] = await Promise.all([
      attempt(customer2.cookie, `race-a-${stamp}`),
      attempt(third.cookie, `race-b-${stamp}`),
    ]);
    const statuses = [a.status, b.status].sort();
    expect(statuses[0]).toBe(201);
    expect(statuses[1]).toBeGreaterThanOrEqual(400);
    const variant = await prisma.productVariant.findUnique({
      where: { id: lastUnit.id },
    });
    expect(variant.stock).toBe(0);
    const paidOrders = await prisma.order.count({
      where: {
        idempotencyKey: { in: [`race-a-${stamp}`, `race-b-${stamp}`] },
        status: 'PAID',
      },
    });
    expect(paidOrders).toBe(1);
  });

  it('cancel of a PAID order restores stock', async () => {
    const variantId = fixtures.coat.variants[0].id;
    await http()
      .post('/api/v1/cart/items')
      .set('Cookie', customer.cookie)
      .send({ variantId, qty: 1 });
    const placed = await http()
      .post('/api/v1/checkout')
      .set('Cookie', customer.cookie)
      .set('Idempotency-Key', `cancel-${stamp}`)
      .send({
        shippingAddress: address,
        shippingMethodCode: 'standard',
        paymentMethodToken: 'tok_4242',
      });
    expect(placed.status).toBe(201);
    const midStock = (
      await prisma.productVariant.findUnique({ where: { id: variantId } })
    ).stock;
    const cancel = await http()
      .post(`/api/v1/orders/${placed.body.orderNumber}/cancel`)
      .set('Cookie', customer.cookie)
      .send({});
    expect(cancel.status, JSON.stringify(cancel.body)).toBe(201);
    expect(cancel.body.status).toBe('CANCELLED');
    const afterStock = (
      await prisma.productVariant.findUnique({ where: { id: variantId } })
    ).stock;
    expect(afterStock).toBe(midStock + 1);
  });
});

describe('webhooks', () => {
  it('signed webhook marks a pending order PAID; replay is processed once', async () => {
    // Build a PENDING_PAYMENT order directly (as if the provider confirmed async).
    const order = await prisma.order.create({
      data: {
        orderNumber: `VLR-WH-${stamp}`,
        userId: customer.user.id,
        email: customer.user.email,
        status: 'PENDING_PAYMENT',
        paymentStatus: 'PENDING',
        subtotalCents: 20000,
        shippingCents: 1200,
        taxCents: 1600,
        totalCents: 22800,
        shippingAddress: { fullName: 'T', line1: '1', city: 'L', state: 'P', zip: '1', country: 'PK', phone: '0' },
        shippingMethodCode: 'standard',
        idempotencyKey: `wh-${stamp}`,
        items: {
          create: [
            {
              productId: fixtures.coat.id,
              variantId: fixtures.coat.variants[0].id,
              slug: 'test-coat',
              name: 'Test Coat',
              image: 'https://example.com/coat.jpg',
              size: 'M',
              colorName: 'Black',
              qty: 1,
              priceCents: 20000,
            },
          ],
        },
      },
    });
    const intentId = `mock_pi_wh-${stamp}`;
    await prisma.payment.create({
      data: {
        orderId: order.id,
        provider: 'mock',
        providerIntentId: intentId,
        status: 'PENDING',
        amountCents: 22800,
        idempotencyKey: `wh-pay-${stamp}`,
      },
    });
    const payload = JSON.stringify({
      id: `mock_evt_wh-${stamp}`,
      type: 'payment.succeeded',
      providerIntentId: intentId,
      orderId: order.id,
      amountCents: 22800,
    });
    const signature = createHmac('sha256', process.env.MOCK_WEBHOOK_SECRET!)
      .update(payload)
      .digest('hex');
    const send = () =>
      http()
        .post('/api/v1/payments/webhook/mock')
        .set('Content-Type', 'application/json')
        .set('x-webhook-signature', signature)
        .send(payload);

    const first = await send();
    expect(first.status, JSON.stringify(first.body)).toBe(200);
    expect(first.body.received).toBe(true);
    const paid = await prisma.order.findUnique({ where: { id: order.id } });
    expect(paid.status).toBe('PAID');

    const replay = await send();
    expect(replay.status).toBe(200);
    expect(replay.body.duplicate).toBe(true);
    const events = await prisma.paymentEvent.count({
      where: { providerEventId: `mock_evt_wh-${stamp}` },
    });
    expect(events).toBe(1);
  });

  it('webhook with a bad signature is rejected', async () => {
    const res = await http()
      .post('/api/v1/payments/webhook/mock')
      .set('Content-Type', 'application/json')
      .set('x-webhook-signature', 'deadbeef')
      .send(JSON.stringify({ id: 'evt_x', type: 'payment.succeeded' }));
    expect(res.status).toBe(401);
  });
});

describe('account lockout: soft-delete + disable', () => {
  it('delete-me revokes all sessions: old cookie is dead on every route', async () => {
    const victim = await signUp(`victim-${stamp}@velora.test`, 'Delete Me');
    const before = await http().get('/api/v1/cart').set('Cookie', victim.cookie);
    expect(before.status).toBe(200);
    const sessionsBefore = await prisma.session.count({
      where: { userId: victim.user.id },
    });
    expect(sessionsBefore).toBeGreaterThan(0);

    const del = await http()
      .delete('/api/v1/account/me')
      .set('Cookie', victim.cookie);
    expect(del.status, JSON.stringify(del.body)).toBe(200);

    // Every session row is gone — revocation, not just a flag.
    const sessionsAfter = await prisma.session.count({
      where: { userId: victim.user.id },
    });
    expect(sessionsAfter).toBe(0);

    // The pre-deletion cookie is useless everywhere.
    const cart = await http().get('/api/v1/cart').set('Cookie', victim.cookie);
    expect(cart.status).toBe(401);
    const me = await http()
      .get('/api/v1/account/me')
      .set('Cookie', victim.cookie);
    expect(me.status).toBe(401);
  });

  it('a soft-deleted user cannot sign in again', async () => {
    const email = `gone-${stamp}@velora.test`;
    const user = await signUp(email, 'Gone User');
    await http().delete('/api/v1/account/me').set('Cookie', user.cookie);

    const res = await http()
      .post('/api/v1/auth/sign-in/email')
      .send({ email, password: 'Test-Pass-1234' });
    // The session-create hook rejects before any cookie is minted.
    expect(res.status, JSON.stringify(res.body)).toBe(403);
    expect(res.headers['set-cookie'] ?? []).toHaveLength(0);
    // And no session exists for the deleted user.
    const sessions = await prisma.session.count({
      where: { userId: user.user.id },
    });
    expect(sessions).toBe(0);
  });

  it('admin disable revokes the customer live session immediately', async () => {
    const target = await signUp(`disablee-${stamp}@velora.test`, 'Disable Me');
    const alive = await http().get('/api/v1/cart').set('Cookie', target.cookie);
    expect(alive.status).toBe(200);

    const res = await http()
      .post(`/api/v1/admin/customers/${target.user.id}/disable`)
      .set('Cookie', adminCookie)
      .send({ disabled: true });
    expect(res.status, JSON.stringify(res.body)).toBe(201);

    const sessions = await prisma.session.count({
      where: { userId: target.user.id },
    });
    expect(sessions).toBe(0);

    const cart = await http().get('/api/v1/cart').set('Cookie', target.cookie);
    expect(cart.status).toBe(401);

    // Sign-in is blocked too while disabled.
    const signin = await http()
      .post('/api/v1/auth/sign-in/email')
      .send({ email: target.user.email, password: 'Test-Pass-1234' });
    expect(signin.status).toBe(403);
  });

  it('guard backstop: a surviving session of a disabled user still gets 401', async () => {
    // Simulate a session row that somehow outlived revocation (e.g.
    // the flag was flipped outside the API): flip `disabled` directly
    // in the DB and deliberately leave the session row in place.
    const target = await signUp(`backstop-${stamp}@velora.test`, 'Backstop');
    await prisma.user.update({
      where: { id: target.user.id },
      data: { disabled: true },
    });
    const sessions = await prisma.session.count({
      where: { userId: target.user.id },
    });
    expect(sessions).toBeGreaterThan(0); // session really is still there

    const cart = await http().get('/api/v1/cart').set('Cookie', target.cookie);
    expect(cart.status).toBe(401);
    const orders = await http()
      .get('/api/v1/orders')
      .set('Cookie', target.cookie);
    expect(orders.status).toBe(401);
  });
});

describe('order tracking (public, email-gated)', () => {
  it('tracks with matching email, 404 with wrong email', async () => {
    const ok = await http().get(
      `/api/v1/orders/track/VLR-WH-${stamp}?email=${customer.user.email}`,
    );
    expect(ok.status).toBe(200);
    expect(ok.body.status).toBe('PAID');
    const bad = await http().get(
      `/api/v1/orders/track/VLR-WH-${stamp}?email=someone-else@example.com`,
    );
    expect(bad.status).toBe(404);
  });
});

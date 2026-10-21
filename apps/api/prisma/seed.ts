/**
 * VELORA seed — mirrors the Phase 1 frontend mock catalogue EXACTLY
 * (source: prisma/seed-data.json, generated from apps/web/lib/data).
 * Demo passwords below are DEV-ONLY and documented as such in docs/.
 */
import 'dotenv/config';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PrismaPg } from '@prisma/adapter-pg';
import { betterAuth } from 'better-auth';
import { prismaAdapter } from 'better-auth/adapters/prisma';
import { PrismaClient } from '../src/generated/prisma/client.js';

const here = dirname(fileURLToPath(import.meta.url));
const data = JSON.parse(readFileSync(join(here, 'seed-data.json'), 'utf8'));

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

const auth = betterAuth({
  database: prismaAdapter(prisma, { provider: 'postgresql' }),
  emailAndPassword: { enabled: true },
  secret: process.env.BETTER_AUTH_SECRET ?? 'dev-only-better-auth-secret-velora-32chars',
  baseURL: process.env.BETTER_AUTH_URL ?? 'http://localhost:4000',
});

const cents = (dollars: number) => Math.round(dollars * 100);
const slugify = (s: string) =>
  s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
/** Deterministic pseudo-stock so reseeds are stable: 0 for out-of-stock products, else 3..20. */
const stockFor = (seed: number, inStock: boolean) => {
  if (!inStock) return 0;
  return 3 + ((seed * 7919) % 18);
};

async function main() {
  console.log('Seeding VELORA…');

  // Shipping methods (mirror frontend FAQ/checkout: standard $12 free ≥$250, express $24)
  for (const m of [
    { code: 'standard', name: 'Standard delivery', priceCents: 1200, etaText: '3–5 business days' },
    { code: 'express', name: 'Express delivery', priceCents: 2400, etaText: '2–3 business days' },
  ]) {
    await prisma.shippingMethod.upsert({ where: { code: m.code }, update: m, create: m });
  }

  // Categories & collections
  const categoryIds = new Map<string, string>();
  for (const [i, c] of data.categories.entries()) {
    const row = await prisma.category.upsert({
      where: { slug: c.slug },
      update: { name: c.name, tagline: c.tagline, description: c.description, editorial: c.editorial, image: c.image, sortOrder: i },
      create: { slug: c.slug, name: c.name, tagline: c.tagline, description: c.description, editorial: c.editorial, image: c.image, sortOrder: i },
    });
    categoryIds.set(c.slug, row.id);
  }
  const collectionIds = new Map<string, string>();
  for (const c of data.collections) {
    const row = await prisma.collection.upsert({
      where: { slug: c.slug },
      update: { name: c.name, tagline: c.tagline, description: c.description, season: c.season, image: c.image },
      create: { slug: c.slug, name: c.name, tagline: c.tagline, description: c.description, season: c.season, image: c.image },
    });
    collectionIds.set(c.slug, row.id);
  }

  // Brands from distinct brandLines
  const brandIds = new Map<string, string>();
  for (const line of [...new Set(data.products.map((p: any) => p.brandLine))] as string[]) {
    const row = await prisma.brand.upsert({
      where: { slug: slugify(line) },
      update: { name: line },
      create: { slug: slugify(line), name: line },
    });
    brandIds.set(line, row.id);
  }

  // Fabric attribute + values
  const fabricAttr = await prisma.attribute.upsert({
    where: { name: 'Fabric' },
    update: {},
    create: { name: 'Fabric' },
  });

  // Products + images + variants
  const productIds = new Map<string, string>();
  const variantIds = new Map<string, string>(); // key: slug|size|color
  for (const [pi, p] of data.products.entries()) {
    const product = await prisma.product.upsert({
      where: { slug: p.slug },
      update: {
        name: p.name, brandLine: p.brandLine, description: p.description, details: p.details,
        fabric: p.fabric ?? null, priceCents: cents(p.price),
        compareAtPriceCents: p.compareAtPrice ? cents(p.compareAtPrice) : null,
        ratingAvg: p.rating, ratingCount: p.reviewCount, soldCount: p.soldCount,
        badges: p.badges, isNew: !!p.isNew, active: true,
        categoryId: categoryIds.get(p.category), brandId: brandIds.get(p.brandLine),
        createdAt: new Date(p.createdAt),
      },
      create: {
        slug: p.slug, name: p.name, brandLine: p.brandLine, description: p.description,
        details: p.details, fabric: p.fabric ?? null, priceCents: cents(p.price),
        compareAtPriceCents: p.compareAtPrice ? cents(p.compareAtPrice) : null,
        ratingAvg: p.rating, ratingCount: p.reviewCount, soldCount: p.soldCount,
        badges: p.badges, isNew: !!p.isNew, active: true,
        categoryId: categoryIds.get(p.category)!, brandId: brandIds.get(p.brandLine),
        createdAt: new Date(p.createdAt),
      },
    });
    productIds.set(p.slug, product.id);

    await prisma.productImage.deleteMany({ where: { productId: product.id } });
    await prisma.productImage.createMany({
      data: p.images.map((im: any, i: number) => ({ productId: product.id, src: im.src, alt: im.alt, sortOrder: i })),
    });

    for (const slug of p.collectionSlugs) {
      await prisma.productCollection.upsert({
        where: { productId_collectionId: { productId: product.id, collectionId: collectionIds.get(slug)! } },
        update: {},
        create: { productId: product.id, collectionId: collectionIds.get(slug)! },
      });
    }

    if (p.fabric) {
      const val = await prisma.attributeValue.upsert({
        where: { attributeId_value: { attributeId: fabricAttr.id, value: p.fabric } },
        update: {},
        create: { attributeId: fabricAttr.id, value: p.fabric },
      });
      await prisma.productAttributeValue.upsert({
        where: { productId_attributeValueId: { productId: product.id, attributeValueId: val.id } },
        update: {},
        create: { productId: product.id, attributeValueId: val.id },
      });
    }

    let vi = 0;
    for (const size of p.sizes) {
      for (const color of p.colors) {
        const sku = `${p.id.toUpperCase()}-${slugify(size).toUpperCase()}-${slugify(color.name).toUpperCase()}`;
        const stock = stockFor(pi * 31 + vi, p.inStock);
        const variant = await prisma.productVariant.upsert({
          where: { productId_size_colorName: { productId: product.id, size, colorName: color.name } },
          update: { colorHex: color.hex, sku, stock },
          create: { productId: product.id, size, colorName: color.name, colorHex: color.hex, sku, stock },
        });
        variantIds.set(`${p.slug}|${size}|${color.name}`, variant.id);
        vi++;
      }
    }
  }
  console.log(`catalogue: ${productIds.size} products, ${variantIds.size} variants`);

  // Reviews (subset authored reviews; product ratingAvg/ratingCount carry the full aggregate)
  await prisma.review.deleteMany({ where: { userId: null } });
  for (const r of data.reviews) {
    await prisma.review.create({
      data: {
        productId: productIds.get(r.productSlug)!,
        authorName: r.author, rating: r.rating, title: r.title, body: r.body,
        verified: r.verified, helpfulCount: r.helpful, status: 'APPROVED',
        createdAt: new Date(r.date),
      },
    });
  }

  // Coupons (mirror frontend PROMO_CODES semantics)
  const couponIds = new Map<string, string>();
  for (const c of data.promoCodes) {
    const row = await prisma.coupon.upsert({
      where: { code: c.code },
      update: { percentOff: c.percentOff, minSubtotalCents: cents(c.minSubtotal), description: c.description, active: true },
      create: { code: c.code, percentOff: c.percentOff, minSubtotalCents: cents(c.minSubtotal), description: c.description, active: true },
    });
    couponIds.set(c.code, row.id);
  }

  // Demo users via Better Auth (correct password hashing). DEV-ONLY passwords.
  async function ensureUser(email: string, name: string, password: string, role: 'ADMIN' | 'CUSTOMER', extra: Record<string, any> = {}) {
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) return existing;
    await auth.api.signUpEmail({ body: { email, password, name } });
    return prisma.user.update({ where: { email }, data: { role, emailVerified: true, ...extra } });
  }
  const admin = await ensureUser('admin@velora.test', 'VELORA Admin', 'Velora-Admin-Dev-1', 'ADMIN');
  const amara = await ensureUser(data.mockUser.email, data.mockUser.name, 'Velora-Demo-Dev-1', 'CUSTOMER', {
    tier: data.mockUser.tier, memberSince: data.mockUser.memberSince,
  });
  console.log(`users: admin=${admin.email}, demo=${amara.email}`);

  // Amara's addresses
  const addressIds = new Map<string, string>();
  for (const a of data.seedAddresses) {
    const found = await prisma.address.findFirst({ where: { userId: amara.id, label: a.label } });
    const row = found ?? (await prisma.address.create({
      data: {
        userId: amara.id, label: a.label, fullName: a.fullName, line1: a.line1, line2: a.line2 ?? null,
        city: a.city, state: a.state, zip: a.zip, country: a.country, phone: a.phone, isDefault: !!a.isDefault,
      },
    }));
    addressIds.set(a.line1, row.id);
  }

  // Seed orders across lifecycle states (mirror frontend SEED_ORDERS)
  const statusMap: Record<string, string> = { placed: 'PAID', packed: 'PROCESSING', shipped: 'SHIPPED', 'out-for-delivery': 'OUT_FOR_DELIVERY', delivered: 'DELIVERED', cancelled: 'CANCELLED' };
  for (const o of data.seedOrders) {
    const existing = await prisma.order.findUnique({ where: { orderNumber: o.id } });
    if (existing) continue;
    const status = statusMap[o.status] as any;
    const addrId = addressIds.get(o.address.line1);
    const order = await prisma.order.create({
      data: {
        orderNumber: o.id, userId: amara.id, email: o.email, status,
        paymentStatus: 'SUCCEEDED',
        subtotalCents: cents(o.subtotal), discountCents: cents(o.discount), shippingCents: cents(o.shipping),
        taxCents: cents(o.tax), totalCents: cents(o.total),
        couponCode: o.promoCode ?? null, couponId: o.promoCode ? couponIds.get(o.promoCode) : null,
        addressId: addrId, shippingAddress: o.address, shippingMethodCode: 'standard',
        idempotencyKey: `seed-${o.id}`,
        createdAt: new Date(o.date),
        items: {
          create: o.items.map((it: any) => ({
            productId: productIds.get(it.slug), variantId: variantIds.get(`${it.slug}|${it.size}|${it.color}`),
            slug: it.slug, name: it.name, image: it.image, size: it.size, colorName: it.color,
            qty: it.qty, priceCents: cents(it.price),
          })),
        },
        statusHistory: {
          create: [
            { status: 'PENDING_PAYMENT', createdAt: new Date(o.date) },
            { status: 'PAID', createdAt: new Date(o.date) },
            ...(status === 'SHIPPED' || status === 'DELIVERED'
              ? [{ status: 'PROCESSING' as any, createdAt: new Date(o.date) }, { status: 'SHIPPED' as any, createdAt: new Date(o.date) }]
              : []),
            ...(status === 'DELIVERED' ? [{ status: 'DELIVERED' as any, createdAt: new Date(o.date) }] : []),
          ],
        },
      },
    });
    await prisma.payment.create({
      data: {
        orderId: order.id, provider: 'mock', providerIntentId: `mock_pi_${o.id}`,
        status: 'SUCCEEDED', amountCents: cents(o.total), idempotencyKey: `seed-pay-${o.id}`,
      },
    });
    if (o.promoCode) {
      await prisma.couponRedemption.create({
        data: { couponId: couponIds.get(o.promoCode)!, userId: amara.id, orderId: order.id },
      });
      await prisma.coupon.update({ where: { id: couponIds.get(o.promoCode)! }, data: { usedCount: { increment: 1 } } });
    }
    if (status === 'SHIPPED' || status === 'DELIVERED') {
      await prisma.shipment.create({
        data: {
          orderId: order.id, carrier: o.carrier, trackingNo: o.trackingNo,
          status: status === 'DELIVERED' ? 'delivered' : 'in_transit',
          shippedAt: new Date(o.date), deliveredAt: status === 'DELIVERED' ? new Date(o.date) : null,
          events: {
            create: [
              { status: 'picked_up', description: 'Parcel picked up by carrier', occurredAt: new Date(o.date) },
              ...(status === 'DELIVERED' ? [{ status: 'delivered', description: 'Delivered', occurredAt: new Date(o.date) }] : []),
            ],
          },
        },
      });
    }
  }

  const counts = {
    products: await prisma.product.count(),
    variants: await prisma.productVariant.count(),
    reviews: await prisma.review.count(),
    orders: await prisma.order.count(),
    users: await prisma.user.count(),
    coupons: await prisma.coupon.count(),
  };
  console.log('seed complete:', JSON.stringify(counts));
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());

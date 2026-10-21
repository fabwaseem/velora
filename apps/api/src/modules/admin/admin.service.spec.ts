import { BadRequestException } from '@nestjs/common';
import { CreatePromotionSchema } from '@repo/contracts';

import {
  AdminService,
  assertCanChangeRole,
  assertCanSetDisabled,
  bucketRevenueByDay,
  computeAdjustedStock,
  type AdminActor,
} from './admin.service.js';

const actor: AdminActor = {
  id: 'admin1',
  email: 'admin@velora.test',
  ip: '127.0.0.1',
};

function makeAudit() {
  return { record: vi.fn(async () => undefined) };
}

function makeCatalog() {
  return { invalidateCatalog: vi.fn(async () => undefined) };
}

/** AdminService with inert collaborators; `prisma` is supplied per-suite. */
function makeService(prisma: unknown) {
  const audit = makeAudit();
  const catalog = makeCatalog();
  const service = new AdminService(
    prisma as never,
    audit as never,
    catalog as never,
    {} as never,
    {} as never,
    {} as never,
  );
  return { service, audit, catalog };
}

/* ── Self-lockout ─────────────────────────────────────────────────────── */

describe('self-lockout guards', () => {
  it('assertCanChangeRole throws the exact 400 message for self', () => {
    expect(() => assertCanChangeRole('admin1', 'admin1')).toThrow(
      'You cannot change your own role.',
    );
    try {
      assertCanChangeRole('admin1', 'admin1');
      expect.unreachable();
    } catch (err) {
      expect(err).toBeInstanceOf(BadRequestException);
      expect((err as BadRequestException).getStatus()).toBe(400);
    }
  });

  it('assertCanChangeRole allows changing another user', () => {
    expect(() => assertCanChangeRole('admin1', 'user2')).not.toThrow();
  });

  it('assertCanSetDisabled blocks disabling self but allows re-enabling self', () => {
    expect(() => assertCanSetDisabled('admin1', 'admin1', true)).toThrow(
      BadRequestException,
    );
    expect(() => assertCanSetDisabled('admin1', 'admin1', false)).not.toThrow();
    expect(() => assertCanSetDisabled('admin1', 'user2', true)).not.toThrow();
  });

  it('service.changeCustomerRole rejects self-demotion before any DB write', async () => {
    const update = vi.fn(async () => ({}));
    const { service, audit } = makeService({
      user: {
        findUnique: vi.fn(async () => ({
          id: 'admin1',
          role: 'ADMIN',
        })),
        update,
      },
    });
    await expect(
      service.changeCustomerRole(actor, 'admin1', { role: 'CUSTOMER' }),
    ).rejects.toMatchObject({ status: 400, message: 'You cannot change your own role.' });
    expect(update).not.toHaveBeenCalled();
    expect(audit.record).not.toHaveBeenCalled();
  });

  it('service.changeCustomerRole changes another user and audits it', async () => {
    const target = {
      id: 'user2',
      name: 'Pat',
      email: 'pat@example.com',
      image: null,
      role: 'CUSTOMER' as const,
      phone: null,
      createdAt: new Date('2026-01-01T00:00:00Z'),
    };
    const { service, audit } = makeService({
      user: {
        findUnique: vi.fn(async () => ({ ...target })),
        update: vi.fn(async ({ data }: { data: { role: string } }) => ({
          ...target,
          role: data.role,
        })),
      },
      order: { findMany: vi.fn(async () => []) },
    });
    const dto = await service.changeCustomerRole(actor, 'user2', {
      role: 'ADMIN',
    });
    expect(dto.role).toBe('ADMIN');
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({
        actorId: 'admin1',
        actorEmail: 'admin@velora.test',
        action: 'admin.customer.role',
        entity: 'User',
        entityId: 'user2',
        ip: '127.0.0.1',
      }),
    );
  });

  it('service.setCustomerDisabled rejects disabling self with 400', async () => {
    const update = vi.fn(async () => ({}));
    const { service } = makeService({
      user: { findUnique: vi.fn(async () => ({ id: 'admin1' })), update },
    });
    await expect(
      service.setCustomerDisabled(actor, 'admin1', { disabled: true }),
    ).rejects.toMatchObject({ status: 400 });
    expect(update).not.toHaveBeenCalled();
  });
});

/* ── Inventory adjustment ─────────────────────────────────────────────── */

describe('inventory adjustment validation', () => {
  it('computeAdjustedStock applies positive and negative deltas', () => {
    expect(computeAdjustedStock(10, 5)).toBe(15);
    expect(computeAdjustedStock(10, -10)).toBe(0);
  });

  it('computeAdjustedStock rejects a result below zero and a zero delta', () => {
    expect(() => computeAdjustedStock(3, -4)).toThrow(BadRequestException);
    expect(() => computeAdjustedStock(3, 0)).toThrow(BadRequestException);
  });

  function inventoryPrisma(stock: number) {
    const variant = {
      id: 'var1',
      productId: 'prod1',
      sku: 'SKU-1',
      stock,
    };
    const fake = {
      productVariant: {
        findUnique: vi.fn(async () => ({ ...variant })),
        update: vi.fn(
          async ({ data }: { data: { stock: number } }) => ({
            ...variant,
            stock: data.stock,
          }),
        ),
      },
      inventoryMovement: {
        create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => ({
          id: 'mov1',
          ...data,
        })),
      },
      $transaction: vi.fn(async (fn: (tx: unknown) => Promise<unknown>) =>
        fn(fake),
      ),
    };
    return { fake, variant };
  }

  it('service.adjustInventory writes the movement + audit on success', async () => {
    const { fake } = inventoryPrisma(10);
    const { service, audit } = makeService(fake);
    const result = await service.adjustInventory(actor, {
      variantId: 'var1',
      delta: -4,
      reason: 'Damaged in warehouse',
    });
    expect(result.stock).toBe(6);
    expect(result.previousStock).toBe(10);
    expect(fake.inventoryMovement.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        variantId: 'var1',
        delta: -4,
        reason: 'Damaged in warehouse',
        actorId: 'admin1',
      }),
    });
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'admin.inventory.adjust',
        entity: 'ProductVariant',
        entityId: 'var1',
      }),
    );
  });

  it('service.adjustInventory refuses to drive stock negative', async () => {
    const { fake } = inventoryPrisma(2);
    const { service } = makeService(fake);
    await expect(
      service.adjustInventory(actor, {
        variantId: 'var1',
        delta: -5,
        reason: 'Write-off',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(fake.productVariant.update).not.toHaveBeenCalled();
    expect(fake.inventoryMovement.create).not.toHaveBeenCalled();
  });

  it('service.adjustInventory rejects a zero delta via the contracts schema', async () => {
    const { fake } = inventoryPrisma(2);
    const { service } = makeService(fake);
    await expect(
      service.adjustInventory(actor, {
        variantId: 'var1',
        delta: 0,
        reason: 'No-op',
      }),
    ).rejects.toMatchObject({ status: 400 });
    expect(fake.$transaction).not.toHaveBeenCalled();
  });
});

/* ── Revenue-by-day bucketing ─────────────────────────────────────────── */

describe('bucketRevenueByDay', () => {
  const now = new Date('2026-10-21T15:30:00.000Z');

  it('zero-fills every day in the window and buckets by UTC date', () => {
    const series = bucketRevenueByDay(
      [
        { createdAt: new Date('2026-10-21T01:00:00Z'), totalCents: 1000 },
        { createdAt: new Date('2026-10-21T23:59:00Z'), totalCents: 500 },
        { createdAt: new Date('2026-10-19T12:00:00Z'), totalCents: 2500 },
      ],
      3,
      now,
    );
    expect(series).toEqual([
      { date: '2026-10-19', revenueCents: 2500, ordersCount: 1, orders: 1 },
      { date: '2026-10-20', revenueCents: 0, ordersCount: 0, orders: 0 },
      { date: '2026-10-21', revenueCents: 1500, ordersCount: 2, orders: 2 },
    ]);
  });

  it('ignores rows outside the window', () => {
    const series = bucketRevenueByDay(
      [{ createdAt: new Date('2026-09-01T00:00:00Z'), totalCents: 999 }],
      2,
      now,
    );
    expect(series).toHaveLength(2);
    expect(series.every((p) => p.revenueCents === 0)).toBe(true);
  });

  it('accepts ISO string timestamps', () => {
    const series = bucketRevenueByDay(
      [{ createdAt: '2026-10-21T08:00:00.000Z', totalCents: 700 }],
      1,
      now,
    );
    expect(series).toEqual([
      { date: '2026-10-21', revenueCents: 700, ordersCount: 1, orders: 1 },
    ]);
  });
});

/* ── Promotion schema validation ──────────────────────────────────────── */

describe('promotion schema validation', () => {
  it('contracts CreatePromotionSchema accepts a valid promotion', () => {
    const parsed = CreatePromotionSchema.parse({
      code: 'AUTUMN20',
      percentOff: 20,
    });
    expect(parsed.minSubtotalCents).toBe(0);
    expect(parsed.active).toBe(true);
  });

  it('contracts CreatePromotionSchema rejects out-of-range values', () => {
    expect(
      CreatePromotionSchema.safeParse({ code: 'X', percentOff: 20 }).success,
    ).toBe(false);
    expect(
      CreatePromotionSchema.safeParse({ code: 'VALID', percentOff: 0 }).success,
    ).toBe(false);
    expect(
      CreatePromotionSchema.safeParse({ code: 'VALID', percentOff: 91 })
        .success,
    ).toBe(false);
    expect(
      CreatePromotionSchema.safeParse({
        code: 'VALID',
        percentOff: 10,
        minSubtotalCents: -5,
      }).success,
    ).toBe(false);
  });

  it('service.createPromotion rejects an invalid body with 400', async () => {
    const { service } = makeService({
      coupon: { create: vi.fn(async () => ({})) },
    });
    await expect(
      service.createPromotion(actor, { code: 'OKCODE', percentOff: 95 }),
    ).rejects.toMatchObject({ status: 400 });
  });

  it('service.createPromotion upper-cases the code, maps dates, and audits', async () => {
    const create = vi.fn(
      async ({ data }: { data: Record<string, unknown> }) => ({
        id: 'cpn1',
        code: data.code,
        percentOff: data.percentOff,
        minSubtotalCents: data.minSubtotalCents,
        startsAt: data.startsAt,
        endsAt: data.endsAt,
        maxUses: data.maxUses,
        perUserLimit: data.perUserLimit,
        usedCount: 0,
        active: data.active,
        createdAt: new Date('2026-10-21T00:00:00Z'),
      }),
    );
    const { service, audit } = makeService({ coupon: { create } });
    const dto = await service.createPromotion(actor, {
      code: ' autumn20 ',
      percentOff: 20,
      startsAt: '2026-11-01T00:00:00.000Z',
    });
    expect(dto.code).toBe('AUTUMN20');
    expect(dto.startsAt).toBe('2026-11-01T00:00:00.000Z');
    expect(dto.endsAt).toBeNull();
    expect(create).toHaveBeenCalledWith({
      data: expect.objectContaining({ code: 'AUTUMN20', percentOff: 20 }),
    });
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'admin.promotion.create',
        entity: 'Coupon',
        entityId: 'cpn1',
      }),
    );
  });

  it('service.createPromotion rejects an unparseable startsAt with 400', async () => {
    const { service } = makeService({
      coupon: { create: vi.fn(async () => ({})) },
    });
    await expect(
      service.createPromotion(actor, {
        code: 'VALID10',
        percentOff: 10,
        startsAt: 'not-a-date',
      }),
    ).rejects.toMatchObject({ status: 400 });
  });
});

/* ── Product lifecycle: soft delete visibility + permanent delete ────── */

describe('product delete lifecycle', () => {
  const productRow = { id: 'p1', slug: 'probe', active: true };

  function makeProductPrisma(row: Record<string, unknown> | null) {
    return {
      product: {
        findUnique: vi.fn(async () => row),
        findMany: vi.fn(async () => []),
        count: vi.fn(async () => 0),
        update: vi.fn(async () => ({ id: 'p1', slug: 'probe', active: false })),
        delete: vi.fn(async () => row),
      },
    };
  }

  it('soft delete sets active=false, audits and invalidates the catalog', async () => {
    const prisma = makeProductPrisma({ ...productRow });
    const { service, audit, catalog } = makeService(prisma);
    const result = await service.deleteProduct(actor, 'p1');
    expect(prisma.product.update).toHaveBeenCalledWith({
      where: { id: 'p1' },
      data: { active: false },
    });
    expect(result).toMatchObject({ id: 'p1', active: false });
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'admin.product.delete' }),
    );
    expect(catalog.invalidateCatalog).toHaveBeenCalledTimes(1);
    expect(prisma.product.delete).not.toHaveBeenCalled();
  });

  it('permanent delete refuses an active product with 400', async () => {
    const prisma = makeProductPrisma({ ...productRow });
    const { service } = makeService(prisma);
    await expect(service.deleteProduct(actor, 'p1', true)).rejects.toMatchObject(
      { status: 400 },
    );
    expect(prisma.product.delete).not.toHaveBeenCalled();
  });

  it('permanent delete destroys an inactive product and invalidates', async () => {
    const prisma = makeProductPrisma({ ...productRow, active: false });
    const { service, audit, catalog } = makeService(prisma);
    const result = await service.deleteProduct(actor, 'p1', true);
    expect(prisma.product.delete).toHaveBeenCalledWith({
      where: { id: 'p1' },
    });
    expect(result).toMatchObject({ id: 'p1', deleted: true });
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'admin.product.delete.permanent' }),
    );
    expect(catalog.invalidateCatalog).toHaveBeenCalledTimes(1);
  });

  it('admin product list hides inactive products by default', async () => {
    const prisma = makeProductPrisma(null);
    const { service } = makeService(prisma);
    await service.listProductsAdmin({});
    const where = prisma.product.findMany.mock.calls[0]?.[0]?.where;
    expect(where).toMatchObject({ active: true });
  });

  it('admin product list honours status=inactive and status=all', async () => {
    const prisma = makeProductPrisma(null);
    const { service } = makeService(prisma);
    await service.listProductsAdmin({ status: 'inactive' });
    expect(prisma.product.findMany.mock.calls[0]?.[0]?.where).toMatchObject({
      active: false,
    });
    await service.listProductsAdmin({ status: 'all' });
    const allWhere = prisma.product.findMany.mock.calls[1]?.[0]?.where;
    expect(allWhere).not.toHaveProperty('active');
  });
});

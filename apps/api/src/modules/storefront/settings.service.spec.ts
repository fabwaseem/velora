import { describe, expect, it, vi } from 'vitest';

import { SettingsService } from './settings.service.js';
import { DEFAULT_SETTINGS } from './storefront.defaults.js';
import type { AdminActor } from '../admin/admin.service.js';

const actor: AdminActor = { id: 'admin_1', email: 'admin@velora.test' };

function makeService(stored: Record<string, unknown> | null = null) {
  let row: Record<string, unknown> | null = stored
    ? { ...stored }
    : null;
  const prisma = {
    storeSettings: {
      findUnique: vi.fn(async () => row),
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        row = { updatedAt: new Date(), ...data };
        return row;
      }),
      update: vi.fn(
        async ({ data }: { data: Record<string, unknown> }) => {
          row = { ...(row ?? {}), ...data, updatedAt: new Date() };
          return row;
        },
      ),
    },
  };
  const cache = {
    getJson: vi.fn(async () => null),
    setJson: vi.fn(async () => undefined),
    delByPrefix: vi.fn(async () => undefined),
  };
  const audit = { record: vi.fn(async () => undefined) };
  const service = new SettingsService(
    prisma as never,
    cache as never,
    audit as never,
  );
  return { service, prisma, cache, audit, getRow: () => row };
}

describe('SettingsService', () => {
  it('creates the singleton from defaults on first read', async () => {
    const { service, prisma } = makeService();
    const settings = await service.getSettings();
    expect(prisma.storeSettings.create).toHaveBeenCalledOnce();
    expect(settings.storeName).toBe(DEFAULT_SETTINGS.storeName);
    expect(settings.taxRatePercent).toBe(8);
    expect(settings.freeShipThresholdCents).toBe(25000);
    expect(settings.payments.cod.enabled).toBe(true);
    expect(settings.payments.bank.enabled).toBe(false);
    expect(settings.announcements.length).toBeGreaterThan(0);
  });

  it('public settings never expose payment or email internals', async () => {
    const { service } = makeService();
    const pub = await service.getPublicSettings();
    expect(pub).not.toHaveProperty('payments');
    expect(pub).not.toHaveProperty('email');
    expect(pub.storeName).toBe(DEFAULT_SETTINGS.storeName);
  });

  it('updateSettings persists, audits and invalidates the cache', async () => {
    const { service, cache, audit, getRow } = makeService();
    await service.getSettings();
    const updated = await service.updateSettings(actor, {
      taxRatePercent: 5,
      freeShipThresholdCents: 15000,
    });
    expect(updated.taxRatePercent).toBe(5);
    expect(getRow()?.freeShipThresholdCents).toBe(15000);
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'admin.settings.update' }),
    );
    expect(cache.delByPrefix).toHaveBeenCalledWith('storefront:');
  });

  it('rejects invalid updates with a 400', async () => {
    const { service } = makeService();
    await expect(
      service.updateSettings(actor, { taxRatePercent: 500 }),
    ).rejects.toMatchObject({ status: 400 });
  });

  it('paymentMethods lists only enabled methods, bank details included when enabled', async () => {
    const { service } = makeService();
    await service.getSettings();
    let res = await service.paymentMethods();
    expect(res.methods.map((m) => m.kind)).toEqual(['card', 'cod']);

    await service.updateSettings(actor, {
      payments: {
        cardEnabled: false,
        bank: {
          enabled: true,
          bankName: 'Meezan Bank',
          accountTitle: 'VELORA (Pvt) Ltd',
          accountNumber: '0101-0101234567',
          iban: 'PK36MEZN0001010101234567',
          instructions: 'Transfer, then upload your receipt.',
          referenceHint: 'Use your order number.',
          requireProof: true,
        },
        cod: {
          enabled: false,
          feeCents: 0,
          minOrderCents: null,
          maxOrderCents: null,
          eligibleZones: [],
          note: '',
        },
      },
    });
    res = await service.paymentMethods();
    expect(res.methods.map((m) => m.kind)).toEqual(['bank']);
    expect(res.methods[0]?.bank?.accountNumber).toBe('0101-0101234567');
    expect(res.methods[0]?.bank?.requireProof).toBe(true);
  });
});

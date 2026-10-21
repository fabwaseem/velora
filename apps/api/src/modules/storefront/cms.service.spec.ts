import { describe, expect, it, vi } from 'vitest';

import { CmsService } from './cms.service.js';
import { DEFAULT_HOME_SECTIONS } from './storefront.defaults.js';
import type { AdminActor } from '../admin/admin.service.js';

const actor: AdminActor = { id: 'admin_1', email: 'admin@velora.test' };

function makeService(initialRows: Record<string, unknown>[] = []) {
  let rows = [...initialRows];
  const homeSection = {
    count: vi.fn(async () => rows.length),
    findMany: vi.fn(async () =>
      [...rows].sort(
        (a, b) => (a.sortOrder as number) - (b.sortOrder as number),
      ),
    ),
    deleteMany: vi.fn(async () => {
      const count = rows.length;
      rows = [];
      return { count };
    }),
    createMany: vi.fn(
      async ({ data }: { data: Record<string, unknown>[] }) => {
        for (const d of data) {
          rows.push({
            id: `sec_${rows.length + 1}`,
            title: null,
            enabled: true,
            createdAt: new Date(),
            updatedAt: new Date(),
            ...d,
          });
        }
        return { count: data.length };
      },
    ),
  };
  const prisma = {
    homeSection,
    $transaction: vi.fn(
      async (fn: (tx: unknown) => Promise<unknown>) =>
        fn({ homeSection }),
    ),
  };
  const cache = { delByPrefix: vi.fn(async () => undefined) };
  const audit = { record: vi.fn(async () => undefined) };
  const service = new CmsService(
    prisma as never,
    cache as never,
    audit as never,
  );
  return { service, prisma, cache, audit, getRows: () => rows };
}

describe('CmsService.resetSections', () => {
  it('replaces all sections with the defaults, in order', async () => {
    const junk = [
      { type: 'hero', config: {}, sortOrder: 10 },
      { type: 'hero', config: {}, sortOrder: 20 },
      { type: 'custom', config: { title: 'Leftover' }, sortOrder: 30 },
    ];
    const { service, prisma, getRows } = makeService(junk);

    const result = await service.resetSections(actor);

    expect(prisma.homeSection.deleteMany).toHaveBeenCalledOnce();
    expect(getRows()).toHaveLength(DEFAULT_HOME_SECTIONS.length);
    expect(result.map((r) => r.type)).toEqual(
      DEFAULT_HOME_SECTIONS.map((s) => s.type),
    );
    expect(result.map((r) => r.sortOrder)).toEqual(
      DEFAULT_HOME_SECTIONS.map((_, i) => (i + 1) * 10),
    );
    expect(result.every((r) => r.enabled)).toBe(true);
  });

  it('audits the reset and invalidates the storefront cache', async () => {
    const { service, cache, audit } = makeService([]);
    await service.resetSections(actor);
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'admin.home-section.reset' }),
    );
    expect(cache.delByPrefix).toHaveBeenCalledWith('storefront:');
  });
});

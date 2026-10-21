import {
  BadRequestException,
  Injectable,
  type OnModuleInit,
} from '@nestjs/common';
import { z } from 'zod';

import {
  BrandingSchema,
  EmailSettingsSchema,
  FooterColumnSchema,
  PaymentSettingsSchema,
  SeoDefaultsSchema,
  SocialLinksSchema,
  UpdateStoreSettingsSchema,
  type PaymentMethodsResponse,
  type UpdateStoreSettings,
  type PublicStoreSettingsDto,
  type StoreSettingsDto,
} from '@repo/contracts';

import { PrismaService } from '../../infra/prisma/prisma.service.js';
import { CacheService } from '../../infra/redis/cache.service.js';
import { AuditService } from '../../infra/audit/audit.service.js';
import type { AdminActor } from '../admin/admin.service.js';
import { DEFAULT_SETTINGS } from './storefront.defaults.js';

export const SETTINGS_ID = 'singleton';
const CACHE_KEY = 'storefront:settings';

function parseWith<T>(schema: z.ZodType<T>, body: unknown): T {
  const result = schema.safeParse(body);
  if (!result.success) {
    throw new BadRequestException(
      result.error.issues[0]?.message ?? 'Invalid input.',
    );
  }
  return result.data;
}

function asRecord(v: unknown): Record<string, unknown> {
  return v && typeof v === 'object' && !Array.isArray(v)
    ? (v as Record<string, unknown>)
    : {};
}

/**
 * Database-backed store configuration. The singleton StoreSettings row is
 * created from DEFAULT_SETTINGS on first read, so a fresh deployment behaves
 * exactly like the previously hardcoded storefront. Reads are Redis-cached;
 * every write invalidates the whole `storefront:` prefix.
 */
@Injectable()
export class SettingsService implements OnModuleInit {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cache: CacheService,
    private readonly auditService: AuditService,
  ) {}

  async onModuleInit(): Promise<void> {
    try {
      await this.ensureRow();
    } catch {
      /* DB not ready at boot — ensureRow also runs lazily on first read */
    }
  }

  private async ensureRow() {
    const existing = await this.prisma.storeSettings.findUnique({
      where: { id: SETTINGS_ID },
    });
    if (existing) return existing;
    try {
      return await this.prisma.storeSettings.create({
        data: {
          id: SETTINGS_ID,
          storeName: DEFAULT_SETTINGS.storeName,
          domain: DEFAULT_SETTINGS.domain,
          currency: DEFAULT_SETTINGS.currency,
          contactEmail: DEFAULT_SETTINGS.contactEmail,
          contactPhone: DEFAULT_SETTINGS.contactPhone,
          address: DEFAULT_SETTINGS.address,
          taxRatePercent: DEFAULT_SETTINGS.taxRatePercent,
          freeShipThresholdCents: DEFAULT_SETTINGS.freeShipThresholdCents,
          returnsWindowDays: DEFAULT_SETTINGS.returnsWindowDays,
          announcementEnabled: DEFAULT_SETTINGS.announcementEnabled,
          announcements: DEFAULT_SETTINGS.announcements,
          branding: DEFAULT_SETTINGS.branding,
          socialLinks: DEFAULT_SETTINGS.socialLinks,
          footerColumns: DEFAULT_SETTINGS.footerColumns,
          seo: DEFAULT_SETTINGS.seo,
          payments: DEFAULT_SETTINGS.payments,
          email: DEFAULT_SETTINGS.email,
        },
      });
    } catch {
      // Lost a create race — the row exists now.
      return this.prisma.storeSettings.findUniqueOrThrow({
        where: { id: SETTINGS_ID },
      });
    }
  }

  /** Normalize a raw row into the full settings DTO (admin view). */
  private toDto(row: {
    storeName: string;
    domain: string;
    currency: string;
    contactEmail: string;
    contactPhone: string;
    address: string;
    taxRatePercent: number;
    freeShipThresholdCents: number;
    returnsWindowDays: number;
    announcementEnabled: boolean;
    announcements: unknown;
    branding: unknown;
    socialLinks: unknown;
    footerColumns: unknown;
    seo: unknown;
    payments: unknown;
    email: unknown;
    updatedAt: Date;
  }): StoreSettingsDto {
    return {
      storeName: row.storeName,
      domain: row.domain,
      currency: row.currency,
      contactEmail: row.contactEmail,
      contactPhone: row.contactPhone,
      address: row.address,
      taxRatePercent: row.taxRatePercent,
      freeShipThresholdCents: row.freeShipThresholdCents,
      returnsWindowDays: row.returnsWindowDays,
      announcementEnabled: row.announcementEnabled,
      announcements: Array.isArray(row.announcements)
        ? row.announcements.filter((a): a is string => typeof a === 'string')
        : [],
      branding: BrandingSchema.parse(asRecord(row.branding)),
      socialLinks: SocialLinksSchema.parse(asRecord(row.socialLinks)),
      footerColumns: z
        .array(FooterColumnSchema)
        .catch([])
        .parse(Array.isArray(row.footerColumns) ? row.footerColumns : []),
      seo: SeoDefaultsSchema.parse(asRecord(row.seo)),
      payments: PaymentSettingsSchema.parse(asRecord(row.payments)),
      email: EmailSettingsSchema.parse(asRecord(row.email)),
      updatedAt: row.updatedAt.toISOString(),
    };
  }

  async getSettings(): Promise<StoreSettingsDto> {
    const cached = await this.cache
      .getJson<StoreSettingsDto>(CACHE_KEY)
      .catch(() => null);
    if (cached) return cached;
    const dto = this.toDto(await this.ensureRow());
    await this.cache.setJson(CACHE_KEY, dto, 300).catch(() => undefined);
    return dto;
  }

  async getPublicSettings(): Promise<PublicStoreSettingsDto> {
    const full = await this.getSettings();
    const { payments: _p, email: _e, updatedAt: _u, ...pub } = full;
    void _p;
    void _e;
    void _u;
    return pub;
  }

  async updateSettings(
    actor: AdminActor,
    body: unknown,
  ): Promise<StoreSettingsDto> {
    const patch: UpdateStoreSettings = parseWith(
      UpdateStoreSettingsSchema,
      body,
    );
    await this.ensureRow();
    const data: Record<string, unknown> = {};
    const scalarKeys = [
      'storeName',
      'domain',
      'currency',
      'contactEmail',
      'contactPhone',
      'address',
      'taxRatePercent',
      'freeShipThresholdCents',
      'returnsWindowDays',
      'announcementEnabled',
      'announcements',
      'branding',
      'socialLinks',
      'footerColumns',
      'seo',
      'payments',
      'email',
    ] as const;
    for (const key of scalarKeys) {
      if (patch[key] !== undefined) data[key] = patch[key];
    }
    const row = await this.prisma.storeSettings.update({
      where: { id: SETTINGS_ID },
      data,
    });
    await this.auditService.record({
      actorId: actor.id || undefined,
      actorEmail: actor.email,
      action: 'admin.settings.update',
      entity: 'StoreSettings',
      entityId: SETTINGS_ID,
      meta: { keys: Object.keys(data) },
      ip: actor.ip,
    });
    await this.cache.delByPrefix('storefront:').catch(() => undefined);
    return this.toDto(row);
  }

  /** Enabled payment methods with exactly the public data checkout needs. */
  async paymentMethods(): Promise<PaymentMethodsResponse> {
    const { payments } = await this.getSettings();
    const methods: PaymentMethodsResponse['methods'] = [];
    if (payments.cardEnabled) {
      methods.push({
        kind: 'card',
        label: 'Card',
        description: 'Pay now by credit or debit card.',
      });
    }
    if (payments.bank.enabled) {
      methods.push({
        kind: 'bank',
        label: 'Direct Bank Deposit',
        description:
          'Transfer to our bank account — your order ships once payment is verified.',
        bank: {
          bankName: payments.bank.bankName,
          accountTitle: payments.bank.accountTitle,
          accountNumber: payments.bank.accountNumber,
          iban: payments.bank.iban,
          instructions: payments.bank.instructions,
          referenceHint: payments.bank.referenceHint,
          requireProof: payments.bank.requireProof,
        },
      });
    }
    if (payments.cod.enabled) {
      methods.push({
        kind: 'cod',
        label: 'Cash on Delivery',
        description: payments.cod.note || 'Pay in cash when your order arrives.',
        cod: {
          feeCents: payments.cod.feeCents,
          minOrderCents: payments.cod.minOrderCents,
          maxOrderCents: payments.cod.maxOrderCents,
          note: payments.cod.note,
        },
      });
    }
    return { methods };
  }
}

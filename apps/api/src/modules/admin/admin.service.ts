import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import {
  AdminOrderStatusSchema,
  CreatePromotionSchema,
  InventoryAdjustSchema,
  ORDER_STATUSES,
  OrderStatusSchema,
  RoleSchema,
  UpdatePromotionSchema,
  type CustomerDto,
  type DashboardStatsDto,
  type PromotionDto,
  type RevenueReportDto,
  type TopProductDto,
} from '@repo/contracts';
import { z } from 'zod';

import { AuditService } from '../../infra/audit/audit.service.js';
import { PrismaService } from '../../infra/prisma/prisma.service.js';
import { Prisma } from '../../generated/prisma/client.js';
import type {
  OrderStatus,
  PaymentStatus,
} from '../../generated/prisma/client.js';
import { CatalogService } from '../catalog/catalog.service.js';
import { SettingsService } from '../storefront/settings.service.js';
import { NotificationsService } from '../storefront/notifications.service.js';
import {
  ReviewPaymentSchema,
  UpsertShippingMethodSchema,
} from '@repo/contracts';
import {
  buildListResponse,
  type ListResponse,
} from '../catalog/catalog-query.js';
import {
  mapProductDetail,
  mapProductListItem,
  type ProductWithRelations,
} from '../catalog/product.mapper.js';
import {
  ORDER_INCLUDE,
  OrdersService,
  toOrderDto,
} from '../orders/orders.service.js';
import { PaymentsService } from '../payments/payments.service.js';
import { mapReview } from '../reviews/review.mapper.js';
import { ReviewsService } from '../reviews/reviews.service.js';

/* ─────────────────────────────── Actor ────────────────────────────────── */

export interface AdminActor {
  id: string;
  email?: string;
  ip?: string;
}

/* ─────────────────────────── Pure helpers ─────────────────────────────── */

/** Self-lockout guard: an admin must never demote themselves. */
export function assertCanChangeRole(actorId: string, targetId: string): void {
  if (actorId === targetId) {
    throw new BadRequestException('You cannot change your own role.');
  }
}

/** Self-lockout guard: an admin must never disable their own account. */
export function assertCanSetDisabled(
  actorId: string,
  targetId: string,
  disabled: boolean,
): void {
  if (disabled && actorId === targetId) {
    throw new BadRequestException('You cannot disable your own account.');
  }
}

/**
 * Computes the stock level after an inventory adjustment. Throws 400 when
 * the delta is zero or the result would go negative.
 */
export function computeAdjustedStock(current: number, delta: number): number {
  if (!Number.isInteger(delta) || delta === 0) {
    throw new BadRequestException('delta must be a non-zero integer.');
  }
  const next = current + delta;
  if (next < 0) {
    throw new BadRequestException(
      `Adjustment of ${delta} would take stock below zero (current: ${current}).`,
    );
  }
  return next;
}

export interface RevenueDayPoint {
  date: string;
  revenueCents: number;
  ordersCount: number;
  orders: number;
}

/**
 * Buckets paid-order rows into a per-day series (UTC calendar days) covering
 * the last `days` days ending today, zero-filling days without orders.
 * Pure + exported for unit tests.
 */
export function bucketRevenueByDay(
  rows: { createdAt: Date | string; totalCents: number }[],
  days: number,
  now: Date = new Date(),
): RevenueDayPoint[] {
  const safeDays = Math.max(1, Math.trunc(days) || 1);
  const start = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
  );
  start.setUTCDate(start.getUTCDate() - (safeDays - 1));
  const buckets = new Map<string, RevenueDayPoint>();
  for (let i = 0; i < safeDays; i++) {
    const d = new Date(start);
    d.setUTCDate(start.getUTCDate() + i);
    const key = d.toISOString().slice(0, 10);
    buckets.set(key, { date: key, revenueCents: 0, ordersCount: 0, orders: 0 });
  }
  for (const row of rows) {
    const key = new Date(row.createdAt).toISOString().slice(0, 10);
    const bucket = buckets.get(key);
    if (!bucket) continue;
    bucket.revenueCents += row.totalCents;
    bucket.ordersCount += 1;
    bucket.orders += 1;
  }
  return [...buckets.values()];
}

/* ─────────────────────────── Local schemas ────────────────────────────── */

function parseWith<T>(schema: z.ZodType<T>, body: unknown): T {
  const result = schema.safeParse(body ?? {});
  if (!result.success) {
    throw new BadRequestException(
      result.error.issues
        .map((i) => `${i.path.join('.')}: ${i.message}`)
        .join('; ') || 'Invalid request body.',
    );
  }
  return result.data;
}

function parsePagination(query: Record<string, unknown>): {
  page: number;
  limit: number;
} {
  const pageNum = Number(query.page);
  const page =
    Number.isFinite(pageNum) && pageNum > 0 ? Math.trunc(pageNum) : 1;
  const rawLimit = Number(query.pageSize ?? query.limit);
  const limit =
    Number.isFinite(rawLimit) && rawLimit > 0
      ? Math.min(100, Math.trunc(rawLimit))
      : 20;
  return { page, limit };
}

function strParam(
  query: Record<string, unknown>,
  ...keys: string[]
): string | undefined {
  for (const key of keys) {
    const value = query[key];
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  return undefined;
}

function dateParam(value: string | undefined): Date | undefined {
  if (!value) return undefined;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? undefined : parsed;
}

const slugField = z.string().trim().min(1).max(160);
const nameField = z.string().trim().min(1).max(300);

const ProductImageInputSchema = z
  .object({
    src: z.string().trim().min(1).optional(),
    url: z.string().trim().min(1).optional(),
    alt: z.string().optional(),
    sortOrder: z.number().int().nonnegative().optional(),
  })
  .refine((v) => Boolean(v.src ?? v.url), {
    message: 'An image src (or url) is required.',
  });

const VariantInputSchema = z.object({
  size: z.string().trim().min(1),
  colorName: z.string().trim().min(1),
  colorHex: z.string().trim().min(1),
  sku: z.string().trim().min(1),
  priceCents: z.number().int().nonnegative().nullable().optional(),
  stock: z.number().int().nonnegative().default(0),
});

const VariantPatchSchema = z.object({
  size: z.string().trim().min(1).optional(),
  colorName: z.string().trim().min(1).optional(),
  colorHex: z.string().trim().min(1).optional(),
  sku: z.string().trim().min(1).optional(),
  priceCents: z.number().int().nonnegative().nullable().optional(),
  stock: z.number().int().nonnegative().optional(),
});

const CreateProductSchema = z.object({
  slug: slugField,
  name: nameField,
  brandLine: z.string().trim().optional().default(''),
  description: z.string().optional().default(''),
  details: z.array(z.string()).optional().default([]),
  fabric: z.string().nullable().optional(),
  categorySlug: slugField,
  collectionSlugs: z.array(slugField).optional().default([]),
  brandSlug: slugField.optional(),
  priceCents: z.number().int().nonnegative(),
  compareAtPriceCents: z.number().int().nonnegative().nullable().optional(),
  badges: z.array(z.string()).optional().default([]),
  isNew: z.boolean().optional().default(false),
  active: z.boolean().optional().default(true),
  images: z.array(ProductImageInputSchema).optional().default([]),
  variants: z.array(VariantInputSchema).optional().default([]),
});

const UpdateProductSchema = z.object({
  slug: slugField.optional(),
  name: nameField.optional(),
  brandLine: z.string().trim().optional(),
  description: z.string().optional(),
  details: z.array(z.string()).optional(),
  fabric: z.string().nullable().optional(),
  categorySlug: slugField.optional(),
  collectionSlugs: z.array(slugField).optional(),
  brandSlug: slugField.nullable().optional(),
  priceCents: z.number().int().nonnegative().optional(),
  compareAtPriceCents: z.number().int().nonnegative().nullable().optional(),
  badges: z.array(z.string()).optional(),
  isNew: z.boolean().optional(),
  active: z.boolean().optional(),
});

const CategoryBodySchema = z.object({
  slug: slugField,
  name: nameField,
  tagline: z.string().optional(),
  description: z.string().optional(),
  editorial: z.string().optional(),
  image: z.string().optional(),
  sortOrder: z.number().int().optional(),
});
const CategoryPatchSchema = CategoryBodySchema.partial();

const CollectionBodySchema = z.object({
  slug: slugField,
  name: nameField,
  tagline: z.string().optional(),
  description: z.string().optional(),
  season: z.string().optional(),
  image: z.string().optional(),
});
const CollectionPatchSchema = CollectionBodySchema.partial();

const BrandBodySchema = z.object({ slug: slugField, name: nameField });
const BrandPatchSchema = BrandBodySchema.partial();

const CreatePromotionBodySchema = CreatePromotionSchema.extend({
  description: z.string().trim().min(1).optional(),
});

const SetActiveSchema = z.object({ active: z.boolean() });
const RoleChangeSchema = z.object({ role: RoleSchema });
const DisableSchema = z.object({ disabled: z.boolean() });
const RefundBodySchema = z.object({
  amountCents: z.number().int().positive().optional(),
});

/* ────────────────────────────── Includes ──────────────────────────────── */

const ADMIN_PRODUCT_INCLUDE = {
  images: { orderBy: { sortOrder: 'asc' as const } },
  variants: true,
  category: true,
  collections: { include: { collection: true } },
  attributes: {
    include: { attributeValue: { include: { attribute: true } } },
  },
} as const;

const REVIEW_INCLUDE = {
  product: { select: { slug: true } },
  user: { select: { image: true } },
} as const;

const PAID_PAYMENT_STATUSES: PaymentStatus[] = [
  'SUCCEEDED',
  'CAPTURED',
  'PARTIALLY_REFUNDED',
  'REFUNDED',
];

/* ────────────────────────────── Mappers ───────────────────────────────── */

interface CouponLike {
  id: string;
  code: string;
  percentOff: number;
  minSubtotalCents: number;
  startsAt: Date | null;
  endsAt: Date | null;
  maxUses: number | null;
  perUserLimit: number | null;
  usedCount: number;
  active: boolean;
  createdAt: Date;
}

function toPromotionDto(coupon: CouponLike): PromotionDto {
  return {
    id: coupon.id,
    code: coupon.code,
    percentOff: coupon.percentOff,
    minSubtotalCents: coupon.minSubtotalCents,
    startsAt: coupon.startsAt ? coupon.startsAt.toISOString() : null,
    endsAt: coupon.endsAt ? coupon.endsAt.toISOString() : null,
    maxUses: coupon.maxUses,
    perUserLimit: coupon.perUserLimit,
    usedCount: coupon.usedCount,
    active: coupon.active,
    createdAt: coupon.createdAt.toISOString(),
  };
}

function promotionDate(
  value: string | null | undefined,
  field: string,
): Date | null {
  if (value == null) return null;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    throw new BadRequestException(`${field} is not a valid date.`);
  }
  return parsed;
}

export type AdminCustomerDto = CustomerDto & { orderCount: number };

interface UserLike {
  id: string;
  name: string;
  email: string;
  image: string | null;
  role: 'CUSTOMER' | 'ADMIN';
  phone: string | null;
  disabled?: boolean;
  createdAt: Date;
}

function toCustomerDto(
  user: UserLike,
  agg: { ordersCount: number; totalSpentCents: number; lastOrderAt?: Date },
): AdminCustomerDto {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    image: user.image ?? null,
    role: user.role,
    ...(user.phone ? { phone: user.phone } : {}),
    ordersCount: agg.ordersCount,
    orderCount: agg.ordersCount,
    totalSpentCents: agg.totalSpentCents,
    createdAt: user.createdAt.toISOString(),
    ...(agg.lastOrderAt
      ? { lastOrderAt: agg.lastOrderAt.toISOString() }
      : {}),
  };
}

/* ─────────────────────────────── Service ──────────────────────────────── */

export interface AdminStats extends DashboardStatsDto {
  ordersToday: number;
  ordersTotal: number;
  customersTotal: number;
  averageOrderValueCents: number;
  pendingReviewsCount: number;
}

@Injectable()
export class AdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
    @Optional() private readonly catalog?: CatalogService,
    @Optional() private readonly ordersService?: OrdersService,
    @Optional() private readonly reviewsService?: ReviewsService,
    @Optional() private readonly paymentsService?: PaymentsService,
    @Optional() private readonly settings?: SettingsService,
    @Optional() private readonly notifications?: NotificationsService,
  ) {}

  private async audit(
    actor: AdminActor,
    action: string,
    entity: string,
    entityId?: string,
    meta?: Record<string, unknown>,
  ): Promise<void> {
    await this.auditService.record({
      actorId: actor.id || undefined,
      actorEmail: actor.email,
      action,
      entity,
      entityId,
      meta,
      ip: actor.ip,
    });
  }

  /** Catalog cache invalidation is best-effort, like every other worker. */
  private async invalidate(): Promise<void> {
    try {
      await this.catalog?.invalidateCatalog();
    } catch {
      /* never fail a write because the cache is down */
    }
  }

  private async findProduct(idOrSlug: string) {
    const byId = await this.prisma.product.findUnique({
      where: { id: idOrSlug },
      include: ADMIN_PRODUCT_INCLUDE,
    });
    if (byId) return byId;
    const bySlug = await this.prisma.product.findUnique({
      where: { slug: idOrSlug },
      include: ADMIN_PRODUCT_INCLUDE,
    });
    if (!bySlug) throw new NotFoundException('Product not found.');
    return bySlug;
  }

  private async findOrderByNumber(orderNumber: string) {
    const order = await this.prisma.order.findUnique({
      where: { orderNumber },
    });
    if (!order) throw new NotFoundException('Order not found.');
    return order;
  }

  /* ── Products ───────────────────────────────────────────────────────── */

  async listProductsAdmin(query: Record<string, unknown>) {
    const { page, limit } = parsePagination(query);
    const search = strParam(query, 'q', 'search');
    // Soft-deleted (inactive) products are hidden by default so a delete
    // looks deleted; `status=inactive|all` surfaces them for restore.
    const status = strParam(query, 'status');
    const where: Prisma.ProductWhereInput = {
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: 'insensitive' } },
              { slug: { contains: search, mode: 'insensitive' } },
              { brandLine: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
      ...(status === 'inactive'
        ? { active: false }
        : status === 'all'
          ? {}
          : { active: true }),
    };
    const [rows, total] = await Promise.all([
      this.prisma.product.findMany({
        where,
        include: ADMIN_PRODUCT_INCLUDE,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.product.count({ where }),
    ]);
    return buildListResponse(
      rows.map((p) => ({
        ...mapProductListItem(p as unknown as ProductWithRelations),
        active: (p as unknown as { active: boolean }).active,
      })),
      total,
      page,
      limit,
    );
  }

  async getProductAdmin(idOrSlug: string) {
    const product = await this.findProduct(idOrSlug);
    return {
      ...mapProductDetail(product as unknown as ProductWithRelations),
      active: (product as unknown as { active: boolean }).active,
    };
  }

  async createProduct(actor: AdminActor, body: unknown) {
    const input = parseWith(CreateProductSchema, body);
    const category = await this.prisma.category.findUnique({
      where: { slug: input.categorySlug },
    });
    if (!category) {
      throw new BadRequestException(
        `Unknown category '${input.categorySlug}'.`,
      );
    }
    let collections: { id: string; slug: string }[] = [];
    if (input.collectionSlugs.length > 0) {
      collections = await this.prisma.collection.findMany({
        where: { slug: { in: input.collectionSlugs } },
        select: { id: true, slug: true },
      });
      if (collections.length !== input.collectionSlugs.length) {
        const found = new Set(collections.map((c) => c.slug));
        const missing = input.collectionSlugs.filter((s) => !found.has(s));
        throw new BadRequestException(
          `Unknown collection(s): ${missing.join(', ')}.`,
        );
      }
    }
    let brandId: string | undefined;
    if (input.brandSlug) {
      const brand = await this.prisma.brand.findUnique({
        where: { slug: input.brandSlug },
      });
      if (!brand) {
        throw new BadRequestException(`Unknown brand '${input.brandSlug}'.`);
      }
      brandId = brand.id;
    }
    // Slug / SKU uniqueness is enforced by the DB; P2002 → 409 via the
    // global exception filter.
    const created = await this.prisma.product.create({
      data: {
        slug: input.slug,
        name: input.name,
        brandLine: input.brandLine,
        description: input.description,
        details: input.details,
        fabric: input.fabric ?? null,
        categoryId: category.id,
        ...(brandId ? { brandId } : {}),
        priceCents: input.priceCents,
        compareAtPriceCents: input.compareAtPriceCents ?? null,
        badges: input.badges,
        isNew: input.isNew,
        active: input.active,
        images: {
          create: input.images.map((img, idx) => ({
            src: (img.src ?? img.url) as string,
            alt: img.alt ?? '',
            sortOrder: img.sortOrder ?? idx,
          })),
        },
        variants: {
          create: input.variants.map((v) => ({
            size: v.size,
            colorName: v.colorName,
            colorHex: v.colorHex,
            sku: v.sku,
            priceCents: v.priceCents ?? null,
            stock: v.stock,
          })),
        },
        collections: {
          create: collections.map((c) => ({ collectionId: c.id })),
        },
      },
      include: ADMIN_PRODUCT_INCLUDE,
    });
    await this.audit(actor, 'admin.product.create', 'Product', created.id, {
      slug: created.slug,
    });
    await this.invalidate();
    return mapProductDetail(created as unknown as ProductWithRelations);
  }

  async updateProduct(actor: AdminActor, idOrSlug: string, body: unknown) {
    const input = parseWith(UpdateProductSchema, body);
    const existing = await this.findProduct(idOrSlug);
    const data: Prisma.ProductUpdateInput = {};
    if (input.slug !== undefined) data.slug = input.slug;
    if (input.name !== undefined) data.name = input.name;
    if (input.brandLine !== undefined) data.brandLine = input.brandLine;
    if (input.description !== undefined) data.description = input.description;
    if (input.details !== undefined) data.details = input.details;
    if (input.fabric !== undefined) data.fabric = input.fabric;
    if (input.priceCents !== undefined) data.priceCents = input.priceCents;
    if (input.compareAtPriceCents !== undefined) {
      data.compareAtPriceCents = input.compareAtPriceCents;
    }
    if (input.badges !== undefined) data.badges = input.badges;
    if (input.isNew !== undefined) data.isNew = input.isNew;
    if (input.active !== undefined) data.active = input.active;
    if (input.categorySlug !== undefined) {
      const category = await this.prisma.category.findUnique({
        where: { slug: input.categorySlug },
      });
      if (!category) {
        throw new BadRequestException(
          `Unknown category '${input.categorySlug}'.`,
        );
      }
      data.category = { connect: { id: category.id } };
    }
    if (input.brandSlug !== undefined) {
      if (input.brandSlug === null) {
        data.brand = { disconnect: true };
      } else {
        const brand = await this.prisma.brand.findUnique({
          where: { slug: input.brandSlug },
        });
        if (!brand) {
          throw new BadRequestException(`Unknown brand '${input.brandSlug}'.`);
        }
        data.brand = { connect: { id: brand.id } };
      }
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const row = await tx.product.update({
        where: { id: existing.id },
        data,
        include: ADMIN_PRODUCT_INCLUDE,
      });
      if (input.collectionSlugs !== undefined) {
        const collections = await tx.collection.findMany({
          where: { slug: { in: input.collectionSlugs } },
          select: { id: true, slug: true },
        });
        if (collections.length !== input.collectionSlugs.length) {
          const found = new Set(collections.map((c) => c.slug));
          const missing = input.collectionSlugs.filter((s) => !found.has(s));
          throw new BadRequestException(
            `Unknown collection(s): ${missing.join(', ')}.`,
          );
        }
        await tx.productCollection.deleteMany({
          where: { productId: existing.id },
        });
        if (collections.length > 0) {
          await tx.productCollection.createMany({
            data: collections.map((c) => ({
              productId: existing.id,
              collectionId: c.id,
            })),
          });
        }
        return tx.product.findUnique({
          where: { id: existing.id },
          include: ADMIN_PRODUCT_INCLUDE,
        });
      }
      return row;
    });
    await this.audit(actor, 'admin.product.update', 'Product', existing.id, {
      slug: existing.slug,
    });
    await this.invalidate();
    return mapProductDetail(updated as unknown as ProductWithRelations);
  }

  /**
   * Delete a product. Default is a soft delete (active=false): the product
   * leaves the storefront and the default admin list, and can be restored.
   * With `permanent=true` the row is destroyed — allowed only once the
   * product is already inactive, so it is always a deliberate second step.
   * Order history is safe either way: OrderItem keeps its own snapshots and
   * its product/variant links are SetNull on delete.
   */
  async deleteProduct(
    actor: AdminActor,
    idOrSlug: string,
    permanent = false,
  ) {
    const existing = await this.findProduct(idOrSlug);
    if (permanent) {
      if (existing.active) {
        throw new BadRequestException(
          'Deactivate the product before permanently deleting it.',
        );
      }
      await this.prisma.product.delete({ where: { id: existing.id } });
      await this.audit(
        actor,
        'admin.product.delete.permanent',
        'Product',
        existing.id,
        { slug: existing.slug },
      );
      await this.invalidate();
      return { id: existing.id, slug: existing.slug, deleted: true };
    }
    const updated = await this.prisma.product.update({
      where: { id: existing.id },
      data: { active: false },
    });
    await this.audit(actor, 'admin.product.delete', 'Product', existing.id, {
      slug: existing.slug,
    });
    await this.invalidate();
    return { id: updated.id, slug: updated.slug, active: updated.active };
  }

  async addProductImage(actor: AdminActor, productId: string, body: unknown) {
    const input = parseWith(ProductImageInputSchema, body);
    const product = await this.findProduct(productId);
    const count = await this.prisma.productImage.count({
      where: { productId: product.id },
    });
    const image = await this.prisma.productImage.create({
      data: {
        productId: product.id,
        src: (input.src ?? input.url) as string,
        alt: input.alt ?? '',
        sortOrder: input.sortOrder ?? count,
      },
    });
    await this.audit(actor, 'admin.product.image.add', 'Product', product.id, {
      imageId: image.id,
    });
    await this.invalidate();
    return {
      id: image.id,
      productId: image.productId,
      src: image.src,
      url: image.src,
      alt: image.alt,
      sortOrder: image.sortOrder,
    };
  }

  async deleteProductImage(
    actor: AdminActor,
    productId: string,
    imageId: string,
  ) {
    const product = await this.findProduct(productId);
    const image = await this.prisma.productImage.findFirst({
      where: { id: imageId, productId: product.id },
    });
    if (!image) throw new NotFoundException('Product image not found.');
    await this.prisma.productImage.delete({ where: { id: image.id } });
    await this.audit(
      actor,
      'admin.product.image.delete',
      'Product',
      product.id,
      { imageId },
    );
    await this.invalidate();
    return { deleted: true as const, id: imageId };
  }

  async addVariant(actor: AdminActor, productId: string, body: unknown) {
    const input = parseWith(VariantInputSchema, body);
    const product = await this.findProduct(productId);
    const variant = await this.prisma.productVariant.create({
      data: {
        productId: product.id,
        size: input.size,
        colorName: input.colorName,
        colorHex: input.colorHex,
        sku: input.sku,
        priceCents: input.priceCents ?? null,
        stock: input.stock,
      },
    });
    await this.audit(actor, 'admin.product.variant.add', 'Product', product.id, {
      variantId: variant.id,
      sku: variant.sku,
    });
    await this.invalidate();
    return { ...variant, inStock: variant.stock > 0 };
  }

  async updateVariant(
    actor: AdminActor,
    productId: string,
    variantId: string,
    body: unknown,
  ) {
    const input = parseWith(VariantPatchSchema, body);
    const product = await this.findProduct(productId);
    const variant = await this.prisma.productVariant.findFirst({
      where: { id: variantId, productId: product.id },
    });
    if (!variant) throw new NotFoundException('Product variant not found.');
    const updated = await this.prisma.productVariant.update({
      where: { id: variant.id },
      data: {
        ...(input.size !== undefined ? { size: input.size } : {}),
        ...(input.colorName !== undefined
          ? { colorName: input.colorName }
          : {}),
        ...(input.colorHex !== undefined ? { colorHex: input.colorHex } : {}),
        ...(input.sku !== undefined ? { sku: input.sku } : {}),
        ...(input.priceCents !== undefined
          ? { priceCents: input.priceCents }
          : {}),
        ...(input.stock !== undefined ? { stock: input.stock } : {}),
      },
    });
    await this.audit(
      actor,
      'admin.product.variant.update',
      'Product',
      product.id,
      { variantId },
    );
    await this.invalidate();
    return { ...updated, inStock: updated.stock > 0 };
  }

  async deleteVariant(actor: AdminActor, productId: string, variantId: string) {
    const product = await this.findProduct(productId);
    const variant = await this.prisma.productVariant.findFirst({
      where: { id: variantId, productId: product.id },
    });
    if (!variant) throw new NotFoundException('Product variant not found.');
    await this.prisma.productVariant.delete({ where: { id: variant.id } });
    await this.audit(
      actor,
      'admin.product.variant.delete',
      'Product',
      product.id,
      { variantId, sku: variant.sku },
    );
    await this.invalidate();
    return { deleted: true as const, id: variantId };
  }

  /* ── Categories / collections / brands ──────────────────────────────── */

  async listCategoriesAdmin() {
    const rows = await this.prisma.category.findMany({
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    });
    const counts = await this.prisma.product.groupBy({
      by: ['categoryId'],
      _count: { _all: true },
    });
    const byId = new Map(counts.map((g) => [g.categoryId, g._count._all]));
    return rows.map((c) => ({ ...c, productCount: byId.get(c.id) ?? 0 }));
  }

  async createCategory(actor: AdminActor, body: unknown) {
    const input = parseWith(CategoryBodySchema, body);
    const created = await this.prisma.category.create({
      data: {
        slug: input.slug,
        name: input.name,
        tagline: input.tagline ?? '',
        description: input.description ?? '',
        editorial: input.editorial ?? '',
        image: input.image ?? '',
        sortOrder: input.sortOrder ?? 0,
      },
    });
    await this.audit(actor, 'admin.category.create', 'Category', created.id, {
      slug: created.slug,
    });
    await this.invalidate();
    return created;
  }

  async updateCategory(actor: AdminActor, idOrSlug: string, body: unknown) {
    const input = parseWith(CategoryPatchSchema, body);
    const existing = await this.findCategory(idOrSlug);
    const updated = await this.prisma.category.update({
      where: { id: existing.id },
      data: {
        ...(input.slug !== undefined ? { slug: input.slug } : {}),
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.tagline !== undefined ? { tagline: input.tagline } : {}),
        ...(input.description !== undefined
          ? { description: input.description }
          : {}),
        ...(input.editorial !== undefined
          ? { editorial: input.editorial }
          : {}),
        ...(input.image !== undefined ? { image: input.image } : {}),
        ...(input.sortOrder !== undefined
          ? { sortOrder: input.sortOrder }
          : {}),
      },
    });
    await this.audit(actor, 'admin.category.update', 'Category', existing.id);
    await this.invalidate();
    return updated;
  }

  async deleteCategory(actor: AdminActor, idOrSlug: string) {
    const existing = await this.findCategory(idOrSlug);
    const productCount = await this.prisma.product.count({
      where: { categoryId: existing.id },
    });
    if (productCount > 0) {
      throw new ConflictException(
        `Category '${existing.slug}' still has ${productCount} product(s) and cannot be deleted.`,
      );
    }
    await this.prisma.category.delete({ where: { id: existing.id } });
    await this.audit(actor, 'admin.category.delete', 'Category', existing.id, {
      slug: existing.slug,
    });
    await this.invalidate();
    return { deleted: true as const, id: existing.id };
  }

  private async findCategory(idOrSlug: string) {
    const byId = await this.prisma.category.findUnique({
      where: { id: idOrSlug },
    });
    if (byId) return byId;
    const bySlug = await this.prisma.category.findUnique({
      where: { slug: idOrSlug },
    });
    if (!bySlug) throw new NotFoundException('Category not found.');
    return bySlug;
  }

  async listCollectionsAdmin() {
    const rows = await this.prisma.collection.findMany({
      orderBy: { name: 'asc' },
    });
    const counts = await this.prisma.productCollection.groupBy({
      by: ['collectionId'],
      _count: { _all: true },
    });
    const byId = new Map(counts.map((g) => [g.collectionId, g._count._all]));
    return rows.map((c) => ({ ...c, productCount: byId.get(c.id) ?? 0 }));
  }

  async createCollection(actor: AdminActor, body: unknown) {
    const input = parseWith(CollectionBodySchema, body);
    const created = await this.prisma.collection.create({
      data: {
        slug: input.slug,
        name: input.name,
        tagline: input.tagline ?? '',
        description: input.description ?? '',
        season: input.season ?? '',
        image: input.image ?? '',
      },
    });
    await this.audit(
      actor,
      'admin.collection.create',
      'Collection',
      created.id,
      { slug: created.slug },
    );
    await this.invalidate();
    return created;
  }

  async updateCollection(actor: AdminActor, idOrSlug: string, body: unknown) {
    const input = parseWith(CollectionPatchSchema, body);
    const existing = await this.findCollection(idOrSlug);
    const updated = await this.prisma.collection.update({
      where: { id: existing.id },
      data: {
        ...(input.slug !== undefined ? { slug: input.slug } : {}),
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.tagline !== undefined ? { tagline: input.tagline } : {}),
        ...(input.description !== undefined
          ? { description: input.description }
          : {}),
        ...(input.season !== undefined ? { season: input.season } : {}),
        ...(input.image !== undefined ? { image: input.image } : {}),
      },
    });
    await this.audit(
      actor,
      'admin.collection.update',
      'Collection',
      existing.id,
    );
    await this.invalidate();
    return updated;
  }

  async deleteCollection(actor: AdminActor, idOrSlug: string) {
    const existing = await this.findCollection(idOrSlug);
    const productCount = await this.prisma.productCollection.count({
      where: { collectionId: existing.id },
    });
    if (productCount > 0) {
      throw new ConflictException(
        `Collection '${existing.slug}' still has ${productCount} product(s) and cannot be deleted.`,
      );
    }
    await this.prisma.collection.delete({ where: { id: existing.id } });
    await this.audit(
      actor,
      'admin.collection.delete',
      'Collection',
      existing.id,
      { slug: existing.slug },
    );
    await this.invalidate();
    return { deleted: true as const, id: existing.id };
  }

  private async findCollection(idOrSlug: string) {
    const byId = await this.prisma.collection.findUnique({
      where: { id: idOrSlug },
    });
    if (byId) return byId;
    const bySlug = await this.prisma.collection.findUnique({
      where: { slug: idOrSlug },
    });
    if (!bySlug) throw new NotFoundException('Collection not found.');
    return bySlug;
  }

  async listBrandsAdmin() {
    const rows = await this.prisma.brand.findMany({ orderBy: { name: 'asc' } });
    const counts = await this.prisma.product.groupBy({
      by: ['brandId'],
      _count: { _all: true },
    });
    const byId = new Map(
      counts
        .filter((g) => g.brandId !== null)
        .map((g) => [g.brandId as string, g._count._all]),
    );
    return rows.map((b) => ({ ...b, productCount: byId.get(b.id) ?? 0 }));
  }

  async createBrand(actor: AdminActor, body: unknown) {
    const input = parseWith(BrandBodySchema, body);
    const created = await this.prisma.brand.create({
      data: { slug: input.slug, name: input.name },
    });
    await this.audit(actor, 'admin.brand.create', 'Brand', created.id, {
      slug: created.slug,
    });
    await this.invalidate();
    return created;
  }

  async updateBrand(actor: AdminActor, idOrSlug: string, body: unknown) {
    const input = parseWith(BrandPatchSchema, body);
    const existing = await this.findBrand(idOrSlug);
    const updated = await this.prisma.brand.update({
      where: { id: existing.id },
      data: {
        ...(input.slug !== undefined ? { slug: input.slug } : {}),
        ...(input.name !== undefined ? { name: input.name } : {}),
      },
    });
    await this.audit(actor, 'admin.brand.update', 'Brand', existing.id);
    await this.invalidate();
    return updated;
  }

  async deleteBrand(actor: AdminActor, idOrSlug: string) {
    const existing = await this.findBrand(idOrSlug);
    const productCount = await this.prisma.product.count({
      where: { brandId: existing.id },
    });
    if (productCount > 0) {
      throw new ConflictException(
        `Brand '${existing.slug}' still has ${productCount} product(s) and cannot be deleted.`,
      );
    }
    await this.prisma.brand.delete({ where: { id: existing.id } });
    await this.audit(actor, 'admin.brand.delete', 'Brand', existing.id, {
      slug: existing.slug,
    });
    await this.invalidate();
    return { deleted: true as const, id: existing.id };
  }

  private async findBrand(idOrSlug: string) {
    const byId = await this.prisma.brand.findUnique({
      where: { id: idOrSlug },
    });
    if (byId) return byId;
    const bySlug = await this.prisma.brand.findUnique({
      where: { slug: idOrSlug },
    });
    if (!bySlug) throw new NotFoundException('Brand not found.');
    return bySlug;
  }

  /* ── Inventory ──────────────────────────────────────────────────────── */

  async adjustInventory(actor: AdminActor, body: unknown) {
    const input = parseWith(InventoryAdjustSchema, body);
    const result = await this.prisma.$transaction(async (tx) => {
      const variant = await tx.productVariant.findUnique({
        where: { id: input.variantId },
      });
      if (!variant) throw new NotFoundException('Product variant not found.');
      const nextStock = computeAdjustedStock(variant.stock, input.delta);
      const updated = await tx.productVariant.update({
        where: { id: variant.id },
        data: { stock: nextStock },
      });
      const movement = await tx.inventoryMovement.create({
        data: {
          variantId: variant.id,
          delta: input.delta,
          reason: input.reason,
          actorId: actor.id || null,
        },
      });
      return { variant: updated, previousStock: variant.stock, movement };
    });
    await this.audit(
      actor,
      'admin.inventory.adjust',
      'ProductVariant',
      input.variantId,
      {
        delta: input.delta,
        reason: input.reason,
        previousStock: result.previousStock,
        stock: result.variant.stock,
      },
    );
    await this.invalidate();
    return {
      variantId: result.variant.id,
      sku: result.variant.sku,
      productId: result.variant.productId,
      previousStock: result.previousStock,
      stock: result.variant.stock,
      delta: input.delta,
      reason: input.reason,
      movementId: result.movement.id,
    };
  }

  async listLowStock(query: Record<string, unknown>) {
    const rawThreshold = Number(query.threshold);
    const threshold =
      Number.isFinite(rawThreshold) && rawThreshold >= 0
        ? Math.trunc(rawThreshold)
        : 5;
    const rows = await this.prisma.productVariant.findMany({
      where: { stock: { lte: threshold } },
      include: {
        product: { select: { id: true, name: true, slug: true } },
      },
      orderBy: [{ stock: 'asc' }, { sku: 'asc' }],
    });
    return {
      threshold,
      items: rows.map((v) => ({
        variantId: v.id,
        productId: v.product.id,
        productName: v.product.name,
        productSlug: v.product.slug,
        size: v.size,
        colorName: v.colorName,
        sku: v.sku,
        stock: v.stock,
      })),
      total: rows.length,
    };
  }

  /* ── Orders ─────────────────────────────────────────────────────────── */

  async listOrdersAdmin(query: Record<string, unknown>) {
    const { page, limit } = parsePagination(query);
    const where: Prisma.OrderWhereInput = {};
    const statusRaw = strParam(query, 'status');
    if (statusRaw) {
      const parsed = OrderStatusSchema.safeParse(statusRaw);
      if (!parsed.success) {
        throw new BadRequestException(`Unknown order status '${statusRaw}'.`);
      }
      where.status = parsed.data;
    }
    const email = strParam(query, 'email');
    if (email) {
      where.email = { contains: email, mode: 'insensitive' };
    }
    const search = strParam(query, 'search', 'q');
    if (search && !email) {
      where.OR = [
        { email: { contains: search, mode: 'insensitive' } },
        { orderNumber: { contains: search, mode: 'insensitive' } },
      ];
    }
    const from = dateParam(
      strParam(query, 'from', 'startDate', 'dateFrom', 'createdAfter'),
    );
    const to = dateParam(
      strParam(query, 'to', 'endDate', 'dateTo', 'createdBefore'),
    );
    if (from || to) {
      where.createdAt = {
        ...(from ? { gte: from } : {}),
        ...(to ? { lte: to } : {}),
      };
    }
    const [rows, total] = await Promise.all([
      this.prisma.order.findMany({
        where,
        include: ORDER_INCLUDE,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.order.count({ where }),
    ]);
    return buildListResponse(
      rows.map((o) =>
        toOrderDto(
          o as unknown as Parameters<typeof toOrderDto>[0],
        ),
      ),
      total,
      page,
      limit,
    );
  }

  async getOrderAdmin(orderNumber: string) {
    const order = await this.prisma.order.findUnique({
      where: { orderNumber },
      include: ORDER_INCLUDE,
    });
    if (!order) throw new NotFoundException('Order not found.');
    return toOrderDto(order as unknown as Parameters<typeof toOrderDto>[0]);
  }

  async transitionOrder(actor: AdminActor, orderNumber: string, body: unknown) {
    if (!this.ordersService) {
      throw new BadRequestException('Orders service is unavailable.');
    }
    const raw = (body ?? {}) as Record<string, unknown>;
    // The task body uses `to`; the contracts AdminOrderStatusSchema uses
    // `status`. Both are accepted; the value must be a valid OrderStatus.
    const targetRaw = raw.to ?? raw.status;
    const target = OrderStatusSchema.safeParse(targetRaw);
    if (!target.success) {
      // Fall back to the contracts schema error shape for a clear 400.
      parseWith(AdminOrderStatusSchema, { status: targetRaw });
      throw new BadRequestException('A valid target status is required.');
    }
    const parsed = parseWith(AdminOrderStatusSchema, {
      status: target.data,
      carrier: raw.carrier,
      trackingNo: raw.trackingNo,
      note: raw.note,
    });
    const order = await this.findOrderByNumber(orderNumber);
    const dto = await this.ordersService.transition(
      order.id,
      parsed.status as OrderStatus,
      { id: actor.id, email: actor.email, role: 'ADMIN' },
      {
        carrier: parsed.carrier,
        trackingNo: parsed.trackingNo,
        note: parsed.note,
      },
    );
    await this.audit(actor, 'admin.order.transition', 'Order', order.id, {
      orderNumber,
      from: order.status,
      to: parsed.status,
    });
    return dto;
  }

  async completeReturn(actor: AdminActor, orderNumber: string) {
    if (!this.ordersService) {
      throw new BadRequestException('Orders service is unavailable.');
    }
    const order = await this.findOrderByNumber(orderNumber);
    const dto = await this.ordersService.completeReturn(order.id, {
      id: actor.id,
      email: actor.email,
      role: 'ADMIN',
    });
    await this.audit(actor, 'admin.order.complete_return', 'Order', order.id, {
      orderNumber,
    });
    return dto;
  }

  /**
   * Refund a RETURNED order through PaymentsService.initiateRefund — the
   * same idempotent refund pipeline webhooks use; its refunded event flips
   * the order RETURNED → REFUNDED. `amountCents` is accepted for API
   * compatibility and validated against the refundable balance, but the
   * provider path refunds the full remaining balance (no partial-refund
   * API exists on PaymentsService).
   */
  async refundOrder(actor: AdminActor, orderNumber: string, body: unknown) {
    if (!this.paymentsService) {
      throw new BadRequestException('Payments service is unavailable.');
    }
    const input = parseWith(RefundBodySchema, body ?? {});
    const order = await this.prisma.order.findUnique({
      where: { orderNumber },
      include: { payments: true },
    });
    if (!order) throw new NotFoundException('Order not found.');
    if (order.status !== 'RETURNED') {
      throw new BadRequestException(
        `Refunds can only be issued for returned orders (current status: ${order.status}). Complete the return first.`,
      );
    }
    const payment = order.payments.find(
      (p) =>
        p.status === 'SUCCEEDED' ||
        p.status === 'CAPTURED' ||
        p.status === 'PARTIALLY_REFUNDED',
    );
    if (!payment) {
      throw new BadRequestException(
        'This order has no successful payment to refund.',
      );
    }
    const refundable = payment.amountCents - payment.refundedCents;
    if (refundable <= 0) {
      throw new BadRequestException('This payment has already been refunded.');
    }
    if (input.amountCents !== undefined && input.amountCents > refundable) {
      throw new BadRequestException(
        `Refund amount exceeds the refundable balance of ${refundable} cents.`,
      );
    }
    await this.paymentsService.initiateRefund({ id: order.id });
    await this.audit(actor, 'admin.order.refund', 'Order', order.id, {
      orderNumber,
      amountCents: input.amountCents ?? refundable,
    });
    const fresh = await this.prisma.order.findUnique({
      where: { id: order.id },
      include: ORDER_INCLUDE,
    });
    return toOrderDto(fresh as unknown as Parameters<typeof toOrderDto>[0]);
  }

  /* ── Customers ──────────────────────────────────────────────────────── */

  private async customerAggregates(userIds: string[]) {
    const map = new Map<
      string,
      { ordersCount: number; totalSpentCents: number; lastOrderAt?: Date }
    >();
    if (userIds.length === 0) return map;
    const orders = await this.prisma.order.findMany({
      where: { userId: { in: userIds } },
      select: {
        userId: true,
        totalCents: true,
        paymentStatus: true,
        createdAt: true,
      },
    });
    for (const order of orders) {
      if (!order.userId) continue;
      const entry = map.get(order.userId) ?? {
        ordersCount: 0,
        totalSpentCents: 0,
      };
      entry.ordersCount += 1;
      if (
        order.paymentStatus === 'SUCCEEDED' ||
        order.paymentStatus === 'CAPTURED' ||
        order.paymentStatus === 'PARTIALLY_REFUNDED' ||
        order.paymentStatus === 'REFUNDED'
      ) {
        entry.totalSpentCents += order.totalCents;
      }
      if (!entry.lastOrderAt || order.createdAt > entry.lastOrderAt) {
        entry.lastOrderAt = order.createdAt;
      }
      map.set(order.userId, entry);
    }
    return map;
  }

  async listCustomers(query: Record<string, unknown>) {
    const { page, limit } = parsePagination(query);
    const search = strParam(query, 'search', 'q', 'email', 'name');
    const where: Prisma.UserWhereInput = search
      ? {
          OR: [
            { email: { contains: search, mode: 'insensitive' } },
            { name: { contains: search, mode: 'insensitive' } },
          ],
        }
      : {};
    const [rows, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.user.count({ where }),
    ]);
    const aggregates = await this.customerAggregates(rows.map((u) => u.id));
    return buildListResponse(
      rows.map((u) =>
        toCustomerDto(u as unknown as UserLike, aggregates.get(u.id) ?? {
          ordersCount: 0,
          totalSpentCents: 0,
        }),
      ),
      total,
      page,
      limit,
    );
  }

  async getCustomer(id: string) {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) throw new NotFoundException('Customer not found.');
    const aggregates = await this.customerAggregates([id]);
    return toCustomerDto(
      user as unknown as UserLike,
      aggregates.get(id) ?? { ordersCount: 0, totalSpentCents: 0 },
    );
  }

  async changeCustomerRole(actor: AdminActor, id: string, body: unknown) {
    const input = parseWith(RoleChangeSchema, body);
    assertCanChangeRole(actor.id, id);
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) throw new NotFoundException('Customer not found.');
    const updated = await this.prisma.user.update({
      where: { id },
      data: { role: input.role },
    });
    await this.audit(actor, 'admin.customer.role', 'User', id, {
      from: user.role,
      to: input.role,
    });
    const aggregates = await this.customerAggregates([id]);
    return toCustomerDto(
      updated as unknown as UserLike,
      aggregates.get(id) ?? { ordersCount: 0, totalSpentCents: 0 },
    );
  }

  async setCustomerDisabled(actor: AdminActor, id: string, body: unknown) {
    const input = parseWith(DisableSchema, body);
    assertCanSetDisabled(actor.id, id, input.disabled);
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) throw new NotFoundException('Customer not found.');
    // Disabling locks the account out immediately: flip the flag and
    // revoke every session in one transaction, so any live cookie the
    // customer holds dies with the flag. Re-enabling touches nothing —
    // the customer simply signs in again.
    const updated = await this.prisma.$transaction(async (tx) => {
      const row = await tx.user.update({
        where: { id },
        data: { disabled: input.disabled },
      });
      if (input.disabled) {
        await tx.session.deleteMany({ where: { userId: id } });
      }
      return row;
    });
    await this.audit(actor, 'admin.customer.disable', 'User', id, {
      disabled: input.disabled,
    });
    const aggregates = await this.customerAggregates([id]);
    return {
      ...toCustomerDto(
        updated as unknown as UserLike,
        aggregates.get(id) ?? { ordersCount: 0, totalSpentCents: 0 },
      ),
      disabled: updated.disabled,
    };
  }

  /* ── Promotions (Coupon model) ──────────────────────────────────────── */

  async listPromotions(query: Record<string, unknown>) {
    const { page, limit } = parsePagination(query);
    const [rows, total] = await Promise.all([
      this.prisma.coupon.findMany({
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.coupon.count(),
    ]);
    return buildListResponse(
      rows.map((c) => toPromotionDto(c as unknown as CouponLike)),
      total,
      page,
      limit,
    );
  }

  async getPromotion(id: string) {
    const coupon = await this.prisma.coupon.findUnique({ where: { id } });
    if (!coupon) throw new NotFoundException('Promotion not found.');
    return toPromotionDto(coupon as unknown as CouponLike);
  }

  async createPromotion(actor: AdminActor, body: unknown) {
    const input = parseWith(CreatePromotionBodySchema, body);
    // Codes are stored upper-cased: CouponsService normalises lookups to
    // upper-case, so a lower-case stored code would never validate.
    const created = await this.prisma.coupon.create({
      data: {
        code: input.code.trim().toUpperCase(),
        description:
          input.description ?? `${input.percentOff}% off at VELORA`,
        percentOff: input.percentOff,
        minSubtotalCents: input.minSubtotalCents,
        startsAt: promotionDate(input.startsAt, 'startsAt'),
        endsAt: promotionDate(input.endsAt, 'endsAt'),
        maxUses: input.maxUses ?? null,
        perUserLimit: input.perUserLimit ?? null,
        active: input.active,
      },
    });
    await this.audit(actor, 'admin.promotion.create', 'Coupon', created.id, {
      code: created.code,
    });
    return toPromotionDto(created as unknown as CouponLike);
  }

  async updatePromotion(actor: AdminActor, id: string, body: unknown) {
    const input = parseWith(UpdatePromotionSchema, body);
    const existing = await this.prisma.coupon.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Promotion not found.');
    const raw = (body ?? {}) as Record<string, unknown>;
    const description =
      typeof raw.description === 'string' && raw.description.trim()
        ? raw.description.trim()
        : undefined;
    const updated = await this.prisma.coupon.update({
      where: { id },
      data: {
        ...(input.code !== undefined
          ? { code: input.code.trim().toUpperCase() }
          : {}),
        ...(description !== undefined ? { description } : {}),
        ...(input.percentOff !== undefined
          ? { percentOff: input.percentOff }
          : {}),
        ...(input.minSubtotalCents !== undefined
          ? { minSubtotalCents: input.minSubtotalCents }
          : {}),
        ...('startsAt' in raw
          ? { startsAt: promotionDate(input.startsAt, 'startsAt') }
          : {}),
        ...('endsAt' in raw
          ? { endsAt: promotionDate(input.endsAt, 'endsAt') }
          : {}),
        ...(input.maxUses !== undefined ? { maxUses: input.maxUses } : {}),
        ...(input.perUserLimit !== undefined
          ? { perUserLimit: input.perUserLimit }
          : {}),
        ...(input.active !== undefined ? { active: input.active } : {}),
      },
    });
    await this.audit(actor, 'admin.promotion.update', 'Coupon', id, {
      code: updated.code,
    });
    return toPromotionDto(updated as unknown as CouponLike);
  }

  async deletePromotion(actor: AdminActor, id: string) {
    const existing = await this.prisma.coupon.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Promotion not found.');
    await this.prisma.coupon.delete({ where: { id } });
    await this.audit(actor, 'admin.promotion.delete', 'Coupon', id, {
      code: existing.code,
    });
    return { deleted: true as const, id };
  }

  async setPromotionActive(actor: AdminActor, id: string, body: unknown) {
    const input = parseWith(SetActiveSchema, body);
    const existing = await this.prisma.coupon.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Promotion not found.');
    const updated = await this.prisma.coupon.update({
      where: { id },
      data: { active: input.active },
    });
    await this.audit(actor, 'admin.promotion.active', 'Coupon', id, {
      code: updated.code,
      active: input.active,
    });
    return toPromotionDto(updated as unknown as CouponLike);
  }

  /* ── Reviews moderation ─────────────────────────────────────────────── */

  async listReviewsAdmin(query: Record<string, unknown>) {
    const { page, limit } = parsePagination(query);
    const statusRaw = strParam(query, 'status');
    let where: Prisma.ReviewWhereInput = {};
    if (statusRaw) {
      const upper = statusRaw.toUpperCase();
      if (
        upper !== 'PENDING' &&
        upper !== 'APPROVED' &&
        upper !== 'REJECTED'
      ) {
        throw new BadRequestException(`Unknown review status '${statusRaw}'.`);
      }
      where = { status: upper };
    }
    const [rows, total] = await Promise.all([
      this.prisma.review.findMany({
        where,
        include: REVIEW_INCLUDE,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.review.count({ where }),
    ]);
    return buildListResponse(
      rows.map((r) => mapReview(r as unknown as Parameters<typeof mapReview>[0])),
      total,
      page,
      limit,
    );
  }

  async approveReview(actor: AdminActor, id: string) {
    if (!this.reviewsService) {
      throw new BadRequestException('Reviews service is unavailable.');
    }
    // applyApproval folds the rating into the product aggregate and is
    // idempotent for already-APPROVED reviews.
    const dto = await this.reviewsService.applyApproval(id);
    await this.audit(actor, 'admin.review.approve', 'Review', id);
    return dto;
  }

  /**
   * Rejection is a plain status flip: ReviewsService exposes no reject
   * helper, and the product aggregate is deliberately left untouched.
   */
  async rejectReview(actor: AdminActor, id: string) {
    const review = await this.prisma.review.findUnique({
      where: { id },
      include: REVIEW_INCLUDE,
    });
    if (!review) throw new NotFoundException('Review not found.');
    const updated =
      review.status === 'REJECTED'
        ? review
        : await this.prisma.review.update({
            where: { id },
            data: { status: 'REJECTED' },
            include: REVIEW_INCLUDE,
          });
    await this.audit(actor, 'admin.review.reject', 'Review', id);
    return mapReview(updated as unknown as Parameters<typeof mapReview>[0]);
  }

  /* ── Dashboard & reports ────────────────────────────────────────────── */

  async getStats(): Promise<AdminStats> {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const [
      payments,
      ordersTotal,
      ordersToday,
      customersTotal,
      productsCount,
      paidOrders,
      grouped,
      lowStockCount,
      pendingReviewsCount,
    ] = await Promise.all([
      this.prisma.payment.findMany({
        where: { status: { in: PAID_PAYMENT_STATUSES } },
        select: { amountCents: true, refundedCents: true },
      }),
      this.prisma.order.count(),
      this.prisma.order.count({ where: { createdAt: { gte: startOfToday } } }),
      this.prisma.user.count(),
      this.prisma.product.count(),
      this.prisma.order.count({
        where: { paymentStatus: { in: ['SUCCEEDED', 'CAPTURED'] } },
      }),
      this.prisma.order.groupBy({
        by: ['status'],
        _count: { _all: true },
      }),
      this.prisma.productVariant.count({ where: { stock: { lte: 5 } } }),
      this.prisma.review.count({ where: { status: 'PENDING' } }),
    ]);
    const revenueCents = payments.reduce(
      (sum, p) => sum + (p.amountCents - p.refundedCents),
      0,
    );
    const ordersByStatus: Record<string, number> = {};
    for (const status of ORDER_STATUSES) ordersByStatus[status] = 0;
    for (const group of grouped) {
      ordersByStatus[group.status] = group._count._all;
    }
    const averageOrderValueCents =
      paidOrders > 0 ? Math.round(revenueCents / paidOrders) : 0;
    return {
      revenueCents,
      ordersCount: ordersTotal,
      customersCount: customersTotal,
      productsCount,
      ordersByStatus,
      lowStockCount,
      ordersToday,
      ordersTotal,
      customersTotal,
      averageOrderValueCents,
      pendingReviewsCount,
    };
  }

  async getRevenueReport(daysRaw: unknown): Promise<RevenueReportDto & { days: number }> {
    const daysNum = Number(daysRaw);
    const days =
      Number.isFinite(daysNum) && daysNum > 0
        ? Math.min(365, Math.trunc(daysNum))
        : 30;
    const start = new Date();
    start.setUTCHours(0, 0, 0, 0);
    start.setUTCDate(start.getUTCDate() - (days - 1));
    const orders = await this.prisma.order.findMany({
      where: {
        paymentStatus: { in: ['SUCCEEDED', 'CAPTURED'] },
        createdAt: { gte: start },
      },
      select: { createdAt: true, totalCents: true },
      orderBy: { createdAt: 'asc' },
    });
    const series = bucketRevenueByDay(orders, days);
    const totalRevenueCents = series.reduce((s, p) => s + p.revenueCents, 0);
    const ordersCount = series.reduce((s, p) => s + p.ordersCount, 0);
    return {
      days,
      totalRevenueCents,
      ordersCount,
      averageOrderValueCents:
        ordersCount > 0 ? Math.round(totalRevenueCents / ordersCount) : 0,
      series: series.map((p) => ({
        date: p.date,
        revenueCents: p.revenueCents,
        ordersCount: p.ordersCount,
      })),
    };
  }

  async getTopProducts(limitRaw: unknown): Promise<TopProductDto[]> {
    const limitNum = Number(limitRaw);
    const limit =
      Number.isFinite(limitNum) && limitNum > 0
        ? Math.min(50, Math.trunc(limitNum))
        : 10;
    const items = await this.prisma.orderItem.findMany({
      where: {
        order: { paymentStatus: { in: ['SUCCEEDED', 'CAPTURED'] } },
      },
      select: {
        slug: true,
        name: true,
        image: true,
        qty: true,
        priceCents: true,
        orderId: true,
      },
    });
    const bySlug = new Map<
      string,
      {
        productSlug: string;
        name: string;
        image?: string;
        revenueCents: number;
        unitsSold: number;
        orderIds: Set<string>;
      }
    >();
    for (const item of items) {
      const entry = bySlug.get(item.slug) ?? {
        productSlug: item.slug,
        name: item.name,
        image: item.image,
        revenueCents: 0,
        unitsSold: 0,
        orderIds: new Set<string>(),
      };
      entry.revenueCents += item.priceCents * item.qty;
      entry.unitsSold += item.qty;
      entry.orderIds.add(item.orderId);
      bySlug.set(item.slug, entry);
    }
    return [...bySlug.values()]
      .sort((a, b) => b.unitsSold - a.unitsSold || b.revenueCents - a.revenueCents)
      .slice(0, limit)
      .map((entry) => ({
        productSlug: entry.productSlug,
        name: entry.name,
        ...(entry.image ? { image: entry.image } : {}),
        revenueCents: entry.revenueCents,
        unitsSold: entry.unitsSold,
        ordersCount: entry.orderIds.size,
      }));
  }

  async listAuditLog(query: Record<string, unknown>) {
    const { page, limit } = parsePagination(query);
    const entity = strParam(query, 'entity');
    const entityId = strParam(query, 'entityId');
    const where: Prisma.AuditLogWhereInput = {
      ...(entity ? { entity } : {}),
      ...(entityId ? { entityId } : {}),
    };
    const [rows, total] = await Promise.all([
      this.prisma.auditLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.auditLog.count({ where }),
    ]);
    return buildListResponse(
      rows.map((row) => ({
        ...row,
        createdAt: row.createdAt.toISOString(),
      })),
      total,
      page,
      limit,
    );
  }

  /* ── Return requests queue ──────────────────────────────────────────── */

  async listReturns(query: Record<string, unknown>) {
    const { page, limit } = parsePagination(query);
    const statusRaw = strParam(query, 'status') ?? 'REQUESTED';
    const upper = statusRaw.toUpperCase();
    const valid = ['REQUESTED', 'APPROVED', 'REJECTED', 'RECEIVED', 'REFUNDED'];
    if (!valid.includes(upper)) {
      throw new BadRequestException(`Unknown return status '${statusRaw}'.`);
    }
    const where: Prisma.ReturnRequestWhereInput = {
      status: upper as Prisma.ReturnRequestWhereInput['status'],
    };
    const [rows, total] = await Promise.all([
      this.prisma.returnRequest.findMany({
        where,
        include: {
          order: {
            select: { orderNumber: true, email: true, status: true, totalCents: true },
          },
          user: { select: { id: true, name: true, email: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.returnRequest.count({ where }),
    ]);
    return buildListResponse(
      rows.map((row) => ({
        id: row.id,
        orderId: row.orderId,
        orderNumber: row.order.orderNumber,
        orderStatus: row.order.status,
        orderTotalCents: row.order.totalCents,
        userId: row.userId,
        customerName: row.user.name,
        customerEmail: row.user.email,
        reason: row.reason,
        status: row.status,
        items: row.items,
        refundCents: row.refundCents,
        createdAt: row.createdAt.toISOString(),
        updatedAt: row.updatedAt.toISOString(),
      })),
      total,
      page,
      limit,
    );
  }

  /* ── Shipping methods ─────────────────────────────────────────────── */

  async listShippingMethodsAdmin() {
    const rows = await this.prisma.shippingMethod.findMany({
      orderBy: { priceCents: 'asc' },
    });
    return rows.map((m) => ({
      id: m.id,
      code: m.code,
      name: m.name,
      priceCents: m.priceCents,
      etaText: m.etaText,
      zone: m.zone,
      active: m.active,
    }));
  }

  async createShippingMethod(actor: AdminActor, body: unknown) {
    const input = parseWith(UpsertShippingMethodSchema, body);
    const existing = await this.prisma.shippingMethod.findUnique({
      where: { code: input.code },
    });
    if (existing) {
      throw new ConflictException(
        `A shipping method with code '${input.code}' already exists.`,
      );
    }
    const row = await this.prisma.shippingMethod.create({ data: input });
    await this.audit(actor, 'admin.shipping.create', 'ShippingMethod', row.id, {
      code: row.code,
    });
    await this.invalidate();
    return row;
  }

  async updateShippingMethod(actor: AdminActor, id: string, body: unknown) {
    const input = parseWith(UpsertShippingMethodSchema, body);
    const existing = await this.prisma.shippingMethod.findUnique({
      where: { id },
    });
    if (!existing) throw new NotFoundException('Shipping method not found.');
    if (input.code !== existing.code) {
      const clash = await this.prisma.shippingMethod.findUnique({
        where: { code: input.code },
      });
      if (clash) {
        throw new ConflictException(
          `A shipping method with code '${input.code}' already exists.`,
        );
      }
    }
    const row = await this.prisma.shippingMethod.update({
      where: { id },
      data: input,
    });
    await this.audit(actor, 'admin.shipping.update', 'ShippingMethod', id, {
      code: row.code,
    });
    await this.invalidate();
    return row;
  }

  async deleteShippingMethod(actor: AdminActor, id: string) {
    const existing = await this.prisma.shippingMethod.findUnique({
      where: { id },
    });
    if (!existing) throw new NotFoundException('Shipping method not found.');
    await this.prisma.shippingMethod.delete({ where: { id } });
    await this.audit(actor, 'admin.shipping.delete', 'ShippingMethod', id, {
      code: existing.code,
    });
    await this.invalidate();
    return { id, deleted: true };
  }

  /* ── Bank-transfer payment review ─────────────────────────────────── */

  /**
   * Approve or reject a bank-transfer payment. Approval is the ONLY path
   * that settles a bank order: it marks the payment SUCCEEDED and moves
   * the order PENDING_PAYMENT → PAID through OrdersService. Uploading a
   * proof never pays an order by itself. Rejection keeps the order in
   * PENDING_PAYMENT so the customer can upload a corrected proof.
   */
  async reviewBankPayment(
    actor: AdminActor,
    orderNumber: string,
    approve: boolean,
    body: unknown,
  ) {
    if (!this.ordersService) {
      throw new BadRequestException('Orders service is unavailable.');
    }
    const { note } = parseWith(ReviewPaymentSchema, body ?? {});
    if (!approve && !note?.trim()) {
      throw new BadRequestException(
        'A note is required when rejecting a payment — the customer sees it.',
      );
    }
    const order = await this.prisma.order.findUnique({
      where: { orderNumber },
      include: { payments: true, paymentProof: true },
    });
    if (!order) throw new NotFoundException('Order not found.');
    const payment = order.payments.find((p) => p.provider === 'bank');
    if (!payment || order.paymentMethod !== 'bank') {
      throw new BadRequestException(
        'This order was not placed with Direct Bank Deposit.',
      );
    }
    if (payment.status !== 'AWAITING_VERIFICATION') {
      throw new BadRequestException(
        `Payment is ${payment.status.toLowerCase()} and cannot be reviewed.`,
      );
    }
    if (approve && this.settings) {
      const settings = await this.settings.getSettings();
      if (settings.payments.bank.requireProof && !order.paymentProof) {
        throw new BadRequestException(
          'This payment cannot be approved before the customer uploads a payment proof.',
        );
      }
    }

    const meta = {
      ...((payment.metadata ?? {}) as Record<string, unknown>),
      reviewNote: note?.trim() || null,
      reviewedBy: actor.email ?? actor.id,
      reviewedAt: new Date().toISOString(),
    };

    if (approve) {
      await this.prisma.$transaction(async (tx) => {
        await tx.payment.update({
          where: { id: payment.id },
          data: { status: 'SUCCEEDED', metadata: meta },
        });
        await tx.order.update({
          where: { id: order.id },
          data: { paymentStatus: 'SUCCEEDED' },
        });
      });
      await this.audit(actor, 'admin.payment.approve', 'Order', order.id, {
        orderNumber,
      });
      const updated = await this.ordersService.transition(
        order.id,
        'PAID',
        { id: actor.id, email: actor.email },
        { note: 'Bank transfer verified' },
      );
      void this.notifications
        ?.paymentReviewed(
          {
            orderNumber,
            email: order.email,
            totalCents: order.totalCents,
            paymentMethod: 'bank',
          },
          true,
          note,
        )
        .catch(() => undefined);
      return updated;
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.payment.update({
        where: { id: payment.id },
        data: { status: 'REJECTED', metadata: meta },
      });
      await tx.order.update({
        where: { id: order.id },
        data: { paymentStatus: 'REJECTED' },
      });
    });
    await this.audit(actor, 'admin.payment.reject', 'Order', order.id, {
      orderNumber,
      note: note?.trim(),
    });
    void this.notifications
      ?.paymentReviewed(
        {
          orderNumber,
          email: order.email,
          totalCents: order.totalCents,
          paymentMethod: 'bank',
        },
        false,
        note,
      )
      .catch(() => undefined);
    return this.getOrderAdmin(orderNumber);
  }

  /** Raw payment proof for the admin download endpoint (admins only —
   *  this service is only reachable through the ADMIN-guarded controller). */
  async getOrderProof(orderNumber: string) {
    const order = await this.prisma.order.findUnique({
      where: { orderNumber },
      select: { id: true },
    });
    if (!order) throw new NotFoundException('Order not found.');
    const proof = await this.prisma.paymentProof.findUnique({
      where: { orderId: order.id },
    });
    if (!proof) throw new NotFoundException('No payment proof uploaded.');
    return proof;
  }

}

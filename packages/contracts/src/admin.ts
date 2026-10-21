import { z } from "zod";

import { OrderStatusSchema, RoleSchema } from "./enums.js";

/* ------------------------------- Dashboard ------------------------------ */

export const DashboardStatsDtoSchema = z.object({
  revenueCents: z.number().int().nonnegative(),
  ordersCount: z.number().int().nonnegative(),
  customersCount: z.number().int().nonnegative(),
  productsCount: z.number().int().nonnegative(),
  ordersByStatus: z.record(z.string(), z.number().int().nonnegative()),
  lowStockCount: z.number().int().nonnegative(),
});
export type DashboardStatsDto = z.infer<typeof DashboardStatsDtoSchema>;

export const RevenuePointDtoSchema = z.object({
  /** ISO date (YYYY-MM-DD). */
  date: z.string(),
  revenueCents: z.number().int().nonnegative(),
  ordersCount: z.number().int().nonnegative(),
});
export type RevenuePointDto = z.infer<typeof RevenuePointDtoSchema>;

export const RevenueReportDtoSchema = z.object({
  totalRevenueCents: z.number().int().nonnegative(),
  ordersCount: z.number().int().nonnegative(),
  averageOrderValueCents: z.number().int().nonnegative(),
  series: z.array(RevenuePointDtoSchema),
});
export type RevenueReportDto = z.infer<typeof RevenueReportDtoSchema>;

export const TopProductDtoSchema = z.object({
  productSlug: z.string(),
  name: z.string(),
  image: z.string().optional(),
  revenueCents: z.number().int().nonnegative(),
  unitsSold: z.number().int().nonnegative(),
  ordersCount: z.number().int().nonnegative().optional(),
});
export type TopProductDto = z.infer<typeof TopProductDtoSchema>;

/* ------------------------------- Inventory ------------------------------ */

export const InventoryAdjustSchema = z.object({
  variantId: z.string().min(1),
  /** Signed stock change; positive = restock, negative = write-off. */
  delta: z
    .number()
    .int()
    .refine((n) => n !== 0, { message: "delta must not be 0" }),
  reason: z.string().trim().min(1),
});
export type InventoryAdjust = z.infer<typeof InventoryAdjustSchema>;

/* -------------------------------- Orders -------------------------------- */

export const AdminOrderStatusSchema = z.object({
  status: OrderStatusSchema,
  carrier: z.string().trim().min(1).optional(),
  trackingNo: z.string().trim().min(1).optional(),
  note: z.string().trim().min(1).optional(),
});
export type AdminOrderStatus = z.infer<typeof AdminOrderStatusSchema>;

/* ------------------------------ Promotions ------------------------------ */

export const PromotionDtoSchema = z.object({
  id: z.string(),
  code: z.string(),
  percentOff: z.number().int().min(1).max(90),
  minSubtotalCents: z.number().int().nonnegative(),
  startsAt: z.string().nullable().optional(),
  endsAt: z.string().nullable().optional(),
  maxUses: z.number().int().positive().nullable().optional(),
  perUserLimit: z.number().int().positive().nullable().optional(),
  usedCount: z.number().int().nonnegative().optional(),
  active: z.boolean(),
  /** ISO 8601 timestamp. */
  createdAt: z.string().optional(),
});
export type PromotionDto = z.infer<typeof PromotionDtoSchema>;

export const CreatePromotionSchema = z.object({
  code: z.string().trim().min(3).max(32),
  percentOff: z.number().int().min(1).max(90),
  minSubtotalCents: z.number().int().nonnegative().default(0),
  startsAt: z.string().optional(),
  endsAt: z.string().optional(),
  maxUses: z.number().int().positive().optional(),
  perUserLimit: z.number().int().positive().optional(),
  active: z.boolean().default(true),
});
export type CreatePromotion = z.infer<typeof CreatePromotionSchema>;

export const UpdatePromotionSchema = CreatePromotionSchema.partial();
export type UpdatePromotion = z.infer<typeof UpdatePromotionSchema>;

/* ------------------------------- Customers ------------------------------ */

export const CustomerDtoSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string(),
  image: z.string().nullable().optional(),
  role: RoleSchema,
  phone: z.string().optional(),
  ordersCount: z.number().int().nonnegative(),
  totalSpentCents: z.number().int().nonnegative(),
  /** ISO 8601 timestamp. */
  createdAt: z.string(),
  /** ISO 8601 timestamp. */
  lastOrderAt: z.string().optional(),
});
export type CustomerDto = z.infer<typeof CustomerDtoSchema>;

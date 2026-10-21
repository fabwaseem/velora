import { z } from "zod";

/** Lifecycle of an order, from checkout to delivery / return / refund. */
export const OrderStatusSchema = z.enum([
  "PENDING_PAYMENT",
  "PAID",
  "PROCESSING",
  "SHIPPED",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
  "CANCELLED",
  "RETURN_REQUESTED",
  "RETURNED",
  "REFUNDED",
]);
export type OrderStatus = z.infer<typeof OrderStatusSchema>;
export const ORDER_STATUSES = OrderStatusSchema.options;

/** Lifecycle of a payment intent / charge. */
export const PaymentStatusSchema = z.enum([
  "PENDING",
  "AWAITING_VERIFICATION",
  "AUTHORIZED",
  "CAPTURED",
  "SUCCEEDED",
  "FAILED",
  "REJECTED",
  "REFUNDED",
  "PARTIALLY_REFUNDED",
]);
export type PaymentStatus = z.infer<typeof PaymentStatusSchema>;
export const PAYMENT_STATUSES = PaymentStatusSchema.options;

/** Application roles. */
export const RoleSchema = z.enum(["CUSTOMER", "ADMIN"]);
export type Role = z.infer<typeof RoleSchema>;
export const ROLES = RoleSchema.options;

/** Moderation state of a product review. */
export const ReviewStatusSchema = z.enum(["PENDING", "APPROVED", "REJECTED"]);
export type ReviewStatus = z.infer<typeof ReviewStatusSchema>;
export const REVIEW_STATUSES = ReviewStatusSchema.options;

/** Product list sort keys (URL-facing, kebab-case). */
export const SortKeySchema = z.enum([
  "featured",
  "price-asc",
  "price-desc",
  "rating",
  "newest",
]);
export type SortKey = z.infer<typeof SortKeySchema>;
export const SORT_KEYS = SortKeySchema.options;

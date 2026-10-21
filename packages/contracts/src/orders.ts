import { PaymentMethodKindSchema } from "./storefront.js";
import { z } from "zod";

import { CartTotalsDtoSchema } from "./cart.js";
import { OrderStatusSchema, PaymentStatusSchema } from "./enums.js";

/* ------------------------------- Addresses ------------------------------ */

export const AddressDtoSchema = z.object({
  id: z.string(),
  label: z.string(),
  fullName: z.string(),
  line1: z.string(),
  line2: z.string().optional(),
  city: z.string(),
  state: z.string(),
  zip: z.string(),
  country: z.string(),
  phone: z.string(),
  isDefault: z.boolean(),
});
export type AddressDto = z.infer<typeof AddressDtoSchema>;

export const CreateAddressSchema = z.object({
  label: z.string().trim().min(1),
  fullName: z.string().trim().min(1),
  line1: z.string().trim().min(1),
  line2: z.string().trim().optional(),
  city: z.string().trim().min(1),
  state: z.string().trim().min(1),
  zip: z.string().trim().min(1),
  country: z.string().trim().min(1),
  phone: z.string().trim().min(1),
  isDefault: z.boolean().optional(),
});
export type CreateAddress = z.infer<typeof CreateAddressSchema>;

export const UpdateAddressSchema = CreateAddressSchema.partial();
export type UpdateAddress = z.infer<typeof UpdateAddressSchema>;

/** Address as frozen onto an order at checkout (no bookkeeping fields). */
export const AddressSnapshotSchema = z.object({
  fullName: z.string(),
  line1: z.string(),
  line2: z.string().optional(),
  city: z.string(),
  state: z.string(),
  zip: z.string(),
  country: z.string(),
  phone: z.string(),
});
export type AddressSnapshot = z.infer<typeof AddressSnapshotSchema>;

/* -------------------------------- Orders -------------------------------- */

export const OrderItemDtoSchema = z.object({
  productSlug: z.string(),
  variantId: z.string(),
  name: z.string(),
  image: z.string(),
  size: z.string(),
  colorName: z.string(),
  qty: z.number().int().min(1),
  priceCents: z.number().int().nonnegative(),
  lineTotalCents: z.number().int().nonnegative().optional(),
});
export type OrderItemDto = z.infer<typeof OrderItemDtoSchema>;

export const OrderStatusHistoryEntrySchema = z.object({
  status: OrderStatusSchema,
  /** ISO 8601 timestamp. */
  at: z.string(),
  note: z.string().optional(),
});
export type OrderStatusHistoryEntry = z.infer<
  typeof OrderStatusHistoryEntrySchema
>;

export const OrderDtoSchema = z.object({
  id: z.string(),
  orderNumber: z.string(),
  email: z.string(),
  status: OrderStatusSchema,
  paymentStatus: PaymentStatusSchema.optional(),
  items: z.array(OrderItemDtoSchema),
  totals: CartTotalsDtoSchema,
  /** Frozen copy of the delivery address at checkout time. */
  address: AddressSnapshotSchema,
  paymentMethod: z.string().optional(),
  codFeeCents: z.number().int().optional(),
  /** Summary of the primary payment (method, status, review state). */
  paymentSummary: z
    .object({
      provider: z.string(),
      status: z.string(),
      reference: z.string().optional(),
      reviewNote: z.string().optional(),
      proofUploaded: z.boolean().optional(),
    })
    .optional(),
  promoCode: z.string().optional(),
  carrier: z.string().optional(),
  trackingNo: z.string().optional(),
  /** ISO 8601 timestamp. */
  createdAt: z.string(),
  statusHistory: z.array(OrderStatusHistoryEntrySchema),
});
export type OrderDto = z.infer<typeof OrderDtoSchema>;

/* ------------------------------- Checkout ------------------------------- */

/** Shipping method codes are data (admin-managed), not a fixed enum. */
export const ShippingMethodCodeSchema = z.string().trim().min(1);
export type ShippingMethodCode = z.infer<typeof ShippingMethodCodeSchema>;

/**
 * Place an order from the current cart. Delivery address is either a saved
 * address (`addressId`) or an inline new address (`address`).
 */
export const CheckoutRequestSchema = z
  .object({
    addressId: z.string().min(1).optional(),
    address: CreateAddressSchema.optional(),
    shippingMethodCode: ShippingMethodCodeSchema,
    couponCode: z.string().trim().min(1).optional(),
    paymentMethod: PaymentMethodKindSchema.optional(),
    /** Bank transfer reference supplied by the customer, when known. */
    paymentReference: z.string().trim().max(120).optional(),
  })
  .refine((v) => v.addressId !== undefined || v.address !== undefined, {
    message: "Provide either addressId or an inline address.",
  });
export type CheckoutRequest = z.infer<typeof CheckoutRequestSchema>;

export const PaymentIntentDtoSchema = z.object({
  provider: z.string(),
  intentId: z.string(),
  status: PaymentStatusSchema,
  clientSecret: z.string().optional(),
});
export type PaymentIntentDto = z.infer<typeof PaymentIntentDtoSchema>;

export const CheckoutResponseDtoSchema = z.object({
  order: OrderDtoSchema,
  payment: PaymentIntentDtoSchema,
});
export type CheckoutResponseDto = z.infer<typeof CheckoutResponseDtoSchema>;

export const ConfirmPaymentSchema = z.object({
  paymentMethodToken: z.string().min(1),
});
export type ConfirmPayment = z.infer<typeof ConfirmPaymentSchema>;

/** Guest order tracking lookup. */
export const TrackOrderQuerySchema = z.object({
  email: z.email(),
  orderNumber: z.string().trim().min(1).optional(),
});
export type TrackOrderQuery = z.infer<typeof TrackOrderQuerySchema>;

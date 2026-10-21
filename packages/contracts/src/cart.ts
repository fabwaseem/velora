import { z } from "zod";

const cents = z.number().int();

export const CartTotalsDtoSchema = z.object({
  subtotalCents: cents,
  discountCents: cents,
  shippingCents: cents,
  taxCents: cents,
  totalCents: cents,
  couponCode: z.string().optional(),
});
export type CartTotalsDto = z.infer<typeof CartTotalsDtoSchema>;

export const CartItemDtoSchema = z.object({
  id: z.string(),
  variantId: z.string(),
  productSlug: z.string(),
  name: z.string(),
  brandLine: z.string(),
  image: z.string(),
  size: z.string(),
  colorName: z.string(),
  priceCents: cents,
  compareAtPriceCents: cents.optional(),
  qty: z.number().int().min(1),
  lineTotalCents: cents,
});
export type CartItemDto = z.infer<typeof CartItemDtoSchema>;

export const CartDtoSchema = z.object({
  id: z.string(),
  items: z.array(CartItemDtoSchema),
  totals: CartTotalsDtoSchema,
});
export type CartDto = z.infer<typeof CartDtoSchema>;

/**
 * Add a line to the cart. Variant resolution: either `variantId` directly,
 * or `productSlug` + `size` + `colorName`.
 */
export const AddCartItemSchema = z
  .object({
    variantId: z.string().min(1).optional(),
    productSlug: z.string().min(1).optional(),
    size: z.string().min(1).optional(),
    colorName: z.string().min(1).optional(),
    qty: z.number().int().min(1).max(99).default(1),
  })
  .refine(
    (v) =>
      v.variantId !== undefined ||
      (v.productSlug !== undefined &&
        v.size !== undefined &&
        v.colorName !== undefined),
    {
      message:
        "Provide either variantId, or productSlug + size + colorName to identify the variant.",
    },
  );
export type AddCartItem = z.infer<typeof AddCartItemSchema>;

/** qty 0 removes the line. */
export const UpdateCartItemSchema = z.object({
  qty: z.number().int().min(0).max(99),
});
export type UpdateCartItem = z.infer<typeof UpdateCartItemSchema>;

export const MergeCartLineSchema = z.object({
  productSlug: z.string().min(1),
  size: z.string().min(1),
  colorName: z.string().min(1),
  qty: z.number().int().min(1).max(99),
});
export type MergeCartLine = z.infer<typeof MergeCartLineSchema>;

/** Merge a guest (local) cart into the authenticated user's cart at login. */
export const MergeCartSchema = z.object({
  lines: z.array(MergeCartLineSchema),
});
export type MergeCart = z.infer<typeof MergeCartSchema>;

export const ApplyCouponSchema = z.object({
  code: z.string().trim().min(1),
});
export type ApplyCoupon = z.infer<typeof ApplyCouponSchema>;

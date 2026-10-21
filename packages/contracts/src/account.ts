import { z } from "zod";

import { RoleSchema } from "./enums.js";

/* -------------------------------- Profile ------------------------------- */

export const UserProfileDtoSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string(),
  image: z.string().nullable().optional(),
  role: RoleSchema,
  phone: z.string().optional(),
  tier: z.string().optional(),
  /** ISO 8601 timestamp. */
  memberSince: z.string(),
  /** ISO 8601 timestamp. */
  createdAt: z.string(),
});
export type UserProfileDto = z.infer<typeof UserProfileDtoSchema>;

export const UpdateProfileSchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  phone: z.string().trim().min(1).max(32).optional(),
  image: z.string().trim().min(1).optional(),
});
export type UpdateProfile = z.infer<typeof UpdateProfileSchema>;

/* ------------------------------- Wishlist ------------------------------- */

export const WishlistDtoSchema = z.object({
  productSlugs: z.array(z.string()),
});
export type WishlistDto = z.infer<typeof WishlistDtoSchema>;

export const ToggleWishlistSchema = z.object({
  productSlug: z.string().min(1),
});
export type ToggleWishlist = z.infer<typeof ToggleWishlistSchema>;

export const WishlistToggleResponseDtoSchema = WishlistDtoSchema.extend({
  /** True when the toggle added the product, false when it removed it. */
  added: z.boolean(),
});
export type WishlistToggleResponseDto = z.infer<
  typeof WishlistToggleResponseDtoSchema
>;

/* ----------------------------- Notifications ---------------------------- */

export const NotificationDtoSchema = z.object({
  id: z.string(),
  type: z.string(),
  title: z.string(),
  body: z.string(),
  read: z.boolean(),
  /** ISO 8601 timestamp. */
  createdAt: z.string(),
  data: z.record(z.string(), z.unknown()).optional(),
});
export type NotificationDto = z.infer<typeof NotificationDtoSchema>;

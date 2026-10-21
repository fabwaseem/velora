import { z } from "zod";

import { ReviewStatusSchema } from "./enums.js";

export const ReviewDtoSchema = z.object({
  id: z.string(),
  productSlug: z.string(),
  authorName: z.string(),
  authorImage: z.string().optional(),
  rating: z.number().int().min(1).max(5),
  title: z.string(),
  body: z.string(),
  verified: z.boolean().optional(),
  status: ReviewStatusSchema.optional(),
  helpfulCount: z.number().int().nonnegative().optional(),
  /** ISO 8601 timestamp. */
  createdAt: z.string(),
});
export type ReviewDto = z.infer<typeof ReviewDtoSchema>;

export const CreateReviewSchema = z.object({
  rating: z.number().int().min(1).max(5),
  title: z.string().trim().min(1).max(120),
  body: z.string().trim().min(1).max(2000),
});
export type CreateReview = z.infer<typeof CreateReviewSchema>;

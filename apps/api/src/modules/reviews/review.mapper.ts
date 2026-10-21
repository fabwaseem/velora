import type { ReviewDto } from '@repo/contracts';

export interface ReviewLike {
  id: string;
  rating: number;
  title: string;
  body: string;
  authorName: string;
  verified?: boolean;
  status?: string;
  helpfulCount?: number;
  createdAt: Date | string;
  product?: { slug: string } | null;
  productSlug?: string;
  user?: { image?: string | null } | null;
}

export function mapReview(r: ReviewLike): ReviewDto {
  return {
    id: r.id,
    productSlug: r.product?.slug ?? r.productSlug ?? '',
    authorName: r.authorName,
    ...(r.user?.image != null ? { authorImage: r.user.image } : {}),
    rating: r.rating,
    title: r.title,
    body: r.body,
    ...(r.verified != null ? { verified: r.verified } : {}),
    ...(r.status != null
      ? { status: r.status as ReviewDto['status'] }
      : {}),
    ...(r.helpfulCount != null ? { helpfulCount: r.helpfulCount } : {}),
    createdAt:
      r.createdAt instanceof Date
        ? r.createdAt.toISOString()
        : new Date(r.createdAt).toISOString(),
  };
}

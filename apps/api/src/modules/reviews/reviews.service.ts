import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { CreateReviewSchema, type ReviewDto } from '@repo/contracts';
import { z } from 'zod';
import { PrismaService } from '../../infra/prisma/prisma.service.js';
import { CacheService } from '../../infra/redis/cache.service.js';
import {
  buildListResponse,
  type ListResponse,
} from '../catalog/catalog-query.js';
import { buildDistribution, nextAggregate } from './review-aggregate.js';
import { mapReview, type ReviewLike } from './review.mapper.js';

const CreateReviewBodySchema = CreateReviewSchema.extend({
  productSlug: z.string().trim().min(1),
});

const ReviewListQuerySchema = z.object({
  sort: z.enum(['newest', 'helpful']).default('newest'),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(60).default(24),
});

const REVIEW_INCLUDE = {
  product: { select: { slug: true } },
  user: { select: { image: true } },
} as const;

export interface ProductReviewsResponse extends ListResponse<ReviewDto> {
  summary: {
    average: number;
    count: number;
    distribution: Record<1 | 2 | 3 | 4 | 5, number>;
  };
}

function parseReviewListQuery(raw: unknown) {
  const input: Record<string, unknown> = {
    ...((raw ?? {}) as Record<string, unknown>),
  };
  if (input.pageSize == null && input.limit != null) {
    input.pageSize = input.limit;
  }
  delete input.limit;
  const result = ReviewListQuerySchema.safeParse(input);
  if (!result.success) {
    throw new BadRequestException(
      result.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`),
    );
  }
  return { ...result.data, limit: result.data.pageSize };
}

function isUniqueViolation(err: unknown): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    (err as { code?: string }).code === 'P2002'
  );
}

@Injectable()
export class ReviewsService {
  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly cache?: CacheService,
  ) {}

  /** APPROVED reviews for a product, plus aggregate summary + distribution. */
  async listForProduct(
    slug: string,
    rawQuery: unknown,
  ): Promise<ProductReviewsResponse> {
    const product = await this.prisma.product.findUnique({
      where: { slug },
      select: { id: true, ratingAvg: true, ratingCount: true },
    });
    if (!product) {
      throw new NotFoundException(`Product '${slug}' not found`);
    }
    const query = parseReviewListQuery(rawQuery);
    const where = { productId: product.id, status: 'APPROVED' as const };
    const orderBy =
      query.sort === 'helpful'
        ? [{ helpfulCount: 'desc' as const }, { createdAt: 'desc' as const }]
        : [{ createdAt: 'desc' as const }];
    const [total, items, grouped] = await Promise.all([
      this.prisma.review.count({ where }),
      this.prisma.review.findMany({
        where,
        orderBy,
        skip: (query.page - 1) * query.limit,
        take: query.limit,
        include: REVIEW_INCLUDE,
      }),
      this.prisma.review.groupBy({
        by: ['rating'],
        where,
        _count: { _all: true },
      }),
    ]);
    const list = buildListResponse(
      items.map((r) => mapReview(r as unknown as ReviewLike)),
      total,
      query.page,
      query.limit,
    );
    return {
      ...list,
      summary: {
        average: product.ratingAvg,
        count: product.ratingCount,
        distribution: buildDistribution(
          grouped.map((g) => ({ rating: g.rating, count: g._count._all })),
        ),
      },
    };
  }

  /**
   * Creates a review. Verified (DELIVERED order containing the product)
   * reviews are APPROVED immediately and folded into the product aggregate
   * in the same transaction; others stay PENDING until moderation.
   */
  async createReview(userId: string, body: unknown): Promise<ReviewDto> {
    const parsed = CreateReviewBodySchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException(
        parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`),
      );
    }
    const { productSlug, rating, title, body: text } = parsed.data;
    const product = await this.prisma.product.findUnique({
      where: { slug: productSlug },
    });
    if (!product) {
      throw new NotFoundException(`Product '${productSlug}' not found`);
    }
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    const authorName = user?.name ?? 'Anonymous';
    const delivered = await this.prisma.order.findFirst({
      where: {
        userId,
        status: 'DELIVERED',
        items: { some: { productId: product.id } },
      },
      select: { id: true },
    });
    const verified = delivered != null;
    const status = verified ? ('APPROVED' as const) : ('PENDING' as const);

    const created = await this.prisma.$transaction(async (tx) => {
      const review = await tx.review.create({
        data: {
          productId: product.id,
          userId,
          authorName,
          rating,
          title,
          body: text,
          verified,
          status,
        },
        include: REVIEW_INCLUDE,
      });
      if (status === 'APPROVED') {
        const agg = nextAggregate(product.ratingAvg, product.ratingCount, rating);
        await tx.product.update({ where: { id: product.id }, data: agg });
      }
      return review;
    });
    if (status === 'APPROVED') {
      await this.invalidateProduct(productSlug);
    }
    return mapReview(created as unknown as ReviewLike);
  }

  /**
   * Moderation hook for the admin worker: marks a PENDING review APPROVED
   * and folds its rating into the product aggregate. Idempotent — calling
   * it on an already-APPROVED review changes nothing.
   */
  async applyApproval(reviewId: string): Promise<ReviewDto> {
    const updated = await this.prisma.$transaction(async (tx) => {
      const review = await tx.review.findUnique({
        where: { id: reviewId },
        include: REVIEW_INCLUDE,
      });
      if (!review) {
        throw new NotFoundException(`Review '${reviewId}' not found`);
      }
      if (review.status === 'APPROVED') return review;
      const product = await tx.product.findUnique({
        where: { id: review.productId },
        select: { id: true, ratingAvg: true, ratingCount: true },
      });
      if (!product) {
        throw new NotFoundException(`Review '${reviewId}' not found`);
      }
      const agg = nextAggregate(
        product.ratingAvg,
        product.ratingCount,
        review.rating,
      );
      await tx.product.update({ where: { id: product.id }, data: agg });
      return tx.review.update({
        where: { id: reviewId },
        data: { status: 'APPROVED' },
        include: REVIEW_INCLUDE,
      });
    });
    await this.invalidateProduct(updated.product?.slug);
    return mapReview(updated as unknown as ReviewLike);
  }

  /** One helpful vote per user; a second vote is a 409. */
  async markHelpful(userId: string, reviewId: string): Promise<ReviewDto> {
    const review = await this.prisma.review.findUnique({
      where: { id: reviewId },
      select: { id: true },
    });
    if (!review) {
      throw new NotFoundException(`Review '${reviewId}' not found`);
    }
    try {
      const updated = await this.prisma.$transaction(async (tx) => {
        await tx.reviewVote.create({ data: { reviewId, userId } });
        return tx.review.update({
          where: { id: reviewId },
          data: { helpfulCount: { increment: 1 } },
          include: REVIEW_INCLUDE,
        });
      });
      return mapReview(updated as unknown as ReviewLike);
    } catch (err) {
      if (isUniqueViolation(err)) {
        throw new ConflictException(
          'You have already marked this review as helpful',
        );
      }
      throw err;
    }
  }

  /** The caller's own reviews, including PENDING ones. */
  async listMine(
    userId: string,
    rawQuery: unknown,
  ): Promise<ListResponse<ReviewDto>> {
    const query = parseReviewListQuery(rawQuery);
    const where = { userId };
    const [total, items] = await Promise.all([
      this.prisma.review.count({ where }),
      this.prisma.review.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.limit,
        take: query.limit,
        include: REVIEW_INCLUDE,
      }),
    ]);
    return buildListResponse(
      items.map((r) => mapReview(r as unknown as ReviewLike)),
      total,
      query.page,
      query.limit,
    );
  }

  private async invalidateProduct(slug?: string): Promise<void> {
    if (!slug || !this.cache) return;
    try {
      await this.cache.del(`catalog:product:${slug}`);
    } catch {
      // Cache invalidation is best-effort; never fail the write for it.
    }
  }
}

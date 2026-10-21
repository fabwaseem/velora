import { ConflictException } from '@nestjs/common';
import type { PrismaService } from '../../infra/prisma/prisma.service.js';
import type { CacheService } from '../../infra/redis/cache.service.js';
import { ReviewsService } from './reviews.service.js';

interface FakeReview {
  id: string;
  productId: string;
  userId: string | null;
  authorName: string;
  rating: number;
  title: string;
  body: string;
  verified: boolean;
  status: string;
  helpfulCount: number;
  createdAt: Date;
  product: { slug: string };
  user: { image: string | null } | null;
}

function makeFakePrisma(opts: { delivered?: boolean } = {}) {
  const product = {
    id: 'prod1',
    slug: 'sculpted-wool-coat',
    ratingAvg: 4,
    ratingCount: 1,
  };
  const reviews: FakeReview[] = [];
  const votes: { reviewId: string; userId: string }[] = [];
  let seq = 0;

  const withIncludes = (r: FakeReview) => r;

  const fake = {
    product: {
      findUnique: vi.fn(async ({ where }: { where: { slug?: string; id?: string } }) => {
        if (where.slug === product.slug || where.id === product.id) return product;
        return null;
      }),
      update: vi.fn(
        async ({ data }: { data: { ratingAvg: number; ratingCount: number } }) => {
          product.ratingAvg = data.ratingAvg;
          product.ratingCount = data.ratingCount;
          return product;
        },
      ),
    },
    user: {
      findUnique: vi.fn(async () => ({ id: 'user1', name: 'Test User', image: null })),
    },
    order: {
      findFirst: vi.fn(async () =>
        opts.delivered ? { id: 'order1' } : null,
      ),
    },
    review: {
      findUnique: vi.fn(async ({ where }: { where: { id: string } }) =>
        reviews.find((r) => r.id === where.id) ?? null,
      ),
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const review: FakeReview = {
          id: `rev${++seq}`,
          productId: data.productId as string,
          userId: data.userId as string,
          authorName: data.authorName as string,
          rating: data.rating as number,
          title: data.title as string,
          body: data.body as string,
          verified: data.verified as boolean,
          status: data.status as string,
          helpfulCount: 0,
          createdAt: new Date(),
          product: { slug: product.slug },
          user: { image: null },
        };
        reviews.push(review);
        return withIncludes(review);
      }),
      update: vi.fn(
        async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
          const review = reviews.find((r) => r.id === where.id);
          if (!review) throw new Error('not found');
          if (typeof data.status === 'string') review.status = data.status;
          const inc = (data.helpfulCount as { increment?: number } | undefined)?.increment;
          if (inc) review.helpfulCount += inc;
          return review;
        },
      ),
      count: vi.fn(async () => reviews.length),
      findMany: vi.fn(async () => reviews),
      groupBy: vi.fn(async () => []),
    },
    reviewVote: {
      create: vi.fn(async ({ data }: { data: { reviewId: string; userId: string } }) => {
        if (votes.some((v) => v.reviewId === data.reviewId && v.userId === data.userId)) {
          throw Object.assign(new Error('Unique constraint failed'), { code: 'P2002' });
        }
        votes.push(data);
        return data;
      }),
    },
    $transaction: vi.fn(async (fn: (tx: unknown) => Promise<unknown>) => fn(fake)),
  };
  return { fake, product, reviews, votes };
}

function makeService(opts: { delivered?: boolean } = {}) {
  const ctx = makeFakePrisma(opts);
  const cache = { del: vi.fn(async () => 1) };
  const service = new ReviewsService(
    ctx.fake as unknown as PrismaService,
    cache as unknown as CacheService,
  );
  return { service, ...ctx, cache };
}

const body = { productSlug: 'sculpted-wool-coat', rating: 5, title: 'Great', body: 'Loved it' };

describe('ReviewsService.createReview', () => {
  it('verified buyer: review is APPROVED and aggregate increments in the same flow', async () => {
    const { service, product } = makeService({ delivered: true });
    const dto = await service.createReview('user1', body);
    expect(dto.status).toBe('APPROVED');
    expect(dto.verified).toBe(true);
    expect(dto.productSlug).toBe('sculpted-wool-coat');
    // (4 * 1 + 5) / 2 = 4.5, count 2
    expect(product.ratingAvg).toBe(4.5);
    expect(product.ratingCount).toBe(2);
  });

  it('unverified buyer: review stays PENDING and aggregate is untouched', async () => {
    const { service, product } = makeService({ delivered: false });
    const dto = await service.createReview('user1', body);
    expect(dto.status).toBe('PENDING');
    expect(dto.verified).toBe(false);
    expect(product.ratingAvg).toBe(4);
    expect(product.ratingCount).toBe(1);
  });

  it('rejects an unknown product slug with 404', async () => {
    const { service } = makeService();
    await expect(
      service.createReview('user1', { ...body, productSlug: 'nope' }),
    ).rejects.toMatchObject({ status: 404 });
  });

  it('rejects an out-of-range rating with 400', async () => {
    const { service } = makeService();
    await expect(
      service.createReview('user1', { ...body, rating: 9 }),
    ).rejects.toMatchObject({ status: 400 });
  });
});

describe('ReviewsService.applyApproval', () => {
  it('approves a PENDING review and folds its rating into the aggregate', async () => {
    const { service, product } = makeService({ delivered: false });
    const created = await service.createReview('user1', body);
    expect(product.ratingCount).toBe(1);
    const approved = await service.applyApproval(created.id);
    expect(approved.status).toBe('APPROVED');
    expect(product.ratingAvg).toBe(4.5);
    expect(product.ratingCount).toBe(2);
  });

  it('is idempotent: approving twice does not double-count', async () => {
    const { service, product } = makeService({ delivered: false });
    const created = await service.createReview('user1', body);
    await service.applyApproval(created.id);
    const again = await service.applyApproval(created.id);
    expect(again.status).toBe('APPROVED');
    expect(product.ratingAvg).toBe(4.5);
    expect(product.ratingCount).toBe(2);
  });

  it('approving an already-APPROVED (verified) review is a no-op', async () => {
    const { service, product } = makeService({ delivered: true });
    const created = await service.createReview('user1', body);
    expect(product.ratingCount).toBe(2);
    await service.applyApproval(created.id);
    expect(product.ratingCount).toBe(2);
    expect(product.ratingAvg).toBe(4.5);
  });

  it('throws 404 for an unknown review id', async () => {
    const { service } = makeService();
    await expect(service.applyApproval('missing')).rejects.toMatchObject({ status: 404 });
  });
});

describe('ReviewsService.markHelpful', () => {
  it('increments helpfulCount once per user, then 409s', async () => {
    const { service } = makeService({ delivered: true });
    const created = await service.createReview('user1', body);
    const once = await service.markHelpful('user2', created.id);
    expect(once.helpfulCount).toBe(1);
    await expect(service.markHelpful('user2', created.id)).rejects.toBeInstanceOf(
      ConflictException,
    );
    const other = await service.markHelpful('user3', created.id);
    expect(other.helpfulCount).toBe(2);
  });
});

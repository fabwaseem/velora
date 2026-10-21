import {
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../infra/prisma/prisma.service.js';

/**
 * Wishlist — server mirror of the frontend store's slug list
 * (apps/web/lib/store/use-store.ts `wishlist: string[]`), enriched with
 * product data for display. Every query is scoped by userId.
 */

const wishlistInclude = {
  product: {
    include: {
      images: { orderBy: { sortOrder: 'asc' } },
      variants: { select: { stock: true } },
    },
  },
} satisfies Prisma.WishlistItemInclude;

type WishlistRow = Prisma.WishlistItemGetPayload<{
  include: typeof wishlistInclude;
}>;

export interface WishlistItemDto {
  productSlug: string;
  name: string;
  image: string;
  priceCents: number;
  compareAtPriceCents?: number;
  inStock: boolean;
}

export interface WishlistResponseDto {
  items: WishlistItemDto[];
  /** Contracts WishlistDto shape (account.ts): the plain slug list. */
  productSlugs: string[];
}

@Injectable()
export class WishlistService {
  constructor(private readonly prisma: PrismaService) {}

  async getWishlist(userId: string): Promise<WishlistResponseDto> {
    const rows = await this.prisma.wishlistItem.findMany({
      where: { userId },
      include: wishlistInclude,
      orderBy: { createdAt: 'asc' },
    });
    return this.toDto(rows);
  }

  /** Idempotent add: adding an already-wishlisted product is a no-op. */
  async add(userId: string, productSlug: string): Promise<WishlistResponseDto> {
    const product = await this.prisma.product.findUnique({
      where: { slug: productSlug },
    });
    if (!product) throw new NotFoundException('Product not found.');
    await this.prisma.wishlistItem.upsert({
      where: { userId_productId: { userId, productId: product.id } },
      create: { userId, productId: product.id },
      update: {},
    });
    return this.getWishlist(userId);
  }

  async remove(
    userId: string,
    productSlug: string,
  ): Promise<WishlistResponseDto> {
    const product = await this.prisma.product.findUnique({
      where: { slug: productSlug },
    });
    if (product) {
      await this.prisma.wishlistItem.deleteMany({
        where: { userId, productId: product.id },
      });
    }
    return this.getWishlist(userId);
  }

  private toDto(rows: WishlistRow[]): WishlistResponseDto {
    const items = rows.map((row) => {
      const { product } = row;
      const firstImage = [...product.images].sort(
        (a, b) => a.sortOrder - b.sortOrder,
      )[0];
      return {
        productSlug: product.slug,
        name: product.name,
        image: firstImage?.src ?? '',
        priceCents: product.priceCents,
        ...(product.compareAtPriceCents !== null
          ? { compareAtPriceCents: product.compareAtPriceCents }
          : {}),
        inStock: product.variants.some((v) => v.stock > 0),
      };
    });
    return { items, productSlugs: items.map((i) => i.productSlug) };
  }
}

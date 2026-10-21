import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { AddCartItem, CartTotalsDto, MergeCartLine } from '@repo/contracts';
import type { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../infra/prisma/prisma.service.js';
import { PricingService } from '../pricing/pricing.service.js';
import { CouponsService } from './coupons.service.js';

/**
 * Cart — server mirror of the frontend zustand store
 * (apps/web/lib/store/use-store.ts):
 *
 *  - a line is identified by product + size + colour (here: the variant,
 *    which is unique on productId + size + colorName)
 *  - quantities clamp to 1..9 on add / merge / update; qty 0 on update
 *    removes the line
 *  - stock is NOT enforced at cart time (checkout enforces it); `inStock`
 *    is reported per line for display only
 *  - every query is scoped by the cart's userId
 */

export const MAX_CART_QTY = 9;

/** Frontend store clamp: qty always lands in 1..9. */
export function clampCartQty(qty: number): number {
  if (!Number.isFinite(qty)) return 1;
  return Math.min(MAX_CART_QTY, Math.max(1, Math.trunc(qty)));
}

/** Merging an add into an existing line, with the store clamp. */
export function mergedQty(existingQty: number, addedQty: number): number {
  return clampCartQty(existingQty + addedQty);
}

const cartInclude = {
  coupon: true,
  items: {
    orderBy: { id: 'asc' },
    include: {
      variant: {
        include: {
          product: { include: { images: { orderBy: { sortOrder: 'asc' } } } },
        },
      },
    },
  },
} satisfies Prisma.CartInclude;

type CartWithItems = Prisma.CartGetPayload<{ include: typeof cartInclude }>;
type CartLineWithVariant = CartWithItems['items'][number];

export interface ShopCartItemDto {
  id: string;
  variantId: string;
  productSlug: string;
  name: string;
  brandLine: string;
  image: string;
  size: string;
  colorName: string;
  colorHex: string;
  qty: number;
  /** Contracts field name for the unit price. */
  priceCents: number;
  /** Alias of priceCents (variant price, falling back to product price). */
  unitPriceCents: number;
  compareAtPriceCents?: number;
  lineTotalCents: number;
  inStock: boolean;
  /** Whether the product itself is still active. */
  active: boolean;
}

export interface ShopCartDto {
  id: string;
  items: ShopCartItemDto[];
  totals: CartTotalsDto;
  /** The attached coupon when it still validates, otherwise null. */
  coupon: {
    id: string;
    code: string;
    percentOff: number;
    description: string;
  } | null;
  /** Present on merge responses: guest lines that could not be resolved. */
  skipped?: number;
}

@Injectable()
export class CartService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly pricing: PricingService,
    private readonly coupons: CouponsService,
  ) {}

  async getCart(userId: string): Promise<ShopCartDto> {
    const cart = await this.getOrCreateCart(userId);
    return this.toDto(userId, cart);
  }

  async addItem(userId: string, input: AddCartItem): Promise<ShopCartDto> {
    const variant = await this.resolveVariant(input);
    if (!variant.product.active) {
      throw new BadRequestException('This product is no longer available.');
    }
    const cart = await this.getOrCreateCart(userId);
    const existing = await this.prisma.cartItem.findUnique({
      where: { cartId_variantId: { cartId: cart.id, variantId: variant.id } },
    });
    const qty = existing
      ? mergedQty(existing.qty, input.qty)
      : clampCartQty(input.qty);
    await this.prisma.cartItem.upsert({
      where: { cartId_variantId: { cartId: cart.id, variantId: variant.id } },
      create: { cartId: cart.id, variantId: variant.id, qty },
      update: { qty },
    });
    return this.getCart(userId);
  }

  async updateItem(
    userId: string,
    itemId: string,
    qty: number,
  ): Promise<ShopCartDto> {
    const item = await this.findOwnedItem(userId, itemId);
    if (qty <= 0) {
      await this.prisma.cartItem.delete({ where: { id: item.id } });
    } else {
      await this.prisma.cartItem.update({
        where: { id: item.id },
        data: { qty: clampCartQty(qty) },
      });
    }
    return this.getCart(userId);
  }

  async removeItem(userId: string, itemId: string): Promise<ShopCartDto> {
    const item = await this.findOwnedItem(userId, itemId);
    await this.prisma.cartItem.delete({ where: { id: item.id } });
    return this.getCart(userId);
  }

  async mergeLines(
    userId: string,
    lines: MergeCartLine[],
  ): Promise<ShopCartDto> {
    const cart = await this.getOrCreateCart(userId);
    let skipped = 0;
    for (const line of lines) {
      const variant = await this.findVariantBySlugSizeColor(
        line.productSlug,
        line.size,
        line.colorName,
      );
      if (!variant || !variant.product.active) {
        skipped += 1;
        continue;
      }
      const existing = await this.prisma.cartItem.findUnique({
        where: {
          cartId_variantId: { cartId: cart.id, variantId: variant.id },
        },
      });
      const qty = existing
        ? mergedQty(existing.qty, line.qty)
        : clampCartQty(line.qty);
      await this.prisma.cartItem.upsert({
        where: {
          cartId_variantId: { cartId: cart.id, variantId: variant.id },
        },
        create: { cartId: cart.id, variantId: variant.id, qty },
        update: { qty },
      });
    }
    const dto = await this.getCart(userId);
    return { ...dto, skipped };
  }

  async applyCoupon(userId: string, code: string): Promise<ShopCartDto> {
    const cart = await this.getOrCreateCart(userId);
    const subtotalCents = cart.items.reduce(
      (sum, l) => sum + this.unitPrice(l) * l.qty,
      0,
    );
    // Throws BadRequestException with the exact frontend messages.
    const { coupon } = await this.coupons.validateCoupon(
      code,
      userId,
      subtotalCents,
    );
    await this.prisma.cart.update({
      where: { id: cart.id },
      data: { couponId: coupon.id },
    });
    return this.getCart(userId);
  }

  async removeCoupon(userId: string): Promise<ShopCartDto> {
    const cart = await this.getOrCreateCart(userId);
    if (cart.couponId !== null) {
      await this.prisma.cart.update({
        where: { id: cart.id },
        data: { couponId: null },
      });
    }
    return this.getCart(userId);
  }

  /* ------------------------------ internals ----------------------------- */

  private async getOrCreateCart(userId: string): Promise<CartWithItems> {
    const existing = await this.prisma.cart.findUnique({
      where: { userId },
      include: cartInclude,
    });
    if (existing) return existing;
    return this.prisma.cart.create({
      data: { userId },
      include: cartInclude,
    });
  }

  private async findOwnedItem(userId: string, itemId: string) {
    const item = await this.prisma.cartItem.findFirst({
      where: { id: itemId, cart: { userId } },
    });
    if (!item) throw new NotFoundException('Cart item not found.');
    return item;
  }

  private async resolveVariant(input: AddCartItem) {
    if (input.variantId) {
      const variant = await this.prisma.productVariant.findUnique({
        where: { id: input.variantId },
        include: { product: true },
      });
      if (!variant) throw new NotFoundException('Variant not found.');
      return variant;
    }
    const variant = await this.findVariantBySlugSizeColor(
      input.productSlug!,
      input.size!,
      input.colorName!,
    );
    if (!variant) throw new NotFoundException('Variant not found.');
    return variant;
  }

  private async findVariantBySlugSizeColor(
    productSlug: string,
    size: string,
    colorName: string,
  ) {
    const product = await this.prisma.product.findUnique({
      where: { slug: productSlug },
    });
    if (!product) return null;
    return this.prisma.productVariant.findUnique({
      where: {
        productId_size_colorName: { productId: product.id, size, colorName },
      },
      include: { product: true },
    });
  }

  private unitPrice(line: CartLineWithVariant): number {
    return line.variant.priceCents ?? line.variant.product.priceCents;
  }

  private mapItem(line: CartLineWithVariant): ShopCartItemDto {
    const { variant } = line;
    const { product } = variant;
    const unitPriceCents = this.unitPrice(line);
    const firstImage = [...product.images].sort(
      (a, b) => a.sortOrder - b.sortOrder,
    )[0];
    return {
      id: line.id,
      variantId: variant.id,
      productSlug: product.slug,
      name: product.name,
      brandLine: product.brandLine,
      image: firstImage?.src ?? '',
      size: variant.size,
      colorName: variant.colorName,
      colorHex: variant.colorHex,
      qty: line.qty,
      priceCents: unitPriceCents,
      unitPriceCents,
      ...(product.compareAtPriceCents !== null
        ? { compareAtPriceCents: product.compareAtPriceCents }
        : {}),
      lineTotalCents: unitPriceCents * line.qty,
      inStock: variant.stock > 0,
      active: product.active,
    };
  }

  /**
   * Build the response DTO. The attached coupon's discount is recomputed
   * live and validated silently: if it no longer validates (expired,
   * minimum no longer met, …) the discount is 0 and `coupon` is null in
   * the response, but the cart row keeps the coupon attached.
   * Shipping is previewed with the default `standard` method.
   */
  private async toDto(
    userId: string,
    cart: CartWithItems,
  ): Promise<ShopCartDto> {
    const items = cart.items.map((l) => this.mapItem(l));
    const subtotalCents = items.reduce((s, l) => s + l.lineTotalCents, 0);

    let discountCents = 0;
    let couponDto: ShopCartDto['coupon'] = null;
    if (cart.couponId) {
      try {
        const { coupon, discountCents: discount } =
          await this.coupons.validateForCheckout(
            this.prisma,
            cart.couponId,
            userId,
            subtotalCents,
          );
        discountCents = discount;
        couponDto = {
          id: coupon.id,
          code: coupon.code,
          percentOff: coupon.percentOff,
          description: coupon.description,
        };
      } catch {
        discountCents = 0;
        couponDto = null;
      }
    }

    const totals = await this.pricing.computeTotals({
      subtotalCents,
      discountCents,
      shippingMethodCode: 'standard',
    });
    return {
      id: cart.id,
      items,
      totals: {
        ...totals,
        ...(couponDto ? { couponCode: couponDto.code } : {}),
      },
      coupon: couponDto,
    };
  }
}

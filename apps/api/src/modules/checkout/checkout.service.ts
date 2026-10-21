import {
  BadRequestException,
  ConflictException,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  Optional,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';

import type { OrderDto } from '@repo/contracts';

import { PrismaService } from '../../infra/prisma/prisma.service.js';
import { Prisma } from '../../generated/prisma/client.js';
import { PricingService } from '../pricing/pricing.service.js';
import { CouponsService } from '../shop/coupons.service.js';
import {
  generateOrderNumber,
  reserveStock,
  toOrderDto,
  ORDER_INCLUDE,
  type AuthUser,
  type TxClient,
} from '../orders/orders.service.js';
import { PaymentsService } from '../payments/payments.service.js';
import { SettingsService } from '../storefront/settings.service.js';
import { NotificationsService } from '../storefront/notifications.service.js';
import {
  PAYMENT_PROVIDER_TOKEN,
  type PaymentProvider,
} from '../payments/payment-provider.js';

export interface ShippingAddressInput {
  fullName: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  zip: string;
  country: string;
  phone: string;
}

export interface CheckoutBody {
  addressId?: string;
  /** Inline address (task wording). */
  shippingAddress?: ShippingAddressInput;
  /** Inline address (contracts wording: CheckoutRequest.address). */
  address?: ShippingAddressInput;
  /** Admin-managed shipping method code (DB row), e.g. 'standard'. */
  shippingMethodCode: string;
  /** 'card' (default) — provider flow; 'bank' — transfer + verification;
   *  'cod' — cash on delivery. Availability comes from store settings. */
  paymentMethod?: 'card' | 'bank' | 'cod';
  /** Required for card payments only. */
  paymentMethodToken?: string;
  /** Optional bank-transfer reference supplied by the customer. */
  paymentReference?: string;
}

export interface CheckoutResult {
  order: OrderDto;
  /** false when an existing order was returned for the idempotency key. */
  created: boolean;
}

interface Totals {
  subtotalCents: number;
  discountCents: number;
  shippingCents: number;
  taxCents: number;
  totalCents: number;
  codFeeCents?: number;
}

/**
 * Fallback pricing implementing the documented PricingService rules, used
 * only when the PricingService provider is not wired into this module:
 * tax 8% on the after-discount amount; shipping free when the
 * after-discount amount is >= 25000, otherwise standard 1200 / express
 * 2400; a zero subtotal ships (and totals) at zero.
 */
export function computeTotalsFallback(input: {
  subtotalCents: number;
  discountCents: number;
  shippingMethodCode: string;
  codFeeCents?: number;
}): Totals {
  const { subtotalCents, discountCents, shippingMethodCode } = input;
  const codFeeCents = Math.max(0, input.codFeeCents ?? 0);
  const afterDiscount = Math.max(0, subtotalCents - discountCents);
  let shippingCents = 0;
  if (subtotalCents > 0 && afterDiscount < 25_000) {
    shippingCents = shippingMethodCode === 'express' ? 2400 : 1200;
  }
  const taxCents = Math.round(afterDiscount * 0.08);
  return {
    subtotalCents,
    discountCents,
    shippingCents,
    taxCents,
    codFeeCents,
    totalCents: afterDiscount + shippingCents + taxCents + codFeeCents,
  };
}

@Injectable()
export class CheckoutService {
  private readonly provider: PaymentProvider;

  constructor(
    private readonly prisma: PrismaService,
    private readonly payments: PaymentsService,
    @Optional() private readonly pricing?: PricingService,
    @Optional() private readonly coupons?: CouponsService,
    @Optional()
    @Inject(PAYMENT_PROVIDER_TOKEN)
    provider?: PaymentProvider,
    @Optional() private readonly settings?: SettingsService,
    @Optional() private readonly notifications?: NotificationsService,
  ) {
    this.provider = provider ?? payments.activeProvider;
  }

  async checkout(
    user: AuthUser,
    idempotencyKey: string | undefined,
    body: CheckoutBody,
  ): Promise<CheckoutResult> {
    if (!idempotencyKey?.trim()) {
      throw new BadRequestException('Idempotency-Key header is required');
    }
    const paymentMethod = body?.paymentMethod ?? 'card';
    if (!['card', 'bank', 'cod'].includes(paymentMethod)) {
      throw new BadRequestException('Invalid payment method.');
    }
    // Shipping methods and payment availability are admin-managed data.
    const settings = this.settings
      ? await this.settings.getSettings()
      : null;
    if (settings) {
      const pay = settings.payments;
      if (
        (paymentMethod === 'card' && !pay.cardEnabled) ||
        (paymentMethod === 'bank' && !pay.bank.enabled) ||
        (paymentMethod === 'cod' && !pay.cod.enabled)
      ) {
        throw new BadRequestException(
          'That payment method is not currently available.',
        );
      }
    }
    const shippingMethod = await this.prisma.shippingMethod.findUnique({
      where: { code: body?.shippingMethodCode ?? '' },
    });
    if (!shippingMethod || !shippingMethod.active) {
      throw new BadRequestException('Invalid shipping method.');
    }
    if (paymentMethod === 'card' && !body?.paymentMethodToken?.trim()) {
      throw new BadRequestException('paymentMethodToken is required.');
    }
    const codFeeCents =
      paymentMethod === 'cod' ? (settings?.payments.cod.feeCents ?? 0) : 0;

    // Idempotent replay: an order already exists for this key.
    const existing = await this.prisma.order.findUnique({
      where: { idempotencyKey },
      include: ORDER_INCLUDE,
    });
    if (existing) {
      return { order: toOrderDto(existing), created: false };
    }

    // The session user should carry the email; fall back to the DB row so
    // the order snapshot never ends up with an empty email.
    if (!user.email) {
      const dbUser = await this.prisma.user.findUnique({
        where: { id: user.id },
        select: { email: true },
      });
      if (dbUser?.email) user = { ...user, email: dbUser.email };
    }

    // ── Pre-transaction reads (cart + coupon estimate + intent) ──────────
    // NOTE on provider-call placement: the mock provider's createIntent is
    // a local, idempotent-by-key operation, so creating the intent before
    // the DB transaction is safe. A REAL provider (Stripe) should be called
    // outside the transaction with a saga / outbox pattern — never hold a DB
    // transaction open across a network call. The intent amount is verified
    // against the authoritative in-transaction totals below and the intent
    // is refreshed (same key → same intent id) if they drift.
    const cart = await this.loadCart(user.id);
    if (!cart || cart.items.length === 0) {
      throw new BadRequestException('Your bag is empty.');
    }
    const preSubtotal = cart.items.reduce(
      (sum, item) => sum + unitPriceOf(item) * item.qty,
      0,
    );

    // Pre-pass coupon validation ONLY to size the payment intent. The
    // authoritative validation runs again inside the transaction.
    // (couponCode is read from the server-side cart — never from the body.)
    let estimatedDiscountCents = 0;
    if (cart.couponId && this.coupons) {
      const estimate = (await this.coupons.validateForCheckout(
        this.prisma as never,
        cart.couponId,
        user.id,
        preSubtotal,
      )) as { discountCents?: number; discount?: number } | null;
      estimatedDiscountCents = estimate?.discountCents ?? estimate?.discount ?? 0;
    }
    const estimatedTotals = await this.computeTotals({
      subtotalCents: preSubtotal,
      discountCents: estimatedDiscountCents,
      shippingMethodCode: body.shippingMethodCode,
      codFeeCents,
    });

    if (paymentMethod === 'cod' && settings) {
      const cod = settings.payments.cod;
      const afterDiscount = Math.max(
        0,
        preSubtotal - estimatedDiscountCents,
      );
      if (cod.minOrderCents != null && afterDiscount < cod.minOrderCents) {
        throw new BadRequestException(
          `Cash on Delivery is available for orders of at least $${(cod.minOrderCents / 100).toFixed(2)}.`,
        );
      }
      if (cod.maxOrderCents != null && afterDiscount > cod.maxOrderCents) {
        throw new BadRequestException(
          `Cash on Delivery is available for orders up to $${(cod.maxOrderCents / 100).toFixed(2)}.`,
        );
      }
      if (cod.eligibleZones.length > 0) {
        let state = body.shippingAddress?.state ?? body.address?.state ?? '';
        if (!state && body.addressId) {
          const saved = await this.prisma.address.findFirst({
            where: { id: body.addressId, userId: user.id },
            select: { state: true },
          });
          state = saved?.state ?? '';
        }
        const zones = cod.eligibleZones.map((z) => z.trim().toLowerCase());
        const eligible =
          zones.includes(shippingMethod.zone.trim().toLowerCase()) ||
          zones.includes(state.trim().toLowerCase());
        if (!eligible) {
          throw new BadRequestException(
            'Cash on Delivery is not available for your delivery area.',
          );
        }
      }
    }

    const orderId = randomUUID();
    // Only card payments create a provider intent; bank/COD orders are
    // placed in PENDING_PAYMENT and settled outside the provider flow.
    let intent =
      paymentMethod === 'card'
        ? await this.provider.createIntent({
            orderId,
            amountCents: estimatedTotals.totalCents,
            currency: 'usd',
            idempotencyKey,
          })
        : null;

    // ── The transactional heart ──────────────────────────────────────────
    let createdOrderNumber = '';
    try {
      await this.prisma.$transaction(async (tx) => {
        const freshCart = await tx.cart.findUnique({
          where: { userId: user.id },
          include: {
            items: {
              include: {
                variant: {
                  include: {
                    product: {
                      include: { images: { orderBy: { sortOrder: 'asc' } } },
                    },
                  },
                },
              },
            },
            coupon: true,
          },
        });
        if (!freshCart || freshCart.items.length === 0) {
          throw new BadRequestException('Your bag is empty.');
        }

        const lines = freshCart.items.map((item) => ({
          cartItem: item,
          variantId: item.variantId,
          qty: item.qty,
          unitPriceCents: unitPriceOf(item),
        }));
        const subtotalCents = lines.reduce(
          (sum, line) => sum + line.unitPriceCents * line.qty,
          0,
        );

        // Authoritative coupon validation inside the transaction.
        let discountCents = 0;
        let couponCode: string | null = null;
        if (freshCart.couponId && this.coupons) {
          const validated = (await this.coupons.validateForCheckout(
            tx as never,
            freshCart.couponId,
            user.id,
            subtotalCents,
          )) as {
            discountCents?: number;
            discount?: number;
            couponCode?: string;
            code?: string;
          } | null;
          discountCents = validated?.discountCents ?? validated?.discount ?? 0;
          couponCode =
            validated?.couponCode ??
            validated?.code ??
            freshCart.coupon?.code ??
            null;
        }

        const totals = await this.computeTotals({
          subtotalCents,
          discountCents,
          shippingMethodCode: body.shippingMethodCode,
          codFeeCents,
        });

        // Intent amount drifted from the authoritative total (e.g. coupon
        // state changed between the pre-pass and now) → refresh the intent.
        // Same idempotency key → same providerIntentId for the mock.
        if (
          paymentMethod === 'card' &&
          totals.totalCents !== estimatedTotals.totalCents
        ) {
          intent = await this.provider.createIntent({
            orderId,
            amountCents: totals.totalCents,
            currency: 'usd',
            idempotencyKey,
          });
        }

        const { snapshot, addressId } = await this.resolveAddress(tx, user, body);

        createdOrderNumber = generateOrderNumber();
        const order = await tx.order.create({
          data: {
            id: orderId,
            orderNumber: createdOrderNumber,
            userId: user.id,
            email: user.email,
            status: 'PENDING_PAYMENT',
            paymentStatus:
              paymentMethod === 'bank' ? 'AWAITING_VERIFICATION' : 'PENDING',
            paymentMethod,
            codFeeCents: totals.codFeeCents ?? codFeeCents,
            subtotalCents: totals.subtotalCents,
            discountCents: totals.discountCents,
            shippingCents: totals.shippingCents,
            taxCents: totals.taxCents,
            totalCents: totals.totalCents,
            couponId: freshCart.couponId ?? null,
            couponCode,
            addressId,
            shippingAddress: snapshot as unknown as Prisma.InputJsonValue,
            shippingMethodCode: body.shippingMethodCode,
            idempotencyKey,
            items: {
              create: lines.map((line) => ({
                productId: line.cartItem.variant.product.id,
                variantId: line.variantId,
                slug: line.cartItem.variant.product.slug,
                name: line.cartItem.variant.product.name,
                image: line.cartItem.variant.product.images[0]?.src ?? '',
                size: line.cartItem.variant.size,
                colorName: line.cartItem.variant.colorName,
                qty: line.qty,
                priceCents: line.unitPriceCents,
              })),
            },
            statusHistory: {
              create: { status: 'PENDING_PAYMENT', note: 'Order placed' },
            },
          },
        });

        // Atomic stock reservation (decrements stock; throws OUT_OF_STOCK
        // and rolls the whole transaction back on any insufficient line).
        const ttlMinutes =
          Number(process.env.RESERVATION_TTL_MINUTES ?? 30) || 30;
        await reserveStock(tx, order.id, lines, ttlMinutes);

        if (paymentMethod === 'card' && intent) {
          await tx.payment.create({
            data: {
              orderId: order.id,
              provider: this.provider.name,
              providerIntentId: intent.providerIntentId,
              status: 'PENDING',
              amountCents: totals.totalCents,
              currency: 'usd',
              idempotencyKey,
            },
          });
        } else {
          await tx.payment.create({
            data: {
              orderId: order.id,
              provider: paymentMethod,
              providerIntentId: null,
              status:
                paymentMethod === 'bank'
                  ? 'AWAITING_VERIFICATION'
                  : 'PENDING',
              amountCents: totals.totalCents,
              currency: settings?.currency.toLowerCase() ?? 'usd',
              idempotencyKey,
              metadata:
                paymentMethod === 'bank'
                  ? {
                      reference: body.paymentReference?.trim() || null,
                    }
                  : { codFeeCents: totals.codFeeCents ?? codFeeCents },
            },
          });
        }

        if (freshCart.couponId && this.coupons) {
          await this.coupons.recordRedemption(
            tx as never,
            freshCart.couponId,
            user.id,
            order.id,
          );
        }

        // The bag is now an order — clear it.
        await tx.cartItem.deleteMany({ where: { cartId: freshCart.id } });
        await tx.cart.update({
          where: { id: freshCart.id },
          data: { couponId: null },
        });
      });
    } catch (err) {
      // Lost an idempotency race — another request created the order first.
      if ((err as { code?: string })?.code === 'P2002') {
        const winner = await this.prisma.order.findUnique({
          where: { idempotencyKey },
          include: ORDER_INCLUDE,
        });
        if (winner) return { order: toOrderDto(winner), created: false };
      }
      throw err;
    }

    const loadOrder = async () => {
      const order = await this.prisma.order.findUnique({
        where: { idempotencyKey },
        include: ORDER_INCLUDE,
      });
      if (!order) {
        throw new ConflictException(
          'Order could not be loaded after checkout.',
        );
      }
      return order;
    };
    const notifyPlaced = (order: {
      orderNumber: string;
      email: string;
      totalCents: number;
    }) => {
      void this.notifications
        ?.orderPlaced({
          orderNumber: order.orderNumber,
          email: order.email,
          totalCents: order.totalCents,
          paymentMethod,
        })
        .catch(() => undefined);
    };

    // Bank transfer + COD orders are complete at placement: they sit in
    // PENDING_PAYMENT until the transfer is verified (bank) or the cash
    // is collected on delivery (COD). No provider confirm step exists.
    if (paymentMethod !== 'card') {
      const order = await loadOrder();
      notifyPlaced(order);
      return { order: toOrderDto(order), created: true };
    }

    // ── Confirm payment; the resulting event goes through the exact same
    // idempotent pipeline as a provider webhook. ──────────────────────────
    if (!intent) {
      throw new ConflictException('Payment intent was not created.');
    }
    const confirm = await this.provider.confirm(
      intent.providerIntentId,
      body.paymentMethodToken as string,
    );
    await this.payments.processEvent(confirm.event, this.provider.name);

    if (confirm.status === 'failed') {
      const insufficient = confirm.failureCode === 'insufficient_funds';
      throw new HttpException(
        {
          code: insufficient ? 'INSUFFICIENT_FUNDS' : 'PAYMENT_DECLINED',
          orderNumber: createdOrderNumber,
          message: insufficient
            ? 'Your card has insufficient funds. Please try a different payment method.'
            : 'Your payment was declined. Please try a different payment method.',
        },
        HttpStatus.PAYMENT_REQUIRED,
      );
    }

    const order = await loadOrder();
    notifyPlaced(order);
    return { order: toOrderDto(order), created: true };
  }

  async listShippingMethods() {
    const methods = await this.prisma.shippingMethod.findMany({
      where: { active: true },
      orderBy: { priceCents: 'asc' },
    });
    return methods.map((m) => ({
      id: m.id,
      code: m.code,
      name: m.name,
      priceCents: m.priceCents,
      etaText: m.etaText,
      zone: m.zone,
    }));
  }

  /* ── Internals ──────────────────────────────────────────────────────── */

  private async loadCart(userId: string) {
    return this.prisma.cart.findUnique({
      where: { userId },
      include: {
        items: {
          include: {
            variant: {
              include: {
                product: {
                  include: { images: { orderBy: { sortOrder: 'asc' } } },
                },
              },
            },
          },
        },
        coupon: true,
      },
    });
  }

  private async computeTotals(input: {
    subtotalCents: number;
    discountCents: number;
    shippingMethodCode: string;
    codFeeCents?: number;
  }): Promise<Totals> {
    if (this.pricing) {
      const totals = (await this.pricing.computeTotals(
        input,
      )) as Partial<Totals>;
      if (
        typeof totals?.shippingCents === 'number' &&
        typeof totals?.taxCents === 'number' &&
        typeof totals?.totalCents === 'number'
      ) {
        return {
          subtotalCents: input.subtotalCents,
          discountCents: input.discountCents,
          shippingCents: totals.shippingCents,
          taxCents: totals.taxCents,
          codFeeCents: totals.codFeeCents ?? input.codFeeCents ?? 0,
          totalCents: totals.totalCents,
        };
      }
    }
    return computeTotalsFallback(input);
  }

  private async resolveAddress(
    tx: TxClient,
    user: AuthUser,
    body: CheckoutBody,
  ): Promise<{
    snapshot: ShippingAddressInput & { line2?: string };
    addressId: string | null;
  }> {
    const inline = body.shippingAddress ?? body.address;
    if (body.addressId) {
      const saved = await tx.address.findFirst({
        where: { id: body.addressId, userId: user.id },
      });
      if (saved) {
        return {
          addressId: saved.id,
          snapshot: {
            fullName: saved.fullName,
            line1: saved.line1,
            ...(saved.line2 ? { line2: saved.line2 } : {}),
            city: saved.city,
            state: saved.state,
            zip: saved.zip,
            country: saved.country,
            phone: saved.phone,
          },
        };
      }
      if (!inline) {
        throw new BadRequestException('Address not found.');
      }
    }
    if (!inline) {
      throw new BadRequestException(
        'Provide either addressId or a shipping address.',
      );
    }
    const required: (keyof ShippingAddressInput)[] = [
      'fullName',
      'line1',
      'city',
      'state',
      'zip',
      'country',
      'phone',
    ];
    const missing = required.filter(
      (field) => !String(inline[field] ?? '').trim(),
    );
    if (missing.length > 0) {
      throw new BadRequestException(
        `Shipping address is missing: ${missing.join(', ')}.`,
      );
    }
    return {
      addressId: null,
      snapshot: {
        fullName: inline.fullName,
        line1: inline.line1,
        ...(inline.line2 ? { line2: inline.line2 } : {}),
        city: inline.city,
        state: inline.state,
        zip: inline.zip,
        country: inline.country,
        phone: inline.phone,
      },
    };
  }
}

function unitPriceOf(item: {
  variant: { priceCents: number | null; product: { priceCents: number } };
}): number {
  // NEVER trust client-sent prices — the unit price always comes from the
  // database (variant override wins over the product base price).
  return item.variant.priceCents ?? item.variant.product.priceCents;
}

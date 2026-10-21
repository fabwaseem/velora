import {
  Injectable,
  Logger,
  NotFoundException,
  Optional,
  UnauthorizedException,
} from '@nestjs/common';

import { PrismaService } from '../../infra/prisma/prisma.service.js';
import { QueueService } from '../../infra/queue/queue.service.js';
import { AuditService } from '../../infra/audit/audit.service.js';
import { CouponsService } from '../shop/coupons.service.js';
import {
  commitReservations,
  releaseReservations,
} from '../orders/stock-reservations.js';
import type {
  PaymentProvider,
  WebhookEvent,
} from './payment-provider.js';
import { getActiveProviderName } from './payment-provider.js';
import { MockPaymentProvider } from './mock-payment.provider.js';
import { StripePaymentProvider } from './stripe-payment.provider.js';

export interface ProcessEventResult {
  received: true;
  duplicate?: boolean;
  ignored?: boolean;
}

/**
 * Applies payment provider events to orders.
 *
 * processWebhook = verify signature + parse + processEvent.
 * processEvent (alias: applyEvent) is the single idempotent pipeline used by
 * real webhooks, by CheckoutService after a synchronous confirm(), and by
 * initiateRefund() — so every payment state change follows exactly one path.
 *
 * Idempotency: the PaymentEvent row (unique on provider + providerEventId)
 * is created first; a unique-violation means the event was already applied
 * and the call returns { received: true, duplicate: true } with NO further
 * side effects.
 */
@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);
  private readonly providers: Record<string, PaymentProvider>;
  readonly activeProvider: PaymentProvider;

  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly queue?: QueueService,
    @Optional() private readonly audit?: AuditService,
    @Optional() private readonly coupons?: CouponsService,
    @Optional() activeProvider?: PaymentProvider,
  ) {
    this.providers = {
      mock: new MockPaymentProvider(),
      stripe: new StripePaymentProvider(),
    };
    if (activeProvider) {
      this.providers[activeProvider.name] = activeProvider;
    }
    this.activeProvider =
      activeProvider ??
      this.providers[getActiveProviderName()] ??
      this.providers.mock;
  }

  getProvider(name?: string): PaymentProvider {
    if (!name) return this.activeProvider;
    const provider = this.providers[name.trim().toLowerCase()];
    if (!provider) {
      throw new NotFoundException(`Unknown payment provider: ${name}`);
    }
    return provider;
  }

  /* ── Webhook entry point ────────────────────────────────────────────── */

  async processWebhook(
    providerName: string,
    rawBody: Buffer | string,
    signature: string,
  ): Promise<ProcessEventResult> {
    const provider = this.getProvider(providerName);
    if (!provider.verifyWebhook(rawBody, signature ?? '')) {
      throw new UnauthorizedException('Invalid webhook signature');
    }
    const event = provider.parseEvent(rawBody);
    return this.processEvent(event, provider.name);
  }

  /* ── Idempotent event application ───────────────────────────────────── */

  async processEvent(
    event: WebhookEvent,
    providerName: string,
  ): Promise<ProcessEventResult> {
    const provider = providerName.trim().toLowerCase();

    // 1) Idempotency gate — record the event before applying it.
    try {
      await this.prisma.paymentEvent.create({
        data: {
          provider,
          providerEventId: event.id,
          type: event.type,
          payload: event as unknown as object,
        },
      });
    } catch (err) {
      if ((err as { code?: string })?.code === 'P2002') {
        return { received: true, duplicate: true };
      }
      throw err;
    }

    // Unknown / unmapped event types are recorded above and ignored here.
    if (
      event.type !== 'payment.succeeded' &&
      event.type !== 'payment.failed' &&
      event.type !== 'payment.refunded'
    ) {
      return { received: true, ignored: true };
    }

    let paidOrder: {
      id: string;
      orderNumber: string;
      email: string;
      userId: string | null;
    } | null = null;

    // 2) State changes in one transaction.
    await this.prisma.$transaction(async (tx) => {
      const payment = await tx.payment.findFirst({
        where: { providerIntentId: event.providerIntentId },
        include: {
          order: { include: { items: true, redemption: true } },
        },
      });
      if (!payment) {
        this.logger.warn(
          `Payment event ${event.id} references unknown intent ${event.providerIntentId} — ignored.`,
        );
        return;
      }
      const order = payment.order;

      if (event.type === 'payment.succeeded') {
        if (order.status !== 'PENDING_PAYMENT') return; // already applied / advanced
        await tx.payment.update({
          where: { id: payment.id },
          data: { status: 'SUCCEEDED' },
        });
        await tx.order.update({
          where: { id: order.id },
          data: { status: 'PAID', paymentStatus: 'SUCCEEDED' },
        });
        // Stock was already decremented at reservation time; committing is
        // only a state flip. soldCount is the permanent sales record.
        await commitReservations(tx, order.id);
        for (const item of order.items) {
          if (item.productId) {
            await tx.product.update({
              where: { id: item.productId },
              data: { soldCount: { increment: item.qty } },
            });
          }
        }
        await tx.orderStatusHistory.create({
          data: { orderId: order.id, status: 'PAID', note: 'Payment succeeded' },
        });
        paidOrder = {
          id: order.id,
          orderNumber: order.orderNumber,
          email: order.email,
          userId: order.userId,
        };
      } else if (event.type === 'payment.failed') {
        if (order.status !== 'PENDING_PAYMENT') return;
        await tx.payment.update({
          where: { id: payment.id },
          data: { status: 'FAILED' },
        });
        await tx.order.update({
          where: { id: order.id },
          data: { status: 'CANCELLED', paymentStatus: 'FAILED' },
        });
        // Give the held stock back and free the coupon for a retry.
        await releaseReservations(tx, order.id);
        if (order.redemption && this.coupons) {
          await this.coupons.rollbackRedemption(tx, order.id);
        }
        await tx.orderStatusHistory.create({
          data: {
            orderId: order.id,
            status: 'CANCELLED',
            note: event.failureCode
              ? `Payment failed (${event.failureCode})`
              : 'Payment failed',
          },
        });
      } else if (event.type === 'payment.refunded') {
        const refundedCents = payment.refundedCents + event.amountCents;
        const fullyRefunded = refundedCents >= payment.amountCents;
        const paymentStatus = fullyRefunded
          ? ('REFUNDED' as const)
          : ('PARTIALLY_REFUNDED' as const);
        await tx.payment.update({
          where: { id: payment.id },
          data: { status: paymentStatus, refundedCents },
        });
        const orderUpdate: { paymentStatus: typeof paymentStatus; status?: 'REFUNDED' } = {
          paymentStatus,
        };
        if (order.status === 'RETURNED' && fullyRefunded) {
          orderUpdate.status = 'REFUNDED';
        }
        await tx.order.update({ where: { id: order.id }, data: orderUpdate });
        if (orderUpdate.status === 'REFUNDED') {
          await tx.orderStatusHistory.create({
            data: {
              orderId: order.id,
              status: 'REFUNDED',
              note: 'Refund issued',
            },
          });
        }
      }
    });

    // 3) Post-transaction side effects (best-effort; never fail the event).
    if (paidOrder) {
      const paid = paidOrder as {
        id: string;
        orderNumber: string;
        email: string;
        userId: string | null;
      };
      if (this.queue) {
        try {
          if (paid.userId) {
            await this.queue.enqueueNotification({
              userId: paid.userId,
              type: 'order_paid',
              title: 'Order confirmed',
              body: `Thank you — order ${paid.orderNumber} is confirmed and being prepared.`,
              data: { orderId: paid.id, orderNumber: paid.orderNumber },
            });
          }
          await this.queue.enqueueMail({
            to: paid.email,
            subject: 'Order confirmed',
            html: `<p>Thank you — your order <strong>${paid.orderNumber}</strong> is confirmed and being prepared.</p>`,
            text: `Thank you — your order ${paid.orderNumber} is confirmed and being prepared.`,
          });
        } catch (err) {
          this.logger.warn(`Post-payment enqueue failed: ${String(err)}`);
        }
      }
      if (this.audit) {
        try {
          await this.audit.record({
            action: 'payment.succeeded',
            entity: 'Order',
            entityId: paid.id,
            meta: { orderNumber: paid.orderNumber },
          });
        } catch {
          /* audit is best-effort */
        }
      }
    }

    return { received: true };
  }

  /** Alias kept for internal callers that think in terms of "applying" an event. */
  async applyEvent(
    event: WebhookEvent,
    providerName?: string,
  ): Promise<ProcessEventResult> {
    return this.processEvent(event, providerName ?? this.activeProvider.name);
  }

  /* ── Refunds ────────────────────────────────────────────────────────── */

  /**
   * Refund the remaining refundable amount of an order's successful payment
   * through its provider, then feed the resulting payment.refunded event
   * through the same idempotent pipeline as a webhook.
   */
  async initiateRefund(orderRef: {
    id: string;
  }): Promise<ProcessEventResult> {
    const payment = await this.prisma.payment.findFirst({
      where: {
        orderId: orderRef.id,
        status: { in: ['SUCCEEDED', 'CAPTURED', 'PARTIALLY_REFUNDED'] },
      },
      orderBy: { createdAt: 'desc' },
    });
    if (!payment?.providerIntentId) return { received: true };
    const amountCents = payment.amountCents - payment.refundedCents;
    if (amountCents <= 0) return { received: true };

    const provider = this.getProvider(payment.provider);
    const refund = await provider.refund(providerIntentIdOf(payment), amountCents);
    const event: WebhookEvent =
      typeof (provider as MockPaymentProvider).buildRefundEvent === 'function'
        ? (provider as MockPaymentProvider).buildRefundEvent(
            payment.providerIntentId,
            orderRef.id,
            amountCents,
          )
        : {
            id: `evt_${refund.refundId}`,
            type: 'payment.refunded',
            providerIntentId: payment.providerIntentId,
            orderId: orderRef.id,
            amountCents,
          };
    return this.processEvent(event, provider.name);
  }
}

function providerIntentIdOf(payment: { providerIntentId: string | null }): string {
  return payment.providerIntentId as string;
}

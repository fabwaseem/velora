import {
  BadRequestException,
  ConflictException,
  forwardRef,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { randomBytes } from 'node:crypto';

import type { OrderDto } from '@repo/contracts';

import { PrismaService } from '../../infra/prisma/prisma.service.js';
import {
  assertValidUpload,
  PROOF_MIME_TYPES,
  type UploadedFileLike,
} from '../../common/upload.js';
import { QueueService } from '../../infra/queue/queue.service.js';
import { AuditService } from '../../infra/audit/audit.service.js';
import { Prisma } from '../../generated/prisma/client.js';
import type { OrderStatus, PaymentStatus } from '../../generated/prisma/client.js';
import { CouponsService } from '../shop/coupons.service.js';
import { PaymentsService } from '../payments/payments.service.js';

/* ─────────────────────────────── Auth user ────────────────────────────── */

/** Minimal authenticated-user shape the commerce code needs. */
export interface AuthUser {
  id: string;
  email: string;
  /** 'CUSTOMER' | 'ADMIN' (normalised, upper-case). */
  role: string;
}

/**
 * Extract an AuthUser from a Better Auth session object and/or the express
 * request (the global AuthGuard attaches the session to the request).
 * Tolerant of the several shapes the session decorator can produce.
 */
export function extractAuthUser(
  session: unknown,
  req?: unknown,
): AuthUser | null {
  const s = session as Record<string, any> | null | undefined;
  const r = req as Record<string, any> | null | undefined;
  const user =
    s?.user ?? s?.session?.user ?? r?.session?.user ?? r?.user ?? null;
  if (!user?.id) return null;
  const rawRole = String(user.role ?? 'CUSTOMER').toUpperCase();
  return {
    id: String(user.id),
    email: String(user.email ?? ''),
    role: rawRole === 'ADMIN' ? 'ADMIN' : rawRole,
  };
}

export function isAdmin(user: AuthUser): boolean {
  return user.role === 'ADMIN';
}

/* ─────────────────────────── Transition guard ─────────────────────────── */

export const ORDER_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  PENDING_PAYMENT: ['PAID', 'CANCELLED'],
  PAID: ['PROCESSING', 'CANCELLED'],
  PROCESSING: ['SHIPPED', 'CANCELLED'],
  SHIPPED: ['OUT_FOR_DELIVERY', 'RETURN_REQUESTED'],
  OUT_FOR_DELIVERY: ['DELIVERED', 'RETURN_REQUESTED'],
  DELIVERED: ['RETURN_REQUESTED'],
  RETURN_REQUESTED: ['RETURNED', 'DELIVERED'],
  RETURNED: ['REFUNDED'],
  CANCELLED: [],
  REFUNDED: [],
};

export function canTransition(from: OrderStatus, to: OrderStatus): boolean {
  return (ORDER_TRANSITIONS[from] ?? []).includes(to);
}

/* ─────────────────────────── Order numbers ────────────────────────────── */

/**
 * Human-facing order number: 'VLR-' + base36 timestamp + random suffix.
 * (Spec sketch used a 2-char suffix; that yields only 36² ≈ 1.3k combinations
 * per millisecond and collides under burst checkouts, so the suffix is 6
 * chars — 36⁶ ≈ 2.2B per millisecond. The DB unique constraint on
 * orderNumber remains the backstop.)
 */
export function generateOrderNumber(now: Date = new Date()): string {
  const timePart = now.getTime().toString(36).toUpperCase();
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  const bytes = randomBytes(6);
  let suffix = '';
  for (let i = 0; i < 6; i++) suffix += alphabet[bytes[i] % alphabet.length];
  return `VLR-${timePart}${suffix}`;
}

/* ─────────────────────── Stock reservation helpers ────────────────────── */
/* Implemented in ./stock-reservations.ts (leaf module, no service imports)
   to avoid an Orders ↔ Payments module cycle; re-exported here so existing
   imports from this file keep working. */
export {
  commitReservations,
  releaseReservations,
  reserveStock,
} from './stock-reservations.js';
export type { ReserveLine, TxClient } from './stock-reservations.js';
import { releaseReservations } from './stock-reservations.js';

/* ─────────────────────────────── DTO mapping ──────────────────────────── */

export const ORDER_INCLUDE = {
  items: true,
  shipment: true,
  payments: { orderBy: { createdAt: 'asc' as const } },
  paymentProof: {
    select: {
      id: true,
      fileName: true,
      mimeType: true,
      sizeBytes: true,
      updatedAt: true,
    },
  },
  statusHistory: { orderBy: { createdAt: 'asc' as const } },
} satisfies Prisma.OrderInclude;

type OrderRecord = Prisma.OrderGetPayload<{ include: typeof ORDER_INCLUDE }>;

export function toOrderDto(order: OrderRecord): OrderDto {
  const snapshot = (order.shippingAddress ?? {}) as Record<string, unknown>;
  const str = (v: unknown): string => (typeof v === 'string' ? v : '');
  const dto: OrderDto = {
    id: order.id,
    orderNumber: order.orderNumber,
    email: order.email,
    status: order.status,
    paymentStatus: order.paymentStatus,
    items: (order.items ?? []).map((item) => ({
      productSlug: item.slug,
      variantId: item.variantId ?? '',
      name: item.name,
      image: item.image,
      size: item.size,
      colorName: item.colorName,
      qty: item.qty,
      priceCents: item.priceCents,
      lineTotalCents: item.priceCents * item.qty,
    })),
    totals: {
      subtotalCents: order.subtotalCents,
      discountCents: order.discountCents,
      shippingCents: order.shippingCents,
      taxCents: order.taxCents,
      totalCents: order.totalCents,
      ...(order.couponCode ? { couponCode: order.couponCode } : {}),
    },
    address: {
      fullName: str(snapshot.fullName),
      line1: str(snapshot.line1),
      ...(str(snapshot.line2) ? { line2: str(snapshot.line2) } : {}),
      city: str(snapshot.city),
      state: str(snapshot.state),
      zip: str(snapshot.zip),
      country: str(snapshot.country),
      phone: str(snapshot.phone),
    },
    ...(order.couponCode ? { promoCode: order.couponCode } : {}),
    paymentMethod: order.paymentMethod ?? 'card',
    codFeeCents: order.codFeeCents ?? 0,
    ...(() => {
      const payments = (order.payments ?? []) as {
        provider: string;
        status: string;
        metadata?: unknown;
      }[];
      const primary = payments[payments.length - 1];
      if (!primary) return {};
      const meta =
        primary.metadata && typeof primary.metadata === 'object'
          ? (primary.metadata as Record<string, unknown>)
          : {};
      return {
        paymentSummary: {
          provider: primary.provider,
          status: primary.status,
          ...(typeof meta.reference === 'string' && meta.reference
            ? { reference: meta.reference }
            : {}),
          ...(typeof meta.reviewNote === 'string' && meta.reviewNote
            ? { reviewNote: meta.reviewNote }
            : {}),
          proofUploaded: Boolean(order.paymentProof),
        },
      };
    })(),
    ...(order.shipment?.carrier ? { carrier: order.shipment.carrier } : {}),
    ...(order.shipment?.trackingNo
      ? { trackingNo: order.shipment.trackingNo }
      : {}),
    createdAt: order.createdAt.toISOString(),
    statusHistory: (order.statusHistory ?? []).map((entry) => ({
      status: entry.status,
      at: entry.createdAt.toISOString(),
      ...(entry.note ? { note: entry.note } : {}),
    })),
  };
  return dto;
}

/* ─────────────────────────────── Service ──────────────────────────────── */

export interface ActorRef {
  id?: string;
  email?: string;
  role?: string;
}

export interface TransitionOpts {
  carrier?: string;
  trackingNo?: string;
  note?: string;
}

export interface PaginationInput {
  page?: number;
  pageSize?: number;
  skip?: number;
  take?: number;
}

@Injectable()
export class OrdersService {
  private readonly logger = new Logger(OrdersService.name);

  constructor(
    private readonly prisma: PrismaService,
    @Optional()
    @Inject(forwardRef(() => PaymentsService))
    private readonly payments?: PaymentsService,
    @Optional() private readonly coupons?: CouponsService,
    @Optional() private readonly queue?: QueueService,
    @Optional() private readonly audit?: AuditService,
  ) {}

  /* ── Reads ──────────────────────────────────────────────────────────── */

  async getOrderForUser(
    orderNumber: string,
    user: AuthUser,
  ): Promise<OrderDto> {
    const order = await this.prisma.order.findUnique({
      where: { orderNumber },
      include: ORDER_INCLUDE,
    });
    if (!order || (order.userId !== user.id && !isAdmin(user))) {
      throw new NotFoundException('Order not found.');
    }
    return toOrderDto(order);
  }

  async listOrdersForUser(
    userId: string,
    pagination: PaginationInput = {},
  ): Promise<{
    items: OrderDto[];
    total: number;
    page: number;
    pageSize: number;
  }> {
    const pageSize = Math.min(
      100,
      Math.max(1, pagination.take ?? pagination.pageSize ?? 20),
    );
    const page =
      pagination.skip !== undefined
        ? Math.floor(pagination.skip / pageSize) + 1
        : Math.max(1, pagination.page ?? 1);
    const skip = pagination.skip ?? (page - 1) * pageSize;
    const [orders, total] = await Promise.all([
      this.prisma.order.findMany({
        where: { userId },
        include: ORDER_INCLUDE,
        orderBy: { createdAt: 'desc' },
        skip,
        take: pageSize,
      }),
      this.prisma.order.count({ where: { userId } }),
    ]);
    return { items: orders.map(toOrderDto), total, page, pageSize };
  }

  /** Public tracking — only safe fields, and only when the email matches. */
  async trackOrder(orderNumber: string, email: string): Promise<{
    orderNumber: string;
    status: OrderStatus;
    items: { name: string; qty: number; image: string }[];
    shipment: {
      carrier: string;
      trackingNo: string;
      events: {
        status: string;
        description: string;
        location?: string;
        at: string;
      }[];
    } | null;
    statusHistory: { status: OrderStatus; at: string; note?: string }[];
  }> {
    const order = await this.prisma.order.findUnique({
      where: { orderNumber },
      include: {
        items: true,
        statusHistory: { orderBy: { createdAt: 'asc' } },
        shipment: {
          include: { events: { orderBy: { occurredAt: 'asc' } } },
        },
      },
    });
    if (
      !order ||
      order.email.trim().toLowerCase() !== email.trim().toLowerCase()
    ) {
      throw new NotFoundException('Order not found.');
    }
    return {
      orderNumber: order.orderNumber,
      status: order.status,
      items: order.items.map((item) => ({
        name: item.name,
        qty: item.qty,
        image: item.image,
      })),
      shipment: order.shipment
        ? {
            carrier: order.shipment.carrier,
            trackingNo: order.shipment.trackingNo,
            events: order.shipment.events.map((event) => ({
              status: event.status,
              description: event.description,
              ...(event.location ? { location: event.location } : {}),
              at: event.occurredAt.toISOString(),
            })),
          }
        : null,
      statusHistory: order.statusHistory.map((entry) => ({
        status: entry.status,
        at: entry.createdAt.toISOString(),
        ...(entry.note ? { note: entry.note } : {}),
      })),
    };
  }

  /* ── Transitions ────────────────────────────────────────────────────── */

  /**
   * The single choke-point for order status changes. Validates against
   * ORDER_TRANSITIONS, applies side effects in one transaction, always
   * writes an OrderStatusHistory row.
   */
  async transition(
    orderId: string,
    to: OrderStatus,
    actor?: ActorRef | string | null,
    opts: TransitionOpts = {},
  ): Promise<OrderDto> {
    const actorId =
      typeof actor === 'string' ? actor : (actor?.id ?? null);
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: { payments: true, shipment: true, redemption: true },
    });
    if (!order) throw new NotFoundException('Order not found.');

    const from = order.status;
    // COD orders are confirmed without an online payment: they may move
    // PENDING_PAYMENT → PROCESSING directly (cash is collected on delivery).
    const codShortcut =
      order.paymentMethod === 'cod' &&
      from === 'PENDING_PAYMENT' &&
      to === 'PROCESSING';
    if (!canTransition(from, to) && !codShortcut) {
      throw new BadRequestException(
        `Cannot transition order from ${from} to ${to}.`,
      );
    }
    if (
      to === 'SHIPPED' &&
      !order.shipment &&
      (!opts.carrier || !opts.trackingNo)
    ) {
      throw new BadRequestException(
        'A carrier and tracking number are required to mark an order as shipped.',
      );
    }

    let needsRefund = false;

    await this.prisma.$transaction(async (tx) => {
      if (to === 'SHIPPED') {
        const carrier = (opts.carrier ?? order.shipment?.carrier) as string;
        const trackingNo = (opts.trackingNo ??
          order.shipment?.trackingNo) as string;
        const shipment = await tx.shipment.upsert({
          where: { orderId },
          create: {
            orderId,
            carrier,
            trackingNo,
            status: 'shipped',
            shippedAt: new Date(),
          },
          update: { carrier, trackingNo, status: 'shipped', shippedAt: new Date() },
        });
        await tx.shipmentEvent.create({
          data: {
            shipmentId: shipment.id,
            status: 'shipped',
            description: `Shipped via ${carrier} (${trackingNo})`,
          },
        });
      }

      if (to === 'DELIVERED' && order.paymentMethod === 'cod') {
        // Cash collected by the courier — settle the COD payment.
        await tx.payment.updateMany({
          where: { orderId, provider: 'cod' },
          data: { status: 'SUCCEEDED' },
        });
        await tx.order.update({
          where: { id: orderId },
          data: { paymentStatus: 'SUCCEEDED' },
        });
      }

      if (to === 'DELIVERED' && order.shipment) {
        await tx.shipment.update({
          where: { orderId },
          data: { status: 'delivered', deliveredAt: new Date() },
        });
        await tx.shipmentEvent.create({
          data: {
            shipmentId: order.shipment.id,
            status: 'delivered',
            description: 'Delivered',
          },
        });
      }

      if (to === 'CANCELLED') {
        // Works for both holds: ACTIVE reservations (PENDING_PAYMENT) and
        // COMMITTED reservations (PAID / PROCESSING) — releaseReservations
        // restores stock for either state.
        await releaseReservations(tx, orderId);
        if (order.redemption && this.coupons) {
          await this.coupons.rollbackRedemption(tx, orderId);
        }
        const succeededPayment = order.payments.find(
          (p) => p.status === 'SUCCEEDED' || p.status === 'CAPTURED',
        );
        needsRefund = Boolean(succeededPayment);
      }

      await tx.order.update({
        where: { id: orderId },
        data: { status: to },
      });
      await tx.orderStatusHistory.create({
        data: {
          orderId,
          status: to,
          note:
            opts.note ??
            defaultTransitionNote(from, to),
          actorId,
        },
      });
    });

    // Refunds go through the payment provider AFTER the status transaction
    // commits — the refunded event is applied by PaymentsService through the
    // same idempotent path as a webhook.
    if (needsRefund && this.payments) {
      try {
        await this.payments.initiateRefund({ id: orderId });
      } catch (err) {
        this.logger.error(
          `Refund initiation failed for order ${orderId}: ${String(err)}`,
        );
      }
    }

    if (to === 'DELIVERED' && order.userId) {
      await this.notify({
        userId: order.userId,
        type: 'order_delivered',
        title: 'Your order has been delivered',
        body: `Order ${order.orderNumber} has been delivered.`,
        data: { orderId, orderNumber: order.orderNumber },
      });
    }

    if (this.audit) {
      try {
        await this.audit.record({
          actorId: actorId ?? undefined,
          action: `order.transition.${to.toLowerCase()}`,
          entity: 'Order',
          entityId: orderId,
          meta: { from, to },
        });
      } catch {
        /* audit is best-effort */
      }
    }

    const fresh = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: ORDER_INCLUDE,
    });
    return toOrderDto(fresh as OrderRecord);
  }

  /** Customer-initiated cancel (owner only). Allowed states per the map. */
  async cancelOrder(orderNumber: string, user: AuthUser): Promise<OrderDto> {
    const order = await this.findOwnedOrder(orderNumber, user);
    return this.transition(
      order.id,
      'CANCELLED',
      { id: user.id, email: user.email, role: user.role },
      { note: 'Cancelled by customer' },
    );
  }

  /* ── Returns ────────────────────────────────────────────────────────── */

  async requestReturn(
    orderNumber: string,
    user: AuthUser,
    input: {
      reason: string;
      items: { variantId?: string; orderItemId?: string; qty: number }[];
    },
  ): Promise<OrderDto> {
    if (!input?.reason?.trim()) {
      throw new BadRequestException('A return reason is required.');
    }
    if (!Array.isArray(input.items) || input.items.length === 0) {
      throw new BadRequestException('Select at least one item to return.');
    }
    const order = await this.findOwnedOrder(orderNumber, user);
    if (!canTransition(order.status, 'RETURN_REQUESTED')) {
      throw new BadRequestException(
        `Cannot request a return for an order in status ${order.status}.`,
      );
    }
    await this.prisma.$transaction(async (tx) => {
      await tx.returnRequest.create({
        data: {
          orderId: order.id,
          userId: user.id,
          reason: input.reason,
          items: input.items as unknown as Prisma.InputJsonValue,
          status: 'REQUESTED',
        },
      });
      await tx.order.update({
        where: { id: order.id },
        data: { status: 'RETURN_REQUESTED' },
      });
      await tx.orderStatusHistory.create({
        data: {
          orderId: order.id,
          status: 'RETURN_REQUESTED',
          note: `Return requested: ${input.reason}`,
          actorId: user.id,
        },
      });
    });
    const fresh = await this.prisma.order.findUnique({
      where: { id: order.id },
      include: ORDER_INCLUDE,
    });
    return toOrderDto(fresh as OrderRecord);
  }

  /**
   * Admin: goods received back → RETURNED, restock the returned items,
   * then refund through PaymentsService — its refunded event flips the
   * order RETURNED → REFUNDED (see PaymentsService.processEvent).
   */
  async completeReturn(
    orderId: string,
    actor?: ActorRef | string | null,
  ): Promise<OrderDto> {
    const actorId =
      typeof actor === 'string' ? actor : (actor?.id ?? null);
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: {
        items: true,
        payments: true,
        returns: { orderBy: { createdAt: 'desc' } },
      },
    });
    if (!order) throw new NotFoundException('Order not found.');
    if (!canTransition(order.status, 'RETURNED')) {
      throw new BadRequestException(
        `Cannot complete a return for an order in status ${order.status}.`,
      );
    }
    const returnRequest = order.returns[0];
    const returnedItems = parseReturnItems(returnRequest?.items);

    await this.prisma.$transaction(async (tx) => {
      // Restock only the items that actually came back.
      for (const returned of returnedItems) {
        const variantId =
          returned.variantId ??
          order.items.find((i) => i.id === returned.orderItemId)?.variantId ??
          null;
        if (variantId && returned.qty > 0) {
          await tx.productVariant.update({
            where: { id: variantId },
            data: { stock: { increment: returned.qty } },
          });
        }
      }
      await tx.order.update({
        where: { id: orderId },
        data: { status: 'RETURNED' },
      });
      await tx.orderStatusHistory.create({
        data: {
          orderId,
          status: 'RETURNED',
          note: 'Return received',
          actorId,
        },
      });
      if (returnRequest) {
        await tx.returnRequest.update({
          where: { id: returnRequest.id },
          data: { status: 'RECEIVED' },
        });
      }
    });

    const succeededPayment = order.payments.find(
      (p) => p.status === 'SUCCEEDED' || p.status === 'CAPTURED',
    );
    if (succeededPayment && this.payments) {
      await this.payments.initiateRefund({ id: orderId });
    } else {
      // Nothing to refund (should not happen for a paid order) — close the
      // loop locally so the order does not strand in RETURNED.
      await this.prisma.$transaction(async (tx) => {
        await tx.order.update({
          where: { id: orderId },
          data: { status: 'REFUNDED', paymentStatus: 'REFUNDED' as PaymentStatus },
        });
        await tx.orderStatusHistory.create({
          data: {
            orderId,
            status: 'REFUNDED',
            note: 'Return refunded',
            actorId,
          },
        });
      });
    }

    if (returnRequest) {
      const refundCents = succeededPayment
        ? succeededPayment.amountCents - succeededPayment.refundedCents
        : 0;
      await this.prisma.returnRequest.update({
        where: { id: returnRequest.id },
        data: { status: 'REFUNDED', refundCents },
      });
    }

    const fresh = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: ORDER_INCLUDE,
    });
    return toOrderDto(fresh as OrderRecord);
  }

  /* ── Reservation expiry (used by the sweeper processor) ───────────── */

  async expireStaleReservations(): Promise<{
    scanned: number;
    cancelled: number;
  }> {
    const expired = await this.prisma.stockReservation.findMany({
      where: { state: 'ACTIVE', expiresAt: { lt: new Date() } },
      select: { orderId: true },
    });
    const orderIds = [...new Set(expired.map((r) => r.orderId))];
    let cancelled = 0;
    for (const orderId of orderIds) {
      const didCancel = await this.prisma.$transaction(async (tx) => {
        const order = await tx.order.findUnique({
          where: { id: orderId },
          include: { redemption: true },
        });
        if (!order || order.status !== 'PENDING_PAYMENT') return false;
        await releaseReservations(tx, orderId);
        if (order.redemption && this.coupons) {
          await this.coupons.rollbackRedemption(tx, orderId);
        }
        await tx.order.update({
          where: { id: orderId },
          data: { status: 'CANCELLED' },
        });
        await tx.orderStatusHistory.create({
          data: {
            orderId,
            status: 'CANCELLED',
            note: 'Payment window expired',
          },
        });
        return true;
      });
      if (didCancel) cancelled++;
    }
    return { scanned: orderIds.length, cancelled };
  }

  /* ── Internals ──────────────────────────────────────────────────────── */

  /**
   * Upload (or replace) the bank-transfer proof for an order. Only the
   * order's owner (or an admin) may do this, only for bank orders still
   * awaiting payment. Uploading proof NEVER marks the order paid — it
   * moves the payment to AWAITING_VERIFICATION for admin review.
   */
  async uploadPaymentProof(
    orderNumber: string,
    user: AuthUser,
    file: UploadedFileLike | undefined,
  ) {
    const order = await this.findOwnedOrder(orderNumber, user);
    if (order.paymentMethod !== 'bank') {
      throw new BadRequestException(
        'Payment proof upload is only available for bank transfer orders.',
      );
    }
    if (order.status !== 'PENDING_PAYMENT') {
      throw new BadRequestException(
        'This order is no longer awaiting payment.',
      );
    }
    const valid = assertValidUpload(file, PROOF_MIME_TYPES);
    const proof = await this.prisma.paymentProof.upsert({
      where: { orderId: order.id },
      create: {
        orderId: order.id,
        fileName: valid.originalname.slice(0, 200),
        mimeType: valid.mimetype,
        sizeBytes: valid.size,
        bytes: new Uint8Array(valid.buffer),
        uploadedById: user.id,
      },
      update: {
        fileName: valid.originalname.slice(0, 200),
        mimeType: valid.mimetype,
        sizeBytes: valid.size,
        bytes: new Uint8Array(valid.buffer),
        uploadedById: user.id,
      },
    });
    await this.prisma.payment.updateMany({
      where: { orderId: order.id, provider: 'bank' },
      data: { status: 'AWAITING_VERIFICATION' },
    });
    await this.prisma.order.update({
      where: { id: order.id },
      data: { paymentStatus: 'AWAITING_VERIFICATION' },
    });
    return {
      ok: true,
      fileName: proof.fileName,
      mimeType: proof.mimeType,
      sizeBytes: proof.sizeBytes,
      uploadedAt: proof.updatedAt.toISOString(),
      status: 'AWAITING_VERIFICATION',
    };
  }

  /** Raw proof bytes for the owner/admin download endpoints. */
  async getPaymentProof(orderNumber: string, user: AuthUser) {
    const order = await this.findOwnedOrder(orderNumber, user);
    const proof = await this.prisma.paymentProof.findUnique({
      where: { orderId: order.id },
    });
    if (!proof) throw new NotFoundException('No payment proof uploaded.');
    return proof;
  }

  private async findOwnedOrder(orderNumber: string, user: AuthUser) {
    const order = await this.prisma.order.findUnique({
      where: { orderNumber },
    });
    if (!order || (order.userId !== user.id && !isAdmin(user))) {
      throw new NotFoundException('Order not found.');
    }
    return order;
  }

  private async notify(job: {
    userId: string;
    type: string;
    title: string;
    body: string;
    data?: Record<string, unknown>;
  }): Promise<void> {
    if (!this.queue) return;
    try {
      await this.queue.enqueueNotification(job);
    } catch (err) {
      this.logger.warn(`Notification enqueue failed: ${String(err)}`);
    }
  }
}

function defaultTransitionNote(from: OrderStatus, to: OrderStatus): string {
  if (to === 'CANCELLED') return 'Order cancelled';
  if (to === 'PAID') return 'Payment received';
  return `Status changed from ${from} to ${to}`;
}

interface ReturnedItemRef {
  variantId?: string;
  orderItemId?: string;
  qty: number;
}

function parseReturnItems(raw: unknown): ReturnedItemRef[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((x): x is Record<string, unknown> => typeof x === 'object' && x !== null)
    .map((x) => ({
      ...(typeof x.variantId === 'string' ? { variantId: x.variantId } : {}),
      ...(typeof x.orderItemId === 'string'
        ? { orderItemId: x.orderItemId }
        : {}),
      qty: typeof x.qty === 'number' ? x.qty : 0,
    }));
}

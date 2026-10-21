import { ConflictException } from '@nestjs/common';

import { Prisma } from '../../generated/prisma/client.js';

/**
 * Stock reservation primitives — kept in a leaf module (no service imports)
 * so both OrdersService and PaymentsService can use them without creating a
 * module-level import cycle.
 *
 * Semantics:
 * - reserveStock: variant.stock is DECREMENTED atomically at reservation
 *   time (guarded UPDATE … WHERE stock >= qty); a StockReservation row in
 *   state ACTIVE tracks the hold and its expiry.
 * - commitReservations: payment landed — the decrement becomes permanent;
 *   only the reservation state flips ACTIVE → COMMITTED. No stock movement.
 * - releaseReservations: the hold is given back — for every ACTIVE or
 *   COMMITTED reservation, variant.stock += qty and state → RELEASED.
 *   Idempotent: already-RELEASED rows are ignored.
 *
 * All helpers take the transaction client so callers compose them inside
 * their own prisma.$transaction.
 */

export type TxClient = Prisma.TransactionClient;

export interface ReserveLine {
  variantId: string;
  qty: number;
}

export async function reserveStock(
  tx: TxClient,
  orderId: string,
  lines: ReserveLine[],
  ttlMinutes: number,
): Promise<void> {
  const expiresAt = new Date(Date.now() + ttlMinutes * 60_000);
  for (const line of lines) {
    // Atomic guarded decrement — 0 affected rows means insufficient stock.
    const affected = await tx.$executeRaw`
      UPDATE "ProductVariant"
      SET stock = stock - ${line.qty}
      WHERE id = ${line.variantId} AND stock >= ${line.qty}
    `;
    if (affected === 0) {
      throw new ConflictException({
        statusCode: 409,
        code: 'OUT_OF_STOCK',
        message: 'One or more items in your bag are out of stock.',
      });
    }
    await tx.stockReservation.create({
      data: {
        orderId,
        variantId: line.variantId,
        qty: line.qty,
        state: 'ACTIVE',
        expiresAt,
      },
    });
  }
}

export async function releaseReservations(
  tx: TxClient,
  orderId: string,
): Promise<void> {
  const reservations = await tx.stockReservation.findMany({
    where: { orderId, state: { in: ['ACTIVE', 'COMMITTED'] } },
  });
  for (const reservation of reservations) {
    await tx.productVariant.update({
      where: { id: reservation.variantId },
      data: { stock: { increment: reservation.qty } },
    });
    await tx.stockReservation.update({
      where: { id: reservation.id },
      data: { state: 'RELEASED' },
    });
  }
}

export async function commitReservations(
  tx: TxClient,
  orderId: string,
): Promise<void> {
  await tx.stockReservation.updateMany({
    where: { orderId, state: 'ACTIVE' },
    data: { state: 'COMMITTED' },
  });
}

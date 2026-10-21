import { UnauthorizedException } from '@nestjs/common';

import { PaymentsService } from './payments.service.js';
import { sign } from './mock-payment.provider.js';

process.env.MOCK_WEBHOOK_SECRET = 'payments-spec-secret';
process.env.PAYMENT_PROVIDER = 'mock';

/**
 * In-memory fake of the Prisma delegates PaymentsService touches. The
 * $transaction fake simply invokes the callback with a tx facade over the
 * same state — enough to assert state transitions and idempotency.
 */
function makeFakePrisma() {
  const state = {
    order: {
      id: 'ord_1',
      orderNumber: 'VLR-TEST1',
      email: 'buyer@example.com',
      userId: 'user_1',
      status: 'PENDING_PAYMENT' as string,
      paymentStatus: 'PENDING' as string,
      items: [{ productId: 'prod_1', qty: 2 }],
      redemption: null as null | { id: string },
    },
    payment: {
      id: 'pay_1',
      orderId: 'ord_1',
      provider: 'mock',
      providerIntentId: 'mock_pi_key1',
      status: 'PENDING' as string,
      amountCents: 5000,
      refundedCents: 0,
    },
    reservations: [
      { id: 'res_1', orderId: 'ord_1', variantId: 'var_1', qty: 2, state: 'ACTIVE' as string },
    ],
    variantStock: 10,
    soldCount: 0,
    history: [] as { status: string; note?: string }[],
    eventKeys: new Set<string>(),
  };

  const tx = {
    payment: {
      findFirst: async () => ({ ...state.payment, order: state.order }),
      update: async ({ data }: any) => {
        Object.assign(state.payment, data);
        return state.payment;
      },
    },
    order: {
      update: async ({ data }: any) => {
        Object.assign(state.order, data);
        return state.order;
      },
    },
    stockReservation: {
      findMany: async ({ where }: any) =>
        state.reservations.filter(
          (r) =>
            r.orderId === where.orderId &&
            (where.state?.in ? where.state.in.includes(r.state) : r.state === where.state),
        ),
      update: async ({ where, data }: any) => {
        const row = state.reservations.find((r) => r.id === where.id);
        if (row) Object.assign(row, data);
        return row;
      },
      updateMany: async ({ where, data }: any) => {
        let count = 0;
        for (const row of state.reservations) {
          if (row.orderId === where.orderId && row.state === where.state) {
            Object.assign(row, data);
            count++;
          }
        }
        return { count };
      },
    },
    productVariant: {
      update: async ({ data }: any) => {
        if (data.stock?.increment) state.variantStock += data.stock.increment;
        return {};
      },
    },
    product: {
      update: async ({ data }: any) => {
        if (data.soldCount?.increment) state.soldCount += data.soldCount.increment;
        return {};
      },
    },
    orderStatusHistory: {
      create: async ({ data }: any) => {
        state.history.push({ status: data.status, note: data.note });
        return data;
      },
    },
  };

  const prisma = {
    paymentEvent: {
      create: async ({ data }: any) => {
        const key = `${data.provider}:${data.providerEventId}`;
        if (state.eventKeys.has(key)) {
          const err = new Error('Unique constraint failed') as Error & { code: string };
          err.code = 'P2002';
          throw err;
        }
        state.eventKeys.add(key);
        return data;
      },
    },
    payment: {
      findFirst: async () => state.payment,
    },
    $transaction: async (cb: (txArg: typeof tx) => Promise<unknown>) => cb(tx),
  };

  return { prisma, state };
}

function makeQueue() {
  return {
    enqueueMail: vi.fn(async () => undefined),
    enqueueNotification: vi.fn(async () => undefined),
  };
}

const succeededEvent = {
  id: 'evt_success_1',
  type: 'payment.succeeded' as const,
  providerIntentId: 'mock_pi_key1',
  orderId: 'ord_1',
  amountCents: 5000,
};

describe('PaymentsService.processEvent', () => {
  it('applies payment.succeeded: order PAID, payment SUCCEEDED, reservations COMMITTED, soldCount bumped, mail sent', async () => {
    const { prisma, state } = makeFakePrisma();
    const queue = makeQueue();
    const service = new PaymentsService(prisma as never, queue as never);

    const result = await service.processEvent(succeededEvent, 'mock');

    expect(result).toEqual({ received: true });
    expect(state.order.status).toBe('PAID');
    expect(state.order.paymentStatus).toBe('SUCCEEDED');
    expect(state.payment.status).toBe('SUCCEEDED');
    expect(state.reservations[0].state).toBe('COMMITTED');
    expect(state.variantStock).toBe(10); // commit does not move stock
    expect(state.soldCount).toBe(2);
    expect(state.history.map((h) => h.status)).toContain('PAID');
    expect(queue.enqueueMail).toHaveBeenCalledWith(
      expect.objectContaining({ subject: 'Order confirmed', to: 'buyer@example.com' }),
    );
    expect(queue.enqueueNotification).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'order_paid', userId: 'user_1' }),
    );
  });

  it('is idempotent: a duplicate event returns duplicate:true with no side effects', async () => {
    const { prisma, state } = makeFakePrisma();
    const queue = makeQueue();
    const service = new PaymentsService(prisma as never, queue as never);

    await service.processEvent(succeededEvent, 'mock');
    const second = await service.processEvent(succeededEvent, 'mock');

    expect(second).toEqual({ received: true, duplicate: true });
    expect(state.soldCount).toBe(2); // not bumped twice
    expect(queue.enqueueMail).toHaveBeenCalledTimes(1);
  });

  it('applies payment.failed: order CANCELLED, reservations released with stock restored', async () => {
    const { prisma, state } = makeFakePrisma();
    const service = new PaymentsService(prisma as never, makeQueue() as never);

    const result = await service.processEvent(
      { ...succeededEvent, id: 'evt_fail_1', type: 'payment.failed' as const, failureCode: 'card_declined' },
      'mock',
    );

    expect(result).toEqual({ received: true });
    expect(state.order.status).toBe('CANCELLED');
    expect(state.order.paymentStatus).toBe('FAILED');
    expect(state.payment.status).toBe('FAILED');
    expect(state.reservations[0].state).toBe('RELEASED');
    expect(state.variantStock).toBe(12); // 10 + 2 restored
  });

  it('applies payment.refunded: full refund flips paymentStatus and RETURNED orders to REFUNDED', async () => {
    const { prisma, state } = makeFakePrisma();
    state.order.status = 'RETURNED';
    state.payment.status = 'SUCCEEDED';
    const service = new PaymentsService(prisma as never, makeQueue() as never);

    await service.processEvent(
      { ...succeededEvent, id: 'evt_refund_1', type: 'payment.refunded' as const },
      'mock',
    );

    expect(state.payment.status).toBe('REFUNDED');
    expect(state.payment.refundedCents).toBe(5000);
    expect(state.order.paymentStatus).toBe('REFUNDED');
    expect(state.order.status).toBe('REFUNDED');
  });

  it('marks partial refunds PARTIALLY_REFUNDED', async () => {
    const { prisma, state } = makeFakePrisma();
    state.order.status = 'PAID';
    state.payment.status = 'SUCCEEDED';
    const service = new PaymentsService(prisma as never, makeQueue() as never);

    await service.processEvent(
      { ...succeededEvent, id: 'evt_refund_2', type: 'payment.refunded' as const, amountCents: 1000 },
      'mock',
    );

    expect(state.payment.status).toBe('PARTIALLY_REFUNDED');
    expect(state.order.paymentStatus).toBe('PARTIALLY_REFUNDED');
    expect(state.order.status).toBe('PAID');
  });
});

describe('PaymentsService.processWebhook', () => {
  it('rejects an invalid signature with UnauthorizedException', async () => {
    const { prisma } = makeFakePrisma();
    const service = new PaymentsService(prisma as never, makeQueue() as never);
    const body = JSON.stringify(succeededEvent);
    await expect(service.processWebhook('mock', body, 'deadbeef')).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('accepts a correctly signed webhook and applies the event', async () => {
    const { prisma, state } = makeFakePrisma();
    const service = new PaymentsService(prisma as never, makeQueue() as never);
    const body = JSON.stringify(succeededEvent);
    const result = await service.processWebhook('mock', body, sign(body, 'payments-spec-secret'));
    expect(result).toEqual({ received: true });
    expect(state.order.status).toBe('PAID');
  });
});

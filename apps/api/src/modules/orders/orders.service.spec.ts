import { BadRequestException } from '@nestjs/common';

import {
  canTransition,
  generateOrderNumber,
  ORDER_TRANSITIONS,
  OrdersService,
} from './orders.service.js';
import type { OrderStatus } from '../../generated/prisma/client.js';

const ALL_STATUSES = Object.keys(ORDER_TRANSITIONS) as OrderStatus[];

describe('ORDER_TRANSITIONS guard map', () => {
  it('matches the specified transition table exactly', () => {
    expect(ORDER_TRANSITIONS).toEqual({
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
    });
  });

  it('allows every legal pair', () => {
    const legal: [OrderStatus, OrderStatus][] = [
      ['PENDING_PAYMENT', 'PAID'],
      ['PENDING_PAYMENT', 'CANCELLED'],
      ['PAID', 'PROCESSING'],
      ['PAID', 'CANCELLED'],
      ['PROCESSING', 'SHIPPED'],
      ['PROCESSING', 'CANCELLED'],
      ['SHIPPED', 'OUT_FOR_DELIVERY'],
      ['SHIPPED', 'RETURN_REQUESTED'],
      ['OUT_FOR_DELIVERY', 'DELIVERED'],
      ['OUT_FOR_DELIVERY', 'RETURN_REQUESTED'],
      ['DELIVERED', 'RETURN_REQUESTED'],
      ['RETURN_REQUESTED', 'RETURNED'],
      ['RETURN_REQUESTED', 'DELIVERED'],
      ['RETURNED', 'REFUNDED'],
    ];
    for (const [from, to] of legal) {
      expect(canTransition(from, to)).toBe(true);
    }
  });

  it('rejects illegal pairs, including every move out of terminal states', () => {
    const illegal: [OrderStatus, OrderStatus][] = [
      ['PENDING_PAYMENT', 'PROCESSING'],
      ['PENDING_PAYMENT', 'SHIPPED'],
      ['PENDING_PAYMENT', 'DELIVERED'],
      ['PAID', 'SHIPPED'],
      ['PAID', 'DELIVERED'],
      ['PROCESSING', 'DELIVERED'],
      ['SHIPPED', 'DELIVERED'],
      ['DELIVERED', 'PAID'],
      ['DELIVERED', 'CANCELLED'],
      ['RETURN_REQUESTED', 'REFUNDED'],
      ['RETURNED', 'DELIVERED'],
    ];
    for (const [from, to] of illegal) {
      expect(canTransition(from, to)).toBe(false);
    }
    for (const terminal of ['CANCELLED', 'REFUNDED'] as OrderStatus[]) {
      for (const to of ALL_STATUSES) {
        expect(canTransition(terminal, to)).toBe(false);
      }
    }
    // No self-transitions anywhere.
    for (const status of ALL_STATUSES) {
      expect(canTransition(status, status)).toBe(false);
    }
  });
});

describe('OrdersService.transition validation', () => {
  function serviceWithOrderStatus(status: string) {
    const prisma = {
      order: {
        findUnique: vi.fn(async () => ({
          id: 'ord_1',
          status,
          payments: [],
          shipment: null,
          redemption: null,
        })),
      },
      $transaction: vi.fn(async () => undefined),
    };
    return { service: new OrdersService(prisma as never), prisma };
  }

  it('throws BadRequestException for an illegal transition before touching the DB transaction', async () => {
    const { service, prisma } = serviceWithOrderStatus('DELIVERED');
    await expect(service.transition('ord_1', 'PAID')).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('throws BadRequestException when shipping without carrier/tracking', async () => {
    const { service } = serviceWithOrderStatus('PROCESSING');
    await expect(service.transition('ord_1', 'SHIPPED')).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });
});

describe('generateOrderNumber', () => {
  it('produces VLR- prefixed numbers', () => {
    expect(generateOrderNumber()).toMatch(/^VLR-[A-Z0-9]+$/);
  });

  it('is unique across many rapid generations', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 500; i++) seen.add(generateOrderNumber());
    expect(seen.size).toBe(500);
  });
});

import {
  Injectable,
  Logger,
  OnModuleInit,
  Optional,
} from '@nestjs/common';
import { InjectQueue, Processor, WorkerHost } from '@nestjs/bullmq';
import type { Job, Queue } from 'bullmq';

import { OrdersService } from './orders.service.js';

/**
 * Sweeps expired stock reservations.
 *
 * A repeatable 'sweep' job (every 60s, registered on module init) scans for
 * StockReservation rows still ACTIVE past their expiresAt; for each distinct
 * order that is still PENDING_PAYMENT the order is cancelled — reservations
 * released (stock restored), status → CANCELLED, history note
 * 'Payment window expired'. The scan itself lives in
 * OrdersService.expireStaleReservations so it stays unit-testable.
 *
 * Requires BullModule.registerQueue({ name: 'reservations' }) to be wired
 * by the app module; queue registration failures are logged, not fatal.
 */
@Processor('reservations')
@Injectable()
export class ReservationSweeperProcessor
  extends WorkerHost
  implements OnModuleInit
{
  private readonly logger = new Logger(ReservationSweeperProcessor.name);

  constructor(
    private readonly orders: OrdersService,
    @Optional()
    @InjectQueue('reservations')
    private readonly reservationsQueue?: Queue,
  ) {
    super();
  }

  async onModuleInit(): Promise<void> {
    if (!this.reservationsQueue) return;
    try {
      const queue = this.reservationsQueue as Queue & {
        upsertJobScheduler?: (
          id: string,
          repeat: { every: number },
          opts: { name: string; data: unknown },
        ) => Promise<unknown>;
      };
      if (typeof queue.upsertJobScheduler === 'function') {
        await queue.upsertJobScheduler(
          'reservation-sweep',
          { every: 60_000 },
          { name: 'sweep', data: {} },
        );
      } else {
        // Older BullMQ fallback: legacy repeatable-job options.
        await (queue as unknown as {
          add: (
            name: string,
            data: unknown,
            opts: Record<string, unknown>,
          ) => Promise<unknown>;
        }).add('sweep', {}, {
          repeat: { every: 60_000 },
          jobId: 'reservation-sweep',
        });
      }
      this.logger.log('Registered repeatable reservation sweep (every 60s).');
    } catch (err) {
      this.logger.warn(
        `Could not register reservation sweep job: ${String(err)}`,
      );
    }
  }

  async process(job: Job): Promise<{ scanned: number; cancelled: number }> {
    if (job.name !== 'sweep') return { scanned: 0, cancelled: 0 };
    const result = await this.orders.expireStaleReservations();
    if (result.cancelled > 0) {
      this.logger.log(
        `Reservation sweep cancelled ${result.cancelled} expired order(s).`,
      );
    }
    return result;
  }
}

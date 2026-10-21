import { forwardRef, Module } from '@nestjs/common';

import { PaymentsModule } from '../payments/payments.module.js';
import { ShopModule } from '../shop/shop.module.js';
import { OrdersController } from './orders.controller.js';
import { OrdersService } from './orders.service.js';
import { ReservationSweeperProcessor } from './reservation-sweeper.processor.js';

/**
 * Orders domain. PrismaService / QueueService / AuditService /
 * CouponsService are expected from the app's global infra modules.
 * The sweeper additionally needs BullModule.registerQueue({
 * name: 'reservations' }) wired by the app module.
 */
@Module({
  imports: [forwardRef(() => PaymentsModule), ShopModule],
  controllers: [OrdersController],
  providers: [OrdersService, ReservationSweeperProcessor],
  exports: [OrdersService],
})
export class OrdersModule {}

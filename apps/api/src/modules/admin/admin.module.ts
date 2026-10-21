import { Module } from '@nestjs/common';

import { CatalogModule } from '../catalog/catalog.module.js';
import { OrdersModule } from '../orders/orders.module.js';
import { PaymentsModule } from '../payments/payments.module.js';
import { ReviewsModule } from '../reviews/reviews.module.js';
import { StorefrontModule } from '../storefront/storefront.module.js';
import { AdminController } from './admin.controller.js';
import { AdminService } from './admin.service.js';

/**
 * Admin module. PrismaService and AuditService come from the global infra
 * modules; the domain services (catalog invalidation, order transitions,
 * review approval, refunds) are imported from their owning modules so all
 * order-status changes keep flowing through OrdersService.
 */
@Module({
  imports: [
    CatalogModule,
    OrdersModule,
    ReviewsModule,
    PaymentsModule,
    StorefrontModule,
  ],
  controllers: [AdminController],
  providers: [AdminService],
  exports: [AdminService],
})
export class AdminModule {}

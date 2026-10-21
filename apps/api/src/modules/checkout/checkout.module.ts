import { Module } from '@nestjs/common';

import { OrdersModule } from '../orders/orders.module.js';
import { PaymentsModule } from '../payments/payments.module.js';
import { PricingModule } from '../pricing/pricing.module.js';
import { ShopModule } from '../shop/shop.module.js';
import { StorefrontModule } from '../storefront/storefront.module.js';
import { CheckoutController } from './checkout.controller.js';
import { CheckoutService } from './checkout.service.js';

/**
 * Checkout domain. PricingService / CouponsService are injected optionally:
 * when the shop/pricing modules provide them globally they are used as the
 * authoritative source; CheckoutService falls back to the documented
 * pricing rules only if no PricingService is wired.
 */
@Module({
  imports: [
    PaymentsModule,
    OrdersModule,
    ShopModule,
    PricingModule,
    StorefrontModule,
  ],
  controllers: [CheckoutController],
  providers: [CheckoutService],
  exports: [CheckoutService],
})
export class CheckoutModule {}

import { Module } from '@nestjs/common';

import { PaymentsController } from './payments.controller.js';
import { PaymentsService } from './payments.service.js';
import {
  PAYMENT_PROVIDER_TOKEN,
  getActiveProviderName,
  type PaymentProvider,
} from './payment-provider.js';
import { MockPaymentProvider } from './mock-payment.provider.js';
import { StripePaymentProvider } from './stripe-payment.provider.js';
import { ShopModule } from '../shop/shop.module.js';

/** Factory for the active provider (PAYMENT_PROVIDER env, default mock). */
export function createActivePaymentProvider(): PaymentProvider {
  return getActiveProviderName() === 'stripe'
    ? new StripePaymentProvider()
    : new MockPaymentProvider();
}

@Module({
  imports: [ShopModule],
  controllers: [PaymentsController],
  providers: [
    PaymentsService,
    MockPaymentProvider,
    StripePaymentProvider,
    { provide: PAYMENT_PROVIDER_TOKEN, useFactory: createActivePaymentProvider },
  ],
  exports: [PaymentsService, PAYMENT_PROVIDER_TOKEN],
})
export class PaymentsModule {}

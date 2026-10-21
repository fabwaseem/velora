import { Module } from '@nestjs/common';

import { StorefrontModule } from '../storefront/storefront.module.js';
import { PricingService } from './pricing.service.js';

@Module({
  imports: [StorefrontModule],
  providers: [PricingService],
  exports: [PricingService],
})
export class PricingModule {}

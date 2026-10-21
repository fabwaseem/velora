import { Module } from '@nestjs/common';
import { PricingModule } from '../pricing/pricing.module.js';
import { CartController } from './cart.controller.js';
import { CartService } from './cart.service.js';
import { CouponsService } from './coupons.service.js';
import { WishlistController } from './wishlist.controller.js';
import { WishlistService } from './wishlist.service.js';

/**
 * PrismaService comes from the global PrismaModule (infra), so it is
 * injected without a local provider. PricingService comes from
 * PricingModule.
 */
@Module({
  imports: [PricingModule],
  controllers: [CartController, WishlistController],
  providers: [CartService, WishlistService, CouponsService],
  exports: [CouponsService, CartService, WishlistService],
})
export class ShopModule {}

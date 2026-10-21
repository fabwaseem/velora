import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { AccountStateGuard } from './common/guards/account-state.guard.js';
import { AppConfigModule } from './config/app-config.module.js';
import { ThrottlerConfigModule } from './config/throttler-config.module.js';
import { PrismaModule } from './infra/prisma/prisma.module.js';
import { RedisModule } from './infra/redis/redis.module.js';
import { QueueModule } from './infra/queue/queue.module.js';
import { MailModule } from './infra/mail/mail.module.js';
import { StorageModule } from './infra/storage/storage.module.js';
import { AuditModule } from './infra/audit/audit.module.js';
import { AuthModule } from './modules/auth/auth.module.js';
import { AccountsModule } from './modules/accounts/accounts.module.js';
import { HealthModule } from './modules/health/health.module.js';
import { CatalogModule } from './modules/catalog/catalog.module.js';
import { ReviewsModule } from './modules/reviews/reviews.module.js';
import { PricingModule } from './modules/pricing/pricing.module.js';
import { ShopModule } from './modules/shop/shop.module.js';
import { PaymentsModule } from './modules/payments/payments.module.js';
import { OrdersModule } from './modules/orders/orders.module.js';
import { CheckoutModule } from './modules/checkout/checkout.module.js';
import { AdminModule } from './modules/admin/admin.module.js';
import { StorefrontModule } from './modules/storefront/storefront.module.js';

@Module({
  imports: [
    AppConfigModule,
    ThrottlerConfigModule,
    PrismaModule,
    RedisModule,
    QueueModule,
    MailModule,
    StorageModule,
    AuditModule,
    AuthModule,
    AccountsModule,
    HealthModule,
    CatalogModule,
    ReviewsModule,
    PricingModule,
    ShopModule,
    PaymentsModule,
    OrdersModule,
    CheckoutModule,
    AdminModule,
    StorefrontModule,
  ],
  providers: [
    // Registered in the root module so it runs after the Better Auth
    // module's global AuthGuard (which attaches `request.session`):
    // rejects any authenticated request from a soft-deleted or
    // disabled account with 401, on every route.
    { provide: APP_GUARD, useClass: AccountStateGuard },
  ],
})
export class AppModule {}

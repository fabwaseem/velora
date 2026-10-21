import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';

/**
 * Global rate limiting: 120 requests / minute per client.
 * Stricter per-IP limiting for auth sign-in/sign-up POSTs is implemented
 * as a Redis-backed middleware in main.ts.
 *
 * The coordinator imports this module from the root AppModule.
 */
@Module({
  imports: [
    ThrottlerModule.forRoot([
      {
        name: 'global',
        ttl: 60_000,
        limit: 120,
      },
    ]),
  ],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class ThrottlerConfigModule {}

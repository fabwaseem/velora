import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Redis } from 'ioredis';

import { CacheService } from './cache.service.js';
import { REDIS_CLIENT } from './redis-connection.js';

@Global()
@Module({
  providers: [
    {
      provide: REDIS_CLIENT,
      inject: [ConfigService],
      useFactory: (config: ConfigService): Redis =>
        new Redis(
          config.get<string>('REDIS_URL') ??
            process.env.REDIS_URL ??
            'redis://localhost:6379',
          {
            lazyConnect: false,
            // Required so the same client settings stay BullMQ-compatible.
            maxRetriesPerRequest: null,
            enableReadyCheck: false,
          },
        ),
    },
    CacheService,
  ],
  exports: [REDIS_CLIENT, CacheService],
})
export class RedisModule {}

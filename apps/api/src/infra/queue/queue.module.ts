import { BullModule } from '@nestjs/bullmq';
import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { MailModule } from '../mail/mail.module.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { redisConnectionOptions } from '../redis/redis-connection.js';
import { MailProcessor } from './mail.processor.js';
import { NotificationsProcessor } from './notifications.processor.js';
import { QueueService } from './queue.service.js';
import { QUEUES } from './queue.types.js';

/**
 * BullMQ queues: `mail`, `notifications`, `reservations`, `images`.
 * Processors for mail + notifications live here; the reservations
 * processor is owned by the orders worker (queue registered only).
 */
@Global()
@Module({
  imports: [
    PrismaModule,
    MailModule,
    BullModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        connection: redisConnectionOptions(
          config.get<string>('REDIS_URL') ??
            process.env.REDIS_URL ??
            'redis://localhost:6379',
        ),
      }),
    }),
    BullModule.registerQueue(
      { name: QUEUES.mail },
      { name: QUEUES.notifications },
      { name: QUEUES.reservations },
      { name: QUEUES.images },
    ),
  ],
  providers: [MailProcessor, NotificationsProcessor, QueueService],
  exports: [QueueService, BullModule],
})
export class QueueModule {}

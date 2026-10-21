import { InjectQueue } from '@nestjs/bullmq';
import { Injectable } from '@nestjs/common';
import type { Queue } from 'bullmq';

import {
  QUEUES,
  type MailJob,
  type NotificationJob,
} from './queue.types.js';

@Injectable()
export class QueueService {
  constructor(
    @InjectQueue(QUEUES.mail) private readonly mailQueue: Queue<MailJob>,
    @InjectQueue(QUEUES.notifications)
    private readonly notificationsQueue: Queue<NotificationJob>,
  ) {}

  async enqueueMail(job: MailJob): Promise<string | undefined> {
    const added = await this.mailQueue.add('send', job, {
      attempts: 3,
      backoff: { type: 'exponential', delay: 1_000 },
      removeOnComplete: 1_000,
      removeOnFail: 1_000,
    });
    return added.id;
  }

  async enqueueNotification(
    job: NotificationJob,
  ): Promise<string | undefined> {
    const added = await this.notificationsQueue.add('notify', job, {
      attempts: 3,
      backoff: { type: 'exponential', delay: 1_000 },
      removeOnComplete: 1_000,
      removeOnFail: 1_000,
    });
    return added.id;
  }
}

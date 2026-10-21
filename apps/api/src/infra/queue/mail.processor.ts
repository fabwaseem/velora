import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Inject, Logger } from '@nestjs/common';
import type { Job } from 'bullmq';

import { EMAIL_PROVIDER, type EmailProvider } from '../mail/email-provider.js';
import { QUEUES, type MailJob } from './queue.types.js';

@Processor(QUEUES.mail)
export class MailProcessor extends WorkerHost {
  private readonly logger = new Logger(MailProcessor.name);

  constructor(@Inject(EMAIL_PROVIDER) private readonly email: EmailProvider) {
    super();
  }

  async process(job: Job<MailJob>): Promise<void> {
    const { to, subject, html, text } = job.data;
    await this.email.send({ to, subject, html, text });
    this.logger.debug(`Sent mail job ${job.id} to ${to}`);
  }
}

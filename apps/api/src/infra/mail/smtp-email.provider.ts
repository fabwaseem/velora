import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import type { EmailMessage, EmailProvider } from './email-provider.js';

/**
 * SMTP email provider — honest skeleton.
 *
 * This build intentionally does not bundle an SMTP transport (no
 * nodemailer dependency), so `send()` throws a clear error instead of
 * silently dropping mail. The interface and the console provider are the
 * supported deliverables; wire a real transport here to enable SMTP.
 */
@Injectable()
export class SmtpEmailProvider implements EmailProvider {
  private readonly host: string | undefined;
  private readonly port: number | undefined;

  constructor(config?: ConfigService) {
    this.host = config?.get<string>('SMTP_HOST') ?? process.env.SMTP_HOST;
    this.port =
      config?.get<number>('SMTP_PORT') ??
      (process.env.SMTP_PORT ? Number(process.env.SMTP_PORT) : undefined);
    if (!this.host) {
      throw new Error(
        'SMTP provider selected (EMAIL_PROVIDER=smtp) but SMTP_HOST is not configured',
      );
    }
  }

  async send(_message: EmailMessage): Promise<void> {
    throw new Error(
      'SMTP provider not configured with a transport in this build',
    );
  }
}

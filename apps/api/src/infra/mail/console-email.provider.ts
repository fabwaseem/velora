import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import type { EmailMessage, EmailProvider } from './email-provider.js';

/** Development email provider: logs the message instead of sending it. */
@Injectable()
export class ConsoleEmailProvider implements EmailProvider {
  private readonly logger = new Logger(ConsoleEmailProvider.name);

  constructor(private readonly config?: ConfigService) {}

  async send(message: EmailMessage): Promise<void> {
    const from =
      message.from ??
      this.config?.get<string>('EMAIL_FROM') ??
      'VELORA <no-reply@velora.local>';
    this.logger.log(
      `EMAIL (console) from=${from} to=${message.to} subject="${message.subject}"\n${message.text ?? message.html}`,
    );
  }
}

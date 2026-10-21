import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { ConsoleEmailProvider } from './console-email.provider.js';
import { EMAIL_PROVIDER, type EmailProvider } from './email-provider.js';
import { SmtpEmailProvider } from './smtp-email.provider.js';

@Global()
@Module({
  providers: [
    ConsoleEmailProvider,
    {
      provide: EMAIL_PROVIDER,
      inject: [ConfigService],
      useFactory: (config: ConfigService): EmailProvider =>
        config.get<string>('EMAIL_PROVIDER') === 'smtp'
          ? new SmtpEmailProvider(config)
          : new ConsoleEmailProvider(config),
    },
  ],
  exports: [EMAIL_PROVIDER, ConsoleEmailProvider],
})
export class MailModule {}

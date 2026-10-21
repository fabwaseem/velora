import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AuthModule as BetterAuthModule } from '@thallesp/nestjs-better-auth';

import { AppConfigModule } from '../../config/app-config.module.js';
import { PrismaModule } from '../../infra/prisma/prisma.module.js';
import { PrismaService } from '../../infra/prisma/prisma.service.js';
import { createAuth } from './auth.js';

/**
 * VELORA auth module. Wraps @thallesp/nestjs-better-auth's AuthModule
 * (forRootAsync so the auth instance is built with the DI-managed
 * PrismaService and validated config). The library registers its
 * AuthGuard globally — every route requires a session unless marked
 * with the library's `@AllowAnonymous()` / `@OptionalAuth()`.
 *
 * The Better Auth handler is mounted at the auth instance's basePath,
 * `/api/v1/auth`, excluded from Nest's global prefix by the library.
 */
@Module({
  imports: [
    BetterAuthModule.forRootAsync({
      imports: [AppConfigModule, PrismaModule],
      inject: [PrismaService, ConfigService],
      useFactory: (prisma: PrismaService, config: ConfigService) => ({
        auth: createAuth(prisma, {
          BETTER_AUTH_SECRET: config.get<string>('BETTER_AUTH_SECRET'),
          BETTER_AUTH_URL: config.get<string>('BETTER_AUTH_URL'),
          WEB_ORIGIN: config.get<string>('WEB_ORIGIN'),
          GOOGLE_CLIENT_ID: config.get<string>('GOOGLE_CLIENT_ID'),
          GOOGLE_CLIENT_SECRET: config.get<string>('GOOGLE_CLIENT_SECRET'),
          GITHUB_CLIENT_ID: config.get<string>('GITHUB_CLIENT_ID'),
          GITHUB_CLIENT_SECRET: config.get<string>('GITHUB_CLIENT_SECRET'),
        }),
        // Nest's body parser is disabled in main.ts; the library re-adds
        // parsers for non-auth routes and this enables req.rawBody there.
        bodyParser: { rawBody: true },
      }),
    }),
  ],
  exports: [BetterAuthModule],
})
export class AuthModule {}

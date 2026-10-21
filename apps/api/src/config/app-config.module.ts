import { randomUUID } from 'node:crypto';

import { Global, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { LoggerModule } from 'nestjs-pino';

import { ENV, loadEnv, validateEnv, type Env } from './env.js';

/**
 * Application-wide configuration: validated env (@nestjs/config), the
 * validated {@link Env} object under the `ENV` token, and structured
 * logging (nestjs-pino) with correlation ids.
 *
 * Import this module once from the root AppModule (coordinator wiring).
 */
@Global()
@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validate: validateEnv,
      envFilePath: ['.env', 'apps/api/.env'],
    }),
    LoggerModule.forRoot({
      pinoHttp: {
        // Always JSON: simple, machine-readable, environment-independent.
        level: process.env.NODE_ENV === 'test' ? 'silent' : 'info',
        genReqId: (req, res) => {
          const header = req.headers['x-correlation-id'];
          const id =
            (Array.isArray(header) ? header[0] : header) ?? randomUUID();
          res.setHeader('x-correlation-id', id);
          return id;
        },
        autoLogging: true,
      },
    }),
  ],
  providers: [
    {
      provide: ENV,
      inject: [ConfigService],
      useFactory: (config: ConfigService): Env => {
        // Rebuild the raw map from ConfigService (which owns the loaded
        // .env) and run it through the same zod validation.
        const raw: Record<string, unknown> = {};
        for (const key of Object.keys(loadEnvShapeKeys)) {
          raw[key] = config.get<string>(key) ?? process.env[key];
        }
        return loadEnv(raw);
      },
    },
  ],
  exports: [ConfigModule, ENV],
})
export class AppConfigModule {}

const loadEnvShapeKeys: Record<string, true> = {
  NODE_ENV: true,
  PORT: true,
  DATABASE_URL: true,
  DATABASE_URL_TEST: true,
  REDIS_URL: true,
  BETTER_AUTH_SECRET: true,
  BETTER_AUTH_URL: true,
  WEB_ORIGIN: true,
  GOOGLE_CLIENT_ID: true,
  GOOGLE_CLIENT_SECRET: true,
  GITHUB_CLIENT_ID: true,
  GITHUB_CLIENT_SECRET: true,
  PAYMENT_PROVIDER: true,
  STRIPE_SECRET_KEY: true,
  STRIPE_WEBHOOK_SECRET: true,
  MOCK_WEBHOOK_SECRET: true,
  EMAIL_PROVIDER: true,
  EMAIL_FROM: true,
  SMTP_HOST: true,
  SMTP_PORT: true,
  SMTP_USER: true,
  SMTP_PASS: true,
  STORAGE_PROVIDER: true,
  RESERVATION_TTL_MINUTES: true,
  THROTTLE_LIMIT: true,
  THROTTLE_TTL_SECONDS: true,
};

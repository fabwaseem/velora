import { randomUUID } from 'node:crypto';

import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import type { NextFunction, Request, Response } from 'express';
import helmet from 'helmet';
import { Redis } from 'ioredis';
import { Logger } from 'nestjs-pino';

import { AppModule } from './app.module.js';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter.js';

const AUTH_RATE_LIMIT = 20;
const AUTH_RATE_WINDOW_SECONDS = 10 * 60;

/**
 * Stricter rate limiting for credential endpoints on top of the global
 * throttler: at most 20 POSTs per IP per 10 minutes to
 * /api/v1/auth/sign-in* or /api/v1/auth/sign-up*, counted in Redis.
 * Fails open when Redis is unavailable (the global throttler still applies).
 */
function createAuthRateLimitMiddleware(redis: Redis) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const path = req.path ?? req.url ?? '';
    const isAuthAttempt =
      req.method === 'POST' &&
      (path.startsWith('/api/v1/auth/sign-in') ||
        path.startsWith('/api/v1/auth/sign-up'));
    if (!isAuthAttempt) {
      next();
      return;
    }
    const ip = req.ip ?? req.socket.remoteAddress ?? 'unknown';
    const key = `velora:auth-rate:${ip}`;
    redis
      .incr(key)
      .then(async (count) => {
        if (count === 1) {
          await redis.expire(key, AUTH_RATE_WINDOW_SECONDS);
        }
        if (count > AUTH_RATE_LIMIT) {
          const header = req.headers['x-correlation-id'];
          const correlationId =
            (Array.isArray(header) ? header[0] : header) ?? randomUUID();
          res.status(429).json({
            statusCode: 429,
            error: 'Too Many Requests',
            message:
              'Too many authentication attempts. Please try again later.',
            path: req.originalUrl ?? req.url,
            timestamp: new Date().toISOString(),
            correlationId,
          });
          return;
        }
        next();
      })
      .catch(() => next());
  };
}

async function bootstrap(): Promise<void> {
  // NOTE (deviation from the scaffold's rawBody default, required by
  // @thallesp/nestjs-better-auth): Nest's body parser must be disabled so
  // Better Auth can read the raw auth request body. The library re-adds
  // JSON/urlencoded parsers for all non-auth routes, and `rawBody: true`
  // is enabled through AuthModule.forRoot({ bodyParser: { rawBody: true } })
  // in modules/auth, which preserves req.rawBody for webhook verification.
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bodyParser: false,
    bufferLogs: true,
  });
  app.useLogger(app.get(Logger));
  app.enableShutdownHooks();

  const config = app.get(ConfigService);
  const webOrigin =
    config.get<string>('WEB_ORIGIN') ??
    process.env.WEB_ORIGIN ??
    'http://localhost:3000';
  const port = config.get<number>('PORT') ?? 4000;

  app.setGlobalPrefix('api/v1');
  app.use(helmet());
  app.enableCors({ origin: webOrigin, credentials: true });
  app.useGlobalPipes(
    new ValidationPipe({ whitelist: true, transform: true }),
  );
  app.useGlobalFilters(new AllExceptionsFilter());

  // Auth rate limiting (Redis-backed, see above).
  const redis = new Redis(
    config.get<string>('REDIS_URL') ??
      process.env.REDIS_URL ??
      'redis://localhost:6379',
    { lazyConnect: true, maxRetriesPerRequest: null, enableReadyCheck: false },
  );
  redis.on('error', () => {
    // Fail open: errors are swallowed by the middleware's catch handler.
  });
  app.use(createAuthRateLimitMiddleware(redis));

  const document = SwaggerModule.createDocument(
    app,
    new DocumentBuilder()
      .setTitle('VELORA API')
      .setVersion('1.0')
      .addCookieAuth()
      .build(),
  );
  // SwaggerModule.setup paths are NOT affected by the global prefix:
  // this mounts the docs at /api/docs (not /api/v1/api/docs).
  SwaggerModule.setup('api/docs', app, document);

  await app.listen(port);
}

await bootstrap();

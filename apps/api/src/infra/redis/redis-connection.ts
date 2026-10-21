import { Redis } from 'ioredis';

/** Injection token for the shared ioredis client. */
export const REDIS_CLIENT = Symbol('REDIS_CLIENT');

export const CACHE_PREFIX = 'velora:';

/**
 * Creates a fresh ioredis connection suitable for BullMQ workers/queues
 * (`maxRetriesPerRequest: null` is required by BullMQ). Used by the
 * QueueModule and by code that needs its own dedicated connection
 * (BullMQ workers must not share a blocking connection).
 */
export function createRedisConnection(url?: string): Redis {
  return new Redis(url ?? process.env.REDIS_URL ?? 'redis://localhost:6379', {
    maxRetriesPerRequest: null,
    enableReadyCheck: false,
  });
}

/** Parses a redis:// URL into the plain connection options BullMQ accepts. */
export function redisConnectionOptions(url: string): {
  host: string;
  port: number;
  username?: string;
  password?: string;
  db?: number;
} {
  const parsed = new URL(url);
  return {
    host: parsed.hostname || 'localhost',
    port: parsed.port ? Number(parsed.port) : 6379,
    ...(parsed.username ? { username: decodeURIComponent(parsed.username) } : {}),
    ...(parsed.password ? { password: decodeURIComponent(parsed.password) } : {}),
    ...(parsed.pathname && parsed.pathname.length > 1
      ? { db: Number(parsed.pathname.slice(1)) }
      : {}),
  };
}

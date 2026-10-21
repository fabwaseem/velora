import { Inject, Injectable } from '@nestjs/common';
import type { Redis } from 'ioredis';

import { CACHE_PREFIX, REDIS_CLIENT } from './redis-connection.js';

@Injectable()
export class CacheService {
  constructor(@Inject(REDIS_CLIENT) private readonly redis: Redis) {}

  private prefixed(key: string): string {
    return key.startsWith(CACHE_PREFIX) ? key : `${CACHE_PREFIX}${key}`;
  }

  async getJson<T>(key: string): Promise<T | null> {
    const raw = await this.redis.get(this.prefixed(key));
    if (raw === null) return null;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return null;
    }
  }

  async setJson(
    key: string,
    value: unknown,
    ttlSeconds?: number,
  ): Promise<void> {
    const payload = JSON.stringify(value);
    if (ttlSeconds && ttlSeconds > 0) {
      await this.redis.set(this.prefixed(key), payload, 'EX', ttlSeconds);
    } else {
      await this.redis.set(this.prefixed(key), payload);
    }
  }

  async del(...keys: string[]): Promise<number> {
    if (keys.length === 0) return 0;
    return this.redis.del(...keys.map((k) => this.prefixed(k)));
  }

  /** Deletes every key under the given (unprefixed or prefixed) prefix using SCAN. */
  async delByPrefix(prefix: string): Promise<number> {
    const match = `${this.prefixed(prefix)}*`;
    let cursor = '0';
    let deleted = 0;
    do {
      const [next, keys] = await this.redis.scan(
        cursor,
        'MATCH',
        match,
        'COUNT',
        200,
      );
      cursor = next;
      if (keys.length > 0) {
        deleted += await this.redis.del(...keys);
      }
    } while (cursor !== '0');
    return deleted;
  }
}

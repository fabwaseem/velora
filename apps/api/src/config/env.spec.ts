import { describe, expect, it } from 'vitest';

import { loadEnv } from './env.js';

const valid: Record<string, unknown> = {
  NODE_ENV: 'development',
  PORT: '4000',
  DATABASE_URL: 'postgresql://velora:velora-dev-password@127.0.0.1:5432/velora',
  REDIS_URL: 'redis://localhost:6379',
  BETTER_AUTH_SECRET: 'a'.repeat(40),
  BETTER_AUTH_URL: 'http://localhost:4000',
  WEB_ORIGIN: 'http://localhost:3000',
  MOCK_WEBHOOK_SECRET: 'dev-mock-webhook-secret',
};

describe('loadEnv', () => {
  it('parses a valid environment and applies defaults', () => {
    const env = loadEnv(valid);
    expect(env.PORT).toBe(4000);
    expect(env.PAYMENT_PROVIDER).toBe('mock');
    expect(env.EMAIL_PROVIDER).toBe('console');
    expect(env.STORAGE_PROVIDER).toBe('url');
    expect(env.RESERVATION_TTL_MINUTES).toBe(30);
    expect(env.EMAIL_FROM).toContain('no-reply@velora.local');
  });

  it('treats empty optional values as unset', () => {
    const env = loadEnv({
      ...valid,
      GOOGLE_CLIENT_ID: '',
      GOOGLE_CLIENT_SECRET: '',
      SMTP_HOST: '',
    });
    expect(env.GOOGLE_CLIENT_ID).toBeUndefined();
    expect(env.SMTP_HOST).toBeUndefined();
  });

  it('coerces numeric strings', () => {
    const env = loadEnv({ ...valid, PORT: '4100', RESERVATION_TTL_MINUTES: '45' });
    expect(env.PORT).toBe(4100);
    expect(env.RESERVATION_TTL_MINUTES).toBe(45);
  });

  it('rejects a too-short BETTER_AUTH_SECRET with a multi-line error', () => {
    let caught: Error | undefined;
    try {
      loadEnv({ ...valid, BETTER_AUTH_SECRET: 'short' });
    } catch (error) {
      caught = error as Error;
    }
    expect(caught).toBeInstanceOf(Error);
    expect(caught?.message).toContain('Invalid environment configuration');
    expect(caught?.message).toContain('BETTER_AUTH_SECRET');
    expect(caught?.message.split('\n').length).toBeGreaterThan(1);
  });

  it('rejects a missing DATABASE_URL', () => {
    const { DATABASE_URL: _omit, ...rest } = valid;
    expect(() => loadEnv(rest)).toThrow(/DATABASE_URL/);
  });

  it('rejects an unknown PAYMENT_PROVIDER', () => {
    expect(() => loadEnv({ ...valid, PAYMENT_PROVIDER: 'paypal' })).toThrow(
      /PAYMENT_PROVIDER/,
    );
  });
});

import { z } from 'zod';

/** Injection token for the validated {@link Env} object. */
export const ENV = Symbol('ENV');

const emptyToUndefined = (value: unknown): unknown =>
  value === '' ? undefined : value;

/** Optional string where an empty value (common in .env templates) means "unset". */
const optionalString = z.preprocess(
  emptyToUndefined,
  z.string().min(1).optional(),
);

const numberWithDefault = (defaultValue: number) =>
  z.preprocess(
    (value: unknown) => {
      if (value === undefined || value === '') return defaultValue;
      if (typeof value === 'string') return Number(value);
      return value;
    },
    z.number().int().positive(),
  );

const optionalNumber = z.preprocess(
  (value: unknown) => {
    if (value === undefined || value === '') return undefined;
    if (typeof value === 'string') return Number(value);
    return value;
  },
  z.number().int().positive().optional(),
);

export const envSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'test', 'production'])
    .default('development'),
  PORT: numberWithDefault(4000),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  DATABASE_URL_TEST: optionalString,
  REDIS_URL: z.string().min(1, 'REDIS_URL is required'),
  BETTER_AUTH_SECRET: z
    .string()
    .min(32, 'BETTER_AUTH_SECRET must be at least 32 characters'),
  BETTER_AUTH_URL: z.string().min(1, 'BETTER_AUTH_URL is required'),
  WEB_ORIGIN: z.string().min(1, 'WEB_ORIGIN is required'),
  GOOGLE_CLIENT_ID: optionalString,
  GOOGLE_CLIENT_SECRET: optionalString,
  GITHUB_CLIENT_ID: optionalString,
  GITHUB_CLIENT_SECRET: optionalString,
  PAYMENT_PROVIDER: z.enum(['mock', 'stripe']).default('mock'),
  STRIPE_SECRET_KEY: optionalString,
  STRIPE_WEBHOOK_SECRET: optionalString,
  MOCK_WEBHOOK_SECRET: z.string().min(1, 'MOCK_WEBHOOK_SECRET is required'),
  EMAIL_PROVIDER: z.enum(['console', 'smtp']).default('console'),
  EMAIL_FROM: z.string().min(1).default('VELORA <no-reply@velora.local>'),
  SMTP_HOST: optionalString,
  SMTP_PORT: optionalNumber,
  SMTP_USER: optionalString,
  SMTP_PASS: optionalString,
  STORAGE_PROVIDER: z.string().min(1).default('url'),
  RESERVATION_TTL_MINUTES: numberWithDefault(30),
  THROTTLE_LIMIT: numberWithDefault(100),
  THROTTLE_TTL_SECONDS: numberWithDefault(60),
});

export type Env = z.infer<typeof envSchema>;

/**
 * Validates a raw environment map (usually `process.env`).
 * Throws a clear, multi-line error listing every problem when invalid.
 */
export function loadEnv(
  source: Record<string, unknown> = process.env,
): Env {
  const result = envSchema.safeParse(source);
  if (!result.success) {
    const lines = result.error.issues.map(
      (issue) => `  - ${issue.path.join('.') || '(root)'}: ${issue.message}`,
    );
    throw new Error(
      `Invalid environment configuration:\n${lines.join('\n')}`,
    );
  }
  return result.data;
}

/** Signature expected by `@nestjs/config`'s `ConfigModule.forRoot({ validate })`. */
export function validateEnv(config: Record<string, unknown>): Env {
  return loadEnv(config);
}

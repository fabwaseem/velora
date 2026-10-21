import { APIError, betterAuth } from 'better-auth';
import { prismaAdapter } from 'better-auth/adapters/prisma';

import type { PrismaClient } from '../../generated/prisma/client.js';

/** The final public base path of the Better Auth handler. */
export const AUTH_BASE_PATH = '/api/v1/auth';

export interface CreateAuthEnv {
  BETTER_AUTH_SECRET?: string;
  BETTER_AUTH_URL?: string;
  WEB_ORIGIN?: string;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  GITHUB_CLIENT_ID?: string;
  GITHUB_CLIENT_SECRET?: string;
}

function pick(env: CreateAuthEnv, key: keyof CreateAuthEnv): string | undefined {
  const value = env[key] ?? process.env[key];
  return value ? value : undefined;
}

interface AuditUserLike {
  id?: unknown;
  email?: unknown;
}

interface AuditSessionLike {
  id?: unknown;
  userId?: unknown;
  ipAddress?: unknown;
}

/**
 * Builds the Better Auth instance.
 *
 * Route layout: the @thallesp/nestjs-better-auth module mounts the handler
 * at `auth.options.basePath` and excludes it from Nest's global prefix, so
 * with the global prefix `api/v1` in main.ts the basePath must be set to
 * `/api/v1/auth` here — the final auth base path is `/api/v1/auth`
 * (e.g. POST /api/v1/auth/sign-in/email).
 */
export function createAuth(prisma: PrismaClient, env: CreateAuthEnv = {}) {
  const secret = pick(env, 'BETTER_AUTH_SECRET');
  if (!secret) {
    throw new Error('BETTER_AUTH_SECRET is required to create the auth instance');
  }
  const baseURL = pick(env, 'BETTER_AUTH_URL') ?? 'http://localhost:4000';
  const webOrigin = pick(env, 'WEB_ORIGIN') ?? 'http://localhost:3000';

  const googleId = pick(env, 'GOOGLE_CLIENT_ID');
  const googleSecret = pick(env, 'GOOGLE_CLIENT_SECRET');
  const githubId = pick(env, 'GITHUB_CLIENT_ID');
  const githubSecret = pick(env, 'GITHUB_CLIENT_SECRET');

  return betterAuth({
    secret,
    baseURL,
    basePath: AUTH_BASE_PATH,
    trustedOrigins: [webOrigin],
    database: prismaAdapter(prisma, { provider: 'postgresql' }),
    emailAndPassword: {
      enabled: true,
      // Verification-ready: sign-up does not send verification mail yet
      // (sendOnSignUp stays off); flip requireEmailVerification on when a
      // real mail transport is configured.
      requireEmailVerification: false,
    },
    user: {
      additionalFields: {
        role: {
          type: 'string',
          required: false,
          defaultValue: 'CUSTOMER',
          input: false,
        },
        tier: { type: 'string', required: false, input: false },
        memberSince: { type: 'string', required: false, input: false },
        phone: { type: 'string', required: false, input: true },
      },
    },
    socialProviders: {
      ...(googleId && googleSecret
        ? { google: { clientId: googleId, clientSecret: googleSecret } }
        : {}),
      ...(githubId && githubSecret
        ? { github: { clientId: githubId, clientSecret: githubSecret } }
        : {}),
    },
    databaseHooks: {
      user: {
        create: {
          after: async (user: AuditUserLike) => {
            // Audit via the passed prisma directly — AuditService cannot be
            // injected into this factory. Defensive: never break sign-up.
            try {
              await prisma.auditLog.create({
                data: {
                  actorId: typeof user.id === 'string' ? user.id : undefined,
                  actorEmail:
                    typeof user.email === 'string' ? user.email : undefined,
                  action: 'auth.sign_up',
                  entity: 'User',
                  entityId: typeof user.id === 'string' ? user.id : undefined,
                },
              });
            } catch {
              // intentionally swallowed
            }
          },
        },
      },
      session: {
        create: {
          before: async (session: AuditSessionLike) => {
            // Lockout: a soft-deleted or disabled account must never get
            // a new session, whatever the sign-in method (email, social).
            // This hook is the earliest point every session creation
            // passes through — it runs after password verification on
            // the email path, so it leaks nothing about account state
            // to unauthenticated callers. Existing sessions are killed
            // separately (revocation on delete/disable + the per-request
            // AccountStateGuard backstop).
            if (typeof session.userId !== 'string') return;
            const user = await prisma.user.findUnique({
              where: { id: session.userId },
              select: { deletedAt: true, disabled: true },
            });
            if (!user || user.deletedAt || user.disabled) {
              throw new APIError('FORBIDDEN', {
                message: 'This account has been deactivated.',
              });
            }
          },
          after: async (session: AuditSessionLike) => {
            try {
              await prisma.auditLog.create({
                data: {
                  actorId:
                    typeof session.userId === 'string'
                      ? session.userId
                      : undefined,
                  action: 'auth.sign_in',
                  entity: 'Session',
                  entityId:
                    typeof session.id === 'string' ? session.id : undefined,
                  ip:
                    typeof session.ipAddress === 'string'
                      ? session.ipAddress
                      : undefined,
                },
              });
            } catch {
              // intentionally swallowed
            }
          },
        },
      },
    },
  });
}

export type Auth = ReturnType<typeof createAuth>;

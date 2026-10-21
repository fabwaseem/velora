import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import type { AuthService } from '@thallesp/nestjs-better-auth';
import { describe, expect, it, vi } from 'vitest';

import type { PrismaService } from '../../infra/prisma/prisma.service.js';
import { AccountStateGuard } from './account-state.guard.js';

type UserState = { deletedAt: Date | null; disabled: boolean } | null;

function makeContext(
  request: unknown,
  userState: UserState,
  resolvedSession: { user: { id: string } } | null = null,
) {
  const findUnique = vi.fn(async () => userState);
  const getSession = vi.fn(async () => resolvedSession);
  const prisma = {
    user: { findUnique },
  } as unknown as PrismaService;
  const authService = {
    api: { getSession },
  } as unknown as AuthService;
  const context = {
    getType: () => 'http',
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
  return {
    guard: new AccountStateGuard(prisma, authService),
    context,
    findUnique,
    getSession,
  };
}

const sessionReq = { session: { user: { id: 'user-1' } } };

describe('AccountStateGuard', () => {
  it('allows requests without a session (auth guard owns those)', async () => {
    const { guard, context, findUnique } = makeContext({ session: null }, null);
    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(findUnique).not.toHaveBeenCalled();
  });

  it('allows an active user', async () => {
    const { guard, context } = makeContext(sessionReq, {
      deletedAt: null,
      disabled: false,
    });
    await expect(guard.canActivate(context)).resolves.toBe(true);
  });

  it('rejects a soft-deleted user with 401', async () => {
    const { guard, context } = makeContext(sessionReq, {
      deletedAt: new Date(),
      disabled: true,
    });
    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('rejects a disabled user with 401', async () => {
    const { guard, context } = makeContext(sessionReq, {
      deletedAt: null,
      disabled: true,
    });
    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('rejects when the user row is gone', async () => {
    const { guard, context } = makeContext(sessionReq, null);
    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('resolves the user id from request.user as a fallback', async () => {
    const { guard, context } = makeContext(
      { user: { id: 'user-1' } },
      { deletedAt: null, disabled: false },
    );
    await expect(guard.canActivate(context)).resolves.toBe(true);
  });

  it('self-resolves the session via Better Auth when it is not attached yet', async () => {
    // The guard can run before the library AuthGuard attaches
    // `request.session`; it must still enforce the lockout.
    const { guard, context, getSession } = makeContext(
      { headers: { cookie: 'better-auth.session_token=signed' } },
      { deletedAt: null, disabled: true },
      { user: { id: 'user-1' } },
    );
    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    expect(getSession).toHaveBeenCalled();
  });

  it('passes when self-resolution finds no session', async () => {
    const { guard, context, findUnique } = makeContext(
      { headers: {} },
      { deletedAt: null, disabled: true },
      null,
    );
    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(findUnique).not.toHaveBeenCalled();
  });
});

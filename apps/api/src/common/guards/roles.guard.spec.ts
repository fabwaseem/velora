import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { describe, expect, it, vi } from 'vitest';

import { RolesGuard } from './roles.guard.js';

function makeContext(request: unknown, requiredRoles?: string[]) {
  const reflector = {
    getAllAndOverride: vi.fn(() => requiredRoles),
  } as unknown as Reflector;
  const context = {
    getHandler: () => null,
    getClass: () => null,
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
  return { guard: new RolesGuard(reflector), context };
}

describe('RolesGuard', () => {
  it('allows when no roles are required', () => {
    const { guard, context } = makeContext({ session: null }, undefined);
    expect(guard.canActivate(context)).toBe(true);
  });

  it('allows a session user with a required role', () => {
    const { guard, context } = makeContext(
      { session: { user: { role: 'ADMIN' } } },
      ['ADMIN'],
    );
    expect(guard.canActivate(context)).toBe(true);
  });

  it('allows via request.user fallback', () => {
    const { guard, context } = makeContext(
      { user: { role: 'ADMIN' } },
      ['ADMIN'],
    );
    expect(guard.canActivate(context)).toBe(true);
  });

  it('denies a user without the required role', () => {
    const { guard, context } = makeContext(
      { session: { user: { role: 'CUSTOMER' } } },
      ['ADMIN'],
    );
    expect(guard.canActivate(context)).toBe(false);
  });

  it('denies anonymous requests on role-restricted routes', () => {
    const { guard, context } = makeContext(
      { session: null, user: null },
      ['ADMIN'],
    );
    expect(guard.canActivate(context)).toBe(false);
  });
});

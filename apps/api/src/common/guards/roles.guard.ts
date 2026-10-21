import {
  CanActivate,
  ExecutionContext,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';

import { ROLES_KEY } from '../decorators/roles.decorator.js';

function roleMatches(role: unknown, required: string[]): boolean {
  if (Array.isArray(role)) {
    return role.some((r) => typeof r === 'string' && required.includes(r));
  }
  if (typeof role === 'string') {
    return role
      .split(',')
      .map((r) => r.trim())
      .some((r) => required.includes(r));
  }
  return false;
}

/**
 * Allows the request when no `@Roles(...)` metadata is present, or when
 * the session user's role matches one of the required roles. The Better
 * Auth guard runs first and attaches `request.session` / `request.user`.
 */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<string[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!required || required.length === 0) return true;

    const request = context.switchToHttp().getRequest<{
      session?: { user?: { role?: unknown } | null } | null;
      user?: { role?: unknown } | null;
    }>();
    const role = request.session?.user?.role ?? request.user?.role;
    return roleMatches(role, required);
  }
}

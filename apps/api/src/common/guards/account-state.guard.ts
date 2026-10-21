import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { AuthService } from '@thallesp/nestjs-better-auth';
import { fromNodeHeaders } from 'better-auth/node';

import { PrismaService } from '../../infra/prisma/prisma.service.js';

interface SessionUserLike {
  id?: unknown;
}

/**
 * Lockout enforcement for soft-deleted / disabled accounts.
 *
 * Whenever a request carries a session, the backing user must still be
 * active — not soft-deleted (`deletedAt`) and not disabled (`disabled`)
 * — otherwise the request is rejected with 401, with no exceptions for
 * "read-only" routes. This is the per-request backstop behind session
 * revocation (delete-me and admin-disable delete the user's Session
 * rows) and the Better Auth `session.create.before` hook (which stops
 * new sessions being minted): even a session row that somehow survived
 * revocation is useless here.
 *
 * Ordering note: Nest gives no useful ordering guarantee between
 * multiple `APP_GUARD` providers, and in practice this guard runs
 * BEFORE the Better Auth library guard that attaches `request.session`.
 * So when the session is not attached yet, the guard resolves it itself
 * through the same `auth.api.getSession` call the library guard makes
 * (the session cookie is HMAC-signed, so the raw cookie value cannot
 * be looked up in the Session table directly).
 *
 * Requests without a session are left alone — the Better Auth guard
 * owns public / optional-auth / unauthenticated handling.
 */
@Injectable()
export class AccountStateGuard implements CanActivate {
  constructor(
    private readonly prisma: PrismaService,
    private readonly authService: AuthService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (context.getType() !== 'http') return true;
    const request = context.switchToHttp().getRequest<{
      headers?: Record<string, string | string[] | undefined>;
      session?: { user?: SessionUserLike | null } | null;
      user?: SessionUserLike | null;
    }>();

    const userId = await this.resolveUserId(request);
    if (!userId) return true;

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { deletedAt: true, disabled: true },
    });
    if (!user || user.deletedAt !== null || user.disabled) {
      throw new UnauthorizedException('This account is no longer active.');
    }
    return true;
  }

  private async resolveUserId(request: {
    headers?: Record<string, string | string[] | undefined>;
    session?: { user?: SessionUserLike | null } | null;
    user?: SessionUserLike | null;
  }): Promise<string | null> {
    const attached = request.session?.user?.id ?? request.user?.id;
    if (typeof attached === 'string' && attached.length > 0) return attached;

    try {
      const session = await this.authService.api.getSession({
        headers: fromNodeHeaders(request.headers ?? {}),
      });
      const id = session?.user?.id;
      return typeof id === 'string' && id.length > 0 ? id : null;
    } catch {
      // Defer to the Better Auth guard: it runs the same call and
      // produces the canonical response for malformed sessions.
      return null;
    }
  }
}

import { createParamDecorator, ExecutionContext } from '@nestjs/common';

export interface SessionUser {
  id: string;
  name?: string;
  email?: string;
  image?: string | null;
  role?: string;
  [key: string]: unknown;
}

/**
 * Extracts the authenticated user. The @thallesp/nestjs-better-auth
 * AuthGuard attaches `request.session` (a `{ session, user }` object)
 * and `request.user`; both shapes are honoured.
 */
export const CurrentUser = createParamDecorator(
  (data: string | undefined, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest<{
      user?: SessionUser | null;
      session?: { user?: SessionUser | null } | null;
    }>();
    const user = request.user ?? request.session?.user ?? null;
    if (!user) return null;
    return data ? (user as Record<string, unknown>)[data] : user;
  },
);

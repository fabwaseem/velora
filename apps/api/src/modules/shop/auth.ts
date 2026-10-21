import { BadRequestException, UnauthorizedException } from '@nestjs/common';
import type { ZodType } from 'zod';

/**
 * Minimal shape of the request as populated by the thallesp
 * better-auth integration: `request.session.user.id`.
 */
export interface ShopRequest {
  session?: {
    user?: {
      id?: string;
    } | null;
  } | null;
  user?: {
    id?: string;
  } | null;
}

/** Session user id, or 401 when there is no signed-in session. */
export function requireUserId(req: ShopRequest): string {
  const id = req.session?.user?.id ?? req.user?.id;
  if (!id) throw new UnauthorizedException();
  return id;
}

/** Parse a request body with a contracts zod schema (400 on failure). */
export function parseBody<T>(schema: ZodType<T>, body: unknown): T {
  const result = schema.safeParse(body ?? {});
  if (!result.success) {
    const first = result.error.issues[0];
    throw new BadRequestException(
      first ? `${first.path.join('.')}: ${first.message}`.replace(/^: /, '') : 'Invalid request body.',
    );
  }
  return result.data;
}

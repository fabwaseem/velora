import { SetMetadata } from '@nestjs/common';

export const ROLES_KEY = 'velora:roles';

/**
 * Restricts a route/controller to the given VELORA roles
 * (e.g. `@Roles('ADMIN')`). Enforced by `RolesGuard`; authentication
 * itself is handled by the Better Auth global guard. This key is
 * deliberately distinct from @thallesp/nestjs-better-auth's own "ROLES"
 * metadata so the two systems never misread each other.
 */
export const Roles = (...roles: string[]) => SetMetadata(ROLES_KEY, roles);

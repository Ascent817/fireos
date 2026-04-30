import { SetMetadata } from '@nestjs/common';
import { UserRole } from '@fireos/shared-types';

export const ROLES_KEY = 'roles';

/**
 * Restrict a route to users with the specified role(s).
 * Multiple roles are treated as OR (any one of them grants access).
 *
 * @example
 * @Roles(UserRole.ADMIN, UserRole.SYSTEM_ADMIN)
 * @Get('audit/events')
 * getAuditEvents() { ... }
 */
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);

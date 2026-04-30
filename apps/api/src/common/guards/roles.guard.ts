import { Injectable, CanActivate, ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { UserRole } from '@fireos/shared-types';
import { ROLES_KEY } from '../decorators/roles.decorator';
import { JwtPayload } from '../decorators/current-user.decorator';

/** Role hierarchy — higher index = more permissive */
const ROLE_HIERARCHY: UserRole[] = [
  UserRole.MEMBER,
  UserRole.OFFICER,
  UserRole.ADMIN,
  UserRole.SYSTEM_ADMIN,
];

/**
 * Enforces @Roles() on routes.
 * A user passes if their role is equal to or higher than any of the required roles.
 */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<UserRole[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    // No @Roles() decorator — route is accessible by any authenticated user
    if (!requiredRoles || requiredRoles.length === 0) return true;

    const request = context.switchToHttp().getRequest<{ user: JwtPayload }>();
    const user = request.user;

    if (!user) throw new ForbiddenException('Access denied');

    const userRoleLevel = ROLE_HIERARCHY.indexOf(user.role as UserRole);
    const minRequiredLevel = Math.min(
      ...requiredRoles.map((r) => ROLE_HIERARCHY.indexOf(r)),
    );

    if (userRoleLevel < minRequiredLevel) {
      throw new ForbiddenException('Insufficient permissions');
    }

    return true;
  }
}

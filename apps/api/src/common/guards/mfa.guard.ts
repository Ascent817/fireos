import { Injectable, CanActivate, ExecutionContext, ForbiddenException } from '@nestjs/common';
import { JwtPayload } from '../decorators/current-user.decorator';

/**
 * Ensures the current user has completed MFA verification.
 * Apply on any route where MFA completion is required beyond just being authenticated.
 *
 * Note: JwtAuthGuard already ensures the token is valid.
 * This guard additionally checks the mfaVerified flag in the token payload.
 */
@Injectable()
export class MfaGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<{ user: JwtPayload }>();
    const user = request.user;

    if (!user?.mfaVerified) {
      throw new ForbiddenException('MFA verification required');
    }

    return true;
  }
}

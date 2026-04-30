import {
  Injectable,
  UnauthorizedException,
  ForbiddenException,
  Logger,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../../config/prisma.service';
import { verifyPassword, needsRehash, hashPassword } from '@fireos/crypto';
import { SessionService } from './session.service';
import { MfaService } from './mfa.service';
import { JwtPayload } from '../../common/decorators/current-user.decorator';
import {
  MAX_FAILED_LOGIN_ATTEMPTS,
  BASE_LOCKOUT_DURATION_MS,
  MAX_LOCKOUT_DURATION_MS,
} from '@fireos/config';
import { EncryptedString } from '@fireos/crypto';

export interface LoginStep1Result {
  /** Temporary, short-lived token to use for MFA step */
  sessionToken: string;
  requiresMfa: boolean;
  /** Only returned when MFA is not enabled (should only happen in dev/initial setup) */
  tokens?: { accessToken: string; refreshToken: string; expiresIn: number };
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly sessionService: SessionService,
    private readonly mfaService: MfaService,
  ) {}

  /**
   * Step 1: Validate email/password.
   * If MFA is enabled, returns a short-lived session token for step 2.
   * If MFA is not enabled, returns full auth tokens (dev/initial-setup only).
   */
  async login(
    email: string,
    password: string,
    ipAddress?: string,
    userAgent?: string,
  ): Promise<LoginStep1Result> {
    const user = await this.prisma.user.findUnique({
      where: { email: email.toLowerCase() },
    });

    // Use constant-time comparison path to avoid user enumeration
    if (!user || user.deletedAt !== null) {
      await this.fakeHashCompare();
      throw new UnauthorizedException('Invalid credentials');
    }

    // Check account lockout
    if (user.lockedUntil && user.lockedUntil > new Date()) {
      const remaining = Math.ceil((user.lockedUntil.getTime() - Date.now()) / 1000);
      throw new ForbiddenException(
        `Account temporarily locked. Try again in ${remaining} seconds.`,
      );
    }

    if (!user.isActive) {
      await this.fakeHashCompare();
      throw new UnauthorizedException('Account is inactive');
    }

    const passwordValid = await verifyPassword(user.passwordHash, password);

    if (!passwordValid) {
      await this.recordFailedLogin(user.id, user.failedLoginCount);
      throw new UnauthorizedException('Invalid credentials');
    }

    // Successful password verification — reset lockout counters
    const updateData: {
      failedLoginCount: number;
      lockedUntil: null;
      lastLoginAt: Date;
      passwordHash?: string;
    } = {
      failedLoginCount: 0,
      lockedUntil: null,
      lastLoginAt: new Date(),
    };

    // Transparently rehash password if parameters have been updated
    if (needsRehash(user.passwordHash)) {
      updateData.passwordHash = await hashPassword(password);
    }

    await this.prisma.user.update({ where: { id: user.id }, data: updateData });

    if (user.mfaEnabled && user.mfaSecret) {
      // Issue a short-lived pre-MFA token (not a full access token)
      const preMfaToken = this.jwtService.sign(
        { sub: user.id, preMfa: true },
        { expiresIn: '5m' },
      );
      return { sessionToken: preMfaToken, requiresMfa: true };
    }

    // MFA not yet configured — issue full tokens
    // In production, you should enforce MFA enrollment for all users
    this.logger.warn(`User ${user.id} logged in without MFA — MFA enrollment required`);
    const { sessionId, refreshToken } = await this.sessionService.createSession({
      userId: user.id,
      ipAddress,
      userAgent,
    });

    const accessToken = this.issueAccessToken(user.id, user.email, user.role, user.stationId, sessionId, false);

    return {
      sessionToken: '',
      requiresMfa: false,
      tokens: { accessToken, refreshToken, expiresIn: 900 },
    };
  }

  /**
   * Step 2: Validate MFA TOTP code against the pre-MFA session token.
   * Returns full auth tokens on success.
   */
  async verifyMfa(
    sessionToken: string,
    totpCode: string,
    ipAddress?: string,
    userAgent?: string,
  ): Promise<AuthTokens> {
    let preMfaPayload: { sub: string; preMfa: boolean };
    try {
      preMfaPayload = this.jwtService.verify<{ sub: string; preMfa: boolean }>(sessionToken);
    } catch {
      throw new UnauthorizedException('Invalid or expired session token');
    }

    if (!preMfaPayload.preMfa) {
      throw new UnauthorizedException('Invalid session token type');
    }

    const user = await this.prisma.user.findUnique({
      where: { id: preMfaPayload.sub },
    });

    if (!user || !user.mfaSecret || !user.mfaEnabled) {
      throw new UnauthorizedException('MFA not configured for this user');
    }

    const isValid = this.mfaService.verifyCode(user.mfaSecret as EncryptedString, totpCode);
    if (!isValid) {
      this.logger.warn(`Failed MFA attempt for user ${user.id} from ${ipAddress}`);
      throw new UnauthorizedException('Invalid MFA code');
    }

    // Update MFA verification timestamp
    await this.prisma.user.update({
      where: { id: user.id },
      data: { mfaVerifiedAt: new Date() },
    });

    const { sessionId, refreshToken } = await this.sessionService.createSession({
      userId: user.id,
      ipAddress,
      userAgent,
    });

    const accessToken = this.issueAccessToken(user.id, user.email, user.role, user.stationId, sessionId, true);

    return { accessToken, refreshToken, expiresIn: 900 };
  }

  /** Refresh access token using a valid refresh token */
  async refreshAccessToken(sessionId: string, rawRefreshToken: string): Promise<AuthTokens> {
    const result = await this.sessionService.rotateRefreshToken(sessionId, rawRefreshToken);
    if (!result) {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }

    const session = await this.prisma.session.findFirst({
      where: { userId: { not: undefined }, revokedAt: null },
      orderBy: { createdAt: 'desc' },
    });

    if (!session) throw new UnauthorizedException('Session not found');

    const user = await this.prisma.user.findUnique({ where: { id: session.userId } });
    if (!user) throw new UnauthorizedException('User not found');

    const accessToken = this.issueAccessToken(user.id, user.email, user.role, user.stationId, session.id, true);

    return { accessToken, refreshToken: result.newRefreshToken, expiresIn: 900 };
  }

  /** Revoke the current session (logout) */
  async logout(sessionId: string): Promise<void> {
    await this.sessionService.revokeSession(sessionId);
  }

  private issueAccessToken(
    userId: string,
    email: string,
    role: string,
    stationId: string | null,
    sessionId: string,
    mfaVerified: boolean,
  ): string {
    const payload: JwtPayload = {
      sub: userId,
      email,
      role,
      stationId,
      sessionId,
      mfaVerified,
    };
    return this.jwtService.sign(payload);
  }

  private async recordFailedLogin(userId: string, currentCount: number): Promise<void> {
    const newCount = currentCount + 1;
    let lockedUntil: Date | undefined;

    if (newCount >= MAX_FAILED_LOGIN_ATTEMPTS) {
      // Exponential backoff: 2^(attempts - threshold) * base duration
      const exponent = newCount - MAX_FAILED_LOGIN_ATTEMPTS;
      const lockDuration = Math.min(
        BASE_LOCKOUT_DURATION_MS * Math.pow(2, exponent),
        MAX_LOCKOUT_DURATION_MS,
      );
      lockedUntil = new Date(Date.now() + lockDuration);
      this.logger.warn(`Account locked for user ${userId} until ${lockedUntil.toISOString()}`);
    }

    await this.prisma.user.update({
      where: { id: userId },
      data: {
        failedLoginCount: newCount,
        ...(lockedUntil ? { lockedUntil } : {}),
      },
    });
  }

  /**
   * Performs a fake Argon2id comparison to maintain constant-time behavior
   * when a user is not found, preventing user enumeration via timing attacks.
   */
  private async fakeHashCompare(): Promise<void> {
    // A real Argon2id hash — just wasted computation to match timing
    await verifyPassword(
      '$argon2id$v=19$m=19456,t=2,p=1$fakesalt00000000$fakehash0000000000000000000000000000000000000',
      'placeholder',
    ).catch(() => {
      // Expected to fail — we just need the time cost
    });
  }
}

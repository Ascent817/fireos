import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../config/prisma.service';
import { hashPassword } from '@fireos/crypto';
import { randomBytes } from 'crypto';

export interface CreateSessionOptions {
  userId: string;
  userAgent?: string;
  ipAddress?: string;
  expiresInDays?: number;
}

@Injectable()
export class SessionService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Creates a new session and returns the raw refresh token.
   * Only the hash is stored in the database.
   */
  async createSession(options: CreateSessionOptions): Promise<{ sessionId: string; refreshToken: string }> {
    const rawToken = randomBytes(48).toString('base64url');
    const tokenHash = await hashPassword(rawToken);
    const expiresInDays = options.expiresInDays ?? 7;
    const expiresAt = new Date(Date.now() + expiresInDays * 24 * 60 * 60 * 1000);

    const session = await this.prisma.session.create({
      data: {
        userId: options.userId,
        tokenHash,
        userAgent: options.userAgent,
        ipAddress: options.ipAddress,
        expiresAt,
      },
    });

    return { sessionId: session.id, refreshToken: rawToken };
  }

  /**
   * Validates a refresh token and rotates it (old token is revoked, new one issued).
   * Returns null if the token is invalid, expired, or already revoked.
   */
  async rotateRefreshToken(
    sessionId: string,
    rawToken: string,
  ): Promise<{ newRefreshToken: string } | null> {
    const session = await this.prisma.session.findUnique({ where: { id: sessionId } });

    if (
      !session ||
      session.revokedAt !== null ||
      session.expiresAt < new Date()
    ) {
      return null;
    }

    const { verifyPassword } = await import('@fireos/crypto');
    const isValid = await verifyPassword(session.tokenHash, rawToken);
    if (!isValid) return null;

    // Revoke old session and create a fresh one
    await this.prisma.session.update({
      where: { id: sessionId },
      data: { revokedAt: new Date() },
    });

    const newRawToken = randomBytes(48).toString('base64url');
    const newHash = await hashPassword(newRawToken);
    const newExpiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    await this.prisma.session.create({
      data: {
        userId: session.userId,
        tokenHash: newHash,
        userAgent: session.userAgent,
        ipAddress: session.ipAddress,
        expiresAt: newExpiresAt,
      },
    });

    return { newRefreshToken: newRawToken };
  }

  /** Revokes a specific session (logout). */
  async revokeSession(sessionId: string): Promise<void> {
    await this.prisma.session.updateMany({
      where: { id: sessionId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  /** Revokes all active sessions for a user (force-logout all devices). */
  async revokeAllUserSessions(userId: string): Promise<void> {
    await this.prisma.session.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }
}

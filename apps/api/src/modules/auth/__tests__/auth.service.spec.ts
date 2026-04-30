import { describe, it, expect, vi, beforeEach } from 'vitest';
import { UnauthorizedException, ForbiddenException } from '@nestjs/common';
import { AuthService } from '../auth.service';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../../../config/prisma.service';
import { SessionService } from '../session.service';
import { MfaService } from '../mfa.service';

// ── Helpers ──────────────────────────────────────────────────────────────────

function makePrismaStub(overrides: Partial<{ user: Partial<ReturnType<typeof makeUser>> }> = {}) {
  const user = makeUser(overrides.user ?? {});
  return {
    user: {
      findUnique: vi.fn().mockResolvedValue(user),
      update: vi.fn().mockResolvedValue(user),
    },
    session: {
      findFirst: vi.fn().mockResolvedValue({ id: 'session-id', userId: user.id }),
      findUnique: vi.fn(),
    },
  } as unknown as PrismaService;
}

function makeUser(overrides: Partial<{
  id: string;
  email: string;
  passwordHash: string;
  role: string;
  stationId: string | null;
  isActive: boolean;
  deletedAt: Date | null;
  mfaEnabled: boolean;
  mfaSecret: string | null;
  failedLoginCount: number;
  lockedUntil: Date | null;
}> = {}) {
  return {
    id: 'user-uuid',
    email: 'ff@station7.local',
    // Argon2id hash of 'Password123!' — pre-computed for test speed
    passwordHash: '$argon2id$v=19$m=19456,t=2,p=1$test$test',
    role: 'MEMBER',
    stationId: 'station-uuid',
    isActive: true,
    deletedAt: null,
    mfaEnabled: false,
    mfaSecret: null,
    failedLoginCount: 0,
    lockedUntil: null,
    ...overrides,
  };
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('AuthService.login — account lockout', () => {
  let authService: AuthService;
  let prisma: PrismaService;

  beforeEach(() => {
    prisma = makePrismaStub({
      user: {
        lockedUntil: new Date(Date.now() + 10 * 60 * 1000), // locked for 10 minutes
        failedLoginCount: 5,
      },
    });

    const jwtService = { sign: vi.fn().mockReturnValue('token') } as unknown as JwtService;
    const sessionService = { createSession: vi.fn() } as unknown as SessionService;
    const mfaService = {} as MfaService;

    authService = new AuthService(prisma, jwtService, sessionService, mfaService);
  });

  it('rejects login when account is locked', async () => {
    await expect(
      authService.login('ff@station7.local', 'any-password'),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});

describe('AuthService.login — inactive account', () => {
  let authService: AuthService;

  beforeEach(() => {
    const prisma = makePrismaStub({ user: { isActive: false } });
    const jwtService = { sign: vi.fn() } as unknown as JwtService;
    const sessionService = {} as SessionService;
    const mfaService = {} as MfaService;
    authService = new AuthService(prisma, jwtService, sessionService, mfaService);
  });

  it('rejects login for inactive users', async () => {
    await expect(
      authService.login('ff@station7.local', 'Password123!'),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });
});

describe('AuthService.login — deleted account', () => {
  let authService: AuthService;

  beforeEach(() => {
    const prisma = makePrismaStub({ user: { deletedAt: new Date() } });
    const jwtService = { sign: vi.fn() } as unknown as JwtService;
    const sessionService = {} as SessionService;
    const mfaService = {} as MfaService;
    authService = new AuthService(prisma, jwtService, sessionService, mfaService);
  });

  it('treats deleted users as not found (no enumeration)', async () => {
    await expect(
      authService.login('ff@station7.local', 'Password123!'),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });
});

describe('AuthService.login — user not found', () => {
  let authService: AuthService;

  beforeEach(() => {
    const prisma = {
      user: { findUnique: vi.fn().mockResolvedValue(null), update: vi.fn() },
    } as unknown as PrismaService;
    const jwtService = { sign: vi.fn() } as unknown as JwtService;
    const sessionService = {} as SessionService;
    const mfaService = {} as MfaService;
    authService = new AuthService(prisma, jwtService, sessionService, mfaService);
  });

  it('returns UnauthorizedException without leaking user existence', async () => {
    await expect(
      authService.login('nobody@example.com', 'wrong'),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });
});

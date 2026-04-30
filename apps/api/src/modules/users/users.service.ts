import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../../config/prisma.service';
import { hashPassword } from '@fireos/crypto';
import { UserRole, UserRank } from '@fireos/shared-types';

export interface CreateUserData {
  email: string;
  temporaryPassword: string;
  firstName: string;
  lastName: string;
  badgeNumber?: string;
  rank?: UserRank;
  role?: UserRole;
  stationId?: string;
}

export interface UpdateUserData {
  firstName?: string;
  lastName?: string;
  badgeNumber?: string;
  rank?: UserRank;
  role?: UserRole;
  isActive?: boolean;
}

/** Columns safe to return in API responses — never include passwordHash or mfaSecret */
const SAFE_USER_SELECT = {
  id: true,
  email: true,
  firstName: true,
  lastName: true,
  badgeNumber: true,
  rank: true,
  role: true,
  mfaEnabled: true,
  stationId: true,
  isActive: true,
  lastLoginAt: true,
  createdAt: true,
  updatedAt: true,
} as const;

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(stationId: string) {
    return this.prisma.user.findMany({
      where: { stationId, deletedAt: null },
      select: SAFE_USER_SELECT,
      orderBy: [{ rank: 'asc' }, { lastName: 'asc' }],
    });
  }

  async findOne(id: string, stationId: string) {
    const user = await this.prisma.user.findFirst({
      where: { id, stationId, deletedAt: null },
      select: SAFE_USER_SELECT,
    });
    if (!user) throw new NotFoundException('User not found');
    return user;
  }

  async create(data: CreateUserData) {
    const existing = await this.prisma.user.findUnique({ where: { email: data.email.toLowerCase() } });
    if (existing) throw new ConflictException('A user with this email already exists');

    const passwordHash = await hashPassword(data.temporaryPassword);

    return this.prisma.user.create({
      data: {
        email: data.email.toLowerCase(),
        passwordHash,
        firstName: data.firstName,
        lastName: data.lastName,
        badgeNumber: data.badgeNumber,
        rank: data.rank ?? UserRank.FIREFIGHTER,
        role: data.role ?? UserRole.MEMBER,
        stationId: data.stationId,
      },
      select: SAFE_USER_SELECT,
    });
  }

  async update(id: string, stationId: string, data: UpdateUserData) {
    await this.findOne(id, stationId); // throws if not found
    return this.prisma.user.update({
      where: { id },
      data,
      select: SAFE_USER_SELECT,
    });
  }

  async deactivate(id: string, stationId: string) {
    await this.findOne(id, stationId);
    return this.prisma.user.update({
      where: { id },
      data: { isActive: false, deletedAt: new Date() },
      select: SAFE_USER_SELECT,
    });
  }
}

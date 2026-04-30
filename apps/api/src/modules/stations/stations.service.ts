import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../config/prisma.service';
import { ApparatusStatus } from '@fireos/shared-types';

@Injectable()
export class StationsService {
  constructor(private readonly prisma: PrismaService) {}

  async findById(id: string) {
    const station = await this.prisma.station.findFirst({
      where: { id, deletedAt: null },
    });
    if (!station) throw new NotFoundException('Station not found');
    return station;
  }

  /**
   * Returns a dashboard summary for a station:
   * apparatus status, active memos count, personnel on current shift, etc.
   */
  async getDashboard(stationId: string) {
    const [station, apparatus, activeMemos, assetsNeedingInspection, currentShift] =
      await Promise.all([
        this.prisma.station.findFirstOrThrow({ where: { id: stationId, deletedAt: null } }),
        this.prisma.apparatus.findMany({
          where: { stationId, deletedAt: null },
          select: {
            id: true,
            unitDesignator: true,
            type: true,
            status: true,
            nextInspection: true,
          },
          orderBy: { unitDesignator: 'asc' },
        }),
        this.prisma.memo.count({
          where: {
            stationId,
            deletedAt: null,
            OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
          },
        }),
        this.prisma.asset.count({
          where: {
            stationId,
            deletedAt: null,
            status: { in: [ApparatusStatus.IN_SERVICE, ApparatusStatus.RESERVE] },
            nextInspection: { lte: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) }, // due within 30 days
          },
        }),
        this.prisma.shift.findFirst({
          where: { stationId, status: 'ACTIVE' },
          include: {
            assignments: {
              include: {
                user: {
                  select: {
                    id: true,
                    firstName: true,
                    lastName: true,
                    badgeNumber: true,
                    rank: true,
                    role: true,
                    isActive: true,
                  },
                },
              },
            },
          },
        }),
      ]);

    const personnelOnShift = currentShift?.assignments.map((a) => a.user) ?? [];

    return {
      station,
      apparatus,
      personnelOnShift,
      activeMemosCount: activeMemos,
      assetsRequiringInspectionCount: assetsNeedingInspection,
      pendingHandoverCount: 0, // Implemented in Phase 3
      currentShiftId: currentShift?.id ?? null,
    };
  }

  async getApparatus(stationId: string) {
    return this.prisma.apparatus.findMany({
      where: { stationId, deletedAt: null },
      orderBy: { unitDesignator: 'asc' },
    });
  }

  async createApparatus(stationId: string, data: {
    unitDesignator: string;
    type: string;
    make?: string;
    model?: string;
    year?: number;
    vin?: string;
  }) {
    return this.prisma.apparatus.create({
      data: { ...data, stationId } as Parameters<typeof this.prisma.apparatus.create>[0]['data'],
    });
  }

  async updateApparatusStatus(
    apparatusId: string,
    stationId: string,
    status: ApparatusStatus,
  ) {
    const apparatus = await this.prisma.apparatus.findFirst({
      where: { id: apparatusId, stationId, deletedAt: null },
    });
    if (!apparatus) throw new NotFoundException('Apparatus not found');

    return this.prisma.apparatus.update({
      where: { id: apparatusId },
      data: { status },
    });
  }
}

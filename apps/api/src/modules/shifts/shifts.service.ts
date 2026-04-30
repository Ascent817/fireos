/**
 * ShiftsService — shift lifecycle and digital handover.
 *
 * Shift lifecycle:
 *   start → ACTIVE → (personnel assigned during shift) → end → COMPLETED
 *
 * Handover lifecycle:
 *   createHandover → PENDING
 *   (incoming crew signs off one by one)
 *   all signed → COMPLETED
 *
 * The handover summary is auto-generated from:
 *   - Voice logs created during the shift
 *   - Memos active during the shift
 *   - Any additional notes the outgoing crew provides
 *
 * Multi-tenant: all queries scoped to stationId from the JWT.
 * OFFICER+ required to start/end shifts and create handovers.
 * Any authenticated station member can sign a handover for themselves.
 */
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../config/prisma.service';
import { StartShiftDto, EndShiftDto, AssignPersonnelDto, ListShiftsDto } from './dto/shift.dto';
import { CreateHandoverDto, SignoffHandoverDto } from './dto/handover.dto';
import { DEFAULT_PAGE_SIZE } from '@fireos/config';
import { ShiftStatus } from '@prisma/client';

@Injectable()
export class ShiftsService {
  private readonly logger = new Logger(ShiftsService.name);

  constructor(private readonly prisma: PrismaService) {}

  // ─── Shifts ────────────────────────────────────────────────────────────────

  /** Start a new shift. Enforces single active shift per station. */
  async startShift(stationId: string, dto: StartShiftDto, userId: string) {
    // Enforce one active shift at a time per station
    const existing = await this.prisma.shift.findFirst({
      where: { stationId, status: ShiftStatus.ACTIVE },
    });
    if (existing) {
      throw new BadRequestException(
        `A shift (${existing.shiftLabel}) is already active. End it before starting a new one.`,
      );
    }

    const shift = await this.prisma.shift.create({
      data: {
        stationId,
        shiftLabel: dto.shiftLabel,
        startTime: new Date(),
        status: ShiftStatus.ACTIVE,
        assignments: dto.personnelIds?.length
          ? {
              create: dto.personnelIds.map((uid) => ({ userId: uid })),
            }
          : undefined,
      },
      include: {
        assignments: {
          include: {
            user: { select: { id: true, firstName: true, lastName: true, rank: true } },
          },
        },
      },
    });

    this.logger.log(`Shift started: ${shift.shiftLabel} at station ${stationId} by user ${userId}`);
    return shift;
  }

  /** End the currently active shift and mark it COMPLETED. */
  async endShift(shiftId: string, stationId: string, _dto: EndShiftDto, userId: string) {
    const shift = await this.prisma.shift.findFirst({
      where: { id: shiftId, stationId, status: ShiftStatus.ACTIVE },
    });
    if (!shift) throw new NotFoundException('Active shift not found');

    const updated = await this.prisma.shift.update({
      where: { id: shiftId },
      data: { status: ShiftStatus.COMPLETED, endTime: new Date() },
    });

    this.logger.log(`Shift ended: ${shift.shiftLabel} by user ${userId}`);
    return updated;
  }

  /** List shifts for the station with optional status filter and cursor pagination. */
  async listShifts(stationId: string, query: ListShiftsDto) {
    const limit = query.limit ?? DEFAULT_PAGE_SIZE;

    const [items, total] = await Promise.all([
      this.prisma.shift.findMany({
        where: {
          stationId,
          ...(query.status && { status: query.status as ShiftStatus }),
        },
        include: {
          assignments: {
            include: {
              user: { select: { id: true, firstName: true, lastName: true, rank: true } },
            },
          },
          handover: { select: { id: true, status: true, completedAt: true } },
          _count: { select: { voiceLogs: true } },
        },
        orderBy: { startTime: 'desc' },
        take: limit + 1,
        ...(query.cursor && { cursor: { id: query.cursor }, skip: 1 }),
      }),
      this.prisma.shift.count({
        where: {
          stationId,
          ...(query.status && { status: query.status as ShiftStatus }),
        },
      }),
    ]);

    const hasNextPage = items.length > limit;
    const data = hasNextPage ? items.slice(0, limit) : items;
    return { data, meta: { total, hasNextPage, nextCursor: data.at(-1)?.id } };
  }

  /** Get a single shift by ID. */
  async getShift(shiftId: string, stationId: string) {
    const shift = await this.prisma.shift.findFirst({
      where: { id: shiftId, stationId },
      include: {
        assignments: {
          include: {
            user: {
              select: { id: true, firstName: true, lastName: true, rank: true, badgeNumber: true },
            },
          },
        },
        handover: {
          include: {
            signoffs: {
              include: {
                user: { select: { id: true, firstName: true, lastName: true } },
              },
            },
          },
        },
        _count: { select: { voiceLogs: true } },
      },
    });
    if (!shift) throw new NotFoundException('Shift not found');
    return shift;
  }

  /** Assign a personnel member to an active shift. */
  async assignPersonnel(shiftId: string, stationId: string, dto: AssignPersonnelDto) {
    const shift = await this.prisma.shift.findFirst({
      where: { id: shiftId, stationId, status: ShiftStatus.ACTIVE },
    });
    if (!shift) throw new NotFoundException('Active shift not found');

    // Check the user belongs to the same station
    const user = await this.prisma.user.findFirst({
      where: { id: dto.userId, stationId, isActive: true, deletedAt: null },
    });
    if (!user) throw new NotFoundException('User not found in this station');

    // Upsert assignment (idempotent)
    return this.prisma.shiftAssignment.upsert({
      where: { shiftId_userId: { shiftId, userId: dto.userId } },
      create: { shiftId, userId: dto.userId, role: dto.role ?? null },
      update: { role: dto.role ?? null },
      include: {
        user: { select: { id: true, firstName: true, lastName: true, rank: true } },
      },
    });
  }

  // ─── Handover ──────────────────────────────────────────────────────────────

  /**
   * Create a digital handover for a completed shift.
   * Auto-generates a summary from the shift's voice logs and active memos.
   */
  async createHandover(
    shiftId: string,
    stationId: string,
    dto: CreateHandoverDto,
    _userId: string,
  ) {
    const shift = await this.prisma.shift.findFirst({
      where: { id: shiftId, stationId },
      include: {
        voiceLogs: {
          where: { status: 'CONFIRMED', deletedAt: null },
          orderBy: { recordedAt: 'asc' },
          select: {
            category: true,
            priority: true,
            editedTranscript: true,
            redactedTranscript: true,
            recordedAt: true,
            apparatus: { select: { unitDesignator: true } },
          },
        },
        handover: true,
      },
    });

    if (!shift) throw new NotFoundException('Shift not found');
    if (shift.handover) throw new BadRequestException('Handover already exists for this shift');
    if (shift.status === ShiftStatus.ACTIVE) {
      throw new BadRequestException('End the shift before creating a handover');
    }

    // Fetch active memos for the station (created during or before the shift)
    const activeMemos = await this.prisma.memo.findMany({
      where: {
        stationId,
        deletedAt: null,
        OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
      },
      orderBy: [{ isPinned: 'desc' }, { priority: 'desc' }],
      select: { title: true, content: true, priority: true, isPinned: true },
      take: 20,
    });

    // Build auto-generated summary
    const summary = this.buildHandoverSummary(shift, activeMemos, dto.additionalNotes);

    // Create handover with incoming crew sign-off slots
    const handover = await this.prisma.handover.create({
      data: {
        outgoingShiftId: shiftId,
        summary,
        status: 'PENDING',
        signoffs: {
          create: dto.incomingCrewIds.map((uid) => ({ userId: uid, acknowledged: false })),
        },
      },
      include: {
        signoffs: {
          include: {
            user: { select: { id: true, firstName: true, lastName: true } },
          },
        },
      },
    });

    this.logger.log(
      `Handover created for shift ${shiftId}: ${dto.incomingCrewIds.length} crew members`,
    );
    return handover;
  }

  /** Incoming crew member signs off on a handover. */
  async signoffHandover(
    handoverId: string,
    stationId: string,
    userId: string,
    dto: SignoffHandoverDto,
  ) {
    // Verify handover belongs to this station
    const handover = await this.prisma.handover.findFirst({
      where: {
        id: handoverId,
        outgoingShift: { stationId },
      },
      include: {
        signoffs: true,
      },
    });

    if (!handover) throw new NotFoundException('Handover not found');
    if (handover.status === 'COMPLETED') {
      throw new BadRequestException('Handover is already fully signed off');
    }

    // Find the signoff record for this user
    const mySignoff = handover.signoffs.find((s) => s.userId === userId);
    if (!mySignoff) {
      throw new ForbiddenException('You are not listed as incoming crew for this handover');
    }
    if (mySignoff.acknowledged) {
      throw new BadRequestException('You have already signed off on this handover');
    }

    // Record the sign-off
    await this.prisma.handoverSignoff.update({
      where: { id: mySignoff.id },
      data: {
        acknowledged: true,
        signedAt: new Date(),
        notes: dto.notes ?? null,
      },
    });

    // Check if all crew members have signed off → complete the handover
    const remainingUnsigned = handover.signoffs.filter(
      (s) => !s.acknowledged && s.userId !== userId,
    ).length;

    if (remainingUnsigned === 0) {
      await this.prisma.handover.update({
        where: { id: handoverId },
        data: { status: 'COMPLETED', completedAt: new Date() },
      });
      this.logger.log(`Handover ${handoverId} completed — all crew signed off`);
    }

    return { success: true, allSigned: remainingUnsigned === 0 };
  }

  /** Get a handover with all sign-off details. */
  async getHandover(handoverId: string, stationId: string) {
    const handover = await this.prisma.handover.findFirst({
      where: { id: handoverId, outgoingShift: { stationId } },
      include: {
        outgoingShift: {
          select: { id: true, shiftLabel: true, startTime: true, endTime: true },
        },
        signoffs: {
          include: {
            user: {
              select: { id: true, firstName: true, lastName: true, rank: true, badgeNumber: true },
            },
          },
          orderBy: { createdAt: 'asc' },
        },
      },
    });
    if (!handover) throw new NotFoundException('Handover not found');
    return handover;
  }

  // ─── NERIS Export ──────────────────────────────────────────────────────────

  /**
   * Export all station data as a NERIS-aligned JSON structure.
   * This is a bulk export for reporting compliance.
   */
  async exportStationData(stationId: string) {
    const [station, apparatus, shifts, assets, voiceLogs, memos] = await Promise.all([
      this.prisma.station.findUnique({ where: { id: stationId } }),
      this.prisma.apparatus.findMany({
        where: { stationId, deletedAt: null },
        orderBy: { unitDesignator: 'asc' },
      }),
      this.prisma.shift.findMany({
        where: { stationId },
        include: {
          assignments: {
            include: {
              user: { select: { id: true, firstName: true, lastName: true, rank: true } },
            },
          },
          handover: {
            include: {
              signoffs: {
                include: { user: { select: { id: true, firstName: true, lastName: true } } },
              },
            },
          },
          _count: { select: { voiceLogs: true } },
        },
        orderBy: { startTime: 'desc' },
        take: 90, // last 90 shifts ~ 3 months for a typical 24h shift schedule
      }),
      this.prisma.asset.findMany({
        where: { stationId, deletedAt: null },
        orderBy: [{ type: 'asc' }, { name: 'asc' }],
      }),
      this.prisma.voiceLog.findMany({
        where: { stationId, status: 'CONFIRMED', deletedAt: null },
        select: {
          id: true,
          category: true,
          priority: true,
          redactedTranscript: true,
          editedTranscript: true,
          phiDetected: true,
          confirmedAt: true,
          recordedAt: true,
          user: { select: { id: true, firstName: true, lastName: true } },
          apparatus: { select: { unitDesignator: true } },
        },
        orderBy: { recordedAt: 'desc' },
        take: 500,
      }),
      this.prisma.memo.findMany({
        where: { stationId, deletedAt: null },
        orderBy: { createdAt: 'desc' },
        take: 100,
      }),
    ]);

    if (!station) throw new NotFoundException('Station not found');

    return {
      exportedAt: new Date().toISOString(),
      exportVersion: '1.0',
      nerisAligned: true,
      station: {
        id: station.id,
        name: station.name,
        stationNumber: station.stationNumber,
        nerisEntityId: station.nerisEntityId,
        address: `${station.address}, ${station.city}, ${station.state} ${station.zipCode}`,
        timezone: station.timezone,
      },
      apparatus,
      shifts,
      assets,
      voiceLogs,
      memos,
    };
  }

  // ─── Private Helpers ───────────────────────────────────────────────────────

  private buildHandoverSummary(
    shift: {
      shiftLabel: string;
      startTime: Date;
      endTime: Date | null;
      voiceLogs: Array<{
        category: string;
        priority: string;
        editedTranscript: string | null;
        redactedTranscript: string | null;
        recordedAt: Date;
        apparatus: { unitDesignator: string } | null;
      }>;
    },
    memos: Array<{ title: string; content: string; priority: string; isPinned: boolean }>,
    additionalNotes?: string,
  ): string {
    const lines: string[] = [];

    lines.push(`# ${shift.shiftLabel} Handover Summary`);
    lines.push(
      `**Period:** ${shift.startTime.toISOString()} → ${shift.endTime?.toISOString() ?? 'ongoing'}`,
    );
    lines.push('');

    if (additionalNotes) {
      lines.push('## Outgoing Crew Notes');
      lines.push(additionalNotes);
      lines.push('');
    }

    // Group voice logs by category
    if (shift.voiceLogs.length > 0) {
      lines.push('## Shift Activity (Confirmed Voice Logs)');
      const byCategory = shift.voiceLogs.reduce<Record<string, typeof shift.voiceLogs>>(
        (acc, log) => {
          const cat = log.category;
          if (!acc[cat]) acc[cat] = [];
          acc[cat]?.push(log);
          return acc;
        },
        {},
      );

      for (const [category, logs] of Object.entries(byCategory)) {
        lines.push(`\n### ${category.replace(/_/g, ' ')}`);
        for (const log of logs) {
          const transcript = log.editedTranscript ?? log.redactedTranscript ?? '(no transcript)';
          const apparatus = log.apparatus ? ` [${log.apparatus.unitDesignator}]` : '';
          const priority = log.priority !== 'NORMAL' ? ` ⚠️ ${log.priority}` : '';
          lines.push(`- ${apparatus}${priority} ${transcript.trim()}`);
        }
      }
      lines.push('');
    }

    // Active memos
    if (memos.length > 0) {
      lines.push('## Active Station Memos');
      for (const memo of memos) {
        const pin = memo.isPinned ? '📌 ' : '';
        lines.push(
          `- ${pin}**${memo.title}** (${memo.priority}): ${memo.content.slice(0, 200)}...`,
        );
      }
    }

    return lines.join('\n');
  }
}

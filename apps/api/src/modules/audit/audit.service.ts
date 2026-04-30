import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../config/prisma.service';
import { DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE } from '@fireos/config';

export interface AuditQueryOptions {
  stationId?: string;
  actorId?: string;
  resource?: string;
  action?: string;
  success?: boolean;
  from?: Date;
  to?: Date;
  cursor?: string;
  limit?: number;
}

@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  async findEvents(options: AuditQueryOptions) {
    const limit = Math.min(options.limit ?? DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE);

    const events = await this.prisma.auditEvent.findMany({
      where: {
        ...(options.actorId ? { actorId: options.actorId } : {}),
        ...(options.resource ? { resource: options.resource } : {}),
        ...(options.action ? { action: { contains: options.action } } : {}),
        ...(options.success !== undefined ? { success: options.success } : {}),
        ...(options.from || options.to
          ? {
              timestamp: {
                ...(options.from ? { gte: options.from } : {}),
                ...(options.to ? { lte: options.to } : {}),
              },
            }
          : {}),
      },
      include: {
        actor: {
          select: { id: true, email: true, firstName: true, lastName: true },
        },
      },
      orderBy: { timestamp: 'desc' },
      take: limit + 1, // Fetch one extra to determine hasMore
      ...(options.cursor ? { cursor: { id: options.cursor }, skip: 1 } : {}),
    });

    const hasMore = events.length > limit;
    const data = hasMore ? events.slice(0, limit) : events;
    const nextCursor = hasMore ? (data[data.length - 1]?.id ?? null) : null;

    return {
      data,
      pagination: { nextCursor, hasMore },
    };
  }
}

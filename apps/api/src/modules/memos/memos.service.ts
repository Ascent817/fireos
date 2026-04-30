import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../../config/prisma.service';
import { Priority } from '@fireos/shared-types';

export interface CreateMemoData {
  title: string;
  content: string;
  priority?: Priority;
  isPinned?: boolean;
  expiresAt?: Date;
}

@Injectable()
export class MemosService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(stationId: string) {
    return this.prisma.memo.findMany({
      where: {
        stationId,
        deletedAt: null,
        OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
      },
      orderBy: [{ isPinned: 'desc' }, { priority: 'desc' }, { createdAt: 'desc' }],
    });
  }

  async findOne(id: string, stationId: string) {
    const memo = await this.prisma.memo.findFirst({
      where: { id, stationId, deletedAt: null },
    });
    if (!memo) throw new NotFoundException('Memo not found');
    return memo;
  }

  async create(stationId: string, authorId: string, data: CreateMemoData) {
    return this.prisma.memo.create({
      data: {
        stationId,
        authorId,
        title: data.title,
        content: data.content,
        priority: data.priority ?? Priority.NORMAL,
        isPinned: data.isPinned ?? false,
        expiresAt: data.expiresAt,
      },
    });
  }

  async update(id: string, stationId: string, requesterId: string, requesterRole: string, data: Partial<CreateMemoData>) {
    const memo = await this.findOne(id, stationId);

    // Authors can edit their own memos; OFFICERs+ can edit any
    const canEdit = memo.authorId === requesterId || ['OFFICER', 'ADMIN', 'SYSTEM_ADMIN'].includes(requesterRole);
    if (!canEdit) throw new ForbiddenException('Only the author or an officer can edit this memo');

    return this.prisma.memo.update({
      where: { id },
      data,
    });
  }

  async delete(id: string, stationId: string, requesterId: string, requesterRole: string) {
    const memo = await this.findOne(id, stationId);
    const canDelete = memo.authorId === requesterId || ['OFFICER', 'ADMIN', 'SYSTEM_ADMIN'].includes(requesterRole);
    if (!canDelete) throw new ForbiddenException('Only the author or an officer can delete this memo');

    return this.prisma.memo.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }
}

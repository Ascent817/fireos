import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../config/prisma.service';
import { AssetType, AssetStatus } from '@fireos/shared-types';
import { PPE_MAX_SERVICE_LIFE_YEARS } from '@fireos/config';

export interface CreateAssetData {
  name: string;
  type: AssetType;
  serialNumber?: string;
  manufacturer?: string;
  modelNumber?: string;
  apparatusId?: string;
  purchaseDate?: Date;
  warrantyExpiry?: Date;
  lastInspection?: Date;
  nextInspection?: Date;
  nfpaStandard?: string;
  notes?: string;
  manufactureDate?: Date;
}

@Injectable()
export class AssetsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(stationId: string, type?: AssetType) {
    return this.prisma.asset.findMany({
      where: {
        stationId,
        deletedAt: null,
        ...(type ? { type } : {}),
      },
      orderBy: [{ type: 'asc' }, { name: 'asc' }],
    });
  }

  async findExpiringInspections(stationId: string, withinDays = 30) {
    const cutoff = new Date(Date.now() + withinDays * 24 * 60 * 60 * 1000);
    return this.prisma.asset.findMany({
      where: {
        stationId,
        deletedAt: null,
        status: AssetStatus.IN_SERVICE,
        nextInspection: { lte: cutoff },
      },
      orderBy: { nextInspection: 'asc' },
    });
  }

  async findOne(id: string, stationId: string) {
    const asset = await this.prisma.asset.findFirst({
      where: { id, stationId, deletedAt: null },
    });
    if (!asset) throw new NotFoundException('Asset not found');
    return asset;
  }

  async create(stationId: string, data: CreateAssetData) {
    // Calculate NFPA 1851 retirement date for PPE (10-year maximum service life)
    let retirementDate: Date | null = null;
    if (data.type === AssetType.PPE && data.manufactureDate) {
      retirementDate = new Date(data.manufactureDate);
      retirementDate.setFullYear(retirementDate.getFullYear() + PPE_MAX_SERVICE_LIFE_YEARS);
    }

    return this.prisma.asset.create({
      data: {
        stationId,
        name: data.name,
        type: data.type,
        serialNumber: data.serialNumber ?? null,
        manufacturer: data.manufacturer ?? null,
        modelNumber: data.modelNumber ?? null,
        apparatusId: data.apparatusId ?? null,
        purchaseDate: data.purchaseDate ?? null,
        warrantyExpiry: data.warrantyExpiry ?? null,
        lastInspection: data.lastInspection ?? null,
        nextInspection: data.nextInspection ?? null,
        nfpaStandard: data.nfpaStandard ?? null,
        notes: data.notes ?? null,
        manufactureDate: data.manufactureDate ?? null,
        retirementDate,
      },
    });
  }

  async update(id: string, stationId: string, data: Partial<CreateAssetData> & { status?: AssetStatus }) {
    await this.findOne(id, stationId);
    return this.prisma.asset.update({
      where: { id },
      data,
    });
  }

  async retire(id: string, stationId: string) {
    await this.findOne(id, stationId);
    return this.prisma.asset.update({
      where: { id },
      data: { status: AssetStatus.RETIRED, retirementDate: new Date() },
    });
  }
}

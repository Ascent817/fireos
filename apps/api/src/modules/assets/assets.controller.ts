import { Controller, Get, Post, Patch, Param, Body, Query } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiQuery } from '@nestjs/swagger';
import { AssetsService } from './assets.service';
import { CurrentUser, JwtPayload } from '../../common/decorators/current-user.decorator';
import { AuditAction } from '../../common/decorators/audit-action.decorator';
import { AssetType, AssetStatus } from '@fireos/shared-types';
import {
  IsDateString,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

class CreateAssetDto {
  @IsString() @MaxLength(200) name!: string;
  @IsEnum(AssetType) type!: AssetType;
  @IsOptional() @IsString() serialNumber?: string;
  @IsOptional() @IsString() manufacturer?: string;
  @IsOptional() @IsString() modelNumber?: string;
  @IsOptional() @IsString() apparatusId?: string;
  @IsOptional() @IsDateString() purchaseDate?: string;
  @IsOptional() @IsDateString() warrantyExpiry?: string;
  @IsOptional() @IsDateString() lastInspection?: string;
  @IsOptional() @IsDateString() nextInspection?: string;
  @IsOptional() @IsString() nfpaStandard?: string;
  @IsOptional() @IsString() @MaxLength(2000) notes?: string;
  @IsOptional() @IsDateString() manufactureDate?: string;
}

class UpdateAssetDto {
  @IsOptional() @IsString() @MaxLength(200) name?: string;
  @IsOptional() @IsEnum(AssetStatus) status?: AssetStatus;
  @IsOptional() @IsDateString() lastInspection?: string;
  @IsOptional() @IsDateString() nextInspection?: string;
  @IsOptional() @IsString() @MaxLength(2000) notes?: string;
  @IsOptional() @IsInt() mileage?: number;
}

@ApiTags('Assets')
@ApiBearerAuth()
@Controller('assets')
export class AssetsController {
  constructor(private readonly assetsService: AssetsService) {}

  @Get()
  @ApiOperation({ summary: 'List assets for the current station' })
  @ApiQuery({ name: 'type', enum: AssetType, required: false })
  @AuditAction('asset.list', 'Asset')
  findAll(@CurrentUser() user: JwtPayload, @Query('type') type?: AssetType) {
    return this.assetsService.findAll(user.stationId!, type);
  }

  @Get('expiring')
  @ApiOperation({ summary: 'List assets with inspections due in the next 30 days' })
  @AuditAction('asset.expiring.list', 'Asset')
  findExpiring(@CurrentUser() user: JwtPayload) {
    return this.assetsService.findExpiringInspections(user.stationId!);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get an asset by ID' })
  @AuditAction('asset.read', 'Asset')
  findOne(@Param('id') id: string, @CurrentUser() user: JwtPayload) {
    return this.assetsService.findOne(id, user.stationId!);
  }

  @Post()
  @ApiOperation({ summary: 'Register a new asset' })
  @AuditAction('asset.create', 'Asset')
  create(@Body() dto: CreateAssetDto, @CurrentUser() user: JwtPayload) {
    // Only include date fields when they have values — avoids exactOptionalPropertyTypes issues
    return this.assetsService.create(user.stationId!, {
      name: dto.name,
      type: dto.type,
      ...(dto.serialNumber !== undefined && { serialNumber: dto.serialNumber }),
      ...(dto.manufacturer !== undefined && { manufacturer: dto.manufacturer }),
      ...(dto.modelNumber !== undefined && { modelNumber: dto.modelNumber }),
      ...(dto.apparatusId !== undefined && { apparatusId: dto.apparatusId }),
      ...(dto.nfpaStandard !== undefined && { nfpaStandard: dto.nfpaStandard }),
      ...(dto.notes !== undefined && { notes: dto.notes }),
      ...(dto.purchaseDate && { purchaseDate: new Date(dto.purchaseDate) }),
      ...(dto.warrantyExpiry && { warrantyExpiry: new Date(dto.warrantyExpiry) }),
      ...(dto.lastInspection && { lastInspection: new Date(dto.lastInspection) }),
      ...(dto.nextInspection && { nextInspection: new Date(dto.nextInspection) }),
      ...(dto.manufactureDate && { manufactureDate: new Date(dto.manufactureDate) }),
    });
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update an asset' })
  @AuditAction('asset.update', 'Asset')
  update(
    @Param('id') id: string,
    @Body() dto: UpdateAssetDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.assetsService.update(id, user.stationId!, {
      ...(dto.name !== undefined && { name: dto.name }),
      ...(dto.status !== undefined && { status: dto.status }),
      ...(dto.notes !== undefined && { notes: dto.notes }),
      ...(dto.mileage !== undefined && { mileage: dto.mileage }),
      ...(dto.lastInspection && { lastInspection: new Date(dto.lastInspection) }),
      ...(dto.nextInspection && { nextInspection: new Date(dto.nextInspection) }),
    });
  }

  @Patch(':id/retire')
  @ApiOperation({ summary: 'Mark an asset as retired (NFPA lifecycle end)' })
  @AuditAction('asset.retire', 'Asset')
  retire(@Param('id') id: string, @CurrentUser() user: JwtPayload) {
    return this.assetsService.retire(id, user.stationId!);
  }
}

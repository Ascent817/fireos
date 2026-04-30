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
    return this.assetsService.create(user.stationId!, {
      ...dto,
      purchaseDate: dto.purchaseDate ? new Date(dto.purchaseDate) : undefined,
      warrantyExpiry: dto.warrantyExpiry ? new Date(dto.warrantyExpiry) : undefined,
      lastInspection: dto.lastInspection ? new Date(dto.lastInspection) : undefined,
      nextInspection: dto.nextInspection ? new Date(dto.nextInspection) : undefined,
      manufactureDate: dto.manufactureDate ? new Date(dto.manufactureDate) : undefined,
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
      ...dto,
      lastInspection: dto.lastInspection ? new Date(dto.lastInspection) : undefined,
      nextInspection: dto.nextInspection ? new Date(dto.nextInspection) : undefined,
    });
  }

  @Patch(':id/retire')
  @ApiOperation({ summary: 'Mark an asset as retired (NFPA lifecycle end)' })
  @AuditAction('asset.retire', 'Asset')
  retire(@Param('id') id: string, @CurrentUser() user: JwtPayload) {
    return this.assetsService.retire(id, user.stationId!);
  }
}

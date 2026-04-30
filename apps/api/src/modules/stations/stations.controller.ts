import { Controller, Get, Post, Patch, Param, Body, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { StationsService } from './stations.service';
import { CurrentUser, JwtPayload } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { RolesGuard } from '../../common/guards/roles.guard';
import { AuditAction } from '../../common/decorators/audit-action.decorator';
import { UserRole, ApparatusType, ApparatusStatus } from '@fireos/shared-types';
import { IsEnum, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';

class CreateApparatusDto {
  @IsString() unitDesignator!: string;
  @IsEnum(ApparatusType) type!: ApparatusType;
  @IsOptional() @IsString() make?: string;
  @IsOptional() @IsString() model?: string;
  @IsOptional() @IsInt() @Min(1900) @Max(2100) year?: number;
  @IsOptional() @IsString() vin?: string;
}

class UpdateApparatusStatusDto {
  @IsEnum(ApparatusStatus) status!: ApparatusStatus;
}

@ApiTags('Stations')
@ApiBearerAuth()
@UseGuards(RolesGuard)
@Controller('stations')
export class StationsController {
  constructor(private readonly stationsService: StationsService) {}

  @Get(':id/dashboard')
  @ApiOperation({ summary: 'Get station dashboard (aggregated overview)' })
  @AuditAction('station.dashboard', 'Station')
  getDashboard(@Param('id') id: string, @CurrentUser() user: JwtPayload) {
    // Enforce tenant isolation — users can only see their own station
    const stationId = user.role === UserRole.SYSTEM_ADMIN ? id : user.stationId!;
    return this.stationsService.getDashboard(stationId);
  }

  @Get(':id/apparatus')
  @ApiOperation({ summary: 'List apparatus for a station' })
  @AuditAction('apparatus.list', 'Apparatus')
  getApparatus(@Param('id') id: string, @CurrentUser() user: JwtPayload) {
    const stationId = user.role === UserRole.SYSTEM_ADMIN ? id : user.stationId!;
    return this.stationsService.getApparatus(stationId);
  }

  @Post(':id/apparatus')
  @Roles(UserRole.OFFICER, UserRole.ADMIN, UserRole.SYSTEM_ADMIN)
  @ApiOperation({ summary: 'Add apparatus to a station (OFFICER+)' })
  @AuditAction('apparatus.create', 'Apparatus')
  createApparatus(
    @Param('id') id: string,
    @Body() dto: CreateApparatusDto,
    @CurrentUser() user: JwtPayload,
  ) {
    const stationId = user.role === UserRole.SYSTEM_ADMIN ? id : user.stationId!;
    return this.stationsService.createApparatus(stationId, dto);
  }

  @Patch('apparatus/:apparatusId/status')
  @Roles(UserRole.OFFICER, UserRole.ADMIN, UserRole.SYSTEM_ADMIN)
  @ApiOperation({ summary: 'Update apparatus status (OFFICER+)' })
  @AuditAction('apparatus.status.update', 'Apparatus')
  updateApparatusStatus(
    @Param('apparatusId') apparatusId: string,
    @Body() dto: UpdateApparatusStatusDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.stationsService.updateApparatusStatus(apparatusId, user.stationId!, dto.status);
  }
}

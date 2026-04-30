import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { AuditService } from './audit.service';
import { CurrentUser, JwtPayload } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { RolesGuard } from '../../common/guards/roles.guard';
import { AuditAction } from '../../common/decorators/audit-action.decorator';
import { UserRole } from '@fireos/shared-types';
import { IsBoolean, IsDateString, IsOptional, IsString } from 'class-validator';
import { Transform } from 'class-transformer';

class AuditQueryDto {
  @IsOptional() @IsString() actorId?: string;
  @IsOptional() @IsString() resource?: string;
  @IsOptional() @IsString() action?: string;
  @IsOptional() @Transform(({ value }) => value === 'true') @IsBoolean() success?: boolean;
  @IsOptional() @IsDateString() from?: string;
  @IsOptional() @IsDateString() to?: string;
  @IsOptional() @IsString() cursor?: string;
  @IsOptional() @Transform(({ value }) => parseInt(value, 10)) limit?: number;
}

@ApiTags('Audit')
@ApiBearerAuth()
@UseGuards(RolesGuard)
@Roles(UserRole.ADMIN, UserRole.SYSTEM_ADMIN)
@Controller('audit')
export class AuditController {
  constructor(private readonly auditService: AuditService) {}

  @Get('events')
  @ApiOperation({ summary: 'Query audit event log (ADMIN+ only)' })
  @AuditAction('audit.events.read', 'AuditEvent')
  findEvents(@Query() query: AuditQueryDto, @CurrentUser() _user: JwtPayload) {
    return this.auditService.findEvents({
      ...query,
      from: query.from ? new Date(query.from) : undefined,
      to: query.to ? new Date(query.to) : undefined,
    });
  }
}

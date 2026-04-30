/**
 * ShiftsController — shift lifecycle, personnel assignment, and digital handover.
 *
 * Access control:
 *   - Start/end shifts, create handovers: OFFICER+
 *   - Assign personnel: OFFICER+
 *   - Sign handovers: any station member (for their own signoff)
 *   - View shifts/handovers: any station member
 *   - Export: ADMIN+
 */
import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { ShiftsService } from './shifts.service';
import { StartShiftDto, EndShiftDto, AssignPersonnelDto, ListShiftsDto } from './dto/shift.dto';
import { CreateHandoverDto, SignoffHandoverDto } from './dto/handover.dto';
import { CurrentUser, JwtPayload } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { AuditAction } from '../../common/decorators/audit-action.decorator';
import { UserRole } from '@fireos/shared-types';

@ApiTags('Shifts & Handover')
@ApiBearerAuth()
@Controller('shifts')
export class ShiftsController {
  constructor(private readonly shiftsService: ShiftsService) {}

  // ─── Shifts ────────────────────────────────────────────────────────────────

  @Post()
  @Roles(UserRole.OFFICER, UserRole.ADMIN, UserRole.SYSTEM_ADMIN)
  @AuditAction('shift.start', 'Shift')
  @ApiOperation({ summary: 'Start a new shift (OFFICER+)' })
  @ApiResponse({ status: 201, description: 'Shift started' })
  @ApiResponse({ status: 400, description: 'A shift is already active' })
  async startShift(@Body() dto: StartShiftDto, @CurrentUser() user: JwtPayload) {
    if (!user.stationId) throw new BadRequestException('Not associated with a station');
    return this.shiftsService.startShift(user.stationId, dto, user.sub);
  }

  @Get()
  @AuditAction('shift.list', 'Shift')
  @ApiOperation({ summary: 'List shifts for the current station' })
  async listShifts(@Query() query: ListShiftsDto, @CurrentUser() user: JwtPayload) {
    if (!user.stationId) throw new BadRequestException('Not associated with a station');
    return this.shiftsService.listShifts(user.stationId, query);
  }

  @Get('active')
  @AuditAction('shift.active', 'Shift')
  @ApiOperation({ summary: 'Get the currently active shift, if any' })
  async getActiveShift(@CurrentUser() user: JwtPayload) {
    if (!user.stationId) throw new BadRequestException('Not associated with a station');
    const result = await this.shiftsService.listShifts(user.stationId, {
      status: 'ACTIVE',
      limit: 1,
    });
    return result.data[0] ?? null;
  }

  @Get(':id')
  @AuditAction('shift.read', 'Shift')
  @ApiOperation({ summary: 'Get shift details including personnel and handover' })
  async getShift(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: JwtPayload) {
    if (!user.stationId) throw new BadRequestException('Not associated with a station');
    return this.shiftsService.getShift(id, user.stationId);
  }

  @Patch(':id/end')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.OFFICER, UserRole.ADMIN, UserRole.SYSTEM_ADMIN)
  @AuditAction('shift.end', 'Shift')
  @ApiOperation({ summary: 'End the active shift (OFFICER+)' })
  async endShift(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: EndShiftDto,
    @CurrentUser() user: JwtPayload,
  ) {
    if (!user.stationId) throw new BadRequestException('Not associated with a station');
    return this.shiftsService.endShift(id, user.stationId, dto, user.sub);
  }

  @Post(':id/assign')
  @Roles(UserRole.OFFICER, UserRole.ADMIN, UserRole.SYSTEM_ADMIN)
  @AuditAction('shift.assign', 'Shift')
  @ApiOperation({ summary: 'Assign a personnel member to the active shift (OFFICER+)' })
  async assignPersonnel(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AssignPersonnelDto,
    @CurrentUser() user: JwtPayload,
  ) {
    if (!user.stationId) throw new BadRequestException('Not associated with a station');
    return this.shiftsService.assignPersonnel(id, user.stationId, dto);
  }

  // ─── Handover ──────────────────────────────────────────────────────────────

  @Post(':id/handover')
  @Roles(UserRole.OFFICER, UserRole.ADMIN, UserRole.SYSTEM_ADMIN)
  @AuditAction('handover.create', 'Handover')
  @ApiOperation({
    summary: 'Create a digital handover for a completed shift (OFFICER+)',
    description:
      'Auto-generates a handover summary from confirmed voice logs and active memos. ' +
      'Creates sign-off slots for the specified incoming crew.',
  })
  async createHandover(
    @Param('id', ParseUUIDPipe) shiftId: string,
    @Body() dto: CreateHandoverDto,
    @CurrentUser() user: JwtPayload,
  ) {
    if (!user.stationId) throw new BadRequestException('Not associated with a station');
    return this.shiftsService.createHandover(shiftId, user.stationId, dto, user.sub);
  }

  // ─── Export ────────────────────────────────────────────────────────────────

  @Get('export/json')
  @Roles(UserRole.ADMIN, UserRole.SYSTEM_ADMIN)
  @AuditAction('export.json', 'Station')
  @ApiOperation({
    summary: 'Export all station data as NERIS-aligned JSON (ADMIN+)',
    description:
      'Returns a complete snapshot of the station data including apparatus, shifts, ' +
      'assets, confirmed voice logs, and memos. Intended for NERIS reporting compliance.',
  })
  async exportJson(@CurrentUser() user: JwtPayload) {
    if (!user.stationId) throw new BadRequestException('Not associated with a station');
    return this.shiftsService.exportStationData(user.stationId);
  }
}

// ─── Handover Controller (separate base path) ─────────────────────────────────

@ApiTags('Shifts & Handover')
@ApiBearerAuth()
@Controller('handovers')
export class HandoverController {
  constructor(private readonly shiftsService: ShiftsService) {}

  @Get(':id')
  @AuditAction('handover.read', 'Handover')
  @ApiOperation({ summary: 'Get handover details with all sign-off records' })
  async getHandover(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: JwtPayload) {
    if (!user.stationId) throw new BadRequestException('Not associated with a station');
    return this.shiftsService.getHandover(id, user.stationId);
  }

  @Post(':id/signoff')
  @HttpCode(HttpStatus.OK)
  @AuditAction('handover.signoff', 'Handover')
  @ApiOperation({
    summary: 'Sign off on a handover (any station member)',
    description:
      'Each incoming crew member signs off individually. ' +
      'When all sign off, the handover status moves to COMPLETED.',
  })
  @ApiResponse({ status: 200, description: 'Sign-off recorded' })
  @ApiResponse({ status: 400, description: 'Already signed or handover complete' })
  @ApiResponse({ status: 403, description: 'Not listed as incoming crew' })
  async signoff(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SignoffHandoverDto,
    @CurrentUser() user: JwtPayload,
  ) {
    if (!user.stationId) throw new BadRequestException('Not associated with a station');
    return this.shiftsService.signoffHandover(id, user.stationId, user.sub, dto);
  }
}

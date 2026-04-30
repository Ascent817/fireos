import { Controller, Get, Post, Patch, Delete, Param, Body } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { MemosService } from './memos.service';
import { CurrentUser, JwtPayload } from '../../common/decorators/current-user.decorator';
import { AuditAction } from '../../common/decorators/audit-action.decorator';
import { Priority } from '@fireos/shared-types';
import { IsBoolean, IsDateString, IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';

class CreateMemoDto {
  @IsString() @MaxLength(200) title!: string;
  @IsString() @MaxLength(10000) content!: string;
  @IsOptional() @IsEnum(Priority) priority?: Priority;
  @IsOptional() @IsBoolean() isPinned?: boolean;
  @IsOptional() @IsDateString() expiresAt?: string;
}

class UpdateMemoDto {
  @IsOptional() @IsString() @MaxLength(200) title?: string;
  @IsOptional() @IsString() @MaxLength(10000) content?: string;
  @IsOptional() @IsEnum(Priority) priority?: Priority;
  @IsOptional() @IsBoolean() isPinned?: boolean;
  @IsOptional() @IsDateString() expiresAt?: string;
}

@ApiTags('Memos')
@ApiBearerAuth()
@Controller('memos')
export class MemosController {
  constructor(private readonly memosService: MemosService) {}

  @Get()
  @ApiOperation({ summary: 'List active memos for the current station' })
  @AuditAction('memo.list', 'Memo')
  findAll(@CurrentUser() user: JwtPayload) {
    return this.memosService.findAll(user.stationId!);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a memo by ID' })
  @AuditAction('memo.read', 'Memo')
  findOne(@Param('id') id: string, @CurrentUser() user: JwtPayload) {
    return this.memosService.findOne(id, user.stationId!);
  }

  @Post()
  @ApiOperation({ summary: 'Create a station memo' })
  @AuditAction('memo.create', 'Memo')
  create(@Body() dto: CreateMemoDto, @CurrentUser() user: JwtPayload) {
    return this.memosService.create(user.stationId!, user.sub, {
      ...dto,
      expiresAt: dto.expiresAt ? new Date(dto.expiresAt) : undefined,
    });
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a memo' })
  @AuditAction('memo.update', 'Memo')
  update(
    @Param('id') id: string,
    @Body() dto: UpdateMemoDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.memosService.update(id, user.stationId!, user.sub, user.role, {
      ...dto,
      expiresAt: dto.expiresAt ? new Date(dto.expiresAt) : undefined,
    });
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete (soft-delete) a memo' })
  @AuditAction('memo.delete', 'Memo')
  delete(@Param('id') id: string, @CurrentUser() user: JwtPayload) {
    return this.memosService.delete(id, user.stationId!, user.sub, user.role);
  }
}

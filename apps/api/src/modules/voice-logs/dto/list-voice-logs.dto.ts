import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsInt, IsOptional, IsString, IsUUID, Max, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { VoiceLogCategory, VoiceLogStatus, Priority } from '@prisma/client';
import { DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE } from '@fireos/config';

export class ListVoiceLogsDto {
  @ApiPropertyOptional({ enum: VoiceLogCategory })
  @IsOptional()
  @IsEnum(VoiceLogCategory)
  category?: VoiceLogCategory;

  @ApiPropertyOptional({ enum: VoiceLogStatus })
  @IsOptional()
  @IsEnum(VoiceLogStatus)
  status?: VoiceLogStatus;

  @ApiPropertyOptional({ enum: Priority })
  @IsOptional()
  @IsEnum(Priority)
  priority?: Priority;

  @ApiPropertyOptional({ description: 'Filter by apparatus ID' })
  @IsOptional()
  @IsUUID()
  apparatusId?: string;

  @ApiPropertyOptional({ description: 'Filter by shift ID' })
  @IsOptional()
  @IsUUID()
  shiftId?: string;

  @ApiPropertyOptional({
    description:
      'Full-text search in the redacted transcript (case-insensitive contains). ' +
      'Only searches CONFIRMED logs.',
  })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({
    description: 'Number of records to return',
    default: DEFAULT_PAGE_SIZE,
    maximum: MAX_PAGE_SIZE,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_PAGE_SIZE)
  limit?: number;

  @ApiPropertyOptional({
    description: 'Cursor-based pagination: ID of the last item from the previous page',
  })
  @IsOptional()
  @IsUUID()
  cursor?: string;
}

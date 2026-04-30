import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsUUID } from 'class-validator';
import { VoiceLogCategory, Priority } from '@prisma/client';

export class CreateVoiceLogDto {
  @ApiProperty({
    enum: VoiceLogCategory,
    description: 'Classification of the voice log',
    example: VoiceLogCategory.APPARATUS_CHECK,
  })
  @IsEnum(VoiceLogCategory)
  category: VoiceLogCategory = VoiceLogCategory.GENERAL;

  @ApiPropertyOptional({
    enum: Priority,
    description: 'Priority level — defaults to NORMAL',
    example: Priority.NORMAL,
  })
  @IsOptional()
  @IsEnum(Priority)
  priority?: Priority;

  @ApiPropertyOptional({
    description: 'Apparatus this log is associated with',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @IsOptional()
  @IsUUID()
  apparatusId?: string;

  @ApiPropertyOptional({
    description: 'Shift this log belongs to',
    example: '550e8400-e29b-41d4-a716-446655440001',
  })
  @IsOptional()
  @IsUUID()
  shiftId?: string;
}

import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString, MaxLength, IsInt, Min, Max, IsUUID } from 'class-validator';
import { Type } from 'class-transformer';

export enum ShiftLabel {
  A = 'A-Shift',
  B = 'B-Shift',
  C = 'C-Shift',
  DAY = 'Day Shift',
  NIGHT = 'Night Shift',
}

export class StartShiftDto {
  @ApiProperty({ example: 'A-Shift', description: 'Shift label (e.g., A-Shift, B-Shift)' })
  @IsString()
  @MaxLength(50)
  shiftLabel: string = 'A-Shift';

  @ApiPropertyOptional({
    description: 'Personnel IDs to assign to this shift',
    type: [String],
  })
  @IsOptional()
  @IsUUID('4', { each: true })
  personnelIds?: string[];
}

export class EndShiftDto {
  @ApiPropertyOptional({
    description: 'Optional closing notes for the shift',
    maxLength: 2000,
  })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;
}

export class AssignPersonnelDto {
  @ApiProperty({ description: 'User ID to assign to the shift' })
  @IsUUID()
  userId: string = '';

  @ApiPropertyOptional({ description: 'Role during this shift (e.g., IC, Driver, Medic)' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  role?: string;
}

export class ListShiftsDto {
  @ApiPropertyOptional({ default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({ description: 'Cursor for pagination (last seen shift ID)' })
  @IsOptional()
  @IsUUID()
  cursor?: string;

  @ApiPropertyOptional({ enum: ['ACTIVE', 'COMPLETED', 'CANCELLED'] })
  @IsOptional()
  @IsEnum(['ACTIVE', 'COMPLETED', 'CANCELLED'])
  status?: string;
}

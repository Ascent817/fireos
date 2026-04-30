import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength, IsUUID, IsArray } from 'class-validator';

export class CreateHandoverDto {
  @ApiPropertyOptional({
    description:
      'Additional summary notes to prepend to the auto-generated shift summary. ' +
      'The system will also include all voice logs and memos from the shift.',
    maxLength: 5000,
  })
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  additionalNotes?: string;

  @ApiProperty({
    description: 'User IDs of incoming crew members who must sign off',
    type: [String],
  })
  @IsArray()
  @IsUUID('4', { each: true })
  incomingCrewIds: string[] = [];
}

export class SignoffHandoverDto {
  @ApiPropertyOptional({
    description: 'Optional acknowledgment notes from the incoming crew member',
    maxLength: 1000,
  })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string;
}

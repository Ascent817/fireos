import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MinLength, MaxLength } from 'class-validator';

/**
 * Payload for the visual confirmation flow.
 *
 * After seeing the PHI-redacted transcript, the user either:
 *   (a) Confirms it as-is — submit with no editedTranscript
 *   (b) Corrects it — submit with the corrected text in editedTranscript
 *
 * The `editedTranscript` becomes the record of truth once confirmed.
 * The original `redactedTranscript` (from ASR + PHI pipeline) is preserved
 * for audit comparison.
 */
export class ConfirmVoiceLogDto {
  @ApiPropertyOptional({
    description:
      'User-corrected transcript. Omit to confirm the auto-generated redacted transcript as-is.',
    example: 'Engine 7 pump panel pressure gauge checked — reading nominal at 150 PSI.',
    maxLength: 50_000,
  })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(50_000)
  editedTranscript?: string;
}

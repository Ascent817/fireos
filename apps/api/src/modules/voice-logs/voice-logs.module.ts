/**
 * VoiceLogsModule — Phase 2 Voice Core.
 *
 * Provides:
 *   - Audio upload → ASR transcription pipeline (Deepgram Nova-2)
 *   - PHI detection/redaction (second-pass on top of Deepgram built-in redaction)
 *   - Visual confirmation flow endpoints
 *   - Filtered list and full-text search on confirmed transcripts
 *
 * Provider binding pattern: DeepgramProvider implements AsrProvider and is
 * bound to the ASR_PROVIDER token. Swap in any future ASR vendor here without
 * touching the service or controller.
 */
import { Module } from '@nestjs/common';
import { VoiceLogsController } from './voice-logs.controller';
import { VoiceLogsService } from './voice-logs.service';
import { DeepgramProvider } from './providers/deepgram.provider';
import { AudioStorageService } from './storage/audio-storage.service';
import { ASR_PROVIDER } from './providers/asr-provider.interface';

@Module({
  controllers: [VoiceLogsController],
  providers: [
    VoiceLogsService,
    AudioStorageService,
    {
      provide: ASR_PROVIDER,
      useClass: DeepgramProvider,
    },
  ],
  exports: [VoiceLogsService],
})
export class VoiceLogsModule {}

/**
 * Deepgram Nova-2 ASR provider.
 *
 * Deepgram is selected for the MVP because:
 *   - Best noise handling for fire-scene environments
 *   - Built-in PII redaction (PCI, SSN, phone numbers) as a first-pass filter
 *   - SOC 2 Type II certified
 *   - Real-time streaming capability (for Phase 3 live dispatch integration)
 *
 * The provider is wrapped behind AsrProvider so the entire class can be
 * swapped out without touching the pipeline or service layer.
 */
import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createClient } from '@deepgram/sdk';
import { AsrProvider, AsrTranscriptionResult } from './asr-provider.interface';

@Injectable()
export class DeepgramProvider implements AsrProvider {
  private readonly logger = new Logger(DeepgramProvider.name);

  constructor(private readonly config: ConfigService) {}

  async transcribe(audioBuffer: Buffer, mimeType: string): Promise<AsrTranscriptionResult> {
    const apiKey = this.config.get<string>('DEEPGRAM_API_KEY');

    if (!apiKey) {
      this.logger.warn('DEEPGRAM_API_KEY not configured — returning empty transcript');
      return this.emptyResult();
    }

    try {
      const deepgram = createClient(apiKey);

      const { result, error } = await deepgram.listen.prerecorded.transcribeFile(audioBuffer, {
        model: 'nova-2',
        smart_format: true,
        // Built-in Deepgram PII redaction (first-pass; our PHI detector is second-pass)
        redact: ['pci', 'numbers', 'ssn'],
        language: 'en-US',
        // Mimetype hint — Deepgram auto-detects but hint improves accuracy
        mimetype: mimeType.split(';')[0] ?? mimeType, // strip codecs param
      });

      if (error) {
        this.logger.error('Deepgram returned an error', { error });
        throw new ServiceUnavailableException('ASR transcription failed');
      }

      const alternative = result?.results?.channels?.[0]?.alternatives?.[0];

      if (!alternative) {
        this.logger.warn('Deepgram returned no alternatives (silent audio?)');
        return this.emptyResult(result?.metadata?.duration);
      }

      return {
        transcript: alternative.transcript ?? '',
        confidence: alternative.confidence ?? 0,
        durationSec: result.metadata?.duration ?? 0,
        provider: 'deepgram',
        // SDK v3 metadata does not expose model_version directly — use the model name
        modelVersion: result.metadata?.models?.[0] ?? 'nova-2',
      };
    } catch (err) {
      if (err instanceof ServiceUnavailableException) throw err;
      this.logger.error('Deepgram transcription error', err);
      throw new ServiceUnavailableException('ASR service unavailable');
    }
  }

  private emptyResult(durationSec?: number): AsrTranscriptionResult {
    return {
      transcript: '',
      confidence: 0,
      durationSec: durationSec ?? 0,
      provider: 'deepgram',
      modelVersion: 'nova-2',
    };
  }
}

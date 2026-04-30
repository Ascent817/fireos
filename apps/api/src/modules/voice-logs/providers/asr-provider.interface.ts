/**
 * ASR (Automatic Speech Recognition) provider abstraction.
 *
 * This interface decouples the voice-log pipeline from any specific ASR vendor.
 * The MVP ships with a Deepgram Nova implementation; future providers (e.g.,
 * Whisper, Azure Speech) can be swapped in by changing the DI token binding.
 *
 * See voice-logs.module.ts for the provider binding.
 */

/** DI injection token — use this symbol to inject the ASR provider */
export const ASR_PROVIDER = Symbol('ASR_PROVIDER');

/** Result returned by any ASR provider implementation */
export interface AsrTranscriptionResult {
  /** Full transcript text (may still contain PHI — redaction happens downstream) */
  transcript: string;
  /** ASR confidence score, 0.0–1.0 */
  confidence: number;
  /** Audio duration in seconds */
  durationSec: number;
  /** Provider identifier for metadata storage */
  provider: string;
  /** ASR model or version used */
  modelVersion: string;
}

/** Contract that all ASR provider implementations must satisfy */
export interface AsrProvider {
  /**
   * Transcribe an audio buffer.
   *
   * @param audioBuffer - Raw audio bytes (WebM, Ogg, WAV, MP4, etc.)
   * @param mimeType    - MIME type of the audio (e.g. "audio/webm;codecs=opus")
   * @returns           - Transcription result
   * @throws            - ServiceUnavailableException if the ASR service is unreachable
   */
  transcribe(audioBuffer: Buffer, mimeType: string): Promise<AsrTranscriptionResult>;
}

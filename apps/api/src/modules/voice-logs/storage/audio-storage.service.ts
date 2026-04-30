/**
 * Audio file storage service.
 *
 * For the MVP we store audio on the local filesystem at AUDIO_STORAGE_PATH.
 * The storage key (relative path) is stored in the VoiceLog record so the
 * file can be retrieved or deleted later.
 *
 * Production upgrade path: replace this with an S3/GCS implementation behind
 * the same interface — no changes to the voice-logs service or controller needed.
 *
 * Files are organised as:  <AUDIO_STORAGE_PATH>/<stationId>/<uuid><ext>
 * This ensures station-scoped isolation at the filesystem level.
 */
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { promises as fs } from 'fs';
import * as path from 'path';
import { randomUUID } from 'crypto';

@Injectable()
export class AudioStorageService {
  private readonly logger = new Logger(AudioStorageService.name);
  private readonly storagePath: string;

  constructor(private readonly config: ConfigService) {
    this.storagePath =
      this.config.get<string>('AUDIO_STORAGE_PATH') ?? '/tmp/fireos-audio';
  }

  /**
   * Persist an audio buffer to disk.
   *
   * @returns Storage key (relative path) — store this in the database
   */
  async store(buffer: Buffer, originalName: string, stationId: string): Promise<string> {
    const ext = path.extname(originalName).toLowerCase() || '.webm';
    const filename = `${stationId}/${randomUUID()}${ext}`;
    const fullPath = path.join(this.storagePath, filename);

    // Ensure station sub-directory exists
    await fs.mkdir(path.dirname(fullPath), { recursive: true });
    await fs.writeFile(fullPath, buffer);

    this.logger.debug(`Audio stored: ${filename} (${buffer.length} bytes)`);
    return filename;
  }

  /**
   * Read an audio file back from storage.
   * Used for re-processing or admin review.
   */
  async read(storageKey: string): Promise<Buffer> {
    const fullPath = path.join(this.storagePath, storageKey);
    return fs.readFile(fullPath);
  }

  /**
   * Best-effort deletion — logs a warning if the file is missing.
   * Called on soft-delete of a voice log.
   */
  async delete(storageKey: string): Promise<void> {
    const fullPath = path.join(this.storagePath, storageKey);
    try {
      await fs.unlink(fullPath);
      this.logger.debug(`Audio deleted: ${storageKey}`);
    } catch {
      this.logger.warn(`Could not delete audio file (may already be gone): ${storageKey}`);
    }
  }
}

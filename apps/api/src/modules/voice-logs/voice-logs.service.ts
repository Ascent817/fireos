/**
 * VoiceLogsService — core business logic for the voice logging pipeline.
 *
 * Pipeline flow:
 *   1. Client uploads audio → stored on disk → VoiceLog record created (PENDING)
 *   2. ASR transcription runs async → Deepgram Nova-2 → status → TRANSCRIBING
 *   3. PHI detection/redaction (second-pass on top of Deepgram's built-in redaction)
 *   4. Raw transcript encrypted and stored; redacted transcript stored in plaintext
 *   5. Status → REVIEW — client sees redacted transcript for confirmation
 *   6. User confirms (optionally edits) → status → CONFIRMED
 *
 * Security:
 *   - Raw transcript (may contain PHI): AES-256-GCM encrypted, ADMIN-only access
 *   - Redacted transcript: safe for all station members
 *   - Audio file: stored on local filesystem (encrypted at rest via disk-level encryption in prod)
 *   - All access is scoped to the user's stationId (multi-tenant isolation)
 */
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  Inject,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../config/prisma.service';
import { detectAndRedactPhi, encrypt, decrypt, EncryptedString } from '@fireos/crypto';
import { DEFAULT_PAGE_SIZE } from '@fireos/config';
import { ASR_PROVIDER, AsrProvider } from './providers/asr-provider.interface';
import { AudioStorageService } from './storage/audio-storage.service';
import { CreateVoiceLogDto } from './dto/create-voice-log.dto';
import { ConfirmVoiceLogDto } from './dto/confirm-voice-log.dto';
import { ListVoiceLogsDto } from './dto/list-voice-logs.dto';
import { VoiceLogStatus } from '@prisma/client';

/** Fields safe to return without the raw (encrypted) transcript */
const SAFE_VOICE_LOG_SELECT = {
  id: true,
  userId: true,
  stationId: true,
  apparatusId: true,
  shiftId: true,
  audioFormat: true,
  audioDurationSec: true,
  redactedTranscript: true,
  phiDetected: true,
  confidence: true,
  category: true,
  priority: true,
  status: true,
  confirmedByUser: true,
  confirmedAt: true,
  editedTranscript: true,
  recordedAt: true,
  processedAt: true,
  metadata: true,
  createdAt: true,
  updatedAt: true,
} as const;

@Injectable()
export class VoiceLogsService {
  private readonly logger = new Logger(VoiceLogsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly audioStorage: AudioStorageService,
    @Inject(ASR_PROVIDER) private readonly asr: AsrProvider,
    private readonly config: ConfigService,
  ) {}

  private get encryptionKey(): string {
    return this.config.getOrThrow<string>('ENCRYPTION_KEY');
  }

  // ─── Upload & Transcribe ───────────────────────────────────────────────────

  /**
   * Accept an uploaded audio file, persist it, and kick off async transcription.
   * Returns immediately with the new VoiceLog ID so the client can start polling.
   */
  async upload(
    file: Express.Multer.File,
    dto: CreateVoiceLogDto,
    userId: string,
    stationId: string,
  ) {
    if (!file || !file.buffer?.length) {
      throw new BadRequestException('Audio file is required and must not be empty');
    }

    // Store audio on disk
    const storageKey = await this.audioStorage.store(file.buffer, file.originalname, stationId);

    // Create the log record — PENDING while transcription queues up
    const voiceLog = await this.prisma.voiceLog.create({
      data: {
        userId,
        stationId,
        // Prisma nullable fields require null (not undefined) for explicit absence
        apparatusId: dto.apparatusId ?? null,
        shiftId: dto.shiftId ?? null,
        category: dto.category,
        priority: dto.priority ?? 'NORMAL',
        status: VoiceLogStatus.PENDING,
        audioStorageKey: storageKey,
        audioFormat: file.mimetype,
      },
      select: { id: true, status: true },
    });

    // Fire-and-forget — transcription runs in the background
    // The client polls GET /voice-logs/:id until status moves to REVIEW or FAILED
    this.runTranscriptionPipeline(voiceLog.id, file.buffer, file.mimetype).catch((err) => {
      this.logger.error(`Transcription pipeline failed for voice log ${voiceLog.id}`, err);
    });

    return { id: voiceLog.id, status: voiceLog.status };
  }

  /** Async transcription pipeline — runs after upload response is sent */
  private async runTranscriptionPipeline(
    voiceLogId: string,
    audioBuffer: Buffer,
    mimeType: string,
  ) {
    // Mark as in-flight
    await this.prisma.voiceLog.update({
      where: { id: voiceLogId },
      data: { status: VoiceLogStatus.TRANSCRIBING },
    });

    let asrResult;
    try {
      asrResult = await this.asr.transcribe(audioBuffer, mimeType);
    } catch (err) {
      this.logger.error(`ASR failed for voice log ${voiceLogId}`, err);
      await this.prisma.voiceLog.update({
        where: { id: voiceLogId },
        data: { status: VoiceLogStatus.FAILED },
      });
      return;
    }

    // PHI detection + redaction (second-pass on top of Deepgram's built-in redaction)
    const phiResult = detectAndRedactPhi(asrResult.transcript);

    // Encrypt raw transcript (may contain PHI) — ADMIN-only access
    const encryptedRaw = encrypt(asrResult.transcript, this.encryptionKey);

    await this.prisma.voiceLog.update({
      where: { id: voiceLogId },
      data: {
        rawTranscript: encryptedRaw,
        redactedTranscript: phiResult.redactedText,
        phiDetected: phiResult.phiDetected,
        confidence: asrResult.confidence,
        audioDurationSec: asrResult.durationSec,
        // REVIEW = waiting for user to confirm the redacted transcript
        status: VoiceLogStatus.REVIEW,
        processedAt: new Date(),
        metadata: {
          provider: asrResult.provider,
          modelVersion: asrResult.modelVersion,
          detectedPhiTypes: phiResult.detectedTypes,
        },
      },
    });

    this.logger.log(
      `Transcription complete for ${voiceLogId}: confidence=${asrResult.confidence.toFixed(2)}, ` +
        `phiDetected=${phiResult.phiDetected}, types=[${phiResult.detectedTypes.join(',')}]`,
    );
  }

  // ─── Queries ───────────────────────────────────────────────────────────────

  /** List voice logs for a station with optional filters and cursor pagination */
  async findAll(stationId: string, query: ListVoiceLogsDto) {
    const limit = query.limit ?? DEFAULT_PAGE_SIZE;

    const where = {
      stationId,
      deletedAt: null,
      ...(query.category && { category: query.category }),
      ...(query.status && { status: query.status }),
      ...(query.priority && { priority: query.priority }),
      ...(query.apparatusId && { apparatusId: query.apparatusId }),
      ...(query.shiftId && { shiftId: query.shiftId }),
      ...(query.search && {
        // Search only confirmed logs (redacted transcript is safe and final)
        status: VoiceLogStatus.CONFIRMED,
        OR: [
          { redactedTranscript: { contains: query.search, mode: 'insensitive' as const } },
          { editedTranscript: { contains: query.search, mode: 'insensitive' as const } },
        ],
      }),
    };

    const [items, total] = await Promise.all([
      this.prisma.voiceLog.findMany({
        where,
        select: {
          ...SAFE_VOICE_LOG_SELECT,
          user: {
            select: { id: true, firstName: true, lastName: true, badgeNumber: true, rank: true },
          },
          apparatus: {
            select: { id: true, unitDesignator: true, type: true },
          },
        },
        orderBy: { recordedAt: 'desc' },
        take: limit + 1, // fetch one extra to determine if there's a next page
        ...(query.cursor && {
          cursor: { id: query.cursor },
          skip: 1,
        }),
      }),
      this.prisma.voiceLog.count({ where }),
    ]);

    const hasNextPage = items.length > limit;
    const data = hasNextPage ? items.slice(0, limit) : items;
    const nextCursor = hasNextPage ? data[data.length - 1]?.id : undefined;

    return { data, meta: { total, hasNextPage, nextCursor } };
  }

  /**
   * Retrieve a single voice log scoped to the user's station.
   * ADMIN+ users additionally receive the decrypted raw transcript.
   */
  async findOne(id: string, stationId: string, requesterRole: string) {
    const voiceLog = await this.prisma.voiceLog.findFirst({
      where: { id, stationId, deletedAt: null },
      include: {
        user: {
          select: { id: true, firstName: true, lastName: true, badgeNumber: true, rank: true },
        },
        apparatus: {
          select: { id: true, unitDesignator: true, type: true },
        },
      },
    });

    if (!voiceLog) throw new NotFoundException('Voice log not found');

    const { rawTranscript, ...safeLog } = voiceLog;

    // Only ADMIN and SYSTEM_ADMIN may access the raw (potentially-PHI-containing) transcript
    const isAdminPlus = requesterRole === 'ADMIN' || requesterRole === 'SYSTEM_ADMIN';
    if (isAdminPlus && rawTranscript) {
      const decryptedRaw = decrypt(rawTranscript as EncryptedString, this.encryptionKey);
      return { ...safeLog, rawTranscript: decryptedRaw };
    }

    return safeLog;
  }

  // ─── Confirmation Flow ─────────────────────────────────────────────────────

  /**
   * Confirm (and optionally correct) the redacted transcript.
   * This is the mandatory sign-off step before a voice log becomes part of the record.
   */
  async confirm(
    id: string,
    dto: ConfirmVoiceLogDto,
    userId: string,
    stationId: string,
  ) {
    const voiceLog = await this.prisma.voiceLog.findFirst({
      where: { id, stationId, deletedAt: null },
    });

    if (!voiceLog) throw new NotFoundException('Voice log not found');

    if (voiceLog.status === VoiceLogStatus.PENDING || voiceLog.status === VoiceLogStatus.TRANSCRIBING) {
      throw new BadRequestException('Transcription is not yet complete — please wait and try again');
    }
    if (voiceLog.status === VoiceLogStatus.FAILED) {
      throw new BadRequestException('Transcription failed for this log — please re-record');
    }
    if (voiceLog.status === VoiceLogStatus.CONFIRMED) {
      throw new BadRequestException('This voice log has already been confirmed');
    }

    // Only the author (or OFFICER+) may confirm
    if (voiceLog.userId !== userId) {
      throw new ForbiddenException('Only the recording author may confirm this log');
    }

    const updated = await this.prisma.voiceLog.update({
      where: { id },
      data: {
        confirmedByUser: true,
        confirmedAt: new Date(),
        status: VoiceLogStatus.CONFIRMED,
        ...(dto.editedTranscript ? { editedTranscript: dto.editedTranscript } : {}),
      },
      select: { id: true, status: true, confirmedAt: true, editedTranscript: true },
    });

    return updated;
  }

  // ─── Deletion ──────────────────────────────────────────────────────────────

  /**
   * Soft-delete a voice log.
   * Only the author or OFFICER+ may delete.
   * The audio file is deleted on a best-effort basis (storage space reclaim).
   */
  async remove(id: string, userId: string, stationId: string, requesterRole: string) {
    const voiceLog = await this.prisma.voiceLog.findFirst({
      where: { id, stationId, deletedAt: null },
    });

    if (!voiceLog) throw new NotFoundException('Voice log not found');

    const isAuthor = voiceLog.userId === userId;
    const isOfficerPlus = ['OFFICER', 'ADMIN', 'SYSTEM_ADMIN'].includes(requesterRole);

    if (!isAuthor && !isOfficerPlus) {
      throw new ForbiddenException(
        'You must be the recording author or an Officer to delete this log',
      );
    }

    await this.prisma.voiceLog.update({
      where: { id },
      data: { deletedAt: new Date() },
    });

    // Best-effort audio deletion — don't block on storage errors
    if (voiceLog.audioStorageKey) {
      this.audioStorage.delete(voiceLog.audioStorageKey).catch(() => {});
    }

    return { success: true };
  }
}

import {
  BadRequestException,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UploadedFile,
  UseInterceptors,
  Body,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { VoiceLogsService } from './voice-logs.service';
import { CreateVoiceLogDto } from './dto/create-voice-log.dto';
import { ConfirmVoiceLogDto } from './dto/confirm-voice-log.dto';
import { ListVoiceLogsDto } from './dto/list-voice-logs.dto';
import { CurrentUser, JwtPayload } from '../../common/decorators/current-user.decorator';
import { AuditAction } from '../../common/decorators/audit-action.decorator';

/** 50 MB ceiling — large enough for a 10-minute webm recording */
const MAX_AUDIO_SIZE_BYTES = 50 * 1024 * 1024;

const ALLOWED_MIME_TYPES = new Set([
  'audio/webm',
  'audio/webm;codecs=opus',
  'audio/ogg',
  'audio/ogg;codecs=opus',
  'audio/wav',
  'audio/wave',
  'audio/mp4',
  'audio/mpeg',
  'audio/mp3',
]);

@ApiTags('Voice Logs')
@ApiBearerAuth()
@Controller('voice-logs')
export class VoiceLogsController {
  constructor(private readonly voiceLogsService: VoiceLogsService) {}

  // ─── Upload ─────────────────────────────────────────────────────────────────

  @Post('upload')
  @AuditAction('voicelog.create', 'VoiceLog')
  @ApiOperation({
    summary: 'Upload audio and trigger Deepgram ASR transcription',
    description:
      'Stores the audio, creates a VoiceLog record, and starts the transcription pipeline ' +
      'asynchronously. Returns immediately with the log ID; poll GET /voice-logs/:id until ' +
      'status is REVIEW or FAILED.',
  })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['audio', 'category'],
      properties: {
        audio: { type: 'string', format: 'binary', description: 'Audio file (WebM, Ogg, WAV, MP4)' },
        category: { type: 'string', enum: ['APPARATUS_CHECK', 'MAINTENANCE_ISSUE', 'SHIFT_MEMO', 'SAFETY_CONCERN', 'INVENTORY_NOTE', 'GENERAL'] },
        priority: { type: 'string', enum: ['LOW', 'NORMAL', 'HIGH', 'CRITICAL'] },
        apparatusId: { type: 'string', format: 'uuid' },
        shiftId: { type: 'string', format: 'uuid' },
      },
    },
  })
  @ApiResponse({ status: 201, description: 'Upload accepted — transcription starting' })
  @ApiResponse({ status: 400, description: 'Missing file or unsupported format' })
  @UseInterceptors(
    FileInterceptor('audio', {
      storage: undefined, // use memory storage so we have the Buffer for Deepgram
      limits: { fileSize: MAX_AUDIO_SIZE_BYTES },
      fileFilter: (_req, file, cb) => {
        // Normalise: "audio/webm;codecs=opus" → check both the full value and prefix
        const mime = file.mimetype.toLowerCase();
        const baseMime = mime.split(';')[0]?.trim() ?? '';
        if (ALLOWED_MIME_TYPES.has(mime) || ALLOWED_MIME_TYPES.has(baseMime)) {
          cb(null, true);
        } else {
          cb(
            new BadRequestException(
              `Unsupported audio format: ${file.mimetype}. ` +
              'Accepted: WebM, Ogg, WAV, MP4, MP3',
            ),
            false,
          );
        }
      },
    }),
  )
  async upload(
    @UploadedFile() file: Express.Multer.File,
    @Body() dto: CreateVoiceLogDto,
    @CurrentUser() user: JwtPayload,
  ) {
    if (!user.stationId) {
      throw new BadRequestException('Your account is not associated with a station');
    }
    return this.voiceLogsService.upload(file, dto, user.sub, user.stationId);
  }

  // ─── List ────────────────────────────────────────────────────────────────────

  @Get()
  @AuditAction('voicelog.list', 'VoiceLog')
  @ApiOperation({
    summary: 'List voice logs for the current station',
    description: 'Supports filtering by category, status, priority, apparatus, shift, and text search. Cursor-based pagination.',
  })
  async findAll(@Query() query: ListVoiceLogsDto, @CurrentUser() user: JwtPayload) {
    if (!user.stationId) {
      throw new BadRequestException('Your account is not associated with a station');
    }
    return this.voiceLogsService.findAll(user.stationId, query);
  }

  // ─── Single ──────────────────────────────────────────────────────────────────

  @Get(':id')
  @AuditAction('voicelog.read', 'VoiceLog')
  @ApiOperation({
    summary: 'Get a single voice log',
    description:
      'ADMIN and SYSTEM_ADMIN roles additionally receive the decrypted raw transcript ' +
      '(which may contain PHI). All other roles receive only the redacted transcript.',
  })
  async findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: JwtPayload,
  ) {
    if (!user.stationId) {
      throw new BadRequestException('Your account is not associated with a station');
    }
    return this.voiceLogsService.findOne(id, user.stationId, user.role);
  }

  // ─── Confirm ─────────────────────────────────────────────────────────────────

  @Patch(':id/confirm')
  @HttpCode(HttpStatus.OK)
  @AuditAction('voicelog.confirm', 'VoiceLog')
  @ApiOperation({
    summary: 'Confirm (and optionally edit) the PHI-redacted transcript',
    description:
      'The visual confirmation flow: the user reviews the auto-generated redacted transcript, ' +
      'optionally corrects it, then confirms. Moves status from REVIEW → CONFIRMED.',
  })
  @ApiResponse({ status: 200, description: 'Voice log confirmed' })
  @ApiResponse({ status: 400, description: 'Transcription not ready or already confirmed' })
  @ApiResponse({ status: 403, description: 'Only the recording author may confirm' })
  async confirm(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ConfirmVoiceLogDto,
    @CurrentUser() user: JwtPayload,
  ) {
    if (!user.stationId) {
      throw new BadRequestException('Your account is not associated with a station');
    }
    return this.voiceLogsService.confirm(id, dto, user.sub, user.stationId);
  }

  // ─── Delete ──────────────────────────────────────────────────────────────────

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  @AuditAction('voicelog.delete', 'VoiceLog')
  @ApiOperation({ summary: 'Soft-delete a voice log (author or OFFICER+)' })
  async remove(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: JwtPayload,
  ) {
    if (!user.stationId) {
      throw new BadRequestException('Your account is not associated with a station');
    }
    return this.voiceLogsService.remove(id, user.sub, user.stationId, user.role);
  }
}

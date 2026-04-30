import {
  Controller,
  Post,
  Body,
  HttpCode,
  HttpStatus,
  Req,
  Get,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { Request } from 'express';
import { AuthService } from './auth.service';
import { MfaService } from './mfa.service';
import { LoginDto, MfaVerifyDto } from './dto/login.dto';
import { Public } from '../../common/decorators/public.decorator';
import { CurrentUser, JwtPayload } from '../../common/decorators/current-user.decorator';
import { AuditAction } from '../../common/decorators/audit-action.decorator';
import { PrismaService } from '../../config/prisma.service';
import { EncryptedString } from '@fireos/crypto';

@ApiTags('Authentication')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly mfaService: MfaService,
    private readonly prisma: PrismaService,
  ) {}

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @AuditAction('auth.login', 'User')
  @ApiOperation({ summary: 'Step 1: Email/password login' })
  @ApiResponse({ status: 200, description: 'Returns session token for MFA step, or full tokens if MFA not yet configured' })
  @ApiResponse({ status: 401, description: 'Invalid credentials' })
  @ApiResponse({ status: 403, description: 'Account locked' })
  async login(@Body() dto: LoginDto, @Req() req: Request) {
    const ipAddress = req.socket?.remoteAddress ?? undefined;
    const userAgent = req.headers['user-agent'] ?? undefined;
    return this.authService.login(dto.email, dto.password, ipAddress, userAgent);
  }

  @Public()
  @Post('mfa/verify')
  @HttpCode(HttpStatus.OK)
  @AuditAction('auth.mfa.verify', 'User')
  @ApiOperation({ summary: 'Step 2: Verify TOTP MFA code' })
  @ApiResponse({ status: 200, description: 'Returns access token and refresh token' })
  @ApiResponse({ status: 401, description: 'Invalid code or expired session token' })
  async verifyMfa(@Body() dto: MfaVerifyDto, @Req() req: Request) {
    const ipAddress = req.socket?.remoteAddress ?? undefined;
    const userAgent = req.headers['user-agent'] ?? undefined;
    return this.authService.verifyMfa(dto.sessionToken, dto.totpCode, ipAddress, userAgent);
  }

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  @AuditAction('auth.logout', 'User')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Revoke current session' })
  async logout(@CurrentUser() user: JwtPayload) {
    await this.authService.logout(user.sessionId);
  }

  @Get('mfa/setup')
  @ApiBearerAuth()
  @AuditAction('auth.mfa.setup', 'User')
  @ApiOperation({ summary: 'Generate MFA QR code for authenticator app setup' })
  async setupMfa(@CurrentUser() user: JwtPayload) {
    const dbUser = await this.prisma.user.findUniqueOrThrow({ where: { id: user.sub } });
    const { qrCodeDataUrl, encryptedSecret } = await this.mfaService.generateSecret(dbUser.email);

    // Store the encrypted secret but don't enable MFA yet (requires verify-setup)
    await this.prisma.user.update({
      where: { id: user.sub },
      data: { mfaSecret: encryptedSecret },
    });

    return { qrCodeDataUrl };
  }

  @Post('mfa/confirm-setup')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @AuditAction('auth.mfa.confirmed', 'User')
  @ApiOperation({ summary: 'Confirm MFA setup by verifying the first TOTP code' })
  async confirmMfaSetup(
    @CurrentUser() user: JwtPayload,
    @Body() dto: { totpCode: string },
  ) {
    const dbUser = await this.prisma.user.findUniqueOrThrow({ where: { id: user.sub } });

    if (!dbUser.mfaSecret) {
      return { success: false, message: 'MFA setup not initiated. Call /auth/mfa/setup first.' };
    }

    const valid = this.mfaService.verifyCode(dbUser.mfaSecret as EncryptedString, dto.totpCode);
    if (!valid) {
      return { success: false, message: 'Invalid TOTP code. Scan the QR code again.' };
    }

    await this.prisma.user.update({
      where: { id: user.sub },
      data: { mfaEnabled: true, mfaVerifiedAt: new Date() },
    });

    return { success: true, message: 'MFA enabled successfully' };
  }

  @Get('me')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get current authenticated user profile' })
  async getProfile(@CurrentUser() user: JwtPayload) {
    const dbUser = await this.prisma.user.findUniqueOrThrow({
      where: { id: user.sub },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        badgeNumber: true,
        rank: true,
        role: true,
        mfaEnabled: true,
        stationId: true,
        isActive: true,
        lastLoginAt: true,
        createdAt: true,
      },
    });
    return dbUser;
  }
}

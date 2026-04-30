import { IsEmail, IsString, MinLength, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class LoginDto {
  @ApiProperty({ example: 'j.smith@station7.gov' })
  @IsEmail({}, { message: 'Invalid email address' })
  email!: string;

  @ApiProperty({ example: 'SecureP@ssw0rd!', minLength: 8 })
  @IsString()
  @MinLength(8, { message: 'Password must be at least 8 characters' })
  @MaxLength(128, { message: 'Password too long' })
  password!: string;
}

export class MfaVerifyDto {
  @ApiProperty({ description: 'Temporary session token from login step 1', example: 'eyJ...' })
  @IsString()
  sessionToken!: string;

  @ApiProperty({ description: '6-digit TOTP code from authenticator app', example: '123456' })
  @IsString()
  @MinLength(6)
  @MaxLength(6)
  totpCode!: string;
}

export class RefreshTokenDto {
  @ApiProperty({ description: 'Refresh token (sent in HttpOnly cookie or body)' })
  @IsString()
  refreshToken!: string;
}

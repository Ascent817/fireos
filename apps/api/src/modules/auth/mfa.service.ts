import { Injectable } from '@nestjs/common';
import { TOTP } from 'otpauth';
import * as QRCode from 'qrcode';
import { encrypt, decrypt } from '@fireos/crypto';
import { TOTP_WINDOW, MFA_ISSUER } from '@fireos/config';
import { EncryptedString } from '@fireos/crypto';

export interface MfaSetupResult {
  qrCodeDataUrl: string;
  secret: string; // Show to user once for manual entry; not stored in plaintext
}

@Injectable()
export class MfaService {
  private get encryptionKey(): string {
    const key = process.env['ENCRYPTION_KEY'];
    if (!key) throw new Error('ENCRYPTION_KEY not configured');
    return key;
  }

  private get issuer(): string {
    return process.env['MFA_ISSUER'] ?? MFA_ISSUER;
  }

  /**
   * Generates a new TOTP secret for a user.
   * Returns the QR code URL and the encrypted secret to store in the database.
   */
  async generateSecret(userEmail: string): Promise<MfaSetupResult & { encryptedSecret: EncryptedString }> {
    const totp = new TOTP({
      issuer: this.issuer,
      label: userEmail,
      algorithm: 'SHA1',
      digits: 6,
      period: 30,
    });

    const secret = totp.secret.base32;
    const otpAuthUrl = totp.toString();
    const qrCodeDataUrl = await QRCode.toDataURL(otpAuthUrl);
    const encryptedSecret = encrypt(secret, this.encryptionKey);

    return { qrCodeDataUrl, secret, encryptedSecret };
  }

  /**
   * Verifies a TOTP code against the user's encrypted secret.
   * Returns true if the code is valid within the allowed time window.
   */
  verifyCode(encryptedSecret: EncryptedString, totpCode: string): boolean {
    try {
      const secret = decrypt(encryptedSecret, this.encryptionKey);
      const totp = new TOTP({
        issuer: this.issuer,
        algorithm: 'SHA1',
        digits: 6,
        period: 30,
        secret,
      });

      const delta = totp.validate({ token: totpCode, window: TOTP_WINDOW });
      return delta !== null;
    } catch {
      return false;
    }
  }
}

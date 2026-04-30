/**
 * AES-256-GCM encryption/decryption utilities.
 *
 * Uses Node.js built-in `crypto` module — no external runtime dependency.
 * Each encryption operation generates a unique random IV to ensure
 * ciphertext is different even for identical plaintext with the same key.
 *
 * Cipher output format (all concatenated, then base64url encoded):
 *   [ IV (12 bytes) | AuthTag (16 bytes) | Ciphertext (variable) ]
 *
 * FIPS note: Node.js can be run in FIPS mode on production (GovCloud)
 * which validates AES-GCM through the FIPS-validated OpenSSL module.
 */
import { createCipheriv, createDecipheriv, randomBytes } from 'crypto';
import { AES_IV_LENGTH, AES_AUTH_TAG_LENGTH } from '@fireos/config';

/** Encoded string format returned by encrypt() */
export type EncryptedString = string & { readonly _brand: 'EncryptedString' };

/**
 * Parses a 256-bit hex key string into a Buffer.
 * Throws if the key is not exactly 64 hex characters.
 */
function parseKey(hexKey: string): Buffer {
  if (!/^[0-9a-fA-F]{64}$/.test(hexKey)) {
    throw new Error('Encryption key must be exactly 64 hex characters (256-bit AES key)');
  }
  return Buffer.from(hexKey, 'hex');
}

/**
 * Encrypts plaintext using AES-256-GCM.
 *
 * @param plaintext  - The string to encrypt
 * @param hexKey     - 256-bit key as a 64-character hex string (from ENCRYPTION_KEY env var)
 * @returns          - Base64url-encoded string: [IV | AuthTag | Ciphertext]
 */
export function encrypt(plaintext: string, hexKey: string): EncryptedString {
  const key = parseKey(hexKey);
  const iv = randomBytes(AES_IV_LENGTH);
  const cipher = createCipheriv('aes-256-gcm', key, iv);

  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();

  // Concatenate IV + authTag + ciphertext and encode as base64url (URL-safe, no padding issues)
  const combined = Buffer.concat([iv, authTag, encrypted]);
  return combined.toString('base64url') as EncryptedString;
}

/**
 * Decrypts a ciphertext produced by `encrypt()`.
 *
 * @param ciphertext - Base64url-encoded string from encrypt()
 * @param hexKey     - Same 256-bit key used for encryption
 * @returns          - The original plaintext string
 * @throws           - If the auth tag fails (data tampered or wrong key)
 */
export function decrypt(ciphertext: EncryptedString, hexKey: string): string {
  const key = parseKey(hexKey);
  const combined = Buffer.from(ciphertext, 'base64url');

  // Minimum valid length is IV + AuthTag (0 bytes of ciphertext = empty plaintext)
  if (combined.length < AES_IV_LENGTH + AES_AUTH_TAG_LENGTH) {
    throw new Error('Ciphertext too short — data may be corrupted');
  }

  const iv = combined.subarray(0, AES_IV_LENGTH);
  const authTag = combined.subarray(AES_IV_LENGTH, AES_IV_LENGTH + AES_AUTH_TAG_LENGTH);
  const encrypted = combined.subarray(AES_IV_LENGTH + AES_AUTH_TAG_LENGTH);

  const decipher = createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(authTag);

  // If authTag is wrong, decipher.final() throws — this is intentional and correct
  return decipher.update(encrypted) + decipher.final('utf8');
}

/**
 * Encrypts a value only if it is defined and non-null.
 * Returns null/undefined as-is.
 */
export function encryptNullable(
  value: string | null | undefined,
  hexKey: string,
): EncryptedString | null | undefined {
  if (value === null || value === undefined) return value;
  return encrypt(value, hexKey);
}

/**
 * Decrypts a value only if it is defined and non-null.
 * Returns null/undefined as-is.
 */
export function decryptNullable(
  value: EncryptedString | null | undefined,
  hexKey: string,
): string | null | undefined {
  if (value === null || value === undefined) return value;
  return decrypt(value, hexKey);
}

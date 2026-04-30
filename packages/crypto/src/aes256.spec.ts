import { describe, it, expect } from 'vitest';
import { encrypt, decrypt, encryptNullable, decryptNullable, type EncryptedString } from './aes256';

const TEST_KEY = 'a'.repeat(64); // 64 hex chars = 256-bit key (all 'a' for testing)

describe('AES-256-GCM encrypt/decrypt', () => {
  it('round-trips plaintext correctly', () => {
    const plaintext = 'Hello, FireOS!';
    const ciphertext = encrypt(plaintext, TEST_KEY);
    expect(decrypt(ciphertext, TEST_KEY)).toBe(plaintext);
  });

  it('produces different ciphertext for the same plaintext (unique IVs)', () => {
    const plaintext = 'same input';
    const ct1 = encrypt(plaintext, TEST_KEY);
    const ct2 = encrypt(plaintext, TEST_KEY);
    expect(ct1).not.toBe(ct2);
    // Both must still decrypt correctly
    expect(decrypt(ct1, TEST_KEY)).toBe(plaintext);
    expect(decrypt(ct2, TEST_KEY)).toBe(plaintext);
  });

  it('round-trips empty string', () => {
    const ct = encrypt('', TEST_KEY);
    expect(decrypt(ct, TEST_KEY)).toBe('');
  });

  it('round-trips unicode and special characters', () => {
    const plaintext = '🚒 Chainsaw needs sharpening — NFPA 1851 §4.2.3';
    const ct = encrypt(plaintext, TEST_KEY);
    expect(decrypt(ct, TEST_KEY)).toBe(plaintext);
  });

  it('round-trips a long string (simulates long transcript)', () => {
    const plaintext = 'A'.repeat(10_000);
    const ct = encrypt(plaintext, TEST_KEY);
    expect(decrypt(ct, TEST_KEY)).toBe(plaintext);
  });

  it('throws on wrong key during decrypt', () => {
    const ct = encrypt('secret', TEST_KEY);
    const wrongKey = 'b'.repeat(64);
    expect(() => decrypt(ct, wrongKey)).toThrow();
  });

  it('throws on tampered ciphertext', () => {
    const ct = encrypt('secret', TEST_KEY);
    // Flip last few chars to simulate tampering
    const tampered = (ct.slice(0, -4) + 'XXXX') as EncryptedString;
    expect(() => decrypt(tampered, TEST_KEY)).toThrow();
  });

  it('throws on invalid key length', () => {
    expect(() => encrypt('test', 'tooshort')).toThrow('64 hex characters');
    expect(() => encrypt('test', 'g'.repeat(64))).toThrow('hex characters'); // non-hex
  });

  it('throws on truncated ciphertext', () => {
    const ct = ('abc' as EncryptedString); // too short
    expect(() => decrypt(ct, TEST_KEY)).toThrow();
  });

  describe('nullable helpers', () => {
    it('passes null through unchanged', () => {
      expect(encryptNullable(null, TEST_KEY)).toBeNull();
      expect(decryptNullable(null, TEST_KEY)).toBeNull();
    });

    it('passes undefined through unchanged', () => {
      expect(encryptNullable(undefined, TEST_KEY)).toBeUndefined();
      expect(decryptNullable(undefined, TEST_KEY)).toBeUndefined();
    });

    it('encrypts and decrypts non-null values', () => {
      const ct = encryptNullable('hello', TEST_KEY);
      expect(ct).not.toBeNull();
      expect(decryptNullable(ct, TEST_KEY)).toBe('hello');
    });
  });
});

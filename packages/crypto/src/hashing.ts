/**
 * Password hashing using Argon2id.
 *
 * Argon2id is the OWASP-recommended algorithm for password hashing.
 * It is memory-hard (resists GPU-based brute force) and resistant to
 * side-channel timing attacks.
 *
 * Parameters follow OWASP minimum recommendations:
 *   - Memory: 19 MiB (19456 KiB)
 *   - Iterations: 2
 *   - Parallelism: 1
 */
import argon2 from 'argon2';
import { ARGON2_MEMORY_COST, ARGON2_TIME_COST, ARGON2_PARALLELISM } from '@fireos/config';

const ARGON2_OPTIONS = {
  type: argon2.argon2id,
  memoryCost: ARGON2_MEMORY_COST,
  timeCost: ARGON2_TIME_COST,
  parallelism: ARGON2_PARALLELISM,
} as const;

/**
 * Hashes a plaintext password using Argon2id.
 * The returned string includes the salt and algorithm parameters,
 * so only the hash needs to be stored.
 */
export async function hashPassword(plaintext: string): Promise<string> {
  return argon2.hash(plaintext, ARGON2_OPTIONS);
}

/**
 * Verifies a plaintext password against a stored Argon2id hash.
 * Returns true only if the password matches.
 *
 * This function is timing-safe — Argon2 performs a constant-time comparison.
 */
export async function verifyPassword(hash: string, plaintext: string): Promise<boolean> {
  try {
    return await argon2.verify(hash, plaintext, ARGON2_OPTIONS);
  } catch {
    // Malformed hash or algorithm mismatch — treat as failure
    return false;
  }
}

/**
 * Checks whether a stored hash needs to be rehashed due to updated parameters.
 * Use this to transparently upgrade hashes on next login.
 */
export function needsRehash(hash: string): boolean {
  return argon2.needsRehash(hash, ARGON2_OPTIONS);
}

/** Maximum number of consecutive failed login attempts before account lockout */
export const MAX_FAILED_LOGIN_ATTEMPTS = 5;

/** Base lockout duration in milliseconds (doubles with each subsequent lockout) */
export const BASE_LOCKOUT_DURATION_MS = 5 * 60 * 1000; // 5 minutes

/** Maximum lockout duration (caps exponential backoff) */
export const MAX_LOCKOUT_DURATION_MS = 24 * 60 * 60 * 1000; // 24 hours

/** TOTP window: number of 30-second periods to accept before/after current */
export const TOTP_WINDOW = 1;

/** Argon2id memory cost in KiB (OWASP recommendation: 19 MiB minimum) */
export const ARGON2_MEMORY_COST = 19456;

/** Argon2id time cost (iterations) */
export const ARGON2_TIME_COST = 2;

/** Argon2id parallelism factor */
export const ARGON2_PARALLELISM = 1;

/** AES-256-GCM IV length in bytes */
export const AES_IV_LENGTH = 12;

/** AES-256-GCM auth tag length in bytes */
export const AES_AUTH_TAG_LENGTH = 16;

/** Audit log retention minimum in days (CJIS requirement: 1 year) */
export const AUDIT_RETENTION_DAYS = 365;

/** PHI redaction placeholder tokens */
export const PHI_REDACTION_TOKENS = {
  NAME: '[REDACTED-NAME]',
  SSN: '[REDACTED-SSN]',
  DOB: '[REDACTED-DOB]',
  PHONE: '[REDACTED-PHONE]',
  ADDRESS: '[REDACTED-ADDRESS]',
  EMAIL: '[REDACTED-EMAIL]',
  MEDICAL: '[REDACTED-MEDICAL]',
} as const;

/** NFPA 1851: Maximum service life for structural firefighting ensemble */
export const PPE_MAX_SERVICE_LIFE_YEARS = 10;

/** Default MFA issuer name shown in authenticator apps */
export const MFA_ISSUER = 'FireOS';

/** Default pagination page size */
export const DEFAULT_PAGE_SIZE = 25;

/** Maximum pagination page size */
export const MAX_PAGE_SIZE = 100;

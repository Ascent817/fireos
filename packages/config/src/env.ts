import { z } from 'zod';

/**
 * Zod schema for all environment variables consumed by the API.
 * The application will throw at startup if any required variable is missing
 * or fails validation — no silent fallbacks for security-critical values.
 */
export const apiEnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'staging', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3001),

  // Database
  DATABASE_URL: z.string().url('DATABASE_URL must be a valid connection URL'),

  // Redis
  REDIS_URL: z.string().url('REDIS_URL must be a valid connection URL'),

  // JWT — minimum 32 characters to ensure adequate entropy
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
  JWT_REFRESH_SECRET: z.string().min(32, 'JWT_REFRESH_SECRET must be at least 32 characters'),
  JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
  JWT_REFRESH_EXPIRES_IN: z.string().default('7d'),

  // AES-256 key: 64 hex chars = 256 bits
  ENCRYPTION_KEY: z
    .string()
    .length(64, 'ENCRYPTION_KEY must be exactly 64 hex characters (256-bit)')
    .regex(/^[0-9a-fA-F]{64}$/, 'ENCRYPTION_KEY must contain only hex characters'),

  // MFA
  MFA_ISSUER: z.string().default('FireOS'),

  // ASR — required in non-test environments
  DEEPGRAM_API_KEY: z
    .string()
    .min(1)
    .optional()
    .refine((val) => process.env['NODE_ENV'] === 'test' || val !== undefined, {
      message: 'DEEPGRAM_API_KEY is required outside of test environments',
    }),

  // Audio storage — local filesystem path for uploaded voice recordings
  // Production: replace with S3 bucket config
  AUDIO_STORAGE_PATH: z.string().default('/tmp/fireos-audio'),

  // CORS
  CORS_ORIGINS: z.string().default('http://localhost:3000'),

  // Rate limiting
  RATE_LIMIT_TTL_MS: z.coerce.number().int().positive().default(60000),
  RATE_LIMIT_MAX_REQUESTS: z.coerce.number().int().positive().default(100),
  AUTH_RATE_LIMIT_MAX_REQUESTS: z.coerce.number().int().positive().default(10),
});

export type ApiEnv = z.infer<typeof apiEnvSchema>;

/**
 * Validates and parses environment variables.
 * Call once at application bootstrap — throws with a descriptive message if invalid.
 */
export function validateApiEnv(env: NodeJS.ProcessEnv = process.env): ApiEnv {
  const result = apiEnvSchema.safeParse(env);
  if (!result.success) {
    const formatted = result.error.issues
      .map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`)
      .join('\n');
    throw new Error(`Environment validation failed:\n${formatted}`);
  }
  return result.data;
}

// Web app env (Next.js — only NEXT_PUBLIC_ vars are available client-side)
export const webEnvSchema = z.object({
  NEXT_PUBLIC_API_URL: z.string().url().default('http://localhost:3001'),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
});

export type WebEnv = z.infer<typeof webEnvSchema>;

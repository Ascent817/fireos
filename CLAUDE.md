# FireOS — Codebase Guide

Voice-native, open-source station management platform for fire departments.

## Quick Start

```bash
# One-time setup (copies .env, starts Docker, runs migrations, seeds DB)
bash infrastructure/scripts/setup-dev.sh

# Daily development
docker compose -f infrastructure/docker/docker-compose.yml up -d
pnpm dev          # Starts API (port 3001) + Web (port 3000) in parallel

# Useful commands
pnpm lint         # Lint all packages
pnpm typecheck    # TypeScript check all packages
pnpm test         # Run unit tests across all packages
pnpm --filter @fireos/api db:studio   # Prisma Studio (visual DB browser)
```

## Architecture

**Monorepo** managed by Turborepo + pnpm workspaces.

| App/Package            | Path                    | Purpose                                              |
| ---------------------- | ----------------------- | ---------------------------------------------------- |
| `@fireos/api`          | `apps/api`              | NestJS REST API — all business logic and data access |
| `@fireos/web`          | `apps/web`              | Next.js 15 station dashboard (App Router)            |
| `@fireos/config`       | `packages/config`       | Zod env validation + shared constants                |
| `@fireos/crypto`       | `packages/crypto`       | AES-256-GCM, Argon2id, PHI detector                  |
| `@fireos/shared-types` | `packages/shared-types` | TypeScript interfaces + enums (no runtime deps)      |

## Security Rules — Never Break These

1. **No plaintext secrets**: Passwords → Argon2id. Sensitive fields → AES-256-GCM via `@fireos/crypto`.
2. **Audit everything**: `AuditInterceptor` is global. Every state-changing operation is logged. `AuditEvent` rows are **never deleted or updated**.
3. **Tenant isolation**: All DB queries must be scoped to `user.stationId`. Enforced in service layers.
4. **PHI pipeline**: Voice transcripts must pass through `detectAndRedactPhi()` before storage. Raw transcript stored encrypted, ADMIN-only. Redacted version for general access.
5. **No `.env` commits**: `.env` is git-ignored. Use `.env.example` as the template.
6. **JWT access tokens expire in 15 minutes**. Never extend this for convenience.

## API Design

- Base: `http://localhost:3001/api/v1`
- Swagger UI: `http://localhost:3001/api/docs` (dev only)
- All responses: `{ data: T, meta: { timestamp } }` or `{ error: { code, message } }`
- Auth: `Authorization: Bearer <access_token>`
- Versioning: URL-based (`/api/v1/`)

## Database

- ORM: Prisma — schema at `apps/api/prisma/schema.prisma`
- All models have `createdAt`, `updatedAt`, `deletedAt` (soft delete)
- **Never call `prisma.<model>.delete()`** — use `prisma.softDelete()` or set `deletedAt`
- Exception: `AuditEvent` — no soft delete, no hard delete

## Dev Credentials (seed data)

| Email                  | Password         | Role         |
| ---------------------- | ---------------- | ------------ |
| chief@station7.local   | Dev@Password123! | ADMIN        |
| captain@station7.local | Dev@Password123! | OFFICER      |
| ff1@station7.local     | Dev@Password123! | MEMBER       |
| admin@fireos.local     | Dev@Admin456!    | SYSTEM_ADMIN |

MFA is not pre-configured. Call `GET /api/v1/auth/mfa/setup` after logging in to enable it.

## Compliance Notes

- **CJIS**: MFA (TOTP), account lockout after 5 failures, TLS 1.2+, AES-256, append-only audit log, US-only hosting in production (AWS GovCloud).
- **HIPAA**: PHI detection + redaction on all voice transcripts. Raw transcript restricted to ADMIN+. Never log patient data in application logs.

## Phase Roadmap

- **Phase 1 (current)**: Foundation — auth, dashboard, memos, assets, audit log
- **Phase 2**: Voice core — PWA recording, Deepgram ASR, PHI pipeline, confirmation flow
- **Phase 3**: Shifts & handover — shift lifecycle, digital handover with sign-offs, NERIS export

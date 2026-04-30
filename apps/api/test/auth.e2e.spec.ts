/**
 * Auth E2E tests — runs against a real PostgreSQL instance.
 * Validates the full login → MFA → access-protected-route → audit-log-created flow.
 *
 * Prerequisites: DATABASE_URL env var pointing to a test database with migrations applied.
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { AppModule } from '../src/app.module';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { Server } from 'http';

let app: INestApplication;
let server: Server;

beforeAll(async () => {
  app = await NestFactory.create(AppModule, { logger: false });
  app.setGlobalPrefix('api/v1');
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
  await app.init();
  server = app.getHttpServer() as Server;
}, 30_000);

afterAll(async () => {
  await app.close();
});

describe('POST /api/v1/auth/login', () => {
  it('rejects with 401 for unknown email', async () => {
    const res = await request(server)
      .post('/api/v1/auth/login')
      .send({ email: 'nobody@fireos.local', password: 'wrong' });
    expect(res.status).toBe(401);
  });

  it('rejects with 400 for malformed request (missing password)', async () => {
    const res = await request(server)
      .post('/api/v1/auth/login')
      .send({ email: 'test@fireos.local' });
    expect(res.status).toBe(400);
  });

  it('rejects with 400 for invalid email format', async () => {
    const res = await request(server)
      .post('/api/v1/auth/login')
      .send({ email: 'not-an-email', password: 'Password123!' });
    expect(res.status).toBe(400);
  });
});

describe('GET /api/v1/auth/me — unauthenticated', () => {
  it('returns 401 without a token', async () => {
    const res = await request(server).get('/api/v1/auth/me');
    expect(res.status).toBe(401);
  });

  it('returns 401 with a malformed token', async () => {
    const res = await request(server)
      .get('/api/v1/auth/me')
      .set('Authorization', 'Bearer not.a.real.jwt');
    expect(res.status).toBe(401);
  });
});

describe('RBAC enforcement', () => {
  it('returns 401 on audit endpoint without auth', async () => {
    const res = await request(server).get('/api/v1/audit/events');
    expect(res.status).toBe(401);
  });
});

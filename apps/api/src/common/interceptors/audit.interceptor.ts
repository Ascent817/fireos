import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
  Logger,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Observable, tap, catchError, throwError } from 'rxjs';
import { Request } from 'express';
import { PrismaService } from '../../config/prisma.service';
import { JwtPayload } from '../decorators/current-user.decorator';
import { AUDIT_ACTION_KEY, AUDIT_RESOURCE_KEY } from '../decorators/audit-action.decorator';

interface RequestWithUser extends Request {
  user?: JwtPayload;
  params: Record<string, string>;
}

/**
 * Global audit interceptor — records every controller action to the AuditEvent table.
 *
 * Runs for ALL routes (including those that error). The interceptor:
 *   - Reads the @AuditAction() decorator metadata for the action/resource label
 *   - Falls back to HTTP method + path if no decorator is present
 *   - Records actor, IP, user agent, session, outcome, and response metadata
 *   - Never throws — audit failures are logged but do not affect the response
 *
 * The AuditEvent table is append-only. No records are ever updated or deleted.
 */
@Injectable()
export class AuditInterceptor implements NestInterceptor {
  private readonly logger = new Logger(AuditInterceptor.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly reflector: Reflector,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request = context.switchToHttp().getRequest<RequestWithUser>();
    const startTime = Date.now();

    // Skip audit logging for health check / swagger endpoints
    if (this.shouldSkip(request)) {
      return next.handle();
    }

    const action = this.resolveAction(context, request);
    const resource = this.resolveResource(context);
    const resourceId = this.resolveResourceId(request);
    const actor = request.user;

    return next.handle().pipe(
      tap(() => {
        this.writeAuditEvent({
          actorId: actor?.sub ?? null,
          action,
          resource,
          resourceId,
          ipAddress: this.getClientIp(request),
          userAgent: (request.headers['user-agent'] as string | undefined) ?? null,
          sessionId: actor?.sessionId ?? null,
          success: true,
          details: { durationMs: Date.now() - startTime },
        });
      }),
      catchError((err: unknown) => {
        this.writeAuditEvent({
          actorId: actor?.sub ?? null,
          action,
          resource,
          resourceId,
          ipAddress: this.getClientIp(request),
          userAgent: (request.headers['user-agent'] as string | undefined) ?? null,
          sessionId: actor?.sessionId ?? null,
          success: false,
          details: {
            durationMs: Date.now() - startTime,
            error: err instanceof Error ? err.message : 'Unknown error',
          },
        });
        return throwError(() => err);
      }),
    );
  }

  private resolveAction(context: ExecutionContext, request: RequestWithUser): string {
    const decorated = this.reflector.getAllAndOverride<string>(AUDIT_ACTION_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (decorated) return decorated;
    // Fallback: "GET /api/v1/users"
    return `${request.method} ${request.path}`;
  }

  private resolveResource(context: ExecutionContext): string {
    return (
      this.reflector.getAllAndOverride<string>(AUDIT_RESOURCE_KEY, [
        context.getHandler(),
        context.getClass(),
      ]) ?? 'Unknown'
    );
  }

  private resolveResourceId(request: RequestWithUser): string | null {
    return request.params['id'] ?? null;
  }

  private getClientIp(request: RequestWithUser): string | null {
    // Trust X-Forwarded-For only if behind a known proxy; for MVP, use remoteAddress
    const forwarded = request.headers['x-forwarded-for'];
    if (typeof forwarded === 'string') {
      return forwarded.split(',').at(0)?.trim() ?? null;
    }
    return request.socket?.remoteAddress ?? null;
  }

  private shouldSkip(request: RequestWithUser): boolean {
    const skipPaths = ['/health', '/api/docs', '/api/docs-json'];
    return skipPaths.some((p) => request.path.startsWith(p));
  }

  private writeAuditEvent(data: {
    actorId: string | null;
    action: string;
    resource: string;
    resourceId: string | null;
    ipAddress: string | null;
    userAgent: string | null;
    sessionId: string | null;
    success: boolean;
    details: Record<string, string | number | boolean | null>;
  }): void {
    // Fire-and-forget — audit failure must never break the response flow
    this.prisma.auditEvent
      .create({
        data: {
          actorId: data.actorId ?? undefined,
          action: data.action,
          resource: data.resource,
          resourceId: data.resourceId ?? undefined,
          ipAddress: data.ipAddress,
          userAgent: data.userAgent,
          sessionId: data.sessionId ?? undefined,
          success: data.success,
          // Cast to satisfy Prisma's InputJsonValue — we control the shape
          details: data.details as Record<string, string | number | boolean | null>,
        },
      })
      .catch((err: unknown) => {
        // Critical: log audit write failures prominently but do NOT rethrow
        this.logger.error('AUDIT WRITE FAILURE — investigate immediately', err);
      });
  }
}

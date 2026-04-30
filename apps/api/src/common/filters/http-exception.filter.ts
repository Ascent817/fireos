import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Response } from 'express';
import { ApiErrorResponse } from '@fireos/shared-types';

/**
 * Global HTTP exception filter.
 * Transforms all thrown HttpExceptions into the standard error envelope.
 * Unexpected errors (non-HttpException) are converted to 500 without leaking stack traces.
 */
@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();

    let status: number;
    let code: string;
    let message: string;
    let details: Record<string, string[]> | undefined;

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const exceptionResponse = exception.getResponse();

      if (typeof exceptionResponse === 'object' && exceptionResponse !== null) {
        const exRes = exceptionResponse as {
          message?: string | string[];
          error?: string;
        };

        // class-validator returns message as an array of field errors
        if (Array.isArray(exRes.message)) {
          message = 'Validation failed';
          code = 'VALIDATION_ERROR';
          // Group messages by field (best-effort)
          details = { errors: exRes.message };
        } else {
          message = exRes.message ?? exception.message;
          code = this.statusToCode(status);
        }
      } else {
        message = String(exceptionResponse);
        code = this.statusToCode(status);
      }
    } else {
      // Unexpected error — do not leak details to the client
      status = HttpStatus.INTERNAL_SERVER_ERROR;
      code = 'INTERNAL_SERVER_ERROR';
      message = 'An unexpected error occurred';

      this.logger.error(
        'Unhandled exception',
        exception instanceof Error ? exception.stack : String(exception),
      );
    }

    const errorResponse: ApiErrorResponse = {
      error: {
        code,
        message,
        // exactOptionalPropertyTypes: only include `details` key when value is defined
        ...(details !== undefined && { details }),
      },
      meta: { timestamp: new Date().toISOString() },
    };

    response.status(status).json(errorResponse);
  }

  private statusToCode(status: number): string {
    const map: Record<number, string> = {
      400: 'BAD_REQUEST',
      401: 'UNAUTHORIZED',
      403: 'FORBIDDEN',
      404: 'NOT_FOUND',
      409: 'CONFLICT',
      422: 'UNPROCESSABLE_ENTITY',
      429: 'TOO_MANY_REQUESTS',
      500: 'INTERNAL_SERVER_ERROR',
    };
    return map[status] ?? `HTTP_${status}`;
  }
}

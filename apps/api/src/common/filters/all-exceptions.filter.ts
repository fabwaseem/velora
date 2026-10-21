import { randomUUID } from 'node:crypto';

import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { ZodError } from 'zod';

import { Prisma } from '../../generated/prisma/client.js';

export interface ApiErrorEnvelope {
  statusCode: number;
  error: string;
  message: string;
  path: string;
  timestamp: string;
  correlationId: string;
}

const STATUS_TEXT: Record<number, string> = {
  400: 'Bad Request',
  401: 'Unauthorized',
  403: 'Forbidden',
  404: 'Not Found',
  405: 'Method Not Allowed',
  409: 'Conflict',
  422: 'Unprocessable Entity',
  429: 'Too Many Requests',
  500: 'Internal Server Error',
};

function isPrismaKnownError(
  exception: unknown,
): exception is InstanceType<typeof Prisma.PrismaClientKnownRequestError> {
  if (exception instanceof Prisma.PrismaClientKnownRequestError) return true;
  // Duck-typing fallback for errors crossing generated-client boundaries.
  return (
    typeof exception === 'object' &&
    exception !== null &&
    (exception as { name?: unknown }).name ===
      'PrismaClientKnownRequestError' &&
    typeof (exception as { code?: unknown }).code === 'string'
  );
}

function isZodError(exception: unknown): exception is ZodError {
  return (
    exception instanceof ZodError ||
    (typeof exception === 'object' &&
      exception !== null &&
      (exception as { name?: unknown }).name === 'ZodError' &&
      Array.isArray((exception as { issues?: unknown }).issues))
  );
}

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<{
      status: (code: number) => { json: (body: unknown) => void };
      setHeader?: (name: string, value: string) => void;
    }>();
    const request = ctx.getRequest<{
      url?: string;
      originalUrl?: string;
      id?: string | number;
      headers?: Record<string, string | string[] | undefined>;
    }>();

    const headerId = request?.headers?.['x-correlation-id'];
    const correlationId =
      (typeof request?.id === 'string' && request.id) ||
      (Array.isArray(headerId) ? headerId[0] : headerId) ||
      randomUUID();

    let statusCode: number = HttpStatus.INTERNAL_SERVER_ERROR;
    let error = STATUS_TEXT[statusCode];
    let message = 'Internal server error';

    if (exception instanceof HttpException) {
      statusCode = exception.getStatus();
      const res = exception.getResponse();
      error = STATUS_TEXT[statusCode] ?? exception.name;
      if (typeof res === 'string') {
        message = res;
      } else if (res && typeof res === 'object') {
        const body = res as { message?: unknown; error?: unknown };
        if (Array.isArray(body.message)) {
          message = body.message.map(String).join('; ');
        } else if (typeof body.message === 'string') {
          message = body.message;
        } else {
          message = exception.message;
        }
        if (typeof body.error === 'string') error = body.error;
      } else {
        message = exception.message;
      }
    } else if (isPrismaKnownError(exception)) {
      const code = (exception as { code: string }).code;
      if (code === 'P2002') {
        statusCode = HttpStatus.CONFLICT;
        message = 'A record with this value already exists';
      } else if (code === 'P2025') {
        statusCode = HttpStatus.NOT_FOUND;
        message = 'Record not found';
      } else if (code === 'P2003') {
        statusCode = HttpStatus.CONFLICT;
        message = 'A related record prevents this operation';
      } else {
        statusCode = HttpStatus.BAD_REQUEST;
        message = 'Database request failed';
      }
      error = STATUS_TEXT[statusCode];
      this.logger.warn(
        `Prisma error ${code} [${correlationId}]: ${exception.message}`,
      );
    } else if (isZodError(exception)) {
      statusCode = HttpStatus.BAD_REQUEST;
      error = STATUS_TEXT[statusCode];
      message = exception.issues
        .map((issue) => {
          const path = issue.path.join('.');
          return path ? `${path}: ${issue.message}` : issue.message;
        })
        .join('; ');
    } else {
      // Unknown error: log the real thing, never leak it to the client.
      this.logger.error(
        `Unhandled error [${correlationId}]`,
        exception instanceof Error ? exception.stack : String(exception),
      );
    }

    const envelope: ApiErrorEnvelope = {
      statusCode,
      error,
      message,
      path: request?.originalUrl ?? request?.url ?? '',
      timestamp: new Date().toISOString(),
      correlationId,
    };

    response.setHeader?.('x-correlation-id', correlationId);
    response.status(statusCode).json(envelope);
  }
}

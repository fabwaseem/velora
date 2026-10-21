import { ArgumentsHost, BadRequestException, NotFoundException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';

import { Prisma } from '../../generated/prisma/client.js';
import { AllExceptionsFilter } from './all-exceptions.filter.js';

function runFilter(exception: unknown) {
  const filter = new AllExceptionsFilter();
  const json = vi.fn((_body: unknown) => undefined);
  const status = vi.fn((_code: number) => ({ json }));
  const response = { status, setHeader: vi.fn() };
  const request = {
    originalUrl: '/api/v1/things',
    url: '/api/v1/things',
    headers: { 'x-correlation-id': 'corr-123' },
  };
  const host = {
    switchToHttp: () => ({
      getResponse: () => response,
      getRequest: () => request,
    }),
  } as unknown as ArgumentsHost;
  filter.catch(exception, host);
  expect(status).toHaveBeenCalledTimes(1);
  expect(json).toHaveBeenCalledTimes(1);
  return {
    statusCode: status.mock.calls[0]?.[0] as unknown as number,
    body: json.mock.calls[0]?.[0] as unknown as Record<string, unknown>,
  };
}

describe('AllExceptionsFilter', () => {
  it('produces the exact envelope for an HttpException', () => {
    const { statusCode, body } = runFilter(new NotFoundException('Thing missing'));
    expect(statusCode).toBe(404);
    expect(Object.keys(body).sort()).toEqual(
      ['correlationId', 'error', 'message', 'path', 'statusCode', 'timestamp'].sort(),
    );
    expect(body.statusCode).toBe(404);
    expect(body.error).toBe('Not Found');
    expect(body.message).toBe('Thing missing');
    expect(body.path).toBe('/api/v1/things');
    expect(body.correlationId).toBe('corr-123');
    expect(typeof body.timestamp).toBe('string');
  });

  it('joins array validation messages with "; "', () => {
    const { body } = runFilter(
      new BadRequestException({
        message: ['name is required', 'email is invalid'],
        error: 'Bad Request',
      }),
    );
    expect(body.statusCode).toBe(400);
    expect(body.message).toBe('name is required; email is invalid');
  });

  it('maps Prisma P2002 to 409 with the fixed message', () => {
    const error = new Prisma.PrismaClientKnownRequestError(
      'Unique constraint failed',
      { code: 'P2002', clientVersion: '7.10.1' },
    );
    const { statusCode, body } = runFilter(error);
    expect(statusCode).toBe(409);
    expect(body.error).toBe('Conflict');
    expect(body.message).toBe('A record with this value already exists');
  });

  it('maps Prisma P2025 to 404', () => {
    const error = new Prisma.PrismaClientKnownRequestError('Not found', {
      code: 'P2025',
      clientVersion: '7.10.1',
    });
    const { statusCode, body } = runFilter(error);
    expect(statusCode).toBe(404);
    expect(body.message).toBe('Record not found');
  });

  it('maps ZodError to 400', async () => {
    const { z } = await import('zod');
    let zodError: unknown;
    try {
      z.object({ name: z.string() }).parse({});
    } catch (caught) {
      zodError = caught;
    }
    const { statusCode, body } = runFilter(zodError);
    expect(statusCode).toBe(400);
    expect(body.error).toBe('Bad Request');
    expect(String(body.message)).toContain('name');
  });

  it('hides unknown errors behind a generic 500', () => {
    const { statusCode, body } = runFilter(new Error('database password is hunter2'));
    expect(statusCode).toBe(500);
    expect(body.error).toBe('Internal Server Error');
    expect(body.message).toBe('Internal server error');
    expect(JSON.stringify(body)).not.toContain('hunter2');
  });
});

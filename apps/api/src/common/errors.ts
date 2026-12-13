import { type ArgumentsHost, Catch, type ExceptionFilter, HttpException, Logger } from '@nestjs/common';
import type { Request, Response } from 'express';

/** `code` is stable and translated by the web app; no internal details are sent to clients. */
export class AppError extends HttpException {
  constructor(status: number, readonly code: string, details: Record<string, unknown> = {}) {
    super({ statusCode: status, code, ...details }, status);
  }
}
export const notFound = () => new AppError(404, 'not_found');
export const forbidden = () => new AppError(403, 'forbidden');
export const conflict = (code: string, details?: Record<string, unknown>) => new AppError(409, code, details);
export const badRequest = (code: string, details?: Record<string, unknown>) => new AppError(400, code, details);

const PG_ERRORS: Record<string, [number, string]> = {
  '23505': [409, 'duplicate'],
  '23P01': [409, 'schedule_conflict'],
  '23503': [400, 'invalid_reference'],
  '23514': [400, 'constraint'],
  '22P02': [400, 'validation'],
};

const HTTP_CODES: Record<number, string> = { 400: 'validation', 401: 'unauthorized', 403: 'forbidden', 404: 'not_found', 413: 'too_large', 429: 'rate_limited' };

export function toResponse(error: unknown): { status: number; body: Record<string, unknown> } {
  if (error instanceof AppError) return { status: error.getStatus(), body: error.getResponse() as Record<string, unknown> };
  if (error instanceof HttpException) {
    const status = error.getStatus();
    return { status, body: { statusCode: status, code: HTTP_CODES[status] ?? 'error' } };
  }
  const code = (error as { code?: unknown } | null)?.code;
  const mapped = typeof code === 'string' ? PG_ERRORS[code] : undefined;
  if (mapped) return { status: mapped[0], body: { statusCode: mapped[0], code: mapped[1] } };
  if (typeof code === 'string' && (code.startsWith('08') || code === 'ECONNREFUSED' || code === '57P01')) {
    return { status: 503, body: { statusCode: 503, code: 'database_unavailable' } };
  }
  // body-parser errors carry their own status (e.g. malformed JSON, payload too large)
  const status = (error as { status?: unknown } | null)?.status;
  if (typeof status === 'number' && status >= 400 && status < 500) {
    return { status, body: { statusCode: status, code: HTTP_CODES[status] ?? 'error' } };
  }
  return { status: 500, body: { statusCode: 500, code: 'internal' } };
}

@Catch()
export class ErrorFilter implements ExceptionFilter {
  private readonly logger = new Logger('Error');

  catch(error: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const request = http.getRequest<Request>();
    const { status, body } = toResponse(error);
    if (status >= 500) {
      this.logger.error(`${request.method} ${request.path} -> ${status}`, error instanceof Error ? error.stack : String(error));
    }
    http.getResponse<Response>().status(status).json(body);
  }
}

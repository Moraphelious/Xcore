import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { AppError, recordSystemError } from '../utils/errorTracker.js';

declare global {
  namespace Express {
    interface Request {
      requestId?: string;
    }
  }
}

export function requestContextMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  const incoming = req.headers['x-request-id'];
  const cleanIncoming =
    typeof incoming === 'string' && /^[A-Za-z0-9_-]{4,36}$/.test(incoming.trim())
      ? incoming.trim()
      : null;
  const reqId = cleanIncoming || `REQ-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
  req.requestId = reqId;
  res.setHeader('X-Request-Id', reqId);
  next();
}

export function globalErrorHandler(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction
): void {
  const requestId = req.requestId || `REQ-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
  const statusCode =
    err instanceof AppError
      ? err.statusCode
      : typeof (err as { status?: number })?.status === 'number'
        ? (err as { status: number }).status
        : 500;
  const errorCode =
    err instanceof AppError
      ? err.errorCode
      : statusCode >= 500
        ? 'INTERNAL_SERVER_ERROR'
        : 'REQUEST_ERROR';
  const rawMessage =
    err instanceof Error ? err.message : 'Lỗi máy chủ không xác định.';
  const stackTrace = err instanceof Error ? err.stack || null : null;

  if (statusCode >= 500) {
    const isDbError =
      /postgis|postgres|ECONNREFUSED|sql|relation|column|constraint/i.test(rawMessage);
    void recordSystemError({
      source: isDbError ? 'database' : 'backend',
      severity: statusCode >= 500 ? 'fatal' : 'error',
      errorCode,
      message: rawMessage,
      stackTrace,
      routeOrUrl: req.originalUrl || req.url,
      httpStatus: statusCode,
      requestId,
      userId: req.authUser?.id || null,
      deviceInfo: {
        method: req.method,
        userAgent: String(req.headers['user-agent'] || '').slice(0, 160),
      },
    });
  }

  if (res.headersSent) {
    return;
  }

  res.status(statusCode).json({
    error:
      statusCode >= 500
        ? `Hệ thống gặp sự cố tạm thời (Mã: ${requestId}). Đã tự động ghi nhận để đội kỹ thuật xử lý.`
        : rawMessage,
    errorCode,
    requestId,
  });
}

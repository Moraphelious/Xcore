import { Router } from 'express';
import { recordSystemError, type ErrorSeverity } from '../utils/errorTracker.js';

export const telemetryRouter = Router();

// Simple sliding window rate limit: max 30 error telemetry submissions per 5 min per IP
const RATE_WINDOW_MS = 5 * 60 * 1000;
const RATE_MAX_HITS = 30;
const ipHits = new Map<string, number[]>();

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const timestamps = (ipHits.get(ip) || []).filter((t) => now - t < RATE_WINDOW_MS);
  if (timestamps.length >= RATE_MAX_HITS) {
    ipHits.set(ip, timestamps);
    return true;
  }
  timestamps.push(now);
  ipHits.set(ip, timestamps);
  if (ipHits.size > 500) {
    // Periodic cleanup of stale IP entries
    for (const [k, list] of ipHits.entries()) {
      if (list.every((t) => now - t >= RATE_WINDOW_MS)) ipHits.delete(k);
    }
  }
  return false;
}

// POST /api/telemetry/client-error - Collect React ErrorBoundary, window.onerror & User Quick Bug Reports
telemetryRouter.post('/client-error', async (req, res) => {
  try {
    const clientIp = String(
      req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'unknown'
    )
      .split(',')[0]
      .trim();

    if (isRateLimited(clientIp)) {
      res.status(429).json({
        error: 'Bạn đã gửi quá nhiều báo lỗi liên tiếp. Vui lòng thử lại sau ít phút.',
        requestId: req.requestId,
      });
      return;
    }

    const {
      source,
      severity,
      errorCode,
      message,
      stackTrace,
      routeOrUrl,
      httpStatus,
      deviceInfo,
    } = req.body || {};

    const cleanMessage = String(message || '').trim();
    if (!cleanMessage) {
      res.status(400).json({ error: 'Nội dung mô tả lỗi không được để trống.' });
      return;
    }

    const validSource = source === 'user_report' ? 'user_report' : 'frontend';
    const validSeverity: ErrorSeverity =
      severity === 'fatal' || severity === 'warn' ? severity : 'error';

    const recorded = await recordSystemError({
      source: validSource,
      severity: validSeverity,
      errorCode: errorCode ? String(errorCode) : validSource === 'user_report' ? 'USER_BUG_REPORT' : 'CLIENT_RUNTIME_ERROR',
      message: cleanMessage,
      stackTrace: stackTrace ? String(stackTrace) : null,
      routeOrUrl: routeOrUrl ? String(routeOrUrl) : '/',
      httpStatus: typeof httpStatus === 'number' ? httpStatus : null,
      requestId: req.requestId || null,
      userId: req.authUser?.id || null,
      deviceInfo: {
        ...(deviceInfo && typeof deviceInfo === 'object' ? deviceInfo : {}),
        userAgent: String(req.headers['user-agent'] || '').slice(0, 160),
      },
    });

    res.status(201).json({
      ok: true,
      errorId: recorded?.id || null,
      occurrenceCount: recorded?.occurrenceCount || 1,
      requestId: req.requestId,
    });
  } catch (err) {
    console.error('Error recording client telemetry:', err);
    res.status(500).json({
      error: 'Không thể lưu báo cáo sự cố lúc này.',
      requestId: req.requestId,
    });
  }
});

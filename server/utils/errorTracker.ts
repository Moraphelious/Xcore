import crypto from 'node:crypto';
import { pool } from '../db.js';

export type ErrorSource = 'frontend' | 'backend' | 'database' | 'user_report';
export type ErrorSeverity = 'fatal' | 'error' | 'warn';
export type ErrorStatus = 'open' | 'investigating' | 'resolved' | 'ignored';

export class AppError extends Error {
  statusCode: number;
  errorCode: string;

  constructor(message: string, statusCode = 500, errorCode = 'INTERNAL_ERROR') {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.errorCode = errorCode;
  }
}

export function scrubSensitiveData(raw: string | null | undefined, maxLen = 2000): string {
  if (!raw) return '';
  let text = String(raw);
  // Redact postgres connection strings
  text = text.replace(/postgres(?:ql)?:\/\/[^\s'"]+/gi, 'postgresql://[REDACTED]');
  // Redact auth / password / token query or key-value fields
  text = text.replace(
    /((?:password|passwd|secret|token|cookie|authorization|api_key|apikey)\s*[:=]\s*)(?:"[^"]*"|'[^']*'|[^\s,&;]+)/gi,
    '$1[REDACTED]'
  );
  // Redact Bearer JWT/session tokens
  text = text.replace(/Bearer\s+[A-Za-z0-9._-]+/gi, 'Bearer [REDACTED]');
  // Round raw GPS lat/lng pairs with high precision if accidentally embedded
  text = text.replace(
    /(\b(?:lat|lng|latitude|longitude)\s*[:=]\s*)(-?\d+\.\d{5,})/gi,
    (_m, prefix, num) => `${prefix}${Number(num).toFixed(2)}~`
  );
  if (text.length > maxLen) {
    return `${text.slice(0, maxLen)}…`;
  }
  return text;
}

export function computeErrorFingerprint(
  source: string,
  errorCode: string,
  routeOrUrl: string,
  message: string
): string {
  const normalizedMsg = message
    .toLowerCase()
    .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, '<uuid>')
    .replace(/\breq-[0-9a-f]+\b/gi, '<req>')
    .replace(/\b\d{4,}\b/g, '<num>')
    .trim()
    .slice(0, 240);
  const normalizedRoute = routeOrUrl.split('?')[0].trim().slice(0, 140);
  const seed = `${source}|${errorCode}|${normalizedRoute}|${normalizedMsg}`;
  return crypto.createHash('sha256').update(seed).digest('hex').slice(0, 40);
}

async function sendAlertWebhook(payload: {
  errorId: string;
  severity: ErrorSeverity;
  source: ErrorSource;
  errorCode: string;
  message: string;
  routeOrUrl: string;
  requestId?: string | null;
  occurrenceCount: number;
}): Promise<void> {
  const webhookUrl = process.env.ALERT_WEBHOOK_URL?.trim();
  if (!webhookUrl) return;
  try {
    await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(3000),
      body: JSON.stringify({
        content: `[Xcore ${payload.severity.toUpperCase()}] (${payload.source}/${payload.errorCode}) #${payload.occurrenceCount} — ${payload.message} | Route: ${payload.routeOrUrl} | Req: ${payload.requestId || 'N/A'}`,
        embeds: [
          {
            title: `Xcore Error Alert: ${payload.errorCode}`,
            description: payload.message,
            color: payload.severity === 'fatal' ? 15158332 : 15105570,
            fields: [
              { name: 'Nguồn', value: payload.source, inline: true },
              { name: 'Số lần lặp', value: String(payload.occurrenceCount), inline: true },
              { name: 'Request ID', value: payload.requestId || 'N/A', inline: true },
              { name: 'Route', value: payload.routeOrUrl || '/', inline: false },
            ],
          },
        ],
      }),
    });
  } catch {
    // Ignore webhook errors silently so main request never breaks
  }
}

export async function recordSystemError(input: {
  source: ErrorSource;
  severity: ErrorSeverity;
  errorCode?: string;
  message: string;
  stackTrace?: string | null;
  routeOrUrl?: string | null;
  httpStatus?: number | null;
  requestId?: string | null;
  userId?: string | null;
  deviceInfo?: Record<string, unknown> | null;
}): Promise<{ id: string; occurrenceCount: number } | null> {
  try {
    const cleanMessage = scrubSensitiveData(input.message || 'Lỗi không xác định', 1500);
    const cleanStack = input.stackTrace ? scrubSensitiveData(input.stackTrace, 4000) : null;
    const cleanRoute = scrubSensitiveData(input.routeOrUrl || '/', 400);
    const cleanCode = String(input.errorCode || 'UNHANDLED_ERROR')
      .trim()
      .slice(0, 64);

    const fingerprint = computeErrorFingerprint(
      input.source,
      cleanCode,
      cleanRoute,
      cleanMessage
    );

    const safeDevice: Record<string, unknown> = {};
    if (input.deviceInfo && typeof input.deviceInfo === 'object') {
      for (const [k, v] of Object.entries(input.deviceInfo).slice(0, 12)) {
        if (typeof v === 'string') {
          safeDevice[k] = scrubSensitiveData(v, 180);
        } else if (typeof v === 'number' || typeof v === 'boolean') {
          safeDevice[k] = v;
        }
      }
    }

    const res = await pool.query(
      `INSERT INTO system_error_logs (
        fingerprint, source, severity, error_code, message, stack_trace,
        route_or_url, http_status, request_id, user_id, device_info
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::uuid, $11::jsonb)
      ON CONFLICT (fingerprint) DO UPDATE SET
        occurrence_count = system_error_logs.occurrence_count + 1,
        last_seen_at = NOW(),
        severity = CASE
          WHEN EXCLUDED.severity = 'fatal' THEN 'fatal'
          WHEN system_error_logs.severity = 'fatal' THEN 'fatal'
          ELSE EXCLUDED.severity
        END,
        request_id = COALESCE(EXCLUDED.request_id, system_error_logs.request_id),
        stack_trace = COALESCE(EXCLUDED.stack_trace, system_error_logs.stack_trace),
        user_id = COALESCE(EXCLUDED.user_id, system_error_logs.user_id),
        status = CASE
          WHEN system_error_logs.status = 'resolved' THEN 'open'
          ELSE system_error_logs.status
        END
      RETURNING id, occurrence_count`,
      [
        fingerprint,
        input.source,
        input.severity,
        cleanCode,
        cleanMessage,
        cleanStack,
        cleanRoute,
        input.httpStatus ?? null,
        input.requestId || null,
        input.userId || null,
        JSON.stringify(safeDevice),
      ]
    );

    const row = res.rows[0];
    if (row && (input.severity === 'fatal' || (input.httpStatus ?? 0) >= 500 && Number(row.occurrence_count) === 1)) {
      void sendAlertWebhook({
        errorId: row.id,
        severity: input.severity,
        source: input.source,
        errorCode: cleanCode,
        message: cleanMessage,
        routeOrUrl: cleanRoute,
        requestId: input.requestId,
        occurrenceCount: Number(row.occurrence_count),
      });
    }

    return row
      ? { id: row.id, occurrenceCount: Number(row.occurrence_count) }
      : null;
  } catch (err) {
    console.error('Failed to persist system error log:', err);
    return null;
  }
}

export async function recordAuditLog(input: {
  actorUserId?: string | null;
  actorUsername?: string | null;
  action: string;
  featureCode: string;
  targetId?: string | null;
  targetLabel?: string | null;
  beforeSnapshot?: unknown;
  afterSnapshot?: unknown;
  requestId?: string | null;
}): Promise<void> {
  try {
    await pool.query(
      `INSERT INTO admin_audit_logs (
        actor_user_id, actor_username, action, feature_code,
        target_id, target_label, before_snapshot, after_snapshot, request_id
      ) VALUES ($1::uuid, $2, $3, $4, $5, $6, $7::jsonb, $8::jsonb, $9)`,
      [
        input.actorUserId || null,
        String(input.actorUsername || 'system').slice(0, 64),
        String(input.action).slice(0, 64),
        String(input.featureCode).slice(0, 48),
        input.targetId ? String(input.targetId).slice(0, 120) : null,
        input.targetLabel ? String(input.targetLabel).slice(0, 160) : null,
        input.beforeSnapshot !== undefined ? JSON.stringify(input.beforeSnapshot) : null,
        input.afterSnapshot !== undefined ? JSON.stringify(input.afterSnapshot) : null,
        input.requestId || null,
      ]
    );
  } catch (err) {
    console.error('Failed to record admin audit log:', err);
  }
}

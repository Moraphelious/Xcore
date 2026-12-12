const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';

const recentSignatures = new Map<string, number>();
let listenersAttached = false;

export interface ClientErrorReportPayload {
  source?: 'frontend' | 'user_report';
  severity?: 'fatal' | 'error' | 'warn';
  errorCode?: string;
  message: string;
  stackTrace?: string | null;
  routeOrUrl?: string;
  httpStatus?: number | null;
  deviceInfo?: Record<string, unknown>;
}

function getDeviceMetadata(): Record<string, unknown> {
  try {
    return {
      viewport: `${window.innerWidth}x${window.innerHeight}`,
      language: navigator.language,
      online: navigator.onLine,
      path: window.location.pathname,
    };
  } catch {
    return {};
  }
}

export async function reportClientError(
  payload: ClientErrorReportPayload
): Promise<{ ok: boolean; errorId?: string | null; requestId?: string | null }> {
  const sig = `${payload.source || 'frontend'}|${payload.errorCode || ''}|${payload.message.slice(0, 120)}`;
  const now = Date.now();
  const prev = recentSignatures.get(sig);
  if (payload.source !== 'user_report' && prev && now - prev < 10_000) {
    return { ok: true };
  }
  recentSignatures.set(sig, now);

  try {
    const token = window.localStorage.getItem('xcore_auth_token');
    const res = await fetch(`${API_BASE}/telemetry/client-error`, {
      method: 'POST',
      credentials: 'include',
      keepalive: true,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({
        source: payload.source || 'frontend',
        severity: payload.severity || 'error',
        errorCode: payload.errorCode || 'CLIENT_ERROR',
        message: payload.message,
        stackTrace: payload.stackTrace || null,
        routeOrUrl: payload.routeOrUrl || window.location.pathname,
        httpStatus: payload.httpStatus ?? null,
        deviceInfo: {
          ...getDeviceMetadata(),
          ...(payload.deviceInfo || {}),
        },
      }),
    });
    const data = await res.json().catch(() => ({}));
    return {
      ok: res.ok,
      errorId: data.errorId || null,
      requestId: data.requestId || null,
    };
  } catch {
    return { ok: false };
  }
}

export async function reportUserBug(
  message: string,
  severity: 'error' | 'warn' = 'warn'
): Promise<{ ok: boolean; errorId?: string | null; requestId?: string | null }> {
  return reportClientError({
    source: 'user_report',
    severity,
    errorCode: 'USER_BUG_REPORT',
    message,
    routeOrUrl: window.location.pathname,
  });
}

export function initGlobalErrorHandlers(): void {
  if (listenersAttached || typeof window === 'undefined') return;
  listenersAttached = true;

  window.addEventListener('error', (event) => {
    const msg = event.message || 'Unhandled window error';
    void reportClientError({
      source: 'frontend',
      severity: 'error',
      errorCode: 'WINDOW_ONERROR',
      message: msg,
      stackTrace: event.error instanceof Error ? event.error.stack || null : `${event.filename}:${event.lineno}:${event.colno}`,
      routeOrUrl: window.location.pathname,
    });
  });

  window.addEventListener('unhandledrejection', (event) => {
    const reason = event.reason;
    const msg =
      reason instanceof Error
        ? reason.message
        : typeof reason === 'string'
          ? reason
          : 'Unhandled Promise Rejection';
    void reportClientError({
      source: 'frontend',
      severity: 'error',
      errorCode: 'UNHANDLED_REJECTION',
      message: msg,
      stackTrace: reason instanceof Error ? reason.stack || null : null,
      routeOrUrl: window.location.pathname,
    });
  });
}

import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bug,
  CheckCircle2,
  ClipboardList,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import { hasFeaturePermission, xcoreApi } from '../../api/client';
import type {
  AdminAuditLog,
  AuthUser,
  ErrorLogSummary,
  SystemErrorLog,
} from '../../types/xcore';

interface AdminObservabilityTabProps {
  authUser: AuthUser | null;
  onNotify: (msg: string, tone?: 'default' | 'blue-tick' | 'error') => void;
}

const SOURCE_LABELS: Record<SystemErrorLog['source'], string> = {
  frontend: 'Frontend UI',
  backend: 'Backend API',
  database: 'Database / PostGIS',
  user_report: 'User Báo Lỗi',
};

const STATUS_LABELS: Record<SystemErrorLog['status'], string> = {
  open: 'Mở (Open)',
  investigating: 'Đang điều tra',
  resolved: 'Đã khắc phục',
  ignored: 'Bỏ qua',
};

export function AdminObservabilityTab({
  authUser,
  onNotify,
}: AdminObservabilityTabProps) {
  const canUpdate = hasFeaturePermission(authUser, 'system_errors', 'update');
  const canDelete = hasFeaturePermission(authUser, 'system_errors', 'delete');

  const [viewMode, setViewMode] = useState<'errors' | 'audit'>('errors');
  const [loading, setLoading] = useState(true);

  const [errors, setErrors] = useState<SystemErrorLog[]>([]);
  const [summary, setSummary] = useState<ErrorLogSummary>({
    open_count: 0,
    fatal_open_count: 0,
    user_report_open_count: 0,
    total_occurrences: 0,
  });
  const [auditLogs, setAuditLogs] = useState<AdminAuditLog[]>([]);

  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [sourceFilter, setSourceFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [auditFeatureFilter, setAuditFeatureFilter] = useState<string>('ALL');

  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [expandedStackId, setExpandedStackId] = useState<string | null>(null);

  const loadObservability = useCallback(async () => {
    setLoading(true);
    try {
      const [errRes, auditRes] = await Promise.all([
        xcoreApi.admin.getErrors({
          status: statusFilter,
          source: sourceFilter,
          search: searchQuery.trim() || undefined,
        }),
        xcoreApi.admin.getAuditLogs({
          featureCode: auditFeatureFilter,
        }),
      ]);
      setErrors(errRes.errors);
      setSummary(errRes.summary);
      setAuditLogs(auditRes.auditLogs);
      const nextDrafts: Record<string, string> = {};
      for (const item of errRes.errors) {
        nextDrafts[item.id] = item.resolution_note || '';
      }
      setNoteDrafts(nextDrafts);
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Không tải được dữ liệu Error Tracker.',
        'error'
      );
    } finally {
      setLoading(false);
    }
  }, [statusFilter, sourceFilter, searchQuery, auditFeatureFilter, onNotify]);

  useEffect(() => {
    void loadObservability();
  }, [loadObservability]);

  const handleUpdateError = async (
    errorId: string,
    status: SystemErrorLog['status'],
    resolutionNote?: string
  ) => {
    try {
      await xcoreApi.admin.updateError(errorId, { status, resolutionNote });
      onNotify('Đã cập nhật trạng thái xử lý lỗi và lưu Audit Log.');
      await loadObservability();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Lỗi cập nhật trạng thái.', 'error');
    }
  };

  const handleDeleteError = async (errorId: string) => {
    try {
      await xcoreApi.admin.deleteError(errorId);
      onNotify('Đã xóa bản ghi lỗi.');
      await loadObservability();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Không xóa được bản ghi lỗi.', 'error');
    }
  };

  const handleTriggerSampleTestError = async () => {
    try {
      const res = await xcoreApi.reportClientError({
        source: 'user_report',
        severity: 'warn',
        errorCode: 'ADMIN_SELF_TEST_EVENT',
        message: 'Sự kiện kiểm thử hệ thống Error Tracker được kích hoạt từ trang Quản Trị.',
        routeOrUrl: '/admin/observability',
      });
      onNotify(
        `Đã gửi lỗi kiểm thử thành công (Mã: ${res.requestId || 'N/A'}) — kiểm tra ngay danh sách bên dưới!`,
        'blue-tick'
      );
      await loadObservability();
    } catch {
      onNotify('Không gửi được lỗi kiểm thử.', 'error');
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      {/* Summary KPIs */}
      <div className="kpi-grid">
        <div className="surface-card kpi-card">
          <div className="kpi-label">Lỗi đang mở / điều tra</div>
          <div
            className="kpi-value mono"
            style={{ color: summary.open_count > 0 ? 'hsl(38 92% 65%)' : 'hsl(158 75% 64%)' }}
          >
            {summary.open_count}
          </div>
          <div className="kpi-sub">Đã gom theo Fingerprint (chống spam)</div>
        </div>
        <div className="surface-card kpi-card">
          <div className="kpi-label">Sự cố nghiêm trọng (Fatal)</div>
          <div
            className="kpi-value mono"
            style={{ color: summary.fatal_open_count > 0 ? 'hsl(356 85% 66%)' : 'hsl(158 75% 64%)' }}
          >
            {summary.fatal_open_count}
          </div>
          <div className="kpi-sub">Crash React / 500 API / PostGIS</div>
        </div>
        <div className="surface-card kpi-card">
          <div className="kpi-label">Phản ánh từ người dùng</div>
          <div className="kpi-value mono">{summary.user_report_open_count}</div>
          <div className="kpi-sub">Nút "Báo lỗi nhanh" trên UI</div>
        </div>
        <div className="surface-card kpi-card">
          <div className="kpi-label">Tổng số lần lặp đã ghi</div>
          <div className="kpi-value mono">{summary.total_occurrences}</div>
          <div className="kpi-sub">{auditLogs.length} thao tác kiểm toán gần nhất</div>
        </div>
      </div>

      {/* Mode Switcher + Refresh */}
      <div className="surface-card" style={{ padding: '0.85rem 1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.65rem' }}>
        <div className="city-pill-group">
          <button
            type="button"
            id="obs-tab-errors"
            className={`city-btn ${viewMode === 'errors' ? 'active' : ''}`}
            onClick={() => setViewMode('errors')}
          >
            <Bug size={13} style={{ display: 'inline', marginRight: 5 }} />
            Error Tracker ({errors.length})
          </button>
          <button
            type="button"
            id="obs-tab-audit"
            className={`city-btn ${viewMode === 'audit' ? 'active' : ''}`}
            onClick={() => setViewMode('audit')}
          >
            <ClipboardList size={13} style={{ display: 'inline', marginRight: 5 }} />
            Audit Log ({auditLogs.length})
          </button>
        </div>

        <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            id="btn-obs-test-error"
            className="btn btn-secondary btn-sm"
            onClick={() => void handleTriggerSampleTestError()}
          >
            <AlertTriangle size={13} />
            Tạo lỗi thử nghiệm
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => void loadObservability()}
          >
            <RefreshCw size={13} />
            Làm mới
          </button>
        </div>
      </div>

      {viewMode === 'errors' ? (
        <div className="surface-card" style={{ padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
          <div style={{ display: 'flex', gap: '0.55rem', flexWrap: 'wrap' }}>
            <div className="search-input-wrap" style={{ minWidth: 200 }}>
              <Search size={14} />
              <input
                type="text"
                className="input-control"
                placeholder="Tìm mã REQ-, message, đường dẫn..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>

            <select
              className="select-control"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Lọc trạng thái lỗi"
            >
              <option value="ALL">Tất cả trạng thái</option>
              <option value="open">Mở (Open)</option>
              <option value="investigating">Đang điều tra</option>
              <option value="resolved">Đã khắc phục</option>
              <option value="ignored">Bỏ qua</option>
            </select>

            <select
              className="select-control"
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value)}
              aria-label="Lọc nguồn lỗi"
            >
              <option value="ALL">Mọi nguồn</option>
              <option value="frontend">Frontend UI</option>
              <option value="backend">Backend API</option>
              <option value="database">Database / PostGIS</option>
              <option value="user_report">User Báo Lỗi</option>
            </select>
          </div>

          {loading ? (
            <p style={{ color: 'var(--text-secondary)', padding: '1rem 0' }}>
              Đang tải nhật ký sự cố hệ thống...
            </p>
          ) : errors.length === 0 ? (
            <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>
              <CheckCircle2 size={28} color="hsl(158 72% 58%)" style={{ marginBottom: '0.4rem' }} />
              <p>Hệ thống đang sạch sẽ, chưa có sự cố nào khớp bộ lọc!</p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.7rem' }}>
              {errors.map((err) => (
                <article key={err.id} className="error-log-card">
                  <div className="error-log-top">
                    <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', alignItems: 'center' }}>
                      <span className={`sev-pill ${err.severity}`}>
                        {err.severity.toUpperCase()}
                      </span>
                      <span className="mini-meta-pill">{SOURCE_LABELS[err.source]}</span>
                      <code className="mono" style={{ fontSize: '0.76rem', color: 'var(--text-secondary)' }}>
                        {err.error_code}
                      </code>
                      <span className="occurrence-pill mono">
                        ×{err.occurrence_count} lần
                      </span>
                      {err.request_id && (
                        <code className="mono" style={{ fontSize: '0.73rem', color: 'hsl(199 92% 70%)' }}>
                          {err.request_id}
                        </code>
                      )}
                    </div>
                    <span className={`status-pill ${err.status}`}>
                      {STATUS_LABELS[err.status]}
                    </span>
                  </div>

                  <p style={{ fontWeight: 600, fontSize: '0.9rem', marginTop: '0.35rem' }}>
                    {err.message}
                  </p>

                  <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', display: 'flex', gap: '0.9rem', flexWrap: 'wrap', marginTop: '0.25rem' }}>
                    <span>Route: <code>{err.route_or_url || '/'}</code></span>
                    {err.reporter_username && <span>User: @{err.reporter_username}</span>}
                    <span>Cập nhật: {new Date(err.last_seen_at).toLocaleString('vi-VN')}</span>
                  </div>

                  {err.stack_trace && (
                    <div style={{ marginTop: '0.35rem' }}>
                      <button
                        type="button"
                        className="btn btn-ghost btn-xs"
                        onClick={() =>
                          setExpandedStackId((prev) => (prev === err.id ? null : err.id))
                        }
                      >
                        {expandedStackId === err.id ? 'Ẩn Stack Trace' : 'Xem Stack Trace (Đã che PII)'}
                      </button>
                      {expandedStackId === err.id && (
                        <pre className="stack-trace-pre">{err.stack_trace}</pre>
                      )}
                    </div>
                  )}

                  {canUpdate && (
                    <div className="error-log-actions">
                      <input
                        className="input-control"
                        style={{ flex: 1, minWidth: 200, fontSize: '0.8rem' }}
                        placeholder="Ghi chú hướng xử lý..."
                        value={noteDrafts[err.id] ?? ''}
                        onChange={(e) =>
                          setNoteDrafts((prev) => ({ ...prev, [err.id]: e.target.value }))
                        }
                      />
                      <select
                        className="select-control"
                        aria-label={`Trạng thái lỗi ${err.error_code}`}
                        value={err.status}
                        onChange={(e) =>
                          void handleUpdateError(
                            err.id,
                            e.target.value as SystemErrorLog['status'],
                            noteDrafts[err.id]
                          )
                        }
                      >
                        <option value="open">Mở (Open)</option>
                        <option value="investigating">Đang điều tra</option>
                        <option value="resolved">Đã khắc phục</option>
                        <option value="ignored">Bỏ qua</option>
                      </select>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() =>
                          void handleUpdateError(err.id, err.status, noteDrafts[err.id])
                        }
                      >
                        Lưu
                      </button>
                      {canDelete && (
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          title="Xóa bản ghi lỗi"
                          onClick={() => void handleDeleteError(err.id)}
                        >
                          <Trash2 size={14} color="hsl(356 80% 66%)" />
                        </button>
                      )}
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="surface-card" style={{ padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.6rem' }}>
            <div>
              <h3 style={{ fontSize: '0.96rem' }}>Nhật Ký Kiểm Toán Quản Trị (Audit Log)</h3>
              <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                Tự động lưu mọi thay đổi RBAC, Tích Xanh, Game Catalog, Tài khoản &amp; Xử lý Lỗi.
              </p>
            </div>
            <select
              className="select-control"
              value={auditFeatureFilter}
              onChange={(e) => setAuditFeatureFilter(e.target.value)}
            >
              <option value="ALL">Tất cả phân hệ</option>
              <option value="roles_permissions">Phân quyền RBAC</option>
              <option value="venue_verification">Duyệt Tích Xanh</option>
              <option value="cyber_venues">Quản lý Quán Nét</option>
              <option value="game_catalog">Danh mục Game</option>
              <option value="users_accounts">Tài khoản User</option>
              <option value="social_posts">Bảng tin Social</option>
              <option value="lfg_parties">Phòng LFG</option>
              <option value="system_errors">Quản lý Lỗi</option>
            </select>
          </div>

          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Thời gian</th>
                  <th>Quản trị viên</th>
                  <th>Hành động</th>
                  <th>Đối tượng</th>
                  <th>Request ID</th>
                </tr>
              </thead>
              <tbody>
                {auditLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="mono" style={{ fontSize: '0.76rem', whiteSpace: 'nowrap' }}>
                      {new Date(log.created_at).toLocaleString('vi-VN')}
                    </td>
                    <td>
                      <strong>@{log.actor_username}</strong>
                    </td>
                    <td>
                      <code className="mini-meta-pill">{log.action}</code>
                      <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                        {log.feature_code}
                      </div>
                    </td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{log.target_label || log.target_id || '—'}</div>
                      {log.after_snapshot && (
                        <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', maxWidth: 320, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {JSON.stringify(log.after_snapshot)}
                        </div>
                      )}
                    </td>
                    <td className="mono" style={{ fontSize: '0.74rem', color: 'hsl(199 92% 70%)' }}>
                      {log.request_id || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

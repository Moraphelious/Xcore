import { Plus, Save, Trash2 } from 'lucide-react';
import type { AppFeature, RbacRole } from '../../types/xcore';
import { ReuiSwitch } from '../ui/ReuiPrimitives';

export type MatrixPermissionDraft = Record<
  string,
  { can_create: boolean; can_read: boolean; can_update: boolean; can_delete: boolean }
>;

interface AdminRbacTabProps {
  roles: RbacRole[];
  features: AppFeature[];
  selectedRoleId: string;
  onSelectRole: (roleId: string) => void;
  draftMatrix: MatrixPermissionDraft;
  onTogglePerm: (
    featureCode: string,
    key: 'can_create' | 'can_read' | 'can_update' | 'can_delete'
  ) => void;
  onSaveMatrix: () => void;
  savingRbac: boolean;
  canRbacCreate: boolean;
  canRbacUpdate: boolean;
  canRbacDelete: boolean;
  newRoleName: string;
  onChangeNewRoleName: (v: string) => void;
  newRoleDesc: string;
  onChangeNewRoleDesc: (v: string) => void;
  onCreateRole: (e: React.FormEvent) => void;
  onDeleteRole: (roleId: string, roleName: string) => void;
}

export function AdminRbacTab({
  roles,
  features,
  selectedRoleId,
  onSelectRole,
  draftMatrix,
  onTogglePerm,
  onSaveMatrix,
  savingRbac,
  canRbacCreate,
  canRbacUpdate,
  canRbacDelete,
  newRoleName,
  onChangeNewRoleName,
  newRoleDesc,
  onChangeNewRoleDesc,
  onCreateRole,
  onDeleteRole,
}: AdminRbacTabProps) {
  const selectedRole = roles.find((r) => r.id === selectedRoleId) || null;

  return (
    <div className="rbac-split-layout">
      {/* Roles List + New Role */}
      <div className="surface-card" style={{ padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
        <h3 style={{ fontSize: '0.96rem' }}>Danh Sách Vai Trò ({roles.length})</h3>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
          {roles.map((r) => (
            <div
              key={r.id}
              className={`rbac-role-item ${selectedRoleId === r.id ? 'active' : ''}`}
              onClick={() => onSelectRole(r.id)}
            >
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.86rem' }}>{r.name}</div>
                <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>
                  <code>{r.code}</code> · {r.user_count} tài khoản
                </div>
              </div>
              {canRbacDelete && !r.is_system && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  title="Xóa vai trò"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteRole(r.id, r.name);
                  }}
                >
                  <Trash2 size={13} color="hsl(356 80% 66%)" />
                </button>
              )}
            </div>
          ))}
        </div>

        {canRbacCreate && (
          <form
            onSubmit={onCreateRole}
            style={{
              borderTop: '1px solid var(--border-subtle)',
              paddingTop: '0.75rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.5rem',
            }}
          >
            <strong style={{ fontSize: '0.83rem' }}>Tạo Vai Trò Mới</strong>
            <input
              required
              className="input-control"
              placeholder="VD: Moderator Khu Vực HN"
              value={newRoleName}
              onChange={(e) => onChangeNewRoleName(e.target.value)}
            />
            <input
              className="input-control"
              placeholder="Mô tả phạm vi phụ trách..."
              value={newRoleDesc}
              onChange={(e) => onChangeNewRoleDesc(e.target.value)}
            />
            <button type="submit" id="btn-create-rbac-role" className="btn btn-secondary btn-sm">
              <Plus size={14} />
              Tạo Vai Trò
            </button>
          </form>
        )}
      </div>

      {/* Desktop Matrix Table + Mobile CRUD Accordion */}
      <div className="surface-card" style={{ padding: '1rem' }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '0.6rem',
            marginBottom: '0.85rem',
            flexWrap: 'wrap',
          }}
        >
          <div>
            <h3>
              Ma Trận Phân Quyền CRUD: {selectedRole?.name || 'Chọn vai trò'}
            </h3>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
              {selectedRole?.description}
            </p>
          </div>
          {canRbacUpdate && selectedRole && (
            <button
              type="button"
              id="btn-save-rbac-matrix"
              className="btn btn-primary btn-sm"
              disabled={savingRbac}
              onClick={onSaveMatrix}
            >
              <Save size={14} />
              {savingRbac ? 'Đang lưu...' : 'Lưu Ma Trận Quyền'}
            </button>
          )}
        </div>

        {/* Desktop Table */}
        <div className="admin-table-wrap hide-mobile">
          <table className="admin-table rbac-matrix-table">
            <thead>
              <tr>
                <th>Chức Năng Hệ Thống</th>
                <th>Nhóm</th>
                <th style={{ textAlign: 'center' }}>Create (Tạo)</th>
                <th style={{ textAlign: 'center' }}>Read (Xem)</th>
                <th style={{ textAlign: 'center' }}>Update (Sửa)</th>
                <th style={{ textAlign: 'center' }}>Delete (Xóa)</th>
              </tr>
            </thead>
            <tbody>
              {features.map((f) => {
                const perm = draftMatrix[f.code] || {
                  can_create: false,
                  can_read: false,
                  can_update: false,
                  can_delete: false,
                };
                return (
                  <tr key={f.code}>
                    <td>
                      <strong>{f.name}</strong>
                      <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>
                        <code>{f.code}</code> — {f.description}
                      </div>
                    </td>
                    <td>
                      <span className="platform-tag">{f.module_group}</span>
                    </td>
                    {(['can_create', 'can_read', 'can_update', 'can_delete'] as const).map(
                      (k) => (
                        <td key={k} style={{ textAlign: 'center' }}>
                          <div style={{ display: 'inline-flex', justifyContent: 'center' }}>
                            <ReuiSwitch
                              ariaLabel={`${selectedRole?.code}-${f.code}-${k}`}
                              checked={perm[k]}
                              disabled={!canRbacUpdate}
                              onChange={() => onTogglePerm(f.code, k)}
                            />
                          </div>
                        </td>
                      )
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Mobile CRUD Accordion Cards (zero horizontal overflow on 390px) */}
        <div className="show-mobile-only" style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
          {features.map((f) => {
            const perm = draftMatrix[f.code] || {
              can_create: false,
              can_read: false,
              can_update: false,
              can_delete: false,
            };
            return (
              <details key={f.code} className="rbac-mobile-accordion" open>
                <summary>
                  <div>
                    <strong>{f.name}</strong>
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                      {f.module_group} · <code>{f.code}</code>
                    </div>
                  </div>
                </summary>
                <div className="rbac-mobile-switch-grid">
                  {(
                    [
                      ['can_create', 'Create (Tạo)'],
                      ['can_read', 'Read (Xem)'],
                      ['can_update', 'Update (Sửa)'],
                      ['can_delete', 'Delete (Xóa)'],
                    ] as const
                  ).map(([k, label]) => (
                    <div key={k} className="rbac-switch-pill" style={{ justifyContent: 'space-between' }}>
                      <span>{label}</span>
                      <ReuiSwitch
                        ariaLabel={`${selectedRole?.code}-${f.code}-${k}-mobile`}
                        checked={perm[k]}
                        disabled={!canRbacUpdate}
                        onChange={() => onTogglePerm(f.code, k)}
                      />
                    </div>
                  ))}
                </div>
              </details>
            );
          })}
        </div>
      </div>
    </div>
  );
}

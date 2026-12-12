import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  Gamepad2,
  KeyRound,
  LayoutDashboard,
  Lock,
  MapPin,
  MessageSquareWarning,
  Plus,
  Save,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Unlock,
  Users,
} from 'lucide-react';
import { formatVnd, hasFeaturePermission, xcoreApi } from '../api/client';
import type {
  AdminLfgItem,
  AdminOverview,
  AdminPostItem,
  AdminUserItem,
  AdminVenueItem,
  AppFeature,
  AuthUser,
  GameCatalogItem,
  RbacRole,
  RoleFeaturePermission,
} from '../types/xcore';
import { PlatformBadge, VenueVerificationBadge } from './VerifiedBadge';

type AdminSubTab = 'overview' | 'games' | 'venues' | 'moderation' | 'users' | 'rbac';

interface AdminConsoleViewProps {
  authUser: AuthUser | null;
  onRefreshGlobalData: () => Promise<void>;
  onNotify: (msg: string, tone?: 'default' | 'blue-tick' | 'error') => void;
}

export function AdminConsoleView({
  authUser,
  onRefreshGlobalData,
  onNotify,
}: AdminConsoleViewProps) {
  const canGameRead = hasFeaturePermission(authUser, 'game_catalog', 'read');
  const canGameCreate = hasFeaturePermission(authUser, 'game_catalog', 'create');
  const canGameUpdate = hasFeaturePermission(authUser, 'game_catalog', 'update');
  const canGameDelete = hasFeaturePermission(authUser, 'game_catalog', 'delete');

  const canVenueRead = hasFeaturePermission(authUser, 'cyber_venues', 'read');
  const canVenueUpdate = hasFeaturePermission(authUser, 'cyber_venues', 'update');
  const canVenueDelete = hasFeaturePermission(authUser, 'cyber_venues', 'delete');
  const canVerifyUpdate = hasFeaturePermission(authUser, 'venue_verification', 'update');

  const canLfgRead = hasFeaturePermission(authUser, 'lfg_parties', 'read');
  const canLfgUpdate = hasFeaturePermission(authUser, 'lfg_parties', 'update');
  const canLfgDelete = hasFeaturePermission(authUser, 'lfg_parties', 'delete');

  const canPostRead = hasFeaturePermission(authUser, 'social_posts', 'read');
  const canPostUpdate = hasFeaturePermission(authUser, 'social_posts', 'update');
  const canPostDelete = hasFeaturePermission(authUser, 'social_posts', 'delete');

  const canUserRead = hasFeaturePermission(authUser, 'users_accounts', 'read');
  const canUserUpdate = hasFeaturePermission(authUser, 'users_accounts', 'update');
  const canUserDelete = hasFeaturePermission(authUser, 'users_accounts', 'delete');

  const canRbacRead = hasFeaturePermission(authUser, 'roles_permissions', 'read');
  const canRbacCreate = hasFeaturePermission(authUser, 'roles_permissions', 'create');
  const canRbacUpdate = hasFeaturePermission(authUser, 'roles_permissions', 'update');
  const canRbacDelete = hasFeaturePermission(authUser, 'roles_permissions', 'delete');

  const [subTab, setSubTab] = useState<AdminSubTab>('overview');
  const [loading, setLoading] = useState(true);

  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [games, setGames] = useState<GameCatalogItem[]>([]);
  const [venues, setVenues] = useState<AdminVenueItem[]>([]);
  const [parties, setParties] = useState<AdminLfgItem[]>([]);
  const [posts, setPosts] = useState<AdminPostItem[]>([]);
  const [users, setUsers] = useState<AdminUserItem[]>([]);

  // RBAC state
  const [roles, setRoles] = useState<RbacRole[]>([]);
  const [features, setFeatures] = useState<AppFeature[]>([]);
  const [permissions, setPermissions] = useState<RoleFeaturePermission[]>([]);
  const [selectedRoleId, setSelectedRoleId] = useState<string>('');
  const [draftMatrix, setDraftMatrix] = useState<
    Record<string, { can_create: boolean; can_read: boolean; can_update: boolean; can_delete: boolean }>
  >({});
  const [savingRbac, setSavingRbac] = useState(false);
  const [newRoleName, setNewRoleName] = useState('');
  const [newRoleDesc, setNewRoleDesc] = useState('');

  // Game form state (Add / Edit)
  const [editingSlug, setEditingSlug] = useState<string | null>(null);
  const [gameSlug, setGameSlug] = useState('');
  const [gameName, setGameName] = useState('');
  const [gameShortName, setGameShortName] = useState('');
  const [gamePlatform, setGamePlatform] = useState<'PC' | 'MOBILE' | 'CROSS'>('MOBILE');
  const [gamePublisher, setGamePublisher] = useState('');
  const [gameAuthMethod, setGameAuthMethod] = useState<'OAUTH_API' | 'INGAME_OTP' | 'UID_SCREENSHOT'>('UID_SCREENSHOT');
  const [gameIdLabel, setGameIdLabel] = useState('UID / In-Game Name');
  const [gameRolesText, setGameRolesText] = useState('Flex, Support, Carry');
  const [savingGame, setSavingGame] = useState(false);

  // Venue inline edit state
  const [editingVenueId, setEditingVenueId] = useState<string | null>(null);
  const [editVenueName, setEditVenueName] = useState('');
  const [editVenueMinPrice, setEditVenueMinPrice] = useState(10000);
  const [editVenueMaxPrice, setEditVenueMaxPrice] = useState(20000);

  const loadAdminData = useCallback(async () => {
    setLoading(true);
    try {
      const ov = await xcoreApi.admin.getOverview();
      setOverview(ov.overview);

      const tasks: Promise<void>[] = [];
      if (canGameRead) {
        tasks.push(
          xcoreApi.admin.getGames().then((r) => setGames(r.games)).catch(() => undefined)
        );
      }
      if (canVenueRead) {
        tasks.push(
          xcoreApi.admin.getVenues().then((r) => setVenues(r.venues)).catch(() => undefined)
        );
      }
      if (canLfgRead) {
        tasks.push(
          xcoreApi.admin.getLfg().then((r) => setParties(r.parties)).catch(() => undefined)
        );
      }
      if (canPostRead) {
        tasks.push(
          xcoreApi.admin.getPosts().then((r) => setPosts(r.posts)).catch(() => undefined)
        );
      }
      if (canUserRead) {
        tasks.push(
          xcoreApi.admin.getUsers().then((r) => setUsers(r.users)).catch(() => undefined)
        );
      }
      if (canRbacRead) {
        tasks.push(
          xcoreApi.admin
            .getRbac()
            .then((r) => {
              setRoles(r.roles);
              setFeatures(r.features);
              setPermissions(r.permissions);
              setSelectedRoleId((prev) => prev || r.roles[0]?.id || '');
            })
            .catch(() => undefined)
        );
      }
      await Promise.all(tasks);
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Không có quyền tải dữ liệu quản trị.',
        'error'
      );
    } finally {
      setLoading(false);
    }
  }, [
    canGameRead,
    canVenueRead,
    canLfgRead,
    canPostRead,
    canUserRead,
    canRbacRead,
    onNotify,
  ]);

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

  // Populate draft RBAC matrix whenever selectedRoleId / permissions / features change
  useEffect(() => {
    if (!selectedRoleId || features.length === 0) return;
    const next: Record<
      string,
      { can_create: boolean; can_read: boolean; can_update: boolean; can_delete: boolean }
    > = {};
    for (const f of features) {
      const match = permissions.find(
        (p) => p.role_id === selectedRoleId && p.feature_code === f.code
      );
      next[f.code] = {
        can_create: Boolean(match?.can_create),
        can_read: Boolean(match?.can_read),
        can_update: Boolean(match?.can_update),
        can_delete: Boolean(match?.can_delete),
      };
    }
    setDraftMatrix(next);
  }, [selectedRoleId, features, permissions]);

  const roleOptions = useMemo(() => {
    if (roles.length > 0) return roles;
    const map = new Map<string, { id: string; name: string }>();
    for (const u of users) {
      if (u.role_id) map.set(u.role_id, { id: u.role_id, name: u.role_name });
    }
    return Array.from(map.values());
  }, [roles, users]);

  const selectedRoleObj = useMemo(
    () => roles.find((r) => r.id === selectedRoleId) || null,
    [roles, selectedRoleId]
  );

  // Game Handlers
  const resetGameForm = () => {
    setEditingSlug(null);
    setGameSlug('');
    setGameName('');
    setGameShortName('');
    setGamePlatform('MOBILE');
    setGamePublisher('');
    setGameAuthMethod('UID_SCREENSHOT');
    setGameIdLabel('UID / In-Game Name');
    setGameRolesText('Flex, Support, Carry');
  };

  const handleSaveGame = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingGame(true);
    try {
      if (editingSlug) {
        await xcoreApi.admin.updateGame(editingSlug, {
          name: gameName,
          shortName: gameShortName,
          platform: gamePlatform,
          publisher: gamePublisher,
          authMethod: gameAuthMethod,
          idLabel: gameIdLabel,
          rolesAvailable: gameRolesText,
        });
        onNotify(`Đã cập nhật tựa game "${gameName}"!`);
      } else {
        await xcoreApi.admin.createGame({
          slug: gameSlug.trim() || undefined,
          name: gameName,
          shortName: gameShortName || gameName,
          platform: gamePlatform,
          publisher: gamePublisher || 'Đang cập nhật',
          authMethod: gameAuthMethod,
          idLabel: gameIdLabel,
          rolesAvailable: gameRolesText,
        });
        onNotify(`Đã thêm tựa game "${gameName}" vào hệ thống!`, 'blue-tick');
      }
      resetGameForm();
      await Promise.all([loadAdminData(), onRefreshGlobalData()]);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Lỗi lưu tựa game.', 'error');
    } finally {
      setSavingGame(false);
    }
  };

  const handleDeleteGame = async (slug: string, name: string) => {
    try {
      await xcoreApi.admin.deleteGame(slug);
      onNotify(`Đã xóa tựa game "${name}".`);
      await Promise.all([loadAdminData(), onRefreshGlobalData()]);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Không thể xóa game.', 'error');
    }
  };

  // Venue Handlers
  const handleChangeVenueStatus = async (venueId: string, status: string) => {
    try {
      await xcoreApi.admin.updateVenueStatus(venueId, status);
      onNotify('Đã cập nhật trạng thái kiểm duyệt quán nét.');
      await Promise.all([loadAdminData(), onRefreshGlobalData()]);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Không đổi được trạng thái quán.', 'error');
    }
  };

  const handleSaveVenueInline = async (venueId: string) => {
    try {
      await xcoreApi.admin.updateVenue(venueId, {
        name: editVenueName,
        minPriceVnd: editVenueMinPrice,
        maxPriceVnd: editVenueMaxPrice,
      });
      setEditingVenueId(null);
      onNotify('Đã cập nhật thông tin quán nét.');
      await Promise.all([loadAdminData(), onRefreshGlobalData()]);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Không thể sửa quán nét.', 'error');
    }
  };

  const handleDeleteVenue = async (venueId: string, name: string) => {
    try {
      await xcoreApi.admin.deleteVenue(venueId);
      onNotify(`Đã xóa quán nét "${name}".`);
      await Promise.all([loadAdminData(), onRefreshGlobalData()]);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Không thể xóa quán nét.', 'error');
    }
  };

  // Content Moderation Handlers
  const handleTogglePost = async (post: AdminPostItem) => {
    try {
      await xcoreApi.admin.togglePostHidden(post.id, !post.is_hidden);
      onNotify(post.is_hidden ? 'Đã hiển thị lại bài viết.' : 'Đã ẩn bài viết khỏi Bảng tin.');
      await Promise.all([loadAdminData(), onRefreshGlobalData()]);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Không thể cập nhật bài viết.', 'error');
    }
  };

  const handleDeletePost = async (postId: string) => {
    try {
      await xcoreApi.admin.deletePost(postId);
      onNotify('Đã xóa bài viết.');
      await Promise.all([loadAdminData(), onRefreshGlobalData()]);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Không thể xóa bài viết.', 'error');
    }
  };

  const handleChangeLfgStatus = async (partyId: string, status: 'open' | 'full' | 'closed') => {
    try {
      await xcoreApi.admin.updateLfgStatus(partyId, status);
      onNotify('Đã cập nhật trạng thái phòng LFG.');
      await Promise.all([loadAdminData(), onRefreshGlobalData()]);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Không cập nhật được LFG.', 'error');
    }
  };

  const handleDeleteLfg = async (partyId: string) => {
    try {
      await xcoreApi.admin.deleteLfg(partyId);
      onNotify('Đã xóa phòng LFG.');
      await Promise.all([loadAdminData(), onRefreshGlobalData()]);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Không thể xóa phòng LFG.', 'error');
    }
  };

  // User Management Handlers
  const handleUpdateUser = async (
    userId: string,
    payload: { roleId?: string; isActive?: boolean; trustWeight?: number }
  ) => {
    try {
      await xcoreApi.admin.updateUser(userId, payload);
      onNotify('Đã cập nhật quyền / trạng thái tài khoản.');
      await Promise.all([loadAdminData(), onRefreshGlobalData()]);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Không thể cập nhật tài khoản.', 'error');
    }
  };

  const handleDeleteUser = async (userId: string, uname: string) => {
    try {
      await xcoreApi.admin.deleteUser(userId);
      onNotify(`Đã xóa tài khoản @${uname}.`);
      await Promise.all([loadAdminData(), onRefreshGlobalData()]);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Không thể xóa tài khoản.', 'error');
    }
  };

  // RBAC Matrix Handlers
  const toggleMatrixCell = (
    featureCode: string,
    field: 'can_create' | 'can_read' | 'can_update' | 'can_delete'
  ) => {
    if (!canRbacUpdate) return;
    setDraftMatrix((prev) => ({
      ...prev,
      [featureCode]: {
        ...(prev[featureCode] || {
          can_create: false,
          can_read: false,
          can_update: false,
          can_delete: false,
        }),
        [field]: !prev[featureCode]?.[field],
      },
    }));
  };

  const toggleMatrixRowAll = (featureCode: string) => {
    if (!canRbacUpdate) return;
    const curr = draftMatrix[featureCode];
    const allTrue =
      curr?.can_create && curr?.can_read && curr?.can_update && curr?.can_delete;
    setDraftMatrix((prev) => ({
      ...prev,
      [featureCode]: {
        can_create: !allTrue,
        can_read: !allTrue,
        can_update: !allTrue,
        can_delete: !allTrue,
      },
    }));
  };

  const handleSaveRbacMatrix = async () => {
    if (!selectedRoleId) return;
    setSavingRbac(true);
    try {
      const payload = features.map((f) => ({
        feature_code: f.code,
        can_create: Boolean(draftMatrix[f.code]?.can_create),
        can_read: Boolean(draftMatrix[f.code]?.can_read),
        can_update: Boolean(draftMatrix[f.code]?.can_update),
        can_delete: Boolean(draftMatrix[f.code]?.can_delete),
      }));
      await xcoreApi.admin.saveRolePermissions(selectedRoleId, payload);
      onNotify(
        `Đã lưu ma trận phân quyền CRUD cho vai trò "${selectedRoleObj?.name}"!`,
        'blue-tick'
      );
      await Promise.all([loadAdminData(), onRefreshGlobalData()]);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Không thể lưu phân quyền.', 'error');
    } finally {
      setSavingRbac(false);
    }
  };

  const handleCreateRole = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRoleName.trim()) return;
    try {
      const res = await xcoreApi.admin.createRole({
        name: newRoleName.trim(),
        description: newRoleDesc.trim(),
      });
      setNewRoleName('');
      setNewRoleDesc('');
      setSelectedRoleId(res.role.id);
      onNotify(`Đã tạo vai trò mới "${res.role.name}"!`);
      await loadAdminData();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Không tạo được vai trò mới.', 'error');
    }
  };

  const handleDeleteRole = async (role: RbacRole) => {
    try {
      await xcoreApi.admin.deleteRole(role.id);
      setSelectedRoleId('');
      onNotify(`Đã xóa vai trò "${role.name}".`);
      await loadAdminData();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Không thể xóa vai trò.', 'error');
    }
  };

  return (
    <section aria-labelledby="admin-heading">
      <div className="page-header-row">
        <div>
          <h1 id="admin-heading">Trung Tâm Quản Trị Backend &amp; Phân Quyền RBAC</h1>
          <p className="page-lead">
            Kiểm soát toàn bộ danh mục Game, địa điểm CyberMap, nội dung LFG/Bảng tin, tài khoản thành viên và ma trận phân quyền{' '}
            <strong>Create / Read / Update / Delete</strong> theo từng chức năng.
          </p>
        </div>

        {authUser && (
          <div className="role-badge">
            <ShieldCheck size={15} />
            <span>
              @{authUser.username} · <strong>{authUser.role_name}</strong>
            </span>
          </div>
        )}
      </div>

      <div className="admin-layout">
        {/* Admin Sidebar Tabs */}
        <aside className="surface-card admin-sidebar">
          <button
            type="button"
            id="admin-tab-overview"
            className={`admin-nav-btn ${subTab === 'overview' ? 'active' : ''}`}
            onClick={() => setSubTab('overview')}
          >
            <LayoutDashboard size={16} />
            Tổng Quan Hệ Thống
          </button>

          {canGameRead && (
            <button
              type="button"
              id="admin-tab-games"
              className={`admin-nav-btn ${subTab === 'games' ? 'active' : ''}`}
              onClick={() => setSubTab('games')}
            >
              <Gamepad2 size={16} />
              Quản Lý Game ({games.length})
            </button>
          )}

          {canVenueRead && (
            <button
              type="button"
              id="admin-tab-venues"
              className={`admin-nav-btn ${subTab === 'venues' ? 'active' : ''}`}
              onClick={() => setSubTab('venues')}
            >
              <MapPin size={16} />
              Quán Nét &amp; Tích Xanh ({venues.length})
            </button>
          )}

          {(canPostRead || canLfgRead) && (
            <button
              type="button"
              id="admin-tab-moderation"
              className={`admin-nav-btn ${subTab === 'moderation' ? 'active' : ''}`}
              onClick={() => setSubTab('moderation')}
            >
              <MessageSquareWarning size={16} />
              Kiểm Soát Nội Dung
            </button>
          )}

          {canUserRead && (
            <button
              type="button"
              id="admin-tab-users"
              className={`admin-nav-btn ${subTab === 'users' ? 'active' : ''}`}
              onClick={() => setSubTab('users')}
            >
              <Users size={16} />
              Tài Khoản &amp; Vai Trò ({users.length})
            </button>
          )}

          {canRbacRead && (
            <button
              type="button"
              id="admin-tab-rbac"
              className={`admin-nav-btn ${subTab === 'rbac' ? 'active' : ''}`}
              onClick={() => setSubTab('rbac')}
            >
              <KeyRound size={16} />
              Phân Quyền CRUD ({roles.length})
            </button>
          )}
        </aside>

        {/* Admin Main Panel */}
        <div className="admin-main-col">
          {loading ? (
            <div className="surface-card" style={{ padding: '2rem', textAlign: 'center' }}>
              <p style={{ color: 'var(--text-secondary)' }}>Đang tải dữ liệu quản trị...</p>
            </div>
          ) : (
            <>
              {/* 1. OVERVIEW */}
              {subTab === 'overview' && overview && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                  <div className="kpi-grid">
                    <div className="surface-card kpi-card">
                      <span className="kpi-label">Thành viên</span>
                      <strong className="kpi-value">{overview.users_total}</strong>
                      <span className="kpi-sub">{overview.users_active} đang hoạt động</span>
                    </div>
                    <div className="surface-card kpi-card">
                      <span className="kpi-label">Danh mục Game</span>
                      <strong className="kpi-value">{overview.games_total}</strong>
                      <span className="kpi-sub">
                        {overview.games_pc} PC · {overview.games_mobile} Mobile
                      </span>
                    </div>
                    <div className="surface-card kpi-card">
                      <span className="kpi-label">Quán Nét CyberMap</span>
                      <strong className="kpi-value">{overview.venues_total}</strong>
                      <span className="kpi-sub">
                        {overview.venues_verified} đã duyệt · {overview.venues_pending} chờ GPS
                      </span>
                    </div>
                    <div className="surface-card kpi-card">
                      <span className="kpi-label">Phòng LFG &amp; Bài Viết</span>
                      <strong className="kpi-value">
                        {overview.lfg_total} / {overview.posts_total}
                      </strong>
                      <span className="kpi-sub">
                        {overview.lfg_open} kèo mở · {overview.posts_hidden} bài đang ẩn
                      </span>
                    </div>
                  </div>

                  {authUser && (
                    <div className="surface-card" style={{ padding: '1.15rem' }}>
                      <h2 style={{ fontSize: '1rem', marginBottom: '0.5rem' }}>
                        Quyền Hạn Hiện Tại Của Bạn ({authUser.role_name})
                      </h2>
                      <div className="admin-table-wrap">
                        <table className="admin-table">
                          <thead>
                            <tr>
                              <th>Mã chức năng</th>
                              <th>Create</th>
                              <th>Read</th>
                              <th>Update</th>
                              <th>Delete</th>
                            </tr>
                          </thead>
                          <tbody>
                            {Object.entries(authUser.permissions).map(([code, perms]) => (
                              <tr key={code}>
                                <td className="mono">{code}</td>
                                <td>{authUser.role_code === 'super_admin' || perms.create ? '✓' : '—'}</td>
                                <td>{authUser.role_code === 'super_admin' || perms.read ? '✓' : '—'}</td>
                                <td>{authUser.role_code === 'super_admin' || perms.update ? '✓' : '—'}</td>
                                <td>{authUser.role_code === 'super_admin' || perms.delete ? '✓' : '—'}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* 2. GAMES MANAGEMENT (CREATE / EDIT / DELETE) */}
              {subTab === 'games' && canGameRead && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                  {(canGameCreate || (editingSlug && canGameUpdate)) && (
                    <form
                      className="surface-card"
                      style={{ padding: '1.15rem', display: 'flex', flexDirection: 'column', gap: '0.8rem' }}
                      onSubmit={handleSaveGame}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <h2 style={{ fontSize: '1rem' }}>
                          {editingSlug ? `Chỉnh Sửa Game (${editingSlug})` : 'Bổ Sung Tựa Game Mới (PC / Mobile / Cross)'}
                        </h2>
                        {editingSlug && (
                          <button type="button" className="btn btn-ghost btn-sm" onClick={resetGameForm}>
                            Hủy sửa
                          </button>
                        )}
                      </div>

                      <div className="form-grid-2">
                        <div className="form-field">
                          <label htmlFor="admin-game-name">Tên đầy đủ của game *</label>
                          <input
                            id="admin-game-name"
                            required
                            className="input-control"
                            placeholder="VD: Mobile Legends: Bang Bang"
                            value={gameName}
                            onChange={(e) => setGameName(e.target.value)}
                          />
                        </div>
                        <div className="form-field">
                          <label htmlFor="admin-game-short">Tên viết tắt</label>
                          <input
                            id="admin-game-short"
                            className="input-control"
                            placeholder="VD: MLBB"
                            value={gameShortName}
                            onChange={(e) => setGameShortName(e.target.value)}
                          />
                        </div>
                      </div>

                      <div className="form-grid-2">
                        <div className="form-field">
                          <label htmlFor="admin-game-platform">Nền tảng</label>
                          <select
                            id="admin-game-platform"
                            className="select-control"
                            value={gamePlatform}
                            onChange={(e) =>
                              setGamePlatform(e.target.value as 'PC' | 'MOBILE' | 'CROSS')
                            }
                          >
                            <option value="PC">PC</option>
                            <option value="MOBILE">MOBILE</option>
                            <option value="CROSS">CROSS (PC + Mobile)</option>
                          </select>
                        </div>
                        <div className="form-field">
                          <label htmlFor="admin-game-auth">Phương thức xác thực</label>
                          <select
                            id="admin-game-auth"
                            className="select-control"
                            value={gameAuthMethod}
                            onChange={(e) =>
                              setGameAuthMethod(
                                e.target.value as 'OAUTH_API' | 'INGAME_OTP' | 'UID_SCREENSHOT'
                              )
                            }
                          >
                            <option value="OAUTH_API">OAUTH_API (Riot / Steam)</option>
                            <option value="INGAME_OTP">INGAME_OTP (UID + Chữ ký)</option>
                            <option value="UID_SCREENSHOT">UID_SCREENSHOT (Game Mobile)</option>
                          </select>
                        </div>
                      </div>

                      <div className="form-grid-2">
                        <div className="form-field">
                          <label htmlFor="admin-game-publisher">Nhà phát hành</label>
                          <input
                            id="admin-game-publisher"
                            className="input-control"
                            placeholder="VD: VNGGames / Moonton / Garena"
                            value={gamePublisher}
                            onChange={(e) => setGamePublisher(e.target.value)}
                          />
                        </div>
                        <div className="form-field">
                          <label htmlFor="admin-game-slug">Slug URL (bỏ trống tự tạo)</label>
                          <input
                            id="admin-game-slug"
                            disabled={Boolean(editingSlug)}
                            className="input-control mono"
                            placeholder="VD: mlbb"
                            value={gameSlug}
                            onChange={(e) => setGameSlug(e.target.value)}
                          />
                        </div>
                      </div>

                      <div className="form-grid-2">
                        <div className="form-field">
                          <label htmlFor="admin-game-idlabel">Nhãn ô nhập ID khi liên kết</label>
                          <input
                            id="admin-game-idlabel"
                            className="input-control"
                            value={gameIdLabel}
                            onChange={(e) => setGameIdLabel(e.target.value)}
                          />
                        </div>
                        <div className="form-field">
                          <label htmlFor="admin-game-roles">Danh sách vị trí / Role (cách nhau dấu phẩy)</label>
                          <input
                            id="admin-game-roles"
                            className="input-control"
                            value={gameRolesText}
                            onChange={(e) => setGameRolesText(e.target.value)}
                          />
                        </div>
                      </div>

                      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                        <button
                          type="submit"
                          id="btn-admin-save-game"
                          className="btn btn-primary btn-sm"
                          disabled={savingGame}
                        >
                          <Plus size={14} />
                          {editingSlug ? 'Lưu Thay Đổi Game' : 'Thêm Game Mới'}
                        </button>
                      </div>
                    </form>
                  )}

                  <div className="surface-card" style={{ padding: '1.15rem' }}>
                    <h2 style={{ fontSize: '1rem', marginBottom: '0.75rem' }}>
                      Danh Mục Game Hiện Hành ({games.length})
                    </h2>
                    <div className="admin-table-wrap">
                      <table className="admin-table">
                        <thead>
                          <tr>
                            <th>Game</th>
                            <th>Slug</th>
                            <th>Nền tảng</th>
                            <th>Nhà phát hành</th>
                            <th>Roles</th>
                            <th>Hành động</th>
                          </tr>
                        </thead>
                        <tbody>
                          {games.map((g) => (
                            <tr key={g.slug}>
                              <td>
                                <strong>{g.name}</strong>
                                <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                                  {g.short_name} · {g.auth_method}
                                </div>
                              </td>
                              <td className="mono">{g.slug}</td>
                              <td>
                                <PlatformBadge platform={g.platform} />
                              </td>
                              <td>{g.publisher}</td>
                              <td style={{ fontSize: '0.76rem' }}>{g.roles_available.join(', ')}</td>
                              <td>
                                <div style={{ display: 'flex', gap: '0.35rem' }}>
                                  {canGameUpdate && (
                                    <button
                                      type="button"
                                      className="btn btn-secondary btn-sm"
                                      onClick={() => {
                                        setEditingSlug(g.slug);
                                        setGameSlug(g.slug);
                                        setGameName(g.name);
                                        setGameShortName(g.short_name);
                                        setGamePlatform(g.platform);
                                        setGamePublisher(g.publisher);
                                        setGameAuthMethod(g.auth_method);
                                        setGameIdLabel(g.id_label);
                                        setGameRolesText(g.roles_available.join(', '));
                                      }}
                                    >
                                      Sửa
                                    </button>
                                  )}
                                  {canGameDelete && (
                                    <button
                                      type="button"
                                      className="btn btn-ghost btn-sm"
                                      onClick={() => handleDeleteGame(g.slug, g.name)}
                                      title="Xóa game"
                                    >
                                      <Trash2 size={14} />
                                    </button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* 3. VENUES & TÍCH XANH */}
              {subTab === 'venues' && canVenueRead && (
                <div className="surface-card" style={{ padding: '1.15rem' }}>
                  <h2 style={{ fontSize: '1rem', marginBottom: '0.75rem' }}>
                    Kiểm Duyệt Địa Điểm CyberMap &amp; Tích Xanh ({venues.length})
                  </h2>
                  <div className="admin-table-wrap">
                    <table className="admin-table">
                      <thead>
                        <tr>
                          <th>Quán nét / Khu vực</th>
                          <th>Giá VNĐ/giờ</th>
                          <th>GPS / Vote / Điểm</th>
                          <th>Trạng thái</th>
                          <th>Thao tác</th>
                        </tr>
                      </thead>
                      <tbody>
                        {venues.map((v) => (
                          <tr key={v.id}>
                            <td>
                              {editingVenueId === v.id ? (
                                <input
                                  className="input-control"
                                  value={editVenueName}
                                  onChange={(e) => setEditVenueName(e.target.value)}
                                />
                              ) : (
                                <>
                                  <strong>{v.name}</strong>
                                  <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                                    {v.district_name}, {v.city_code} · {v.street_address}
                                  </div>
                                </>
                              )}
                            </td>
                            <td className="mono">
                              {editingVenueId === v.id ? (
                                <div style={{ display: 'flex', gap: '0.3rem' }}>
                                  <input
                                    type="number"
                                    className="input-control"
                                    style={{ width: 90 }}
                                    value={editVenueMinPrice}
                                    onChange={(e) => setEditVenueMinPrice(Number(e.target.value))}
                                  />
                                  <input
                                    type="number"
                                    className="input-control"
                                    style={{ width: 90 }}
                                    value={editVenueMaxPrice}
                                    onChange={(e) => setEditVenueMaxPrice(Number(e.target.value))}
                                  />
                                </div>
                              ) : (
                                `${formatVnd(v.min_price_vnd)} - ${formatVnd(v.max_price_vnd)}`
                              )}
                            </td>
                            <td className="mono" style={{ fontSize: '0.78rem' }}>
                              GPS: {v.gps_checkin_count} · Vote: {v.verified_voter_count} · {Math.round(v.trust_score)}đ
                            </td>
                            <td>
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                                <VenueVerificationBadge status={v.verification_status} compact />
                                {canVerifyUpdate && (
                                  <select
                                    className="select-control"
                                    style={{ fontSize: '0.75rem', padding: '0.25rem 0.45rem' }}
                                    value={v.verification_status}
                                    onChange={(e) => handleChangeVenueStatus(v.id, e.target.value)}
                                  >
                                    <option value="official_partner">Tích Vàng Chính Chủ</option>
                                    <option value="community_verified">Tích Xanh Cộng Đồng</option>
                                    <option value="pending_review">Đang chờ GPS</option>
                                    <option value="needs_reverify">Cần xác minh lại</option>
                                  </select>
                                )}
                              </div>
                            </td>
                            <td>
                              <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
                                {canVenueUpdate &&
                                  (editingVenueId === v.id ? (
                                    <>
                                      <button
                                        type="button"
                                        className="btn btn-primary btn-sm"
                                        onClick={() => handleSaveVenueInline(v.id)}
                                      >
                                        Lưu
                                      </button>
                                      <button
                                        type="button"
                                        className="btn btn-ghost btn-sm"
                                        onClick={() => setEditingVenueId(null)}
                                      >
                                        Hủy
                                      </button>
                                    </>
                                  ) : (
                                    <button
                                      type="button"
                                      className="btn btn-secondary btn-sm"
                                      onClick={() => {
                                        setEditingVenueId(v.id);
                                        setEditVenueName(v.name);
                                        setEditVenueMinPrice(v.min_price_vnd);
                                        setEditVenueMaxPrice(v.max_price_vnd);
                                      }}
                                    >
                                      Sửa giá/tên
                                    </button>
                                  ))}
                                {canVenueDelete && (
                                  <button
                                    type="button"
                                    className="btn btn-ghost btn-sm"
                                    onClick={() => handleDeleteVenue(v.id, v.name)}
                                    title="Xóa quán nét"
                                  >
                                    <Trash2 size={14} />
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* 4. CONTENT MODERATION (POSTS + LFG) */}
              {subTab === 'moderation' && (canPostRead || canLfgRead) && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                  {canPostRead && (
                    <div className="surface-card" style={{ padding: '1.15rem' }}>
                      <h2 style={{ fontSize: '1rem', marginBottom: '0.75rem' }}>
                        Kiểm Duyệt Bài Viết Social Pulse ({posts.length})
                      </h2>
                      <div className="admin-table-wrap">
                        <table className="admin-table">
                          <thead>
                            <tr>
                              <th>Tác giả</th>
                              <th>Nội dung</th>
                              <th>Trạng thái</th>
                              <th>Thao tác</th>
                            </tr>
                          </thead>
                          <tbody>
                            {posts.map((p) => (
                              <tr key={p.id}>
                                <td>
                                  <strong>{p.author_display_name}</strong>
                                  <div className="mono" style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>
                                    @{p.author_username}
                                  </div>
                                </td>
                                <td style={{ maxWidth: 420 }}>
                                  <div style={{ fontSize: '0.83rem' }}>{p.content}</div>
                                  <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)', marginTop: 2 }}>
                                    {p.game_short_name || ''} {p.venue_name ? `· ${p.venue_name}` : ''}
                                  </div>
                                </td>
                                <td>
                                  <span
                                    className={`v-badge ${
                                      p.is_hidden ? 'v-badge-pending' : 'v-badge-emerald'
                                    }`}
                                  >
                                    {p.is_hidden ? 'Đang ẩn' : 'Đang hiển thị'}
                                  </span>
                                </td>
                                <td>
                                  <div style={{ display: 'flex', gap: '0.35rem' }}>
                                    {canPostUpdate && (
                                      <button
                                        type="button"
                                        className="btn btn-secondary btn-sm"
                                        onClick={() => handleTogglePost(p)}
                                      >
                                        {p.is_hidden ? <Eye size={13} /> : <EyeOff size={13} />}
                                        {p.is_hidden ? 'Hiện lại' : 'Ẩn bài'}
                                      </button>
                                    )}
                                    {canPostDelete && (
                                      <button
                                        type="button"
                                        className="btn btn-ghost btn-sm"
                                        onClick={() => handleDeletePost(p.id)}
                                      >
                                        <Trash2 size={14} />
                                      </button>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  {canLfgRead && (
                    <div className="surface-card" style={{ padding: '1.15rem' }}>
                      <h2 style={{ fontSize: '1rem', marginBottom: '0.75rem' }}>
                        Kiểm Soát Phòng Tìm Team LFG ({parties.length})
                      </h2>
                      <div className="admin-table-wrap">
                        <table className="admin-table">
                          <thead>
                            <tr>
                              <th>Phòng / Host</th>
                              <th>Game / Địa điểm</th>
                              <th>Slot</th>
                              <th>Trạng thái</th>
                              <th>Thao tác</th>
                            </tr>
                          </thead>
                          <tbody>
                            {parties.map((party) => (
                              <tr key={party.id}>
                                <td>
                                  <strong>{party.title}</strong>
                                  <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                                    @{party.host_username} · {party.scheduled_label}
                                  </div>
                                </td>
                                <td>
                                  <span className="mono">{party.game_short_name}</span>
                                  <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                                    {party.is_offline_lan ? party.venue_name || 'Offline' : 'Online'}
                                  </div>
                                </td>
                                <td className="mono">
                                  {party.member_count}/{party.max_slots}
                                </td>
                                <td>
                                  {canLfgUpdate ? (
                                    <select
                                      className="select-control"
                                      style={{ fontSize: '0.76rem', padding: '0.25rem 0.45rem' }}
                                      value={party.status}
                                      onChange={(e) =>
                                        handleChangeLfgStatus(
                                          party.id,
                                          e.target.value as 'open' | 'full' | 'closed'
                                        )
                                      }
                                    >
                                      <option value="open">Đang mở (open)</option>
                                      <option value="full">Đã đủ (full)</option>
                                      <option value="closed">Đã đóng (closed)</option>
                                    </select>
                                  ) : (
                                    party.status
                                  )}
                                </td>
                                <td>
                                  {canLfgDelete && (
                                    <button
                                      type="button"
                                      className="btn btn-ghost btn-sm"
                                      onClick={() => handleDeleteLfg(party.id)}
                                    >
                                      <Trash2 size={14} />
                                    </button>
                                  )}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* 5. USERS & ROLE ASSIGNMENT */}
              {subTab === 'users' && canUserRead && (
                <div className="surface-card" style={{ padding: '1.15rem' }}>
                  <h2 style={{ fontSize: '1rem', marginBottom: '0.75rem' }}>
                    Quản Lý Tài Khoản &amp; Gán Vai Trò ({users.length})
                  </h2>
                  <div className="admin-table-wrap">
                    <table className="admin-table">
                      <thead>
                        <tr>
                          <th>Tài khoản</th>
                          <th>Khu vực</th>
                          <th>Trọng số / Game</th>
                          <th>Vai trò RBAC</th>
                          <th>Trạng thái</th>
                          <th>Thao tác</th>
                        </tr>
                      </thead>
                      <tbody>
                        {users.map((u) => (
                          <tr key={u.id}>
                            <td>
                              <strong>{u.display_name}</strong>
                              <div className="mono" style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>
                                @{u.username} {u.email ? `· ${u.email}` : ''}
                              </div>
                            </td>
                            <td>
                              {u.district_name}, {u.city_code}
                            </td>
                            <td className="mono" style={{ fontSize: '0.78rem' }}>
                              {u.trust_weight.toFixed(2)}x · {u.linked_accounts_count} game
                            </td>
                            <td>
                              {canUserUpdate ? (
                                <select
                                  className="select-control"
                                  style={{ fontSize: '0.78rem', padding: '0.28rem 0.5rem' }}
                                  value={u.role_id || ''}
                                  onChange={(e) => handleUpdateUser(u.id, { roleId: e.target.value })}
                                >
                                  {roleOptions.map((r) => (
                                    <option key={r.id} value={r.id}>
                                      {r.name}
                                    </option>
                                  ))}
                                </select>
                              ) : (
                                u.role_name
                              )}
                            </td>
                            <td>
                              <span
                                className={`v-badge ${
                                  u.is_active ? 'v-badge-emerald' : 'v-badge-pending'
                                }`}
                              >
                                {u.is_active ? 'Hoạt động' : 'Đang khóa'}
                              </span>
                            </td>
                            <td>
                              <div style={{ display: 'flex', gap: '0.35rem' }}>
                                {canUserUpdate && (
                                  <button
                                    type="button"
                                    className="btn btn-secondary btn-sm"
                                    onClick={() => handleUpdateUser(u.id, { isActive: !u.is_active })}
                                    disabled={authUser?.id === u.id}
                                  >
                                    {u.is_active ? <Lock size={13} /> : <Unlock size={13} />}
                                    {u.is_active ? 'Khóa' : 'Mở'}
                                  </button>
                                )}
                                {canUserDelete && authUser?.id !== u.id && (
                                  <button
                                    type="button"
                                    className="btn btn-ghost btn-sm"
                                    onClick={() => handleDeleteUser(u.id, u.username)}
                                  >
                                    <Trash2 size={14} />
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* 6. GRANULAR RBAC PER-FEATURE CRUD MATRIX */}
              {subTab === 'rbac' && canRbacRead && (
                <div className="rbac-split-layout">
                  {/* Roles list + Create new role */}
                  <div className="surface-card" style={{ padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                    <h2 style={{ fontSize: '0.96rem' }}>Danh Sách Vai Trò ({roles.length})</h2>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                      {roles.map((r) => (
                        <div
                          key={r.id}
                          className={`rbac-role-item ${selectedRoleId === r.id ? 'active' : ''}`}
                          onClick={() => setSelectedRoleId(r.id)}
                        >
                          <div>
                            <strong style={{ fontSize: '0.86rem' }}>{r.name}</strong>
                            <div className="mono" style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                              {r.code} · {r.user_count} tài khoản
                            </div>
                          </div>
                          {canRbacDelete && !r.is_system && (
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDeleteRole(r);
                              }}
                              title="Xóa vai trò tùy chỉnh"
                            >
                              <Trash2 size={13} />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>

                    {canRbacCreate && (
                      <form
                        onSubmit={handleCreateRole}
                        style={{
                          borderTop: '1px solid var(--border-subtle)',
                          paddingTop: '0.75rem',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '0.5rem',
                        }}
                      >
                        <strong style={{ fontSize: '0.82rem' }}>Tạo Vai Trò Mới</strong>
                        <input
                          id="rbac-new-role-name"
                          required
                          className="input-control"
                          placeholder="VD: Kiểm Duyệt Viên Quán Nét"
                          value={newRoleName}
                          onChange={(e) => setNewRoleName(e.target.value)}
                        />
                        <input
                          className="input-control"
                          placeholder="Mô tả ngắn quyền hạn..."
                          value={newRoleDesc}
                          onChange={(e) => setNewRoleDesc(e.target.value)}
                        />
                        <button type="submit" id="btn-rbac-create-role" className="btn btn-secondary btn-sm">
                          <Plus size={14} />
                          Tạo Vai Trò
                        </button>
                      </form>
                    )}
                  </div>

                  {/* CRUD Matrix Table per Named Feature */}
                  <div className="surface-card" style={{ padding: '1.15rem', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: '0.6rem',
                        flexWrap: 'wrap',
                      }}
                    >
                      <div>
                        <h2 style={{ fontSize: '1rem' }}>
                          Ma Trận Phân Quyền CRUD: {selectedRoleObj?.name || '...'}
                        </h2>
                        <p style={{ fontSize: '0.79rem', color: 'var(--text-secondary)' }}>
                          {selectedRoleObj?.description ||
                            'Tích chọn Create / Read / Update / Delete cho từng tên chức năng.'}
                        </p>
                      </div>

                      {canRbacUpdate && selectedRoleObj && (
                        <button
                          type="button"
                          id="btn-save-rbac-matrix"
                          className="btn btn-primary btn-sm"
                          disabled={savingRbac}
                          onClick={handleSaveRbacMatrix}
                        >
                          <Save size={14} />
                          {savingRbac ? 'Đang lưu...' : 'Lưu Phân Quyền'}
                        </button>
                      )}
                    </div>

                    {selectedRoleObj?.code === 'super_admin' && (
                      <div className="auth-hint-box">
                        <ShieldAlert size={15} />
                        <span>
                          Super Admin luôn giữ quyền quản lý RBAC để tránh tự khóa quyền quản trị hệ thống.
                        </span>
                      </div>
                    )}

                    <div className="admin-table-wrap">
                      <table className="admin-table rbac-matrix-table">
                        <thead>
                          <tr>
                            <th>Tên Chức Năng / Nhóm</th>
                            <th style={{ textAlign: 'center' }}>Create (Tạo)</th>
                            <th style={{ textAlign: 'center' }}>Read (Xem)</th>
                            <th style={{ textAlign: 'center' }}>Update (Sửa)</th>
                            <th style={{ textAlign: 'center' }}>Delete (Xóa)</th>
                            <th style={{ textAlign: 'center' }}>Tất cả</th>
                          </tr>
                        </thead>
                        <tbody>
                          {features.map((f) => {
                            const row = draftMatrix[f.code] || {
                              can_create: false,
                              can_read: false,
                              can_update: false,
                              can_delete: false,
                            };
                            const allChecked =
                              row.can_create && row.can_read && row.can_update && row.can_delete;
                            return (
                              <tr key={f.code}>
                                <td>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                                    <span className="meta-chip">{f.module_group}</span>
                                    <strong>{f.name}</strong>
                                  </div>
                                  <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)', marginTop: 2 }}>
                                    <span className="mono">{f.code}</span> — {f.description}
                                  </div>
                                </td>
                                <td style={{ textAlign: 'center' }}>
                                  <input
                                    type="checkbox"
                                    aria-label={`Create ${f.name}`}
                                    disabled={!canRbacUpdate}
                                    checked={row.can_create}
                                    onChange={() => toggleMatrixCell(f.code, 'can_create')}
                                  />
                                </td>
                                <td style={{ textAlign: 'center' }}>
                                  <input
                                    type="checkbox"
                                    aria-label={`Read ${f.name}`}
                                    disabled={!canRbacUpdate}
                                    checked={row.can_read}
                                    onChange={() => toggleMatrixCell(f.code, 'can_read')}
                                  />
                                </td>
                                <td style={{ textAlign: 'center' }}>
                                  <input
                                    type="checkbox"
                                    aria-label={`Update ${f.name}`}
                                    disabled={!canRbacUpdate}
                                    checked={row.can_update}
                                    onChange={() => toggleMatrixCell(f.code, 'can_update')}
                                  />
                                </td>
                                <td style={{ textAlign: 'center' }}>
                                  <input
                                    type="checkbox"
                                    aria-label={`Delete ${f.name}`}
                                    disabled={!canRbacUpdate}
                                    checked={row.can_delete}
                                    onChange={() => toggleMatrixCell(f.code, 'can_delete')}
                                  />
                                </td>
                                <td style={{ textAlign: 'center' }}>
                                  <button
                                    type="button"
                                    className="btn btn-ghost btn-sm"
                                    disabled={!canRbacUpdate}
                                    onClick={() => toggleMatrixRowAll(f.code)}
                                  >
                                    <CheckCircle2 size={14} color={allChecked ? 'hsl(158 72% 58%)' : 'currentColor'} />
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </section>
  );
}

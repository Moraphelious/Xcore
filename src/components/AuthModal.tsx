import { useEffect, useState } from 'react';
import { CheckCircle2, LocateFixed, LogIn, ShieldCheck, UserPlus, X } from 'lucide-react';
import { getRegionMeta, xcoreApi } from '../api/client';
import type { AdminRegion, AuthUser, GameCatalogItem } from '../types/xcore';

interface AuthModalProps {
  open: boolean;
  initialMode: 'login' | 'register';
  hint?: string;
  games: GameCatalogItem[];
  regions?: AdminRegion[];
  onClose: () => void;
  onAuthSuccess: (user: AuthUser) => Promise<void>;
  onNotify: (msg: string, tone?: 'default' | 'blue-tick' | 'error') => void;
}

export function AuthModal({
  open,
  initialMode,
  hint,
  games,
  regions = [],
  onClose,
  onAuthSuccess,
  onNotify,
}: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [submitting, setSubmitting] = useState(false);

  // Login form state
  const [identifier, setIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Register form state (with immediate GPS location setup)
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [cityCode, setCityCode] = useState<string>('HN');
  const [districtName, setDistrictName] = useState('Cầu Giấy');
  const [gpsLat, setGpsLat] = useState<number | null>(null);
  const [gpsLng, setGpsLng] = useState<number | null>(null);
  const [gettingGps, setGettingGps] = useState(false);

  // Quick game link on register
  const [initialGameSlug, setInitialGameSlug] = useState('');
  const [initialIgn, setInitialIgn] = useState('');
  const [initialRank, setInitialRank] = useState('');
  const [initialRole, setInitialRole] = useState('');

  useEffect(() => {
    if (open) {
      setMode(initialMode);
    }
  }, [open, initialMode]);

  if (!open) return null;

  const handleDemoLogin = async (demoIdentifier: string, label: string) => {
    setSubmitting(true);
    try {
      const res = await xcoreApi.auth.login({
        identifier: demoIdentifier,
        password: 'xcore123',
      });
      await onAuthSuccess(res.user);
      onClose();
      onNotify(`Đã đăng nhập ${label} (@${res.user.username} · ${res.user.role_name}).`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Lỗi đăng nhập nhanh.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await xcoreApi.auth.login({
        identifier: identifier.trim(),
        password: loginPassword,
      });
      await onAuthSuccess(res.user);
      setIdentifier('');
      setLoginPassword('');
      onClose();
      onNotify(`Chào mừng @${res.user.username} quay lại Xcore!`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Đăng nhập thất bại.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCaptureGpsOnRegister = () => {
    if (!navigator.geolocation) {
      onNotify('Trình duyệt không hỗ trợ GPS, hãy chọn Tỉnh/Thành phố thủ công.', 'error');
      return;
    }
    setGettingGps(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        setGpsLat(lat);
        setGpsLng(lng);
        try {
          const resolved = await xcoreApi.resolveRegion(lat, lng);
          if (resolved.region) {
            setCityCode(resolved.region.code);
            onNotify(
              `Đã lưu tọa độ GPS (${lat}, ${lng}) — tự động nhận diện ${resolved.region.name}!`
            );
          }
        } catch {
          onNotify(`Đã lưu tọa độ GPS (${lat}, ${lng})!`);
        } finally {
          setGettingGps(false);
        }
      },
      () => {
        setGettingGps(false);
        onNotify(
          'Không lấy được GPS từ trình duyệt (hãy cấp quyền Vị trí hoặc chọn Tỉnh/Thành thủ công).',
          'error'
        );
      },
      { enableHighAccuracy: true, timeout: 7000 }
    );
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await xcoreApi.auth.register({
        username: username.trim().toLowerCase(),
        displayName: displayName.trim() || username.trim(),
        email: email.trim() || undefined,
        password: regPassword,
        cityCode,
        districtName: districtName.trim(),
        lat: gpsLat,
        lng: gpsLng,
        initialGameSlug: initialGameSlug || undefined,
        initialIgn: initialIgn.trim() || undefined,
        initialRank: initialRank.trim() || undefined,
        initialRole: initialRole.trim() || undefined,
      });
      await onAuthSuccess(res.user);
      setUsername('');
      setDisplayName('');
      setEmail('');
      setRegPassword('');
      setInitialIgn('');
      onClose();
      onNotify(
        `Đăng ký thành công @${res.user.username}! Vị trí đã sẵn sàng để tìm kèo LFG gần bạn nhất.`,
        'blue-tick'
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Đăng ký thất bại.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Tài khoản Xcore">
      <div className="modal-card auth-modal">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
            <span className="brand-mark" style={{ width: 32, height: 32, fontSize: '0.82rem' }}>
              XC
            </span>
            <div>
              <h2 style={{ fontSize: '1.08rem' }}>Tài Khoản Xcore Vietnam</h2>
              <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                Thiết lập vị trí ngay lúc tạo để tìm kèo &amp; quán nét gần bạn nhất
              </p>
            </div>
          </div>
          <button
            type="button"
            id="btn-close-auth-modal"
            className="btn btn-ghost btn-sm"
            onClick={onClose}
          >
            <X size={16} />
          </button>
        </div>

        {hint && (
          <div className="auth-hint-box">
            <ShieldCheck size={15} />
            <span>{hint}</span>
          </div>
        )}

        <div className="city-pill-group" style={{ width: 'fit-content' }}>
          <button
            type="button"
            id="auth-tab-login"
            className={`city-btn ${mode === 'login' ? 'active' : ''}`}
            onClick={() => setMode('login')}
          >
            <LogIn size={13} style={{ display: 'inline', marginRight: 5 }} />
            Đăng nhập
          </button>
          <button
            type="button"
            id="auth-tab-register"
            className={`city-btn ${mode === 'register' ? 'active' : ''}`}
            onClick={() => setMode('register')}
          >
            <UserPlus size={13} style={{ display: 'inline', marginRight: 5 }} />
            Đăng ký tài khoản mới
          </button>
        </div>

        {mode === 'login' ? (
          <form onSubmit={handleLoginSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            <div className="form-field">
              <label htmlFor="auth-login-identifier">Tên đăng nhập hoặc Email</label>
              <input
                id="auth-login-identifier"
                required
                className="input-control"
                placeholder="VD: admin, manager, moraphelious hoặc email..."
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
              />
            </div>

            <div className="form-field">
              <label htmlFor="auth-login-password">Mật khẩu</label>
              <input
                id="auth-login-password"
                type="password"
                required
                className="input-control"
                placeholder="Nhập mật khẩu (tài khoản mẫu: xcore123)"
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
              />
            </div>

            <button
              type="submit"
              id="btn-submit-login"
              className="btn btn-primary"
              disabled={submitting}
            >
              <LogIn size={15} />
              {submitting ? 'Đang đăng nhập...' : 'Đăng Nhập Ngay'}
            </button>

            <details className="demo-login-box">
              <summary style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', fontWeight: 600, cursor: 'pointer' }}>
                Đăng nhập nhanh tài khoản mẫu (mật khẩu chung: <code>xcore123</code>)
              </summary>
              <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap', marginTop: '0.55rem' }}>
                <button
                  type="button"
                  id="btn-demo-admin"
                  className="btn btn-secondary btn-sm"
                  disabled={submitting}
                  onClick={() => handleDemoLogin('admin', 'Admin Hệ Thống')}
                >
                  Admin (@admin)
                </button>
                <button
                  type="button"
                  id="btn-demo-manager"
                  className="btn btn-secondary btn-sm"
                  disabled={submitting}
                  onClick={() => handleDemoLogin('manager', 'Quản Lý Game & ND')}
                >
                  Quản Lý (@manager)
                </button>
                <button
                  type="button"
                  id="btn-demo-scout"
                  className="btn btn-ghost btn-sm"
                  disabled={submitting}
                  onClick={() => handleDemoLogin('linhchi_fps', 'Thổ Địa Hà Nội')}
                >
                  Thổ Địa (@linhchi_fps)
                </button>
                <button
                  type="button"
                  id="btn-demo-gamer"
                  className="btn btn-ghost btn-sm"
                  disabled={submitting}
                  onClick={() => handleDemoLogin('nam_bachkhoa', 'Game Thủ Bách Khoa')}
                >
                  Game Thủ (@nam_bachkhoa)
                </button>
              </div>
            </details>
          </form>
        ) : (
          <form onSubmit={handleRegisterSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            <div className="form-grid-2">
              <div className="form-field">
                <label htmlFor="auth-reg-username">Tên đăng nhập (@username) *</label>
                <input
                  id="auth-reg-username"
                  required
                  className="input-control"
                  placeholder="VD: minh_valorant"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                />
              </div>
              <div className="form-field">
                <label htmlFor="auth-reg-displayname">Tên hiển thị *</label>
                <input
                  id="auth-reg-displayname"
                  required
                  className="input-control"
                  placeholder="VD: Minh Cầu Giấy"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                />
              </div>
            </div>

            <div className="form-grid-2">
              <div className="form-field">
                <label htmlFor="auth-reg-email">Email (không bắt buộc)</label>
                <input
                  id="auth-reg-email"
                  type="email"
                  className="input-control"
                  placeholder="minh@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              <div className="form-field">
                <label htmlFor="auth-reg-password">Mật khẩu (≥ 6 ký tự) *</label>
                <input
                  id="auth-reg-password"
                  type="password"
                  required
                  minLength={6}
                  className="input-control"
                  placeholder="Tối thiểu 6 ký tự"
                  value={regPassword}
                  onChange={(e) => setRegPassword(e.target.value)}
                />
              </div>
            </div>

            {/* Immediate Location Setup at Registration */}
            <div className="gps-register-box">
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '0.5rem',
                  flexWrap: 'wrap',
                }}
              >
                <div>
                  <strong style={{ fontSize: '0.86rem' }}>
                    Thiết lập Vị trí Ngay (Tìm Kèo &amp; Quán Nét Gần Nhất)
                  </strong>
                  <p style={{ fontSize: '0.76rem', color: 'var(--text-secondary)' }}>
                    Tự nhận diện trong 34 Tỉnh/Thành để nạp sẵn dữ liệu bản đồ quanh bạn.
                  </p>
                </div>
                <button
                  type="button"
                  id="btn-register-capture-gps"
                  className="btn btn-verify btn-sm"
                  disabled={gettingGps}
                  onClick={handleCaptureGpsOnRegister}
                >
                  <LocateFixed size={14} />
                  {gettingGps ? 'Đang lấy GPS...' : 'Lấy vị trí GPS ngay'}
                </button>
              </div>

              {gpsLat !== null && gpsLng !== null && (
                <div className="gps-badge-ok">
                  <CheckCircle2 size={14} />
                  <span>
                    Đã ghim GPS:{' '}
                    <strong className="mono">
                      {gpsLat}, {gpsLng}
                    </strong>{' '}
                    ({getRegionMeta(cityCode, regions).name})
                  </span>
                </div>
              )}

              <div className="form-grid-2" style={{ marginTop: '0.45rem' }}>
                <div className="form-field">
                  <label htmlFor="auth-reg-city">Tỉnh / Thành phố (34 ĐVHC)</label>
                  <select
                    id="auth-reg-city"
                    className="select-control"
                    value={cityCode}
                    onChange={(e) => setCityCode(e.target.value)}
                  >
                    {regions.length > 0 ? (
                      regions.map((r) => (
                        <option key={r.code} value={r.code}>
                          {r.name}
                          {r.has_curated_pack ? ' ★' : ''}
                        </option>
                      ))
                    ) : (
                      <>
                        <option value="HN">TP. Hà Nội</option>
                        <option value="HCM">TP. Hồ Chí Minh</option>
                        <option value="DN">TP. Đà Nẵng</option>
                      </>
                    )}
                  </select>
                </div>
                <div className="form-field">
                  <label htmlFor="auth-reg-district">Phường / Quận / Khu vực</label>
                  <input
                    id="auth-reg-district"
                    className="input-control"
                    placeholder="VD: Cầu Giấy, Quận 10, Hải Châu"
                    value={districtName}
                    onChange={(e) => setDistrictName(e.target.value)}
                  />
                </div>
              </div>
            </div>

            {/* Optional quick link first game */}
            <div className="quick-game-box">
              <strong style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                Liên kết nhanh 1 tựa game chính (tuỳ chọn):
              </strong>
              <div className="form-grid-2" style={{ marginTop: '0.45rem' }}>
                <div className="form-field">
                  <select
                    id="auth-reg-game"
                    className="select-control"
                    value={initialGameSlug}
                    onChange={(e) => {
                      const slug = e.target.value;
                      setInitialGameSlug(slug);
                      const found = games.find((g) => g.slug === slug);
                      if (found && !initialRole) {
                        setInitialRole(found.roles_available[0] || 'Flex');
                      }
                    }}
                    aria-label="Chọn game chính"
                  >
                    <option value="">-- Để sau --</option>
                    {games.map((g) => (
                      <option key={g.slug} value={g.slug}>
                        [{g.platform}] {g.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="form-field">
                  <input
                    id="auth-reg-ign"
                    className="input-control"
                    placeholder="Tên nhân vật IGN / Riot ID..."
                    value={initialIgn}
                    onChange={(e) => setInitialIgn(e.target.value)}
                  />
                </div>
              </div>
              {initialGameSlug && (
                <div className="form-grid-2" style={{ marginTop: '0.45rem' }}>
                  <div className="form-field">
                    <input
                      className="input-control"
                      placeholder="Rank hiện tại (VD: Kim Cương)"
                      value={initialRank}
                      onChange={(e) => setInitialRank(e.target.value)}
                    />
                  </div>
                  <div className="form-field">
                    <input
                      className="input-control"
                      placeholder="Vị trí (VD: Duelist / Đi Rừng)"
                      value={initialRole}
                      onChange={(e) => setInitialRole(e.target.value)}
                    />
                  </div>
                </div>
              )}
            </div>

            <button
              type="submit"
              id="btn-submit-register"
              className="btn btn-primary"
              disabled={submitting}
            >
              <UserPlus size={15} />
              {submitting ? 'Đang tạo tài khoản...' : 'Tạo Tài Khoản & Bắt Đầu'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

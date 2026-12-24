import { useEffect, useMemo, useState } from 'react';
import { Award, Copy, Link2, LocateFixed, MapPin, Plus, Search, Share2, Shield, X } from 'lucide-react';
import { getRegionMeta, xcoreApi } from '../api/client';
import type { AdminRegion, GameCatalogItem, GamerProfile } from '../types/xcore';
import { AccountTierBadge, PlatformBadge } from './VerifiedBadge';

interface GamerPassportViewProps {
  gamers: GamerProfile[];
  currentGamer: GamerProfile | null;
  games: GameCatalogItem[];
  regions?: AdminRegion[];
  initialGamerUsername?: string | null;
  onClearInitialGamerUsername?: () => void;
  onUpdateGpsLocation: () => Promise<void>;
  updatingGps: boolean;
  onRequireAuth: (hint: string, mode?: 'login' | 'register') => void;
  onRefreshData: () => Promise<void>;
  onNotify: (msg: string, tone?: 'default' | 'blue-tick' | 'error') => void;
}

export function GamerPassportView({
  gamers,
  currentGamer,
  games,
  regions = [],
  initialGamerUsername = null,
  onClearInitialGamerUsername,
  onUpdateGpsLocation,
  updatingGps,
  onRequireAuth,
  onRefreshData,
  onNotify,
}: GamerPassportViewProps) {
  const [inspectedGamerId, setInspectedGamerId] = useState<string | null>(null);
  const [gamerSearch, setGamerSearch] = useState('');
  const [platformTab, setPlatformTab] = useState<'ALL' | 'PC' | 'MOBILE'>('ALL');
  const [showLinkModal, setShowLinkModal] = useState(false);

  useEffect(() => {
    if (!initialGamerUsername || gamers.length === 0) return;
    const found = gamers.find(
      (g) => g.username.toLowerCase() === initialGamerUsername.toLowerCase()
    );
    if (found) {
      setInspectedGamerId(found.id);
    }
    onClearInitialGamerUsername?.();
  }, [initialGamerUsername, gamers, onClearInitialGamerUsername]);

  // Link Account Modal State
  const [selectedGameSlug, setSelectedGameSlug] = useState('lien-quan');
  const [ignDisplay, setIgnDisplay] = useState('');
  const [accountUid, setAccountUid] = useState('');
  const [currentRank, setCurrentRank] = useState('');
  const [peakRank, setPeakRank] = useState('');
  const [mainRole, setMainRole] = useState('');
  const [winRatePct, setWinRatePct] = useState<string>('55.0');
  const [verificationTier, setVerificationTier] = useState('screenshot_checked');
  const [submittingLink, setSubmittingLink] = useState(false);

  const displayedGamer = useMemo(() => {
    if (inspectedGamerId) {
      return gamers.find((g) => g.id === inspectedGamerId) || currentGamer || gamers[0] || null;
    }
    return currentGamer || gamers[0] || null;
  }, [gamers, inspectedGamerId, currentGamer]);

  const filteredDirectory = useMemo(() => {
    const q = gamerSearch.trim().toLowerCase();
    if (!q) return gamers.slice(0, 6);
    return gamers
      .filter(
        (g) =>
          g.username.toLowerCase().includes(q) ||
          g.display_name.toLowerCase().includes(q) ||
          g.district_name.toLowerCase().includes(q)
      )
      .slice(0, 6);
  }, [gamers, gamerSearch]);

  const isOwnPassport = Boolean(
    displayedGamer && currentGamer && displayedGamer.id === currentGamer.id
  );

  const selectedGameMeta = useMemo(
    () => games.find((g) => g.slug === selectedGameSlug) || games[0],
    [games, selectedGameSlug]
  );

  const filteredAccounts = useMemo(() => {
    if (!displayedGamer) return [];
    return displayedGamer.linked_accounts.filter((acc) => {
      if (platformTab === 'PC') return acc.platform === 'PC' || acc.platform === 'CROSS';
      if (platformTab === 'MOBILE')
        return acc.platform === 'MOBILE' || acc.platform === 'CROSS';
      return true;
    });
  }, [displayedGamer, platformTab]);

  const handleCopyText = (label: string, value: string) => {
    navigator.clipboard?.writeText(value);
    onNotify(`Đã sao chép ${label}: "${value}"`);
  };

  const handleGameSelectChange = (slug: string) => {
    setSelectedGameSlug(slug);
    const meta = games.find((g) => g.slug === slug);
    if (meta) {
      setMainRole(meta.roles_available[0] || 'Flex');
      if (meta.auth_method === 'OAUTH_API') setVerificationTier('api_verified');
      else if (meta.auth_method === 'INGAME_OTP') setVerificationTier('otp_verified');
      else setVerificationTier('screenshot_checked');
    }
  };

  const handleSubmitLinkAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentGamer) {
      onRequireAuth('Vui lòng đăng nhập để liên kết tài khoản game vào Gamer Passport!');
      return;
    }
    setSubmittingLink(true);
    try {
      await xcoreApi.linkGameAccount(currentGamer.id, {
        gameSlug: selectedGameSlug,
        ignDisplay,
        accountUid,
        verificationTier,
        currentRank,
        peakRank: peakRank || undefined,
        mainRole: mainRole || selectedGameMeta?.roles_available[0] || 'Flex',
        winRatePct: winRatePct ? Number(winRatePct) : undefined,
      });

      setShowLinkModal(false);
      setIgnDisplay('');
      setAccountUid('');
      setCurrentRank('');
      setPeakRank('');
      setInspectedGamerId(currentGamer.id);
      await onRefreshData();
      onNotify(
        `Đã liên kết tài khoản ${selectedGameMeta?.name} lên Gamer Passport của @${currentGamer.username}!`
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Lỗi liên kết tài khoản.', 'error');
    } finally {
      setSubmittingLink(false);
    }
  };

  if (!displayedGamer) return null;

  const displayedRegionName =
    displayedGamer.region_name || getRegionMeta(displayedGamer.city_code, regions).name;

  return (
    <section aria-labelledby="passport-heading">
      <div className="page-header-row">
        <div>
          <h1 id="passport-heading">Gamer Passport — Danh Thiếp Đa Game (PC &amp; Mobile)</h1>
          <p className="page-lead">
            Gom toàn bộ Riot ID, Steam, UID HoYoverse và tài khoản Mobile vào một thẻ định danh duy nhất.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.55rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() =>
              handleCopyText(
                'link Gamer Passport',
                `${window.location.origin}/u/${displayedGamer.username}`
              )
            }
          >
            <Share2 size={15} />
            Chia Sẻ (@{displayedGamer.username})
          </button>

          <button
            type="button"
            id="btn-open-link-account"
            className="btn btn-primary btn-sm"
            onClick={() => {
              if (!currentGamer) {
                onRequireAuth('Đăng nhập để liên kết tài khoản game lên Gamer Passport của bạn!');
                return;
              }
              handleGameSelectChange(selectedGameSlug);
              setShowLinkModal(true);
            }}
          >
            <Link2 size={15} />
            Liên Kết Game Mới
          </button>
        </div>
      </div>

      {/* Scalable @username search + horizontal quick picks */}
      <div
        className="surface-card"
        style={{
          padding: '0.7rem 0.9rem',
          marginBottom: '1rem',
          display: 'flex',
          alignItems: 'center',
          gap: '0.6rem',
          flexWrap: 'wrap',
        }}
      >
        <div className="search-input-wrap" style={{ maxWidth: 260, minWidth: 180 }}>
          <Search size={14} />
          <input
            type="text"
            className="input-control"
            placeholder="Tìm @username hoặc khu vực..."
            value={gamerSearch}
            onChange={(e) => setGamerSearch(e.target.value)}
          />
        </div>
        <div className="chip-scroll-row" style={{ flex: 1 }}>
          {filteredDirectory.map((g) => (
            <button
              key={g.id}
              type="button"
              className={`filter-chip ${displayedGamer.id === g.id ? 'active' : ''}`}
              onClick={() => setInspectedGamerId(g.id)}
            >
              @{g.username} ({g.linked_accounts.length})
            </button>
          ))}
        </div>
      </div>

      <div className="passport-layout">
        {/* Profile Left Column */}
        <aside className="surface-card passport-sidebar">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
            <span className={`avatar-badge lg tone-${displayedGamer.avatar_tone}`}>
              {displayedGamer.avatar_initials}
            </span>
            <div>
              <h2>{displayedGamer.display_name}</h2>
              <p className="mono" style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                @{displayedGamer.username}
              </p>
              <span className="v-badge v-badge-emerald" style={{ marginTop: '0.3rem' }}>
                <Award size={12} />
                {displayedGamer.scout_title}
              </span>
            </div>
          </div>

          <p style={{ fontSize: '0.86rem', color: 'var(--text-secondary)' }}>
            {displayedGamer.bio}
          </p>

          <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
            <div>
              <MapPin size={13} style={{ display: 'inline', marginRight: 5 }} />
              Khu vực: <strong>{displayedGamer.district_name}, {displayedRegionName}</strong>
            </div>
            {displayedGamer.home_lat && displayedGamer.home_lng && (
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                Tọa độ GPS đã ghim:{' '}
                <span className="mono">
                  {Number(displayedGamer.home_lat).toFixed(4)}, {Number(displayedGamer.home_lng).toFixed(4)}
                </span>
              </div>
            )}
            {isOwnPassport && (
              <button
                type="button"
                id="btn-passport-update-gps"
                className="btn btn-secondary btn-sm"
                style={{ width: 'fit-content', marginTop: '0.2rem' }}
                disabled={updatingGps}
                onClick={onUpdateGpsLocation}
              >
                <LocateFixed size={13} />
                {updatingGps ? 'Đang cập nhật GPS...' : 'Cập nhật vị trí GPS hiện tại'}
              </button>
            )}
            <div>
              Khung giờ online: <strong className="mono">{displayedGamer.play_schedule}</strong>
            </div>
          </div>

          <div className="trust-stats-row">
            <div className="stat-tile">
              <div className="stat-tile-num">{displayedGamer.trust_weight.toFixed(2)}x</div>
              <div className="stat-tile-label">Trọng số duyệt Map</div>
            </div>
            <div className="stat-tile">
              <div className="stat-tile-num">{displayedGamer.karma_score}</div>
              <div className="stat-tile-label">Teammate Karma</div>
            </div>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.38rem' }}>
            {displayedGamer.playstyle_tags.map((tag) => (
              <span key={tag} className="meta-chip">
                {tag}
              </span>
            ))}
          </div>

          <div
            style={{
              padding: '0.75rem',
              borderRadius: '10px',
              background: 'rgba(255,255,255,0.03)',
              fontSize: '0.78rem',
              color: 'var(--text-secondary)',
            }}
          >
            <Shield size={13} style={{ display: 'inline', marginRight: 4 }} />
            Liên kết càng nhiều tài khoản <strong>API Verified</strong> và check-in GPS chuẩn xác, trọng số uy tín của bạn khi duyệt <strong>Tích Xanh</strong> quán nét càng cao.
          </div>
        </aside>

        {/* Linked PC & Mobile Game Cards */}
        <div>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: '0.85rem',
              flexWrap: 'wrap',
              gap: '0.5rem',
            }}
          >
            <div className="city-pill-group">
              <button
                type="button"
                className={`city-btn ${platformTab === 'ALL' ? 'active' : ''}`}
                onClick={() => setPlatformTab('ALL')}
              >
                Tất cả ({displayedGamer.linked_accounts.length})
              </button>
              <button
                type="button"
                className={`city-btn ${platformTab === 'PC' ? 'active' : ''}`}
                onClick={() => setPlatformTab('PC')}
              >
                Tài khoản PC
              </button>
              <button
                type="button"
                className={`city-btn ${platformTab === 'MOBILE' ? 'active' : ''}`}
                onClick={() => setPlatformTab('MOBILE')}
              >
                Tài khoản Mobile
              </button>
            </div>

            {isOwnPassport && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => {
                  handleGameSelectChange(selectedGameSlug);
                  setShowLinkModal(true);
                }}
              >
                <Plus size={14} />
                Thêm Game
              </button>
            )}
          </div>

          <div className="accounts-grid">
            {filteredAccounts.map((acc) => (
              <article key={acc.id} className="surface-card game-account-card">
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '0.4rem',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                    <PlatformBadge platform={acc.platform} />
                    <h3>{acc.game_name}</h3>
                  </div>
                  <AccountTierBadge tier={acc.verification_tier} />
                </div>

                <div className="ign-copy-box">
                  <div>
                    <div className="mono" style={{ fontWeight: 700, fontSize: '0.94rem' }}>
                      {acc.ign_display}
                    </div>
                    {acc.account_uid && (
                      <div className="mono" style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>
                        {acc.account_uid}
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => handleCopyText('tên nhân vật', acc.ign_display)}
                  >
                    <Copy size={13} />
                    Copy
                  </button>
                </div>

                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '1fr 1fr',
                    gap: '0.5rem',
                    fontSize: '0.81rem',
                  }}
                >
                  <div>
                    <span style={{ color: 'var(--text-muted)', display: 'block', fontSize: '0.73rem' }}>
                      Rank hiện tại
                    </span>
                    <strong style={{ color: 'hsl(158 72% 62%)' }}>{acc.current_rank}</strong>
                  </div>
                  <div>
                    <span style={{ color: 'var(--text-muted)', display: 'block', fontSize: '0.73rem' }}>
                      Vị trí sở trường
                    </span>
                    <strong>{acc.main_role}</strong>
                  </div>
                  {acc.peak_rank && (
                    <div>
                      <span style={{ color: 'var(--text-muted)', display: 'block', fontSize: '0.73rem' }}>
                        Rank cao nhất
                      </span>
                      <span>{acc.peak_rank}</span>
                    </div>
                  )}
                  {acc.win_rate_pct !== null && (
                    <div>
                      <span style={{ color: 'var(--text-muted)', display: 'block', fontSize: '0.73rem' }}>
                        Tỉ lệ thắng
                      </span>
                      <span className="mono">{acc.win_rate_pct}%</span>
                    </div>
                  )}
                </div>
              </article>
            ))}
          </div>
        </div>
      </div>

      {/* Modal: Link PC or Mobile Game Account */}
      {showLinkModal && currentGamer && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <form className="modal-card" onSubmit={handleSubmitLinkAccount}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2>Liên Kết Tài Khoản Game Vào @{currentGamer.username}</h2>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setShowLinkModal(false)}
              >
                <X size={16} />
              </button>
            </div>

            <div className="form-grid-2">
              <div className="form-field">
                <label htmlFor="link-game-select">Chọn tựa game (PC &amp; Mobile)</label>
                <select
                  id="link-game-select"
                  className="select-control"
                  value={selectedGameSlug}
                  onChange={(e) => handleGameSelectChange(e.target.value)}
                >
                  {games.map((g) => (
                    <option key={g.slug} value={g.slug}>
                      [{g.platform}] {g.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-field">
                <label htmlFor="link-tier-select">Phương thức xác thực</label>
                <select
                  id="link-tier-select"
                  className="select-control"
                  value={verificationTier}
                  onChange={(e) => setVerificationTier(e.target.value)}
                >
                  <option value="api_verified">OAuth2 / Discord &amp; Steam Connections (API Verified)</option>
                  <option value="otp_verified">Mã OTP chữ ký trong game (In-Game Verified)</option>
                  <option value="screenshot_checked">Đối chiếu UID &amp; Ảnh Rank Mobile (UID Đã Kiểm)</option>
                  <option value="self_declared">Tự khai báo nhanh (Self-Declared)</option>
                </select>
              </div>
            </div>

            <div className="form-grid-2">
              <div className="form-field">
                <label htmlFor="link-ign-input">
                  Tên hiển thị trong game ({selectedGameMeta?.id_label}) *
                </label>
                <input
                  id="link-ign-input"
                  required
                  className="input-control mono"
                  placeholder="VD: Mora.VN#9999 hoặc SGN.ProPlayer"
                  value={ignDisplay}
                  onChange={(e) => setIgnDisplay(e.target.value)}
                />
              </div>

              <div className="form-field">
                <label htmlFor="link-uid-input">UID / OpenID / Steam ID (Tùy chọn)</label>
                <input
                  id="link-uid-input"
                  className="input-control mono"
                  placeholder="VD: UID: 809182734"
                  value={accountUid}
                  onChange={(e) => setAccountUid(e.target.value)}
                />
              </div>
            </div>

            <div className="form-grid-2">
              <div className="form-field">
                <label htmlFor="link-rank-input">Bậc Rank hiện tại *</label>
                <input
                  id="link-rank-input"
                  required
                  className="input-control"
                  placeholder="VD: Chiến Tướng 45 Sao / Ascendant 3"
                  value={currentRank}
                  onChange={(e) => setCurrentRank(e.target.value)}
                />
              </div>

              <div className="form-field">
                <label htmlFor="link-role-select">Vị trí / Vai trò chính *</label>
                <select
                  id="link-role-select"
                  className="select-control"
                  value={mainRole}
                  onChange={(e) => setMainRole(e.target.value)}
                >
                  {(selectedGameMeta?.roles_available || ['Flex']).map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="form-grid-2">
              <div className="form-field">
                <label htmlFor="link-peak-input">Rank cao nhất từng đạt</label>
                <input
                  id="link-peak-input"
                  className="input-control"
                  placeholder="VD: Thách Đấu / Immortal 2"
                  value={peakRank}
                  onChange={(e) => setPeakRank(e.target.value)}
                />
              </div>
              <div className="form-field">
                <label htmlFor="link-wr-input">Tỉ lệ thắng (%)</label>
                <input
                  id="link-wr-input"
                  type="number"
                  step="0.1"
                  className="input-control mono"
                  value={winRatePct}
                  onChange={(e) => setWinRatePct(e.target.value)}
                />
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem' }}>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => setShowLinkModal(false)}
              >
                Hủy
              </button>
              <button
                type="submit"
                id="btn-submit-link-account"
                className="btn btn-primary"
                disabled={submittingLink}
              >
                Lưu Lên Gamer Passport
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}

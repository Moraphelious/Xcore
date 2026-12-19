import { useEffect, useMemo, useState } from 'react';
import {
  Clock,
  Copy,
  ExternalLink,
  LocateFixed,
  MapPin,
  MessageSquare,
  Mic,
  Navigation,
  Plus,
  Send,
  UserPlus,
  X,
} from 'lucide-react';
import {
  buildGoogleMapsDirectionsUrl,
  formatDistanceMeters,
  formatVnd,
  getRegionMeta,
  xcoreApi,
} from '../api/client';
import type {
  AdminRegion,
  CityCode,
  CyberVenue,
  CyberVenuePin,
  GameCatalogItem,
  GamerProfile,
  LfgChatMessage,
  LfgParty,
} from '../types/xcore';
import {
  AccountTierBadge,
  PlatformBadge,
  VenueVerificationBadge,
} from './VerifiedBadge';

interface LfgArenaViewProps {
  parties: LfgParty[];
  games: GameCatalogItem[];
  venues: CyberVenuePin[];
  regions?: AdminRegion[];
  selectedCity: CityCode;
  currentGamer: GamerProfile | null;
  userCoords: { lat: number; lng: number } | null;
  sortNearest: boolean;
  onToggleSortNearest: (val: boolean) => void;
  onUpdateGpsLocation: () => Promise<void>;
  updatingGps: boolean;
  preselectedVenue: CyberVenue | null;
  onClearPreselectedVenue: () => void;
  externalOpenCreateTick?: number;
  onJumpToVenueOnMap: (venueId: string) => void;
  onRequireAuth: (hint: string, mode?: 'login' | 'register') => void;
  onRefreshData: () => Promise<void>;
  onNotify: (msg: string, tone?: 'default' | 'blue-tick' | 'error') => void;
}

export function LfgArenaView({
  parties,
  games,
  venues,
  regions = [],
  selectedCity,
  currentGamer,
  userCoords,
  sortNearest,
  onToggleSortNearest,
  onUpdateGpsLocation,
  updatingGps,
  preselectedVenue,
  onClearPreselectedVenue,
  externalOpenCreateTick = 0,
  onJumpToVenueOnMap,
  onRequireAuth,
  onRefreshData,
  onNotify,
}: LfgArenaViewProps) {
  const [platformFilter, setPlatformFilter] = useState<'ALL' | 'PC' | 'MOBILE'>('ALL');
  const [gameFilter, setGameFilter] = useState('ALL');
  const [modeFilter, setModeFilter] = useState<'ALL' | 'OFFLINE_LAN' | 'ONLINE'>('ALL');

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [activeChatParty, setActiveChatParty] = useState<LfgParty | null>(null);
  const [chatMessages, setChatMessages] = useState<LfgChatMessage[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [loadingChat, setLoadingChat] = useState(false);

  // Create Party Form State
  const [title, setTitle] = useState('');
  const [gameSlug, setGameSlug] = useState('valorant');
  const [isOfflineLan, setIsOfflineLan] = useState(true);
  const [venueId, setVenueId] = useState<string>('');
  const [maxSlots, setMaxSlots] = useState(5);
  const [rankReq, setRankReq] = useState('Kim Cương - Cao Thủ');
  const [scheduledLabel, setScheduledLabel] = useState('Tối nay 20:30');
  const [hostRole, setHostRole] = useState('Flex / IGL');
  const [micRequired, setMicRequired] = useState(true);
  const [note, setNote] = useState('');
  const [submittingParty, setSubmittingParty] = useState(false);

  useEffect(() => {
    if (externalOpenCreateTick > 0) {
      if (!venueId && venues[0]) setVenueId(venues[0].id);
      setShowCreateModal(true);
    }
  }, [externalOpenCreateTick]);

  // Open Create Modal automatically if user clicked "Tạo Phòng Hẹn Lập Team Tại Quán Này" from CyberMap
  useEffect(() => {
    if (preselectedVenue) {
      setIsOfflineLan(true);
      setVenueId(preselectedVenue.id);
      const suggestedGame = preselectedVenue.supported_games[0] || 'valorant';
      setGameSlug(suggestedGame);
      setTitle(`Hẹn lập team chiến tại ${preselectedVenue.name}`);
      setNote(
        preselectedVenue.min_price_vnd > 0
          ? `Tập trung tại ${preselectedVenue.name} (${preselectedVenue.district_name}), giá từ ${formatVnd(preselectedVenue.min_price_vnd)}/h.`
          : `Tập trung tại ${preselectedVenue.name} (${preselectedVenue.district_name}).`
      );
      setShowCreateModal(true);
      onClearPreselectedVenue();
    }
  }, [preselectedVenue, onClearPreselectedVenue]);

  const filteredParties = useMemo(() => {
    return parties.filter((p) => {
      if (selectedCity !== 'ALL' && p.city_code !== selectedCity) return false;
      if (platformFilter === 'PC' && p.game_platform !== 'PC' && p.game_platform !== 'CROSS')
        return false;
      if (
        platformFilter === 'MOBILE' &&
        p.game_platform !== 'MOBILE' &&
        p.game_platform !== 'CROSS'
      )
        return false;
      if (gameFilter !== 'ALL' && p.game_slug !== gameFilter) return false;
      if (modeFilter === 'OFFLINE_LAN' && !p.is_offline_lan) return false;
      if (modeFilter === 'ONLINE' && p.is_offline_lan) return false;
      return true;
    });
  }, [parties, selectedCity, platformFilter, gameFilter, modeFilter]);

  const handleCopyIgn = (ign: string) => {
    navigator.clipboard?.writeText(ign);
    onNotify(`Đã sao chép tên tài khoản "${ign}" vào bộ nhớ tạm!`);
  };

  const handleJoinParty = async (party: LfgParty) => {
    if (!currentGamer) {
      onRequireAuth('Vui lòng đăng nhập hoặc đăng ký tài khoản để xin vào phòng LFG!');
      return;
    }
    try {
      const roleToPick = party.roles_needed[0] || 'Flex';
      await xcoreApi.joinLfgParty(party.id, {
        userId: currentGamer.id,
        selectedRole: roleToPick,
      });
      await onRefreshData();
      onNotify(`Đã tham gia phòng "${party.title}" với vị trí ${roleToPick}!`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Lỗi tham gia phòng.', 'error');
    }
  };

  const handleOpenChat = async (party: LfgParty) => {
    setActiveChatParty(party);
    setLoadingChat(true);
    try {
      const res = await xcoreApi.getLfgMessages(party.id);
      setChatMessages(res.messages);
    } catch {
      setChatMessages([]);
    } finally {
      setLoadingChat(false);
    }
  };

  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeChatParty || !chatInput.trim()) return;
    if (!currentGamer) {
      onRequireAuth('Vui lòng đăng nhập để nhắn tin trong phòng LFG!');
      return;
    }
    try {
      await xcoreApi.sendLfgMessage(activeChatParty.id, {
        userId: currentGamer.id,
        content: chatInput.trim(),
      });
      setChatInput('');
      const res = await xcoreApi.getLfgMessages(activeChatParty.id);
      setChatMessages(res.messages);
      await onRefreshData();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Lỗi gửi tin nhắn.', 'error');
    }
  };

  const handleCreateParty = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentGamer) {
      onRequireAuth('Vui lòng đăng nhập hoặc đăng ký tài khoản để mở phòng tìm đồng đội!');
      return;
    }
    setSubmittingParty(true);
    try {
      const targetVenue = venues.find((v) => v.id === venueId);
      const cityCode = targetVenue?.city_code || currentGamer.city_code;
      const selectedGameObj = games.find((g) => g.slug === gameSlug);

      await xcoreApi.createLfgParty({
        hostId: currentGamer.id,
        title,
        gameSlug,
        modeLabel: isOfflineLan
          ? selectedGameObj?.platform === 'MOBILE'
            ? 'Mobile Squad Offline'
            : 'Offline LAN 5v5'
          : 'Ranked Online',
        cityCode,
        isOfflineLan,
        venueId: isOfflineLan ? venueId || venues[0]?.id : null,
        maxSlots,
        rankRequirement: rankReq,
        rolesNeeded: selectedGameObj?.roles_available.slice(0, 2) || ['Flex'],
        micRequired,
        scheduledLabel,
        hostRole,
        note,
      });

      setShowCreateModal(false);
      setTitle('');
      setNote('');
      await onRefreshData();
      onNotify('Đã mở phòng tìm đồng đội thành công!');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Không thể tạo phòng.', 'error');
    } finally {
      setSubmittingParty(false);
    }
  };

  return (
    <section aria-labelledby="lfg-heading">
      <div className="page-header-row">
        <div>
          <h1 id="lfg-heading">Sảnh Lập Team &amp; Hẹn Kèo (PC &amp; Mobile)</h1>
          <p className="page-lead">
            Xem sẵn tài khoản IGN/UID đã liên kết của từng thành viên trong phòng — ưu tiên{' '}
            <strong>tìm kèo gần vị trí GPS của bạn nhất</strong> hoặc hẹn Offline tại CyberMap.
          </p>
        </div>

        <button
          type="button"
          id="btn-open-create-lfg"
          className="btn btn-primary"
          onClick={() => {
            if (!currentGamer) {
              onRequireAuth('Đăng nhập tài khoản Xcore để tạo phòng tìm đồng đội!');
              return;
            }
            if (!venueId && venues[0]) setVenueId(venues[0].id);
            setShowCreateModal(true);
          }}
        >
          <Plus size={16} />
          Tạo Phòng Tìm Đồng Đội
        </button>
      </div>

      {/* Filters + Horizontal Game Pills + GPS Nearest Controls */}
      <div className="surface-card filter-toolbar" style={{ flexDirection: 'column', alignItems: 'stretch', gap: '0.6rem' }}>
        <div style={{ display: 'flex', gap: '0.55rem', flexWrap: 'wrap', alignItems: 'center' }}>
          <div className="city-pill-group" role="group" aria-label="Lọc nền tảng PC hoặc Mobile">
            <button
              type="button"
              className={`city-btn ${platformFilter === 'ALL' ? 'active' : ''}`}
              onClick={() => setPlatformFilter('ALL')}
            >
              PC + Mobile
            </button>
            <button
              type="button"
              className={`city-btn ${platformFilter === 'PC' ? 'active' : ''}`}
              onClick={() => setPlatformFilter('PC')}
            >
              PC
            </button>
            <button
              type="button"
              className={`city-btn ${platformFilter === 'MOBILE' ? 'active' : ''}`}
              onClick={() => setPlatformFilter('MOBILE')}
            >
              Mobile
            </button>
          </div>

          <select
            id="lfg-filter-mode"
            className="select-control"
            value={modeFilter}
            onChange={(e) =>
              setModeFilter(e.target.value as 'ALL' | 'OFFLINE_LAN' | 'ONLINE')
            }
            aria-label="Lọc hình thức hẹn Online hoặc Offline"
          >
            <option value="ALL">Online &amp; Offline Quán Nét</option>
            <option value="OFFLINE_LAN">Offline tại Quán Nét</option>
            <option value="ONLINE">Online Từ Xa</option>
          </select>

          <div className="gps-lfg-controls" style={{ marginLeft: 'auto' }}>
            <button
              type="button"
              id="btn-lfg-sort-nearest"
              className={`btn btn-sm ${sortNearest ? 'btn-verify' : 'btn-secondary'}`}
              onClick={() => onToggleSortNearest(!sortNearest)}
            >
              <MapPin size={14} />
              {sortNearest ? 'Đang xếp gần tôi' : 'Gần tôi nhất (GPS)'}
            </button>

            <button
              type="button"
              id="btn-lfg-update-gps"
              className="btn btn-secondary btn-sm"
              disabled={updatingGps}
              onClick={onUpdateGpsLocation}
            >
              <LocateFixed size={14} />
              {updatingGps ? 'Đang định vị...' : 'Cập nhật GPS'}
            </button>

            {userCoords && (
              <span className="meta-chip mono hide-mobile" style={{ fontSize: '0.73rem' }}>
                {userCoords.lat.toFixed(3)}, {userCoords.lng.toFixed(3)}
              </span>
            )}
          </div>
        </div>

        <div className="chip-scroll-row" role="group" aria-label="Lọc nhanh theo tựa game">
          <button
            type="button"
            className={`filter-chip ${gameFilter === 'ALL' ? 'active' : ''}`}
            onClick={() => setGameFilter('ALL')}
          >
            Tất cả game ({games.length})
          </button>
          {games.map((g) => (
            <button
              key={g.slug}
              type="button"
              className={`filter-chip ${gameFilter === g.slug ? 'active' : ''}`}
              onClick={() => setGameFilter(g.slug)}
            >
              {g.short_name}
            </button>
          ))}
        </div>
      </div>

      {/* LFG Cards */}
      <div className="lfg-grid">
        {filteredParties.map((party) => {
          const emptyCount = Math.max(0, party.max_slots - party.members.length);
          const isMember = Boolean(
            currentGamer &&
              party.members.some((m) => m.user_id === currentGamer.id)
          );

          return (
            <article key={party.id} className="surface-card lfg-card">
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '0.5rem',
                    flexWrap: 'wrap',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                    <PlatformBadge platform={party.game_platform} />
                    <strong style={{ fontSize: '0.84rem', color: 'hsl(158 72% 62%)' }}>
                      {party.game_short_name}
                    </strong>
                    <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                      · {party.mode_label}
                    </span>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                    {party.distance_meters !== null &&
                      party.distance_meters !== undefined && (
                        <span className="distance-pill mono">
                          Cách bạn {formatDistanceMeters(party.distance_meters)}
                        </span>
                      )}
                    <span className="slot-dots-pill" title={`${party.members.length}/${party.max_slots} thành viên`}>
                      {Array.from({ length: party.max_slots }).map((_, idx) => (
                        <span
                          key={idx}
                          className={`slot-dot ${idx < party.members.length ? 'filled' : ''}`}
                        />
                      ))}
                      <span className="mono" style={{ fontSize: '0.73rem', marginLeft: 4 }}>
                        {party.members.length}/{party.max_slots}
                      </span>
                    </span>
                  </div>
                </div>

                <h3>{party.title}</h3>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
                  <span className="meta-chip">Rank: {party.rank_requirement}</span>
                  <span className="meta-chip">
                    <Clock size={11} style={{ display: 'inline', marginRight: 3 }} />
                    {party.scheduled_label}
                  </span>
                  {party.mic_required && (
                    <span className="meta-chip">
                      <Mic size={11} style={{ display: 'inline', marginRight: 3 }} />
                      Mic On
                    </span>
                  )}
                </div>

                {party.is_offline_lan && party.venue_name && (
                  <div className="lfg-venue-banner">
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
                        <MapPin size={13} />
                        <strong>{party.venue_name}</strong>
                        {party.venue_verification_status && (
                          <VenueVerificationBadge
                            status={party.venue_verification_status}
                            compact
                          />
                        )}
                      </div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                        {party.venue_district} ({getRegionMeta(party.city_code, regions).shortName}) · từ{' '}
                        {party.venue_min_price_vnd
                          ? `${formatVnd(party.venue_min_price_vnd)}/h`
                          : ''}
                      </div>
                    </div>

                    <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
                      {party.venue_id && (
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => onJumpToVenueOnMap(party.venue_id!)}
                        >
                          Xem Map
                        </button>
                      )}
                      {party.venue_lat && party.venue_lng && (
                        <a
                          href={buildGoogleMapsDirectionsUrl(party.venue_lat, party.venue_lng)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn btn-maps btn-sm"
                        >
                          <Navigation size={12} />
                          Google Maps
                          <ExternalLink size={11} />
                        </a>
                      )}
                    </div>
                  </div>
                )}

                {party.note && (
                  <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                    {party.note}
                  </p>
                )}

                {/* Member Slots with Linked Game IGNs */}
                <div className="lfg-slots-row">
                  {party.members.map((m) => (
                    <div key={m.user_id} className="lfg-member-row">
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                        <span className={`avatar-badge tone-${m.avatar_tone}`} style={{ width: 26, height: 26, fontSize: '0.7rem' }}>
                          {m.avatar_initials}
                        </span>
                        <div>
                          <div>
                            <strong>{m.display_name}</strong>{' '}
                            <span style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>
                              ({m.selected_role})
                            </span>
                          </div>
                          {m.ign_for_game ? (
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
                              <span className="mono" style={{ fontSize: '0.75rem', color: 'hsl(199 90% 72%)' }}>
                                {m.ign_for_game}
                              </span>
                              {m.rank_for_game && (
                                <span style={{ fontSize: '0.73rem', color: 'var(--text-secondary)' }}>
                                  · {m.rank_for_game}
                                </span>
                              )}
                              {m.verification_tier && (
                                <AccountTierBadge tier={m.verification_tier} />
                              )}
                            </div>
                          ) : (
                            <span style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>
                              @{m.username}
                            </span>
                          )}
                        </div>
                      </div>

                      {m.ign_for_game && (
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          title="Copy IGN để kết bạn trong game"
                          onClick={() => handleCopyIgn(m.ign_for_game!)}
                        >
                          <Copy size={12} />
                        </button>
                      )}
                    </div>
                  ))}

                  {Array.from({ length: emptyCount }).map((_, idx) => (
                    <div key={idx} className="lfg-empty-slot">
                      <span>
                        Còn trống · Cần: {party.roles_needed[idx] || 'Mọi vị trí (Flex)'}
                      </span>
                      <span className="mono">Slot mở</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Actions */}
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                {!isMember && emptyCount > 0 ? (
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    style={{ flex: 1 }}
                    onClick={() => handleJoinParty(party)}
                  >
                    <UserPlus size={14} />
                    Xin Vào Team Ngay
                  </button>
                ) : (
                  <span
                    className="v-badge v-badge-emerald"
                    style={{ flex: 1, justifyContent: 'center', padding: '0.45rem' }}
                  >
                    {isMember ? 'Bạn đang trong đội hình này' : 'Đã đủ đội hình'}
                  </span>
                )}

                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => handleOpenChat(party)}
                >
                  <MessageSquare size={14} />
                  Chat Hẹn ({party.message_count})
                </button>
              </div>
            </article>
          );
        })}
      </div>

      {/* Party Chat Modal */}
      {activeChatParty && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <h2>Phòng Chat: {activeChatParty.title}</h2>
                <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                  {activeChatParty.is_offline_lan && activeChatParty.venue_name
                    ? `Điểm hẹn Offline: ${activeChatParty.venue_name}`
                    : 'Kèo Online — Copy IGN để mời vào sảnh'}
                </p>
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setActiveChatParty(null)}
              >
                <X size={16} />
              </button>
            </div>

            <div
              style={{
                background: 'var(--bg-input)',
                borderRadius: '10px',
                padding: '0.85rem',
                minHeight: '220px',
                maxHeight: '340px',
                overflowY: 'auto',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.6rem',
              }}
            >
              {loadingChat ? (
                <p style={{ color: 'var(--text-muted)' }}>Đang tải tin nhắn...</p>
              ) : chatMessages.length === 0 ? (
                <p style={{ color: 'var(--text-muted)' }}>Chưa có tin nhắn nào.</p>
              ) : (
                chatMessages.map((msg) => (
                  <div
                    key={msg.id}
                    style={{
                      display: 'flex',
                      gap: '0.55rem',
                      alignItems: 'flex-start',
                    }}
                  >
                    <span className={`avatar-badge tone-${msg.avatar_tone}`}>
                      {msg.avatar_initials}
                    </span>
                    <div
                      style={{
                        background: 'rgba(255,255,255,0.045)',
                        padding: '0.5rem 0.75rem',
                        borderRadius: '8px',
                        flex: 1,
                      }}
                    >
                      <div style={{ fontSize: '0.78rem', marginBottom: '0.15rem' }}>
                        <strong>{msg.display_name}</strong>{' '}
                        <span style={{ color: 'var(--text-muted)' }}>@{msg.username}</span>
                      </div>
                      <p style={{ fontSize: '0.86rem' }}>{msg.content}</p>
                    </div>
                  </div>
                ))
              )}
            </div>

            <form
              onSubmit={handleSendChat}
              style={{ display: 'flex', gap: '0.5rem' }}
            >
              <input
                type="text"
                className="input-control"
                style={{ flex: 1 }}
                placeholder="Nhắn số máy đang ngồi, mật khẩu phòng, hoặc hẹn giờ gửi xe..."
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
              />
              <button type="submit" className="btn btn-primary">
                <Send size={15} />
                Gửi
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Create LFG Party Modal */}
      {showCreateModal && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <form className="modal-card" onSubmit={handleCreateParty}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2>Mở Phòng Tuyển Đồng Đội (PC &amp; Mobile)</h2>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setShowCreateModal(false)}
              >
                <X size={16} />
              </button>
            </div>

            <div className="form-field">
              <label htmlFor="lfg-title-input">Tiêu đề phòng hẹn *</label>
              <input
                id="lfg-title-input"
                required
                className="input-control"
                placeholder="VD: Tìm 2 bạn bắn Valorant hoặc Liên Quân tối nay"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>

            <div className="form-grid-2">
              <div className="form-field">
                <label htmlFor="lfg-game-select">Tựa game (PC / Mobile)</label>
                <select
                  id="lfg-game-select"
                  className="select-control"
                  value={gameSlug}
                  onChange={(e) => setGameSlug(e.target.value)}
                >
                  {games.map((g) => (
                    <option key={g.slug} value={g.slug}>
                      [{g.platform}] {g.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-field">
                <label htmlFor="lfg-slots-input">Tổng số người cần lập đội</label>
                <select
                  id="lfg-slots-input"
                  className="select-control"
                  value={maxSlots}
                  onChange={(e) => setMaxSlots(Number(e.target.value))}
                >
                  <option value={2}>Duo (2 người)</option>
                  <option value={3}>Trio (3 người)</option>
                  <option value={4}>Squad (4 người - PUBG / Free Fire)</option>
                  <option value={5}>Full Team 5v5 (MOBA / FPS)</option>
                </select>
              </div>
            </div>

            <div className="form-grid-2">
              <div className="form-field">
                <label htmlFor="lfg-rank-input">Yêu cầu bậc Rank</label>
                <input
                  id="lfg-rank-input"
                  className="input-control"
                  value={rankReq}
                  onChange={(e) => setRankReq(e.target.value)}
                />
              </div>

              <div className="form-field">
                <label htmlFor="lfg-schedule-input">Thời gian hẹn</label>
                <input
                  id="lfg-schedule-input"
                  className="input-control"
                  value={scheduledLabel}
                  onChange={(e) => setScheduledLabel(e.target.value)}
                />
              </div>
            </div>

            <div className="form-field">
              <label>Hình thức gặp mặt</label>
              <div className="city-pill-group" style={{ width: 'fit-content' }}>
                <button
                  type="button"
                  className={`city-btn ${isOfflineLan ? 'active' : ''}`}
                  onClick={() => setIsOfflineLan(true)}
                >
                  Hẹn Offline tại Quán Nét / CyberMap
                </button>
                <button
                  type="button"
                  className={`city-btn ${!isOfflineLan ? 'active' : ''}`}
                  onClick={() => setIsOfflineLan(false)}
                >
                  Chơi Online Từ Xa
                </button>
              </div>
            </div>

            {isOfflineLan && (
              <div className="form-field">
                <label htmlFor="lfg-venue-select">Chọn điểm hẹn phòng máy trên CyberMap</label>
                <select
                  id="lfg-venue-select"
                  className="select-control"
                  value={venueId}
                  onChange={(e) => setVenueId(e.target.value)}
                >
                  {venues.map((v) => (
                    <option key={v.id} value={v.id}>
                      [{v.city_code}] {v.name} —{' '}
                      {v.min_price_vnd > 0 ? `${formatVnd(v.min_price_vnd)}/h` : 'Chưa rõ giá'} (
                      {v.verification_status === 'official_partner'
                        ? 'Tích Vàng'
                        : v.verification_status === 'community_verified'
                          ? 'Tích Xanh'
                          : 'Chờ duyệt'}
                      )
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="form-grid-2">
              <div className="form-field">
                <label htmlFor="lfg-host-role">Vị trí của bạn</label>
                <input
                  id="lfg-host-role"
                  className="input-control"
                  value={hostRole}
                  onChange={(e) => setHostRole(e.target.value)}
                />
              </div>
              <div className="form-field" style={{ justifyContent: 'flex-end' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={micRequired}
                    onChange={(e) => setMicRequired(e.target.checked)}
                  />
                  Yêu cầu bật Mic giao tiếp
                </label>
              </div>
            </div>

            <div className="form-field">
              <label htmlFor="lfg-note-input">Ghi chú thêm cho đồng đội</label>
              <textarea
                id="lfg-note-input"
                rows={2}
                className="textarea-control"
                placeholder="VD: Đã đặt trước dãy máy VIP không khói thuốc hoặc ngồi bàn Sofa góc phải..."
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem' }}>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => setShowCreateModal(false)}
              >
                Đóng
              </button>
              <button
                type="submit"
                id="btn-submit-lfg-party"
                className="btn btn-primary"
                disabled={submittingParty}
              >
                Đăng Phòng Tuyển Team
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}

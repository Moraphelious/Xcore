import { useEffect, useMemo, useState } from 'react';
import {
  CalendarClock,
  Check,
  Flame,
  Lock,
  MapPin,
  Mic,
  Search,
  ShieldCheck,
  Sparkles,
  X,
  Zap,
} from 'lucide-react';
import { formatDistanceMeters, formatVnd, haversineMeters, xcoreApi } from '../api/client';
import type {
  CyberVenue,
  CyberVenuePin,
  GameCatalogItem,
  GamerProfile,
} from '../types/xcore';
import { VenueVerificationBadge } from './VerifiedBadge';

interface QuickCreateLfgModalProps {
  open: boolean;
  games: GameCatalogItem[];
  venues: CyberVenuePin[];
  currentGamer: GamerProfile | null;
  userCoords: { lat: number; lng: number } | null;
  initialGameSlug?: string;
  preselectedVenue?: CyberVenue | null;
  onClose: () => void;
  onCreated: (partyId: string) => Promise<void>;
  onNotify: (msg: string, tone?: 'default' | 'blue-tick' | 'error') => void;
}

type SchedulePreset = 'instant' | '20:00' | '21:00' | '22:00' | 'custom';

function defaultSlotsForGame(slug: string): number {
  if (slug.includes('pubg') || slug.includes('free-fire')) return 4;
  if (slug.includes('apex')) return 3;
  if (slug.includes('tft') || slug.includes('dau-truong')) return 2;
  return 5;
}

function computePresetTimestamp(hour: number, minute = 0): { iso: string; label: string } {
  const now = new Date();
  const target = new Date(now);
  target.setHours(hour, minute, 0, 0);
  let dayPrefix = 'Tối nay';
  if (target.getTime() <= now.getTime() + 10 * 60 * 1000) {
    target.setDate(target.getDate() + 1);
    dayPrefix = 'Tối mai';
  }
  const hh = String(hour).padStart(2, '0');
  const mm = String(minute).padStart(2, '0');
  return {
    iso: target.toISOString(),
    label: `${dayPrefix} ${hh}:${mm}`,
  };
}

function formatCustomDateTime(dtLocal: string): { iso: string; label: string } {
  const d = new Date(dtLocal);
  if (Number.isNaN(d.getTime())) {
    return { iso: new Date(Date.now() + 2 * 3600 * 1000).toISOString(), label: 'Hẹn giờ' };
  }
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const mo = String(d.getMonth() + 1).padStart(2, '0');
  return {
    iso: d.toISOString(),
    label: `${hh}:${mm} (${dd}/${mo})`,
  };
}

export function QuickCreateLfgModal({
  open,
  games,
  venues,
  currentGamer,
  userCoords,
  initialGameSlug,
  preselectedVenue,
  onClose,
  onCreated,
  onNotify,
}: QuickCreateLfgModalProps) {
  const linkedMap = useMemo(() => {
    const map = new Map<string, { ign: string; rank: string; role: string }>();
    for (const acc of currentGamer?.linked_accounts || []) {
      if (!map.has(acc.game_slug)) {
        map.set(acc.game_slug, {
          ign: acc.ign_display,
          rank: acc.current_rank,
          role: acc.main_role,
        });
      }
    }
    return map;
  }, [currentGamer]);

  // Prioritize games linked in gamer's profile
  const sortedGames = useMemo(() => {
    return [...games].sort((a, b) => {
      const aLinked = linkedMap.has(a.slug) ? 0 : 1;
      const bLinked = linkedMap.has(b.slug) ? 0 : 1;
      if (aLinked !== bLinked) return aLinked - bLinked;
      return a.name.localeCompare(b.name);
    });
  }, [games, linkedMap]);

  const defaultGame = useMemo(() => {
    if (preselectedVenue?.supported_games?.[0]) return preselectedVenue.supported_games[0];
    if (initialGameSlug && initialGameSlug !== 'ALL') return initialGameSlug;
    if (sortedGames[0]?.slug) return sortedGames[0].slug;
    return 'valorant';
  }, [initialGameSlug, preselectedVenue, sortedGames]);

  const [gameSlug, setGameSlug] = useState(defaultGame);
  const [maxSlots, setMaxSlots] = useState(() => defaultSlotsForGame(defaultGame));
  const [schedulePreset, setSchedulePreset] = useState<SchedulePreset>('20:00');
  const [customDateTime, setCustomDateTime] = useState('');

  const [isOfflineLan, setIsOfflineLan] = useState(true);
  const [venueId, setVenueId] = useState<string>('');
  const [venueQuery, setVenueQuery] = useState('');
  const [showAllVenues, setShowAllVenues] = useState(false);

  const [seatInfo, setSeatInfo] = useState('');
  const [lobbyCode, setLobbyCode] = useState('');
  const [voiceLink, setVoiceLink] = useState('');

  const [hostRole, setHostRole] = useState('Flex');
  const [rolesNeeded, setRolesNeeded] = useState<string[]>([]);
  const [rankReq, setRankReq] = useState('Mọi bậc rank');
  const [joinPolicy, setJoinPolicy] = useState<'instant' | 'approval'>('instant');
  const [micRequired, setMicRequired] = useState(true);
  const [customTitle, setCustomTitle] = useState('');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Ranked nearest venues for Searchable Venue Picker
  const sortedVenues = useMemo(() => {
    const withDist = venues.map((v) => {
      let dist = v.user_distance_meters;
      if ((dist === null || dist === undefined) && userCoords) {
        dist = haversineMeters(userCoords.lat, userCoords.lng, v.lat, v.lng);
      }
      return { ...v, computedDist: dist };
    });

    withDist.sort((a, b) => {
      if (a.computedDist !== null && a.computedDist !== undefined && b.computedDist !== null && b.computedDist !== undefined) {
        return a.computedDist - b.computedDist;
      }
      if (a.computedDist !== null && a.computedDist !== undefined) return -1;
      if (b.computedDist !== null && b.computedDist !== undefined) return 1;
      return b.trust_score - a.trust_score;
    });
    return withDist;
  }, [venues, userCoords]);

  const filteredVenues = useMemo(() => {
    const q = venueQuery.trim().toLowerCase();
    if (!q) {
      return showAllVenues ? sortedVenues.slice(0, 30) : sortedVenues.slice(0, 4);
    }
    return sortedVenues
      .filter(
        (v) =>
          v.name.toLowerCase().includes(q) ||
          v.district_name.toLowerCase().includes(q) ||
          v.street_address.toLowerCase().includes(q) ||
          (v.area_alias || '').toLowerCase().includes(q)
      )
      .slice(0, 20);
  }, [sortedVenues, showAllVenues, venueQuery]);

  // Reset intelligent defaults when modal opens or preselectedVenue changes
  useEffect(() => {
    if (!open) return;
    const nextGame = defaultGame;
    setGameSlug(nextGame);
    setMaxSlots(defaultSlotsForGame(nextGame));

    const gameObj = games.find((g) => g.slug === nextGame);
    const linked = linkedMap.get(nextGame);
    setHostRole(linked?.role || gameObj?.roles_available?.[0] || 'Flex');
    setRolesNeeded(
      (gameObj?.roles_available || ['Flex'])
        .filter((r) => r !== (linked?.role || gameObj?.roles_available?.[0]))
        .slice(0, 2)
    );
    setRankReq(linked?.rank || 'Mọi bậc rank');

    if (preselectedVenue) {
      setIsOfflineLan(true);
      setVenueId(preselectedVenue.id);
      setVenueQuery('');
      setNote(
        preselectedVenue.min_price_vnd > 0
          ? `Tập trung tại ${preselectedVenue.name} (${preselectedVenue.district_name}), giá từ ${formatVnd(preselectedVenue.min_price_vnd)}/h.`
          : `Tập trung tại ${preselectedVenue.name} (${preselectedVenue.district_name}).`
      );
    } else if (sortedVenues[0]) {
      setVenueId(sortedVenues[0].id);
      setNote('');
    }
    setCustomTitle('');
    setSeatInfo('');
    setLobbyCode('');
    setVoiceLink('');
  }, [open, preselectedVenue, defaultGame]); // intentionally run on open/preselect

  const selectedGameObj = useMemo(
    () => games.find((g) => g.slug === gameSlug) || sortedGames[0],
    [games, gameSlug, sortedGames]
  );

  const selectedVenueObj = useMemo(
    () => sortedVenues.find((v) => v.id === venueId) || sortedVenues[0] || null,
    [sortedVenues, venueId]
  );

  const handleChangeGame = (nextSlug: string) => {
    setGameSlug(nextSlug);
    setMaxSlots(defaultSlotsForGame(nextSlug));
    const gObj = games.find((g) => g.slug === nextSlug);
    const linked = linkedMap.get(nextSlug);
    const nextHostRole = linked?.role || gObj?.roles_available?.[0] || 'Flex';
    setHostRole(nextHostRole);
    setRolesNeeded(
      (gObj?.roles_available || ['Flex'])
        .filter((r) => r !== nextHostRole)
        .slice(0, 2)
    );
    if (linked?.rank) {
      setRankReq(linked.rank);
    }
  };

  const toggleNeededRole = (role: string) => {
    setRolesNeeded((prev) =>
      prev.includes(role) ? prev.filter((r) => r !== role) : [...prev, role].slice(0, 5)
    );
  };

  const scheduleComputed = useMemo(() => {
    if (schedulePreset === 'instant') {
      return {
        isInstantNow: true,
        scheduledAt: new Date().toISOString(),
        scheduledLabel: 'Chiến ngay (trong 15p)',
      };
    }
    if (schedulePreset === '20:00') {
      const p = computePresetTimestamp(20, 0);
      return { isInstantNow: false, scheduledAt: p.iso, scheduledLabel: p.label };
    }
    if (schedulePreset === '21:00') {
      const p = computePresetTimestamp(21, 0);
      return { isInstantNow: false, scheduledAt: p.iso, scheduledLabel: p.label };
    }
    if (schedulePreset === '22:00') {
      const p = computePresetTimestamp(22, 0);
      return { isInstantNow: false, scheduledAt: p.iso, scheduledLabel: p.label };
    }
    const p = formatCustomDateTime(customDateTime);
    return { isInstantNow: false, scheduledAt: p.iso, scheduledLabel: p.label };
  }, [schedulePreset, customDateTime]);

  const autoGeneratedTitle = useMemo(() => {
    const gName = selectedGameObj?.short_name || 'Team';
    const rolesPart =
      rolesNeeded.length > 0 ? ` · Cần ${rolesNeeded.slice(0, 2).join(', ')}` : '';
    const placePart =
      isOfflineLan && selectedVenueObj ? ` tại ${selectedVenueObj.name}` : ' (Online)';
    return `${gName} ${maxSlots} người${rolesPart}${placePart}`.slice(0, 120);
  }, [selectedGameObj, rolesNeeded, isOfflineLan, selectedVenueObj, maxSlots]);

  if (!open) return null;

  const availableRoles = selectedGameObj?.roles_available || ['Flex', 'IGL'];
  const linkedForCurrentGame = linkedMap.get(gameSlug);
  const rankPresets = [
    'Mọi bậc rank',
    ...(linkedForCurrentGame?.rank ? [linkedForCurrentGame.rank] : []),
    'Bạch Kim+',
    'Kim Cương - Cao Thủ',
    'Chiến Tướng / Immortal+',
  ].filter((val, idx, arr) => arr.indexOf(val) === idx);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentGamer) return;
    setSubmitting(true);
    try {
      const targetVenue = isOfflineLan ? selectedVenueObj : null;
      const cityCode = targetVenue?.city_code || currentGamer.city_code || 'HN';
      const finalTitle = customTitle.trim() || autoGeneratedTitle;

      const res = await xcoreApi.createLfgParty({
        hostId: currentGamer.id,
        title: finalTitle,
        gameSlug,
        modeLabel: isOfflineLan
          ? selectedGameObj?.platform === 'MOBILE'
            ? 'Mobile Cafe Offline'
            : `Offline Quán Nét`
          : 'Ranked Online',
        cityCode,
        isOfflineLan,
        venueId: isOfflineLan ? targetVenue?.id || null : null,
        maxSlots,
        rankRequirement: rankReq.trim() || 'Mọi bậc rank',
        rolesNeeded: rolesNeeded.length > 0 ? rolesNeeded : ['Flex'],
        micRequired,
        scheduledLabel: scheduleComputed.scheduledLabel,
        scheduledAt: scheduleComputed.scheduledAt,
        isInstantNow: scheduleComputed.isInstantNow,
        joinPolicy,
        lobbyCode: !isOfflineLan ? lobbyCode.trim() : '',
        voiceLink: !isOfflineLan ? voiceLink.trim() : '',
        seatInfo: isOfflineLan ? seatInfo.trim() : '',
        hostRole: hostRole.trim() || 'Host / Flex',
        note: note.trim(),
      });

      onNotify('Đã mở phòng tìm đồng đội thành công! Phòng đã hiển thị trên sảnh.', 'blue-tick');
      onClose();
      await onCreated(res.partyId);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Không thể mở phòng LFG.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="modal-backdrop add-venue-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Mở phòng tìm đồng đội nhanh"
    >
      <form className="modal-card quick-lfg-modal" onSubmit={handleSubmit}>
        {/* Header */}
        <div className="quick-lfg-header">
          <div>
            <h2>
              <Zap size={17} style={{ display: 'inline', marginRight: 6, color: 'var(--reui-primary)' }} />
              Mở Kèo Lập Team Nhanh (15 Giây)
            </h2>
            <p className="add-venue-subtitle">
              Chọn bằng nút bấm, tự gợi ý quán nét gần GPS &amp; tự sinh tiêu đề phòng.
            </p>
          </div>
          <button
            type="button"
            id="btn-close-create-lfg"
            className="btn btn-ghost btn-sm"
            onClick={onClose}
            aria-label="Đóng cửa sổ tạo phòng"
          >
            <X size={16} />
          </button>
        </div>

        {/* Scrollable 3-Group Body */}
        <div className="quick-lfg-body">
          {/* Group 1: Game + Slots + Timing */}
          <div className="quick-lfg-section">
            <div className="quick-lfg-section-head">
              <span className="quick-step-num">1</span>
              <strong>Chơi gì &amp; Khi nào?</strong>
            </div>

            <div className="form-field">
              <label>Tựa game (ưu tiên game bạn đã gắn IGN)</label>
              <div className="chip-scroll-row" style={{ paddingBottom: 2 }}>
                {sortedGames.map((g) => {
                  const hasIgn = linkedMap.has(g.slug);
                  return (
                    <button
                      key={g.slug}
                      type="button"
                      className={`filter-chip ${gameSlug === g.slug ? 'active' : ''}`}
                      onClick={() => handleChangeGame(g.slug)}
                    >
                      {hasIgn && <Sparkles size={11} />}
                      {g.short_name}
                      <span style={{ opacity: 0.72, fontSize: '0.68rem' }}>
                        {g.platform === 'MOBILE' ? 'MB' : g.platform}
                      </span>
                    </button>
                  );
                })}
              </div>
              {linkedForCurrentGame && (
                <div className="quick-linked-hint">
                  <Check size={12} />
                  Đã liên kết IGN <strong className="mono">{linkedForCurrentGame.ign}</strong> ·{' '}
                  {linkedForCurrentGame.rank} ({linkedForCurrentGame.role})
                </div>
              )}
            </div>

            <div className="form-grid-2">
              <div className="form-field">
                <label>Tổng số người trong team</label>
                <div className="chip-toggle-grid">
                  {[
                    { val: 2, lbl: 'Duo (2)' },
                    { val: 3, lbl: 'Trio (3)' },
                    { val: 4, lbl: 'Squad (4)' },
                    { val: 5, lbl: '5v5 (5)' },
                  ].map((s) => (
                    <button
                      key={s.val}
                      type="button"
                      className={`chip-toggle ${maxSlots === s.val ? 'active' : ''}`}
                      onClick={() => setMaxSlots(s.val)}
                    >
                      {s.lbl}
                    </button>
                  ))}
                </div>
              </div>

              <div className="form-field">
                <label>Giờ xuất phát</label>
                <div className="chip-toggle-grid">
                  <button
                    type="button"
                    className={`chip-toggle ${schedulePreset === 'instant' ? 'active' : ''}`}
                    onClick={() => setSchedulePreset('instant')}
                  >
                    <Flame size={11} style={{ display: 'inline', marginRight: 3 }} />
                    Chiến ngay
                  </button>
                  <button
                    type="button"
                    className={`chip-toggle ${schedulePreset === '20:00' ? 'active' : ''}`}
                    onClick={() => setSchedulePreset('20:00')}
                  >
                    20:00
                  </button>
                  <button
                    type="button"
                    className={`chip-toggle ${schedulePreset === '21:00' ? 'active' : ''}`}
                    onClick={() => setSchedulePreset('21:00')}
                  >
                    21:00
                  </button>
                  <button
                    type="button"
                    className={`chip-toggle ${schedulePreset === '22:00' ? 'active' : ''}`}
                    onClick={() => setSchedulePreset('22:00')}
                  >
                    22:00
                  </button>
                  <button
                    type="button"
                    className={`chip-toggle ${schedulePreset === 'custom' ? 'active' : ''}`}
                    onClick={() => setSchedulePreset('custom')}
                  >
                    <CalendarClock size={11} style={{ display: 'inline', marginRight: 3 }} />
                    Giờ khác
                  </button>
                </div>
                {schedulePreset === 'custom' && (
                  <input
                    type="datetime-local"
                    className="input-control"
                    style={{ marginTop: 6 }}
                    value={customDateTime}
                    onChange={(e) => setCustomDateTime(e.target.value)}
                    required
                  />
                )}
              </div>
            </div>
          </div>

          {/* Group 2: Offline Venue Search vs Online Secret Info */}
          <div className="quick-lfg-section">
            <div className="quick-lfg-section-head">
              <span className="quick-step-num">2</span>
              <strong>Chơi ở đâu?</strong>
            </div>

            <div className="city-pill-group" style={{ width: 'fit-content' }}>
              <button
                type="button"
                id="btn-lfg-mode-offline"
                className={`city-btn ${isOfflineLan ? 'active' : ''}`}
                onClick={() => setIsOfflineLan(true)}
              >
                🏢 Offline tại Quán Nét / Cafe
              </button>
              <button
                type="button"
                id="btn-lfg-mode-online"
                className={`city-btn ${!isOfflineLan ? 'active' : ''}`}
                onClick={() => setIsOfflineLan(false)}
              >
                🏠 Chơi Online Từ Xa
              </button>
            </div>

            {isOfflineLan ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                <div className="smart-geo-input-row">
                  <Search size={14} className="reui-muted-icon" />
                  <input
                    id="lfg-venue-search-input"
                    type="text"
                    className="smart-geo-input"
                    placeholder={`Tìm trong ${venues.length} quán nét theo tên, quận, ngõ phố...`}
                    value={venueQuery}
                    onChange={(e) => setVenueQuery(e.target.value)}
                  />
                  {venueQuery && (
                    <button
                      type="button"
                      className="btn btn-ghost btn-xs"
                      onClick={() => setVenueQuery('')}
                    >
                      Xóa
                    </button>
                  )}
                </div>

                {selectedVenueObj && (
                  <div className="quick-selected-venue-box">
                    <div style={{ minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
                        <MapPin size={13} color="var(--reui-primary)" />
                        <strong>Đã chọn: {selectedVenueObj.name}</strong>
                        <VenueVerificationBadge status={selectedVenueObj.verification_status} compact />
                      </div>
                      <div style={{ fontSize: '0.73rem', color: 'var(--text-secondary)' }}>
                        {selectedVenueObj.district_name} · {selectedVenueObj.street_address} ·{' '}
                        {selectedVenueObj.min_price_vnd > 0
                          ? `${formatVnd(selectedVenueObj.min_price_vnd)}/h`
                          : 'Chưa rõ giá'}
                        {selectedVenueObj.computedDist !== null &&
                        selectedVenueObj.computedDist !== undefined
                          ? ` · Cách ${formatDistanceMeters(selectedVenueObj.computedDist)}`
                          : ''}
                      </div>
                    </div>
                  </div>
                )}

                <div className="quick-venue-results">
                  {filteredVenues.map((v) => {
                    const active = v.id === selectedVenueObj?.id;
                    return (
                      <button
                        key={v.id}
                        type="button"
                        className={`quick-venue-item ${active ? 'active' : ''}`}
                        onClick={() => setVenueId(v.id)}
                      >
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <div className="quick-venue-item-name">{v.name}</div>
                          <div className="quick-venue-item-sub">
                            {v.district_name} · {v.street_address} ·{' '}
                            {v.min_price_vnd > 0 ? `${formatVnd(v.min_price_vnd)}/h` : 'Chưa rõ giá'}
                          </div>
                        </div>
                        {v.computedDist !== null && v.computedDist !== undefined && (
                          <span className="distance-pill mono">
                            {formatDistanceMeters(v.computedDist)}
                          </span>
                        )}
                      </button>
                    );
                  })}
                  {!venueQuery.trim() && sortedVenues.length > 4 && (
                    <button
                      type="button"
                      className="manual-coords-link"
                      onClick={() => setShowAllVenues((prev) => !prev)}
                    >
                      {showAllVenues
                        ? 'Thu gọn danh sách quán'
                        : `Xem thêm quán khác (hiện đang gợi ý ${filteredVenues.length}/${sortedVenues.length} quán gần nhất)`}
                    </button>
                  )}
                </div>

                <div className="form-field">
                  <label htmlFor="lfg-seat-input">Vị trí dãy máy / bàn ngồi (tùy chọn)</label>
                  <input
                    id="lfg-seat-input"
                    className="input-control"
                    placeholder="VD: Dãy B12–B16 không khói thuốc, hoặc Bàn Sofa góc phải"
                    value={seatInfo}
                    onChange={(e) => setSeatInfo(e.target.value)}
                  />
                </div>
              </div>
            ) : (
              <div className="form-grid-2">
                <div className="form-field">
                  <label htmlFor="lfg-lobby-code-input">
                    <Lock size={11} style={{ display: 'inline', marginRight: 4 }} />
                    Mã phòng game (chỉ thành viên thấy)
                  </label>
                  <input
                    id="lfg-lobby-code-input"
                    className="input-control mono"
                    placeholder="VD: VAL-9942 hoặc ID phòng"
                    value={lobbyCode}
                    onChange={(e) => setLobbyCode(e.target.value)}
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="lfg-voice-input">
                    <Lock size={11} style={{ display: 'inline', marginRight: 4 }} />
                    Link Discord / Voice Room (tùy chọn)
                  </label>
                  <input
                    id="lfg-voice-input"
                    className="input-control"
                    placeholder="https://discord.gg/..."
                    value={voiceLink}
                    onChange={(e) => setVoiceLink(e.target.value)}
                  />
                </div>
              </div>
            )}
          </div>

          {/* Group 3: Roles, Rank, Join Policy & Optional Title */}
          <div className="quick-lfg-section">
            <div className="quick-lfg-section-head">
              <span className="quick-step-num">3</span>
              <strong>Tuyển vị trí &amp; Quy tắc phòng</strong>
            </div>

            <div className="form-grid-2">
              <div className="form-field">
                <label>Vị trí của bạn (Host)</label>
                <div className="chip-toggle-grid">
                  {availableRoles.map((r) => (
                    <button
                      key={r}
                      type="button"
                      className={`chip-toggle ${hostRole === r ? 'active' : ''}`}
                      onClick={() => setHostRole(r)}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>

              <div className="form-field">
                <label>Vị trí đang thiếu (chọn nhiều)</label>
                <div className="chip-toggle-grid">
                  {availableRoles.map((r) => (
                    <button
                      key={r}
                      type="button"
                      className={`chip-toggle ${rolesNeeded.includes(r) ? 'active' : ''}`}
                      onClick={() => toggleNeededRole(r)}
                    >
                      {rolesNeeded.includes(r) ? `✓ ${r}` : r}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="form-grid-2">
              <div className="form-field">
                <label htmlFor="lfg-rank-input">Mức Rank yêu cầu</label>
                <div className="chip-toggle-grid" style={{ marginBottom: 4 }}>
                  {rankPresets.map((rp) => (
                    <button
                      key={rp}
                      type="button"
                      className={`chip-toggle ${rankReq === rp ? 'active' : ''}`}
                      onClick={() => setRankReq(rp)}
                    >
                      {rp}
                    </button>
                  ))}
                </div>
                <input
                  id="lfg-rank-input"
                  className="input-control"
                  value={rankReq}
                  onChange={(e) => setRankReq(e.target.value)}
                  placeholder="Hoặc nhập bậc rank cụ thể..."
                />
              </div>

              <div className="form-field">
                <label>Chế độ vào phòng &amp; Mic</label>
                <div className="chip-toggle-grid" style={{ marginBottom: 8 }}>
                  <button
                    type="button"
                    id="btn-policy-instant"
                    className={`chip-toggle ${joinPolicy === 'instant' ? 'active' : ''}`}
                    onClick={() => setJoinPolicy('instant')}
                  >
                    <Zap size={11} style={{ display: 'inline', marginRight: 3 }} />
                    Vào tự do (1 chạm)
                  </button>
                  <button
                    type="button"
                    id="btn-policy-approval"
                    className={`chip-toggle ${joinPolicy === 'approval' ? 'active' : ''}`}
                    onClick={() => setJoinPolicy('approval')}
                  >
                    <ShieldCheck size={11} style={{ display: 'inline', marginRight: 3 }} />
                    Chủ phòng duyệt
                  </button>
                </div>

                <label className="checkbox-inline-pill">
                  <input
                    type="checkbox"
                    checked={micRequired}
                    onChange={(e) => setMicRequired(e.target.checked)}
                  />
                  <Mic size={13} />
                  Yêu cầu bật Mic giao tiếp
                </label>
              </div>
            </div>

            <div className="form-field">
              <label htmlFor="lfg-title-input">
                Tiêu đề phòng (để trống sẽ tự động lấy tiêu đề gợi ý bên dưới)
              </label>
              <input
                id="lfg-title-input"
                className="input-control"
                placeholder={autoGeneratedTitle}
                value={customTitle}
                onChange={(e) => setCustomTitle(e.target.value)}
              />
            </div>

            <div className="form-field">
              <label htmlFor="lfg-note-input">Lời nhắn thêm (tùy chọn)</label>
              <textarea
                id="lfg-note-input"
                rows={2}
                className="textarea-control"
                placeholder="VD: Đánh vui vẻ không quạo, có mặt trước giờ đấu 10 phút nhé!"
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </div>
          </div>
        </div>

        {/* Sticky Footer */}
        <div className="add-venue-footer">
          <div className="add-venue-gps-badge" style={{ color: 'var(--text-secondary)' }}>
            Hẹn: <strong>{scheduleComputed.scheduledLabel}</strong> ·{' '}
            {joinPolicy === 'instant' ? 'Vào tự do' : 'Cần Host duyệt'}
          </div>
          <div className="add-venue-footer-actions">
            <button type="button" className="btn btn-ghost" onClick={onClose}>
              Hủy
            </button>
            <button
              type="submit"
              id="btn-submit-lfg-party"
              className="btn btn-primary"
              disabled={submitting}
            >
              {submitting ? 'Đang mở phòng...' : 'Đăng Phòng Tuyển Team'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}

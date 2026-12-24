import { useEffect, useMemo, useState } from 'react';
import {
  Filter,
  Flame,
  LocateFixed,
  MapPin,
  Mic,
  Plus,
  Search,
  Sparkles,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { formatDistanceMeters, haversineMeters, xcoreApi } from '../api/client';
import type {
  AdminRegion,
  CityCode,
  CyberVenue,
  CyberVenuePin,
  GameCatalogItem,
  GamerProfile,
  LfgParty,
} from '../types/xcore';
import { LfgPartyCard } from './LfgPartyCard';
import { QuickCreateLfgModal } from './QuickCreateLfgModal';
import { PartyRoomDrawer } from './PartyRoomDrawer';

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
  initialPartyId?: string | null;
  onClearInitialPartyId?: () => void;
  initialVenueFilterId?: string | null;
  onClearInitialVenueFilterId?: () => void;
  onJumpToVenueOnMap: (venueId: string) => void;
  onRequireAuth: (hint: string, mode?: 'login' | 'register') => void;
  onRefreshData: () => Promise<void>;
  onNotify: (msg: string, tone?: 'default' | 'blue-tick' | 'error') => void;
}

type LfgViewTab = 'explore' | 'mine' | 'nearby';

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
  initialPartyId = null,
  onClearInitialPartyId,
  initialVenueFilterId = null,
  onClearInitialVenueFilterId,
  onJumpToVenueOnMap,
  onRequireAuth,
  onRefreshData,
  onNotify,
}: LfgArenaViewProps) {
  const [viewTab, setViewTab] = useState<LfgViewTab>('explore');
  const [searchQuery, setSearchQuery] = useState('');
  const [platformFilter, setPlatformFilter] = useState<'ALL' | 'PC' | 'MOBILE'>('ALL');
  const [gameFilter, setGameFilter] = useState('ALL');
  const [modeFilter, setModeFilter] = useState<'ALL' | 'OFFLINE_LAN' | 'ONLINE'>('ALL');
  const [onlyOpenSlots, setOnlyOpenSlots] = useState(true);
  const [instantOnly, setInstantOnly] = useState(false);
  const [micOnly, setMicOnly] = useState(false);
  const [radiusKm, setRadiusKm] = useState<number>(0); // 0 = all
  const [venueFilterId, setVenueFilterId] = useState<string | null>(initialVenueFilterId);
  const [showMobileFilters, setShowMobileFilters] = useState(false);

  const [myParties, setMyParties] = useState<LfgParty[]>([]);
  const [loadingMine, setLoadingMine] = useState(false);

  // Create Modal & Party Room Drawer State
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [drawerPartyId, setDrawerPartyId] = useState<string | null>(null);
  const [drawerPartyFallback, setDrawerPartyFallback] = useState<LfgParty | null>(null);
  const [drawerInitialTab, setDrawerInitialTab] = useState<'roster' | 'chat'>('chat');

  // Role Picker Join Popover State
  const [joinTargetParty, setJoinTargetParty] = useState<LfgParty | null>(null);
  const [joinRole, setJoinRole] = useState('Flex');
  const [joinNote, setJoinNote] = useState('');
  const [quickIgn, setQuickIgn] = useState('');
  const [submittingJoin, setSubmittingJoin] = useState(false);

  useEffect(() => {
    if (externalOpenCreateTick > 0) {
      if (!currentGamer) {
        onRequireAuth('Đăng nhập tài khoản Xcore để mở kèo lập team!');
      } else {
        setShowCreateModal(true);
      }
    }
  }, [externalOpenCreateTick, currentGamer, onRequireAuth]);

  useEffect(() => {
    if (preselectedVenue) {
      setShowCreateModal(true);
    }
  }, [preselectedVenue]);

  useEffect(() => {
    if (initialVenueFilterId) {
      setVenueFilterId(initialVenueFilterId);
      setViewTab('explore');
      setOnlyOpenSlots(false);
    }
  }, [initialVenueFilterId]);

  // Handle deep-link ?tab=lfg&party=<uuid>
  useEffect(() => {
    if (!initialPartyId) return;
    let cancelled = false;
    const foundLocal = parties.find((p) => p.id === initialPartyId);
    if (foundLocal) {
      setDrawerPartyId(foundLocal.id);
      setDrawerPartyFallback(foundLocal);
      setDrawerInitialTab('roster');
      onClearInitialPartyId?.();
      return;
    }
    xcoreApi
      .getLfgParty(initialPartyId, userCoords)
      .then((res) => {
        if (cancelled) return;
        setDrawerPartyId(res.party.id);
        setDrawerPartyFallback(res.party);
        setDrawerInitialTab('roster');
      })
      .catch(() => {
        if (!cancelled) onNotify('Không tìm thấy phòng hẹn từ liên kết mời.', 'error');
      })
      .finally(() => {
        if (!cancelled) onClearInitialPartyId?.();
      });

    return () => {
      cancelled = true;
    };
  }, [initialPartyId, parties, userCoords, onClearInitialPartyId, onNotify]);

  // Load "Kèo của tôi" when user logs in or opens tab
  useEffect(() => {
    if (!currentGamer) {
      setMyParties([]);
      return;
    }
    let cancelled = false;
    if (viewTab === 'mine') setLoadingMine(true);
    xcoreApi
      .getLfgParties({
        mine: 'true',
        userId: currentGamer.id,
        ...(userCoords ? { lat: userCoords.lat, lng: userCoords.lng } : {}),
        sort: 'newest',
      })
      .then((res) => {
        if (!cancelled) setMyParties(res.parties);
      })
      .catch(() => undefined)
      .finally(() => {
        if (!cancelled) setLoadingMine(false);
      });
    return () => {
      cancelled = true;
    };
  }, [currentGamer, viewTab, parties, userCoords]);

  const linkedGameSlugs = useMemo(
    () => new Set((currentGamer?.linked_accounts || []).map((a) => a.game_slug)),
    [currentGamer]
  );

  // Put user's linked games first in the game pill bar
  const orderedGames = useMemo(() => {
    return [...games].sort((a, b) => {
      const aL = linkedGameSlugs.has(a.slug) ? 0 : 1;
      const bL = linkedGameSlugs.has(b.slug) ? 0 : 1;
      if (aL !== bL) return aL - bL;
      return a.name.localeCompare(b.name);
    });
  }, [games, linkedGameSlugs]);

  const sourceParties = viewTab === 'mine' ? myParties : parties;

  const partiesWithClientDist = useMemo(() => {
    return sourceParties.map((p) => {
      let dist = p.distance_meters;
      if ((dist === null || dist === undefined) && userCoords && p.venue_lat && p.venue_lng) {
        dist = haversineMeters(userCoords.lat, userCoords.lng, p.venue_lat, p.venue_lng);
      }
      return { ...p, distance_meters: dist };
    });
  }, [sourceParties, userCoords]);

  const filteredParties = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = partiesWithClientDist.filter((p) => {
      if (venueFilterId && p.venue_id !== venueFilterId) return false;

      if (viewTab === 'nearby') {
        if (!p.is_offline_lan) return false;
      }

      if (viewTab !== 'mine' && selectedCity !== 'ALL' && p.city_code !== selectedCity && !venueFilterId) {
        return false;
      }

      if (onlyOpenSlots && viewTab !== 'mine' && !venueFilterId) {
        const joinedCnt = p.members?.length || 0;
        if (!['open', 'ready_check'].includes(p.status) || joinedCnt >= p.max_slots) {
          return false;
        }
      }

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
      if (instantOnly && !p.is_instant_now) return false;
      if (micOnly && !p.mic_required) return false;

      if (radiusKm > 0) {
        if (p.distance_meters === null || p.distance_meters === undefined) return false;
        if (p.distance_meters > radiusKm * 1000) return false;
      }

      if (q) {
        const haystack = [
          p.title,
          p.game_name,
          p.game_short_name,
          p.venue_name,
          p.venue_district,
          p.rank_requirement,
          p.note,
          p.host_display_name,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      return true;
    });

    if (viewTab === 'nearby' || sortNearest) {
      return [...list].sort((a, b) => {
        const ad = a.distance_meters ?? Number.POSITIVE_INFINITY;
        const bd = b.distance_meters ?? Number.POSITIVE_INFINITY;
        if (ad !== bd) return ad - bd;
        return (b.is_instant_now ? 1 : 0) - (a.is_instant_now ? 1 : 0);
      });
    }

    return list;
  }, [
    partiesWithClientDist,
    venueFilterId,
    viewTab,
    selectedCity,
    onlyOpenSlots,
    platformFilter,
    gameFilter,
    modeFilter,
    instantOnly,
    micOnly,
    radiusKm,
    searchQuery,
    sortNearest,
  ]);

  const activeDrawerParty = useMemo(() => {
    if (!drawerPartyId) return null;
    return (
      partiesWithClientDist.find((p) => p.id === drawerPartyId) ||
      myParties.find((p) => p.id === drawerPartyId) ||
      drawerPartyFallback
    );
  }, [drawerPartyId, partiesWithClientDist, myParties, drawerPartyFallback]);

  const filteredVenueMeta = useMemo(() => {
    if (!venueFilterId) return null;
    return venues.find((v) => v.id === venueFilterId) || null;
  }, [venueFilterId, venues]);

  const handleCopyText = (text: string, label: string) => {
    navigator.clipboard?.writeText(text);
    onNotify(`Đã sao chép ${label} "${text}"!`);
  };

  const handleOpenCreateModal = () => {
    if (!currentGamer) {
      onRequireAuth('Đăng nhập hoặc đăng ký tài khoản Xcore để mở phòng tìm đồng đội!');
      return;
    }
    setShowCreateModal(true);
  };

  const handleOpenJoinPopover = (party: LfgParty) => {
    if (!currentGamer) {
      onRequireAuth('Vui lòng đăng nhập hoặc đăng ký nhanh để vào phòng LFG!');
      return;
    }
    const choices = party.roles_needed?.length
      ? party.roles_needed
      : party.game_roles_available || ['Flex'];
    setJoinRole(choices[0] || 'Flex');
    setJoinNote('');
    setQuickIgn('');
    setJoinTargetParty(party);
  };

  const handleConfirmJoin = async (confirmOverlap = false) => {
    if (!joinTargetParty || !currentGamer) return;
    setSubmittingJoin(true);
    try {
      const target = joinTargetParty;
      const hasLinked = (currentGamer.linked_accounts || []).some(
        (a) => a.game_slug === target.game_slug
      );
      const res = await xcoreApi.joinLfgParty(target.id, {
        userId: currentGamer.id,
        selectedRole: joinRole,
        joinNote: joinNote.trim() || undefined,
        quickIgn: !hasLinked && quickIgn.trim() ? quickIgn.trim() : undefined,
        confirmOverlap,
      });

      setJoinTargetParty(null);
      await onRefreshData();

      if (res.pendingApproval) {
        onNotify('Đã gửi đơn xin vào phòng! Chủ phòng sẽ duyệt ngay.', 'blue-tick');
      } else {
        onNotify(
          res.linkedQuickAccount
            ? `Đã lưu IGN vào Hồ sơ & vào phòng "${target.title}" (${joinRole})!`
            : `Đã vào phòng "${target.title}" ở vị trí ${joinRole}!`,
          'blue-tick'
        );
      }

      // Open Party Room Drawer straight away so user sees Lobby Code / Seat Info / Chat!
      setDrawerPartyId(target.id);
      setDrawerPartyFallback(target);
      setDrawerInitialTab('chat');
    } catch (err: unknown) {
      const apiErr = err as { errorCode?: string; message?: string };
      if (apiErr?.errorCode === 'TIME_CONFLICT') {
        const ok = window.confirm(
          `${apiErr.message}\n\nBạn vẫn muốn tham gia kèo này chứ?`
        );
        if (ok) {
          await handleConfirmJoin(true);
          return;
        }
      } else {
        onNotify(
          err instanceof Error ? err.message : 'Không thể tham gia phòng.',
          'error'
        );
      }
    } finally {
      setSubmittingJoin(false);
    }
  };

  const handleResetFilters = () => {
    setSearchQuery('');
    setPlatformFilter('ALL');
    setGameFilter('ALL');
    setModeFilter('ALL');
    setOnlyOpenSlots(false);
    setInstantOnly(false);
    setMicOnly(false);
    setRadiusKm(0);
    setVenueFilterId(null);
    onClearInitialVenueFilterId?.();
  };

  const handleSwitchViewTab = (next: LfgViewTab) => {
    if (next === 'mine' && !currentGamer) {
      onRequireAuth('Đăng nhập để xem danh sách phòng bạn đã tạo hoặc tham gia!');
      return;
    }
    setViewTab(next);
    if (next === 'nearby') {
      setModeFilter('OFFLINE_LAN');
      if (!userCoords) {
        void onUpdateGpsLocation();
      }
      if (!sortNearest) {
        onToggleSortNearest(true);
      }
      if (radiusKm === 0) setRadiusKm(5);
    } else if (next === 'explore' && viewTab === 'nearby') {
      setModeFilter('ALL');
      setRadiusKm(0);
    }
  };

  const joinTargetHasLinkedGame = useMemo(() => {
    if (!currentGamer || !joinTargetParty) return true;
    return (currentGamer.linked_accounts || []).some(
      (a) => a.game_slug === joinTargetParty.game_slug
    );
  }, [currentGamer, joinTargetParty]);

  const joinTargetRoles = useMemo(() => {
    if (!joinTargetParty) return ['Flex'];
    return Array.from(
      new Set([
        ...(joinTargetParty.roles_needed || []),
        ...(joinTargetParty.game_roles_available || []),
        'Flex',
      ])
    ).slice(0, 8);
  }, [joinTargetParty]);

  const myOpenBadgeCount = myParties.filter((p) =>
    ['open', 'full', 'ready_check', 'in_progress'].includes(p.status)
  ).length;

  return (
    <section aria-labelledby="lfg-heading" className="lfg-arena-root">
      {/* Compact Header */}
      <div className="page-header-row">
        <div>
          <h1 id="lfg-heading">Sảnh Lập Team &amp; Hẹn Kèo</h1>
          <p className="page-lead">
            Quét nhanh vị trí trống, IGN thật &amp; khoảng cách GPS — mở kèo trong{' '}
            <strong>15 giây</strong> hoặc điểm danh có mặt tại quán nét.
          </p>
        </div>

        <button
          type="button"
          id="btn-open-create-lfg"
          className="btn btn-primary"
          onClick={handleOpenCreateModal}
        >
          <Plus size={16} />
          Mở Kèo Nhanh (15s)
        </button>
      </div>

      {/* High-level View Tabs: Explore / My Parties / Nearby Offline */}
      <div className="lfg-tabs-row">
        <div className="city-pill-group" role="tablist" aria-label="Chế độ xem sảnh LFG">
          <button
            type="button"
            role="tab"
            id="lfg-view-tab-explore"
            aria-selected={viewTab === 'explore'}
            className={`city-btn ${viewTab === 'explore' ? 'active' : ''}`}
            onClick={() => handleSwitchViewTab('explore')}
          >
            <Users size={13} style={{ display: 'inline', marginRight: 5 }} />
            Khám phá
          </button>
          <button
            type="button"
            role="tab"
            id="lfg-view-tab-mine"
            aria-selected={viewTab === 'mine'}
            className={`city-btn ${viewTab === 'mine' ? 'active' : ''}`}
            onClick={() => handleSwitchViewTab('mine')}
          >
            Kèo của tôi
            {myOpenBadgeCount > 0 && (
              <span className="lfg-tab-badge">{myOpenBadgeCount}</span>
            )}
          </button>
          <button
            type="button"
            role="tab"
            id="lfg-view-tab-nearby"
            aria-selected={viewTab === 'nearby'}
            className={`city-btn ${viewTab === 'nearby' ? 'active' : ''}`}
            onClick={() => handleSwitchViewTab('nearby')}
          >
            <MapPin size={13} style={{ display: 'inline', marginRight: 4 }} />
            Offline Gần Tôi
          </button>
        </div>

        <div className="gps-lfg-controls">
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
            <span className="meta-chip mono hide-mobile" style={{ fontSize: '0.72rem' }}>
              GPS {userCoords.lat.toFixed(3)}, {userCoords.lng.toFixed(3)}
            </span>
          )}
        </div>
      </div>

      {/* Venue Filter Callout Banner (when jumped from CyberMap) */}
      {venueFilterId && (
        <div className="lfg-venue-filter-banner">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
            <MapPin size={15} color="var(--reui-primary)" />
            <span>
              Đang xem các kèo hẹn tại quán:{' '}
              <strong>{filteredVenueMeta?.name || 'Quán đã chọn'}</strong>
            </span>
          </div>
          <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-primary btn-xs"
              onClick={handleOpenCreateModal}
            >
              + Mở kèo tại quán này
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-xs"
              onClick={() => {
                setVenueFilterId(null);
                onClearInitialVenueFilterId?.();
              }}
            >
              Xem tất cả quán
            </button>
          </div>
        </div>
      )}

      {/* Search + Practical Filters + Game Pills */}
      <div className="surface-card lfg-filter-card">
        <div className="lfg-filter-top-row">
          <div className="search-input-wrap" style={{ minWidth: 200 }}>
            <Search size={15} />
            <input
              id="lfg-search-input"
              type="text"
              className="input-control"
              placeholder="Tìm tên quán, quận (Cầu Giấy, Q10...), game hoặc rank..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <button
            type="button"
            className="btn btn-secondary btn-sm show-mobile-flex"
            onClick={() => setShowMobileFilters((v) => !v)}
          >
            <Filter size={14} />
            {showMobileFilters ? 'Ẩn lọc' : 'Bộ lọc'}
          </button>

          <div className={`lfg-filter-controls ${showMobileFilters ? 'mobile-open' : ''}`}>
            <div className="city-pill-group" role="group" aria-label="Lọc nền tảng PC hoặc Mobile">
              <button
                type="button"
                className={`city-btn ${platformFilter === 'ALL' ? 'active' : ''}`}
                onClick={() => setPlatformFilter('ALL')}
              >
                PC + MB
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
              <option value="ALL">Online &amp; Quán Nét</option>
              <option value="OFFLINE_LAN">Offline Quán Nét</option>
              <option value="ONLINE">Online Từ Xa</option>
            </select>

            <button
              type="button"
              id="btn-filter-open-slots"
              className={`filter-chip ${onlyOpenSlots ? 'active' : ''}`}
              onClick={() => setOnlyOpenSlots((v) => !v)}
            >
              Còn slot
            </button>

            <button
              type="button"
              id="btn-filter-instant"
              className={`filter-chip ${instantOnly ? 'active' : ''}`}
              onClick={() => setInstantOnly((v) => !v)}
            >
              <Flame size={12} />
              Chiến ngay
            </button>

            <button
              type="button"
              id="btn-filter-mic"
              className={`filter-chip ${micOnly ? 'active' : ''}`}
              onClick={() => setMicOnly((v) => !v)}
            >
              <Mic size={12} />
              Mic On
            </button>

            {userCoords && (
              <select
                id="lfg-filter-radius"
                className="select-control"
                value={radiusKm}
                onChange={(e) => setRadiusKm(Number(e.target.value))}
                aria-label="Lọc bán kính GPS quanh bạn"
              >
                <option value={0}>Mọi khoảng cách</option>
                <option value={3}>Trong 3 km</option>
                <option value={5}>Trong 5 km</option>
                <option value={10}>Trong 10 km</option>
              </select>
            )}
          </div>
        </div>

        {/* Horizontal Game Filter Pills (user's linked games first!) */}
        <div className="chip-scroll-row" role="group" aria-label="Lọc nhanh theo tựa game">
          <button
            type="button"
            className={`filter-chip ${gameFilter === 'ALL' ? 'active' : ''}`}
            onClick={() => setGameFilter('ALL')}
          >
            Tất cả game ({games.length})
          </button>
          {orderedGames.map((g) => (
            <button
              key={g.slug}
              type="button"
              className={`filter-chip ${gameFilter === g.slug ? 'active' : ''}`}
              onClick={() => setGameFilter(g.slug)}
            >
              {linkedGameSlugs.has(g.slug) && <Sparkles size={11} />}
              {g.short_name}
            </button>
          ))}
        </div>
      </div>

      {/* Results Summary Strip */}
      <div className="lfg-summary-strip">
        <span>
          {loadingMine && viewTab === 'mine'
            ? 'Đang tải kèo của bạn...'
            : `Hiển thị ${filteredParties.length} phòng kèo`}
          {radiusKm > 0 && userCoords ? ` · Bán kính ≤ ${radiusKm} km` : ''}
        </span>
        {(searchQuery || gameFilter !== 'ALL' || platformFilter !== 'ALL' || modeFilter !== 'ALL' || instantOnly || micOnly || radiusKm > 0 || venueFilterId) && (
          <button type="button" className="btn btn-ghost btn-xs" onClick={handleResetFilters}>
            Xóa bộ lọc
          </button>
        )}
      </div>

      {/* Empty State vs Party Grid */}
      {filteredParties.length === 0 ? (
        <div className="surface-card lfg-empty-state">
          <Users size={30} color="var(--reui-fg-muted)" />
          <h3>
            {viewTab === 'mine'
              ? 'Bạn chưa tham gia hoặc mở phòng kèo nào gần đây'
              : 'Chưa có phòng kèo nào khớp bộ lọc hiện tại'}
          </h3>
          <p>
            {viewTab === 'mine'
              ? 'Hãy bấm "Mở Kèo Nhanh (15s)" để rủ anh em cùng rank hoặc ghé tab Khám phá để nhận slot ngay.'
              : 'Thử mở rộng bán kính tìm kiếm, tắt bớt bộ lọc, hoặc tự tạo một phòng mới chỉ trong 15 giây!'}
          </p>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', justifyContent: 'center' }}>
            <button type="button" className="btn btn-secondary btn-sm" onClick={handleResetFilters}>
              Xóa bộ lọc
            </button>
            <button type="button" className="btn btn-primary btn-sm" onClick={handleOpenCreateModal}>
              <Plus size={14} />
              Mở Kèo Ngay (15s)
            </button>
          </div>
        </div>
      ) : (
        <div className="lfg-grid">
          {filteredParties.map((party) => (
            <LfgPartyCard
              key={party.id}
              party={party}
              regions={regions}
              currentUserId={currentGamer?.id || null}
              onOpenJoinPopover={handleOpenJoinPopover}
              onOpenDrawer={(p, tab = 'chat') => {
                setDrawerPartyId(p.id);
                setDrawerPartyFallback(p);
                setDrawerInitialTab(tab);
              }}
              onJumpToVenueOnMap={onJumpToVenueOnMap}
              onCopyText={handleCopyText}
            />
          ))}
        </div>
      )}

      {/* Role-Picker Join Popover Modal */}
      {joinTargetParty && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Chọn vị trí vào team"
          onClick={(e) => {
            if (e.target === e.currentTarget) setJoinTargetParty(null);
          }}
        >
          <div className="modal-card" style={{ maxWidth: 460 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.5rem' }}>
              <div>
                <h2 style={{ fontSize: '1rem', margin: 0 }}>
                  <UserPlus size={16} style={{ display: 'inline', marginRight: 6, color: 'var(--reui-primary)' }} />
                  {joinTargetParty.join_policy === 'approval'
                    ? 'Gửi Đơn Xin Vào Team'
                    : 'Chọn Vị Trí & Vào Team'}
                </h2>
                <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: 4 }}>
                  {joinTargetParty.title}
                </p>
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setJoinTargetParty(null)}
              >
                <X size={16} />
              </button>
            </div>

            <div className="form-field">
              <label>Chọn vị trí (Role) bạn muốn đảm nhận *</label>
              <div className="chip-toggle-grid">
                {joinTargetRoles.map((r) => (
                  <button
                    key={r}
                    type="button"
                    className={`chip-toggle ${joinRole === r ? 'active' : ''}`}
                    onClick={() => setJoinRole(r)}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>

            {!joinTargetHasLinkedGame && (
              <div className="form-field">
                <label htmlFor="join-quick-ign-input">
                  Gắn nhanh IGN {joinTargetParty.game_short_name} (tùy chọn — tự lưu vào Hồ sơ)
                </label>
                <input
                  id="join-quick-ign-input"
                  type="text"
                  className="input-control mono"
                  placeholder={`Nhập IGN / UID ${joinTargetParty.game_short_name} để đồng đội dễ kết bạn`}
                  value={quickIgn}
                  onChange={(e) => setQuickIgn(e.target.value)}
                />
              </div>
            )}

            <div className="form-field">
              <label htmlFor="join-note-input">Lời nhắn ngắn (tùy chọn)</label>
              <input
                id="join-note-input"
                type="text"
                className="input-control"
                placeholder="VD: Đang ở gần quán, 10 phút nữa có mặt!"
                value={joinNote}
                onChange={(e) => setJoinNote(e.target.value)}
              />
            </div>

            {joinTargetParty.is_offline_lan && joinTargetParty.distance_meters !== null && joinTargetParty.distance_meters !== undefined && (
              <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)' }}>
                📍 Quán hẹn: <strong>{joinTargetParty.venue_name}</strong> (Cách bạn{' '}
                {formatDistanceMeters(joinTargetParty.distance_meters)})
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setJoinTargetParty(null)}
              >
                Hủy
              </button>
              <button
                type="button"
                id="btn-confirm-join-lfg"
                className="btn btn-primary btn-sm"
                disabled={submittingJoin}
                onClick={() => handleConfirmJoin(false)}
              >
                {submittingJoin
                  ? 'Đang xử lý...'
                  : joinTargetParty.join_policy === 'approval'
                    ? `Gửi đơn (${joinRole})`
                    : `Vào phòng ngay (${joinRole})`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Quick Create 15s LFG Modal */}
      <QuickCreateLfgModal
        open={showCreateModal}
        games={games}
        venues={venues}
        currentGamer={currentGamer}
        userCoords={userCoords}
        initialGameSlug={gameFilter !== 'ALL' ? gameFilter : undefined}
        preselectedVenue={preselectedVenue}
        onClose={() => {
          setShowCreateModal(false);
          if (preselectedVenue) onClearPreselectedVenue();
        }}
        onCreated={async (partyId) => {
          await onRefreshData();
          setDrawerPartyId(partyId);
          setDrawerInitialTab('chat');
        }}
        onNotify={onNotify}
      />

      {/* Party Room Drawer (Roster, Approvals, Live Chat, GPS Arrival Check-in, Feedback) */}
      <PartyRoomDrawer
        party={activeDrawerParty}
        initialTab={drawerInitialTab}
        regions={regions}
        currentGamer={currentGamer}
        userCoords={userCoords}
        onClose={() => {
          setDrawerPartyId(null);
          setDrawerPartyFallback(null);
        }}
        onPartyUpdated={async () => {
          await onRefreshData();
        }}
        onJumpToVenueOnMap={onJumpToVenueOnMap}
        onRequireAuth={onRequireAuth}
        onNotify={onNotify}
      />
    </section>
  );
}

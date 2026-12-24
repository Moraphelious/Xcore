import { Suspense, lazy, memo, useEffect, useMemo, useState } from 'react';
import {
  Cpu,
  ExternalLink,
  Flag,
  Flame,
  LocateFixed,
  MapPin,
  MessageSquare,
  Navigation,
  Plus,
  Search,
  SlidersHorizontal,
  Smartphone,
  Users,
  X,
} from 'lucide-react';
import {
  ALLEY_LABELS,
  SCALE_LABELS,
  buildGoogleMapsDirectionsUrl,
  formatDistanceMeters,
  formatVnd,
  xcoreApi,
} from '../api/client';
import cyberArenaImg from '../assets/cyber-arena.jpg';
import miniCyberImg from '../assets/mini-cyber.jpg';
import netCoImg from '../assets/net-co.jpg';

const MapLibreCyberMap = lazy(() =>
  import('./MapLibreCyberMap').then((m) => ({ default: m.MapLibreCyberMap }))
);
const AddVenueModal = lazy(() =>
  import('./AddVenueModal').then((m) => ({ default: m.AddVenueModal }))
);
import type {
  AdminRegion,
  CityCode,
  CyberVenue,
  CyberVenuePin,
  GameCatalogItem,
  GamerProfile,
  VerificationRules,
} from '../types/xcore';
import { VenueVerificationBadge } from './VerifiedBadge';

function resolveVenueImage(scale: string): string {
  if (scale === 'esports_arena') return cyberArenaImg;
  if (scale === 'mini_cyber') return miniCyberImg;
  return netCoImg;
}

interface CyberMapViewProps {
  pins: CyberVenuePin[];
  rules: VerificationRules;
  selectedCity: CityCode;
  onSelectCity: (city: CityCode) => void;
  regions: AdminRegion[];
  userCoords: { lat: number; lng: number } | null;
  onUpdateGpsLocation: () => Promise<void>;
  updatingGps: boolean;
  currentGamer: GamerProfile | null;
  games: GameCatalogItem[];
  externalOpenAddTick?: number;
  externalPendingOnlyTick?: number;
  externalSelectedVenueId?: string | null;
  onClearExternalSelectedVenue?: () => void;
  onRefreshData: () => Promise<void>;
  onCreateLfgAtVenue: (venue: CyberVenue) => void;
  onViewLfgAtVenue?: (venueId: string) => void;
  onViewPulseAtVenue?: (venueId: string) => void;
  onRequireAuth: (hint: string, mode?: 'login' | 'register') => void;
  onNotify: (msg: string, tone?: 'default' | 'blue-tick' | 'error') => void;
}

type GpsTestMode = 'sim_near' | 'browser_gps' | 'sim_far';
type DetailTab = 'overview' | 'specs' | 'verify';

export const CyberMapView = memo(function CyberMapView({
  pins,
  rules,
  selectedCity,
  onSelectCity,
  regions,
  userCoords,
  onUpdateGpsLocation,
  updatingGps,
  currentGamer,
  games,
  externalOpenAddTick = 0,
  externalPendingOnlyTick = 0,
  externalSelectedVenueId = null,
  onClearExternalSelectedVenue,
  onRefreshData,
  onCreateLfgAtVenue,
  onViewLfgAtVenue,
  onViewPulseAtVenue,
  onRequireAuth,
  onNotify,
}: CyberMapViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [pendingOnly, setPendingOnly] = useState(false);
  const [cheapOnly, setCheapOnly] = useState(false);
  const [is24hOnly, setIs24hOnly] = useState(false);
  const [mobileLoungeOnly, setMobileLoungeOnly] = useState(false);

  const [moreFilterOpen, setMoreFilterOpen] = useState(false);
  const [scaleFilter, setScaleFilter] = useState('ALL');
  const [alleyFilter, setAlleyFilter] = useState('ALL');

  const [selectedPinId, setSelectedPinId] = useState<string | null>(null);
  const [detailTab, setDetailTab] = useState<DetailTab>('overview');
  const [venueDetailsCache, setVenueDetailsCache] = useState<Record<string, CyberVenue>>({});
  const [loadingDetail, setLoadingDetail] = useState(false);

  const [showAddModal, setShowAddModal] = useState(false);
  const [pickingMainMap, setPickingMainMap] = useState(false);
  const [pickedFromMainMap, setPickedFromMainMap] = useState<{
    lat: number;
    lng: number;
    seq: number;
  } | null>(null);

  // GPS Verification state
  const [gpsMode, setGpsMode] = useState<GpsTestMode>('browser_gps');
  const [verifyComment, setVerifyComment] = useState('');
  const [hasPhotoProof, setHasPhotoProof] = useState(true);
  const [submittingVerify, setSubmittingVerify] = useState(false);

  useEffect(() => {
    if (externalOpenAddTick > 0) {
      handleOpenAddModal();
    }
  }, [externalOpenAddTick]);

  useEffect(() => {
    if (externalPendingOnlyTick > 0) {
      setPendingOnly(true);
      setVerifiedOnly(false);
      setSelectedPinId(null);
    }
  }, [externalPendingOnlyTick]);

  useEffect(() => {
    if (externalSelectedVenueId) {
      setSelectedPinId(externalSelectedVenueId);
      setDetailTab('overview');
      onClearExternalSelectedVenue?.();
    }
  }, [externalSelectedVenueId, onClearExternalSelectedVenue]);

  // Lazy load full venue detail whenever a pin is selected
  useEffect(() => {
    if (!selectedPinId) return;
    let cancelled = false;
    setLoadingDetail(true);
    xcoreApi
      .getVenueDetail(selectedPinId, userCoords)
      .then((res) => {
        if (!cancelled) {
          setVenueDetailsCache((prev) => ({
            ...prev,
            [res.venue.id]: res.venue,
          }));
        }
      })
      .catch(() => undefined)
      .finally(() => {
        if (!cancelled) setLoadingDetail(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedPinId, userCoords?.lat, userCoords?.lng]);

  const activeRegion = useMemo(
    () => regions.find((r) => r.code === selectedCity) || null,
    [regions, selectedCity]
  );

  const filteredPins = useMemo(() => {
    const list = pins.filter((v) => {
      if (selectedCity !== 'ALL' && v.city_code !== selectedCity) return false;
      if (scaleFilter !== 'ALL' && v.venue_scale !== scaleFilter) return false;
      if (
        verifiedOnly &&
        v.verification_status !== 'community_verified' &&
        v.verification_status !== 'official_partner'
      ) {
        return false;
      }
      if (pendingOnly && v.verification_status !== 'pending_review') {
        return false;
      }
      if (alleyFilter !== 'ALL' && v.alley_access_type !== alleyFilter) {
        return false;
      }
      if (cheapOnly && (v.min_price_vnd <= 0 || v.min_price_vnd > 12000)) return false;
      if (is24hOnly && !v.is_24h) return false;
      if (mobileLoungeOnly && !v.has_mobile_wifi_lounge) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const hay =
          `${v.name} ${v.district_name} ${v.area_alias || ''} ${v.street_address}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (userCoords) {
      return [...list].sort((a, b) => {
        const da = a.user_distance_meters ?? Number.MAX_SAFE_INTEGER;
        const db = b.user_distance_meters ?? Number.MAX_SAFE_INTEGER;
        return da - db;
      });
    }
    return list;
  }, [
    pins,
    selectedCity,
    scaleFilter,
    verifiedOnly,
    pendingOnly,
    alleyFilter,
    cheapOnly,
    is24hOnly,
    mobileLoungeOnly,
    searchQuery,
    userCoords,
  ]);

  const selectedPin = useMemo(
    () => pins.find((v) => v.id === selectedPinId) || null,
    [pins, selectedPinId]
  );

  const selectedVenueDetail = useMemo<CyberVenue | null>(() => {
    if (!selectedPin) return null;
    if (venueDetailsCache[selectedPin.id]) {
      return {
        ...venueDetailsCache[selectedPin.id],
        user_distance_meters:
          selectedPin.user_distance_meters ?? venueDetailsCache[selectedPin.id].user_distance_meters,
      };
    }
    return {
      ...selectedPin,
      ward_name: '',
      alley_landmark_note: '',
      parking_note: 'Đang tải hướng dẫn gửi xe...',
      billing_software: 'Gcafe',
      amenities: [],
      supported_games: [],
      cover_image_url: resolveVenueImage(selectedPin.venue_scale),
      flag_count: 0,
      submitter_username: null,
      submitter_display_name: null,
      open_lfg_count: 0,
      zones: [],
      verifications: [],
    };
  }, [selectedPin, venueDetailsCache]);

  const handleSelectPin = (pin: CyberVenuePin) => {
    setSelectedPinId(pin.id);
    setDetailTab('overview');
  };

  const resolveUserCoordinates = async (
    targetVenue: CyberVenuePin
  ): Promise<{ lat: number | null; lng: number | null }> => {
    if (gpsMode === 'sim_near') {
      return {
        lat: targetVenue.lat + 0.00024,
        lng: targetVenue.lng + 0.00018,
      };
    }
    if (gpsMode === 'sim_far') {
      return {
        lat: targetVenue.lat + 0.0115,
        lng: targetVenue.lng + 0.0045,
      };
    }
    return new Promise((resolve) => {
      if (!navigator.geolocation) {
        resolve(userCoords || { lat: null, lng: null });
        return;
      }
      navigator.geolocation.getCurrentPosition(
        (pos) =>
          resolve({
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
          }),
        () => resolve(userCoords || { lat: null, lng: null }),
        { enableHighAccuracy: true, timeout: 6000 }
      );
    });
  };

  const handleVerifyAction = async (
    voteType: 'approve' | 'flag_closed',
    requireStrictGps: boolean
  ) => {
    if (!selectedVenueDetail) return;
    if (!currentGamer) {
      onRequireAuth('Vui lòng đăng nhập để Check-in GPS xác thực quán nét!');
      return;
    }
    setSubmittingVerify(true);
    try {
      const coords = await resolveUserCoordinates(selectedVenueDetail);
      const res = await xcoreApi.verifyVenue(selectedVenueDetail.id, {
        userId: currentGamer.id,
        voteType,
        userLat: coords.lat,
        userLng: coords.lng,
        requireStrictGps,
        hasPhotoProof,
        priceConfirmedVnd:
          selectedVenueDetail.min_price_vnd > 0
            ? selectedVenueDetail.min_price_vnd
            : undefined,
        comment:
          verifyComment.trim() ||
          (requireStrictGps
            ? `Đã check-in GPS thực tế tại ${selectedVenueDetail.name}, giá & cấu hình chuẩn!`
            : 'Xác nhận thông tin quán chính xác.'),
      });

      setVerifyComment('');
      // Re-fetch both pins and full detail
      await onRefreshData();
      const refreshedDetail = await xcoreApi
        .getVenueDetail(selectedVenueDetail.id, userCoords)
        .catch(() => null);
      if (refreshedDetail) {
        setVenueDetailsCache((prev) => ({
          ...prev,
          [refreshedDetail.venue.id]: refreshedDetail.venue,
        }));
      }

      if (res.outcome.justUnlockedBlueTick) {
        onNotify(
          `"${selectedVenueDetail.name}" đã đạt ${res.outcome.gpsCheckinCount}/${rules.MIN_GPS_CHECKINS} GPS Check-in thực tế và chính thức mở khóa TÍCH XANH!`,
          'blue-tick'
        );
      } else if (voteType === 'flag_closed') {
        onNotify('Đã ghi nhận báo cáo quán đóng cửa / sai thông tin.');
      } else {
        const distMsg =
          res.outcome.distanceMeters !== null
            ? ` (PostGIS: ${res.outcome.distanceMeters}m)`
            : '';
        onNotify(
          `Đã check-in (+${res.outcome.appliedScore}đ)${distMsg}. Hiện đạt ${res.outcome.gpsCheckinCount}/${rules.MIN_GPS_CHECKINS} GPS.`
        );
      }
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Không thể xác nhận địa điểm.',
        'error'
      );
    } finally {
      setSubmittingVerify(false);
    }
  };

  function handleOpenAddModal() {
    if (!currentGamer) {
      onRequireAuth('Đăng nhập để ghim quán nét / cybergame mới lên bản đồ Xcore!');
      return;
    }
    setPickingMainMap(false);
    setShowAddModal(true);
  }

  return (
    <section className="map-first-root" aria-label="CyberMap Vietnam">
      {/* Compact Zero-Clutter Filter Toolbar */}
      <div className="surface-card map-filter-strip">
        <div className="search-input-wrap" style={{ minWidth: 180 }}>
          <Search size={15} />
          <input
            id="cybermap-search-input"
            type="text"
            className="input-control"
            placeholder="Tìm tên quán, Cầu Giấy, Bách Khoa, ngõ..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        <select
          id="filter-region-select"
          aria-label="Khu vực tỉnh thành"
          className="select-control"
          value={selectedCity}
          onChange={(e) => onSelectCity(e.target.value)}
        >
          <option value="ALL">Tất cả 34 Tỉnh/TP</option>
          {regions.map((r) => (
            <option key={r.code} value={r.code}>
              {r.short_name}
              {r.has_curated_pack ? ' ★' : ''}
            </option>
          ))}
        </select>

        <div className="chip-scroll-row">
          <button
            type="button"
            className={`filter-chip ${verifiedOnly ? 'active' : ''}`}
            onClick={() => {
              setVerifiedOnly((v) => !v);
              setPendingOnly(false);
            }}
          >
            Tích Xanh ✓
          </button>
          <button
            type="button"
            className={`filter-chip ${pendingOnly ? 'active' : ''}`}
            onClick={() => {
              setPendingOnly((v) => !v);
              setVerifiedOnly(false);
            }}
          >
            Chờ GPS
          </button>
          <button
            type="button"
            className={`filter-chip ${cheapOnly ? 'active' : ''}`}
            onClick={() => setCheapOnly((v) => !v)}
          >
            ≤ 12k/h
          </button>
          <button
            type="button"
            className={`filter-chip ${is24hOnly ? 'active' : ''}`}
            onClick={() => setIs24hOnly((v) => !v)}
          >
            Mở 24/7
          </button>
          <button
            type="button"
            className={`filter-chip ${mobileLoungeOnly ? 'active' : ''}`}
            onClick={() => setMobileLoungeOnly((v) => !v)}
          >
            <Smartphone size={13} />
            Wi-Fi Mobile
          </button>

          <div style={{ position: 'relative' }}>
            <button
              type="button"
              className={`filter-chip ${
                scaleFilter !== 'ALL' || alleyFilter !== 'ALL' ? 'active' : ''
              }`}
              onClick={() => setMoreFilterOpen((v) => !v)}
            >
              <SlidersHorizontal size={13} />
              Lọc thêm
            </button>

            {moreFilterOpen && (
              <div className="more-filter-popover surface-card">
                <div className="form-field">
                  <label htmlFor="filter-scale-select">Quy mô phòng máy</label>
                  <select
                    id="filter-scale-select"
                    className="select-control"
                    value={scaleFilter}
                    onChange={(e) => setScaleFilter(e.target.value)}
                  >
                    <option value="ALL">Mọi quy mô</option>
                    <option value="esports_arena">Cybergame Lớn / Arena</option>
                    <option value="mini_cyber">Mini Cyber</option>
                    <option value="net_co">Nét Cỏ / Quán Quen</option>
                  </select>
                </div>
                <div className="form-field">
                  <label htmlFor="filter-alley-select">Đường vào ngõ / hẻm</label>
                  <select
                    id="filter-alley-select"
                    className="select-control"
                    value={alleyFilter}
                    onChange={(e) => setAlleyFilter(e.target.value)}
                  >
                    <option value="ALL">Mọi ngõ / mặt tiền</option>
                    <option value="mat_tien">Mặt tiền đường lớn</option>
                    <option value="ngo_oto">Ngõ ô tô vào được</option>
                    <option value="ngo_xe_may">Ngõ / Hẻm xe máy</option>
                    <option value="hem_sau">Hẻm / Kiệt sâu</option>
                  </select>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '0.35rem' }}>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => {
                      setScaleFilter('ALL');
                      setAlleyFilter('ALL');
                      setMoreFilterOpen(false);
                    }}
                  >
                    Đặt lại
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => setMoreFilterOpen(false)}
                  >
                    Xong
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        <button
          type="button"
          className="btn btn-secondary btn-sm hide-mobile"
          disabled={updatingGps}
          onClick={() => void onUpdateGpsLocation()}
        >
          <LocateFixed size={14} />
          {updatingGps ? 'Đang lấy GPS...' : userCoords ? 'Cập nhật GPS' : 'Tìm quanh tôi'}
        </button>

        <button
          type="button"
          id="btn-open-add-venue"
          className="btn btn-primary btn-sm"
          onClick={handleOpenAddModal}
        >
          <Plus size={15} />
          Ghim Quán Mới
        </button>
      </div>

      {/* Helpful banner when user is in a province without curated data pack yet */}
      {activeRegion && !activeRegion.has_curated_pack && filteredPins.length === 0 && (
        <div className="region-notice-banner">
          <div>
            <strong>{activeRegion.name}</strong> hiện chưa có dữ liệu phòng máy cộng đồng. Bạn có thể ghim quán đầu tiên tại địa phương hoặc xem gói dữ liệu chi tiết Hà Nội / TP.HCM / Đà Nẵng.
          </div>
          <div style={{ display: 'flex', gap: '0.45rem', flexShrink: 0 }}>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => onSelectCity('HN')}
            >
              Xem CyberMap Hà Nội
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={handleOpenAddModal}
            >
              Ghim quán đầu tiên
            </button>
          </div>
        </div>
      )}

      {/* Map-First Split Workspace: Left compact nearest list (desktop), Main OpenFreeMap Dark canvas */}
      <div className="map-first-grid">
        {/* Map Canvas FIRST on mobile DOM/visual order */}
        <div className="surface-card map-stage-wrap">
          <Suspense
            fallback={
              <div className="reui-map-skeleton">
                <span>Đang nạp bản đồ vector MapLibre Dark...</span>
              </div>
            }
          >
            <MapLibreCyberMap
              venues={filteredPins}
              selectedVenue={selectedPin}
              selectedCity={selectedCity}
              regions={regions}
              userCoords={userCoords}
              onSelectVenue={handleSelectPin}
              onRecenterGps={() => void onUpdateGpsLocation()}
              pickingMode={pickingMainMap}
              onPickLocation={(lat, lng) => {
                setPickedFromMainMap((prev) => ({
                  lat,
                  lng,
                  seq: (prev?.seq || 0) + 1,
                }));
                setPickingMainMap(false);
              }}
              onCancelPick={() => setPickingMainMap(false)}
            />
          </Suspense>
        </div>

        {/* Compact Nearest-First Venue Cards Column */}
        <aside className="venue-sidebar-list" aria-label="Danh sách quán nét gần bạn">
          <div className="venue-sidebar-head">
            <span>
              <strong>{filteredPins.length}</strong> quán{' '}
              {activeRegion ? `tại ${activeRegion.short_name}` : 'trên toàn quốc'}
            </span>
            <span style={{ fontSize: '0.75rem', color: 'hsl(158 72% 62%)' }}>
              {userCoords ? '• Xếp gần bạn nhất' : '• Bấm chọn xem chi tiết'}
            </span>
          </div>

          <div className="venue-cards-scroll">
            {filteredPins.length === 0 ? (
              <div className="surface-card" style={{ padding: '1.2rem', textAlign: 'center' }}>
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.86rem' }}>
                  Không có quán nào khớp bộ lọc hiện tại. Thử tắt bớt bộ lọc hoặc ghim quán mới nhé!
                </p>
              </div>
            ) : (
              filteredPins.map((venue) => (
                <article
                  key={venue.id}
                  id={`venue-card-${venue.slug}`}
                  className={`surface-card compact-venue-card ${
                    selectedPinId === venue.id ? 'selected' : ''
                  }`}
                  onClick={() => handleSelectPin(venue)}
                >
                  <div className="venue-card-top">
                    <h3 className="compact-venue-title">{venue.name}</h3>
                    <span className="venue-price-tag">
                      {venue.min_price_vnd > 0
                        ? `${formatVnd(venue.min_price_vnd)}/h`
                        : 'Chưa rõ giá'}
                    </span>
                  </div>

                  <div className="compact-venue-badges">
                    <VenueVerificationBadge
                      status={venue.verification_status}
                      gpsCount={venue.gps_checkin_count}
                      minGpsRequired={rules.MIN_GPS_CHECKINS}
                    />
                    {venue.user_distance_meters !== null && (
                      <span className="distance-pill">
                        {formatDistanceMeters(venue.user_distance_meters)}
                      </span>
                    )}
                    {venue.is_24h && <span className="mini-meta-pill">24/7</span>}
                    {venue.has_mobile_wifi_lounge && (
                      <span className="mini-meta-pill mobile">Wi-Fi Mobile</span>
                    )}
                    {Number(venue.open_lfg_count || 0) > 0 && (
                      <button
                        type="button"
                        className="lfg-live-pill"
                        style={{ cursor: 'pointer', border: 0 }}
                        onClick={(e) => {
                          e.stopPropagation();
                          onViewLfgAtVenue?.(venue.id);
                        }}
                      >
                        <Flame size={10} />
                        {venue.open_lfg_count} kèo đang tuyển
                      </button>
                    )}
                  </div>

                  <div className="compact-venue-addr">
                    <MapPin size={12} style={{ flexShrink: 0 }} />
                    <span className="truncate-line">
                      {venue.district_name} · {venue.street_address}
                    </span>
                  </div>

                  <div className="compact-venue-actions">
                    <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                      {SCALE_LABELS[venue.venue_scale]}
                      {venue.total_pcs > 0 ? ` · ${venue.total_pcs} máy` : ''}
                    </span>
                    <a
                      href={buildGoogleMapsDirectionsUrl(venue.lat, venue.lng)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-maps btn-xs"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <Navigation size={11} />
                      Chỉ đường
                    </a>
                  </div>
                </article>
              ))
            )}
          </div>
        </aside>

        {/* Clean 3-Tab Venue Detail Sheet (lazy loaded) */}
        {selectedVenueDetail && (
          <aside
            className="surface-card venue-detail-sheet"
            aria-label="Chi tiết quán nét"
          >
            <div className="sheet-grab-bar" />
            <div className="sheet-header-bar">
              <div style={{ minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                  <VenueVerificationBadge
                    status={selectedVenueDetail.verification_status}
                    gpsCount={selectedVenueDetail.gps_checkin_count}
                    minGpsRequired={rules.MIN_GPS_CHECKINS}
                  />
                  {selectedVenueDetail.user_distance_meters !== null && (
                    <span className="distance-pill">
                      Cách bạn {formatDistanceMeters(selectedVenueDetail.user_distance_meters)}
                    </span>
                  )}
                </div>
                <h2 style={{ fontSize: '1.05rem', marginTop: '0.3rem' }}>
                  {selectedVenueDetail.name}
                </h2>
              </div>
              <button
                type="button"
                id="btn-close-venue-detail"
                className="btn btn-ghost btn-sm"
                aria-label="Đóng chi tiết quán"
                onClick={() => setSelectedPinId(null)}
              >
                <X size={16} />
              </button>
            </div>

            {/* 3 Clean Sub-tabs inside Venue Sheet */}
            <div className="sheet-tab-bar" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={detailTab === 'overview'}
                className={`sheet-tab-btn ${detailTab === 'overview' ? 'active' : ''}`}
                onClick={() => setDetailTab('overview')}
              >
                Tổng quan
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={detailTab === 'specs'}
                className={`sheet-tab-btn ${detailTab === 'specs' ? 'active' : ''}`}
                onClick={() => setDetailTab('specs')}
              >
                Cấu hình &amp; Giá
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={detailTab === 'verify'}
                className={`sheet-tab-btn ${detailTab === 'verify' ? 'active' : ''}`}
                onClick={() => setDetailTab('verify')}
              >
                Check-in ({selectedVenueDetail.gps_checkin_count}/{rules.MIN_GPS_CHECKINS})
              </button>
            </div>

            <div className="sheet-scroll-body">
              {detailTab === 'overview' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                  <img
                    src={resolveVenueImage(selectedVenueDetail.venue_scale)}
                    alt={selectedVenueDetail.name}
                    style={{
                      width: '100%',
                      height: '132px',
                      objectFit: 'cover',
                      borderRadius: '10px',
                    }}
                  />

                  <div className="info-box-subtle">
                    <div style={{ fontWeight: 700, fontSize: '0.84rem' }}>
                      {selectedVenueDetail.street_address}
                    </div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: '0.2rem' }}>
                      {ALLEY_LABELS[selectedVenueDetail.alley_access_type]} ·{' '}
                      {selectedVenueDetail.alley_landmark_note || (loadingDetail ? 'Đang tải thông tin chi tiết...' : 'Chưa có mô tả chi tiết ngõ.')}
                    </div>
                    {selectedVenueDetail.parking_note && (
                      <div style={{ fontSize: '0.76rem', color: 'hsl(158 70% 62%)', marginTop: '0.25rem' }}>
                        Gửi xe: {selectedVenueDetail.parking_note}
                      </div>
                    )}
                  </div>

                  <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <a
                      id="btn-venue-google-maps"
                      href={buildGoogleMapsDirectionsUrl(
                        selectedVenueDetail.lat,
                        selectedVenueDetail.lng
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-maps btn-sm"
                      style={{ flex: 1 }}
                    >
                      <Navigation size={14} />
                      Google Maps Chỉ Đường
                      <ExternalLink size={12} />
                    </a>

                    <button
                      type="button"
                      id="btn-venue-create-lfg"
                      className="btn btn-primary btn-sm"
                      style={{ flex: 1 }}
                      onClick={() => onCreateLfgAtVenue(selectedVenueDetail)}
                    >
                      <Users size={14} />
                      Hẹn Lập Team Tại Đây
                    </button>

                    {selectedVenueDetail.open_lfg_count > 0 && onViewLfgAtVenue && (
                      <button
                        type="button"
                        id="btn-venue-view-lfgs"
                        className="btn btn-secondary btn-sm"
                        style={{ width: '100%' }}
                        onClick={() => onViewLfgAtVenue(selectedVenueDetail.id)}
                      >
                        <Flame size={14} color="var(--reui-amber)" />
                        Xem {selectedVenueDetail.open_lfg_count} kèo đang tuyển tại quán này
                      </button>
                    )}

                    {onViewPulseAtVenue && (selectedVenueDetail.review_count ?? 0) > 0 && (
                      <button
                        type="button"
                        id="btn-venue-view-reviews"
                        className="btn btn-ghost btn-sm"
                        style={{ width: '100%' }}
                        onClick={() => onViewPulseAtVenue(selectedVenueDetail.id)}
                      >
                        <MessageSquare size={14} />
                        Xem {selectedVenueDetail.review_count} bài Review quán trên Bảng Tin
                      </button>
                    )}
                  </div>
                </div>
              )}

              {detailTab === 'specs' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                  <div className="info-box-subtle" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                        Giá giờ chơi
                      </div>
                      <strong className="mono" style={{ color: 'hsl(158 72% 62%)' }}>
                        {selectedVenueDetail.min_price_vnd > 0
                          ? `${formatVnd(selectedVenueDetail.min_price_vnd)} – ${formatVnd(selectedVenueDetail.max_price_vnd)}/h`
                          : 'Chưa cập nhật giá (Cần cộng đồng xác nhận)'}
                      </strong>
                    </div>
                    {selectedVenueDetail.night_combo_vnd ? (
                      <span className="mini-meta-pill">
                        Đêm {formatVnd(selectedVenueDetail.night_combo_vnd)}
                      </span>
                    ) : null}
                  </div>

                  {loadingDetail && selectedVenueDetail.zones.length === 0 ? (
                    <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                      Đang tải danh sách dàn máy...
                    </p>
                  ) : selectedVenueDetail.zones.length === 0 ? (
                    <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                      Chưa cập nhật cấu hình máy chi tiết.
                    </p>
                  ) : (
                    selectedVenueDetail.zones.map((z) => {
                      const hwSummary = [
                        z.cpu_spec,
                        z.gpu_spec,
                        z.monitor_hz > 0 ? `${z.monitor_hz}Hz` : '',
                        z.monitor_spec && !z.cpu_spec ? z.monitor_spec : '',
                      ]
                        .filter(Boolean)
                        .join(' · ');
                      return (
                        <div key={z.id} className="zone-spec-row">
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <strong style={{ fontSize: '0.86rem' }}>{z.zone_name}</strong>
                            <span className="mono" style={{ color: 'hsl(158 72% 62%)', fontWeight: 700 }}>
                              {z.price_per_hour_vnd > 0
                                ? `${formatVnd(z.price_per_hour_vnd)}/h`
                                : 'Chưa rõ giá'}
                            </span>
                          </div>
                          {hwSummary && (
                            <div style={{ fontSize: '0.77rem', color: 'var(--text-secondary)', marginTop: '0.2rem' }}>
                              <Cpu size={12} style={{ display: 'inline', marginRight: 4 }} />
                              {hwSummary}
                            </div>
                          )}
                          {(z.gear_spec || z.pc_count > 0) && (
                            <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                              {[z.gear_spec, z.pc_count > 0 ? `${z.pc_count} máy` : '']
                                .filter(Boolean)
                                .join(' · ')}
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}

                  {selectedVenueDetail.amenities.length > 0 && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
                      {selectedVenueDetail.amenities.map((a) => (
                        <span key={a} className="mini-meta-pill">
                          {a}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {detailTab === 'verify' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                  <div className="gps-verify-box">
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem', marginBottom: '0.35rem' }}>
                      <strong>Tiến độ Tích Xanh Cộng Đồng</strong>
                      <span className="mono" style={{ color: 'hsl(199 92% 70%)' }}>
                        {selectedVenueDetail.gps_checkin_count}/{rules.MIN_GPS_CHECKINS} GPS thực tế
                      </span>
                    </div>
                    <div className="progress-track">
                      <div
                        className="progress-fill"
                        style={{
                          width: `${Math.min(
                            100,
                            Math.round(
                              (selectedVenueDetail.gps_checkin_count /
                                Math.max(1, rules.MIN_GPS_CHECKINS)) *
                                100
                            )
                          )}%`,
                        }}
                      />
                    </div>
                    <p style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', marginTop: '0.4rem' }}>
                      Bắt buộc tối thiểu <strong>{rules.MIN_GPS_CHECKINS}</strong> game thủ bật GPS có mặt trong bán kính{' '}
                      <strong>{rules.MAX_GPS_RADIUS_METERS}m</strong> quanh quán để chống spam quán ảo.
                    </p>
                  </div>

                  <input
                    className="input-control"
                    placeholder="Nhận xét nhanh tình trạng máy, giá tiền, ping Wi-Fi..."
                    value={verifyComment}
                    onChange={(e) => setVerifyComment(e.target.value)}
                  />

                  <label style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.8rem', cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={hasPhotoProof}
                      onChange={(e) => setHasPhotoProof(e.target.checked)}
                    />
                    Kèm ảnh chụp không gian phòng máy (+20đ tin cậy)
                  </label>

                  <details className="gps-sim-details">
                    <summary>Chế độ kiểm thử GPS (Demo / Dev)</summary>
                    <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap', marginTop: '0.45rem' }}>
                      <button
                        type="button"
                        className={`city-btn ${gpsMode === 'browser_gps' ? 'active' : ''}`}
                        onClick={() => setGpsMode('browser_gps')}
                      >
                        GPS trình duyệt
                      </button>
                      <button
                        type="button"
                        className={`city-btn ${gpsMode === 'sim_near' ? 'active' : ''}`}
                        onClick={() => setGpsMode('sim_near')}
                      >
                        Giả lập tại quán (~34m)
                      </button>
                      <button
                        type="button"
                        className={`city-btn ${gpsMode === 'sim_far' ? 'active' : ''}`}
                        onClick={() => setGpsMode('sim_far')}
                      >
                        Giả lập ở xa (~1.3km)
                      </button>
                    </div>
                  </details>

                  <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      id="btn-gps-checkin-approve"
                      className="btn btn-verify btn-sm"
                      style={{ flex: 1 }}
                      disabled={submittingVerify}
                      onClick={() => void handleVerifyAction('approve', true)}
                    >
                      <LocateFixed size={15} />
                      Check-in GPS &amp; Duyệt Tích Xanh
                    </button>

                    <button
                      type="button"
                      id="btn-flag-venue"
                      className="btn btn-ghost btn-sm"
                      disabled={submittingVerify}
                      onClick={() => void handleVerifyAction('flag_closed', false)}
                    >
                      <Flag size={14} />
                      Báo sai/đóng
                    </button>
                  </div>

                  {selectedVenueDetail.verifications.length > 0 && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                      <strong style={{ fontSize: '0.82rem' }}>
                        Lịch sử xác thực gần đây ({selectedVenueDetail.verifications.length})
                      </strong>
                      {selectedVenueDetail.verifications.slice(0, 4).map((log) => (
                        <div key={log.id} className="info-box-subtle" style={{ fontSize: '0.78rem' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <strong>@{log.username}</strong>
                            <span style={{ color: log.is_gps_verified ? 'hsl(158 72% 62%)' : 'var(--text-muted)' }}>
                              {log.is_gps_verified ? `GPS ${log.distance_meters}m ✓` : 'Từ xa'}
                            </span>
                          </div>
                          {log.comment && (
                            <div style={{ color: 'var(--text-secondary)', marginTop: '0.15rem' }}>
                              {log.comment}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </aside>
        )}
      </div>

      {/* Redesigned 15-second Add Venue flow (GPS / Google Maps link / OSM search / pin picker) */}
      {showAddModal && (
        <Suspense fallback={null}>
          <AddVenueModal
            open={showAddModal}
            hiddenForMainMapPick={pickingMainMap}
            pickedFromMainMap={pickedFromMainMap}
            pins={pins}
            regions={regions}
            games={games}
            selectedCity={selectedCity}
            userCoords={userCoords}
            currentGamer={currentGamer}
            onStartPickOnMainMap={() => {
              setSelectedPinId(null);
              setPickingMainMap(true);
            }}
            onInspectExistingVenue={(venueId) => {
              setShowAddModal(false);
              setPickingMainMap(false);
              setSelectedPinId(venueId);
              setDetailTab('verify');
            }}
            onRequireAuth={onRequireAuth}
            onClose={() => {
              setShowAddModal(false);
              setPickingMainMap(false);
              setPickedFromMainMap(null);
            }}
            onSuccess={async (venueId, cityCode, isGpsCheckin) => {
              setShowAddModal(false);
              setPickingMainMap(false);
              setPickedFromMainMap(null);
              onSelectCity(cityCode);
              await onRefreshData();
              setSelectedPinId(venueId);
              onNotify(
                isGpsCheckin
                  ? 'Đã ghim quán mới + tính 1 GPS Check-in tại chỗ! Chờ cộng đồng xác nhận thêm.'
                  : 'Đã ghim quán mới ở trạng thái Chờ Duyệt Cộng Đồng!'
              );
            }}
            onNotify={onNotify}
          />
        </Suspense>
      )}
    </section>
  );
});

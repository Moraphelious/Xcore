import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Compass,
  ExternalLink,
  Flag,
  LocateFixed,
  MapPin,
  Navigation,
  Plus,
  Search,
  Smartphone,
  Users,
  X,
} from 'lucide-react';
import {
  ALLEY_LABELS,
  CITY_META,
  SCALE_LABELS,
  buildGoogleMapsDirectionsUrl,
  formatDistanceMeters,
  formatVnd,
  xcoreApi,
} from '../api/client';
import cyberArenaImg from '../assets/cyber-arena.jpg?inline';
import miniCyberImg from '../assets/mini-cyber.jpg?inline';
import netCoImg from '../assets/net-co.jpg?inline';
import { SvgVietnamCartography } from './SvgVietnamCartography';
import type {
  CityCode,
  CyberVenue,
  GameCatalogItem,
  GamerProfile,
  VerificationRules,
} from '../types/xcore';
import { VenueVerificationBadge } from './VerifiedBadge';

function resolveVenueImage(venue: CyberVenue): string {
  if (venue.venue_scale === 'esports_arena') return cyberArenaImg;
  if (venue.venue_scale === 'mini_cyber') return miniCyberImg;
  return netCoImg;
}

interface CyberMapViewProps {
  venues: CyberVenue[];
  rules: VerificationRules;
  selectedCity: CityCode;
  onSelectCity: (city: CityCode) => void;
  currentGamer: GamerProfile | null;
  games: GameCatalogItem[];
  onRefreshData: () => Promise<void>;
  onCreateLfgAtVenue: (venue: CyberVenue) => void;
  onRequireAuth: (hint: string, mode?: 'login' | 'register') => void;
  onNotify: (msg: string, tone?: 'default' | 'blue-tick' | 'error') => void;
}

type GpsTestMode = 'sim_near' | 'browser_gps' | 'sim_far';

export function CyberMapView({
  venues,
  rules,
  selectedCity,
  onSelectCity,
  currentGamer,
  games,
  onRefreshData,
  onCreateLfgAtVenue,
  onRequireAuth,
  onNotify,
}: CyberMapViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [scaleFilter, setScaleFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [alleyFilter, setAlleyFilter] = useState('ALL');
  const [maxPriceFilter, setMaxPriceFilter] = useState<number>(0);
  const [mobileLoungeOnly, setMobileLoungeOnly] = useState(false);

  const [selectedVenueId, setSelectedVenueId] = useState<string | null>(
    venues[0]?.id ?? null
  );
  const [showAddModal, setShowAddModal] = useState(false);

  // GPS Verification form state
  const [gpsMode, setGpsMode] = useState<GpsTestMode>('sim_near');
  const [verifyComment, setVerifyComment] = useState('');
  const [hasPhotoProof, setHasPhotoProof] = useState(true);
  const [submittingVerify, setSubmittingVerify] = useState(false);

  // Add New Venue modal state
  const [newName, setNewName] = useState('');
  const [newScale, setNewScale] = useState<'esports_arena' | 'mini_cyber' | 'net_co'>('net_co');
  const [newCity, setNewCity] = useState<'HN' | 'HCM' | 'DN'>('HN');
  const [newDistrict, setNewDistrict] = useState('Cầu Giấy');
  const [newAddress, setNewAddress] = useState('');
  const [newAlleyType, setNewAlleyType] = useState('ngo_xe_may');
  const [newLandmarkNote, setNewLandmarkNote] = useState('');
  const [newMinPrice, setNewMinPrice] = useState(8000);
  const [newNightCombo, setNewNightCombo] = useState(38000);
  const [newTotalPcs, setNewTotalPcs] = useState(35);
  const [newGpu, setNewGpu] = useState('RTX 3060 12GB');
  const [newHz, setNewHz] = useState(240);
  const [newHasMobileWifi, setNewHasMobileWifi] = useState(true);
  const [newLat, setNewLat] = useState(21.0285);
  const [newLng, setNewLng] = useState(105.7952);
  const [submittingNewVenue, setSubmittingNewVenue] = useState(false);

  const filteredVenues = useMemo(() => {
    return venues.filter((v) => {
      if (selectedCity !== 'ALL' && v.city_code !== selectedCity) return false;
      if (scaleFilter !== 'ALL' && v.venue_scale !== scaleFilter) return false;
      if (
        statusFilter === 'VERIFIED_ONLY' &&
        v.verification_status !== 'community_verified' &&
        v.verification_status !== 'official_partner'
      ) {
        return false;
      }
      if (
        statusFilter === 'PENDING_ONLY' &&
        v.verification_status !== 'pending_review'
      ) {
        return false;
      }
      if (alleyFilter !== 'ALL' && v.alley_access_type !== alleyFilter) {
        return false;
      }
      if (maxPriceFilter > 0 && v.min_price_vnd > maxPriceFilter) return false;
      if (mobileLoungeOnly && !v.has_mobile_wifi_lounge) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const hay =
          `${v.name} ${v.district_name} ${v.street_address} ${v.alley_landmark_note}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    venues,
    selectedCity,
    scaleFilter,
    statusFilter,
    alleyFilter,
    maxPriceFilter,
    mobileLoungeOnly,
    searchQuery,
  ]);

  const selectedVenue = useMemo(
    () => venues.find((v) => v.id === selectedVenueId) || null,
    [venues, selectedVenueId]
  );

  const handleSelectVenueFromList = (venue: CyberVenue) => {
    setSelectedVenueId(venue.id);
  };

  const resolveUserCoordinates = async (
    targetVenue: CyberVenue
  ): Promise<{ lat: number | null; lng: number | null }> => {
    if (gpsMode === 'sim_near') {
      // ~32m offset from venue coordinates for realistic field check-in simulation
      return {
        lat: targetVenue.lat + 0.00024,
        lng: targetVenue.lng + 0.00018,
      };
    }
    if (gpsMode === 'sim_far') {
      // ~1.35km away from venue to demonstrate PostGIS >200m rejection
      return {
        lat: targetVenue.lat + 0.0115,
        lng: targetVenue.lng + 0.0045,
      };
    }
    // Real browser Web Geolocation API
    return new Promise((resolve) => {
      if (!navigator.geolocation) {
        resolve({ lat: null, lng: null });
        return;
      }
      navigator.geolocation.getCurrentPosition(
        (pos) =>
          resolve({
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
          }),
        () => resolve({ lat: null, lng: null }),
        { enableHighAccuracy: true, timeout: 6000 }
      );
    });
  };

  const handleVerifyAction = async (
    voteType: 'approve' | 'flag_closed',
    requireStrictGps: boolean
  ) => {
    if (!selectedVenue) return;
    if (!currentGamer) {
      onRequireAuth('Vui lòng đăng nhập hoặc đăng ký tài khoản để Check-in GPS xác thực quán nét!');
      return;
    }
    setSubmittingVerify(true);
    try {
      const coords = await resolveUserCoordinates(selectedVenue);
      const res = await xcoreApi.verifyVenue(selectedVenue.id, {
        userId: currentGamer.id,
        voteType,
        userLat: coords.lat,
        userLng: coords.lng,
        requireStrictGps,
        hasPhotoProof,
        priceConfirmedVnd: selectedVenue.min_price_vnd,
        comment:
          verifyComment.trim() ||
          (requireStrictGps
            ? `Đã check-in GPS thực tế tại ${selectedVenue.name}, cấu hình & giá chuẩn!`
            : `Xác nhận thông tin quán chính xác.`),
      });

      setVerifyComment('');
      await onRefreshData();

      if (res.outcome.justUnlockedBlueTick) {
        onNotify(
          `Chúc mừng! "${selectedVenue.name}" vừa đạt đủ ${res.outcome.gpsCheckinCount}/${rules.MIN_GPS_CHECKINS} lượt GPS Check-in thực tế và chính thức được cấp TÍCH XANH CỘNG ĐỒNG!`,
          'blue-tick'
        );
      } else if (voteType === 'flag_closed') {
        onNotify('Đã ghi nhận báo cáo quán đóng cửa / sai thông tin để cộng đồng kiểm chứng.');
      } else {
        const distMsg =
          res.outcome.distanceMeters !== null
            ? ` (Khoảng cách PostGIS: ${res.outcome.distanceMeters}m)`
            : '';
        onNotify(
          `Đã ghi nhận xác nhận (+${res.outcome.appliedScore} điểm tin cậy)${distMsg}. Hiện đạt ${res.outcome.gpsCheckinCount}/${rules.MIN_GPS_CHECKINS} GPS Check-in.`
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

  const handleOpenAddModal = () => {
    if (!currentGamer) {
      onRequireAuth('Đăng nhập tài khoản Xcore để ghim quán nét mới lên CyberMap!');
      return;
    }
    const city = selectedCity === 'ALL' ? (currentGamer?.city_code ?? 'HN') : selectedCity;
    setNewCity(city);
    const baseCenter = CITY_META[city].center;
    // Slight jitter so newly created venue doesn't collide with existing pins
    setNewLng(Number((baseCenter[0] + (Math.random() - 0.5) * 0.025).toFixed(5)));
    setNewLat(Number((baseCenter[1] + (Math.random() - 0.5) * 0.025).toFixed(5)));
    setNewDistrict(city === 'HN' ? 'Đống Đa' : city === 'HCM' ? 'Quận 10' : 'Hải Châu');
    setShowAddModal(true);
  };

  const handleSubmitNewVenue = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentGamer) return;
    setSubmittingNewVenue(true);
    try {
      const res = await xcoreApi.createVenue({
        name: newName,
        venueScale: newScale,
        cityCode: newCity,
        districtName: newDistrict,
        streetAddress: newAddress,
        alleyAccessType: newAlleyType,
        alleyLandmarkNote: newLandmarkNote,
        lat: newLat,
        lng: newLng,
        totalPcs: newTotalPcs,
        minPriceVnd: newMinPrice,
        maxPriceVnd: newMinPrice + 6000,
        nightComboVnd: newNightCombo,
        hasMobileWifiLounge: newHasMobileWifi,
        submittedByUserId: currentGamer.id,
        // Submitter checks in with GPS right at creation!
        submitterGpsLat: newLat + 0.0001,
        submitterGpsLng: newLng + 0.0001,
        supportedGames: games.slice(0, 5).map((g) => g.slug),
        primaryZone: {
          zoneName: 'Dàn Chính Chiến Game',
          pricePerHourVnd: newMinPrice,
          gpuSpec: newGpu,
          monitorHz: newHz,
        },
      });

      setShowAddModal(false);
      setNewName('');
      setNewAddress('');
      setNewLandmarkNote('');
      if (selectedCity !== 'ALL' && selectedCity !== newCity) {
        onSelectCity(newCity);
      }
      await onRefreshData();
      setSelectedVenueId(res.venueId);
      onNotify(
        `Đã ghim "${newName}" kèm 1/${rules.MIN_GPS_CHECKINS} lượt GPS Check-in đầu tiên! Cần thêm các game thủ khác xác nhận để lên Tích Xanh.`
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Lỗi tạo địa điểm mới.', 'error');
    } finally {
      setSubmittingNewVenue(false);
    }
  };

  const currentVoterRecord = useMemo(() => {
    if (!selectedVenue || !currentGamer) return null;
    return (
      selectedVenue.verifications.find((v) => v.user_id === currentGamer.id) || null
    );
  }, [selectedVenue, currentGamer]);

  return (
    <section aria-labelledby="cybermap-heading">
      <div className="page-header-row">
        <div>
          <h1 id="cybermap-heading">
            Bản Đồ Cybergame &amp; Quán Nét Xác Thực Cộng Đồng
          </h1>
          <p className="page-lead">
            Dữ liệu chi tiết tới từng ngõ/hẻm, cấu hình máy, khu Wi-Fi 6 cho Game Mobile và giá VNĐ/giờ — duyệt{' '}
            <strong>Tích Xanh</strong> khi đạt tối thiểu{' '}
            <span className="mono">{rules.MIN_GPS_CHECKINS}</span> lượt GPS Check-in thực tế (≤{' '}
            <span className="mono">{rules.MAX_GPS_RADIUS_METERS}m</span>).
          </p>
        </div>

        <button
          type="button"
          id="btn-open-add-venue"
          className="btn btn-primary"
          onClick={handleOpenAddModal}
        >
          <Plus size={16} />
          Bổ Sung Quán Nét Mới
        </button>
      </div>

      {/* Vietnam-specific Filter Toolbar */}
      <div className="surface-card filter-toolbar">
        <div className="search-input-wrap">
          <Search size={16} />
          <input
            id="venue-search-input"
            type="text"
            className="input-control"
            placeholder="Tìm tên quán, quận, ngõ Tự Do, hẻm D2, Tô Hiến Thành..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        <select
          id="filter-venue-status"
          className="select-control"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Lọc trạng thái Tích Xanh"
        >
          <option value="ALL">Mọi trạng thái duyệt</option>
          <option value="VERIFIED_ONLY">Đã có Tích Xanh / Tích Vàng</option>
          <option value="PENDING_ONLY">Đang chờ GPS duyệt Tích Xanh</option>
        </select>

        <select
          id="filter-venue-scale"
          className="select-control"
          value={scaleFilter}
          onChange={(e) => setScaleFilter(e.target.value)}
          aria-label="Lọc quy mô phòng máy"
        >
          <option value="ALL">Mọi quy mô quán</option>
          <option value="esports_arena">Cybergame Lớn / Arena</option>
          <option value="mini_cyber">Mini Cyber</option>
          <option value="net_co">Nét Cỏ / Quán Sinh Viên</option>
        </select>

        <select
          id="filter-venue-alley"
          className="select-control"
          value={alleyFilter}
          onChange={(e) => setAlleyFilter(e.target.value)}
          aria-label="Lọc vị trí mặt tiền hoặc ngõ hẻm"
        >
          <option value="ALL">Mặt tiền &amp; Ngõ hẻm</option>
          <option value="mat_tien">Mặt tiền đường lớn</option>
          <option value="ngo_oto">Ngõ / Hẻm ô tô</option>
          <option value="ngo_xe_may">Ngõ / Hẻm xe máy</option>
          <option value="hem_sau">Hẻm / Kiệt sâu giá rẻ</option>
        </select>

        <select
          id="filter-venue-price"
          className="select-control"
          value={maxPriceFilter}
          onChange={(e) => setMaxPriceFilter(Number(e.target.value))}
          aria-label="Lọc mức giá giờ chơi VNĐ"
        >
          <option value={0}>Mọi mức giá (VNĐ/h)</option>
          <option value={9000}>Sinh viên ≤ 9.000đ/h</option>
          <option value={12000}>Phổ thông ≤ 12.000đ/h</option>
          <option value={15000}>Tầm trung ≤ 15.000đ/h</option>
        </select>

        <button
          type="button"
          id="filter-mobile-lounge-btn"
          className={`checkbox-chip ${mobileLoungeOnly ? 'checked' : ''}`}
          onClick={() => setMobileLoungeOnly((v) => !v)}
        >
          <Smartphone size={14} />
          Có Khu Mobile Wi-Fi 6
        </button>
      </div>

      {/* Split List + MapLibre Stage */}
      <div className="cybermap-layout">
        <div className="venue-list-column" role="list" aria-label="Danh sách quán nét">
          {filteredVenues.length === 0 ? (
            <div className="surface-card" style={{ padding: '1.5rem', textAlign: 'center' }}>
              <p style={{ color: 'var(--text-secondary)' }}>
                Chưa có phòng máy nào khớp bộ lọc này. Bạn biết quán nét ngon ở khu vực này?
              </p>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                style={{ marginTop: '0.75rem' }}
                onClick={handleOpenAddModal}
              >
                <Plus size={14} />
                Ghim quán đầu tiên lên bản đồ
              </button>
            </div>
          ) : (
            filteredVenues.map((venue) => {
              const isPending = venue.verification_status === 'pending_review';
              const scorePct = Math.min(
                100,
                Math.round((venue.trust_score / rules.MIN_TRUST_SCORE) * 100)
              );

              return (
                <article
                  key={venue.id}
                  id={`venue-card-${venue.slug}`}
                  role="listitem"
                  className={`surface-card venue-card ${
                    selectedVenueId === venue.id ? 'selected' : ''
                  }`}
                  onClick={() => handleSelectVenueFromList(venue)}
                >
                  <div className="venue-card-top">
                    <div className="venue-title-row">
                      <h3>{venue.name}</h3>
                      <VenueVerificationBadge status={venue.verification_status} />
                    </div>
                    <span className="venue-price-tag">
                      {formatVnd(venue.min_price_vnd)}/h
                    </span>
                  </div>

                  <div className="venue-address-line">
                    <MapPin size={13} />
                    <span>
                      {venue.district_name} ({CITY_META[venue.city_code].name}) ·{' '}
                      {ALLEY_LABELS[venue.alley_access_type]}
                    </span>
                  </div>

                  {venue.alley_landmark_note && (
                    <div className="alley-callout">
                      <Compass size={14} style={{ flexShrink: 0, marginTop: 2 }} />
                      <span>{venue.alley_landmark_note}</span>
                    </div>
                  )}

                  <div className="venue-meta-chips">
                    <span className="meta-chip">{SCALE_LABELS[venue.venue_scale]}</span>
                    <span className="meta-chip mono">{venue.total_pcs} máy</span>
                    {venue.user_distance_meters !== null &&
                      venue.user_distance_meters !== undefined && (
                        <span className="distance-pill mono">
                          Cách bạn {formatDistanceMeters(venue.user_distance_meters)}
                        </span>
                      )}
                    {venue.night_combo_vnd && (
                      <span className="meta-chip mono">
                        Combo đêm {formatVnd(venue.night_combo_vnd)}
                      </span>
                    )}
                    {venue.has_mobile_wifi_lounge && (
                      <span className="meta-chip" style={{ color: 'hsl(38 92% 68%)' }}>
                        Sofa Mobile Wi-Fi 6
                      </span>
                    )}
                    {venue.open_lfg_count > 0 && (
                      <span className="meta-chip" style={{ color: 'hsl(158 72% 62%)' }}>
                        {venue.open_lfg_count} kèo đang hẹn tại đây
                      </span>
                    )}
                    <a
                      href={buildGoogleMapsDirectionsUrl(venue.lat, venue.lng)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-maps btn-sm"
                      style={{ marginLeft: 'auto', padding: '0.2rem 0.55rem', fontSize: '0.74rem' }}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <Navigation size={12} />
                      Google Maps
                    </a>
                  </div>

                  {isPending && (
                    <div className="verify-progress-box">
                      <div className="verify-progress-labels">
                        <span>
                          Tiến độ lên <strong>Tích Xanh</strong>
                        </span>
                        <span className="mono">
                          GPS: {venue.gps_checkin_count}/{rules.MIN_GPS_CHECKINS} · Vote:{' '}
                          {venue.verified_voter_count}/{rules.MIN_VERIFIED_VOTERS}
                        </span>
                      </div>
                      <div className="progress-track">
                        <div
                          className="progress-fill"
                          style={{ width: `${scorePct}%` }}
                        />
                      </div>
                    </div>
                  )}
                </article>
              );
            })
          )}
        </div>

        {/* Interactive MapLibre Canvas + Floating Detail Drawer */}
        <div className="map-stage-wrap">
          <div className="map-legend-bar">
            <span className="legend-item">
              <span className="pin-dot gold" /> Tích Vàng Chính Chủ
            </span>
            <span className="legend-item">
              <span className="pin-dot blue" /> Tích Xanh Cộng Đồng (≥{rules.MIN_GPS_CHECKINS} GPS)
            </span>
            <span className="legend-item">
              <span className="pin-dot pending" /> Mới đóng góp (Cần xác nhận)
            </span>
          </div>

          <SvgVietnamCartography
            venues={filteredVenues}
            selectedVenue={selectedVenue}
            selectedCity={selectedCity}
            onSelectVenue={handleSelectVenueFromList}
          />

          {selectedVenue && (
            <aside
              className="venue-detail-drawer"
              aria-label={`Chi tiết phòng máy ${selectedVenue.name}`}
            >
              <div className="drawer-cover">
                <img
                  src={resolveVenueImage(selectedVenue)}
                  alt={`Không gian ${selectedVenue.name}`}
                />
                <button
                  type="button"
                  id="btn-close-venue-drawer"
                  className="drawer-close-btn"
                  aria-label="Đóng bảng chi tiết"
                  onClick={() => setSelectedVenueId(null)}
                >
                  <X size={16} />
                </button>
              </div>

              <div className="drawer-body">
                <div>
                  <div className="venue-title-row" style={{ marginBottom: '0.35rem' }}>
                    <h2>{selectedVenue.name}</h2>
                    <VenueVerificationBadge status={selectedVenue.verification_status} />
                  </div>
                  <p style={{ fontSize: '0.83rem', color: 'var(--text-secondary)' }}>
                    {selectedVenue.street_address}
                  </p>
                  <p
                    style={{
                      fontSize: '0.8rem',
                      color: 'hsl(158 70% 62%)',
                      marginTop: '0.25rem',
                    }}
                  >
                    <strong>Chỉ dẫn ngõ/gửi xe:</strong> {selectedVenue.alley_landmark_note}{' '}
                    ({selectedVenue.parking_note})
                  </p>
                </div>

                <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    id="btn-create-lfg-at-venue"
                    className="btn btn-primary btn-sm"
                    onClick={() => onCreateLfgAtVenue(selectedVenue)}
                  >
                    <Users size={14} />
                    Tạo Phòng Hẹn Lập Team Tại Quán Này
                  </button>
                  <a
                    id="btn-venue-google-maps"
                    href={buildGoogleMapsDirectionsUrl(selectedVenue.lat, selectedVenue.lng)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-maps btn-sm"
                  >
                    <Navigation size={14} />
                    Chỉ đường Google Maps
                    <ExternalLink size={12} />
                  </a>
                  <span className="meta-chip mono" style={{ alignSelf: 'center' }}>
                    {selectedVenue.billing_software} ·{' '}
                    {selectedVenue.is_24h ? 'Mở xuyên đêm 24/7' : 'Đóng cửa 23:30'}
                  </span>
                </div>

                {/* Zones & VNĐ/hour Hardware Breakdown */}
                <div>
                  <h3 style={{ marginBottom: '0.45rem', fontSize: '0.9rem' }}>
                    Cấu hình Dàn máy &amp; Khu Mobile (VNĐ/giờ)
                  </h3>
                  <div className="zone-list">
                    {selectedVenue.zones.map((z) => (
                      <div key={z.id} className="zone-item">
                        <div className="zone-item-head">
                          <span>{z.zone_name}</span>
                          <span className="venue-price-tag">
                            {formatVnd(z.price_per_hour_vnd)}/giờ
                          </span>
                        </div>
                        <div className="zone-specs">
                          <div>
                            {z.cpu_spec} · <strong>{z.gpu_spec}</strong>
                            {z.ram_gb > 0 ? ` · RAM ${z.ram_gb}GB` : ''}
                          </div>
                          <div>
                            {z.monitor_spec} · {z.gear_spec}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Crowd Verification & Mandatory GPS Proof-of-Presence Panel */}
                <div className="gps-verify-panel">
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                    }}
                  >
                    <h3 style={{ fontSize: '0.9rem' }}>
                      Xác Thực Cộng Đồng &amp; GPS Check-in
                    </h3>
                    <span className="mono" style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                      Bán kính ≤ {rules.MAX_GPS_RADIUS_METERS}m
                    </span>
                  </div>

                  <div className="gps-requirement-grid">
                    <div className="req-metric">
                      <span
                        className={`req-metric-val ${
                          selectedVenue.gps_checkin_count >= rules.MIN_GPS_CHECKINS
                            ? 'met'
                            : ''
                        }`}
                      >
                        {selectedVenue.gps_checkin_count}/{rules.MIN_GPS_CHECKINS}
                      </span>
                      <span className="req-metric-lbl">GPS Tại Quán</span>
                    </div>
                    <div className="req-metric">
                      <span
                        className={`req-metric-val ${
                          selectedVenue.verified_voter_count >= rules.MIN_VERIFIED_VOTERS
                            ? 'met'
                            : ''
                        }`}
                      >
                        {selectedVenue.verified_voter_count}/{rules.MIN_VERIFIED_VOTERS}
                      </span>
                      <span className="req-metric-lbl">Game Thủ Duyệt</span>
                    </div>
                    <div className="req-metric">
                      <span
                        className={`req-metric-val ${
                          selectedVenue.trust_score >= rules.MIN_TRUST_SCORE ? 'met' : ''
                        }`}
                      >
                        {Math.round(selectedVenue.trust_score)}/{rules.MIN_TRUST_SCORE}
                      </span>
                      <span className="req-metric-lbl">Điểm Tin Cậy</span>
                    </div>
                  </div>

                  <div>
                    <span
                      style={{
                        fontSize: '0.74rem',
                        color: 'var(--text-muted)',
                        display: 'block',
                        marginBottom: '0.3rem',
                      }}
                    >
                      Nguồn tín hiệu GPS (kiểm thử thực tế trên PostGIS ST_Distance):
                    </span>
                    <div className="gps-mode-selector">
                      <button
                        type="button"
                        id="gps-mode-sim-near"
                        className={`gps-mode-btn ${gpsMode === 'sim_near' ? 'active' : ''}`}
                        onClick={() => setGpsMode('sim_near')}
                      >
                        Giả lập tại quán (~35m)
                      </button>
                      <button
                        type="button"
                        id="gps-mode-browser"
                        className={`gps-mode-btn ${gpsMode === 'browser_gps' ? 'active' : ''}`}
                        onClick={() => setGpsMode('browser_gps')}
                      >
                        GPS Trình duyệt thật
                      </button>
                      <button
                        type="button"
                        id="gps-mode-sim-far"
                        className={`gps-mode-btn ${gpsMode === 'sim_far' ? 'active' : ''}`}
                        onClick={() => setGpsMode('sim_far')}
                      >
                        Giả lập ở xa (~1.3km)
                      </button>
                    </div>
                  </div>

                  <input
                    id="verify-comment-input"
                    type="text"
                    className="input-control"
                    placeholder={`Nhận xét thực tế của @${currentGamer?.username || 'ban'} (màn hình, điều hòa, ping Wi-Fi...)`}
                    value={verifyComment}
                    onChange={(e) => setVerifyComment(e.target.value)}
                  />

                  <label
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.45rem',
                      fontSize: '0.79rem',
                      color: 'var(--text-secondary)',
                      cursor: 'pointer',
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={hasPhotoProof}
                      onChange={(e) => setHasPhotoProof(e.target.checked)}
                    />
                    Đính kèm xác thực ảnh chụp dàn máy / biển hiệu (+20 điểm trọng số)
                  </label>

                  {currentVoterRecord && (
                    <div
                      style={{
                        fontSize: '0.77rem',
                        color: 'hsl(199 90% 72%)',
                        background: 'var(--verify-blue-soft)',
                        padding: '0.4rem 0.6rem',
                        borderRadius: '6px',
                      }}
                    >
                      Tài khoản <strong>@{currentGamer?.username}</strong> đã xác nhận quán này (
                      {currentVoterRecord.is_gps_verified ? 'Đã có GPS ≤200m' : 'Chưa có GPS tại chỗ'}
                      ). Đổi tài khoản góc phải trên để đóng vai game thủ thứ 2/thứ 3 duyệt lên Tích Xanh!
                    </div>
                  )}

                  <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      id="btn-gps-checkin-approve"
                      className="btn btn-verify btn-sm"
                      style={{ flex: 1 }}
                      disabled={submittingVerify}
                      onClick={() => handleVerifyAction('approve', true)}
                    >
                      <LocateFixed size={15} />
                      GPS Check-in &amp; Duyệt Tích Xanh
                    </button>

                    <button
                      type="button"
                      id="btn-flag-venue"
                      className="btn btn-ghost btn-sm"
                      disabled={submittingVerify}
                      onClick={() => handleVerifyAction('flag_closed', false)}
                      title="Báo cáo quán đã đóng cửa hoặc địa chỉ ảo"
                    >
                      <Flag size={14} />
                      Báo sai/đóng
                    </button>
                  </div>
                </div>

                {/* Recent Gamer Verification Logs */}
                {selectedVenue.verifications.length > 0 && (
                  <div>
                    <h3 style={{ fontSize: '0.86rem', marginBottom: '0.45rem' }}>
                      Lịch sử Game thủ Xác nhận ({selectedVenue.verifications.length})
                    </h3>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                      {selectedVenue.verifications.slice(0, 4).map((log) => (
                        <div
                          key={log.id}
                          style={{
                            padding: '0.55rem 0.7rem',
                            borderRadius: '8px',
                            background: 'rgba(255,255,255,0.03)',
                            fontSize: '0.79rem',
                          }}
                        >
                          <div
                            style={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              marginBottom: '0.2rem',
                            }}
                          >
                            <strong>
                              @{log.username}{' '}
                              <span style={{ fontWeight: 400, color: 'var(--text-muted)' }}>
                                ({log.scout_title})
                              </span>
                            </strong>
                            {log.is_gps_verified ? (
                              <span
                                className="mono"
                                style={{ color: 'hsl(158 72% 60%)', fontSize: '0.73rem' }}
                              >
                                <Navigation size={11} style={{ display: 'inline' }} /> GPS{' '}
                                {log.distance_meters}m
                              </span>
                            ) : (
                              <span style={{ color: 'var(--text-muted)', fontSize: '0.73rem' }}>
                                Xác nhận từ xa
                              </span>
                            )}
                          </div>
                          {log.comment && (
                            <p style={{ color: 'var(--text-secondary)' }}>{log.comment}</p>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </aside>
          )}
        </div>
      </div>

      {/* Modal: Crowdsource Add New Quán Nét / Cybergame */}
      {showAddModal && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <form className="modal-card" onSubmit={handleSubmitNewVenue}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2>Đóng Góp Quán Nét / Cybergame Lên Bản Đồ</h2>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setShowAddModal(false)}
              >
                <X size={16} />
              </button>
            </div>

            <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
              Quán mới sẽ hiển thị ở trạng thái <strong>Chờ Duyệt Cộng Đồng</strong> kèm 1 lượt GPS Check-in đầu tiên của bạn. Khi có thêm game thủ khác ghé xác nhận GPS, quán sẽ tự động nhận{' '}
              <strong>Tích Xanh</strong>!
            </p>

            <div className="form-grid-2">
              <div className="form-field">
                <label htmlFor="new-venue-name">Tên quán nét / Cybergame *</label>
                <input
                  id="new-venue-name"
                  required
                  className="input-control"
                  placeholder="VD: Minh Vũ Net Ngõ 175 Xuân Thủy"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                />
              </div>

              <div className="form-field">
                <label htmlFor="new-venue-scale">Phân loại quy mô</label>
                <select
                  id="new-venue-scale"
                  className="select-control"
                  value={newScale}
                  onChange={(e) =>
                    setNewScale(e.target.value as 'esports_arena' | 'mini_cyber' | 'net_co')
                  }
                >
                  <option value="net_co">Nét Cỏ / Quán Quen Sinh Viên</option>
                  <option value="mini_cyber">Mini Cyber (40 - 100 máy)</option>
                  <option value="esports_arena">Cybergame Lớn / Arena</option>
                </select>
              </div>
            </div>

            <div className="form-grid-2">
              <div className="form-field">
                <label htmlFor="new-venue-city">Thành phố</label>
                <select
                  id="new-venue-city"
                  className="select-control"
                  value={newCity}
                  onChange={(e) => {
                    const c = e.target.value as 'HN' | 'HCM' | 'DN';
                    setNewCity(c);
                    setNewLng(CITY_META[c].center[0]);
                    setNewLat(CITY_META[c].center[1]);
                  }}
                >
                  <option value="HN">Hà Nội</option>
                  <option value="HCM">TP. Hồ Chí Minh</option>
                  <option value="DN">Đà Nẵng</option>
                </select>
              </div>

              <div className="form-field">
                <label htmlFor="new-venue-district">Quận / Khu vực *</label>
                <input
                  id="new-venue-district"
                  required
                  className="input-control"
                  placeholder="VD: Cầu Giấy / Quận 10 / Liên Chiểu"
                  value={newDistrict}
                  onChange={(e) => setNewDistrict(e.target.value)}
                />
              </div>
            </div>

            <div className="form-grid-2">
              <div className="form-field">
                <label htmlFor="new-venue-address">Địa chỉ số nhà / ngõ / hẻm *</label>
                <input
                  id="new-venue-address"
                  required
                  className="input-control"
                  placeholder="VD: Số 14 Ngõ 175 Xuân Thủy"
                  value={newAddress}
                  onChange={(e) => setNewAddress(e.target.value)}
                />
              </div>

              <div className="form-field">
                <label htmlFor="new-venue-alley">Đặc điểm đường vào</label>
                <select
                  id="new-venue-alley"
                  className="select-control"
                  value={newAlleyType}
                  onChange={(e) => setNewAlleyType(e.target.value)}
                >
                  <option value="mat_tien">Mặt tiền đường lớn</option>
                  <option value="ngo_oto">Ngõ / Hẻm ô tô vào được</option>
                  <option value="ngo_xe_may">Ngõ / Hẻm xe máy</option>
                  <option value="hem_sau">Hẻm / Kiệt sâu khu sinh viên</option>
                </select>
              </div>
            </div>

            <div className="form-field">
              <label htmlFor="new-venue-landmark">
                Chỉ dẫn tìm ngõ &amp; chỗ để xe (cực hữu ích cho anh em lần đầu tới)
              </label>
              <input
                id="new-venue-landmark"
                className="input-control"
                placeholder="VD: Đối diện cổng chợ Nhà Xanh rẽ vào 50m cạnh quán trà chanh, gửi xe miễn phí tầng 1"
                value={newLandmarkNote}
                onChange={(e) => setNewLandmarkNote(e.target.value)}
              />
            </div>

            <div className="form-grid-2">
              <div className="form-field">
                <label htmlFor="new-venue-min-price">Giá giờ thấp nhất (VNĐ/giờ)</label>
                <input
                  id="new-venue-min-price"
                  type="number"
                  step={500}
                  className="input-control mono"
                  value={newMinPrice}
                  onChange={(e) => setNewMinPrice(Number(e.target.value))}
                />
              </div>

              <div className="form-field">
                <label htmlFor="new-venue-combo">Combo đêm 22h-6h (VNĐ)</label>
                <input
                  id="new-venue-combo"
                  type="number"
                  step={1000}
                  className="input-control mono"
                  value={newNightCombo}
                  onChange={(e) => setNewNightCombo(Number(e.target.value))}
                />
              </div>
            </div>

            <div className="form-grid-2">
              <div className="form-field">
                <label htmlFor="new-venue-gpu">VGA phổ biến của dàn máy</label>
                <input
                  id="new-venue-gpu"
                  className="input-control"
                  value={newGpu}
                  onChange={(e) => setNewGpu(e.target.value)}
                />
              </div>

              <div className="form-field">
                <label htmlFor="new-venue-hz">Tần số quét màn hình (Hz) &amp; Số máy</label>
                <div style={{ display: 'flex', gap: '0.4rem' }}>
                  <input
                    id="new-venue-hz"
                    type="number"
                    className="input-control mono"
                    style={{ width: '50%' }}
                    value={newHz}
                    onChange={(e) => setNewHz(Number(e.target.value))}
                  />
                  <input
                    type="number"
                    className="input-control mono"
                    style={{ width: '50%' }}
                    value={newTotalPcs}
                    onChange={(e) => setNewTotalPcs(Number(e.target.value))}
                    aria-label="Tổng số máy"
                  />
                </div>
              </div>
            </div>

            <div className="form-grid-2">
              <div className="form-field">
                <label htmlFor="new-venue-lat">Vĩ độ (Lat)</label>
                <input
                  id="new-venue-lat"
                  type="number"
                  step="0.00001"
                  className="input-control mono"
                  value={newLat}
                  onChange={(e) => setNewLat(Number(e.target.value))}
                />
              </div>
              <div className="form-field">
                <label htmlFor="new-venue-lng">Kinh độ (Lng)</label>
                <input
                  id="new-venue-lng"
                  type="number"
                  step="0.00001"
                  className="input-control mono"
                  value={newLng}
                  onChange={(e) => setNewLng(Number(e.target.value))}
                />
              </div>
            </div>

            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                fontSize: '0.84rem',
                cursor: 'pointer',
              }}
            >
              <input
                type="checkbox"
                checked={newHasMobileWifi}
                onChange={(e) => setNewHasMobileWifi(e.target.checked)}
              />
              Quán có khu ngồi &amp; Wi-Fi tốc độ cao cho Game Thủ Mobile (Liên Quân, Tốc Chiến, PUBG Mobile)
            </label>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem' }}>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => setShowAddModal(false)}
              >
                Hủy
              </button>
              <button
                type="submit"
                id="btn-submit-new-venue"
                className="btn btn-primary"
                disabled={submittingNewVenue}
              >
                <CheckCircle2 size={16} />
                Ghim Lên Bản Đồ &amp; Check-in GPS Đầu Tiên
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}

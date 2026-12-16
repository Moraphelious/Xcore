import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Crosshair,
  Link2,
  LocateFixed,
  MapPin,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { getRegionMeta, haversineMeters, xcoreApi } from '../api/client';
import type {
  AdminRegion,
  CityCode,
  CyberVenuePin,
  GameCatalogItem,
  GamerProfile,
} from '../types/xcore';

const VenuePinPickerMap = lazy(() =>
  import('./VenuePinPickerMap').then((m) => ({ default: m.VenuePinPickerMap }))
);

interface GeoSuggestion {
  placeId: number;
  lat: number;
  lng: number;
  label: string;
  displayName: string;
  streetAddress: string;
  districtName: string;
  wardName: string;
  cityCode: string;
  cityName: string;
}

interface AddVenueModalProps {
  open: boolean;
  hiddenForMainMapPick: boolean;
  pickedFromMainMap: { lat: number; lng: number; seq: number } | null;
  pins: CyberVenuePin[];
  regions: AdminRegion[];
  games: GameCatalogItem[];
  selectedCity: CityCode;
  userCoords: { lat: number; lng: number } | null;
  currentGamer: GamerProfile | null;
  onStartPickOnMainMap: () => void;
  onInspectExistingVenue: (venueId: string) => void;
  onRequireAuth: (reason: string) => void;
  onClose: () => void;
  onSuccess: (venueId: string, cityCode: string, isGpsCheckin: boolean) => Promise<void> | void;
  onNotify: (msg: string, variant?: 'default' | 'blue-tick' | 'error') => void;
}

const SCALE_OPTIONS: Array<{
  value: 'net_co' | 'mini_cyber' | 'esports_arena';
  label: string;
  sub: string;
}> = [
  { value: 'net_co', label: 'Nét Cỏ / Quán Quen', sub: '< 40 máy' },
  { value: 'mini_cyber', label: 'Mini Cyber', sub: '40–100 máy' },
  { value: 'esports_arena', label: 'Cybergame Arena', sub: '100+ máy' },
];

const ALLEY_OPTIONS = [
  { value: 'mat_tien', label: 'Mặt tiền' },
  { value: 'ngo_oto', label: 'Ngõ ô tô' },
  { value: 'ngo_xe_may', label: 'Ngõ xe máy' },
  { value: 'hem_sau', label: 'Hẻm / Kiệt sâu' },
];

const QUICK_PRICES = [6000, 8000, 10000, 12000, 15000, 20000];

function looksLikeMapsOrCoords(text: string): boolean {
  const t = text.trim();
  if (!t) return false;
  if (/https?:\/\/.*(google\.|goo\.gl|maps\.app)/i.test(t)) return true;
  if (/^\s*-?\d{1,2}\.\d{3,}\s*[,;\s]\s*-?\d{1,3}\.\d{3,}\s*$/.test(t)) return true;
  if (/@-?\d{1,2}\.\d+,-?\d{1,3}\.\d+/.test(t)) return true;
  return false;
}

export function AddVenueModal({
  open,
  hiddenForMainMapPick,
  pickedFromMainMap,
  pins,
  regions,
  games,
  selectedCity,
  userCoords,
  currentGamer,
  onStartPickOnMainMap,
  onInspectExistingVenue,
  onRequireAuth,
  onClose,
  onSuccess,
  onNotify,
}: AddVenueModalProps) {
  const defaultRegionCode =
    selectedCity !== 'ALL' ? selectedCity : currentGamer?.city_code || 'HN';
  const defaultMeta = getRegionMeta(defaultRegionCode, regions);

  // Core location & smart lookup state
  const [smartQuery, setSmartQuery] = useState('');
  const [suggestions, setSuggestions] = useState<GeoSuggestion[]>([]);
  const [searchingGeo, setSearchingGeo] = useState(false);
  const [reversingGeo, setReversingGeo] = useState(false);
  const [parsingLink, setParsingLink] = useState(false);
  const [locatingGps, setLocatingGps] = useState(false);
  const [locationHint, setLocationHint] = useState<string>('Chạm bản đồ, lấy GPS hoặc dán link Google Maps');

  // Core minimal form fields
  const [name, setName] = useState('');
  const [scale, setScale] = useState<'esports_arena' | 'mini_cyber' | 'net_co'>('net_co');
  const [cityCode, setCityCode] = useState<string>(defaultRegionCode);
  const [districtName, setDistrictName] = useState('');
  const [wardName, setWardName] = useState('');
  const [streetAddress, setStreetAddress] = useState('');
  const [alleyType, setAlleyType] = useState('ngo_xe_may');
  const [minPrice, setMinPrice] = useState(10000);
  const [is24h, setIs24h] = useState(true);
  const [hasMobileWifi, setHasMobileWifi] = useState(true);
  const [lat, setLat] = useState<number>(userCoords?.lat ?? defaultMeta.center[1]);
  const [lng, setLng] = useState<number>(userCoords?.lng ?? defaultMeta.center[0]);
  const [deviceGpsCoords, setDeviceGpsCoords] = useState<{ lat: number; lng: number } | null>(null);

  // Progressive disclosure optional specs & manual coords
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [showManualCoords, setShowManualCoords] = useState(false);
  const [landmarkNote, setLandmarkNote] = useState('');
  const [nightCombo, setNightCombo] = useState(40000);
  const [totalPcs, setTotalPcs] = useState(40);
  const [gpuSpec, setGpuSpec] = useState('RTX 3060 12GB');
  const [monitorHz, setMonitorHz] = useState(240);
  const [submitting, setSubmitting] = useState(false);

  const smartInputRef = useRef<HTMLInputElement | null>(null);
  const addressEditedRef = useRef(false);
  const suppressSearchRef = useRef(false);
  const reverseTimerRef = useRef<number | null>(null);
  const initializedOpenRef = useRef(false);

  // Initialize starting coordinates whenever modal freshly opens
  useEffect(() => {
    if (open && !initializedOpenRef.current) {
      initializedOpenRef.current = true;
      const code = selectedCity !== 'ALL' ? selectedCity : currentGamer?.city_code || 'HN';
      const meta = getRegionMeta(code, regions);
      const startLat = userCoords?.lat ?? meta.center[1];
      const startLng = userCoords?.lng ?? meta.center[0];
      setCityCode(code);
      setLat(startLat);
      setLng(startLng);
      setDeviceGpsCoords(null);
      setSuggestions([]);
      setSmartQuery('');
      addressEditedRef.current = false;
      triggerReverseGeocode(startLat, startLng, false);
    } else if (!open) {
      initializedOpenRef.current = false;
    }
  }, [open]);

  // Apply coordinate returned from "Chấm trên bản đồ lớn"
  useEffect(() => {
    if (!pickedFromMainMap) return;
    suppressSearchRef.current = true;
    setSuggestions([]);
    setSmartQuery('');
    setLat(pickedFromMainMap.lat);
    setLng(pickedFromMainMap.lng);
    setLocationHint('Đã lấy vị trí vừa chạm trên bản đồ lớn');
    triggerReverseGeocode(pickedFromMainMap.lat, pickedFromMainMap.lng, true);
  }, [pickedFromMainMap?.seq]);

  const applyGeoPayload = (
    payload: {
      lat: number;
      lng: number;
      cityCode?: string;
      districtName?: string;
      wardName?: string;
      streetAddress?: string;
      suggestedName?: string | null;
      displayName?: string;
    },
    forceOverwriteAddress: boolean
  ) => {
    setLat(Number(payload.lat.toFixed(6)));
    setLng(Number(payload.lng.toFixed(6)));
    if (payload.cityCode) setCityCode(payload.cityCode);
    if (forceOverwriteAddress || !addressEditedRef.current) {
      if (payload.districtName) setDistrictName(payload.districtName);
      if (payload.wardName) setWardName(payload.wardName);
      if (payload.streetAddress) setStreetAddress(payload.streetAddress);
    } else {
      if (!districtName && payload.districtName) setDistrictName(payload.districtName);
      if (!streetAddress && payload.streetAddress) setStreetAddress(payload.streetAddress);
    }
    if (payload.suggestedName && !name.trim()) {
      setName(payload.suggestedName);
    }
    if (payload.displayName) {
      setLocationHint(payload.displayName);
    }
  };

  function triggerReverseGeocode(targetLat: number, targetLng: number, forceOverwrite: boolean) {
    if (reverseTimerRef.current) {
      window.clearTimeout(reverseTimerRef.current);
    }
    reverseTimerRef.current = window.setTimeout(async () => {
      setReversingGeo(true);
      try {
        const res = await xcoreApi.geo.reverse(targetLat, targetLng);
        applyGeoPayload(res, forceOverwrite);
      } catch {
        // Fallback to local nearest region meta
      } finally {
        setReversingGeo(false);
      }
    }, 280);
  }

  // Debounced OSM Nominatim address autocomplete when user types street/area
  useEffect(() => {
    if (suppressSearchRef.current) {
      suppressSearchRef.current = false;
      setSuggestions([]);
      return;
    }
    const q = smartQuery.trim();
    if (!open || q.length < 3 || looksLikeMapsOrCoords(q)) {
      setSuggestions([]);
      return;
    }
    const t = window.setTimeout(async () => {
      setSearchingGeo(true);
      try {
        const res = await xcoreApi.geo.search(q);
        setSuggestions(res.results || []);
      } catch {
        setSuggestions([]);
      } finally {
        setSearchingGeo(false);
      }
    }, 380);
    return () => window.clearTimeout(t);
  }, [smartQuery, open]);

  // Real-time 45m Anti-Duplicate radar against existing pins
  const duplicateNearby = useMemo(() => {
    let closest: { pin: CyberVenuePin; dist: number } | null = null;
    for (const p of pins) {
      const dist = haversineMeters(lat, lng, p.lat, p.lng);
      if (dist <= 45 && (!closest || dist < closest.dist)) {
        closest = { pin: p, dist };
      }
    }
    return closest;
  }, [pins, lat, lng]);

  // Nearby pins sent to mini-map radar (within ~12km so mini-map stays super snappy)
  const nearbyPinsForMiniMap = useMemo(
    () => pins.filter((p) => haversineMeters(lat, lng, p.lat, p.lng) <= 12000),
    [pins, lat, lng]
  );

  const activeGpsCoords = deviceGpsCoords ?? userCoords;

  // Check if user's real GPS qualifies for automatic 1st check-in (<= 200m)
  const gpsCheckinDistance = useMemo(() => {
    if (!activeGpsCoords) return null;
    return Math.round(haversineMeters(activeGpsCoords.lat, activeGpsCoords.lng, lat, lng));
  }, [activeGpsCoords, lat, lng]);
  const willCountFirstGpsCheckin = gpsCheckinDistance !== null && gpsCheckinDistance <= 200;

  const handleUseCurrentGps = () => {
    suppressSearchRef.current = true;
    setSuggestions([]);
    setSmartQuery('');
    if (!navigator.geolocation) {
      if (userCoords) {
        setLat(userCoords.lat);
        setLng(userCoords.lng);
        triggerReverseGeocode(userCoords.lat, userCoords.lng, true);
        setLocationHint('Đã dùng tọa độ GPS hiện tại của bạn');
      } else {
        onNotify('Trình duyệt không hỗ trợ GPS, hãy chạm trực tiếp lên bản đồ.', 'error');
      }
      return;
    }

    setLocatingGps(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const gLat = Number(pos.coords.latitude.toFixed(6));
        const gLng = Number(pos.coords.longitude.toFixed(6));
        setDeviceGpsCoords({ lat: gLat, lng: gLng });
        setLat(gLat);
        setLng(gLng);
        setLocationHint('Đã ghim theo GPS thiết bị (±20m)');
        try {
          const res = await xcoreApi.geo.reverse(gLat, gLng);
          applyGeoPayload(res, true);
        } finally {
          setLocatingGps(false);
        }
      },
      () => {
        setLocatingGps(false);
        if (userCoords) {
          setLat(userCoords.lat);
          setLng(userCoords.lng);
          triggerReverseGeocode(userCoords.lat, userCoords.lng, true);
          onNotify('Dùng lại tọa độ GPS gần nhất đã lưu trên Xcore.');
        } else {
          onNotify('Chưa lấy được GPS — bạn hãy tìm địa chỉ hoặc chấm lên bản đồ!', 'error');
        }
      },
      { enableHighAccuracy: true, timeout: 6500 }
    );
  };

  const handleParseMapsInput = async (rawText: string) => {
    const text = rawText.trim();
    if (!text) return;
    setParsingLink(true);
    try {
      const res = await xcoreApi.geo.parseMapsLink(text);
      applyGeoPayload(res, true);
      setSuggestions([]);
      onNotify(
        res.suggestedName
          ? `Đã lấy vị trí & tên gợi ý "${res.suggestedName}" từ Google Maps!`
          : 'Đã trích xuất tọa độ & địa chỉ từ Google Maps!'
      );
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Không giải mã được link Google Maps.',
        'error'
      );
    } finally {
      setParsingLink(false);
    }
  };

  const handleQuickPasteClipboard = async () => {
    if (navigator.clipboard?.readText) {
      try {
        const clip = (await navigator.clipboard.readText()).trim();
        if (clip) {
          setSmartQuery(clip);
          if (looksLikeMapsOrCoords(clip)) {
            await handleParseMapsInput(clip);
            return;
          }
        }
      } catch {
        // Permission denied in headless/sandbox — focus input so user can Ctrl+V
      }
    }
    smartInputRef.current?.focus();
    onNotify('Dán (Ctrl+V / Nhấn giữ) link Google Maps hoặc gõ địa chỉ vào ô tìm kiếm.');
  };

  const handleSelectSuggestion = (item: GeoSuggestion) => {
    suppressSearchRef.current = true;
    setSuggestions([]);
    setSmartQuery(item.label || item.displayName);
    addressEditedRef.current = false;
    applyGeoPayload(item, true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentGamer) {
      onRequireAuth('Vui lòng đăng nhập để đóng góp quán mới!');
      return;
    }
    if (!name.trim()) {
      onNotify('Vui lòng nhập tên quán nét / Cybergame!', 'error');
      return;
    }
    if (!streetAddress.trim()) {
      onNotify('Vui lòng nhập số nhà, tên đường hoặc chấm trên bản đồ để tự điền!', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const meta = getRegionMeta(cityCode, regions);
      const res = await xcoreApi.createVenue({
        name: name.trim(),
        venueScale: scale,
        cityCode,
        districtName: districtName.trim() || wardName.trim() || meta.shortName,
        wardName: wardName.trim(),
        streetAddress: streetAddress.trim(),
        alleyAccessType: alleyType,
        alleyLandmarkNote: landmarkNote.trim(),
        lat,
        lng,
        totalPcs,
        minPriceVnd: minPrice,
        maxPriceVnd: Math.max(minPrice + 6000, minPrice * 2),
        nightComboVnd: nightCombo,
        is24h,
        hasMobileWifiLounge: hasMobileWifi,
        submittedByUserId: currentGamer.id,
        submitterGpsLat: activeGpsCoords?.lat ?? null,
        submitterGpsLng: activeGpsCoords?.lng ?? null,
        supportedGames: games.slice(0, 6).map((g) => g.slug),
        primaryZone: {
          zoneName: 'Dàn Tiêu Chuẩn Gaming',
          pricePerHourVnd: minPrice,
          gpuSpec,
          monitorHz,
        },
      });

      setName('');
      setStreetAddress('');
      setDistrictName('');
      setWardName('');
      setLandmarkNote('');
      await onSuccess(res.venueId, cityCode, willCountFirstGpsCheckin);
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Không thể ghim quán mới.',
        'error'
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (!open || hiddenForMainMapPick) return null;

  return (
    <div
      className="modal-backdrop add-venue-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-venue-modal-title"
    >
      <form className="modal-card add-venue-modal" onSubmit={handleSubmit}>
        {/* Header */}
        <div className="add-venue-header">
          <div>
            <h2 id="add-venue-modal-title">Ghim Quán Nét / Cybergame Mới</h2>
            <p className="add-venue-subtitle">
              Lấy vị trí trong 5 giây qua GPS, dán link Google Maps, tìm địa chỉ hoặc kéo ghim trên bản đồ
            </p>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            aria-label="Đóng cửa sổ thêm quán"
            onClick={onClose}
          >
            <X size={17} />
          </button>
        </div>

        {/* 2-Column Body: Left Pin & Address Finder, Right 15s Details */}
        <div className="add-venue-body">
          {/* LEFT COLUMN: 4-Way Location Finder + Interactive Mini-Map */}
          <div className="add-venue-loc-col">
            <div className="add-venue-quick-actions">
              <button
                type="button"
                id="btn-add-venue-gps"
                className="quick-loc-btn primary"
                disabled={locatingGps}
                onClick={handleUseCurrentGps}
              >
                <LocateFixed size={14} />
                {locatingGps ? 'Đang lấy GPS...' : 'GPS Tại Quán'}
              </button>
              <button
                type="button"
                id="btn-add-venue-paste-gmaps"
                className="quick-loc-btn"
                disabled={parsingLink}
                onClick={() => void handleQuickPasteClipboard()}
              >
                <Link2 size={14} />
                {parsingLink ? 'Đang giải mã...' : 'Dán Link Maps'}
              </button>
              <button
                type="button"
                id="btn-add-venue-pick-main-map"
                className="quick-loc-btn"
                onClick={onStartPickOnMainMap}
              >
                <Crosshair size={14} />
                Chấm Bản Đồ Lớn
              </button>
            </div>

            {/* Smart Unified Search + Google Maps Link Input */}
            <div className="smart-geo-box">
              <div className="smart-geo-input-row">
                <Search size={14} className="reui-muted-icon" />
                <input
                  ref={smartInputRef}
                  id="add-venue-smart-search"
                  type="text"
                  className="smart-geo-input"
                  placeholder="Gõ địa chỉ (175 Xuân Thủy...) hoặc dán link Google Maps..."
                  value={smartQuery}
                  onChange={(e) => setSmartQuery(e.target.value)}
                  onPaste={(e) => {
                    const pasted = e.clipboardData.getData('text');
                    if (looksLikeMapsOrCoords(pasted)) {
                      e.preventDefault();
                      setSmartQuery(pasted);
                      void handleParseMapsInput(pasted);
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && looksLikeMapsOrCoords(smartQuery)) {
                      e.preventDefault();
                      void handleParseMapsInput(smartQuery);
                    }
                  }}
                />
                {looksLikeMapsOrCoords(smartQuery) && (
                  <button
                    type="button"
                    className="btn btn-primary btn-xs"
                    disabled={parsingLink}
                    onClick={() => void handleParseMapsInput(smartQuery)}
                  >
                    {parsingLink ? 'Đang lấy...' : 'Lấy tọa độ'}
                  </button>
                )}
                {searchingGeo && !looksLikeMapsOrCoords(smartQuery) && (
                  <span className="smart-geo-status">Tìm...</span>
                )}
              </div>

              {suggestions.length > 0 && (
                <div className="smart-geo-dropdown" role="listbox">
                  {suggestions.map((s) => (
                    <button
                      key={s.placeId}
                      type="button"
                      className="smart-geo-option"
                      onClick={() => handleSelectSuggestion(s)}
                    >
                      <MapPin size={13} style={{ flexShrink: 0, color: '#34d399' }} />
                      <div className="smart-geo-option-text">
                        <strong>{s.streetAddress || s.label}</strong>
                        <span>{s.displayName}</span>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Interactive MapLibre Pin Picker */}
            <Suspense
              fallback={
                <div className="pin-picker-fallback">Đang tải bản đồ ghim vị trí...</div>
              }
            >
              <VenuePinPickerMap
                lat={lat}
                lng={lng}
                nearbyPins={nearbyPinsForMiniMap}
                hasDuplicateConflict={Boolean(duplicateNearby)}
                onChangeCoords={(nextLat, nextLng) => {
                  setLat(nextLat);
                  setLng(nextLng);
                  setLocationHint('Đang dò tên đường & phường mới tại vị trí ghim...');
                  triggerReverseGeocode(nextLat, nextLng, true);
                }}
              />
            </Suspense>

            {/* Real-time 45m Anti-Duplicate Radar OR Valid Status */}
            {duplicateNearby ? (
              <div className="dup-radar-alert" role="alert">
                <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'flex-start' }}>
                  <AlertTriangle size={16} style={{ color: '#fbbf24', flexShrink: 0, marginTop: 2 }} />
                  <div style={{ fontSize: '0.78rem', lineHeight: 1.4 }}>
                    <strong>Đã có quán &ldquo;{duplicateNearby.pin.name}&rdquo; cách {Math.round(duplicateNearby.dist)}m</strong>
                    <div style={{ color: 'var(--reui-fg-muted)' }}>
                      Hệ thống chống ghim trùng 45m. Hãy vào xác nhận GPS cho quán này thay vì tạo mới!
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-secondary btn-xs"
                  onClick={() => onInspectExistingVenue(duplicateNearby.pin.id)}
                >
                  Mở &amp; Check-in quán này
                </button>
              </div>
            ) : (
              <div className="pin-status-strip">
                <span className="pin-status-dot ok" />
                <span className="truncate-line">
                  {reversingGeo ? 'Đang nhận diện địa chỉ...' : locationHint}
                </span>
              </div>
            )}
          </div>

          {/* RIGHT COLUMN: Streamlined 15s Form */}
          <div className="add-venue-form-col">
            <div className="form-field">
              <label htmlFor="new-venue-name">1. Tên quán nét / Cybergame *</label>
              <input
                id="new-venue-name"
                required
                className="input-control"
                placeholder="VD: Vikings Gaming Ngõ 175 Xuân Thủy"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>

            <div className="form-field">
              <label>2. Quy mô &amp; Tiện ích nổi bật</label>
              <div className="scale-pill-grid">
                {SCALE_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    className={`scale-pill-card ${scale === opt.value ? 'active' : ''}`}
                    onClick={() => setScale(opt.value)}
                  >
                    <strong>{opt.label}</strong>
                    <span>{opt.sub}</span>
                  </button>
                ))}
              </div>
              <div className="toggle-pill-row">
                <button
                  type="button"
                  className={`chip-toggle ${is24h ? 'active' : ''}`}
                  onClick={() => setIs24h((v) => !v)}
                >
                  Mở cửa 24/7
                </button>
                <button
                  type="button"
                  className={`chip-toggle ${hasMobileWifi ? 'active' : ''}`}
                  onClick={() => setHasMobileWifi((v) => !v)}
                >
                  Wi-Fi riêng Game Mobile
                </button>
              </div>
            </div>

            <div className="form-field">
              <label>3. Địa chỉ (Tự điền từ ghim — bổ sung số nhà/ngõ nếu thiếu)</label>
              <div className="form-grid-2">
                <select
                  id="new-venue-city"
                  aria-label="Tỉnh / Thành phố (34 ĐVHC mới)"
                  className="select-control"
                  value={cityCode}
                  onChange={(e) => {
                    const nextCode = e.target.value;
                    setCityCode(nextCode);
                    const m = getRegionMeta(nextCode, regions);
                    setLat(m.center[1]);
                    setLng(m.center[0]);
                  }}
                >
                  {regions.map((r) => (
                    <option key={r.code} value={r.code}>
                      {r.name}
                    </option>
                  ))}
                </select>
                <input
                  id="new-venue-district"
                  aria-label="Phường / Xã / Khu vực"
                  className="input-control"
                  placeholder="Phường / Xã (VD: P. Cầu Giấy)"
                  value={districtName}
                  onChange={(e) => {
                    addressEditedRef.current = true;
                    setDistrictName(e.target.value);
                  }}
                />
              </div>

              <input
                id="new-venue-address"
                required
                className="input-control"
                placeholder="Số nhà, ngõ / hẻm, tên đường * (VD: Số 14 Ngõ 175 Xuân Thủy)"
                value={streetAddress}
                onChange={(e) => {
                  addressEditedRef.current = true;
                  setStreetAddress(e.target.value);
                }}
              />

              <div className="alley-chip-row">
                {ALLEY_OPTIONS.map((al) => (
                  <button
                    key={al.value}
                    type="button"
                    className={`chip-toggle ${alleyType === al.value ? 'active' : ''}`}
                    onClick={() => setAlleyType(al.value)}
                  >
                    {al.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="form-field">
              <label htmlFor="new-venue-min-price">4. Giá giờ chơi từ (VNĐ/giờ)</label>
              <div className="price-quick-row">
                <input
                  id="new-venue-min-price"
                  type="number"
                  step={500}
                  min={2000}
                  className="input-control mono"
                  style={{ width: 118, flexShrink: 0 }}
                  value={minPrice}
                  onChange={(e) => setMinPrice(Number(e.target.value))}
                />
                <div className="price-presets">
                  {QUICK_PRICES.map((p) => (
                    <button
                      key={p}
                      type="button"
                      className={`chip-toggle ${minPrice === p ? 'active' : ''}`}
                      onClick={() => setMinPrice(p)}
                    >
                      {p / 1000}k
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Collapsible Optional Section */}
            <div className="advanced-accordion">
              <button
                type="button"
                className="advanced-accordion-btn"
                onClick={() => setShowAdvanced((v) => !v)}
              >
                <span>Thêm cấu hình máy, combo đêm &amp; chỉ dẫn gửi xe (Không bắt buộc)</span>
                {showAdvanced ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
              </button>

              {showAdvanced && (
                <div className="advanced-accordion-body">
                  <div className="form-field">
                    <label htmlFor="new-venue-landmark">Chỉ dẫn tìm ngõ &amp; chỗ gửi xe</label>
                    <input
                      id="new-venue-landmark"
                      className="input-control"
                      placeholder="VD: Cạnh chợ Nhà Xanh rẽ vào 50m, gửi xe tầng 1..."
                      value={landmarkNote}
                      onChange={(e) => setLandmarkNote(e.target.value)}
                    />
                  </div>
                  <div className="form-grid-2">
                    <div className="form-field">
                      <label htmlFor="new-venue-combo">Combo đêm (VNĐ)</label>
                      <input
                        id="new-venue-combo"
                        type="number"
                        step={1000}
                        className="input-control mono"
                        value={nightCombo}
                        onChange={(e) => setNightCombo(Number(e.target.value))}
                      />
                    </div>
                    <div className="form-field">
                      <label htmlFor="new-venue-gpu">VGA chính</label>
                      <input
                        id="new-venue-gpu"
                        className="input-control"
                        value={gpuSpec}
                        onChange={(e) => setGpuSpec(e.target.value)}
                      />
                    </div>
                  </div>
                  <div className="form-grid-2">
                    <div className="form-field">
                      <label htmlFor="new-venue-hz">Màn hình (Hz)</label>
                      <input
                        id="new-venue-hz"
                        type="number"
                        className="input-control mono"
                        value={monitorHz}
                        onChange={(e) => setMonitorHz(Number(e.target.value))}
                      />
                    </div>
                    <div className="form-field">
                      <label htmlFor="new-venue-pcs">Tổng số máy</label>
                      <input
                        id="new-venue-pcs"
                        type="number"
                        className="input-control mono"
                        value={totalPcs}
                        onChange={(e) => setTotalPcs(Number(e.target.value))}
                      />
                    </div>
                  </div>
                </div>
              )}

              <button
                type="button"
                className="manual-coords-link"
                onClick={() => setShowManualCoords((v) => !v)}
              >
                {showManualCoords
                  ? 'Ẩn tọa độ thủ công'
                  : `Tinh chỉnh tọa độ thủ công (${lat.toFixed(5)}, ${lng.toFixed(5)})`}
              </button>

              {showManualCoords && (
                <div className="form-grid-2" style={{ marginTop: '0.45rem' }}>
                  <div className="form-field">
                    <label htmlFor="new-venue-lat">Vĩ độ (Lat)</label>
                    <input
                      id="new-venue-lat"
                      type="number"
                      step="0.00001"
                      className="input-control mono"
                      value={lat}
                      onChange={(e) => setLat(Number(e.target.value))}
                    />
                  </div>
                  <div className="form-field">
                    <label htmlFor="new-venue-lng">Kinh độ (Lng)</label>
                    <input
                      id="new-venue-lng"
                      type="number"
                      step="0.00001"
                      className="input-control mono"
                      value={lng}
                      onChange={(e) => setLng(Number(e.target.value))}
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Sticky Footer */}
        <div className="add-venue-footer">
          <div className="add-venue-gps-badge">
            {willCountFirstGpsCheckin ? (
              <span className="gps-badge-verified">
                <Sparkles size={13} />
                Đang ở gần quán ({gpsCheckinDistance}m) · Tự động tính 1/2 Check-in GPS!
              </span>
            ) : (
              <span className="gps-badge-pending">
                Ghim mới ở trạng thái Chờ cộng đồng GPS Check-in
              </span>
            )}
          </div>
          <div className="add-venue-footer-actions">
            <button type="button" className="btn btn-ghost" onClick={onClose}>
              Hủy
            </button>
            <button
              type="submit"
              id="btn-submit-new-venue"
              className="btn btn-primary"
              disabled={submitting || Boolean(duplicateNearby)}
            >
              <CheckCircle2 size={16} />
              {submitting ? 'Đang ghim...' : 'Ghim Quán Lên Bản Đồ'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}

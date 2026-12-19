import { useEffect, useMemo, useRef, useState } from 'react';
import { formatVnd, getRegionMeta } from '../api/client';
import {
  VIETNAM_CYBERMAP_STYLE,
  VIETNAM_DISTRICT_LANDMARKS,
} from '../utils/vietnamMapStyle';
import {
  VIETNAM_SOVEREIGNTY_LABELS,
  fetchVietnamProvincesGeoJson,
  type VietnamProvincesCollection,
} from '../utils/vietnamSovereigntyData';
import type { AdminRegion, CityCode, CyberVenuePin } from '../types/xcore';

interface SvgVietnamCartographyProps {
  venues: CyberVenuePin[];
  selectedVenue: CyberVenuePin | null;
  selectedCity: CityCode;
  regions?: AdminRegion[];
  userCoords?: { lat: number; lng: number } | null;
  onSelectVenue: (venue: CyberVenuePin) => void;
  onRecenterGps?: () => void;
  fallbackReason?: string;
}

export function detectWebGLSupport(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl =
      canvas.getContext('webgl2') ||
      canvas.getContext('webgl') ||
      canvas.getContext('experimental-webgl');
    return Boolean(gl);
  } catch {
    return false;
  }
}

export function SvgVietnamCartography({
  venues,
  selectedVenue,
  selectedCity,
  regions = [],
  userCoords = null,
  onSelectVenue,
  onRecenterGps,
  fallbackReason,
}: SvgVietnamCartographyProps) {
  const [zoomScale, setZoomScale] = useState(1);
  const [provincesGeo, setProvincesGeo] = useState<VietnamProvincesCollection | null>(null);
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [dims, setDims] = useState<{ w: number; h: number }>({ w: 800, h: 500 });

  useEffect(() => {
    let alive = true;
    fetchVietnamProvincesGeoJson().then((data) => {
      if (alive && data) setProvincesGeo(data);
    });
    return () => {
      alive = false;
    };
  }, []);

  // Keep SVG viewBox strictly 1:1 with container pixels so circles, user dot, and pins never drift apart
  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;
    const sync = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 50 && rect.height > 50) {
        setDims({ w: Math.round(rect.width), h: Math.round(rect.height) });
      }
    };
    sync();
    const ro = new ResizeObserver(sync);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const activeRegionCode: string =
    selectedCity !== 'ALL'
      ? selectedCity
      : selectedVenue?.city_code || 'HN';

  const regionMeta = useMemo(
    () => getRegionMeta(activeRegionCode, regions),
    [activeRegionCode, regions]
  );

  const isOverview = selectedCity === 'ALL';

  const center = useMemo<[number, number]>(() => {
    if (isOverview) return [109.6, 15.4];
    if (selectedVenue && selectedVenue.city_code === activeRegionCode) {
      return [selectedVenue.lng, selectedVenue.lat];
    }
    if (userCoords && selectedCity === activeRegionCode) {
      return [userCoords.lng, userCoords.lat];
    }
    return regionMeta.center;
  }, [activeRegionCode, isOverview, regionMeta, selectedCity, selectedVenue, userCoords]);

  const width = dims.w;
  const height = dims.h;
  // Span full Vietnam + Hoang Sa + Truong Sa when ALL, or street-neighborhood view when city selected
  const spanDeg = (isOverview ? 17.5 : 0.085) / zoomScale;
  const pxPerDeg = Math.min(width, height) / spanDeg;

  const project = (lng: number, lat: number): [number, number] => {
    const cosLat = Math.cos((center[1] * Math.PI) / 180);
    const x = width / 2 + (lng - center[0]) * cosLat * pxPerDeg;
    const y = height / 2 - (lat - center[1]) * pxPerDeg;
    return [Number(x.toFixed(1)), Number(y.toFixed(1))];
  };

  const waterFeatures = useMemo(() => {
    const src = VIETNAM_CYBERMAP_STYLE.sources['vn-water'] as {
      data: { features: Array<{ geometry: { coordinates: number[][][] } }> };
    };
    return src.data.features;
  }, []);

  const roadFeatures = useMemo(() => {
    const src = VIETNAM_CYBERMAP_STYLE.sources['vn-roads'] as {
      data: {
        features: Array<{
          properties: { tier: string };
          geometry: { coordinates: number[][] };
        }>;
      };
    };
    return src.data.features;
  }, []);

  const visibleVenues = useMemo(
    () =>
      selectedCity === 'ALL'
        ? venues
        : venues.filter((v) => v.city_code === activeRegionCode),
    [venues, selectedCity, activeRegionCode]
  );

  const pxPerKm = pxPerDeg / 111.32;

  return (
    <div
      ref={hostRef}
      className="map-canvas"
      id="xcore-svg-cartography"
      role="region"
      aria-label={`Bản đồ Việt Nam khu vực ${isOverview ? 'Toàn quốc (34 tỉnh/TP, Hoàng Sa & Trường Sa)' : regionMeta.name}`}
      style={{ position: 'relative', overflow: 'hidden', background: '#070b11' }}
    >
      <svg
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio="none"
        style={{ width: '100%', height: '100%', display: 'block' }}
      >
        <defs>
          <radialGradient id="gpsRingGrad" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="rgba(16, 185, 129, 0.25)" />
            <stop offset="100%" stopColor="rgba(16, 185, 129, 0.03)" />
          </radialGradient>
        </defs>

        {/* Real 34 Post-07/2025 Vietnam Province Polygons + Hoang Sa & Truong Sa */}
        {provincesGeo?.features.map((feat) => {
          const isSelected = feat.properties.code === selectedCity;
          const multi =
            feat.geometry.type === 'MultiPolygon'
              ? (feat.geometry.coordinates as number[][][][])
              : [feat.geometry.coordinates as number[][][]];
          return (
            <g key={feat.properties.code}>
              {multi.map((poly, pIdx) => {
                const ring = poly[0];
                if (!ring || ring.length < 3) return null;
                const d = ring
                  .map(([lng, lat]) => project(lng, lat).join(','))
                  .join(' ');
                return (
                  <polygon
                    key={`${feat.properties.code}-${pIdx}`}
                    points={d}
                    fill={
                      isSelected
                        ? 'rgba(16, 185, 129, 0.16)'
                        : 'rgba(20, 34, 52, 0.55)'
                    }
                    stroke={isSelected ? '#34d399' : '#2d4a66'}
                    strokeWidth={isOverview ? 0.9 : 1.1}
                  />
                );
              })}
            </g>
          );
        })}

        {!isOverview &&
          waterFeatures.map((f, idx) => {
            const pts = f.geometry.coordinates[0]
              .map(([lng, lat]) => project(lng, lat).join(','))
              .join(' ');
            return (
              <polygon
                key={`w-${idx}`}
                points={pts}
                fill="#092130"
                stroke="#17445d"
                strokeWidth={1.4}
              />
            );
          })}

        {!isOverview &&
          roadFeatures.map((r, idx) => {
            const pts = r.geometry.coordinates
              .map(([lng, lat]) => project(lng, lat).join(','))
              .join(' ');
            const isPrimary = r.properties.tier === 'primary';
            return (
              <g key={`r-${idx}`}>
                {isPrimary && (
                  <polyline
                    points={pts}
                    fill="none"
                    stroke="#16202c"
                    strokeWidth={8}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}
                <polyline
                  points={pts}
                  fill="none"
                  stroke={isPrimary ? '#2c3d52' : '#1f2b3a'}
                  strokeWidth={isPrimary ? 4 : 2.2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </g>
            );
          })}

        {!isOverview &&
          VIETNAM_DISTRICT_LANDMARKS.map((lm) => {
            const [x, y] = project(lm.lng, lm.lat);
            if (x < -100 || x > width + 100 || y < -60 || y > height + 60) {
              return null;
            }
            return (
              <text
                key={lm.label}
                x={x}
                y={y}
                fill="rgba(186, 206, 228, 0.38)"
                fontSize="11"
                fontFamily="JetBrains Mono, monospace"
                fontWeight={600}
                letterSpacing="1.2"
                textAnchor="middle"
              >
                {lm.label}
              </text>
            );
          })}

        {/* Hoang Sa & Truong Sa Sovereignty Markers when zoomed out */}
        {isOverview &&
          VIETNAM_SOVEREIGNTY_LABELS.map((item) => {
            const [sx, sy] = project(item.lng, item.lat);
            return (
              <g key={item.id}>
                {item.kind === 'archipelago' && (
                  <circle
                    cx={sx}
                    cy={sy}
                    r={item.id === 'truong-sa' ? 32 : 20}
                    fill="rgba(56, 189, 248, 0.08)"
                    stroke="rgba(56, 189, 248, 0.45)"
                    strokeWidth={1.1}
                    strokeDasharray="4 3"
                  />
                )}
                <text
                  x={sx}
                  y={sy}
                  fill={item.kind === 'archipelago' ? '#fde68a' : 'rgba(125,211,252,0.55)'}
                  fontSize="12"
                  fontWeight={700}
                  textAnchor="middle"
                >
                  {item.kind === 'archipelago' ? `★ ${item.title}` : item.title}
                </text>
              </g>
            );
          })}

        {/* User GPS 1km & 3km Distance Rings + Exact Centered Core Dot */}
        {userCoords &&
          (() => {
            const [ux, uy] = project(userCoords.lng, userCoords.lat);
            if (ux < -300 || ux > width + 300 || uy < -300 || uy > height + 300) {
              return null;
            }
            const r1 = Math.max(8, Math.round(pxPerKm));
            const r3 = Math.max(20, Math.round(pxPerKm * 3));
            return (
              <g>
                {!isOverview && (
                  <>
                    <circle
                      cx={ux}
                      cy={uy}
                      r={r3}
                      fill="rgba(16, 185, 129, 0.04)"
                      stroke="rgba(16, 185, 129, 0.25)"
                      strokeWidth={1.2}
                      strokeDasharray="6 5"
                    />
                    <circle
                      cx={ux}
                      cy={uy}
                      r={r1}
                      fill="rgba(16, 185, 129, 0.08)"
                      stroke="rgba(16, 185, 129, 0.45)"
                      strokeWidth={1.4}
                      strokeDasharray="4 4"
                    />
                  </>
                )}
                <circle cx={ux} cy={uy} r={13} fill="rgba(16, 185, 129, 0.24)" />
                <circle
                  cx={ux}
                  cy={uy}
                  r={6.5}
                  fill="#34d399"
                  stroke="#091016"
                  strokeWidth={2.2}
                />
              </g>
            );
          })()}

        {/* 200m Mandatory GPS Check-in Geofence Visualization around Selected Venue */}
        {selectedVenue &&
          !isOverview &&
          (() => {
            const [sx, sy] = project(selectedVenue.lng, selectedVenue.lat);
            const radiusPx = Math.max(24, Math.round(pxPerKm * 0.2));
            return (
              <circle
                cx={sx}
                cy={sy}
                r={radiusPx}
                fill="url(#gpsRingGrad)"
                stroke="rgba(56, 189, 248, 0.65)"
                strokeWidth={1.6}
                strokeDasharray="4 3"
              />
            );
          })()}
      </svg>

      {/* Exact-Pixel User Location Label */}
      {userCoords &&
        !isOverview &&
        (() => {
          const [ux, uy] = project(userCoords.lng, userCoords.lat);
          if (ux < 8 || ux > width - 8 || uy < 8 || uy > height - 8) return null;
          return (
            <div
              className="user-gps-label-pill"
              style={{
                position: 'absolute',
                left: `${ux}px`,
                top: `${uy + 12}px`,
                transform: 'translateX(-50%)',
                zIndex: 6,
                pointerEvents: 'none',
              }}
              title="Vị trí của tôi"
            >
              Vị trí của tôi
            </div>
          );
        })()}

      {/* Interactive HTML Venue Price & Verification Pins (exact 1:1 pixel sync with SVG) */}
      {visibleVenues.map((venue) => {
        const [x, y] = project(venue.lng, venue.lat);
        if (x < 12 || x > width - 12 || y < 14 || y > height - 14) return null;

        const statusSymbol =
          venue.verification_status === 'official_partner'
            ? '★'
            : venue.verification_status === 'community_verified'
              ? '✓'
              : '?';
        const shortK =
          venue.min_price_vnd > 0 ? `${Math.round(venue.min_price_vnd / 1000)}k/h` : '';

        return (
          <button
            key={venue.id}
            type="button"
            className={`xcore-map-pin ${venue.verification_status} ${
              selectedVenue?.id === venue.id ? 'selected' : ''
            }`}
            style={{
              position: 'absolute',
              left: `${x}px`,
              top: `${y}px`,
              transform: 'translate(-50%, -50%)',
              zIndex: selectedVenue?.id === venue.id ? 8 : 4,
            }}
            onClick={() => onSelectVenue(venue)}
            title={
              venue.min_price_vnd > 0
                ? `${venue.name} — ${formatVnd(venue.min_price_vnd)}/h`
                : venue.name
            }
          >
            <span>{statusSymbol}</span>
            {shortK && <span>{shortK}</span>}
          </button>
        );
      })}

      {/* Minimal SVG Fallback Pill */}
      <div className="map-status-pill">
        <span>
          VN Offline · {isOverview ? 'Toàn quốc (34 tỉnh)' : regionMeta.shortName}
          {fallbackReason ? ` (${fallbackReason})` : ''}
        </span>
      </div>

      {/* Minimal Zoom + Recenter Controls */}
      <div
        style={{
          position: 'absolute',
          top: 12,
          right: 12,
          zIndex: 10,
          display: 'flex',
          flexDirection: 'column',
          gap: '0.35rem',
        }}
      >
        {onRecenterGps && (
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            style={{ width: 34, height: 34, padding: 0 }}
            title="Cập nhật vị trí GPS của tôi"
            onClick={onRecenterGps}
          >
            ◎
          </button>
        )}
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          style={{ width: 34, height: 34, padding: 0 }}
          title="Phóng to bản đồ"
          onClick={() => setZoomScale((z) => Math.min(2.6, Number((z + 0.3).toFixed(2))))}
        >
          +
        </button>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          style={{ width: 34, height: 34, padding: 0 }}
          title="Thu nhỏ bản đồ"
          onClick={() => setZoomScale((z) => Math.max(0.65, Number((z - 0.3).toFixed(2))))}
        >
          −
        </button>
      </div>
    </div>
  );
}

import { useMemo, useState } from 'react';
import { formatVnd, getRegionMeta } from '../api/client';
import {
  VIETNAM_CYBERMAP_STYLE,
  VIETNAM_DISTRICT_LANDMARKS,
} from '../utils/vietnamMapStyle';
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

  const activeRegionCode: string =
    selectedCity !== 'ALL'
      ? selectedCity
      : selectedVenue?.city_code || 'HN';

  const regionMeta = useMemo(
    () => getRegionMeta(activeRegionCode, regions),
    [activeRegionCode, regions]
  );

  const center = useMemo<[number, number]>(() => {
    if (selectedVenue && (selectedCity === 'ALL' || selectedVenue.city_code === activeRegionCode)) {
      return [
        (regionMeta.center[0] + selectedVenue.lng) / 2,
        (regionMeta.center[1] + selectedVenue.lat) / 2,
      ];
    }
    if (userCoords && selectedCity === activeRegionCode) {
      return [
        (regionMeta.center[0] * 0.4 + userCoords.lng * 0.6),
        (regionMeta.center[1] * 0.4 + userCoords.lat * 0.6),
      ];
    }
    return regionMeta.center;
  }, [activeRegionCode, regionMeta, selectedCity, selectedVenue, userCoords]);

  const spanDeg = 0.11 / zoomScale;
  const width = 900;
  const height = 670;

  const project = (lng: number, lat: number): [number, number] => {
    const cosLat = Math.cos((center[1] * Math.PI) / 180);
    const x = width / 2 + ((lng - center[0]) * cosLat * width) / spanDeg;
    const y = height / 2 - ((lat - center[1]) * width) / spanDeg;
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

  const pxPerKm = (1 / 111.32) * (width / spanDeg);

  return (
    <div
      className="map-canvas"
      id="xcore-svg-cartography"
      role="region"
      aria-label={`Bản đồ phòng máy khu vực ${regionMeta.name}`}
      style={{ position: 'relative', overflow: 'hidden', background: '#0e141b' }}
    >
      <svg
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio="xMidYMid slice"
        style={{ width: '100%', height: '100%', display: 'block' }}
      >
        <defs>
          <radialGradient id="gpsRingGrad" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="rgba(16, 185, 129, 0.25)" />
            <stop offset="100%" stopColor="rgba(16, 185, 129, 0.03)" />
          </radialGradient>
        </defs>

        {waterFeatures.map((f, idx) => {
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

        {roadFeatures.map((r, idx) => {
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

        {VIETNAM_DISTRICT_LANDMARKS.map((lm) => {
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

        {/* User GPS 1km & 3km Distance Rings */}
        {userCoords &&
          (() => {
            const [ux, uy] = project(userCoords.lng, userCoords.lat);
            if (ux < -300 || ux > width + 300 || uy < -300 || uy > height + 300) {
              return null;
            }
            const r1 = Math.max(20, Math.round(pxPerKm));
            const r3 = Math.max(60, Math.round(pxPerKm * 3));
            return (
              <g>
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
              </g>
            );
          })()}

        {/* 200m Mandatory GPS Check-in Geofence Visualization around Selected Venue */}
        {selectedVenue &&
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

      {/* Pulsing User Location Marker */}
      {userCoords &&
        (() => {
          const [ux, uy] = project(userCoords.lng, userCoords.lat);
          const leftPct = (ux / width) * 100;
          const topPct = (uy / height) * 100;
          if (leftPct < 1 || leftPct > 99 || topPct < 1 || topPct > 99) return null;
          return (
            <div
              className="user-gps-marker"
              style={{
                position: 'absolute',
                left: `${leftPct}%`,
                top: `${topPct}%`,
                transform: 'translate(-50%, -50%)',
                zIndex: 6,
                pointerEvents: 'none',
              }}
              title="Vị trí của tôi"
            >
              <span className="user-gps-pulse" />
              <span className="user-gps-core" />
              <span className="user-gps-label">Vị trí của tôi</span>
            </div>
          );
        })()}

      {/* Interactive HTML Venue Price & Verification Pins */}
      {visibleVenues.map((venue) => {
        const [x, y] = project(venue.lng, venue.lat);
        const leftPct = (x / width) * 100;
        const topPct = (y / height) * 100;
        if (leftPct < 2 || leftPct > 98 || topPct < 4 || topPct > 96) return null;

        const statusSymbol =
          venue.verification_status === 'official_partner'
            ? '★'
            : venue.verification_status === 'community_verified'
              ? '✓'
              : '?';
        const shortK = `${Math.round(venue.min_price_vnd / 1000)}k/h`;

        return (
          <button
            key={venue.id}
            type="button"
            className={`xcore-map-pin ${venue.verification_status} ${
              selectedVenue?.id === venue.id ? 'active' : ''
            }`}
            style={{
              position: 'absolute',
              left: `${leftPct}%`,
              top: `${topPct}%`,
              transform: 'translate(-50%, -50%)',
            }}
            title={`${venue.name} (${formatVnd(venue.min_price_vnd)}/giờ)`}
            onClick={() => onSelectVenue(venue)}
          >
            {statusSymbol} {shortK}
          </button>
        );
      })}

      {/* Mode Badge */}
      <div className="map-engine-badge">
        SVG Offline · {regionMeta.shortName}
        {fallbackReason ? ` (${fallbackReason})` : ''}
      </div>

      {/* Zoom & GPS Controls */}
      <div className="map-fab-stack">
        {onRecenterGps && (
          <button
            type="button"
            className="map-fab-btn"
            title="Cập nhật & định vị lại vị trí của tôi"
            onClick={onRecenterGps}
          >
            ◎
          </button>
        )}
        <button
          type="button"
          className="map-fab-btn"
          aria-label="Phóng to bản đồ"
          onClick={() => setZoomScale((z) => Math.min(2.6, Number((z + 0.3).toFixed(2))))}
        >
          +
        </button>
        <button
          type="button"
          className="map-fab-btn"
          aria-label="Thu nhỏ bản đồ"
          onClick={() => setZoomScale((z) => Math.max(0.55, Number((z - 0.3).toFixed(2))))}
        >
          −
        </button>
      </div>
    </div>
  );
}

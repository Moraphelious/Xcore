import { useMemo, useState } from 'react';
import { CITY_META, formatVnd } from '../api/client';
import {
  VIETNAM_CYBERMAP_STYLE,
  VIETNAM_DISTRICT_LANDMARKS,
} from '../utils/vietnamMapStyle';
import type { CityCode, CyberVenue } from '../types/xcore';

interface SvgVietnamCartographyProps {
  venues: CyberVenue[];
  selectedVenue: CyberVenue | null;
  selectedCity: CityCode;
  onSelectVenue: (venue: CyberVenue) => void;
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
  onSelectVenue,
}: SvgVietnamCartographyProps) {
  const [zoomScale, setZoomScale] = useState(1);

  const activeCity: 'HN' | 'HCM' | 'DN' =
    selectedCity !== 'ALL'
      ? selectedCity
      : selectedVenue?.city_code || 'HN';

  const center = useMemo<[number, number]>(() => {
    if (selectedVenue && selectedVenue.city_code === activeCity) {
      const cityCenter = CITY_META[activeCity].center;
      return [
        (cityCenter[0] + selectedVenue.lng) / 2,
        (cityCenter[1] + selectedVenue.lat) / 2,
      ];
    }
    return CITY_META[activeCity].center;
  }, [activeCity, selectedVenue]);

  // Project (lng, lat) to 900x670 SVG viewport
  const spanDeg = 0.088 / zoomScale;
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
    () => venues.filter((v) => v.city_code === activeCity),
    [venues, activeCity]
  );

  return (
    <div
      className="map-canvas"
      id="xcore-svg-cartography"
      role="region"
      aria-label={`Bản đồ phòng máy khu vực ${CITY_META[activeCity].name}`}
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

        {/* Waterways & Lakes (Hồ Tây, Sông Hồng, Sông Sài Gòn, Sông Hàn) */}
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

        {/* Secondary & Primary Arterial Street Networks */}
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

        {/* District Labels */}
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

        {/* 200m Mandatory GPS Check-in Geofence Visualization around Selected Venue */}
        {selectedVenue &&
          selectedVenue.city_code === activeCity &&
          (() => {
            const [sx, sy] = project(selectedVenue.lng, selectedVenue.lat);
            const radiusPx = Math.max(26, Math.round(32 * zoomScale));
            return (
              <g>
                <circle
                  cx={sx}
                  cy={sy}
                  r={radiusPx}
                  fill="url(#gpsRingGrad)"
                  stroke="rgba(56, 189, 248, 0.55)"
                  strokeWidth={1.5}
                  strokeDasharray="4 3"
                />
              </g>
            );
          })()}
      </svg>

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

      {/* Zoom Controls */}
      <div
        style={{
          position: 'absolute',
          bottom: '0.85rem',
          left: '0.85rem',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.25rem',
          zIndex: 8,
        }}
      >
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          aria-label="Phóng to bản đồ"
          onClick={() => setZoomScale((z) => Math.min(2.4, Number((z + 0.3).toFixed(2))))}
        >
          +
        </button>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          aria-label="Thu nhỏ bản đồ"
          onClick={() => setZoomScale((z) => Math.max(0.65, Number((z - 0.3).toFixed(2))))}
        >
          −
        </button>
      </div>
    </div>
  );
}

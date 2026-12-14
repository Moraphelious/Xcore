/**
 * Vietnam Sovereignty & Post-07/2025 34-Province Cartography Data
 * Locks map viewport to Vietnam territory including Hoang Sa & Truong Sa archipelagos.
 */

export const VIETNAM_MAX_BOUNDS: [[number, number], [number, number]] = [
  [101.2, 6.2], // Southwest (Gulf of Thailand / Ca Mau)
  [118.6, 24.2], // Northeast (Ha Giang / Hoang Sa / Truong Sa)
];

export const VIETNAM_OVERVIEW_CENTER: [number, number] = [108.9, 15.4];
export const VIETNAM_OVERVIEW_ZOOM = 4.9;

export interface SovereigntyLabel {
  id: string;
  title: string;
  subtitle?: string;
  lng: number;
  lat: number;
  kind: 'archipelago' | 'sea';
}

export const VIETNAM_SOVEREIGNTY_LABELS: SovereigntyLabel[] = [
  {
    id: 'hoang-sa',
    title: 'Quần đảo Hoàng Sa',
    subtitle: 'TP. Đà Nẵng · Việt Nam',
    lng: 112.18,
    lat: 16.53,
    kind: 'archipelago',
  },
  {
    id: 'truong-sa',
    title: 'Quần đảo Trường Sa',
    subtitle: 'Khánh Hòa · Việt Nam',
    lng: 114.22,
    lat: 9.85,
    kind: 'archipelago',
  },
  {
    id: 'bien-dong',
    title: 'BIỂN ĐÔNG',
    lng: 112.4,
    lat: 13.3,
    kind: 'sea',
  },
];

function buildEllipsePolygon(
  centerLng: number,
  centerLat: number,
  radiusLngDeg: number,
  radiusLatDeg: number,
  steps = 48
): [number, number][] {
  const coords: [number, number][] = [];
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * 2 * Math.PI;
    coords.push([
      Number((centerLng + radiusLngDeg * Math.cos(a)).toFixed(4)),
      Number((centerLat + radiusLatDeg * Math.sin(a)).toFixed(4)),
    ]);
  }
  return coords;
}

export const VIETNAM_ARCHIPELAGO_GEOJSON = {
  type: 'FeatureCollection' as const,
  features: [
    // Archipelago boundary zones (Hoàng Sa & Trường Sa)
    {
      type: 'Feature' as const,
      properties: { kind: 'zone', name: 'Quần đảo Hoàng Sa (Việt Nam)' },
      geometry: {
        type: 'Polygon' as const,
        coordinates: [buildEllipsePolygon(112.18, 16.53, 1.35, 0.95)],
      },
    },
    {
      type: 'Feature' as const,
      properties: { kind: 'zone', name: 'Quần đảo Trường Sa (Việt Nam)' },
      geometry: {
        type: 'Polygon' as const,
        coordinates: [buildEllipsePolygon(114.22, 9.85, 2.25, 1.95)],
      },
    },
    // Representative Hoang Sa islands
    ...[
      { name: 'Đảo Hoàng Sa', coords: [111.61, 16.53] },
      { name: 'Đảo Phú Lâm', coords: [112.34, 16.83] },
      { name: 'Đảo Tri Tôn', coords: [111.2, 15.78] },
      { name: 'Đảo Quang Hòa', coords: [111.71, 16.45] },
      { name: 'Đảo Linh Côn', coords: [112.73, 16.66] },
      { name: 'Đảo Hữu Nhật', coords: [111.59, 16.51] },
    ].map((isl) => ({
      type: 'Feature' as const,
      properties: { kind: 'island', group: 'hoang_sa', name: isl.name },
      geometry: { type: 'Point' as const, coordinates: isl.coords },
    })),
    // Representative Truong Sa islands
    ...[
      { name: 'Đảo Trường Sa Lớn', coords: [111.92, 8.64] },
      { name: 'Đảo Song Tử Tây', coords: [114.33, 11.43] },
      { name: 'Đảo Sinh Tồn', coords: [114.33, 9.88] },
      { name: 'Đảo Nam Yết', coords: [114.36, 10.18] },
      { name: 'Đảo Sơn Ca', coords: [114.48, 10.38] },
      { name: 'Đảo An Bang', coords: [112.9, 7.89] },
      { name: 'Đảo Phan Vinh', coords: [113.7, 8.97] },
    ].map((isl) => ({
      type: 'Feature' as const,
      properties: { kind: 'island', group: 'truong_sa', name: isl.name },
      geometry: { type: 'Point' as const, coordinates: isl.coords },
    })),
  ],
};

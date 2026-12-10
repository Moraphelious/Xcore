import type { StyleSpecification } from 'maplibre-gl';

/**
 * Self-contained offline-resilient MapLibre GL vector cartography for Vietnam Pilot Cities
 * (Hà Nội, TP.HCM, Đà Nẵng) — renders waterways, lakes, urban blocks, and arterial street networks
 * at 60fps via WebGL with zero external tile or glyph server dependencies.
 */
export const VIETNAM_CYBERMAP_STYLE: StyleSpecification = {
  version: 8,
  name: 'Xcore Vietnam Dark Cartography',
  sources: {
    'vn-water': {
      type: 'geojson',
      data: {
        type: 'FeatureCollection',
        features: [
          // Hà Nội: Hồ Tây (West Lake)
          {
            type: 'Feature',
            properties: { kind: 'lake' },
            geometry: {
              type: 'Polygon',
              coordinates: [
                [
                  [105.809, 21.046],
                  [105.829, 21.043],
                  [105.838, 21.055],
                  [105.828, 21.074],
                  [105.811, 21.069],
                  [105.806, 21.056],
                  [105.809, 21.046],
                ],
              ],
            },
          },
          // Hà Nội: Hồ Hoàn Kiếm & Hồ Bảy Mẫu (Thống Nhất)
          {
            type: 'Feature',
            properties: { kind: 'lake' },
            geometry: {
              type: 'Polygon',
              coordinates: [
                [
                  [105.8495, 21.0265],
                  [105.8548, 21.0265],
                  [105.8552, 21.0322],
                  [105.8501, 21.0324],
                  [105.8495, 21.0265],
                ],
              ],
            },
          },
          {
            type: 'Feature',
            properties: { kind: 'lake' },
            geometry: {
              type: 'Polygon',
              coordinates: [
                [
                  [105.839, 21.0105],
                  [105.8465, 21.0105],
                  [105.8468, 21.0168],
                  [105.8392, 21.0165],
                  [105.839, 21.0105],
                ],
              ],
            },
          },
          // Hà Nội: Sông Hồng (Red River)
          {
            type: 'Feature',
            properties: { kind: 'river' },
            geometry: {
              type: 'Polygon',
              coordinates: [
                [
                  [105.815, 21.095],
                  [105.832, 21.095],
                  [105.868, 21.045],
                  [105.885, 20.985],
                  [105.869, 20.985],
                  [105.854, 21.041],
                  [105.815, 21.095],
                ],
              ],
            },
          },
          // TP.HCM: Sông Sài Gòn
          {
            type: 'Feature',
            properties: { kind: 'river' },
            geometry: {
              type: 'Polygon',
              coordinates: [
                [
                  [106.708, 10.842],
                  [106.721, 10.842],
                  [106.736, 10.806],
                  [106.716, 10.775],
                  [106.709, 10.752],
                  [106.698, 10.752],
                  [106.707, 10.777],
                  [106.724, 10.805],
                  [106.708, 10.842],
                ],
              ],
            },
          },
          // Đà Nẵng: Vịnh Đà Nẵng & Sông Hàn & Biển Mỹ Khê
          {
            type: 'Feature',
            properties: { kind: 'sea' },
            geometry: {
              type: 'Polygon',
              coordinates: [
                [
                  [108.115, 16.086],
                  [108.215, 16.095],
                  [108.215, 16.14],
                  [108.115, 16.14],
                  [108.115, 16.086],
                ],
              ],
            },
          },
          {
            type: 'Feature',
            properties: { kind: 'river' },
            geometry: {
              type: 'Polygon',
              coordinates: [
                [
                  [108.221, 16.09],
                  [108.23, 16.09],
                  [108.232, 16.042],
                  [108.224, 16.02],
                  [108.216, 16.02],
                  [108.223, 16.045],
                  [108.221, 16.09],
                ],
              ],
            },
          },
          {
            type: 'Feature',
            properties: { kind: 'sea' },
            geometry: {
              type: 'Polygon',
              coordinates: [
                [
                  [108.246, 15.99],
                  [108.31, 15.99],
                  [108.31, 16.11],
                  [108.248, 16.09],
                  [108.246, 15.99],
                ],
              ],
            },
          },
        ],
      },
    },
    'vn-roads': {
      type: 'geojson',
      data: {
        type: 'FeatureCollection',
        features: [
          // Hà Nội Major Arterials (Vành đai 3, Xuân Thủy - Cầu Giấy - Kim Mã, Láng - Trường Chinh, Giải Phóng, Thái Hà - Chùa Bộc)
          {
            type: 'Feature',
            properties: { tier: 'primary' },
            geometry: {
              type: 'LineString',
              coordinates: [
                [105.778, 20.992],
                [105.783, 21.022],
                [105.785, 21.045],
                [105.792, 21.075],
              ],
            },
          },
          {
            type: 'Feature',
            properties: { tier: 'primary' },
            geometry: {
              type: 'LineString',
              coordinates: [
                [105.77, 21.0368],
                [105.795, 21.0342],
                [105.818, 21.031],
                [105.848, 21.029],
              ],
            },
          },
          {
            type: 'Feature',
            properties: { tier: 'primary' },
            geometry: {
              type: 'LineString',
              coordinates: [
                [105.798, 21.033],
                [105.805, 21.018],
                [105.818, 21.004],
                [105.842, 20.998],
                [105.862, 20.997],
              ],
            },
          },
          {
            type: 'Feature',
            properties: { tier: 'primary' },
            geometry: {
              type: 'LineString',
              coordinates: [
                [105.8415, 21.025],
                [105.8418, 21.002],
                [105.8412, 20.978],
              ],
            },
          },
          {
            type: 'Feature',
            properties: { tier: 'secondary' },
            geometry: {
              type: 'LineString',
              coordinates: [
                [105.7886, 21.045],
                [105.7886, 21.018],
                [105.812, 21.014],
                [105.829, 21.009],
                [105.846, 21.004],
              ],
            },
          },
          {
            type: 'Feature',
            properties: { tier: 'secondary' },
            geometry: {
              type: 'LineString',
              coordinates: [
                [105.812, 21.028],
                [105.821, 21.012],
                [105.828, 20.996],
              ],
            },
          },

          // TP.HCM Major Arterials (Cách Mạng Tháng 8, Ba Tháng Hai, Lý Thường Kiệt, Tô Hiến Thành, Điện Biên Phủ, Phạm Văn Đồng)
          {
            type: 'Feature',
            properties: { tier: 'primary' },
            geometry: {
              type: 'LineString',
              coordinates: [
                [106.642, 10.798],
                [106.668, 10.785],
                [106.685, 10.776],
                [106.703, 10.772],
              ],
            },
          },
          {
            type: 'Feature',
            properties: { tier: 'primary' },
            geometry: {
              type: 'LineString',
              coordinates: [
                [106.638, 10.761],
                [106.669, 10.771],
                [106.695, 10.786],
                [106.722, 10.799],
                [106.742, 10.804],
              ],
            },
          },
          {
            type: 'Feature',
            properties: { tier: 'secondary' },
            geometry: {
              type: 'LineString',
              coordinates: [
                [106.654, 10.758],
                [106.657, 10.779],
                [106.662, 10.799],
              ],
            },
          },
          {
            type: 'Feature',
            properties: { tier: 'secondary' },
            geometry: {
              type: 'LineString',
              coordinates: [
                [106.656, 10.774],
                [106.678, 10.784],
                [106.715, 10.803],
                [106.718, 10.818],
              ],
            },
          },

          // Đà Nẵng Major Arterials (Nguyễn Lương Bằng - Điện Biên Phủ - Cầu Rồng, Nguyễn Văn Linh, Phan Đăng Lưu - 2 Tháng 9)
          {
            type: 'Feature',
            properties: { tier: 'primary' },
            geometry: {
              type: 'LineString',
              coordinates: [
                [108.135, 16.084],
                [108.165, 16.066],
                [108.198, 16.065],
                [108.227, 16.061],
                [108.246, 16.061],
              ],
            },
          },
          {
            type: 'Feature',
            properties: { tier: 'primary' },
            geometry: {
              type: 'LineString',
              coordinates: [
                [108.218, 16.078],
                [108.221, 16.054],
                [108.222, 16.032],
                [108.219, 16.012],
              ],
            },
          },
          {
            type: 'Feature',
            properties: { tier: 'secondary' },
            geometry: {
              type: 'LineString',
              coordinates: [
                [108.202, 16.038],
                [108.221, 16.037],
                [108.243, 16.038],
              ],
            },
          },
        ],
      },
    },
  },
  layers: [
    {
      id: 'land-bg',
      type: 'background',
      paint: {
        'background-color': '#10151c',
      },
    },
    {
      id: 'water-polygons',
      type: 'fill',
      source: 'vn-water',
      paint: {
        'fill-color': '#091f2c',
        'fill-opacity': 0.95,
      },
    },
    {
      id: 'water-shoreline',
      type: 'line',
      source: 'vn-water',
      paint: {
        'line-color': '#153b50',
        'line-width': 1.2,
      },
    },
    {
      id: 'roads-secondary',
      type: 'line',
      source: 'vn-roads',
      filter: ['==', ['get', 'tier'], 'secondary'],
      layout: {
        'line-cap': 'round',
        'line-join': 'round',
      },
      paint: {
        'line-color': '#1e2836',
        'line-width': 2.2,
      },
    },
    {
      id: 'roads-primary-casing',
      type: 'line',
      source: 'vn-roads',
      filter: ['==', ['get', 'tier'], 'primary'],
      layout: {
        'line-cap': 'round',
        'line-join': 'round',
      },
      paint: {
        'line-color': '#17202b',
        'line-width': 6,
      },
    },
    {
      id: 'roads-primary',
      type: 'line',
      source: 'vn-roads',
      filter: ['==', ['get', 'tier'], 'primary'],
      layout: {
        'line-cap': 'round',
        'line-join': 'round',
      },
      paint: {
        'line-color': '#283648',
        'line-width': 3.4,
      },
    },
  ],
};

export const VIETNAM_DISTRICT_LANDMARKS: {
  label: string;
  lng: number;
  lat: number;
}[] = [
  { label: 'Q. CẦU GIẤY', lng: 105.789, lat: 21.038 },
  { label: 'Q. ĐỐNG ĐA', lng: 105.822, lat: 21.017 },
  { label: 'KHU BÁCH KHOA - HBT', lng: 105.845, lat: 21.004 },
  { label: 'HỒ TÂY', lng: 105.821, lat: 21.057 },
  { label: 'QUẬN 10', lng: 106.666, lat: 10.774 },
  { label: 'Q. BÌNH THẠNH (D2)', lng: 106.713, lat: 10.806 },
  { label: 'QUẬN 1', lng: 106.698, lat: 10.776 },
  { label: 'Q. HẢI CHÂU', lng: 108.218, lat: 16.046 },
  { label: 'LIÊN CHIỂU - BK ĐÀ NẴNG', lng: 108.153, lat: 16.078 },
];

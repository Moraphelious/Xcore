import { useEffect, useMemo, useRef, useState } from 'react';
import 'maplibre-gl/dist/maplibre-gl.css';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import {
  Map as MapLibreMap,
  Marker,
  NavigationControl,
  setWorkerUrl,
  type GeoJSONSource,
  type StyleSpecification,
} from 'maplibre-gl';
import { Compass, Crosshair, Layers, LocateFixed } from 'lucide-react';
import { getRegionMeta } from '../api/client';
import type { AdminRegion, CityCode, CyberVenuePin } from '../types/xcore';
import {
  VIETNAM_ARCHIPELAGO_GEOJSON,
  VIETNAM_FIT_BOUNDS,
  VIETNAM_MAX_BOUNDS,
  VIETNAM_OVERVIEW_CENTER,
  VIETNAM_OVERVIEW_ZOOM,
  VIETNAM_SOVEREIGNTY_LABELS,
  fetchVietnamMaskGeoJson,
  fetchVietnamProvincesGeoJson,
} from '../utils/vietnamSovereigntyData';
import { detectWebGLSupport, SvgVietnamCartography } from './SvgVietnamCartography';

if (typeof window !== 'undefined' && maplibreWorkerUrl) {
  setWorkerUrl(new URL(maplibreWorkerUrl, window.location.href).href);
}

/**
 * 100% KEYLESS Basemap Providers (Zero API Key, Zero Watermark, Zero Sign-up):
 * 1. Esri World Dark Gray Base + Reference (default) - high-contrast dark streets + rivers, 0 watermarks
 * 2. OpenStreetMap Standard Raster - classic full Vietnamese street/alley labels
 * 3. OpenFreeMap Dark Vector - community open vector dark style
 */
export const OPENFREEMAP_DARK_VECTOR_STYLE = 'https://tiles.openfreemap.org/styles/dark';

export const ESRI_DARK_RASTER_STYLE: StyleSpecification = {
  version: 8,
  name: 'Xcore Vietnam Dark (Esri Keyless)',
  glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
  sources: {
    'esri-dark-base': {
      type: 'raster',
      tiles: [
        'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}',
      ],
      tileSize: 256,
      maxzoom: 16,
      attribution: '© Esri, OpenStreetMap contributors · Bản đồ Việt Nam 34 tỉnh/TP',
    },
    'esri-dark-ref': {
      type: 'raster',
      tiles: [
        'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}',
      ],
      tileSize: 256,
      maxzoom: 16,
    },
  },
  layers: [
    {
      id: 'esri-dark-bg',
      type: 'background',
      paint: { 'background-color': '#080c12' },
    },
    {
      id: 'esri-dark-base-layer',
      type: 'raster',
      source: 'esri-dark-base',
      minzoom: 0,
      maxzoom: 20,
      paint: {
        'raster-brightness-max': 0.92,
        'raster-contrast': 0.14,
      },
    },
    {
      id: 'esri-dark-ref-layer',
      type: 'raster',
      source: 'esri-dark-ref',
      minzoom: 0,
      maxzoom: 20,
      paint: {
        'raster-opacity': 0.85,
      },
    },
  ],
};

export const OSM_STANDARD_STYLE: StyleSpecification = {
  version: 8,
  name: 'Xcore Vietnam OSM (Keyless)',
  glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
  sources: {
    'osm-tiles': {
      type: 'raster',
      tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
      tileSize: 256,
      maxzoom: 19,
      attribution: '© OpenStreetMap contributors · Việt Nam (34 tỉnh/TP, Hoàng Sa & Trường Sa)',
    },
  },
  layers: [
    {
      id: 'osm-bg',
      type: 'background',
      paint: { 'background-color': '#0b1017' },
    },
    {
      id: 'osm-raster',
      type: 'raster',
      source: 'osm-tiles',
      minzoom: 0,
      maxzoom: 20,
      paint: {
        'raster-brightness-max': 0.88,
        'raster-contrast': 0.06,
      },
    },
  ],
};

type BasemapMode = 'esri_dark' | 'osm_street' | 'openfreemap_vector';

const BASEMAP_LABELS: Record<BasemapMode, string> = {
  esri_dark: 'Dark (0 Key)',
  osm_street: 'Phố OSM',
  openfreemap_vector: 'Vector VN',
};

const TIER1_OVERVIEW_HUBS = new Set(['HN', 'NA', 'DN', 'KH', 'HCM', 'CM']);

const EMPTY_FC = {
  type: 'FeatureCollection' as const,
  features: [],
};

interface MapLibreCyberMapProps {
  venues: CyberVenuePin[];
  selectedVenue: CyberVenuePin | null;
  selectedCity: CityCode;
  regions: AdminRegion[];
  userCoords: { lat: number; lng: number } | null;
  onSelectVenue: (venue: CyberVenuePin) => void;
  onRecenterGps?: () => void;
  onViewportChange?: (bboxString: string) => void;
  pickingMode?: boolean;
  onPickLocation?: (lat: number, lng: number) => void;
  onCancelPick?: () => void;
}

function buildCirclePolygon(
  centerLng: number,
  centerLat: number,
  radiusMeters: number,
  steps = 72
): [number, number][] {
  const coords: [number, number][] = [];
  const dLat = radiusMeters / 111320;
  const dLng =
    radiusMeters / (111320 * Math.cos((centerLat * Math.PI) / 180) || 1);
  for (let i = 0; i <= steps; i++) {
    const angle = (i / steps) * 2 * Math.PI;
    coords.push([
      centerLng + dLng * Math.cos(angle),
      centerLat + dLat * Math.sin(angle),
    ]);
  }
  return coords;
}

export function MapLibreCyberMap({
  venues,
  selectedVenue,
  selectedCity,
  regions,
  userCoords,
  onSelectVenue,
  onRecenterGps,
  onViewportChange,
  pickingMode = false,
  onPickLocation,
  onCancelPick,
}: MapLibreCyberMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const userLabelMarkerRef = useRef<Marker | null>(null);
  const sovereigntyMarkersRef = useRef<Marker[]>([]);
  const regionMarkersRef = useRef<Array<{ code: string; marker: Marker }>>([]);
  const [mapReady, setMapReady] = useState(false);
  const [basemapMode, setBasemapMode] = useState<BasemapMode>('esri_dark');
  const [hoveredProvince, setHoveredProvince] = useState<{
    name: string;
    sapNhap: string;
    soXa: number;
  } | null>(null);
  const [useSvgFallback, setUseSvgFallback] = useState(
    () => !detectWebGLSupport()
  );
  const [fallbackReason, setFallbackReason] = useState<string | undefined>(
    () => (!detectWebGLSupport() ? 'Thiết bị không bật WebGL' : undefined)
  );

  const venuesRef = useRef(venues);
  venuesRef.current = venues;
  const onSelectRef = useRef(onSelectVenue);
  onSelectRef.current = onSelectVenue;
  const onViewportRef = useRef(onViewportChange);
  onViewportRef.current = onViewportChange;
  const pickingModeRef = useRef(pickingMode);
  pickingModeRef.current = pickingMode;
  const onPickRef = useRef(onPickLocation);
  onPickRef.current = onPickLocation;
  const selectedCityRef = useRef(selectedCity);
  selectedCityRef.current = selectedCity;
  const hasFittedInitialCameraRef = useRef(false);
  const lastCityCameraRef = useRef<string | null>(selectedCity);
  const lastUserCoordsKeyRef = useRef<string | null>(
    userCoords ? `${userCoords.lat.toFixed(6)},${userCoords.lng.toFixed(6)}` : null
  );

  const initialCenterRef = useRef<[number, number]>(
    userCoords
      ? [userCoords.lng, userCoords.lat]
      : selectedCity === 'ALL'
        ? VIETNAM_OVERVIEW_CENTER
        : getRegionMeta(selectedCity, regions).center
  );
  const initialZoomRef = useRef<number>(
    userCoords
      ? 14
      : selectedCity === 'ALL'
        ? VIETNAM_OVERVIEW_ZOOM
        : getRegionMeta(selectedCity, regions).zoom
  );

  const activeRegionCode =
    selectedCity !== 'ALL' ? selectedCity : selectedVenue?.city_code || 'HN';

  const regionMeta = useMemo(
    () => getRegionMeta(activeRegionCode, regions),
    [activeRegionCode, regions]
  );

  const geojsonVenues = useMemo(() => {
    const filtered =
      selectedCity === 'ALL'
        ? venues
        : venues.filter((v) => v.city_code === selectedCity);
    return {
      type: 'FeatureCollection' as const,
      features: filtered.map((v) => ({
        type: 'Feature' as const,
        properties: {
          id: v.id,
          name: v.name,
          status: v.verification_status,
          priceShort: v.min_price_vnd > 0 ? `${Math.round(v.min_price_vnd / 1000)}k/h` : '',
          selected: selectedVenue?.id === v.id ? 1 : 0,
        },
        geometry: {
          type: 'Point' as const,
          coordinates: [v.lng, v.lat],
        },
      })),
    };
  }, [venues, selectedCity, selectedVenue?.id]);

  const userRingsGeoJson = useMemo(() => {
    if (!userCoords) {
      return EMPTY_FC;
    }
    return {
      type: 'FeatureCollection' as const,
      features: [
        {
          type: 'Feature' as const,
          properties: { kind: 'ring', radius: '3km' },
          geometry: {
            type: 'Polygon' as const,
            coordinates: [buildCirclePolygon(userCoords.lng, userCoords.lat, 3000)],
          },
        },
        {
          type: 'Feature' as const,
          properties: { kind: 'ring', radius: '1km' },
          geometry: {
            type: 'Polygon' as const,
            coordinates: [buildCirclePolygon(userCoords.lng, userCoords.lat, 1000)],
          },
        },
        {
          type: 'Feature' as const,
          properties: { kind: 'dot' },
          geometry: {
            type: 'Point' as const,
            coordinates: [userCoords.lng, userCoords.lat],
          },
        },
      ],
    };
  }, [userCoords]);

  const geojsonVenuesRef = useRef(geojsonVenues);
  geojsonVenuesRef.current = geojsonVenues;
  const userRingsGeoJsonRef = useRef(userRingsGeoJson);
  userRingsGeoJsonRef.current = userRingsGeoJson;

  useEffect(() => {
    if (useSvgFallback || !containerRef.current) return;

    let styleLoaded = false;
    let disposed = false;

    const styleConfig: string | StyleSpecification =
      basemapMode === 'openfreemap_vector'
        ? OPENFREEMAP_DARK_VECTOR_STYLE
        : basemapMode === 'osm_street'
          ? OSM_STANDARD_STYLE
          : ESRI_DARK_RASTER_STYLE;

    let map: MapLibreMap;
    try {
      map = new MapLibreMap({
        container: containerRef.current,
        style: styleConfig,
        center: initialCenterRef.current,
        zoom: initialZoomRef.current,
        minZoom: 3.3,
        maxZoom: 18.5,
        // Strictly bound camera to Vietnam mainland + Biển Đông (Hoàng Sa & Trường Sa)
        maxBounds: VIETNAM_MAX_BOUNDS,
        attributionControl: false,
      });
    } catch {
      setFallbackReason('Lỗi khởi tạo WebGL');
      setUseSvgFallback(true);
      return;
    }

    mapRef.current = map;
    map.addControl(new NavigationControl({ showCompass: false }), 'bottom-right');

    const loadTimeout = window.setTimeout(() => {
      if (!styleLoaded && !disposed) {
        if (basemapMode !== 'esri_dark') {
          setBasemapMode('esri_dark');
        } else {
          setFallbackReason('Bản đồ trực tuyến phản hồi chậm');
          setUseSvgFallback(true);
        }
      }
    }, 6000);

    const canvas = map.getCanvas();
    const handleContextLost = () => {
      if (!disposed) {
        setFallbackReason('WebGL context lost');
        setUseSvgFallback(true);
      }
    };
    canvas?.addEventListener('webglcontextlost', handleContextLost);

    map.on('error', (evt) => {
      if (styleLoaded || disposed) return;
      const errMsg = String((evt as { error?: { message?: string } })?.error?.message || '');
      if (
        basemapMode !== 'esri_dark' &&
        (errMsg.includes('Failed to fetch') ||
          errMsg.includes('404') ||
          errMsg.includes('AJAXError') ||
          errMsg.includes('NetworkError'))
      ) {
        setBasemapMode('esri_dark');
      }
    });

    const syncZoomOverlays = () => {
      const z = map.getZoom();
      const showSovereignty = z <= 9.8;
      for (const m of sovereigntyMarkersRef.current) {
        m.getElement().style.display = showSovereignty ? '' : 'none';
      }
      for (const { code, marker } of regionMarkersRef.current) {
        const showThisProvince =
          z >= 6.4 && z <= 8.9
            ? true
            : z >= 3.3 && z < 6.4
              ? TIER1_OVERVIEW_HUBS.has(code)
              : false;
        marker.getElement().style.display = showThisProvince ? '' : 'none';
      }
      if (z >= 9.5) {
        setHoveredProvince(null);
      }
    };

    map.once('style.load', () => {
      styleLoaded = true;
      window.clearTimeout(loadTimeout);
      if (disposed) return;

      // 1. Vietnam-Only Inverted Foreign Territory Mask (dims China, Laos, Cambodia, Hainan, Philippines)
      map.addSource('xcore-vn-mask', {
        type: 'geojson',
        data: EMPTY_FC,
      });

      map.addLayer({
        id: 'vn-foreign-mask',
        type: 'fill',
        source: 'xcore-vn-mask',
        paint: {
          'fill-color': '#05080d',
          'fill-opacity': [
            'interpolate',
            ['linear'],
            ['zoom'],
            3.5,
            0.97,
            9.5,
            0.92,
            13,
            0.85,
          ],
        },
      });

      // 2. Real 34 Post-07/2025 Administrative Boundaries (including Hoang Sa in Da Nang & Truong Sa in Khanh Hoa)
      map.addSource('xcore-vn-provinces', {
        type: 'geojson',
        data: EMPTY_FC,
      });

      map.addLayer({
        id: 'vn-34-provinces-fill',
        type: 'fill',
        source: 'xcore-vn-provinces',
        paint: {
          'fill-color': [
            'case',
            ['==', ['get', 'code'], selectedCityRef.current === 'ALL' ? '' : selectedCityRef.current],
            '#10b981',
            '#132235',
          ],
          'fill-opacity': [
            'interpolate',
            ['linear'],
            ['zoom'],
            3.5,
            0.42,
            8.5,
            0.18,
            10.5,
            0.0,
          ],
        },
      });

      map.addLayer({
        id: 'vn-34-provinces-line',
        type: 'line',
        source: 'xcore-vn-provinces',
        paint: {
          'line-color': [
            'case',
            ['==', ['get', 'code'], selectedCityRef.current === 'ALL' ? '' : selectedCityRef.current],
            '#34d399',
            '#38bdf8',
          ],
          'line-opacity': [
            'interpolate',
            ['linear'],
            ['zoom'],
            3.5,
            0.75,
            10.5,
            0.42,
            14,
            0.24,
          ],
          'line-width': [
            'case',
            ['==', ['get', 'code'], selectedCityRef.current === 'ALL' ? '' : selectedCityRef.current],
            2.1,
            1.1,
          ],
        },
      });

      Promise.all([
        fetchVietnamMaskGeoJson(),
        fetchVietnamProvincesGeoJson(),
      ]).then(([maskData, provData]) => {
        if (disposed) return;
        if (maskData) {
          const maskSrc = map.getSource('xcore-vn-mask') as GeoJSONSource | undefined;
          maskSrc?.setData(maskData as unknown as Parameters<GeoJSONSource['setData']>[0]);
        }
        if (provData) {
          const provSrc = map.getSource('xcore-vn-provinces') as GeoJSONSource | undefined;
          provSrc?.setData(provData as unknown as Parameters<GeoJSONSource['setData']>[0]);
        }
      });

      // 3. Vietnam Archipelago Sovereignty Zones (Hoàng Sa & Trường Sa highlight rings + island pins)
      map.addSource('xcore-vn-sovereignty', {
        type: 'geojson',
        data: VIETNAM_ARCHIPELAGO_GEOJSON,
      });

      map.addLayer({
        id: 'vn-archipelago-zone-fill',
        type: 'fill',
        source: 'xcore-vn-sovereignty',
        maxzoom: 10,
        filter: ['==', ['get', 'kind'], 'zone'],
        paint: {
          'fill-color': '#38bdf8',
          'fill-opacity': 0.08,
        },
      });

      map.addLayer({
        id: 'vn-archipelago-zone-line',
        type: 'line',
        source: 'xcore-vn-sovereignty',
        maxzoom: 10,
        filter: ['==', ['get', 'kind'], 'zone'],
        paint: {
          'line-color': '#38bdf8',
          'line-opacity': 0.55,
          'line-width': 1.25,
          'line-dasharray': [4, 4],
        },
      });

      map.addLayer({
        id: 'vn-archipelago-islands',
        type: 'circle',
        source: 'xcore-vn-sovereignty',
        maxzoom: 11.5,
        filter: ['==', ['get', 'kind'], 'island'],
        paint: {
          'circle-radius': 4,
          'circle-color': '#fbbf24',
          'circle-stroke-width': 1.4,
          'circle-stroke-color': '#060a10',
        },
      });

      sovereigntyMarkersRef.current = VIETNAM_SOVEREIGNTY_LABELS.map((item) => {
        const el = document.createElement('div');
        el.className =
          item.kind === 'archipelago'
            ? 'vn-sovereignty-badge'
            : 'vn-sea-label';
        el.innerHTML = item.subtitle
          ? `<span class="vn-sov-title">★ ${item.title}</span><span class="vn-sov-sub">${item.subtitle}</span>`
          : `<span>${item.title}</span>`;
        return new Marker({ element: el, anchor: 'center' })
          .setLngLat([item.lng, item.lat])
          .addTo(map);
      });

      // 4. User 1km / 3km rings + exact centered GPS dot on the SAME GeoJSON coordinate
      map.addSource('xcore-user-rings', {
        type: 'geojson',
        data: userRingsGeoJsonRef.current,
      });

      map.addLayer({
        id: 'user-ring-3km-fill',
        type: 'fill',
        source: 'xcore-user-rings',
        filter: ['==', ['get', 'radius'], '3km'],
        paint: { 'fill-color': '#10b981', 'fill-opacity': 0.05 },
      });
      map.addLayer({
        id: 'user-ring-3km-line',
        type: 'line',
        source: 'xcore-user-rings',
        filter: ['==', ['get', 'radius'], '3km'],
        paint: {
          'line-color': '#10b981',
          'line-opacity': 0.36,
          'line-width': 1.2,
          'line-dasharray': [4, 4],
        },
      });
      map.addLayer({
        id: 'user-ring-1km-fill',
        type: 'fill',
        source: 'xcore-user-rings',
        filter: ['==', ['get', 'radius'], '1km'],
        paint: { 'fill-color': '#10b981', 'fill-opacity': 0.1 },
      });
      map.addLayer({
        id: 'user-ring-1km-line',
        type: 'line',
        source: 'xcore-user-rings',
        filter: ['==', ['get', 'radius'], '1km'],
        paint: {
          'line-color': '#34d399',
          'line-opacity': 0.65,
          'line-width': 1.5,
          'line-dasharray': [3, 3],
        },
      });

      map.addLayer({
        id: 'user-gps-halo',
        type: 'circle',
        source: 'xcore-user-rings',
        filter: ['==', ['get', 'kind'], 'dot'],
        paint: {
          'circle-radius': 14,
          'circle-color': '#10b981',
          'circle-opacity': 0.25,
        },
      });
      map.addLayer({
        id: 'user-gps-dot',
        type: 'circle',
        source: 'xcore-user-rings',
        filter: ['==', ['get', 'kind'], 'dot'],
        paint: {
          'circle-radius': 6.5,
          'circle-color': '#34d399',
          'circle-stroke-width': 2.5,
          'circle-stroke-color': '#091016',
        },
      });

      // 5. Venues GeoJSON clustered source
      map.addSource('xcore-venues', {
        type: 'geojson',
        data: geojsonVenuesRef.current,
        cluster: true,
        clusterMaxZoom: 13,
        clusterRadius: 42,
      });

      map.addLayer({
        id: 'venue-clusters',
        type: 'circle',
        source: 'xcore-venues',
        filter: ['has', 'point_count'],
        paint: {
          'circle-color': [
            'step',
            ['get', 'point_count'],
            '#0ea5e9',
            6,
            '#10b981',
            15,
            '#f59e0b',
          ],
          'circle-radius': ['step', ['get', 'point_count'], 17, 6, 21, 15, 25],
          'circle-stroke-width': 2,
          'circle-stroke-color': '#0b1017',
        },
      });

      map.addLayer({
        id: 'venue-cluster-count',
        type: 'symbol',
        source: 'xcore-venues',
        filter: ['has', 'point_count'],
        layout: {
          'text-field': ['get', 'point_count_abbreviated'],
          'text-font': ['Noto Sans Regular'],
          'text-size': 12,
        },
        paint: { 'text-color': '#ffffff' },
      });

      map.addLayer({
        id: 'venue-points',
        type: 'circle',
        source: 'xcore-venues',
        filter: ['!', ['has', 'point_count']],
        paint: {
          'circle-radius': ['case', ['==', ['get', 'selected'], 1], 11, 8.5],
          'circle-color': [
            'match',
            ['get', 'status'],
            'official_partner',
            '#f59e0b',
            'community_verified',
            '#0ea5e9',
            '#64748b',
          ],
          'circle-stroke-width': ['case', ['==', ['get', 'selected'], 1], 3, 2],
          'circle-stroke-color': [
            'case',
            ['==', ['get', 'selected'], 1],
            '#ffffff',
            '#0b1017',
          ],
        },
      });

      map.addLayer({
        id: 'venue-price-labels',
        type: 'symbol',
        source: 'xcore-venues',
        minzoom: 12.2,
        filter: ['!', ['has', 'point_count']],
        layout: {
          'text-field': ['get', 'priceShort'],
          'text-font': ['Noto Sans Regular'],
          'text-size': 11,
          'text-offset': [0, 1.45],
          'text-anchor': 'top',
          'text-allow-overlap': false,
        },
        paint: {
          'text-color': '#f1f5f9',
          'text-halo-color': '#090e15',
          'text-halo-width': 1.5,
        },
      });

      map.on('click', 'venue-clusters', async (e) => {
        if (pickingModeRef.current) return;
        const features = map.queryRenderedFeatures(e.point, {
          layers: ['venue-clusters'],
        });
        const clusterId = features[0]?.properties?.cluster_id;
        const source = map.getSource('xcore-venues') as GeoJSONSource | undefined;
        if (!source || clusterId === undefined) return;
        try {
          const zoom = await source.getClusterExpansionZoom(Number(clusterId));
          const geom = features[0].geometry as { coordinates: [number, number] };
          map.easeTo({
            center: [geom.coordinates[0], geom.coordinates[1]],
            zoom,
            duration: 450,
          });
        } catch {
          // ignore
        }
      });

      map.on('click', 'venue-points', (e) => {
        if (pickingModeRef.current) return;
        const id = e.features?.[0]?.properties?.id;
        if (!id) return;
        const found = venuesRef.current.find((v) => v.id === id);
        if (found) onSelectRef.current(found);
      });

      map.on('mousemove', 'vn-34-provinces-fill', (e) => {
        if (pickingModeRef.current || map.getZoom() >= 9.5) return;
        const props = e.features?.[0]?.properties;
        if (!props?.name) return;
        setHoveredProvince({
          name: String(props.name),
          sapNhap: String(props.sapNhap || props.name),
          soXa: Number(props.soXa || 0),
        });
      });

      map.on('mouseleave', 'vn-34-provinces-fill', () => {
        setHoveredProvince(null);
      });

      map.on('click', 'vn-34-provinces-fill', (e) => {
        if (pickingModeRef.current || map.getZoom() >= 9.5) return;
        const hitVenue = map.queryRenderedFeatures(e.point, {
          layers: ['venue-points', 'venue-clusters'],
        });
        if (hitVenue.length > 0) return;
        const props = e.features?.[0]?.properties;
        if (props?.name) {
          setHoveredProvince({
            name: String(props.name),
            sapNhap: String(props.sapNhap || props.name),
            soXa: Number(props.soXa || 0),
          });
          map.flyTo({
            center: [e.lngLat.lng, e.lngLat.lat],
            zoom: 10.5,
            duration: 600,
          });
        }
      });

      map.on('click', (e) => {
        if (!pickingModeRef.current || !onPickRef.current) return;
        onPickRef.current(
          Number(e.lngLat.lat.toFixed(6)),
          Number(e.lngLat.lng.toFixed(6))
        );
      });

      map.on('mouseenter', 'venue-clusters', () => {
        if (!pickingModeRef.current) map.getCanvas().style.cursor = 'pointer';
      });
      map.on('mouseleave', 'venue-clusters', () => {
        map.getCanvas().style.cursor = pickingModeRef.current ? 'crosshair' : '';
      });
      map.on('mouseenter', 'venue-points', () => {
        if (!pickingModeRef.current) map.getCanvas().style.cursor = 'pointer';
      });
      map.on('mouseleave', 'venue-points', () => {
        map.getCanvas().style.cursor = pickingModeRef.current ? 'crosshair' : '';
      });

      map.on('zoom', syncZoomOverlays);
      map.on('moveend', () => {
        const c = map.getCenter();
        initialCenterRef.current = [c.lng, c.lat];
        initialZoomRef.current = map.getZoom();
        syncZoomOverlays();
        const b = map.getBounds();
        if (b && onViewportRef.current) {
          onViewportRef.current(
            `${b.getWest().toFixed(4)},${b.getSouth().toFixed(4)},${b.getEast().toFixed(4)},${b.getNorth().toFixed(4)}`
          );
        }
      });

      syncZoomOverlays();
      hasFittedInitialCameraRef.current = true;
      setMapReady(true);
    });

    return () => {
      disposed = true;
      window.clearTimeout(loadTimeout);
      canvas?.removeEventListener('webglcontextlost', handleContextLost);
      userLabelMarkerRef.current?.remove();
      userLabelMarkerRef.current = null;
      for (const m of sovereigntyMarkersRef.current) m.remove();
      sovereigntyMarkersRef.current = [];
      for (const item of regionMarkersRef.current) item.marker.remove();
      regionMarkersRef.current = [];
      map.remove();
      mapRef.current = null;
      setMapReady(false);
    };
  }, [useSvgFallback, basemapMode]);

  // Update active selected province highlight on the 34-province layer
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !map.getLayer('vn-34-provinces-line')) return;
    const matchCode = selectedCity === 'ALL' ? '' : selectedCity;
    map.setPaintProperty('vn-34-provinces-fill', 'fill-color', [
      'case',
      ['==', ['get', 'code'], matchCode],
      '#10b981',
      '#132235',
    ]);
    map.setPaintProperty('vn-34-provinces-line', 'line-color', [
      'case',
      ['==', ['get', 'code'], matchCode],
      '#34d399',
      '#38bdf8',
    ]);
    map.setPaintProperty('vn-34-provinces-line', 'line-width', [
      'case',
      ['==', ['get', 'code'], matchCode],
      2.1,
      1.1,
    ]);
  }, [selectedCity, mapReady]);

  // Render 34 Post-07/2025 Administrative Region Labels (8 clean hubs at overview zoom, all 34 at mid zoom)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    for (const item of regionMarkersRef.current) item.marker.remove();
    regionMarkersRef.current = [];

    const z = map.getZoom();

    regionMarkersRef.current = regions.map((r) => {
      const el = document.createElement('button');
      el.type = 'button';
      el.className = `vn-province-chip ${r.has_curated_pack ? 'curated' : ''}`;
      el.textContent = r.short_name;
      el.title = `${r.name} (Địa giới hành chính mới 34 tỉnh/TP)`;
      const visible =
        z >= 6.4 && z <= 8.9
          ? true
          : z >= 3.3 && z < 6.4
            ? TIER1_OVERVIEW_HUBS.has(r.code)
            : false;
      el.style.display = visible ? '' : 'none';
      el.addEventListener('click', () => {
        map.flyTo({
          center: [r.center_lng, r.center_lat],
          zoom: Math.max(r.default_zoom || 11.5, 11.5),
          duration: 650,
        });
      });
      const marker = new Marker({ element: el, anchor: 'center' })
        .setLngLat([r.center_lng, r.center_lat])
        .addTo(map);
      return { code: r.code, marker };
    });
  }, [regions, mapReady]);

  // Update GeoJSON venues dynamically
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    const src = map.getSource('xcore-venues') as GeoJSONSource | undefined;
    src?.setData(geojsonVenues);
  }, [geojsonVenues, mapReady]);

  // Update User GPS 1km/3km Rings, Exact Dot & Label + Fly smoothly to new GPS coords
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    const ringSrc = map.getSource('xcore-user-rings') as GeoJSONSource | undefined;
    ringSrc?.setData(userRingsGeoJson);

    if (userCoords) {
      if (!userLabelMarkerRef.current) {
        const el = document.createElement('div');
        el.className = 'user-gps-label-pill';
        el.textContent = 'Vị trí của tôi';
        userLabelMarkerRef.current = new Marker({
          element: el,
          anchor: 'top',
          offset: [0, 11],
        })
          .setLngLat([userCoords.lng, userCoords.lat])
          .addTo(map);
      } else {
        userLabelMarkerRef.current.setLngLat([userCoords.lng, userCoords.lat]);
      }

      const coordsKey = `${userCoords.lat.toFixed(6)},${userCoords.lng.toFixed(6)}`;
      if (lastUserCoordsKeyRef.current !== coordsKey) {
        lastUserCoordsKeyRef.current = coordsKey;
        map.flyTo({
          center: [userCoords.lng, userCoords.lat],
          zoom: Math.max(map.getZoom(), 14),
          duration: 750,
        });
      }
    } else {
      lastUserCoordsKeyRef.current = null;
      if (userLabelMarkerRef.current) {
        userLabelMarkerRef.current.remove();
        userLabelMarkerRef.current = null;
      }
    }
  }, [userCoords?.lat, userCoords?.lng, userRingsGeoJson, mapReady]);

  // Only fly camera when user actually changes selectedCity (NOT when switching basemapMode!)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    if (lastCityCameraRef.current === selectedCity && hasFittedInitialCameraRef.current) {
      return;
    }
    lastCityCameraRef.current = selectedCity;
    if (selectedCity === 'ALL') {
      map.fitBounds(VIETNAM_FIT_BOUNDS, {
        padding: { top: 48, bottom: 48, left: 16, right: 16 },
        duration: 750,
      });
      return;
    }
    map.flyTo({
      center: regionMeta.center,
      zoom: regionMeta.zoom,
      duration: 650,
    });
  }, [selectedCity, regionMeta.center[0], regionMeta.center[1], regionMeta.zoom, mapReady]);

  // Ease gently toward selected venue
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !selectedVenue) return;
    const currentZoom = map.getZoom();
    map.easeTo({
      center: [selectedVenue.lng, selectedVenue.lat],
      zoom: currentZoom < 13.5 ? 14.2 : currentZoom,
      duration: 450,
    });
  }, [selectedVenue?.id, mapReady]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    map.getCanvas().style.cursor = pickingMode ? 'crosshair' : '';
    if (pickingMode && basemapMode === 'esri_dark') {
      // Optionally keep user basemap or zoom in subtly when low zoom
      if (map.getZoom() < 11) {
        map.easeTo({ zoom: 13.5, duration: 400 });
      }
    }
  }, [pickingMode, mapReady, basemapMode]);

  const handleZoomToVietnamOverview = () => {
    mapRef.current?.fitBounds(VIETNAM_FIT_BOUNDS, {
      padding: { top: 48, bottom: 48, left: 16, right: 16 },
      duration: 750,
    });
  };

  const handleCycleBasemap = () => {
    const curMap = mapRef.current;
    if (curMap) {
      const c = curMap.getCenter();
      initialCenterRef.current = [c.lng, c.lat];
      initialZoomRef.current = curMap.getZoom();
    }
    setBasemapMode((m) =>
      m === 'esri_dark'
        ? 'osm_street'
        : m === 'osm_street'
          ? 'openfreemap_vector'
          : 'esri_dark'
    );
  };

  if (useSvgFallback) {
    return (
      <div style={{ position: 'relative', width: '100%', height: '100%' }}>
        <SvgVietnamCartography
          venues={venues}
          selectedVenue={selectedVenue}
          selectedCity={selectedCity}
          regions={regions}
          userCoords={userCoords}
          onSelectVenue={onSelectVenue}
          onRecenterGps={onRecenterGps}
          fallbackReason={fallbackReason}
        />
        {detectWebGLSupport() && (
          <button
            type="button"
            className="map-mode-toggle-btn"
            onClick={() => {
              setFallbackReason(undefined);
              setBasemapMode('esri_dark');
              setUseSvgFallback(false);
            }}
          >
            <Layers size={13} />
            Bật Bản đồ Việt Nam (0 Key)
          </button>
        )}
      </div>
    );
  }

  return (
    <div
      className="map-canvas maplibre-host"
      id="xcore-maplibre-canvas"
      role="region"
      aria-label={`Bản đồ Việt Nam khu vực ${selectedCity === 'ALL' ? 'Toàn quốc (34 tỉnh/TP, Hoàng Sa & Trường Sa)' : regionMeta.name}`}
      style={{ position: 'relative', overflow: 'hidden', background: '#080c12' }}
    >
      <div ref={containerRef} style={{ width: '100%', height: '100%' }} />

      {/* Top-Left Absolute Overlay Pill */}
      <div className="map-status-pill">
        <span>
          VN · {selectedCity === 'ALL' ? 'Toàn quốc (34 tỉnh)' : regionMeta.shortName}
        </span>
        <button
          type="button"
          className="map-mini-pill-btn"
          onClick={handleZoomToVietnamOverview}
          title="Thu nhỏ toàn cảnh Việt Nam (34 tỉnh/TP mới, Hoàng Sa & Trường Sa)"
        >
          <Compass size={11} />
          Toàn cảnh VN
        </button>
        <button
          type="button"
          className="map-mini-pill-btn"
          onClick={handleCycleBasemap}
          title="Đổi nguồn nền bản đồ miễn phí (100% không cần API Key)"
        >
          {BASEMAP_LABELS[basemapMode]}
        </button>
      </div>

      {/* Full-map crosshair picking prompt when user picks location directly on CyberMap */}
      {pickingMode && (
        <div className="map-pick-banner" role="status">
          <span className="map-pick-banner-text">
            <Crosshair size={15} />
            Chạm vào đúng vị trí quán nét trên bản đồ để lấy tọa độ &amp; địa chỉ
          </span>
          {onCancelPick && (
            <button
              type="button"
              className="btn btn-secondary btn-xs"
              onClick={onCancelPick}
            >
              Quay lại form
            </button>
          )}
        </div>
      )}

      {/* Interactive 34-Province Post-07/2025 Info Pill when inspecting country overview */}
      {hoveredProvince && !pickingMode && (
        <div className="vn-province-hover-card" role="status">
          <strong>{hoveredProvince.name}</strong>
          <span>
            Hợp nhất (07/2025): {hoveredProvince.sapNhap}
            {hoveredProvince.soXa > 0 ? ` · ${hoveredProvince.soXa} xã/phường` : ''}
          </span>
        </div>
      )}

      {/* Floating Recenter on User GPS FAB */}
      {onRecenterGps && (
        <button
          type="button"
          id="btn-map-recenter-gps"
          className="map-gps-fab"
          title="Định vị & đưa bản đồ về vị trí GPS của tôi"
          onClick={() => {
            if (userCoords && mapRef.current) {
              mapRef.current.flyTo({
                center: [userCoords.lng, userCoords.lat],
                zoom: 14.5,
                duration: 600,
              });
            }
            onRecenterGps();
          }}
        >
          <LocateFixed size={15} />
          <span>Vị trí của tôi</span>
        </button>
      )}
    </div>
  );
}

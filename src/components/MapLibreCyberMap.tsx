import { useEffect, useMemo, useRef, useState } from 'react';
import 'maplibre-gl/dist/maplibre-gl.css';
import {
  Map as MapLibreMap,
  Marker,
  NavigationControl,
  type GeoJSONSource,
  type StyleSpecification,
} from 'maplibre-gl';
import { Compass, Layers, LocateFixed } from 'lucide-react';
import { getRegionMeta } from '../api/client';
import type { AdminRegion, CityCode, CyberVenuePin } from '../types/xcore';
import {
  VIETNAM_ARCHIPELAGO_GEOJSON,
  VIETNAM_MAX_BOUNDS,
  VIETNAM_OVERVIEW_CENTER,
  VIETNAM_OVERVIEW_ZOOM,
  VIETNAM_SOVEREIGNTY_LABELS,
} from '../utils/vietnamSovereigntyData';
import { detectWebGLSupport, SvgVietnamCartography } from './SvgVietnamCartography';

export const OPENFREEMAP_DARK_STYLE = 'https://tiles.openfreemap.org/styles/dark';

/**
 * Optional custom Vietnam MapLibre style URL (e.g., VIETMAP Dark or Goong Dark API key).
 * Set VITE_VIETNAM_MAP_STYLE_URL in Vercel/.env to use a native Vietnamese tile provider.
 */
const CUSTOM_VIETNAM_STYLE_URL = (
  import.meta.env.VITE_VIETNAM_MAP_STYLE_URL as string | undefined
)?.trim();

/**
 * Reliable 100% free no-key dark street basemap (CartoDB Dark Matter @2x Retina).
 * Paired with Vietnam maxBounds, 34 post-07/2025 province labels, and Hoang Sa & Truong Sa sovereignty layers.
 */
export const CARTO_DARK_RASTER_STYLE: StyleSpecification = {
  version: 8,
  name: 'Xcore Vietnam Dark Streets (Carto Retina)',
  sources: {
    'carto-dark-tiles': {
      type: 'raster',
      tiles: [
        'https://a.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}@2x.png',
        'https://b.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}@2x.png',
        'https://c.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}@2x.png',
        'https://d.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}@2x.png',
      ],
      tileSize: 256,
      maxzoom: 19,
      attribution: '© OpenStreetMap contributors © CARTO · Bản đồ Việt Nam (34 tỉnh/TP, Hoàng Sa & Trường Sa)',
    },
  },
  layers: [
    {
      id: 'carto-dark-bg',
      type: 'background',
      paint: { 'background-color': '#0b1017' },
    },
    {
      id: 'carto-dark-raster',
      type: 'raster',
      source: 'carto-dark-tiles',
      minzoom: 0,
      maxzoom: 20,
      paint: {
        'raster-brightness-min': 0.04,
        'raster-contrast': 0.08,
      },
    },
  ],
};

type BasemapMode = 'vietnam_custom' | 'carto_dark' | 'openfreemap';

interface MapLibreCyberMapProps {
  venues: CyberVenuePin[];
  selectedVenue: CyberVenuePin | null;
  selectedCity: CityCode;
  regions: AdminRegion[];
  userCoords: { lat: number; lng: number } | null;
  onSelectVenue: (venue: CyberVenuePin) => void;
  onRecenterGps?: () => void;
  onViewportChange?: (bboxString: string) => void;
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
}: MapLibreCyberMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const userLabelMarkerRef = useRef<Marker | null>(null);
  const sovereigntyMarkersRef = useRef<Marker[]>([]);
  const regionMarkersRef = useRef<Marker[]>([]);
  const [mapReady, setMapReady] = useState(false);
  const [basemapMode, setBasemapMode] = useState<BasemapMode>(() =>
    CUSTOM_VIETNAM_STYLE_URL ? 'vietnam_custom' : 'carto_dark'
  );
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
          priceShort: `${Math.round(v.min_price_vnd / 1000)}k/h`,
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
      return { type: 'FeatureCollection' as const, features: [] };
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

  useEffect(() => {
    if (useSvgFallback || !containerRef.current) return;

    let styleLoaded = false;
    let disposed = false;

    const styleConfig: string | StyleSpecification =
      basemapMode === 'vietnam_custom' && CUSTOM_VIETNAM_STYLE_URL
        ? CUSTOM_VIETNAM_STYLE_URL
        : basemapMode === 'openfreemap'
          ? OPENFREEMAP_DARK_STYLE
          : CARTO_DARK_RASTER_STYLE;

    let map: MapLibreMap;
    try {
      map = new MapLibreMap({
        container: containerRef.current,
        style: styleConfig,
        center: initialCenterRef.current,
        zoom: initialZoomRef.current,
        minZoom: 4.3,
        maxZoom: 18.5,
        // Strictly bound viewport to Vietnam territory (mainland + Hoang Sa & Truong Sa)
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
        if (basemapMode !== 'carto_dark') {
          setBasemapMode('carto_dark');
        } else {
          setFallbackReason('Bản đồ trực tuyến phản hồi chậm');
          setUseSvgFallback(true);
        }
      }
    }, 5500);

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
        basemapMode !== 'carto_dark' &&
        (errMsg.includes('Failed to fetch') ||
          errMsg.includes('404') ||
          errMsg.includes('AJAXError') ||
          errMsg.includes('NetworkError'))
      ) {
        setBasemapMode('carto_dark');
      }
    });

    const syncZoomOverlays = () => {
      const z = map.getZoom();
      const showSovereignty = z <= 9.6;
      const showProvinces = z >= 4.4 && z <= 8.6;
      for (const m of sovereigntyMarkersRef.current) {
        m.getElement().style.display = showSovereignty ? '' : 'none';
      }
      for (const m of regionMarkersRef.current) {
        m.getElement().style.display = showProvinces ? '' : 'none';
      }
    };

    map.on('load', () => {
      styleLoaded = true;
      window.clearTimeout(loadTimeout);
      if (disposed) return;

      // 1. Vietnam Sovereignty Layer: Hoang Sa & Truong Sa Archipelago Zones + Island Points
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
          'fill-opacity': 0.06,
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
          'line-opacity': 0.42,
          'line-width': 1.2,
          'line-dasharray': [4, 4],
        },
      });

      map.addLayer({
        id: 'vn-archipelago-islands',
        type: 'circle',
        source: 'xcore-vn-sovereignty',
        maxzoom: 11,
        filter: ['==', ['get', 'kind'], 'island'],
        paint: {
          'circle-radius': 3.5,
          'circle-color': '#fbbf24',
          'circle-stroke-width': 1.2,
          'circle-stroke-color': '#091016',
        },
      });

      // Add crisp Vietnamese Sovereignty Labels (Hoàng Sa, Trường Sa, Biển Đông)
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

      // 2. User 1km / 3km rings + exact centered GPS dot on the SAME GeoJSON coordinate
      map.addSource('xcore-user-rings', {
        type: 'geojson',
        data: userRingsGeoJson,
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
          'line-opacity': 0.3,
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
          'line-opacity': 0.6,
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

      // 3. Venues GeoJSON clustered source
      map.addSource('xcore-venues', {
        type: 'geojson',
        data: geojsonVenues,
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

      if (basemapMode === 'openfreemap' || basemapMode === 'vietnam_custom') {
        map.addLayer({
          id: 'venue-price-labels',
          type: 'symbol',
          source: 'xcore-venues',
          filter: ['!', ['has', 'point_count']],
          layout: {
            'text-field': ['get', 'priceShort'],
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
      }

      map.on('click', 'venue-clusters', async (e) => {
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
        const id = e.features?.[0]?.properties?.id;
        if (!id) return;
        const found = venuesRef.current.find((v) => v.id === id);
        if (found) onSelectRef.current(found);
      });

      map.on('mouseenter', 'venue-clusters', () => {
        map.getCanvas().style.cursor = 'pointer';
      });
      map.on('mouseleave', 'venue-clusters', () => {
        map.getCanvas().style.cursor = '';
      });
      map.on('mouseenter', 'venue-points', () => {
        map.getCanvas().style.cursor = 'pointer';
      });
      map.on('mouseleave', 'venue-points', () => {
        map.getCanvas().style.cursor = '';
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
      for (const m of regionMarkersRef.current) m.remove();
      regionMarkersRef.current = [];
      map.remove();
      mapRef.current = null;
      setMapReady(false);
    };
  }, [useSvgFallback, basemapMode]);

  // Render 34 Post-07/2025 Administrative Region Labels when zoomed out (zoom 4.4–8.6)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    for (const m of regionMarkersRef.current) m.remove();
    regionMarkersRef.current = [];

    const z = map.getZoom();
    const showProvinces = z >= 4.4 && z <= 8.6;

    regionMarkersRef.current = regions.map((r) => {
      const el = document.createElement('button');
      el.type = 'button';
      el.className = `vn-province-chip ${r.has_curated_pack ? 'curated' : ''}`;
      el.textContent = r.short_name;
      el.title = `${r.name} (Địa giới hành chính mới 34 tỉnh/TP)`;
      el.style.display = showProvinces ? '' : 'none';
      el.addEventListener('click', () => {
        map.flyTo({
          center: [r.center_lng, r.center_lat],
          zoom: Math.max(r.default_zoom || 11.5, 11.5),
          duration: 650,
        });
      });
      return new Marker({ element: el, anchor: 'center' })
        .setLngLat([r.center_lng, r.center_lat])
        .addTo(map);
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

      map.flyTo({
        center: [userCoords.lng, userCoords.lat],
        zoom: Math.max(map.getZoom(), 14),
        duration: 750,
      });
    } else if (userLabelMarkerRef.current) {
      userLabelMarkerRef.current.remove();
      userLabelMarkerRef.current = null;
    }
  }, [userCoords?.lat, userCoords?.lng, userRingsGeoJson, mapReady]);

  // Fly smoothly when user switches administrative region manually (or selects ALL = Vietnam overview)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    if (selectedCity === 'ALL') {
      map.flyTo({
        center: VIETNAM_OVERVIEW_CENTER,
        zoom: VIETNAM_OVERVIEW_ZOOM,
        duration: 700,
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

  const handleZoomToVietnamOverview = () => {
    mapRef.current?.flyTo({
      center: VIETNAM_OVERVIEW_CENTER,
      zoom: VIETNAM_OVERVIEW_ZOOM,
      duration: 750,
    });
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
              setBasemapMode(CUSTOM_VIETNAM_STYLE_URL ? 'vietnam_custom' : 'carto_dark');
              setUseSvgFallback(false);
            }}
          >
            <Layers size={13} />
            Bật Bản đồ Việt Nam Dark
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
      style={{ position: 'relative', overflow: 'hidden', background: '#0b1017' }}
    >
      <div ref={containerRef} style={{ width: '100%', height: '100%' }} />

      {/* Top-Left Clean Status & Basemap Switcher Pill */}
      <div
        className="map-status-pill"
        style={{
          pointerEvents: 'auto',
          display: 'flex',
          alignItems: 'center',
          gap: '0.45rem',
        }}
      >
        <span>
          {basemapMode === 'vietnam_custom'
            ? `Bản đồ VN · ${selectedCity === 'ALL' ? 'Toàn quốc' : regionMeta.shortName}`
            : basemapMode === 'openfreemap'
              ? `VN Vector · ${selectedCity === 'ALL' ? 'Toàn quốc' : regionMeta.shortName}`
              : `VN Dark · ${selectedCity === 'ALL' ? 'Toàn quốc' : regionMeta.shortName}`}
        </span>
        <button
          type="button"
          className="map-mini-pill-btn"
          onClick={handleZoomToVietnamOverview}
          title="Thu nhỏ toàn cảnh Việt Nam (34 tỉnh/TP, Hoàng Sa & Trường Sa)"
        >
          <Compass size={11} />
          Toàn cảnh VN
        </button>
        <button
          type="button"
          className="map-mini-pill-btn"
          onClick={() =>
            setBasemapMode((m) => (m === 'carto_dark' ? 'openfreemap' : 'carto_dark'))
          }
          title="Chuyển nguồn nền bản đồ"
        >
          {basemapMode === 'carto_dark' ? 'Vector' : 'Đường phố'}
        </button>
      </div>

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

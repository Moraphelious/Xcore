import { useEffect, useMemo, useRef, useState } from 'react';
import 'maplibre-gl/dist/maplibre-gl.css';
import {
  Map as MapLibreMap,
  Marker,
  NavigationControl,
  type GeoJSONSource,
  type StyleSpecification,
} from 'maplibre-gl';
import { Layers, LocateFixed } from 'lucide-react';
import { getRegionMeta } from '../api/client';
import type { AdminRegion, CityCode, CyberVenuePin } from '../types/xcore';
import { detectWebGLSupport, SvgVietnamCartography } from './SvgVietnamCartography';

export const OPENFREEMAP_DARK_STYLE = 'https://tiles.openfreemap.org/styles/dark';

/**
 * Reliable real-street dark raster fallback (CartoDB Dark Matter @2x Retina).
 * Shows full Vietnamese street network, alleys (ngõ/hẻm), rivers, and district names
 * around ANY GPS coordinate without vector glyph/sprite 404 failures.
 */
export const CARTO_DARK_RASTER_STYLE: StyleSpecification = {
  version: 8,
  name: 'Xcore Dark Streets (Carto Retina)',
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
      attribution: '© OpenStreetMap contributors © CARTO',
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

type BasemapMode = 'openfreemap' | 'carto_dark';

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
  const [mapReady, setMapReady] = useState(false);
  const [basemapMode, setBasemapMode] = useState<BasemapMode>('carto_dark');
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
    userCoords ? [userCoords.lng, userCoords.lat] : getRegionMeta(selectedCity !== 'ALL' ? selectedCity : 'HN', regions).center
  );
  const initialZoomRef = useRef<number>(
    userCoords ? 14 : getRegionMeta(selectedCity !== 'ALL' ? selectedCity : 'HN', regions).zoom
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
      basemapMode === 'openfreemap'
        ? OPENFREEMAP_DARK_STYLE
        : CARTO_DARK_RASTER_STYLE;

    let map: MapLibreMap;
    try {
      map = new MapLibreMap({
        container: containerRef.current,
        style: styleConfig,
        center: initialCenterRef.current,
        zoom: initialZoomRef.current,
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
        if (basemapMode === 'openfreemap') {
          // Gracefully degrade OpenFreeMap -> Carto Dark real streets (still inside MapLibre GL!)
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
      // Ignore non-fatal glyph/sprite/tile abort warnings; only switch basemap on fatal style failure
      if (
        basemapMode === 'openfreemap' &&
        (errMsg.includes('Failed to fetch') ||
          errMsg.includes('404') ||
          errMsg.includes('AJAXError') ||
          errMsg.includes('NetworkError'))
      ) {
        setBasemapMode('carto_dark');
      }
    });

    map.on('load', () => {
      styleLoaded = true;
      window.clearTimeout(loadTimeout);
      if (disposed) return;

      // User 1km / 3km rings + exact centered GPS dot on the SAME GeoJSON coordinate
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

      // Exact mathematically centered User GPS dot (locked to ring center)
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

      // Venues GeoJSON clustered source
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

      // Only add text symbol layer when vector font glyphs exist (OpenFreeMap); raster style keeps clean crisp dots
      if (basemapMode === 'openfreemap') {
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

      map.on('moveend', () => {
        const c = map.getCenter();
        initialCenterRef.current = [c.lng, c.lat];
        initialZoomRef.current = map.getZoom();
        const b = map.getBounds();
        if (b && onViewportRef.current) {
          onViewportRef.current(
            `${b.getWest().toFixed(4)},${b.getSouth().toFixed(4)},${b.getEast().toFixed(4)},${b.getNorth().toFixed(4)}`
          );
        }
      });

      setMapReady(true);
    });

    return () => {
      disposed = true;
      window.clearTimeout(loadTimeout);
      canvas?.removeEventListener('webglcontextlost', handleContextLost);
      userLabelMarkerRef.current?.remove();
      userLabelMarkerRef.current = null;
      map.remove();
      mapRef.current = null;
      setMapReady(false);
    };
  }, [useSvgFallback, basemapMode]);

  // Update GeoJSON venues dynamically
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    const src = map.getSource('xcore-venues') as GeoJSONSource | undefined;
    src?.setData(geojsonVenues);
  }, [geojsonVenues, mapReady]);

  // Update User GPS 1km/3km Rings, Exact Dot & Label + Fly smoothly to new GPS coords!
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

      // Immediately center map around the user's updated GPS location so surrounding streets load!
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

  // Fly smoothly when user switches administrative region manually
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    map.flyTo({
      center: regionMeta.center,
      zoom: regionMeta.zoom,
      duration: 650,
    });
  }, [regionMeta.center[0], regionMeta.center[1], regionMeta.zoom, mapReady]);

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
              setBasemapMode('carto_dark');
              setUseSvgFallback(false);
            }}
          >
            <Layers size={13} />
            Bật Bản đồ đường phố Dark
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
      aria-label={`Bản đồ MapLibre khu vực ${regionMeta.name}`}
      style={{ position: 'relative', overflow: 'hidden', background: '#0b1017' }}
    >
      <div ref={containerRef} style={{ width: '100%', height: '100%' }} />

      {/* Top-Left Clean Status & Basemap Switcher Pill */}
      <div className="map-status-pill" style={{ pointerEvents: 'auto', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
        <span>
          {basemapMode === 'openfreemap'
            ? `OpenFreeMap Vector · ${regionMeta.shortName}`
            : `Đường phố Dark · ${regionMeta.shortName}`}
        </span>
        <button
          type="button"
          style={{
            background: 'rgba(255,255,255,0.08)',
            border: '1px solid rgba(255,255,255,0.14)',
            color: 'inherit',
            borderRadius: 999,
            padding: '0.08rem 0.45rem',
            fontSize: '0.68rem',
            cursor: 'pointer',
          }}
          onClick={() =>
            setBasemapMode((m) => (m === 'carto_dark' ? 'openfreemap' : 'carto_dark'))
          }
          title="Chuyển nguồn nền bản đồ"
        >
          {basemapMode === 'carto_dark' ? 'Vector' : 'Đường nét'}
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

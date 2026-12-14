import { useEffect, useMemo, useRef, useState } from 'react';
import 'maplibre-gl/dist/maplibre-gl.css';
import {
  Map as MapLibreMap,
  Marker,
  NavigationControl,
  type GeoJSONSource,
} from 'maplibre-gl';
import { Layers, LocateFixed } from 'lucide-react';
import { getRegionMeta } from '../api/client';
import type { AdminRegion, CityCode, CyberVenuePin } from '../types/xcore';
import { detectWebGLSupport, SvgVietnamCartography } from './SvgVietnamCartography';

export const OPENFREEMAP_DARK_STYLE = 'https://tiles.openfreemap.org/styles/dark';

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
  steps = 64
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
  const userMarkerRef = useRef<Marker | null>(null);
  const [mapReady, setMapReady] = useState(false);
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
          properties: { radius: '3km' },
          geometry: {
            type: 'Polygon' as const,
            coordinates: [buildCirclePolygon(userCoords.lng, userCoords.lat, 3000)],
          },
        },
        {
          type: 'Feature' as const,
          properties: { radius: '1km' },
          geometry: {
            type: 'Polygon' as const,
            coordinates: [buildCirclePolygon(userCoords.lng, userCoords.lat, 1000)],
          },
        },
      ],
    };
  }, [userCoords]);

  useEffect(() => {
    if (useSvgFallback || !containerRef.current) return;

    let styleLoaded = false;
    let disposed = false;

    let map: MapLibreMap;
    try {
      map = new MapLibreMap({
        container: containerRef.current,
        style: OPENFREEMAP_DARK_STYLE,
        center: regionMeta.center,
        zoom: regionMeta.zoom,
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
        setFallbackReason('OpenFreeMap phản hồi chậm');
        setUseSvgFallback(true);
      }
    }, 6500);

    const canvas = map.getCanvas();
    const handleContextLost = () => {
      if (!disposed) {
        setFallbackReason('WebGL context lost');
        setUseSvgFallback(true);
      }
    };
    canvas?.addEventListener('webglcontextlost', handleContextLost);

    map.on('error', () => {
      if (!styleLoaded && !disposed) {
        setFallbackReason('Không tải được tile OpenFreeMap');
        setUseSvgFallback(true);
      }
    });

    map.on('load', () => {
      styleLoaded = true;
      window.clearTimeout(loadTimeout);
      if (disposed) return;

      // User 1km / 3km rings source
      map.addSource('xcore-user-rings', {
        type: 'geojson',
        data: userRingsGeoJson,
      });

      map.addLayer({
        id: 'user-ring-3km-fill',
        type: 'fill',
        source: 'xcore-user-rings',
        filter: ['==', ['get', 'radius'], '3km'],
        paint: { 'fill-color': '#10b981', 'fill-opacity': 0.04 },
      });
      map.addLayer({
        id: 'user-ring-3km-line',
        type: 'line',
        source: 'xcore-user-rings',
        filter: ['==', ['get', 'radius'], '3km'],
        paint: {
          'line-color': '#10b981',
          'line-opacity': 0.28,
          'line-width': 1.2,
          'line-dasharray': [4, 4],
        },
      });
      map.addLayer({
        id: 'user-ring-1km-fill',
        type: 'fill',
        source: 'xcore-user-rings',
        filter: ['==', ['get', 'radius'], '1km'],
        paint: { 'fill-color': '#10b981', 'fill-opacity': 0.09 },
      });
      map.addLayer({
        id: 'user-ring-1km-line',
        type: 'line',
        source: 'xcore-user-rings',
        filter: ['==', ['get', 'radius'], '1km'],
        paint: {
          'line-color': '#34d399',
          'line-opacity': 0.55,
          'line-width': 1.5,
          'line-dasharray': [3, 3],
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
          'text-allow-overlap': true,
        },
        paint: { 'text-color': '#090d14' },
      });

      map.addLayer({
        id: 'venue-selected-halo',
        type: 'circle',
        source: 'xcore-venues',
        filter: ['all', ['!', ['has', 'point_count']], ['==', ['get', 'selected'], 1]],
        paint: {
          'circle-radius': 18,
          'circle-color': '#38bdf8',
          'circle-opacity': 0.28,
          'circle-stroke-width': 2,
          'circle-stroke-color': '#38bdf8',
        },
      });

      map.addLayer({
        id: 'venue-points',
        type: 'circle',
        source: 'xcore-venues',
        filter: ['!', ['has', 'point_count']],
        paint: {
          'circle-radius': [
            'case',
            ['==', ['get', 'selected'], 1],
            10,
            7.5,
          ],
          'circle-color': [
            'match',
            ['get', 'status'],
            'official_partner',
            '#f59e0b',
            'community_verified',
            '#0ea5e9',
            'needs_reverify',
            '#ef4444',
            '#94a3b8',
          ],
          'circle-stroke-width': 2,
          'circle-stroke-color': '#0b1017',
        },
      });

      map.addLayer({
        id: 'venue-price-label',
        type: 'symbol',
        source: 'xcore-venues',
        minzoom: 12.2,
        filter: ['!', ['has', 'point_count']],
        layout: {
          'text-field': ['concat', ['get', 'priceShort'], ' · ', ['get', 'name']],
          'text-size': 11,
          'text-offset': [0, 1.35],
          'text-anchor': 'top',
          'text-max-width': 12,
        },
        paint: {
          'text-color': '#e2e8f0',
          'text-halo-color': '#0b1017',
          'text-halo-width': 1.6,
        },
      });

      map.on('click', 'venue-clusters', (e) => {
        const features = map.queryRenderedFeatures(e.point, {
          layers: ['venue-clusters'],
        });
        const first = features[0];
        const clusterId = first?.properties?.cluster_id;
        const source = map.getSource('xcore-venues') as GeoJSONSource | undefined;
        if (!source || clusterId === undefined || first.geometry.type !== 'Point') {
          return;
        }
        source
          .getClusterExpansionZoom(Number(clusterId))
          .then((zoom) => {
            map.easeTo({
              center: first.geometry.type === 'Point' ? (first.geometry.coordinates as [number, number]) : regionMeta.center,
              zoom,
            });
          })
          .catch(() => undefined);
      });

      map.on('click', 'venue-points', (e) => {
        const feature = e.features?.[0];
        const id = feature?.properties?.id;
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
      userMarkerRef.current?.remove();
      userMarkerRef.current = null;
      map.remove();
      mapRef.current = null;
      setMapReady(false);
    };
  }, [useSvgFallback]);

  // Update GeoJSON venues dynamically
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    const src = map.getSource('xcore-venues') as GeoJSONSource | undefined;
    src?.setData(geojsonVenues);
  }, [geojsonVenues, mapReady]);

  // Update User GPS 1km/3km Rings & Pulsing Marker
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    const ringSrc = map.getSource('xcore-user-rings') as GeoJSONSource | undefined;
    ringSrc?.setData(userRingsGeoJson);

    if (userCoords) {
      if (!userMarkerRef.current) {
        const el = document.createElement('div');
        el.className = 'user-gps-marker';
        el.innerHTML =
          '<span class="user-gps-pulse"></span><span class="user-gps-core"></span><span class="user-gps-label">Vị trí của tôi</span>';
        userMarkerRef.current = new Marker({ element: el, anchor: 'center' })
          .setLngLat([userCoords.lng, userCoords.lat])
          .addTo(map);
      } else {
        userMarkerRef.current.setLngLat([userCoords.lng, userCoords.lat]);
      }
    } else if (userMarkerRef.current) {
      userMarkerRef.current.remove();
      userMarkerRef.current = null;
    }
  }, [userCoords, userRingsGeoJson, mapReady]);

  // Fly smoothly when region changes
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
            className="btn btn-secondary btn-sm map-mode-toggle-btn"
            onClick={() => {
              setFallbackReason(undefined);
              setUseSvgFallback(false);
            }}
          >
            <Layers size={13} />
            Bật OpenFreeMap 3D/Dark
          </button>
        )}
      </div>
    );
  }

  return (
    <div
      className="map-canvas maplibre-host"
      style={{ position: 'relative', overflow: 'hidden', background: '#0e141b' }}
    >
      <div
        ref={containerRef}
        id="xcore-maplibre-canvas"
        style={{ width: '100%', height: '100%' }}
      />

      <div className="map-engine-badge">
        OpenFreeMap Dark · {regionMeta.name}
      </div>

      <div className="map-fab-stack">
        {onRecenterGps && (
          <button
            type="button"
            id="btn-map-recenter-gps"
            className="map-fab-btn gps"
            title="Định vị lại vị trí của tôi"
            onClick={() => {
              if (userCoords && mapRef.current) {
                mapRef.current.flyTo({
                  center: [userCoords.lng, userCoords.lat],
                  zoom: 14.3,
                  duration: 550,
                });
              }
              onRecenterGps();
            }}
          >
            <LocateFixed size={17} />
          </button>
        )}
        <button
          type="button"
          className="map-fab-btn"
          title="Chuyển sang bản đồ SVG nhẹ (tắt WebGL)"
          onClick={() => {
            setFallbackReason('Chế độ nhẹ');
            setUseSvgFallback(true);
          }}
        >
          <Layers size={16} />
        </button>
      </div>
    </div>
  );
}

import { useEffect, useMemo, useRef, useState } from 'react';
import 'maplibre-gl/dist/maplibre-gl.css';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import {
  Map as MapLibreMap,
  Marker,
  NavigationControl,
  setWorkerUrl,
  type GeoJSONSource,
} from 'maplibre-gl';
import { Layers } from 'lucide-react';
import type { CyberVenuePin } from '../types/xcore';
import { VIETNAM_MAX_BOUNDS } from '../utils/vietnamSovereigntyData';
import { detectWebGLSupport } from './SvgVietnamCartography';
import { ESRI_DARK_RASTER_STYLE, OSM_STANDARD_STYLE } from './MapLibreCyberMap';

if (typeof window !== 'undefined' && maplibreWorkerUrl) {
  setWorkerUrl(new URL(maplibreWorkerUrl, window.location.href).href);
}

interface VenuePinPickerMapProps {
  lat: number;
  lng: number;
  nearbyPins: CyberVenuePin[];
  hasDuplicateConflict: boolean;
  onChangeCoords: (lat: number, lng: number, source: 'map_click' | 'map_drag') => void;
}

function buildRadarCircle(
  centerLng: number,
  centerLat: number,
  radiusMeters: number,
  steps = 48
): [number, number][] {
  const coords: [number, number][] = [];
  const dLat = radiusMeters / 111320;
  const dLng = radiusMeters / (111320 * Math.cos((centerLat * Math.PI) / 180) || 1);
  for (let i = 0; i <= steps; i++) {
    const angle = (i / steps) * 2 * Math.PI;
    coords.push([
      centerLng + dLng * Math.cos(angle),
      centerLat + dLat * Math.sin(angle),
    ]);
  }
  return coords;
}

export function VenuePinPickerMap({
  lat,
  lng,
  nearbyPins,
  hasDuplicateConflict,
  onChangeCoords,
}: VenuePinPickerMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const markerRef = useRef<Marker | null>(null);
  const [mapReady, setMapReady] = useState(false);
  const [basemap, setBasemap] = useState<'osm' | 'dark'>('osm');
  const [webglOk] = useState(() => detectWebGLSupport());
  const onChangeRef = useRef(onChangeCoords);
  onChangeRef.current = onChangeCoords;

  const initialPosRef = useRef({ lat, lng });
  const radarGeoJson = useMemo(
    () => ({
      type: 'FeatureCollection' as const,
      features: [
        {
          type: 'Feature' as const,
          properties: { conflict: hasDuplicateConflict ? 1 : 0 },
          geometry: {
            type: 'Polygon' as const,
            coordinates: [buildRadarCircle(lng, lat, 45)],
          },
        },
      ],
    }),
    [lat, lng, hasDuplicateConflict]
  );

  const nearbyGeoJson = useMemo(
    () => ({
      type: 'FeatureCollection' as const,
      features: nearbyPins.slice(0, 60).map((p) => ({
        type: 'Feature' as const,
        properties: { name: p.name },
        geometry: {
          type: 'Point' as const,
          coordinates: [p.lng, p.lat],
        },
      })),
    }),
    [nearbyPins]
  );

  const radarRef = useRef(radarGeoJson);
  radarRef.current = radarGeoJson;
  const nearbyRef = useRef(nearbyGeoJson);
  nearbyRef.current = nearbyGeoJson;
  const coordsRef = useRef({ lat, lng });
  coordsRef.current = { lat, lng };

  useEffect(() => {
    if (!webglOk || !containerRef.current) return;

    let disposed = false;
    const styleSpec = basemap === 'osm' ? OSM_STANDARD_STYLE : ESRI_DARK_RASTER_STYLE;

    let map: MapLibreMap;
    try {
      map = new MapLibreMap({
        container: containerRef.current,
        style: styleSpec,
        center: [initialPosRef.current.lng, initialPosRef.current.lat],
        zoom: 16.2,
        minZoom: 5,
        maxZoom: 19,
        maxBounds: VIETNAM_MAX_BOUNDS,
        attributionControl: false,
      });
    } catch {
      return;
    }

    mapRef.current = map;
    map.addControl(new NavigationControl({ showCompass: false }), 'bottom-right');

    const pinEl = document.createElement('div');
    pinEl.className = 'pin-picker-marker';
    pinEl.innerHTML = `<div class="pin-picker-head"></div><div class="pin-picker-stem"></div>`;

    const marker = new Marker({
      element: pinEl,
      anchor: 'bottom',
      draggable: true,
    })
      .setLngLat([coordsRef.current.lng, coordsRef.current.lat])
      .addTo(map);

    markerRef.current = marker;

    marker.on('dragend', () => {
      const pos = marker.getLngLat();
      initialPosRef.current = { lat: pos.lat, lng: pos.lng };
      onChangeRef.current(pos.lat, pos.lng, 'map_drag');
    });

    map.once('style.load', () => {
      if (disposed) return;

      map.addSource('picker-radar', {
        type: 'geojson',
        data: radarRef.current,
      });
      map.addLayer({
        id: 'picker-radar-fill',
        type: 'fill',
        source: 'picker-radar',
        paint: {
          'fill-color': ['case', ['==', ['get', 'conflict'], 1], '#f59e0b', '#10b981'],
          'fill-opacity': 0.16,
        },
      });
      map.addLayer({
        id: 'picker-radar-line',
        type: 'line',
        source: 'picker-radar',
        paint: {
          'line-color': ['case', ['==', ['get', 'conflict'], 1], '#f59e0b', '#34d399'],
          'line-width': 2,
          'line-dasharray': [3, 2],
        },
      });

      map.addSource('picker-nearby', {
        type: 'geojson',
        data: nearbyRef.current,
      });
      map.addLayer({
        id: 'picker-nearby-dots',
        type: 'circle',
        source: 'picker-nearby',
        paint: {
          'circle-radius': 6.5,
          'circle-color': '#38bdf8',
          'circle-stroke-width': 2,
          'circle-stroke-color': '#090d14',
        },
      });

      map.on('click', (e) => {
        const nextLat = Number(e.lngLat.lat.toFixed(6));
        const nextLng = Number(e.lngLat.lng.toFixed(6));
        marker.setLngLat([nextLng, nextLat]);
        initialPosRef.current = { lat: nextLat, lng: nextLng };
        onChangeRef.current(nextLat, nextLng, 'map_click');
      });

      setMapReady(true);
    });

    return () => {
      disposed = true;
      marker.remove();
      markerRef.current = null;
      map.remove();
      mapRef.current = null;
      setMapReady(false);
    };
  }, [webglOk, basemap]);

  // Keep marker + 45m radar synced & pan smoothly if coordinates updated externally
  useEffect(() => {
    const map = mapRef.current;
    const marker = markerRef.current;
    if (!map || !marker || !mapReady) return;

    marker.setLngLat([lng, lat]);
    initialPosRef.current = { lat, lng };

    const radarSrc = map.getSource('picker-radar') as GeoJSONSource | undefined;
    radarSrc?.setData(radarGeoJson);

    const center = map.getCenter();
    const movedFar = Math.hypot(center.lat - lat, center.lng - lng) > 0.002;
    if (movedFar) {
      map.flyTo({
        center: [lng, lat],
        zoom: Math.max(map.getZoom(), 16.2),
        duration: 500,
      });
    }
  }, [lat, lng, radarGeoJson, mapReady]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    const src = map.getSource('picker-nearby') as GeoJSONSource | undefined;
    src?.setData(nearbyGeoJson);
  }, [nearbyGeoJson, mapReady]);

  if (!webglOk) {
    return (
      <div className="pin-picker-fallback">
        <span>Chế độ chọn tọa độ tương thích ({lat.toFixed(5)}, {lng.toFixed(5)})</span>
      </div>
    );
  }

  return (
    <div className="pin-picker-wrap">
      <div ref={containerRef} className="pin-picker-canvas" />
      <div className="pin-picker-overlay-top">
        <span className="pin-picker-hint">Chạm bản đồ hoặc kéo ghim vào đúng cửa quán</span>
        <button
          type="button"
          className="pin-picker-style-btn"
          onClick={() => setBasemap((b) => (b === 'osm' ? 'dark' : 'osm'))}
          title="Đổi lớp bản đồ để nhìn rõ số nhà / tên ngõ"
        >
          <Layers size={11} />
          {basemap === 'osm' ? 'Phố OSM' : 'Nền Tối'}
        </button>
      </div>
    </div>
  );
}

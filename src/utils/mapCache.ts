import type { AdminRegion, CyberVenuePin } from '../types/xcore';

const CACHE_PREFIX = 'xcore_map_pins_v2_';
const REGIONS_CACHE_KEY = 'xcore_regions_v2';
const USER_LOC_KEY = 'xcore_user_loc_v2';

export interface CachedRegionPins {
  regionCode: string;
  serverTime: string;
  savedAt: number;
  pins: CyberVenuePin[];
}

export interface CachedUserLocation {
  lat: number;
  lng: number;
  regionCode: string;
  regionName?: string;
  updatedAt: number;
}

export function haversineDistanceMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

export function attachClientDistances(
  pins: CyberVenuePin[],
  coords: { lat: number; lng: number } | null
): CyberVenuePin[] {
  if (!coords) return pins;
  return pins.map((pin) => ({
    ...pin,
    user_distance_meters: haversineDistanceMeters(coords.lat, coords.lng, pin.lat, pin.lng),
  }));
}

export function loadRegionPinsFromCache(regionCode: string): CachedRegionPins | null {
  try {
    const raw = window.localStorage.getItem(`${CACHE_PREFIX}${regionCode || 'HN'}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedRegionPins;
    if (!parsed || !Array.isArray(parsed.pins)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveRegionPinsToCache(
  regionCode: string,
  pins: CyberVenuePin[],
  serverTime: string
): void {
  const key = `${CACHE_PREFIX}${regionCode || 'HN'}`;
  const payload: CachedRegionPins = {
    regionCode,
    serverTime,
    savedAt: Date.now(),
    // Trim computed user_distance_meters to keep localStorage ultra compact
    pins: pins.slice(0, 1200).map((p) => ({
      ...p,
      user_distance_meters: null,
    })),
  };

  try {
    window.localStorage.setItem(key, JSON.stringify(payload));
  } catch {
    // Handle QuotaExceededError cleanly by evicting older region caches first
    try {
      for (let i = window.localStorage.length - 1; i >= 0; i--) {
        const k = window.localStorage.key(i);
        if (k && k.startsWith(CACHE_PREFIX) && k !== key) {
          window.localStorage.removeItem(k);
        }
      }
      window.localStorage.setItem(key, JSON.stringify(payload));
    } catch {
      // Ignore unrecoverable storage quota restrictions
    }
  }
}

export function mergePinDeltas(
  existing: CyberVenuePin[],
  incoming: CyberVenuePin[]
): CyberVenuePin[] {
  if (incoming.length === 0) return existing;
  const map = new Map<string, CyberVenuePin>();
  for (const pin of existing) {
    map.set(pin.id, pin);
  }
  for (const pin of incoming) {
    map.set(pin.id, pin);
  }
  return Array.from(map.values());
}

export function loadCachedRegions(): AdminRegion[] {
  try {
    const raw = window.localStorage.getItem(REGIONS_CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as { regions?: AdminRegion[] };
    return Array.isArray(parsed.regions) ? parsed.regions : [];
  } catch {
    return [];
  }
}

export function saveCachedRegions(regions: AdminRegion[]): void {
  try {
    window.localStorage.setItem(
      REGIONS_CACHE_KEY,
      JSON.stringify({ savedAt: Date.now(), regions })
    );
  } catch {
    // ignore storage errors
  }
}

export function loadCachedUserLocation(): CachedUserLocation | null {
  try {
    const raw = window.localStorage.getItem(USER_LOC_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedUserLocation;
    if (
      parsed &&
      typeof parsed.lat === 'number' &&
      typeof parsed.lng === 'number' &&
      parsed.regionCode
    ) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function saveCachedUserLocation(loc: CachedUserLocation): void {
  try {
    window.localStorage.setItem(USER_LOC_KEY, JSON.stringify(loc));
  } catch {
    // ignore storage errors
  }
}

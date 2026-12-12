import crypto from 'node:crypto';

export type PilotCityCode = 'HN' | 'HCM' | 'DN';

export const CITY_DEFAULT_COORDS: Record<PilotCityCode, { lat: number; lng: number }> = {
  HN: { lat: 21.0285, lng: 105.8542 },
  HCM: { lat: 10.7769, lng: 106.7009 },
  DN: { lat: 16.0544, lng: 108.2022 },
};

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') {
    return false;
  }
  const [, salt, originalHex] = parts;
  if (!salt || !originalHex) return false;
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const original = Buffer.from(originalHex, 'hex');
    if (derived.length !== original.length) return false;
    return crypto.timingSafeEqual(derived, original);
  } catch {
    return false;
  }
}

export function generateSessionToken(): string {
  return crypto.randomBytes(32).toString('hex');
}

export function hashSessionToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function parseCookies(header?: string): Record<string, string> {
  const out: Record<string, string> = {};
  if (!header) return out;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      try {
        out[key] = decodeURIComponent(val);
      } catch {
        out[key] = val;
      }
    }
  }
  return out;
}

function haversineApproxSq(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const dLat = lat1 - lat2;
  const dLng = (lng1 - lng2) * Math.cos(((lat1 + lat2) / 2) * (Math.PI / 180));
  return dLat * dLat + dLng * dLng;
}

export function detectNearestCity(lat: number, lng: number): PilotCityCode {
  let bestCity: PilotCityCode = 'HN';
  let bestDist = Infinity;
  (Object.keys(CITY_DEFAULT_COORDS) as PilotCityCode[]).forEach((code) => {
    const c = CITY_DEFAULT_COORDS[code];
    const d = haversineApproxSq(lat, lng, c.lat, c.lng);
    if (d < bestDist) {
      bestDist = d;
      bestCity = code;
    }
  });
  return bestCity;
}

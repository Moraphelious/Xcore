import { Router } from 'express';
import { resolveRegionByCoords } from './regions.js';

export const geoRouter = Router();

const NOMINATIM_BASE = 'https://nominatim.openstreetmap.org';
const USER_AGENT = 'XcoreCyberMap/1.0 (https://github.com/Moraphelious/Xcore)';

const ALLOWED_GMAPS_HOSTS = new Set([
  'maps.app.goo.gl',
  'goo.gl',
  'www.google.com',
  'maps.google.com',
  'google.com',
  'www.google.vn',
  'maps.google.vn',
]);

// Simple in-memory cache so identical lookups stay instant and polite to OSM Nominatim
interface CacheEntry {
  expiresAt: number;
  payload: unknown;
}
const geoCache = new Map<string, CacheEntry>();

function getCached<T>(key: string): T | null {
  const hit = geoCache.get(key);
  if (!hit) return null;
  if (Date.now() > hit.expiresAt) {
    geoCache.delete(key);
    return null;
  }
  return hit.payload as T;
}

function setCached(key: string, payload: unknown, ttlMs = 5 * 60 * 1000) {
  if (geoCache.size > 250) {
    const oldestKey = geoCache.keys().next().value;
    if (oldestKey) geoCache.delete(oldestKey);
  }
  geoCache.set(key, { expiresAt: Date.now() + ttlMs, payload });
}

function normalizeText(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// Legacy 63-province & current 34-region mapper to Xcore Post-07/2025 codes
const PROVINCE_NAME_TO_34_CODE: Array<[string, string]> = [
  ['ha noi', 'HN'],
  ['hanoi', 'HN'],
  ['ho chi minh', 'HCM'],
  ['tp hcm', 'HCM'],
  ['sai gon', 'HCM'],
  ['binh duong', 'HCM'],
  ['ba ria vung tau', 'HCM'],
  ['da nang', 'DN'],
  ['quang nam', 'DN'],
  ['hai phong', 'HP'],
  ['hai duong', 'HP'],
  ['hue', 'HUE'],
  ['thua thien hue', 'HUE'],
  ['can tho', 'CT'],
  ['soc trang', 'CT'],
  ['hau giang', 'CT'],
  ['an giang', 'AG'],
  ['kien giang', 'AG'],
  ['bac ninh', 'BN'],
  ['bac giang', 'BN'],
  ['ca mau', 'CM'],
  ['bac lieu', 'CM'],
  ['cao bang', 'CB'],
  ['dak lak', 'DL'],
  ['phu yen', 'DL'],
  ['dien bien', 'DB'],
  ['dong nai', 'DNAI'],
  ['binh phuoc', 'DNAI'],
  ['dong thap', 'DT'],
  ['tien giang', 'DT'],
  ['gia lai', 'GL'],
  ['binh dinh', 'GL'],
  ['ha tinh', 'HT'],
  ['hung yen', 'HY'],
  ['thai binh', 'HY'],
  ['khanh hoa', 'KH'],
  ['ninh thuan', 'KH'],
  ['lai chau', 'LCH'],
  ['lam dong', 'LD'],
  ['dak nong', 'LD'],
  ['binh thuan', 'LD'],
  ['lang son', 'LS'],
  ['lao cai', 'LC'],
  ['yen bai', 'LC'],
  ['nghe an', 'NA'],
  ['ninh binh', 'NB'],
  ['ha nam', 'NB'],
  ['nam dinh', 'NB'],
  ['phu tho', 'PT'],
  ['vinh phuc', 'PT'],
  ['hoa binh', 'PT'],
  ['quang ngai', 'QNG'],
  ['kon tum', 'QNG'],
  ['quang ninh', 'QNI'],
  ['quang tri', 'QT'],
  ['quang binh', 'QT'],
  ['son la', 'SL'],
  ['tay ninh', 'TN'],
  ['long an', 'TN'],
  ['thai nguyen', 'TNG'],
  ['bac kan', 'TNG'],
  ['thanh hoa', 'TH'],
  ['tuyen quang', 'TQ'],
  ['ha giang', 'TQ'],
  ['vinh long', 'VL'],
  ['ben tre', 'VL'],
  ['tra vinh', 'VL'],
];

const ISO_TO_34_CODE: Record<string, string> = {
  'VN-HN': 'HN',
  'VN-SG': 'HCM',
  'VN-57': 'HCM', // Binh Duong
  'VN-43': 'HCM', // Ba Ria - Vung Tau
  'VN-DN': 'DN',
  'VN-27': 'DN', // Quang Nam
  'VN-HP': 'HP',
  'VN-61': 'HP', // Hai Duong
  'VN-26': 'HUE',
  'VN-CT': 'CT',
  'VN-52': 'CT', // Soc Trang
  'VN-73': 'CT', // Hau Giang
  'VN-44': 'AG',
  'VN-47': 'AG', // Kien Giang
  'VN-56': 'BN',
  'VN-54': 'BN', // Bac Giang
  'VN-59': 'CM',
  'VN-55': 'CM', // Bac Lieu
  'VN-04': 'CB',
  'VN-33': 'DL',
  'VN-32': 'DL', // Phu Yen
  'VN-71': 'DB',
  'VN-39': 'DNAI',
  'VN-58': 'DNAI', // Binh Phuoc
  'VN-45': 'DT',
  'VN-46': 'DT', // Tien Giang
  'VN-30': 'GL',
  'VN-31': 'GL', // Binh Dinh
  'VN-23': 'HT',
  'VN-66': 'HY',
  'VN-20': 'HY', // Thai Binh
  'VN-34': 'KH',
  'VN-36': 'KH', // Ninh Thuan
  'VN-01': 'LCH',
  'VN-35': 'LD',
  'VN-72': 'LD', // Dak Nong
  'VN-40': 'LD', // Binh Thuan
  'VN-09': 'LS',
  'VN-02': 'LC',
  'VN-06': 'LC', // Yen Bai
  'VN-22': 'NA',
  'VN-18': 'NB',
  'VN-63': 'NB', // Ha Nam
  'VN-67': 'NB', // Nam Dinh
  'VN-68': 'PT',
  'VN-70': 'PT', // Vinh Phuc
  'VN-14': 'PT', // Hoa Binh
  'VN-29': 'QNG',
  'VN-28': 'QNG', // Kon Tum
  'VN-13': 'QNI',
  'VN-25': 'QT',
  'VN-24': 'QT', // Quang Binh
  'VN-05': 'SL',
  'VN-37': 'TN',
  'VN-41': 'TN', // Long An
  'VN-69': 'TNG',
  'VN-53': 'TNG', // Bac Kan
  'VN-21': 'TH',
  'VN-07': 'TQ',
  'VN-03': 'TQ', // Ha Giang
  'VN-49': 'VL',
  'VN-50': 'VL', // Ben Tre
  'VN-51': 'VL', // Tra Vinh
};

function mapNominatimProvinceTo34Code(
  address: Record<string, string> | undefined,
  displayName?: string
): string | null {
  if (address) {
    const iso = address['ISO3166-2-lvl4'];
    if (iso && ISO_TO_34_CODE[iso]) {
      return ISO_TO_34_CODE[iso];
    }
    const candidates = [address.city, address.state, address.province, address.county]
      .filter(Boolean)
      .map((v) => normalizeText(v));
    for (const cand of candidates) {
      for (const [needle, code] of PROVINCE_NAME_TO_34_CODE) {
        if (cand.includes(needle)) return code;
      }
    }
  }
  if (displayName) {
    const norm = normalizeText(displayName);
    for (const [needle, code] of PROVINCE_NAME_TO_34_CODE) {
      if (norm.includes(needle)) return code;
    }
  }
  return null;
}

interface NominatimAddress {
  house_number?: string;
  road?: string;
  pedestrian?: string;
  neighbourhood?: string;
  quarter?: string;
  hamlet?: string;
  suburb?: string;
  town?: string;
  village?: string;
  city_district?: string;
  county?: string;
  city?: string;
  state?: string;
  province?: string;
  commercial?: string;
  amenity?: string;
  [k: string]: string | undefined;
}

interface NominatimItem {
  place_id?: number;
  lat: string;
  lon: string;
  name?: string;
  display_name?: string;
  address?: NominatimAddress;
}

async function normalizeNominatimItem(item: NominatimItem) {
  const lat = Number(item.lat);
  const lng = Number(item.lon);
  const addr = item.address || {};
  const streetParts = [addr.house_number, addr.road || addr.pedestrian || addr.neighbourhood]
    .filter(Boolean)
    .join(' ')
    .trim();
  const wardOrDistrict =
    addr.suburb ||
    addr.city_district ||
    addr.quarter ||
    addr.town ||
    addr.village ||
    addr.county ||
    '';

  let cityCode = mapNominatimProvinceTo34Code(
    addr as Record<string, string>,
    item.display_name
  );
  let cityName = addr.city || addr.state || addr.province || '';

  if (Number.isFinite(lat) && Number.isFinite(lng)) {
    const resolved = await resolveRegionByCoords(lat, lng).catch(() => null);
    if (resolved?.region) {
      if (!cityCode) cityCode = resolved.region.code;
      if (!cityName) cityName = resolved.region.name;
    }
  }

  return {
    placeId: item.place_id ?? Math.round(lat * 1e5 + lng * 1e5),
    lat,
    lng,
    label: item.name || streetParts || wardOrDistrict || item.display_name || '',
    displayName: item.display_name || '',
    streetAddress: streetParts || item.name || wardOrDistrict || 'Gần vị trí đã chọn',
    districtName: wardOrDistrict || cityName || 'Trung tâm',
    wardName: addr.quarter || addr.neighbourhood || addr.suburb || '',
    cityCode: cityCode || 'HN',
    cityName,
  };
}

function extractCoordsFromTextOrUrl(rawInput: string): {
  lat: number | null;
  lng: number | null;
  placeName: string | null;
} {
  const text = rawInput.trim();
  let placeName: string | null = null;

  const placeMatch = text.match(/\/maps\/place\/([^/@?]+)/i);
  if (placeMatch?.[1]) {
    try {
      placeName = decodeURIComponent(placeMatch[1].replace(/\+/g, ' ')).trim();
    } catch {
      placeName = placeMatch[1].replace(/\+/g, ' ').trim();
    }
  }

  // Pattern 1: !3d<lat>!4d<lng> (exact pin coords inside Google Maps URLs)
  const exactPin = text.match(/!3d(-?\d{1,2}\.\d+)!4d(-?\d{1,3}\.\d+)/);
  if (exactPin) {
    const lat = Number(exactPin[1]);
    const lng = Number(exactPin[2]);
    if (Math.abs(lat) <= 90 && Math.abs(lng) <= 180) {
      return { lat, lng, placeName };
    }
  }

  // Pattern 2: @<lat>,<lng>
  const atCoords = text.match(/@(-?\d{1,2}\.\d+),\s*(-?\d{1,3}\.\d+)/);
  if (atCoords) {
    const lat = Number(atCoords[1]);
    const lng = Number(atCoords[2]);
    if (Math.abs(lat) <= 90 && Math.abs(lng) <= 180) {
      return { lat, lng, placeName };
    }
  }

  // Pattern 3: ?q=<lat>,<lng> or &ll=<lat>,<lng> or &center=<lat>,<lng>
  const queryCoords = text.match(/(?:[?&](?:q|query|ll|center)=)(-?\d{1,2}\.\d+)(?:,|%2C)\s*(-?\d{1,3}\.\d+)/i);
  if (queryCoords) {
    const lat = Number(queryCoords[1]);
    const lng = Number(queryCoords[2]);
    if (Math.abs(lat) <= 90 && Math.abs(lng) <= 180) {
      return { lat, lng, placeName };
    }
  }

  // Pattern 4: Plain pasted "21.0365, 105.7825"
  const rawPair = text.match(/^\s*(-?\d{1,2}\.\d{3,})\s*[,;\s]\s*(-?\d{1,3}\.\d{3,})\s*$/);
  if (rawPair) {
    const lat = Number(rawPair[1]);
    const lng = Number(rawPair[2]);
    if (Math.abs(lat) <= 90 && Math.abs(lng) <= 180) {
      return { lat, lng, placeName };
    }
  }

  return { lat: null, lng: null, placeName };
}

// GET /api/geo/search?q=...&lat=...&lng=... - Keyless Vietnam address autocomplete via OSM Nominatim
geoRouter.get('/search', async (req, res) => {
  try {
    const q = String(req.query.q || '').trim();
    if (q.length < 2) {
      res.json({ results: [] });
      return;
    }

    const cacheKey = `search:${q.toLowerCase()}`;
    const cached = getCached<{ results: unknown[] }>(cacheKey);
    if (cached) {
      res.json(cached);
      return;
    }

    const runSearch = async (queryText: string): Promise<NominatimItem[]> => {
      const url = new URL(`${NOMINATIM_BASE}/search`);
      url.searchParams.set('q', queryText);
      url.searchParams.set('format', 'jsonv2');
      url.searchParams.set('addressdetails', '1');
      url.searchParams.set('countrycodes', 'vn');
      url.searchParams.set('accept-language', 'vi');
      url.searchParams.set('limit', '6');

      const response = await fetch(url.toString(), {
        headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
        signal: AbortSignal.timeout(5500),
      });

      if (!response.ok) {
        throw new Error(`NOMINATIM_${response.status}`);
      }
      return (await response.json()) as NominatimItem[];
    };

    let rawList = await runSearch(q);
    let preservedAlleyPrefix = '';

    // Vietnam ngõ/hẻm fallback: if "Số 14 Ngõ 175 Xuân Thủy" yields 0 exact OSM hits, search parent street "Xuân Thủy"
    if (rawList.length === 0) {
      const alleyMatch = q.match(
        /^((?:số\s+|so\s+)?[\d/a-zA-Z-]*\s*(?:(?:ngõ|ngo|ngách|ngach|hẻm|hem|kiệt|kiet|lô|lo|tổ|to)\s+[\d/a-zA-Z-]+[\s,]*)+)/i
      );
      const leadNumberMatch = q.match(/^((?:số\s+|so\s+)?\d+[a-zA-Z]?(?:\/\d+[a-zA-Z]?)*[\s,]+)/i);
      const stripped = alleyMatch
        ? q.slice(alleyMatch[0].length).trim()
        : leadNumberMatch
          ? q.slice(leadNumberMatch[0].length).trim()
          : '';
      if (stripped.length >= 3 && stripped !== q) {
        preservedAlleyPrefix = (alleyMatch?.[0] || leadNumberMatch?.[0] || '')
          .replace(/[,\s]+$/g, '')
          .trim();
        rawList = await runSearch(stripped);
      }
    }

    const results = await Promise.all(
      rawList.map(async (item) => {
        const normalized = await normalizeNominatimItem(item);
        if (preservedAlleyPrefix && normalized.streetAddress) {
          return {
            ...normalized,
            label: `${preservedAlleyPrefix} ${normalized.label}`.trim(),
            streetAddress: `${preservedAlleyPrefix}, ${normalized.streetAddress}`,
          };
        }
        return normalized;
      })
    );
    const payload = { results };
    setCached(cacheKey, payload);
    res.json(payload);
  } catch (err) {
    console.error('Geo search error:', err);
    res.status(502).json({ error: 'Không tìm được địa chỉ lúc này, bạn có thể chạm ghim trực tiếp lên bản đồ.', results: [] });
  }
});

// GET /api/geo/reverse?lat=...&lng=... - Keyless reverse geocoding + PostGIS 34-region resolution
geoRouter.get('/reverse', async (req, res) => {
  try {
    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
      res.status(400).json({ error: 'Tọa độ không hợp lệ.' });
      return;
    }

    const cacheKey = `rev:${lat.toFixed(5)},${lng.toFixed(5)}`;
    const cached = getCached<Record<string, unknown>>(cacheKey);
    if (cached) {
      res.json(cached);
      return;
    }

    const regionResolved = await resolveRegionByCoords(lat, lng).catch(() => null);

    let resultPayload: Record<string, unknown> = {
      lat,
      lng,
      cityCode: regionResolved?.region?.code || 'HN',
      cityName: regionResolved?.region?.name || 'TP. Hà Nội',
      districtName: regionResolved?.region?.short_name || 'Trung tâm',
      wardName: '',
      streetAddress: '',
      displayName: '',
    };

    try {
      const url = new URL(`${NOMINATIM_BASE}/reverse`);
      url.searchParams.set('lat', lat.toFixed(6));
      url.searchParams.set('lon', lng.toFixed(6));
      url.searchParams.set('format', 'jsonv2');
      url.searchParams.set('addressdetails', '1');
      url.searchParams.set('accept-language', 'vi');

      const response = await fetch(url.toString(), {
        headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
        signal: AbortSignal.timeout(4500),
      });

      if (response.ok) {
        const item = (await response.json()) as NominatimItem;
        if (item && item.address) {
          const normalized = await normalizeNominatimItem({
            ...item,
            lat: String(lat),
            lon: String(lng),
          });
          resultPayload = {
            ...normalized,
            cityCode: normalized.cityCode || resultPayload.cityCode,
          };
        }
      }
    } catch {
      // Fallback safely to PostGIS region only
    }

    setCached(cacheKey, resultPayload);
    res.json(resultPayload);
  } catch (err) {
    console.error('Geo reverse error:', err);
    res.status(500).json({ error: 'Không thể dò địa chỉ từ vị trí ghim.' });
  }
});

// POST /api/geo/parse-maps-link - Parse Google Maps full/short URLs or lat,lng coordinates safely (no SSRF)
geoRouter.post('/parse-maps-link', async (req, res) => {
  try {
    const raw = String(req.body?.input || req.body?.url || '').trim();
    if (!raw) {
      res.status(400).json({ error: 'Vui lòng dán link Google Maps hoặc tọa độ.' });
      return;
    }

    // 1. Direct extraction (instant for full Google Maps URLs or pasted lat, lng)
    let extracted = extractCoordsFromTextOrUrl(raw);
    let resolvedUrl = raw;

    // 2. If short Google Maps link (maps.app.goo.gl / goo.gl/maps), resolve redirect strictly via allowlisted hosts
    if (extracted.lat === null || extracted.lng === null) {
      const urlMatch = raw.match(/https?:\/\/[^\s]+/i);
      if (urlMatch?.[0]) {
        let parsedUrl: URL;
        try {
          parsedUrl = new URL(urlMatch[0]);
        } catch {
          res.status(400).json({ error: 'Liên kết không hợp lệ.' });
          return;
        }

        if (!ALLOWED_GMAPS_HOSTS.has(parsedUrl.hostname.toLowerCase())) {
          res.status(400).json({
            error: 'Chỉ hỗ trợ giải mã link Google Maps chính thức (maps.app.goo.gl, google.com/maps).',
          });
          return;
        }

        const resp = await fetch(parsedUrl.toString(), {
          method: 'GET',
          redirect: 'follow',
          headers: {
            'User-Agent': 'Mozilla/5.0 (compatible; XcoreBot/1.0)',
            Accept: 'text/html',
          },
          signal: AbortSignal.timeout(5500),
        });

        resolvedUrl = resp.url || parsedUrl.toString();
        const finalHost = new URL(resolvedUrl).hostname.toLowerCase();
        if (!ALLOWED_GMAPS_HOSTS.has(finalHost)) {
          res.status(400).json({ error: 'Link rút gọn không trỏ về Google Maps hợp lệ.' });
          return;
        }

        extracted = extractCoordsFromTextOrUrl(resolvedUrl);

        if (extracted.lat === null || extracted.lng === null) {
          const html = (await resp.text()).slice(0, 120000);
          extracted = extractCoordsFromTextOrUrl(html);
          if (!extracted.placeName) {
            const ogTitle = html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i);
            if (ogTitle?.[1]) {
              extracted.placeName = ogTitle[1].replace(/\s*[-·]\s*Google Maps$/i, '').trim();
            }
          }
        }
      }
    }

    if (extracted.lat === null || extracted.lng === null) {
      res.status(422).json({
        error:
          'Không tìm thấy tọa độ trong link này. Hãy mở link trên trình duyệt rồi copy URL đầy đủ, hoặc tìm địa chỉ / chạm ghim trên bản đồ.',
      });
      return;
    }

    // Reverse geocode extracted pin so address & 34-province code auto-fill immediately
    const regionResolved = await resolveRegionByCoords(extracted.lat, extracted.lng).catch(() => null);
    let reverseInfo: Record<string, unknown> = {
      lat: extracted.lat,
      lng: extracted.lng,
      cityCode: regionResolved?.region?.code || 'HN',
      districtName: regionResolved?.region?.short_name || 'Trung tâm',
      streetAddress: '',
    };

    try {
      const revUrl = new URL(`${NOMINATIM_BASE}/reverse`);
      revUrl.searchParams.set('lat', extracted.lat.toFixed(6));
      revUrl.searchParams.set('lon', extracted.lng.toFixed(6));
      revUrl.searchParams.set('format', 'jsonv2');
      revUrl.searchParams.set('addressdetails', '1');
      revUrl.searchParams.set('accept-language', 'vi');
      const revResp = await fetch(revUrl.toString(), {
        headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
        signal: AbortSignal.timeout(4000),
      });
      if (revResp.ok) {
        const item = (await revResp.json()) as NominatimItem;
        if (item?.address) {
          reverseInfo = await normalizeNominatimItem({
            ...item,
            lat: String(extracted.lat),
            lon: String(extracted.lng),
          });
        }
      }
    } catch {
      // keep regionResolved fallback
    }

    res.json({
      lat: extracted.lat,
      lng: extracted.lng,
      suggestedName: extracted.placeName,
      resolvedUrl,
      ...reverseInfo,
    });
  } catch (err) {
    console.error('Parse Google Maps link error:', err);
    res.status(502).json({
      error: 'Không giải mã được link rút gọn lúc này. Bạn có thể tìm theo tên đường hoặc chạm trực tiếp lên bản đồ.',
    });
  }
});

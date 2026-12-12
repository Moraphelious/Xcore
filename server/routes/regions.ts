import { Router } from 'express';
import { pool } from '../db.js';

export const regionsRouter = Router();

export interface ResolvedAdminRegion {
  code: string;
  name: string;
  short_name: string;
  region_type: 'municipality' | 'province';
  center_lat: number;
  center_lng: number;
  min_lng: number;
  min_lat: number;
  max_lng: number;
  max_lat: number;
  default_zoom: number;
  has_curated_pack: boolean;
  venue_count?: number;
}

export async function resolveRegionByCoords(
  lat: number,
  lng: number
): Promise<{
  region: ResolvedAdminRegion | null;
  nearestCuratedRegion: ResolvedAdminRegion | null;
  distanceToCuratedKm: number | null;
}> {
  const covered = await pool.query(
    `SELECT
       code, name, short_name, region_type,
       ST_Y(center_point::geometry)::float8 AS center_lat,
       ST_X(center_point::geometry)::float8 AS center_lng,
       ST_XMin(bbox_geom)::float8 AS min_lng,
       ST_YMin(bbox_geom)::float8 AS min_lat,
       ST_XMax(bbox_geom)::float8 AS max_lng,
       ST_YMax(bbox_geom)::float8 AS max_lat,
       default_zoom::float8 AS default_zoom,
       has_curated_pack
     FROM admin_regions
     WHERE ST_Covers(bbox_geom, ST_SetSRID(ST_MakePoint($1::float8, $2::float8), 4326))
     ORDER BY ST_Distance(center_point, ST_SetSRID(ST_MakePoint($1::float8, $2::float8), 4326)::geography) ASC
     LIMIT 1`,
    [lng, lat]
  );

  let region: ResolvedAdminRegion | undefined = covered.rows[0];
  if (!region) {
    const nearest = await pool.query(
      `SELECT
         code, name, short_name, region_type,
         ST_Y(center_point::geometry)::float8 AS center_lat,
         ST_X(center_point::geometry)::float8 AS center_lng,
         ST_XMin(bbox_geom)::float8 AS min_lng,
         ST_YMin(bbox_geom)::float8 AS min_lat,
         ST_XMax(bbox_geom)::float8 AS max_lng,
         ST_YMax(bbox_geom)::float8 AS max_lat,
         default_zoom::float8 AS default_zoom,
         has_curated_pack
       FROM admin_regions
       ORDER BY ST_Distance(center_point, ST_SetSRID(ST_MakePoint($1::float8, $2::float8), 4326)::geography) ASC
       LIMIT 1`,
      [lng, lat]
    );
    region = nearest.rows[0];
  }

  let nearestCuratedRegion: ResolvedAdminRegion | null = region?.has_curated_pack ? region : null;
  let distanceToCuratedKm: number | null = region?.has_curated_pack ? 0 : null;

  if (region && !region.has_curated_pack) {
    const curatedRes = await pool.query(
      `SELECT
         code, name, short_name, region_type,
         ST_Y(center_point::geometry)::float8 AS center_lat,
         ST_X(center_point::geometry)::float8 AS center_lng,
         ST_XMin(bbox_geom)::float8 AS min_lng,
         ST_YMin(bbox_geom)::float8 AS min_lat,
         ST_XMax(bbox_geom)::float8 AS max_lng,
         ST_YMax(bbox_geom)::float8 AS max_lat,
         default_zoom::float8 AS default_zoom,
         has_curated_pack,
         ROUND((ST_Distance(center_point, ST_SetSRID(ST_MakePoint($1::float8, $2::float8), 4326)::geography) / 1000.0)::numeric, 1)::float8 AS dist_km
       FROM admin_regions
       WHERE has_curated_pack = TRUE
       ORDER BY dist_km ASC
       LIMIT 1`,
      [lng, lat]
    );
    if (curatedRes.rows[0]) {
      const row = curatedRes.rows[0];
      distanceToCuratedKm = Number(row.dist_km);
      nearestCuratedRegion = row;
    }
  }

  return {
    region: region ?? null,
    nearestCuratedRegion,
    distanceToCuratedKm,
  };
}

export async function isValidRegionCode(code: string): Promise<boolean> {
  if (!code) return false;
  const r = await pool.query(`SELECT 1 FROM admin_regions WHERE code = $1 LIMIT 1`, [
    code.trim().toUpperCase(),
  ]);
  return Boolean(r.rowCount && r.rowCount > 0);
}

// GET /api/regions - List Vietnam's 34 administrative regions + venue count
regionsRouter.get('/', async (_req, res) => {
  try {
    res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=3600');
    const result = await pool.query(`
      SELECT
        ar.code,
        ar.name,
        ar.short_name,
        ar.region_type,
        ST_Y(ar.center_point::geometry)::float8 AS center_lat,
        ST_X(ar.center_point::geometry)::float8 AS center_lng,
        ST_XMin(ar.bbox_geom)::float8 AS min_lng,
        ST_YMin(ar.bbox_geom)::float8 AS min_lat,
        ST_XMax(ar.bbox_geom)::float8 AS max_lng,
        ST_YMax(ar.bbox_geom)::float8 AS max_lat,
        ar.default_zoom::float8 AS default_zoom,
        ar.has_curated_pack,
        ar.sort_order,
        COUNT(cv.id)::int AS venue_count
      FROM admin_regions ar
      LEFT JOIN cyber_venues cv ON cv.city_code = ar.code
      GROUP BY ar.code
      ORDER BY ar.sort_order ASC, ar.name ASC
    `);
    res.json({ regions: result.rows });
  } catch (err) {
    console.error('Error fetching admin regions:', err);
    res.status(500).json({ error: 'Không tải được danh sách khu vực hành chính.' });
  }
});

// GET /api/regions/resolve?lat=...&lng=... - Resolve GPS coordinates to Vietnam administrative unit
regionsRouter.get('/resolve', async (req, res) => {
  try {
    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
      res.status(400).json({ error: 'Tọa độ GPS không hợp lệ để dò khu vực hành chính.' });
      return;
    }

    const resolved = await resolveRegionByCoords(lat, lng);
    res.json(resolved);
  } catch (err) {
    console.error('Error resolving region from GPS:', err);
    res.status(500).json({ error: 'Không dò được khu vực hành chính từ tọa độ.' });
  }
});

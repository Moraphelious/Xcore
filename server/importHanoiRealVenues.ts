import { pathToFileURL } from 'node:url';
import type { PoolClient } from 'pg';
import { pool } from './db.js';
import { HANOI_REAL_VENUES } from './data/hanoiRealVenues.js';

export async function importHanoiRealVenues(client: PoolClient): Promise<{
  totalSource: number;
  inserted: number;
  skippedDuplicateOrExisting: number;
}> {
  let inserted = 0;
  let skippedDuplicateOrExisting = 0;

  for (const item of HANOI_REAL_VENUES) {
    const coverByScale =
      item.venueScale === 'esports_arena'
        ? '/images/cyber-arena.jpg'
        : item.venueScale === 'mini_cyber'
          ? '/images/mini-cyber.jpg'
          : '/images/net-co.jpg';

    const amenities = item.monitorSpec ? [item.monitorSpec] : [];

    const res = await client.query(
      `INSERT INTO cyber_venues (
        slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
        alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
        min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
        amenities, supported_games, cover_image_url, verification_status, trust_score,
        verified_voter_count, gps_checkin_count
      )
      SELECT
        $1, $2, $3, 'HN', $4, $4, '', $5,
        $6, $7, '', ST_SetSRID(ST_MakePoint($8::float8, $9::float8), 4326)::geography, 0,
        0, 0, NULL, '', $10, FALSE,
        $11::text[], '{}'::text[], $12, 'pending_review', 0, 0, 0
      WHERE NOT EXISTS (
        SELECT 1 FROM cyber_venues cv
        WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint($8::float8, $9::float8), 4326)::geography, 45)
      )
      ON CONFLICT (slug) DO NOTHING
      RETURNING id`,
      [
        item.slug,
        item.name,
        item.venueScale,
        item.districtName,
        item.streetAddress,
        item.alleyAccessType,
        item.alleyLandmarkNote,
        item.lng,
        item.lat,
        item.is24h,
        amenities,
        coverByScale,
      ]
    );

    if (res.rowCount && res.rowCount > 0) {
      inserted += 1;
      const venueId = res.rows[0].id;
      if (item.monitorSpec && item.monitorHz > 0) {
        await client.query(
          `INSERT INTO venue_zones (
            venue_id, zone_name, price_per_hour_vnd, pc_count, cpu_spec, gpu_spec, ram_gb, monitor_hz, monitor_spec, gear_spec
          ) VALUES ($1, $2, 0, 0, '', '', 0, $3, $4, '')`,
          [venueId, 'Khu trải nghiệm ZOWIE (Chính hãng)', item.monitorHz, item.monitorSpec]
        );
      }
    } else {
      skippedDuplicateOrExisting += 1;
    }
  }

  return {
    totalSource: HANOI_REAL_VENUES.length,
    inserted,
    skippedDuplicateOrExisting,
  };
}

const isCli =
  typeof process !== 'undefined' &&
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href;

if (isCli) {
  (async () => {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const stats = await importHanoiRealVenues(client);
      await client.query('COMMIT');
      const countRes = await client.query(
        `SELECT COUNT(*)::int AS hn_total FROM cyber_venues WHERE city_code = 'HN'`
      );
      console.log('[Xcore Import HN]', {
        ...stats,
        hnTotalInDb: countRes.rows[0]?.hn_total,
      });
    } catch (err) {
      await client.query('ROLLBACK');
      console.error('[Xcore Import HN] Lỗi import:', err);
      process.exitCode = 1;
    } finally {
      client.release();
      await pool.end();
    }
  })();
}

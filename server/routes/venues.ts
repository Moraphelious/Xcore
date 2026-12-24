import { Router } from 'express';
import { pool } from '../db.js';
import {
  VERIFICATION_RULES,
  recordAndEvaluateVenueVerification,
} from '../verificationEngine.js';

export const venuesRouter = Router();

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// GET /api/venues/pins - Lightweight Thin Pins for 0ms client cache & Delta Sync
venuesRouter.get('/pins', async (req, res) => {
  try {
    const { city, bbox, since, lat, lng, limit } = req.query;

    const params: unknown[] = [];
    const conditions: string[] = [];

    const userLat = lat !== undefined && lat !== '' ? Number(lat) : req.authUser?.home_lat ?? null;
    const userLng = lng !== undefined && lng !== '' ? Number(lng) : req.authUser?.home_lng ?? null;

    const regionCode = city ? String(city).trim().toUpperCase() : 'ALL';
    if (regionCode && regionCode !== 'ALL') {
      params.push(regionCode);
      conditions.push(`cv.city_code = $${params.length}`);
    }

    if (bbox && String(bbox).includes(',')) {
      const parts = String(bbox).split(',').map((n) => Number(n.trim()));
      if (parts.length === 4 && parts.every((n) => Number.isFinite(n))) {
        const [minLng, minLat, maxLng, maxLat] = parts;
        params.push(minLng, minLat, maxLng, maxLat);
        const p1 = params.length - 3;
        const p2 = params.length - 2;
        const p3 = params.length - 1;
        const p4 = params.length;
        conditions.push(
          `ST_Intersects(cv.location::geometry, ST_MakeEnvelope($${p1}::float8, $${p2}::float8, $${p3}::float8, $${p4}::float8, 4326))`
        );
      }
    }

    let isDelta = false;
    if (since && String(since).trim()) {
      const sinceDate = new Date(String(since).trim());
      if (!Number.isNaN(sinceDate.getTime())) {
        isDelta = true;
        params.push(sinceDate.toISOString());
        conditions.push(`cv.updated_at > $${params.length}::timestamptz`);
      }
    }

    let distanceSelect = 'NULL::float8 AS user_distance_meters';
    if (
      userLat !== null &&
      userLng !== null &&
      Number.isFinite(userLat) &&
      Number.isFinite(userLng)
    ) {
      params.push(userLng, userLat);
      distanceSelect = `ROUND(ST_Distance(cv.location, ST_SetSRID(ST_MakePoint($${params.length - 1}::float8, $${params.length}::float8), 4326)::geography)::numeric, 0)::float8 AS user_distance_meters`;
    }

    const parsedLimit = Number(limit || 500);
    const safeLimit = Number.isFinite(parsedLimit)
      ? Math.min(Math.max(1, parsedLimit), 1000)
      : 500;
    params.push(safeLimit);

    const whereClause =
      conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const pinsRes = await pool.query(
      `SELECT
        cv.id,
        cv.slug,
        cv.name,
        cv.venue_scale,
        cv.city_code,
        cv.district_name,
        cv.area_alias,
        cv.street_address,
        cv.alley_access_type,
        ST_Y(cv.location::geometry)::float8 AS lat,
        ST_X(cv.location::geometry)::float8 AS lng,
        ${distanceSelect},
        cv.total_pcs,
        cv.min_price_vnd,
        cv.max_price_vnd,
        cv.night_combo_vnd,
        cv.is_24h,
        cv.has_mobile_wifi_lounge,
        cv.verification_status,
        cv.trust_score::float8 AS trust_score,
        cv.verified_voter_count,
        cv.gps_checkin_count,
        (
          SELECT COUNT(*)::int
          FROM lfg_parties lp
          WHERE lp.venue_id = cv.id
            AND lp.status IN ('open', 'ready_check')
            AND (lp.expires_at IS NULL OR lp.expires_at > NOW())
        ) AS open_lfg_count,
        cv.updated_at
      FROM cyber_venues cv
      ${whereClause}
      ORDER BY
        CASE cv.verification_status
          WHEN 'official_partner' THEN 1
          WHEN 'community_verified' THEN 2
          WHEN 'pending_review' THEN 3
          ELSE 4
        END,
        cv.trust_score DESC
      LIMIT $${params.length}`,
      params
    );

    if (!userLat && !isDelta) {
      res.setHeader('Cache-Control', 'public, s-maxage=30, stale-while-revalidate=300');
    }

    res.json({
      rules: VERIFICATION_RULES,
      serverTime: new Date().toISOString(),
      delta: isDelta,
      regionCode,
      pins: pinsRes.rows,
    });
  } catch (err) {
    console.error('Error fetching venue pins:', err);
    res.status(500).json({ error: 'Lỗi truy vấn ghim bản đồ CyberMap.' });
  }
});

// GET /api/venues - Spatial & Vietnam-specific CyberMap search (limited for Vercel payload budget)
venuesRouter.get('/', async (req, res) => {
  try {
    const {
      city,
      scale,
      status,
      alley,
      maxPriceVnd,
      minHz,
      mobileLounge,
      search,
      lat,
      lng,
      limit,
    } = req.query;

    const params: unknown[] = [];
    const conditions: string[] = [];

    const userLat = lat ? Number(lat) : req.authUser?.home_lat ?? null;
    const userLng = lng ? Number(lng) : req.authUser?.home_lng ?? null;

    if (city && city !== 'ALL') {
      params.push(String(city));
      conditions.push(`cv.city_code = $${params.length}`);
    }

    if (scale && scale !== 'ALL') {
      params.push(String(scale));
      conditions.push(`cv.venue_scale = $${params.length}`);
    }

    if (status === 'VERIFIED_ONLY') {
      conditions.push(
        `cv.verification_status IN ('community_verified', 'official_partner')`
      );
    } else if (status === 'PENDING_ONLY') {
      conditions.push(`cv.verification_status = 'pending_review'`);
    }

    if (alley && alley !== 'ALL') {
      params.push(String(alley));
      conditions.push(`cv.alley_access_type = $${params.length}`);
    }

    if (maxPriceVnd && Number(maxPriceVnd) > 0) {
      params.push(Number(maxPriceVnd));
      conditions.push(`cv.min_price_vnd > 0 AND cv.min_price_vnd <= $${params.length}`);
    }

    if (minHz && Number(minHz) > 0) {
      params.push(Number(minHz));
      conditions.push(
        `EXISTS (SELECT 1 FROM venue_zones vz WHERE vz.venue_id = cv.id AND vz.monitor_hz >= $${params.length})`
      );
    }

    if (mobileLounge === 'true') {
      conditions.push(`cv.has_mobile_wifi_lounge = TRUE`);
    }

    if (search && String(search).trim()) {
      params.push(`%${String(search).trim()}%`);
      conditions.push(
        `(cv.name ILIKE $${params.length} OR cv.district_name ILIKE $${params.length} OR COALESCE(cv.area_alias, '') ILIKE $${params.length} OR cv.street_address ILIKE $${params.length} OR cv.alley_landmark_note ILIKE $${params.length})`
      );
    }

    let distanceSelect = 'NULL::float8 AS user_distance_meters';
    if (userLat !== null && userLng !== null && !Number.isNaN(userLat) && !Number.isNaN(userLng)) {
      params.push(userLng, userLat);
      distanceSelect = `ROUND(ST_Distance(cv.location, ST_SetSRID(ST_MakePoint($${params.length - 1}::float8, $${params.length}::float8), 4326)::geography)::numeric, 0)::float8 AS user_distance_meters`;
    }

    const parsedLimit = Number(limit || 100);
    const safeLimit = Number.isFinite(parsedLimit)
      ? Math.min(Math.max(1, parsedLimit), 200)
      : 100;
    params.push(safeLimit);

    const whereClause =
      conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const sql = `
      SELECT
        cv.id,
        cv.slug,
        cv.name,
        cv.venue_scale,
        cv.city_code,
        cv.district_name,
        cv.area_alias,
        cv.ward_name,
        cv.street_address,
        cv.alley_access_type,
        cv.alley_landmark_note,
        cv.parking_note,
        ST_Y(cv.location::geometry)::float8 AS lat,
        ST_X(cv.location::geometry)::float8 AS lng,
        ${distanceSelect},
        cv.total_pcs,
        cv.min_price_vnd,
        cv.max_price_vnd,
        cv.night_combo_vnd,
        cv.billing_software,
        cv.is_24h,
        cv.has_mobile_wifi_lounge,
        cv.amenities,
        cv.supported_games,
        cv.cover_image_url,
        cv.verification_status,
        cv.trust_score::float8 AS trust_score,
        cv.verified_voter_count,
        cv.gps_checkin_count,
        cv.flag_count,
        cv.verified_at,
        cv.updated_at,
        cv.created_at,
        u.username AS submitter_username,
        u.display_name AS submitter_display_name,
        (
          SELECT COUNT(*)::int
          FROM lfg_parties lp
          WHERE lp.venue_id = cv.id
            AND lp.status IN ('open', 'ready_check')
            AND (lp.expires_at IS NULL OR lp.expires_at > NOW())
        ) AS open_lfg_count,
        (
          SELECT COUNT(*)::int
          FROM social_posts sp
          WHERE sp.venue_id = cv.id
            AND COALESCE(sp.is_hidden, FALSE) = FALSE
        ) AS review_count,
        COALESCE(
          (
            SELECT json_agg(
              json_build_object(
                'id', vz.id,
                'zone_name', vz.zone_name,
                'price_per_hour_vnd', vz.price_per_hour_vnd,
                'pc_count', vz.pc_count,
                'cpu_spec', vz.cpu_spec,
                'gpu_spec', vz.gpu_spec,
                'ram_gb', vz.ram_gb,
                'monitor_hz', vz.monitor_hz,
                'monitor_spec', vz.monitor_spec,
                'gear_spec', vz.gear_spec
              ) ORDER BY vz.price_per_hour_vnd DESC
            )
            FROM venue_zones vz
            WHERE vz.venue_id = cv.id
          ),
          '[]'::json
        ) AS zones,
        COALESCE(
          (
            SELECT json_agg(
              json_build_object(
                'id', vv.id,
                'user_id', vv.user_id,
                'username', vu.username,
                'display_name', vu.display_name,
                'scout_title', vu.scout_title,
                'vote_type', vv.vote_type,
                'distance_meters', vv.distance_meters,
                'is_gps_verified', vv.is_gps_verified,
                'has_photo_proof', vv.has_photo_proof,
                'price_confirmed_vnd', vv.price_confirmed_vnd,
                'applied_score', vv.applied_score,
                'comment', vv.comment,
                'created_at', vv.created_at
              ) ORDER BY vv.created_at DESC
            )
            FROM (
              SELECT * FROM venue_verifications
              WHERE venue_id = cv.id
              ORDER BY created_at DESC
              LIMIT 20
            ) vv
            JOIN users vu ON vu.id = vv.user_id
          ),
          '[]'::json
        ) AS verifications
      FROM cyber_venues cv
      LEFT JOIN users u ON u.id = cv.submitted_by
      ${whereClause}
      ORDER BY
        CASE cv.verification_status
          WHEN 'official_partner' THEN 1
          WHEN 'community_verified' THEN 2
          WHEN 'pending_review' THEN 3
          ELSE 4
        END,
        cv.trust_score DESC
      LIMIT $${params.length}
    `;

    const result = await pool.query(sql, params);
    res.json({
      rules: VERIFICATION_RULES,
      venues: result.rows,
    });
  } catch (err) {
    console.error('Error fetching venues:', err);
    res.status(500).json({ error: 'Lỗi truy vấn bản đồ PostGIS.' });
  }
});

// GET /api/venues/:id - Full single-venue detail on demand (zones, landmarks & verification logs)
venuesRouter.get('/:id', async (req, res) => {
  try {
    const venueId = String(req.params.id);
    if (!UUID_REGEX.test(venueId)) {
      res.status(404).json({ error: 'Không tìm thấy quán nét theo mã định danh.' });
      return;
    }

    const userLat = req.query.lat ? Number(req.query.lat) : req.authUser?.home_lat ?? null;
    const userLng = req.query.lng ? Number(req.query.lng) : req.authUser?.home_lng ?? null;

    const params: unknown[] = [venueId];
    let distanceSelect = 'NULL::float8 AS user_distance_meters';
    if (
      userLat !== null &&
      userLng !== null &&
      Number.isFinite(userLat) &&
      Number.isFinite(userLng)
    ) {
      params.push(userLng, userLat);
      distanceSelect = `ROUND(ST_Distance(cv.location, ST_SetSRID(ST_MakePoint($2::float8, $3::float8), 4326)::geography)::numeric, 0)::float8 AS user_distance_meters`;
    }

    const result = await pool.query(
      `SELECT
        cv.id,
        cv.slug,
        cv.name,
        cv.venue_scale,
        cv.city_code,
        cv.district_name,
        cv.area_alias,
        cv.ward_name,
        cv.street_address,
        cv.alley_access_type,
        cv.alley_landmark_note,
        cv.parking_note,
        ST_Y(cv.location::geometry)::float8 AS lat,
        ST_X(cv.location::geometry)::float8 AS lng,
        ${distanceSelect},
        cv.total_pcs,
        cv.min_price_vnd,
        cv.max_price_vnd,
        cv.night_combo_vnd,
        cv.billing_software,
        cv.is_24h,
        cv.has_mobile_wifi_lounge,
        cv.amenities,
        cv.supported_games,
        cv.cover_image_url,
        cv.verification_status,
        cv.trust_score::float8 AS trust_score,
        cv.verified_voter_count,
        cv.gps_checkin_count,
        cv.flag_count,
        cv.verified_at,
        cv.updated_at,
        cv.created_at,
        u.username AS submitter_username,
        u.display_name AS submitter_display_name,
        (
          SELECT COUNT(*)::int
          FROM lfg_parties lp
          WHERE lp.venue_id = cv.id
            AND lp.status IN ('open', 'ready_check')
            AND (lp.expires_at IS NULL OR lp.expires_at > NOW())
        ) AS open_lfg_count,
        COALESCE(
          (
            SELECT json_agg(
              json_build_object(
                'id', vz.id,
                'zone_name', vz.zone_name,
                'price_per_hour_vnd', vz.price_per_hour_vnd,
                'pc_count', vz.pc_count,
                'cpu_spec', vz.cpu_spec,
                'gpu_spec', vz.gpu_spec,
                'ram_gb', vz.ram_gb,
                'monitor_hz', vz.monitor_hz,
                'monitor_spec', vz.monitor_spec,
                'gear_spec', vz.gear_spec
              ) ORDER BY vz.price_per_hour_vnd DESC
            )
            FROM venue_zones vz
            WHERE vz.venue_id = cv.id
          ),
          '[]'::json
        ) AS zones,
        COALESCE(
          (
            SELECT json_agg(
              json_build_object(
                'id', vv.id,
                'user_id', vv.user_id,
                'username', vu.username,
                'display_name', vu.display_name,
                'scout_title', vu.scout_title,
                'vote_type', vv.vote_type,
                'distance_meters', vv.distance_meters,
                'is_gps_verified', vv.is_gps_verified,
                'has_photo_proof', vv.has_photo_proof,
                'price_confirmed_vnd', vv.price_confirmed_vnd,
                'applied_score', vv.applied_score,
                'comment', vv.comment,
                'created_at', vv.created_at
              ) ORDER BY vv.created_at DESC
            )
            FROM (
              SELECT * FROM venue_verifications
              WHERE venue_id = cv.id
              ORDER BY created_at DESC
              LIMIT 25
            ) vv
            JOIN users vu ON vu.id = vv.user_id
          ),
          '[]'::json
        ) AS verifications
      FROM cyber_venues cv
      LEFT JOIN users u ON u.id = cv.submitted_by
      WHERE cv.id = $1::uuid
      LIMIT 1`,
      params
    );

    if (result.rowCount === 0) {
      res.status(404).json({ error: 'Không tìm thấy địa điểm quán nét này.' });
      return;
    }

    res.json({
      rules: VERIFICATION_RULES,
      venue: result.rows[0],
    });
  } catch (err) {
    console.error('Error fetching venue detail:', err);
    res.status(500).json({ error: 'Không tải được chi tiết quán nét.' });
  }
});

// POST /api/venues - Crowdsource a new Quán Nét / Cybergame onto the map
venuesRouter.post('/', async (req, res) => {
  const client = await pool.connect();
  try {
    const {
      name,
      venueScale,
      cityCode,
      districtName,
      wardName,
      streetAddress,
      alleyAccessType,
      alleyLandmarkNote,
      parkingNote,
      lat,
      lng,
      totalPcs,
      minPriceVnd,
      maxPriceVnd,
      nightComboVnd,
      billingSoftware,
      is24h,
      hasMobileWifiLounge,
      amenities,
      supportedGames,
      submittedByUserId,
      submitterGpsLat,
      submitterGpsLng,
      primaryZone,
    } = req.body;

    const numLat = Number(lat);
    const numLng = Number(lng);
    const resolvedDistrict = String(districtName || wardName || 'Trung tâm').trim();

    if (
      !name ||
      !cityCode ||
      !streetAddress ||
      lat == null ||
      lng == null ||
      !Number.isFinite(numLat) ||
      !Number.isFinite(numLng) ||
      Math.abs(numLat) > 90 ||
      Math.abs(numLng) > 180
    ) {
      res.status(400).json({ error: 'Vui lòng điền tên quán, địa chỉ và chấm ghim vị trí hợp lệ trên bản đồ.' });
      return;
    }

    await client.query('BEGIN');

    // PostGIS Anti-Duplicate check within 45 meters
    const dupCheck = await client.query(
      `SELECT id, name, ROUND(ST_Distance(location, ST_SetSRID(ST_MakePoint($1::float8, $2::float8), 4326)::geography)::numeric, 1) AS dist
       FROM cyber_venues
       WHERE ST_DWithin(location, ST_SetSRID(ST_MakePoint($1::float8, $2::float8), 4326)::geography, 45)
       LIMIT 1`,
      [numLng, numLat]
    );

    if (dupCheck.rowCount && dupCheck.rowCount > 0) {
      await client.query('ROLLBACK');
      const existing = dupCheck.rows[0];
      res.status(409).json({
        error: `Đã có địa điểm "${existing.name}" cách vị trí này ${existing.dist}m. Vui lòng vào xác nhận địa điểm đó thay vì tạo trùng!`,
      });
      return;
    }

    const baseSlug = String(name)
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
    const slug = `${baseSlug}-${Date.now().toString().slice(-4)}`;

    const coverByScale =
      venueScale === 'esports_arena'
        ? '/images/cyber-arena.jpg'
        : venueScale === 'mini_cyber'
          ? '/images/mini-cyber.jpg'
          : '/images/net-co.jpg';

    const insertRes = await client.query(
      `INSERT INTO cyber_venues (
        slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
        alley_access_type, alley_landmark_note, parking_note, location,
        total_pcs, min_price_vnd, max_price_vnd, night_combo_vnd, billing_software,
        is_24h, has_mobile_wifi_lounge, amenities, supported_games, cover_image_url,
        verification_status, submitted_by
      ) VALUES (
        $1, $2, $3, $4, $5, $6, $7, $8,
        $9, $10, $11, ST_SetSRID(ST_MakePoint($12::float8, $13::float8), 4326)::geography,
        $14, $15, $16, $17, $18,
        $19, $20, $21, $22, $23,
        'pending_review', $24
      )
      RETURNING id`,
      [
        slug,
        String(name).trim(),
        venueScale || 'net_co',
        String(cityCode).trim().toUpperCase(),
        resolvedDistrict,
        resolvedDistrict,
        String(wardName || '').trim(),
        String(streetAddress).trim(),
        alleyAccessType || 'ngo_xe_may',
        String(alleyLandmarkNote || '').trim(),
        String(parkingNote || 'Có chỗ để xe máy cho khách').trim(),
        numLng,
        numLat,
        Number(totalPcs || 30),
        Number(minPriceVnd || 8000),
        Number(maxPriceVnd || 14000),
        nightComboVnd ? Number(nightComboVnd) : 40000,
        billingSoftware || 'Gcafe',
        Boolean(is24h ?? true),
        Boolean(hasMobileWifiLounge ?? false),
        Array.isArray(amenities) ? amenities : ['Điều hòa', 'Trà đá / Đồ ăn'],
        Array.isArray(supportedGames) ? supportedGames : ['lol', 'valorant', 'lien-quan'],
        coverByScale,
        submittedByUserId || null,
      ]
    );

    const venueId = insertRes.rows[0].id;

    // Insert primary PC spec zone
    await client.query(
      `INSERT INTO venue_zones (
        venue_id, zone_name, price_per_hour_vnd, pc_count,
        cpu_spec, gpu_spec, ram_gb, monitor_hz, monitor_spec, gear_spec
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
      [
        venueId,
        primaryZone?.zoneName || 'Dàn Chính Chiến Game',
        Number(primaryZone?.pricePerHourVnd || minPriceVnd || 8000),
        Number(totalPcs || 30),
        primaryZone?.cpuSpec || 'Intel Core i5-12400F',
        primaryZone?.gpuSpec || 'RTX 3060 12GB',
        Number(primaryZone?.ramGb || 16),
        Number(primaryZone?.monitorHz || 165),
        primaryZone?.monitorSpec || `Màn hình phẳng ${primaryZone?.monitorHz || 165}Hz IPS`,
        primaryZone?.gearSpec || 'Chuột Gaming Logitech + Bàn phím cơ',
      ]
    );

    // Record submitter's initial verification (counts as 1st GPS check-in if they are at the venue <= 200m!)
    let initialVerification = null;
    if (submittedByUserId) {
      initialVerification = await recordAndEvaluateVenueVerification(client, {
        venueId,
        userId: submittedByUserId,
        voteType: 'approve',
        userLat: submitterGpsLat ?? null,
        userLng: submitterGpsLng ?? null,
        hasPhotoProof: true,
        priceConfirmedVnd: Number(minPriceVnd || 8000),
        comment: 'Đã đóng góp địa điểm mới lên bản đồ Xcore.',
      });
    }

    await client.query('COMMIT');
    res.status(201).json({
      venueId,
      slug,
      initialVerification,
      message: 'Đã ghim quán nét lên bản đồ ở trạng thái Chờ Duyệt Cộng Đồng!',
    });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Error creating venue:', err);
    res.status(500).json({ error: 'Không thể lưu địa điểm mới.' });
  } finally {
    client.release();
  }
});

// POST /api/venues/:id/checkin (aliased at /:id/verify) - GPS Check-in & Crowd Endorsement for Tích Xanh
venuesRouter.post(['/:id/checkin', '/:id/verify'], async (req, res) => {
  const client = await pool.connect();
  try {
    const venueId = String(req.params.id);
    const {
      userId,
      voteType,
      userLat,
      userLng,
      requireStrictGps,
      hasPhotoProof,
      priceConfirmedVnd,
      comment,
    } = req.body;

    if (!userId) {
      res.status(400).json({ error: 'Vui lòng chọn hồ sơ game thủ để xác nhận.' });
      return;
    }

    await client.query('BEGIN');

    // If user explicitly tapped "GPS Check-in tại quán", validate radius via PostGIS first so we can give clear UX feedback
    if (requireStrictGps) {
      if (userLat == null || userLng == null) {
        await client.query('ROLLBACK');
        res.status(400).json({
          error: 'Chưa nhận được tín hiệu tọa độ GPS. Hãy bật quyền Vị trí trên trình duyệt hoặc dùng chế độ Giả lập Thực địa.',
        });
        return;
      }

      const distRes = await client.query(
        `SELECT ROUND(ST_Distance(location, ST_SetSRID(ST_MakePoint($2::float8, $3::float8), 4326)::geography)::numeric, 1)::float8 AS dist
         FROM cyber_venues WHERE id = $1`,
        [venueId, Number(userLng), Number(userLat)]
      );

      const dist = distRes.rows[0]?.dist;
      if (dist == null || dist > VERIFICATION_RULES.MAX_GPS_RADIUS_METERS) {
        await client.query('ROLLBACK');
        res.status(422).json({
          error: `Vị trí hiện tại của bạn cách quán ${dist?.toLocaleString('vi-VN')}m (vượt quá bán kính cho phép ${VERIFICATION_RULES.MAX_GPS_RADIUS_METERS}m của GPS Check-in chống địa điểm ảo). Bạn vẫn có thể gửi Xác nhận từ xa nhưng lượt đó sẽ không tính vào chỉ tiêu ${VERIFICATION_RULES.MIN_GPS_CHECKINS} lượt GPS thực tế.`,
          distanceMeters: dist,
        });
        return;
      }
    }

    const outcome = await recordAndEvaluateVenueVerification(client, {
      venueId,
      userId,
      voteType: voteType || 'approve',
      userLat: userLat != null ? Number(userLat) : null,
      userLng: userLng != null ? Number(userLng) : null,
      hasPhotoProof: Boolean(hasPhotoProof),
      priceConfirmedVnd: priceConfirmedVnd ? Number(priceConfirmedVnd) : null,
      comment,
    });

    await client.query('COMMIT');
    res.json({
      outcome,
      rules: VERIFICATION_RULES,
    });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Error verifying venue:', err);
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Lỗi xử lý xác thực địa điểm.',
    });
  } finally {
    client.release();
  }
});

import { Router } from 'express';
import { pool } from '../db.js';

export const lfgRouter = Router();

// GET /api/lfg - List LFG Parties (PC & Mobile, Online & Offline LAN at CyberMap Venues)
lfgRouter.get('/', async (req, res) => {
  try {
    const { platform, gameSlug, city, mode, lat, lng, sort, radiusKm } = req.query;
    const params: unknown[] = [];
    const conditions: string[] = [];

    const rawLat = lat !== undefined && lat !== '' ? Number(lat) : req.authUser?.home_lat ?? null;
    const rawLng = lng !== undefined && lng !== '' ? Number(lng) : req.authUser?.home_lng ?? null;
    const hasCoords =
      rawLat !== null &&
      rawLng !== null &&
      Number.isFinite(rawLat) &&
      Number.isFinite(rawLng);

    let distanceSelect = 'NULL::float8 AS distance_meters';
    if (hasCoords) {
      params.push(rawLng, rawLat);
      const lngIdx = params.length - 1;
      const latIdx = params.length;
      distanceSelect = `CASE WHEN cv.location IS NOT NULL THEN ROUND(ST_Distance(cv.location, ST_SetSRID(ST_MakePoint($${lngIdx}::float8, $${latIdx}::float8), 4326)::geography)::numeric, 1)::float8 ELSE NULL END AS distance_meters`;
    }

    if (platform && platform !== 'ALL') {
      params.push(String(platform));
      conditions.push(`gc.platform = $${params.length}`);
    }

    if (gameSlug && gameSlug !== 'ALL') {
      params.push(String(gameSlug));
      conditions.push(`lp.game_slug = $${params.length}`);
    }

    if (city && city !== 'ALL') {
      params.push(String(city));
      conditions.push(`lp.city_code = $${params.length}`);
    }

    if (mode === 'OFFLINE_LAN') {
      conditions.push(`lp.is_offline_lan = TRUE`);
    } else if (mode === 'ONLINE') {
      conditions.push(`lp.is_offline_lan = FALSE`);
    }

    const parsedRadiusKm = radiusKm !== undefined && radiusKm !== '' ? Number(radiusKm) : 0;
    if (hasCoords && Number.isFinite(parsedRadiusKm) && parsedRadiusKm > 0) {
      params.push(parsedRadiusKm * 1000);
      const radIdx = params.length;
      // Note: $1/$2 hold lng/lat when hasCoords is true
      conditions.push(
        `cv.location IS NOT NULL AND ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint($1::float8, $2::float8), 4326)::geography, $${radIdx}::float8)`
      );
    }

    const whereClause =
      conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const orderClause =
      sort === 'nearest' && hasCoords
        ? `ORDER BY CASE WHEN cv.location IS NOT NULL THEN 0 ELSE 1 END ASC, distance_meters ASC NULLS LAST, lp.created_at DESC`
        : `ORDER BY lp.created_at DESC`;

    const result = await pool.query(
      `SELECT
        lp.id,
        lp.title,
        lp.game_slug,
        gc.name AS game_name,
        gc.short_name AS game_short_name,
        gc.platform AS game_platform,
        lp.mode_label,
        lp.city_code,
        lp.is_offline_lan,
        lp.venue_id,
        cv.name AS venue_name,
        cv.district_name AS venue_district,
        cv.street_address AS venue_address,
        cv.alley_access_type AS venue_alley_type,
        cv.verification_status AS venue_verification_status,
        cv.min_price_vnd AS venue_min_price_vnd,
        ST_Y(cv.location::geometry) AS venue_lat,
        ST_X(cv.location::geometry) AS venue_lng,
        ${distanceSelect},
        lp.max_slots,
        lp.rank_requirement,
        lp.roles_needed,
        lp.mic_required,
        lp.scheduled_label,
        lp.note,
        lp.status,
        lp.created_at,
        hu.id AS host_id,
        hu.username AS host_username,
        hu.display_name AS host_display_name,
        hu.avatar_initials AS host_initials,
        hu.avatar_tone AS host_tone,
        COALESCE(
          (
            SELECT json_agg(
              json_build_object(
                'user_id', mu.id,
                'username', mu.username,
                'display_name', mu.display_name,
                'avatar_initials', mu.avatar_initials,
                'avatar_tone', mu.avatar_tone,
                'selected_role', lm.selected_role,
                'ign_for_game', (
                  SELECT lga.ign_display
                  FROM linked_game_accounts lga
                  WHERE lga.user_id = mu.id AND lga.game_slug = lp.game_slug
                  LIMIT 1
                ),
                'rank_for_game', (
                  SELECT lga.current_rank
                  FROM linked_game_accounts lga
                  WHERE lga.user_id = mu.id AND lga.game_slug = lp.game_slug
                  LIMIT 1
                ),
                'verification_tier', (
                  SELECT lga.verification_tier
                  FROM linked_game_accounts lga
                  WHERE lga.user_id = mu.id AND lga.game_slug = lp.game_slug
                  LIMIT 1
                )
              ) ORDER BY lm.joined_at ASC
            )
            FROM lfg_members lm
            JOIN users mu ON mu.id = lm.user_id
            WHERE lm.party_id = lp.id
          ),
          '[]'::json
        ) AS members,
        (
          SELECT COUNT(*)::int FROM lfg_messages m WHERE m.party_id = lp.id
        ) AS message_count
      FROM lfg_parties lp
      JOIN game_catalog gc ON gc.slug = lp.game_slug
      JOIN users hu ON hu.id = lp.host_id
      LEFT JOIN cyber_venues cv ON cv.id = lp.venue_id
      ${whereClause}
      ${orderClause}`,
      params
    );

    res.json({ parties: result.rows });
  } catch (err) {
    console.error('Error listing LFG parties:', err);
    res.status(500).json({ error: 'Không tải được danh sách phòng tìm team.' });
  }
});

// POST /api/lfg - Create a new LFG Party (Online or Offline LAN pinned to CyberMap)
lfgRouter.post('/', async (req, res) => {
  const client = await pool.connect();
  try {
    const {
      hostId,
      title,
      gameSlug,
      modeLabel,
      cityCode,
      isOfflineLan,
      venueId,
      maxSlots,
      rankRequirement,
      rolesNeeded,
      micRequired,
      scheduledLabel,
      hostRole,
      note,
    } = req.body;

    const effectiveHostId = req.authUser?.id || hostId;

    if (!effectiveHostId || !title || !gameSlug) {
      res.status(400).json({ error: 'Thiếu thông tin tiêu đề kèo hoặc tựa game.' });
      return;
    }

    await client.query('BEGIN');

    const insertRes = await client.query(
      `INSERT INTO lfg_parties (
        host_id, title, game_slug, mode_label, city_code, is_offline_lan, venue_id,
        max_slots, rank_requirement, roles_needed, mic_required, scheduled_label, note
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
      RETURNING id`,
      [
        effectiveHostId,
        String(title).trim(),
        gameSlug,
        String(modeLabel || (isOfflineLan ? 'Offline LAN / Cafe' : 'Ranked Online')).trim(),
        cityCode || 'HN',
        Boolean(isOfflineLan),
        isOfflineLan && venueId ? venueId : null,
        Number(maxSlots || 5),
        String(rankRequirement || 'Mọi bậc rank').trim(),
        Array.isArray(rolesNeeded) ? rolesNeeded : ['Flex'],
        Boolean(micRequired ?? true),
        String(scheduledLabel || 'Tối nay 20:30').trim(),
        String(note || '').trim(),
      ]
    );

    const partyId = insertRes.rows[0].id;

    await client.query(
      `INSERT INTO lfg_members (party_id, user_id, selected_role)
       VALUES ($1, $2, $3)`,
      [partyId, effectiveHostId, String(hostRole || 'Host / IGL')]
    );

    await client.query(
      `INSERT INTO lfg_messages (party_id, user_id, content)
       VALUES ($1, $2, $3)`,
      [
        partyId,
        effectiveHostId,
        isOfflineLan
          ? 'Đã mở phòng hẹn Offline! Anh em tham gia báo vị trí và giờ tới quán nhé.'
          : 'Đã mở phòng tìm đồng đội Online! Vào phòng copy IGN kết bạn chiến luôn nhé.',
      ]
    );

    await client.query('COMMIT');
    res.status(201).json({ partyId });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Error creating LFG party:', err);
    res.status(500).json({ error: 'Không tạo được phòng lập team.' });
  } finally {
    client.release();
  }
});

// POST /api/lfg/:id/join - Join LFG Party
lfgRouter.post('/:id/join', async (req, res) => {
  const client = await pool.connect();
  try {
    const partyId = req.params.id;
    const { userId, selectedRole } = req.body;
    const effectiveUserId = req.authUser?.id || userId;

    if (!effectiveUserId) {
      res.status(400).json({ error: 'Thiếu thông tin người tham gia.' });
      return;
    }

    await client.query('BEGIN');

    const partyRes = await client.query(
      `SELECT id, max_slots, status,
              (SELECT COUNT(*)::int FROM lfg_members WHERE party_id = $1) AS current_count
       FROM lfg_parties WHERE id = $1 FOR UPDATE`,
      [partyId]
    );

    if (partyRes.rowCount === 0) {
      await client.query('ROLLBACK');
      res.status(404).json({ error: 'Không tìm thấy phòng LFG.' });
      return;
    }

    const party = partyRes.rows[0];

    const alreadyRes = await client.query(
      `SELECT 1 FROM lfg_members WHERE party_id = $1 AND user_id = $2`,
      [partyId, effectiveUserId]
    );

    if (alreadyRes.rowCount && alreadyRes.rowCount > 0) {
      await client.query('COMMIT');
      res.json({ joined: true, alreadyMember: true });
      return;
    }

    if (party.current_count >= party.max_slots) {
      await client.query('ROLLBACK');
      res.status(409).json({ error: 'Phòng này đã đủ thành viên!' });
      return;
    }

    await client.query(
      `INSERT INTO lfg_members (party_id, user_id, selected_role)
       VALUES ($1, $2, $3)`,
      [partyId, effectiveUserId, String(selectedRole || 'Flex')]
    );

    if (party.current_count + 1 >= party.max_slots) {
      await client.query(
        `UPDATE lfg_parties SET status = 'full' WHERE id = $1`,
        [partyId]
      );
    }

    await client.query('COMMIT');
    res.json({ joined: true });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Error joining LFG party:', err);
    res.status(500).json({ error: 'Không thể tham gia phòng.' });
  } finally {
    client.release();
  }
});

// GET & POST /api/lfg/:id/messages - Party Huddle Chat
lfgRouter.get('/:id/messages', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT
        m.id,
        m.content,
        m.created_at,
        u.id AS user_id,
        u.username,
        u.display_name,
        u.avatar_initials,
        u.avatar_tone
      FROM lfg_messages m
      JOIN users u ON u.id = m.user_id
      WHERE m.party_id = $1
      ORDER BY m.created_at ASC`,
      [req.params.id]
    );
    res.json({ messages: result.rows });
  } catch (err) {
    console.error('Error loading chat:', err);
    res.status(500).json({ error: 'Không tải được tin nhắn phòng chờ.' });
  }
});

lfgRouter.post('/:id/messages', async (req, res) => {
  try {
    const { userId, content } = req.body;
    const effectiveUserId = req.authUser?.id || userId;
    if (!effectiveUserId || !content || !String(content).trim()) {
      res.status(400).json({ error: 'Tin nhắn không được để trống.' });
      return;
    }

    const insertRes = await pool.query(
      `INSERT INTO lfg_messages (party_id, user_id, content)
       VALUES ($1, $2, $3)
       RETURNING id, created_at`,
      [req.params.id, effectiveUserId, String(content).trim()]
    );

    res.status(201).json({ messageId: insertRes.rows[0].id });
  } catch (err) {
    console.error('Error posting message:', err);
    res.status(500).json({ error: 'Không gửi được tin nhắn.' });
  }
});

// Micro-Social Pulse Feed endpoints
lfgRouter.get('/feed/posts', async (req, res) => {
  try {
    const { city } = req.query;
    const params: unknown[] = [];
    const conds: string[] = ['COALESCE(sp.is_hidden, FALSE) = FALSE'];
    if (city && city !== 'ALL') {
      params.push(String(city));
      conds.push(`(u.city_code = $1 OR cv.city_code = $1)`);
    }
    const where = `WHERE ${conds.join(' AND ')}`;

    const result = await pool.query(
      `SELECT
        sp.id,
        sp.post_tag,
        sp.content,
        sp.likes_count,
        sp.created_at,
        u.username AS author_username,
        u.display_name AS author_display_name,
        u.avatar_initials AS author_initials,
        u.avatar_tone AS author_tone,
        u.scout_title AS author_scout_title,
        gc.short_name AS game_short_name,
        gc.platform AS game_platform,
        cv.id AS venue_id,
        cv.name AS venue_name,
        cv.district_name AS venue_district,
        cv.city_code AS venue_city,
        cv.verification_status AS venue_verification_status
      FROM social_posts sp
      JOIN users u ON u.id = sp.author_id
      LEFT JOIN game_catalog gc ON gc.slug = sp.game_slug
      LEFT JOIN cyber_venues cv ON cv.id = sp.venue_id
      ${where}
      ORDER BY sp.created_at DESC
      LIMIT 30`,
      params
    );

    res.json({ posts: result.rows });
  } catch (err) {
    console.error('Error fetching feed:', err);
    res.status(500).json({ error: 'Không tải được bảng tin cộng đồng.' });
  }
});

lfgRouter.post('/feed/posts', async (req, res) => {
  try {
    const { authorId, gameSlug, venueId, postTag, content } = req.body;
    const effectiveAuthorId = req.authUser?.id || authorId;
    if (!effectiveAuthorId || !content || !String(content).trim()) {
      res.status(400).json({ error: 'Nội dung bài đăng không được để trống.' });
      return;
    }

    const insertRes = await pool.query(
      `INSERT INTO social_posts (author_id, game_slug, venue_id, post_tag, content)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id`,
      [
        effectiveAuthorId,
        gameSlug || null,
        venueId || null,
        postTag || 'review_quan',
        String(content).trim(),
      ]
    );

    res.status(201).json({ postId: insertRes.rows[0].id });
  } catch (err) {
    console.error('Error creating post:', err);
    res.status(500).json({ error: 'Không đăng được bài viết.' });
  }
});

lfgRouter.post('/feed/posts/:id/like', async (req, res) => {
  try {
    const result = await pool.query(
      `UPDATE social_posts SET likes_count = likes_count + 1 WHERE id = $1 RETURNING likes_count`,
      [req.params.id]
    );
    res.json({ likesCount: result.rows[0]?.likes_count ?? 0 });
  } catch (err) {
    console.error('Error liking post:', err);
    res.status(500).json({ error: 'Không thể thả tim bài viết.' });
  }
});

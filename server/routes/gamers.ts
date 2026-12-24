import { Router } from 'express';
import { pool } from '../db.js';

export const gamersRouter = Router();

// GET /api/games - Full PC & Mobile Game Catalog
gamersRouter.get('/games', async (_req, res) => {
  try {
    const result = await pool.query(
      `SELECT slug, name, short_name, platform, publisher, auth_method, id_label, roles_available
       FROM game_catalog
       ORDER BY CASE platform WHEN 'PC' THEN 1 WHEN 'MOBILE' THEN 2 ELSE 3 END, name ASC`
    );
    res.json({ games: result.rows });
  } catch (err) {
    console.error('Error fetching game catalog:', err);
    const detail = err instanceof Error ? err.message : String(err);
    res.status(500).json({ error: `Không tải được danh mục game (${detail}). Xem /api/health để chẩn đoán.` });
  }
});

// GET /api/gamers - List Gamer Profiles (with linked PC & Mobile accounts, limited for scale)
gamersRouter.get('/', async (req, res) => {
  try {
    const rawSearch = String(req.query.search || '').trim();
    const rawLimit = Number(req.query.limit || 50);
    const limit = Number.isFinite(rawLimit) ? Math.min(Math.max(1, rawLimit), 100) : 50;

    const params: unknown[] = [];
    const conditions: string[] = ['COALESCE(u.is_active, TRUE) = TRUE'];
    if (rawSearch) {
      params.push(`%${rawSearch}%`);
      conditions.push(
        `(u.username ILIKE $${params.length} OR u.display_name ILIKE $${params.length} OR u.district_name ILIKE $${params.length})`
      );
    }
    params.push(limit);

    const result = await pool.query(
      `SELECT
        u.id,
        u.username,
        u.display_name,
        u.avatar_initials,
        u.avatar_tone,
        u.city_code,
        COALESCE(ar.name, u.city_code) AS region_name,
        u.district_name,
        u.bio,
        u.play_schedule,
        u.playstyle_tags,
        u.trust_weight::float8 AS trust_weight,
        u.karma_score,
        u.scout_title,
        u.role_id,
        COALESCE(r.code, 'gamer') AS role_code,
        COALESCE(r.name, 'Game Thủ Thành Viên') AS role_name,
        ST_Y(u.home_location::geometry) AS home_lat,
        ST_X(u.home_location::geometry) AS home_lng,
        COALESCE(u.lfg_completed_count, 0) AS lfg_completed_count,
        GREATEST(40, LEAST(100, ROUND(100 - COALESCE(u.lfg_noshow_count, 0) * 12 + LEAST(COALESCE(u.lfg_commend_count, 0), 10) * 0.5)))::int AS lfg_trust_pct,
        u.created_at,
        (
          SELECT COUNT(*)::int FROM venue_verifications vv
          WHERE vv.user_id = u.id AND vv.is_gps_verified = TRUE
        ) AS gps_verified_contributions,
        (
          SELECT COUNT(*)::int FROM cyber_venues cv
          WHERE cv.submitted_by = u.id
        ) AS venues_discovered,
        COALESCE(
          (
            SELECT json_agg(
              json_build_object(
                'id', lga.id,
                'game_slug', lga.game_slug,
                'game_name', gc.name,
                'short_name', gc.short_name,
                'platform', gc.platform,
                'publisher', gc.publisher,
                'ign_display', lga.ign_display,
                'account_uid', lga.account_uid,
                'verification_tier', lga.verification_tier,
                'current_rank', lga.current_rank,
                'peak_rank', lga.peak_rank,
                'main_role', lga.main_role,
                'win_rate_pct', lga.win_rate_pct,
                'server_region', lga.server_region
              ) ORDER BY CASE gc.platform WHEN 'PC' THEN 1 WHEN 'MOBILE' THEN 2 ELSE 3 END, lga.created_at ASC
            )
            FROM linked_game_accounts lga
            JOIN game_catalog gc ON gc.slug = lga.game_slug
            WHERE lga.user_id = u.id
          ),
          '[]'::json
        ) AS linked_accounts
      FROM users u
      LEFT JOIN roles r ON r.id = u.role_id
      LEFT JOIN admin_regions ar ON ar.code = u.city_code
      WHERE ${conditions.join(' AND ')}
      ORDER BY u.karma_score DESC
      LIMIT $${params.length}`,
      params
    );

    res.json({ gamers: result.rows });
  } catch (err) {
    console.error('Error listing gamers:', err);
    res.status(500).json({ error: 'Không tải được danh sách game thủ.' });
  }
});

// GET /api/gamers/:username - Single Gamer Passport
gamersRouter.get('/:username', async (req, res) => {
  try {
    const { username } = req.params;
    const result = await pool.query(
      `SELECT
        u.id,
        u.username,
        u.display_name,
        u.avatar_initials,
        u.avatar_tone,
        u.city_code,
        u.district_name,
        u.bio,
        u.play_schedule,
        u.playstyle_tags,
        u.trust_weight::float8 AS trust_weight,
        u.karma_score,
        u.scout_title,
        u.created_at,
        COALESCE(
          (
            SELECT json_agg(
              json_build_object(
                'id', lga.id,
                'game_slug', lga.game_slug,
                'game_name', gc.name,
                'short_name', gc.short_name,
                'platform', gc.platform,
                'publisher', gc.publisher,
                'ign_display', lga.ign_display,
                'account_uid', lga.account_uid,
                'verification_tier', lga.verification_tier,
                'current_rank', lga.current_rank,
                'peak_rank', lga.peak_rank,
                'main_role', lga.main_role,
                'win_rate_pct', lga.win_rate_pct,
                'server_region', lga.server_region
              ) ORDER BY CASE gc.platform WHEN 'PC' THEN 1 WHEN 'MOBILE' THEN 2 ELSE 3 END
            )
            FROM linked_game_accounts lga
            JOIN game_catalog gc ON gc.slug = lga.game_slug
            WHERE lga.user_id = u.id
          ),
          '[]'::json
        ) AS linked_accounts,
        COALESCE(
          (
            SELECT json_agg(
              json_build_object(
                'id', cv.id,
                'name', cv.name,
                'district_name', cv.district_name,
                'city_code', cv.city_code,
                'verification_status', cv.verification_status,
                'min_price_vnd', cv.min_price_vnd
              )
            )
            FROM cyber_venues cv
            WHERE cv.submitted_by = u.id
          ),
          '[]'::json
        ) AS discovered_venues
      FROM users u
      WHERE u.username = $1`,
      [username]
    );

    if (result.rowCount === 0) {
      res.status(404).json({ error: 'Không tìm thấy hồ sơ game thủ.' });
      return;
    }

    res.json({ gamer: result.rows[0] });
  } catch (err) {
    console.error('Error fetching gamer profile:', err);
    res.status(500).json({ error: 'Lỗi tải Gamer Passport.' });
  }
});

// POST /api/gamers/:id/accounts - Link a new PC or Mobile Game Account
gamersRouter.post('/:id/accounts', async (req, res) => {
  try {
    const userId = req.params.id;
    const {
      gameSlug,
      ignDisplay,
      accountUid,
      verificationTier,
      currentRank,
      peakRank,
      mainRole,
      winRatePct,
    } = req.body;

    if (!gameSlug || !ignDisplay || !currentRank || !mainRole) {
      res.status(400).json({
        error: 'Vui lòng nhập đầy đủ Tựa game, Tên nhân vật (IGN), Bậc Rank và Vị trí chính.',
      });
      return;
    }

    const validTier = [
      'api_verified',
      'otp_verified',
      'screenshot_checked',
      'self_declared',
    ].includes(verificationTier)
      ? verificationTier
      : 'self_declared';

    const insertRes = await pool.query(
      `INSERT INTO linked_game_accounts (
        user_id, game_slug, ign_display, account_uid, verification_tier,
        current_rank, peak_rank, main_role, win_rate_pct
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      ON CONFLICT (user_id, game_slug, ign_display) DO UPDATE SET
        account_uid = EXCLUDED.account_uid,
        verification_tier = EXCLUDED.verification_tier,
        current_rank = EXCLUDED.current_rank,
        peak_rank = EXCLUDED.peak_rank,
        main_role = EXCLUDED.main_role,
        win_rate_pct = EXCLUDED.win_rate_pct
      RETURNING *`,
      [
        userId,
        gameSlug,
        String(ignDisplay).trim(),
        String(accountUid || '').trim(),
        validTier,
        String(currentRank).trim(),
        peakRank ? String(peakRank).trim() : null,
        String(mainRole).trim(),
        winRatePct ? Number(winRatePct) : null,
      ]
    );

    // Boost trust_weight slightly if user connects an API-verified or OTP-verified account
    if (validTier === 'api_verified' || validTier === 'otp_verified') {
      await pool.query(
        `UPDATE users SET trust_weight = GREATEST(1.10, LEAST(2.50, trust_weight + 0.05)) WHERE id = $1`,
        [userId]
      );
    }

    res.status(201).json({ account: insertRes.rows[0] });
  } catch (err) {
    console.error('Error linking game account:', err);
    res.status(500).json({ error: 'Không thể liên kết tài khoản game.' });
  }
});

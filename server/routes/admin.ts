import { Router } from 'express';
import { pool } from '../db.js';
import { requireAnyAdminPermission, requirePermission } from '../middleware/auth.js';
import { recordAuditLog } from '../utils/errorTracker.js';

export const adminRouter = Router();

const GAMER_ROLE_ID = '33333333-3333-4333-8333-333333333304';

function slugifyCode(input: string, sep: '-' | '_' = '-'): string {
  const ascii = input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, sep)
    .replace(new RegExp(`^${sep}+|${sep}+$`, 'g'), '');
  return ascii || `item${sep}${Date.now()}`;
}

function parseRolesArray(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw.map((x) => String(x).trim()).filter(Boolean);
  }
  if (typeof raw === 'string') {
    return raw
      .split(',')
      .map((x) => x.trim())
      .filter(Boolean);
  }
  return ['Flex'];
}

// 1. Overview Stats
adminRouter.get('/overview', requireAnyAdminPermission, async (_req, res) => {
  try {
    const statsRes = await pool.query(`
      SELECT
        (SELECT COUNT(*)::int FROM users) AS users_total,
        (SELECT COUNT(*)::int FROM users WHERE COALESCE(is_active, TRUE) = TRUE) AS users_active,
        (SELECT COUNT(*)::int FROM game_catalog) AS games_total,
        (SELECT COUNT(*)::int FROM game_catalog WHERE platform = 'PC') AS games_pc,
        (SELECT COUNT(*)::int FROM game_catalog WHERE platform = 'MOBILE') AS games_mobile,
        (SELECT COUNT(*)::int FROM cyber_venues) AS venues_total,
        (SELECT COUNT(*)::int FROM cyber_venues WHERE verification_status IN ('community_verified', 'official_partner')) AS venues_verified,
        (SELECT COUNT(*)::int FROM cyber_venues WHERE verification_status = 'pending_review') AS venues_pending,
        (SELECT COUNT(*)::int FROM lfg_parties) AS lfg_total,
        (SELECT COUNT(*)::int FROM lfg_parties WHERE status = 'open') AS lfg_open,
        (SELECT COUNT(*)::int FROM social_posts) AS posts_total,
        (SELECT COUNT(*)::int FROM social_posts WHERE COALESCE(is_hidden, FALSE) = TRUE) AS posts_hidden,
        (SELECT COUNT(*)::int FROM roles) AS roles_total,
        (SELECT COUNT(*)::int FROM system_error_logs WHERE status IN ('open', 'investigating')) AS errors_open,
        (SELECT COUNT(*)::int FROM system_error_logs WHERE status IN ('open', 'investigating') AND severity = 'fatal') AS errors_fatal_open,
        (SELECT COUNT(*)::int FROM admin_audit_logs WHERE created_at >= NOW() - INTERVAL '24 hours') AS audit_logs_24h
    `);
    res.json({ overview: statsRes.rows[0] });
  } catch (err) {
    console.error('Error loading admin overview:', err);
    res.status(500).json({ error: 'Không tải được số liệu tổng quan.' });
  }
});

// 2. Game Catalog CRUD (game_catalog)
adminRouter.get('/games', requirePermission('game_catalog', 'read'), async (_req, res) => {
  try {
    const result = await pool.query(`
      SELECT slug, name, short_name, platform, publisher, auth_method, id_label, roles_available
      FROM game_catalog
      ORDER BY CASE platform WHEN 'PC' THEN 1 WHEN 'MOBILE' THEN 2 ELSE 3 END, name ASC
    `);
    res.json({ games: result.rows });
  } catch (err) {
    console.error('Error listing admin games:', err);
    res.status(500).json({ error: 'Không tải được danh mục game.' });
  }
});

adminRouter.post('/games', requirePermission('game_catalog', 'create'), async (req, res) => {
  try {
    const {
      slug,
      name,
      shortName,
      platform,
      publisher,
      authMethod,
      idLabel,
      rolesAvailable,
    } = req.body;

    const cleanName = String(name || '').trim();
    if (!cleanName) {
      res.status(400).json({ error: 'Vui lòng nhập tên tựa game.' });
      return;
    }

    const cleanSlug = slugifyCode(String(slug || cleanName), '-').slice(0, 32);
    const cleanShortName = String(shortName || cleanName).trim().slice(0, 24);
    const validPlatforms = ['PC', 'MOBILE', 'CROSS'];
    const cleanPlatform = validPlatforms.includes(platform) ? platform : 'PC';
    const validAuthMethods = ['OAUTH_API', 'INGAME_OTP', 'UID_SCREENSHOT'];
    const cleanAuthMethod = validAuthMethods.includes(authMethod)
      ? authMethod
      : cleanPlatform === 'MOBILE'
        ? 'UID_SCREENSHOT'
        : 'OAUTH_API';
    const cleanPublisher = String(publisher || 'Đang cập nhật').trim().slice(0, 64);
    const cleanIdLabel = String(idLabel || 'In-Game Name / UID').trim().slice(0, 80);
    const roles = parseRolesArray(rolesAvailable);

    const existing = await pool.query(`SELECT 1 FROM game_catalog WHERE slug = $1`, [cleanSlug]);
    if (existing.rowCount && existing.rowCount > 0) {
      res.status(409).json({ error: `Slug game "${cleanSlug}" đã tồn tại.` });
      return;
    }

    const insertRes = await pool.query(
      `INSERT INTO game_catalog (slug, name, short_name, platform, publisher, auth_method, id_label, roles_available)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING *`,
      [
        cleanSlug,
        cleanName.slice(0, 80),
        cleanShortName,
        cleanPlatform,
        cleanPublisher,
        cleanAuthMethod,
        cleanIdLabel,
        roles.length > 0 ? roles : ['Flex'],
      ]
    );

    await recordAuditLog({
      actorUserId: req.authUser?.id,
      actorUsername: req.authUser?.username,
      action: 'CREATE_GAME',
      featureCode: 'game_catalog',
      targetId: cleanSlug,
      targetLabel: cleanName.slice(0, 80),
      afterSnapshot: insertRes.rows[0],
      requestId: req.requestId,
    });

    res.status(201).json({ game: insertRes.rows[0] });
  } catch (err) {
    console.error('Error creating game:', err);
    res.status(500).json({ error: 'Không thể thêm tựa game mới.' });
  }
});

adminRouter.put('/games/:slug', requirePermission('game_catalog', 'update'), async (req, res) => {
  try {
    const slug = String(req.params.slug);
    const {
      name,
      shortName,
      platform,
      publisher,
      authMethod,
      idLabel,
      rolesAvailable,
    } = req.body;

    const validPlatforms = ['PC', 'MOBILE', 'CROSS'];
    const validAuthMethods = ['OAUTH_API', 'INGAME_OTP', 'UID_SCREENSHOT'];
    const cleanPlatform = validPlatforms.includes(platform) ? platform : null;
    const cleanAuthMethod = validAuthMethods.includes(authMethod) ? authMethod : null;
    const parsedRoles =
      rolesAvailable !== undefined ? parseRolesArray(rolesAvailable) : null;

    const updateRes = await pool.query(
      `UPDATE game_catalog
       SET name = COALESCE($2, name),
           short_name = COALESCE($3, short_name),
           platform = COALESCE($4, platform),
           publisher = COALESCE($5, publisher),
           auth_method = COALESCE($6, auth_method),
           id_label = COALESCE($7, id_label),
           roles_available = COALESCE($8, roles_available)
       WHERE slug = $1
       RETURNING *`,
      [
        slug,
        name ? String(name).trim().slice(0, 80) : null,
        shortName ? String(shortName).trim().slice(0, 24) : null,
        cleanPlatform,
        publisher ? String(publisher).trim().slice(0, 64) : null,
        cleanAuthMethod,
        idLabel ? String(idLabel).trim().slice(0, 80) : null,
        parsedRoles,
      ]
    );

    if (updateRes.rowCount === 0) {
      res.status(404).json({ error: 'Không tìm thấy tựa game cần cập nhật.' });
      return;
    }

    await recordAuditLog({
      actorUserId: req.authUser?.id,
      actorUsername: req.authUser?.username,
      action: 'UPDATE_GAME',
      featureCode: 'game_catalog',
      targetId: slug,
      targetLabel: updateRes.rows[0].name,
      afterSnapshot: updateRes.rows[0],
      requestId: req.requestId,
    });

    res.json({ game: updateRes.rows[0] });
  } catch (err) {
    console.error('Error updating game:', err);
    res.status(500).json({ error: 'Không thể cập nhật tựa game.' });
  }
});

adminRouter.delete('/games/:slug', requirePermission('game_catalog', 'delete'), async (req, res) => {
  try {
    const slug = String(req.params.slug);
    const delRes = await pool.query(`DELETE FROM game_catalog WHERE slug = $1 RETURNING slug, name`, [
      slug,
    ]);
    if (delRes.rowCount === 0) {
      res.status(404).json({ error: 'Không tìm thấy tựa game cần xóa.' });
      return;
    }
    await recordAuditLog({
      actorUserId: req.authUser?.id,
      actorUsername: req.authUser?.username,
      action: 'DELETE_GAME',
      featureCode: 'game_catalog',
      targetId: slug,
      targetLabel: delRes.rows[0].name,
      requestId: req.requestId,
    });
    res.json({ deleted: true, slug });
  } catch (err) {
    console.error('Error deleting game:', err);
    res.status(500).json({ error: 'Không thể xóa tựa game.' });
  }
});

// 3. Venues Control & Tích Xanh Verification (cyber_venues / venue_verification)
adminRouter.get('/venues', requirePermission('cyber_venues', 'read'), async (_req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        cv.id, cv.slug, cv.name, cv.venue_scale, cv.city_code, cv.district_name,
        cv.street_address, cv.min_price_vnd, cv.max_price_vnd, cv.night_combo_vnd,
        cv.total_pcs, cv.is_24h, cv.has_mobile_wifi_lounge, cv.verification_status,
        cv.trust_score::float8 AS trust_score, cv.verified_voter_count, cv.gps_checkin_count,
        cv.flag_count, cv.created_at,
        su.username AS submitter_username
      FROM cyber_venues cv
      LEFT JOIN users su ON su.id = cv.submitted_by
      ORDER BY cv.created_at DESC
    `);
    res.json({ venues: result.rows });
  } catch (err) {
    console.error('Error listing admin venues:', err);
    res.status(500).json({ error: 'Không tải được danh sách quán nét.' });
  }
});

adminRouter.put('/venues/:id', requirePermission('cyber_venues', 'update'), async (req, res) => {
  try {
    const venueId = String(req.params.id);
    const {
      name,
      minPriceVnd,
      maxPriceVnd,
      nightComboVnd,
      streetAddress,
      districtName,
      is24h,
      hasMobileWifiLounge,
      venueScale,
    } = req.body;

    const validScales = ['esports_arena', 'mini_cyber', 'net_co'];
    const cleanScale = validScales.includes(venueScale) ? venueScale : null;

    const result = await pool.query(
      `UPDATE cyber_venues
       SET name = COALESCE($2, name),
           min_price_vnd = COALESCE($3, min_price_vnd),
           max_price_vnd = COALESCE($4, max_price_vnd),
           night_combo_vnd = COALESCE($5, night_combo_vnd),
           street_address = COALESCE($6, street_address),
           district_name = COALESCE($7, district_name),
           is_24h = COALESCE($8, is_24h),
           has_mobile_wifi_lounge = COALESCE($9, has_mobile_wifi_lounge),
           venue_scale = COALESCE($10, venue_scale),
           updated_at = NOW()
       WHERE id = $1
       RETURNING id, name, min_price_vnd, max_price_vnd, verification_status`,
      [
        venueId,
        name ? String(name).trim() : null,
        minPriceVnd !== undefined && minPriceVnd !== '' ? Number(minPriceVnd) : null,
        maxPriceVnd !== undefined && maxPriceVnd !== '' ? Number(maxPriceVnd) : null,
        nightComboVnd !== undefined && nightComboVnd !== '' ? Number(nightComboVnd) : null,
        streetAddress ? String(streetAddress).trim() : null,
        districtName ? String(districtName).trim() : null,
        typeof is24h === 'boolean' ? is24h : null,
        typeof hasMobileWifiLounge === 'boolean' ? hasMobileWifiLounge : null,
        cleanScale,
      ]
    );

    if (result.rowCount === 0) {
      res.status(404).json({ error: 'Không tìm thấy quán nét.' });
      return;
    }

    await recordAuditLog({
      actorUserId: req.authUser?.id,
      actorUsername: req.authUser?.username,
      action: 'UPDATE_VENUE',
      featureCode: 'cyber_venues',
      targetId: venueId,
      targetLabel: result.rows[0].name,
      afterSnapshot: result.rows[0],
      requestId: req.requestId,
    });

    res.json({ venue: result.rows[0] });
  } catch (err) {
    console.error('Error updating venue:', err);
    res.status(500).json({ error: 'Không thể cập nhật thông tin quán nét.' });
  }
});

adminRouter.patch(
  '/venues/:id/status',
  requirePermission('venue_verification', 'update'),
  async (req, res) => {
    try {
      const venueId = String(req.params.id);
      const { verificationStatus } = req.body;
      const validStatuses = [
        'official_partner',
        'community_verified',
        'pending_review',
        'needs_reverify',
      ];
      if (!validStatuses.includes(verificationStatus)) {
        res.status(400).json({ error: 'Trạng thái duyệt quán nét không hợp lệ.' });
        return;
      }

      const prevRes = await pool.query(
        `SELECT name, verification_status FROM cyber_venues WHERE id = $1 LIMIT 1`,
        [venueId]
      );
      if (prevRes.rowCount === 0) {
        res.status(404).json({ error: 'Không tìm thấy quán nét.' });
        return;
      }

      const isPromoted =
        verificationStatus === 'official_partner' ||
        verificationStatus === 'community_verified';

      const result = await pool.query(
        `UPDATE cyber_venues
         SET verification_status = $2::varchar,
             updated_at = NOW(),
             verified_at = CASE WHEN $3 THEN COALESCE(verified_at, NOW()) ELSE NULL END
         WHERE id = $1
         RETURNING id, name, verification_status, verified_at`,
        [venueId, verificationStatus, isPromoted]
      );

      await recordAuditLog({
        actorUserId: req.authUser?.id,
        actorUsername: req.authUser?.username,
        action: 'UPDATE_VENUE_VERIFICATION',
        featureCode: 'venue_verification',
        targetId: venueId,
        targetLabel: result.rows[0].name,
        beforeSnapshot: { verification_status: prevRes.rows[0].verification_status },
        afterSnapshot: { verification_status: verificationStatus },
        requestId: req.requestId,
      });

      res.json({ venue: result.rows[0] });
    } catch (err) {
      console.error('Error updating venue status:', err);
      res.status(500).json({ error: 'Không thể đổi trạng thái kiểm duyệt quán nét.' });
    }
  }
);

adminRouter.delete('/venues/:id', requirePermission('cyber_venues', 'delete'), async (req, res) => {
  try {
    const venueId = String(req.params.id);
    const result = await pool.query(
      `DELETE FROM cyber_venues WHERE id = $1 RETURNING id, name`,
      [venueId]
    );
    if (result.rowCount === 0) {
      res.status(404).json({ error: 'Không tìm thấy quán nét để xóa.' });
      return;
    }
    await recordAuditLog({
      actorUserId: req.authUser?.id,
      actorUsername: req.authUser?.username,
      action: 'DELETE_VENUE',
      featureCode: 'cyber_venues',
      targetId: venueId,
      targetLabel: result.rows[0].name,
      requestId: req.requestId,
    });
    res.json({ deleted: true, id: venueId });
  } catch (err) {
    console.error('Error deleting venue:', err);
    res.status(500).json({ error: 'Không thể xóa quán nét.' });
  }
});

// 4. LFG Moderation (lfg_parties)
adminRouter.get('/lfg', requirePermission('lfg_parties', 'read'), async (_req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        lp.id, lp.title, lp.game_slug, gc.short_name AS game_short_name,
        gc.platform AS game_platform, lp.city_code, lp.is_offline_lan,
        lp.max_slots, lp.status, lp.scheduled_label, lp.created_at,
        hu.username AS host_username, hu.display_name AS host_display_name,
        cv.name AS venue_name,
        (SELECT COUNT(*)::int FROM lfg_members lm WHERE lm.party_id = lp.id AND COALESCE(lm.member_status, 'joined') = 'joined') AS member_count
      FROM lfg_parties lp
      JOIN game_catalog gc ON gc.slug = lp.game_slug
      JOIN users hu ON hu.id = lp.host_id
      LEFT JOIN cyber_venues cv ON cv.id = lp.venue_id
      ORDER BY lp.created_at DESC
    `);
    res.json({ parties: result.rows });
  } catch (err) {
    console.error('Error listing admin LFG:', err);
    res.status(500).json({ error: 'Không tải được danh sách phòng LFG.' });
  }
});

adminRouter.patch('/lfg/:id/status', requirePermission('lfg_parties', 'update'), async (req, res) => {
  try {
    const partyId = String(req.params.id);
    const { status } = req.body;
    if (!['open', 'full', 'ready_check', 'in_progress', 'completed', 'expired', 'cancelled', 'closed'].includes(status)) {
      res.status(400).json({ error: 'Trạng thái phòng LFG không hợp lệ.' });
      return;
    }
    const result = await pool.query(
      `UPDATE lfg_parties SET status = $2 WHERE id = $1 RETURNING id, title, status`,
      [partyId, status]
    );
    if (result.rowCount === 0) {
      res.status(404).json({ error: 'Không tìm thấy phòng LFG.' });
      return;
    }
    await recordAuditLog({
      actorUserId: req.authUser?.id,
      actorUsername: req.authUser?.username,
      action: 'UPDATE_LFG_STATUS',
      featureCode: 'lfg_parties',
      targetId: partyId,
      targetLabel: result.rows[0].title,
      afterSnapshot: { status },
      requestId: req.requestId,
    });
    res.json({ party: result.rows[0] });
  } catch (err) {
    console.error('Error updating LFG status:', err);
    res.status(500).json({ error: 'Không thể cập nhật trạng thái phòng LFG.' });
  }
});

adminRouter.delete('/lfg/:id', requirePermission('lfg_parties', 'delete'), async (req, res) => {
  try {
    const partyId = String(req.params.id);
    const result = await pool.query(`DELETE FROM lfg_parties WHERE id = $1 RETURNING id, title`, [
      partyId,
    ]);
    if (result.rowCount === 0) {
      res.status(404).json({ error: 'Không tìm thấy phòng LFG.' });
      return;
    }
    await recordAuditLog({
      actorUserId: req.authUser?.id,
      actorUsername: req.authUser?.username,
      action: 'DELETE_LFG_PARTY',
      featureCode: 'lfg_parties',
      targetId: partyId,
      targetLabel: result.rows[0].title,
      requestId: req.requestId,
    });
    res.json({ deleted: true, id: partyId });
  } catch (err) {
    console.error('Error deleting LFG party:', err);
    res.status(500).json({ error: 'Không thể xóa phòng LFG.' });
  }
});

// 5. Social Posts Moderation (social_posts)
adminRouter.get('/posts', requirePermission('social_posts', 'read'), async (_req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        sp.id, sp.post_tag, sp.content, sp.likes_count,
        COALESCE(sp.comments_count, 0) AS comments_count,
        sp.rating_stars,
        COALESCE(sp.is_verified_visit, FALSE) AS is_verified_visit,
        COALESCE(sp.is_hidden, FALSE) AS is_hidden, sp.created_at,
        u.username AS author_username, u.display_name AS author_display_name,
        gc.short_name AS game_short_name,
        cv.name AS venue_name,
        COALESCE((
          SELECT COUNT(*)::int
          FROM social_post_reports spr
          WHERE spr.post_id = sp.id AND spr.status != 'dismissed'
        ), 0) AS report_count,
        (
          SELECT STRING_AGG(DISTINCT spr.reason, ', ')
          FROM social_post_reports spr
          WHERE spr.post_id = sp.id AND spr.status = 'open'
        ) AS report_reasons
      FROM social_posts sp
      JOIN users u ON u.id = sp.author_id
      LEFT JOIN game_catalog gc ON gc.slug = sp.game_slug
      LEFT JOIN cyber_venues cv ON cv.id = sp.venue_id
      ORDER BY
        COALESCE((SELECT COUNT(*) FROM social_post_reports spr WHERE spr.post_id = sp.id AND spr.status = 'open'), 0) DESC,
        sp.created_at DESC
    `);
    res.json({ posts: result.rows });
  } catch (err) {
    console.error('Error listing admin posts:', err);
    res.status(500).json({ error: 'Không tải được danh sách bài viết.' });
  }
});

adminRouter.patch('/posts/:id', requirePermission('social_posts', 'update'), async (req, res) => {
  try {
    const postId = String(req.params.id);
    const { isHidden } = req.body;
    const result = await pool.query(
      `UPDATE social_posts
       SET is_hidden = COALESCE($2::boolean, NOT COALESCE(is_hidden, FALSE))
       WHERE id = $1
       RETURNING id, is_hidden`,
      [postId, typeof isHidden === 'boolean' ? isHidden : null]
    );
    if (result.rowCount === 0) {
      res.status(404).json({ error: 'Không tìm thấy bài viết.' });
      return;
    }
    const nextHidden = Boolean(result.rows[0].is_hidden);
    await pool.query(
      `UPDATE social_post_reports
       SET status = $2::varchar
       WHERE post_id = $1::uuid AND status = 'open'`,
      [postId, nextHidden ? 'reviewed' : 'dismissed']
    );
    await recordAuditLog({
      actorUserId: req.authUser?.id,
      actorUsername: req.authUser?.username,
      action: nextHidden ? 'HIDE_SOCIAL_POST' : 'UNHIDE_SOCIAL_POST',
      featureCode: 'social_posts',
      targetId: postId,
      afterSnapshot: { is_hidden: nextHidden },
      requestId: req.requestId,
    });
    res.json({ post: result.rows[0] });
  } catch (err) {
    console.error('Error toggling post visibility:', err);
    res.status(500).json({ error: 'Không thể cập nhật trạng thái bài viết.' });
  }
});

adminRouter.delete('/posts/:id', requirePermission('social_posts', 'delete'), async (req, res) => {
  try {
    const postId = String(req.params.id);
    const result = await pool.query(`DELETE FROM social_posts WHERE id = $1 RETURNING id`, [
      postId,
    ]);
    if (result.rowCount === 0) {
      res.status(404).json({ error: 'Không tìm thấy bài viết.' });
      return;
    }
    await recordAuditLog({
      actorUserId: req.authUser?.id,
      actorUsername: req.authUser?.username,
      action: 'DELETE_SOCIAL_POST',
      featureCode: 'social_posts',
      targetId: postId,
      requestId: req.requestId,
    });
    res.json({ deleted: true, id: postId });
  } catch (err) {
    console.error('Error deleting post:', err);
    res.status(500).json({ error: 'Không thể xóa bài viết.' });
  }
});

// 6. Users Management (users_accounts)
adminRouter.get('/users', requirePermission('users_accounts', 'read'), async (_req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        u.id, u.username, u.email, u.display_name, u.avatar_initials, u.avatar_tone,
        u.city_code, u.district_name, u.trust_weight::float8 AS trust_weight,
        u.karma_score, u.scout_title, COALESCE(u.is_active, TRUE) AS is_active,
        u.role_id, COALESCE(r.code, 'gamer') AS role_code,
        COALESCE(r.name, 'Game Thủ Thành Viên') AS role_name,
        u.created_at,
        (SELECT COUNT(*)::int FROM linked_game_accounts lga WHERE lga.user_id = u.id) AS linked_accounts_count
      FROM users u
      LEFT JOIN roles r ON r.id = u.role_id
      ORDER BY u.created_at DESC
    `);
    res.json({ users: result.rows });
  } catch (err) {
    console.error('Error listing admin users:', err);
    res.status(500).json({ error: 'Không tải được danh sách tài khoản.' });
  }
});

adminRouter.patch('/users/:id', requirePermission('users_accounts', 'update'), async (req, res) => {
  try {
    const targetUserId = String(req.params.id);
    const { roleId, isActive, trustWeight, scoutTitle } = req.body;

    if (req.authUser && targetUserId === req.authUser.id) {
      if (isActive === false) {
        res.status(400).json({ error: 'Bạn không thể tự khóa tài khoản đang đăng nhập của chính mình.' });
        return;
      }
      if (roleId && roleId !== req.authUser.role_id) {
        const targetRoleRes = await pool.query(`SELECT code FROM roles WHERE id = $1`, [
          String(roleId),
        ]);
        if (targetRoleRes.rows[0]?.code !== 'super_admin') {
          res.status(400).json({ error: 'Không thể tự hạ quyền Super Admin của chính mình.' });
          return;
        }
      }
    }

    const prevRes = await pool.query(
      `SELECT username, role_id, is_active, trust_weight::float8 AS trust_weight, scout_title
       FROM users WHERE id = $1 LIMIT 1`,
      [targetUserId]
    );
    if (prevRes.rowCount === 0) {
      res.status(404).json({ error: 'Không tìm thấy tài khoản.' });
      return;
    }

    const cleanTrust =
      trustWeight !== undefined && trustWeight !== ''
        ? Math.max(0.1, Math.min(5.0, Number(trustWeight)))
        : null;

    const updateRes = await pool.query(
      `UPDATE users
       SET role_id = COALESCE($2::uuid, role_id),
           is_active = COALESCE($3::boolean, is_active),
           trust_weight = COALESCE($4::numeric, trust_weight),
           scout_title = COALESCE($5, scout_title)
       WHERE id = $1
       RETURNING id, username, role_id, is_active, trust_weight::float8 AS trust_weight, scout_title`,
      [
        targetUserId,
        roleId ? String(roleId) : null,
        typeof isActive === 'boolean' ? isActive : null,
        cleanTrust,
        scoutTitle ? String(scoutTitle).trim().slice(0, 64) : null,
      ]
    );

    await recordAuditLog({
      actorUserId: req.authUser?.id,
      actorUsername: req.authUser?.username,
      action: 'UPDATE_USER_ACCOUNT',
      featureCode: 'users_accounts',
      targetId: targetUserId,
      targetLabel: `@${updateRes.rows[0].username}`,
      beforeSnapshot: prevRes.rows[0],
      afterSnapshot: updateRes.rows[0],
      requestId: req.requestId,
    });

    res.json({ user: updateRes.rows[0] });
  } catch (err) {
    console.error('Error updating user:', err);
    res.status(500).json({ error: 'Không thể cập nhật tài khoản.' });
  }
});

adminRouter.delete('/users/:id', requirePermission('users_accounts', 'delete'), async (req, res) => {
  try {
    const targetUserId = String(req.params.id);
    if (req.authUser && targetUserId === req.authUser.id) {
      res.status(400).json({ error: 'Không thể tự xóa tài khoản đang đăng nhập.' });
      return;
    }

    const delRes = await pool.query(`DELETE FROM users WHERE id = $1 RETURNING id, username`, [
      targetUserId,
    ]);
    if (delRes.rowCount === 0) {
      res.status(404).json({ error: 'Không tìm thấy tài khoản cần xóa.' });
      return;
    }

    await recordAuditLog({
      actorUserId: req.authUser?.id,
      actorUsername: req.authUser?.username,
      action: 'DELETE_USER_ACCOUNT',
      featureCode: 'users_accounts',
      targetId: targetUserId,
      targetLabel: `@${delRes.rows[0].username}`,
      requestId: req.requestId,
    });

    res.json({ deleted: true, id: targetUserId });
  } catch (err) {
    console.error('Error deleting user:', err);
    res.status(500).json({ error: 'Không thể xóa tài khoản.' });
  }
});

// 7. RBAC Roles & Per-Feature CRUD Matrix (roles_permissions)
adminRouter.get('/rbac', requirePermission('roles_permissions', 'read'), async (_req, res) => {
  try {
    const [rolesRes, featuresRes, permsRes] = await Promise.all([
      pool.query(`
        SELECT r.id, r.code, r.name, r.description, r.is_system, r.created_at,
               COUNT(u.id)::int AS user_count
        FROM roles r
        LEFT JOIN users u ON u.role_id = r.id
        GROUP BY r.id
        ORDER BY r.is_system DESC, r.created_at ASC
      `),
      pool.query(`
        SELECT code, name, module_group, description, sort_order
        FROM app_features
        ORDER BY sort_order ASC, name ASC
      `),
      pool.query(`
        SELECT role_id, feature_code, can_create, can_read, can_update, can_delete
        FROM role_feature_permissions
      `),
    ]);

    res.json({
      roles: rolesRes.rows,
      features: featuresRes.rows,
      permissions: permsRes.rows,
    });
  } catch (err) {
    console.error('Error loading RBAC matrix:', err);
    res.status(500).json({ error: 'Không tải được ma trận phân quyền RBAC.' });
  }
});

adminRouter.post('/rbac/roles', requirePermission('roles_permissions', 'create'), async (req, res) => {
  const client = await pool.connect();
  try {
    const { name, code, description } = req.body;
    const cleanName = String(name || '').trim();
    if (!cleanName) {
      res.status(400).json({ error: 'Vui lòng nhập tên vai trò mới.' });
      return;
    }

    const cleanCode = slugifyCode(String(code || cleanName), '_').slice(0, 40);
    const existing = await client.query(`SELECT 1 FROM roles WHERE code = $1`, [cleanCode]);
    if (existing.rowCount && existing.rowCount > 0) {
      res.status(409).json({ error: `Mã vai trò "${cleanCode}" đã tồn tại.` });
      return;
    }

    await client.query('BEGIN');

    const roleRes = await client.query(
      `INSERT INTO roles (code, name, description, is_system)
       VALUES ($1, $2, $3, FALSE)
       RETURNING id, code, name, description, is_system, created_at`,
      [cleanCode, cleanName.slice(0, 80), String(description || '').trim()]
    );
    const role = roleRes.rows[0];

    await client.query(
      `INSERT INTO role_feature_permissions (role_id, feature_code, can_create, can_read, can_update, can_delete)
       SELECT $1, f.code, FALSE,
         CASE WHEN f.code IN ('game_catalog', 'cyber_venues', 'lfg_parties', 'social_posts') THEN TRUE ELSE FALSE END,
         FALSE, FALSE
       FROM app_features f
       ON CONFLICT (role_id, feature_code) DO NOTHING`,
      [role.id]
    );

    await client.query('COMMIT');

    await recordAuditLog({
      actorUserId: req.authUser?.id,
      actorUsername: req.authUser?.username,
      action: 'CREATE_RBAC_ROLE',
      featureCode: 'roles_permissions',
      targetId: role.id,
      targetLabel: role.name,
      afterSnapshot: { code: role.code, name: role.name },
      requestId: req.requestId,
    });

    res.status(201).json({ role: { ...role, user_count: 0 } });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Error creating RBAC role:', err);
    res.status(500).json({ error: 'Không thể tạo vai trò mới.' });
  } finally {
    client.release();
  }
});

adminRouter.put(
  '/rbac/roles/:roleId/permissions',
  requirePermission('roles_permissions', 'update'),
  async (req, res) => {
    const client = await pool.connect();
    try {
      const roleId = String(req.params.roleId);
      const { permissions } = req.body as {
        permissions?: Array<{
          feature_code: string;
          can_create: boolean;
          can_read: boolean;
          can_update: boolean;
          can_delete: boolean;
        }>;
      };

      if (!Array.isArray(permissions)) {
        res.status(400).json({ error: 'Dữ liệu phân quyền không hợp lệ.' });
        return;
      }

      const roleRes = await client.query(`SELECT id, code, name FROM roles WHERE id = $1`, [roleId]);
      if (roleRes.rowCount === 0) {
        res.status(404).json({ error: 'Không tìm thấy vai trò.' });
        return;
      }
      const isSuperAdmin = roleRes.rows[0].code === 'super_admin';

      await client.query('BEGIN');

      for (const item of permissions) {
        const featureCode = String(item.feature_code);
        let canCreate = Boolean(item.can_create);
        let canRead = Boolean(item.can_read);
        let canUpdate = Boolean(item.can_update);
        const canDelete = Boolean(item.can_delete);

        // Guard super_admin from locking itself out of RBAC management
        if (isSuperAdmin && featureCode === 'roles_permissions') {
          canCreate = true;
          canRead = true;
          canUpdate = true;
        }

        await client.query(
          `INSERT INTO role_feature_permissions (role_id, feature_code, can_create, can_read, can_update, can_delete, updated_at)
           VALUES ($1, $2, $3, $4, $5, $6, NOW())
           ON CONFLICT (role_id, feature_code) DO UPDATE SET
             can_create = EXCLUDED.can_create,
             can_read = EXCLUDED.can_read,
             can_update = EXCLUDED.can_update,
             can_delete = EXCLUDED.can_delete,
             updated_at = NOW()`,
          [roleId, featureCode, canCreate, canRead, canUpdate, canDelete]
        );
      }

      await client.query('COMMIT');

      await recordAuditLog({
        actorUserId: req.authUser?.id,
        actorUsername: req.authUser?.username,
        action: 'UPDATE_RBAC_MATRIX',
        featureCode: 'roles_permissions',
        targetId: roleId,
        targetLabel: roleRes.rows[0].name,
        afterSnapshot: { updated_features_count: permissions.length },
        requestId: req.requestId,
      });

      res.json({ ok: true });
    } catch (err) {
      await client.query('ROLLBACK');
      console.error('Error saving role permissions:', err);
      res.status(500).json({ error: 'Không thể lưu ma trận phân quyền.' });
    } finally {
      client.release();
    }
  }
);

adminRouter.delete(
  '/rbac/roles/:roleId',
  requirePermission('roles_permissions', 'delete'),
  async (req, res) => {
    const client = await pool.connect();
    try {
      const roleId = String(req.params.roleId);
      const roleRes = await client.query(`SELECT id, is_system, name FROM roles WHERE id = $1`, [
        roleId,
      ]);
      if (roleRes.rowCount === 0) {
        res.status(404).json({ error: 'Không tìm thấy vai trò.' });
        return;
      }
      if (roleRes.rows[0].is_system) {
        res.status(400).json({ error: 'Không thể xóa vai trò mặc định của hệ thống.' });
        return;
      }

      await client.query('BEGIN');
      await client.query(`UPDATE users SET role_id = $1::uuid WHERE role_id = $2::uuid`, [
        GAMER_ROLE_ID,
        roleId,
      ]);
      await client.query(`DELETE FROM roles WHERE id = $1::uuid`, [roleId]);
      await client.query('COMMIT');

      await recordAuditLog({
        actorUserId: req.authUser?.id,
        actorUsername: req.authUser?.username,
        action: 'DELETE_RBAC_ROLE',
        featureCode: 'roles_permissions',
        targetId: roleId,
        targetLabel: roleRes.rows[0].name,
        requestId: req.requestId,
      });

      res.json({ deleted: true, id: roleId });
    } catch (err) {
      await client.query('ROLLBACK');
      console.error('Error deleting role:', err);
      res.status(500).json({ error: 'Không thể xóa vai trò.' });
    } finally {
      client.release();
    }
  }
);

// 8. Internal Error Tracker & Admin Audit Log (system_errors)
adminRouter.get('/errors', requirePermission('system_errors', 'read'), async (req, res) => {
  try {
    const { status, source, severity, search } = req.query;
    const params: unknown[] = [];
    const conds: string[] = [];

    if (status && status !== 'ALL') {
      params.push(String(status));
      conds.push(`el.status = $${params.length}`);
    }
    if (source && source !== 'ALL') {
      params.push(String(source));
      conds.push(`el.source = $${params.length}`);
    }
    if (severity && severity !== 'ALL') {
      params.push(String(severity));
      conds.push(`el.severity = $${params.length}`);
    }
    if (search && String(search).trim()) {
      params.push(`%${String(search).trim()}%`);
      conds.push(
        `(el.message ILIKE $${params.length} OR el.error_code ILIKE $${params.length} OR COALESCE(el.request_id, '') ILIKE $${params.length} OR COALESCE(el.route_or_url, '') ILIKE $${params.length})`
      );
    }

    const where = conds.length > 0 ? `WHERE ${conds.join(' AND ')}` : '';
    const [errorsRes, summaryRes] = await Promise.all([
      pool.query(
        `SELECT
          el.*,
          u.username AS reporter_username
        FROM system_error_logs el
        LEFT JOIN users u ON u.id = el.user_id
        ${where}
        ORDER BY el.last_seen_at DESC
        LIMIT 100`,
        params
      ),
      pool.query(`
        SELECT
          COUNT(*) FILTER (WHERE status IN ('open', 'investigating'))::int AS open_count,
          COUNT(*) FILTER (WHERE status IN ('open', 'investigating') AND severity = 'fatal')::int AS fatal_open_count,
          COUNT(*) FILTER (WHERE source = 'user_report' AND status IN ('open', 'investigating'))::int AS user_report_open_count,
          COALESCE(SUM(occurrence_count), 0)::int AS total_occurrences
        FROM system_error_logs
      `),
    ]);

    res.json({
      errors: errorsRes.rows,
      summary: summaryRes.rows[0],
    });
  } catch (err) {
    console.error('Error listing system error logs:', err);
    res.status(500).json({ error: 'Không tải được danh sách lỗi hệ thống.' });
  }
});

adminRouter.patch('/errors/:id', requirePermission('system_errors', 'update'), async (req, res) => {
  try {
    const errorId = String(req.params.id);
    const { status, resolutionNote } = req.body;
    const validStatuses = ['open', 'investigating', 'resolved', 'ignored'];
    if (status && !validStatuses.includes(status)) {
      res.status(400).json({ error: 'Trạng thái xử lý lỗi không hợp lệ.' });
      return;
    }

    const prevRes = await pool.query(
      `SELECT id, error_code, status FROM system_error_logs WHERE id = $1::uuid LIMIT 1`,
      [errorId]
    );
    if (prevRes.rowCount === 0) {
      res.status(404).json({ error: 'Không tìm thấy bản ghi lỗi.' });
      return;
    }

    const result = await pool.query(
      `UPDATE system_error_logs
       SET status = COALESCE($2::varchar, status),
           resolution_note = COALESCE($3::text, resolution_note)
       WHERE id = $1::uuid
       RETURNING *`,
      [
        errorId,
        status ? String(status) : null,
        resolutionNote !== undefined ? String(resolutionNote).trim().slice(0, 600) : null,
      ]
    );

    await recordAuditLog({
      actorUserId: req.authUser?.id,
      actorUsername: req.authUser?.username,
      action: 'TRIAGE_SYSTEM_ERROR',
      featureCode: 'system_errors',
      targetId: errorId,
      targetLabel: prevRes.rows[0].error_code,
      beforeSnapshot: { status: prevRes.rows[0].status },
      afterSnapshot: {
        status: result.rows[0].status,
        resolution_note: result.rows[0].resolution_note,
      },
      requestId: req.requestId,
    });

    res.json({ errorLog: result.rows[0] });
  } catch (err) {
    console.error('Error updating error log:', err);
    res.status(500).json({ error: 'Không thể cập nhật trạng thái xử lý lỗi.' });
  }
});

adminRouter.delete('/errors/:id', requirePermission('system_errors', 'delete'), async (req, res) => {
  try {
    const errorId = String(req.params.id);
    const result = await pool.query(
      `DELETE FROM system_error_logs WHERE id = $1::uuid RETURNING id, error_code`,
      [errorId]
    );
    if (result.rowCount === 0) {
      res.status(404).json({ error: 'Không tìm thấy bản ghi lỗi cần xóa.' });
      return;
    }

    await recordAuditLog({
      actorUserId: req.authUser?.id,
      actorUsername: req.authUser?.username,
      action: 'DELETE_SYSTEM_ERROR',
      featureCode: 'system_errors',
      targetId: errorId,
      targetLabel: result.rows[0].error_code,
      requestId: req.requestId,
    });

    res.json({ deleted: true, id: errorId });
  } catch (err) {
    console.error('Error deleting error log:', err);
    res.status(500).json({ error: 'Không thể xóa bản ghi lỗi.' });
  }
});

adminRouter.get('/audit-logs', requirePermission('system_errors', 'read'), async (req, res) => {
  try {
    const { featureCode, actor } = req.query;
    const params: unknown[] = [];
    const conds: string[] = [];

    if (featureCode && featureCode !== 'ALL') {
      params.push(String(featureCode));
      conds.push(`feature_code = $${params.length}`);
    }
    if (actor && String(actor).trim()) {
      params.push(`%${String(actor).trim()}%`);
      conds.push(`actor_username ILIKE $${params.length}`);
    }

    const where = conds.length > 0 ? `WHERE ${conds.join(' AND ')}` : '';
    const result = await pool.query(
      `SELECT *
       FROM admin_audit_logs
       ${where}
       ORDER BY created_at DESC
       LIMIT 100`,
      params
    );

    res.json({ auditLogs: result.rows });
  } catch (err) {
    console.error('Error listing audit logs:', err);
    res.status(500).json({ error: 'Không tải được nhật ký kiểm toán quản trị.' });
  }
});


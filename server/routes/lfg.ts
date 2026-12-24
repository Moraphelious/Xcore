import { Router } from 'express';
import { pool } from '../db.js';
import { recordAuditLog } from '../utils/errorTracker.js';

export const lfgRouter = Router();

const MAX_ACTIVE_HOST_PARTIES = 3;
const ARRIVAL_GPS_RADIUS_METERS = 200;
const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function computeExpiresAt(scheduledAt: Date | null, isInstantNow: boolean): Date {
  if (scheduledAt) {
    return new Date(scheduledAt.getTime() + 2 * 60 * 60 * 1000);
  }
  const hours = isInstantNow ? 3 : 12;
  return new Date(Date.now() + hours * 60 * 60 * 1000);
}

interface PartyRowRaw {
  id: string;
  host_id: string;
  lobby_code?: string;
  voice_link?: string;
  seat_info?: string;
  members?: Array<{ user_id: string }>;
  pending_requests?: Array<{ user_id: string }>;
  [key: string]: unknown;
}

function sanitizePartyForViewer(row: PartyRowRaw, viewerUserId: string | null) {
  const members = Array.isArray(row.members) ? row.members : [];
  const pendingAll = Array.isArray(row.pending_requests) ? row.pending_requests : [];
  const isHost = Boolean(viewerUserId && row.host_id === viewerUserId);
  const isJoinedMember = Boolean(
    viewerUserId && (isHost || members.some((m) => m.user_id === viewerUserId))
  );

  const visiblePending = isHost
    ? pendingAll
    : viewerUserId
      ? pendingAll.filter((p) => p.user_id === viewerUserId)
      : [];

  return {
    ...row,
    has_lobby_code: Boolean(row.lobby_code && String(row.lobby_code).trim()),
    has_voice_link: Boolean(row.voice_link && String(row.voice_link).trim()),
    has_seat_info: Boolean(row.seat_info && String(row.seat_info).trim()),
    lobby_code: isJoinedMember ? row.lobby_code || '' : '',
    voice_link: isJoinedMember ? row.voice_link || '' : '',
    seat_info: isJoinedMember ? row.seat_info || '' : '',
    pending_requests: visiblePending,
    pending_count: pendingAll.length,
  };
}

async function queryParties(options: {
  viewerUserId: string | null;
  partyId?: string;
  platform?: string;
  gameSlug?: string;
  city?: string;
  mode?: string;
  venueId?: string;
  q?: string;
  onlyOpen?: boolean;
  mine?: boolean;
  instantOnly?: boolean;
  micOnly?: boolean;
  includeArchived?: boolean;
  lat: number | null;
  lng: number | null;
  sort?: string;
  radiusKm?: number;
}) {
  const params: unknown[] = [];
  const conditions: string[] = [];

  const hasCoords =
    options.lat !== null &&
    options.lng !== null &&
    Number.isFinite(options.lat) &&
    Number.isFinite(options.lng);

  let distanceSelect = 'NULL::float8 AS distance_meters';
  let coordsLngIdx = 0;
  let coordsLatIdx = 0;
  if (hasCoords) {
    params.push(options.lng, options.lat);
    coordsLngIdx = params.length - 1;
    coordsLatIdx = params.length;
    distanceSelect = `CASE WHEN cv.location IS NOT NULL THEN ROUND(ST_Distance(cv.location, ST_SetSRID(ST_MakePoint($${coordsLngIdx}::float8, $${coordsLatIdx}::float8), 4326)::geography)::numeric, 1)::float8 ELSE NULL END AS distance_meters`;
  }

  let viewerIdx = 0;
  if (options.viewerUserId && UUID_REGEX.test(options.viewerUserId)) {
    params.push(options.viewerUserId);
    viewerIdx = params.length;
  }

  if (options.partyId) {
    if (!UUID_REGEX.test(options.partyId)) {
      return [];
    }
    params.push(options.partyId);
    conditions.push(`lp.id = $${params.length}::uuid`);
  } else {
    if (options.mine && viewerIdx > 0) {
      conditions.push(
        `(lp.host_id = $${viewerIdx}::uuid OR EXISTS (SELECT 1 FROM lfg_members lm_u WHERE lm_u.party_id = lp.id AND lm_u.user_id = $${viewerIdx}::uuid AND lm_u.member_status IN ('joined', 'pending')))`
      );
      conditions.push(`lp.created_at >= NOW() - INTERVAL '14 days'`);
    } else if (!options.includeArchived) {
      conditions.push(
        `lp.status IN ('open', 'full', 'ready_check', 'in_progress') AND (lp.expires_at IS NULL OR lp.expires_at > NOW())`
      );
    }

    if (options.onlyOpen) {
      conditions.push(`lp.status IN ('open', 'ready_check')`);
    }

    if (options.platform && options.platform !== 'ALL') {
      if (options.platform === 'PC') {
        conditions.push(`gc.platform IN ('PC', 'CROSS')`);
      } else if (options.platform === 'MOBILE') {
        conditions.push(`gc.platform IN ('MOBILE', 'CROSS')`);
      } else {
        params.push(String(options.platform));
        conditions.push(`gc.platform = $${params.length}`);
      }
    }

    if (options.gameSlug && options.gameSlug !== 'ALL') {
      params.push(String(options.gameSlug));
      conditions.push(`lp.game_slug = $${params.length}`);
    }

    if (options.city && options.city !== 'ALL') {
      params.push(String(options.city));
      conditions.push(`lp.city_code = $${params.length}`);
    }

    if (options.mode === 'OFFLINE_LAN') {
      conditions.push(`lp.is_offline_lan = TRUE`);
    } else if (options.mode === 'ONLINE') {
      conditions.push(`lp.is_offline_lan = FALSE`);
    }

    if (options.venueId && UUID_REGEX.test(options.venueId)) {
      params.push(options.venueId);
      conditions.push(`lp.venue_id = $${params.length}::uuid`);
    }

    if (options.instantOnly) {
      conditions.push(`COALESCE(lp.is_instant_now, FALSE) = TRUE`);
    }

    if (options.micOnly) {
      conditions.push(`lp.mic_required = TRUE`);
    }

    if (options.q && options.q.trim()) {
      params.push(`%${options.q.trim()}%`);
      const qIdx = params.length;
      conditions.push(
        `(lp.title ILIKE $${qIdx} OR lp.note ILIKE $${qIdx} OR lp.rank_requirement ILIKE $${qIdx} OR gc.name ILIKE $${qIdx} OR gc.short_name ILIKE $${qIdx} OR COALESCE(cv.name, '') ILIKE $${qIdx} OR COALESCE(cv.district_name, '') ILIKE $${qIdx})`
      );
    }

    if (hasCoords && options.radiusKm && Number.isFinite(options.radiusKm) && options.radiusKm > 0) {
      params.push(options.radiusKm * 1000);
      const radIdx = params.length;
      conditions.push(
        `cv.location IS NOT NULL AND ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint($${coordsLngIdx}::float8, $${coordsLatIdx}::float8), 4326)::geography, $${radIdx}::float8)`
      );
    }
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  let orderClause = `ORDER BY COALESCE(lp.is_instant_now, FALSE) DESC, lp.created_at DESC`;
  if (options.sort === 'nearest' && hasCoords) {
    orderClause = `ORDER BY CASE WHEN cv.location IS NOT NULL THEN 0 ELSE 1 END ASC, distance_meters ASC NULLS LAST, COALESCE(lp.is_instant_now, FALSE) DESC, lp.created_at DESC`;
  } else if (options.sort === 'soonest') {
    orderClause = `ORDER BY COALESCE(lp.is_instant_now, FALSE) DESC, lp.scheduled_at ASC NULLS LAST, lp.created_at DESC`;
  } else if (options.sort === 'newest') {
    orderClause = `ORDER BY lp.created_at DESC`;
  }

  const myMembershipSelect =
    viewerIdx > 0
      ? `(
          SELECT json_build_object(
            'member_status', lm_me.member_status,
            'selected_role', lm_me.selected_role,
            'readiness', COALESCE(lm_me.readiness, 'idle'),
            'arrived_at', lm_me.arrived_at,
            'arrival_distance_meters', lm_me.arrival_distance_meters
          )
          FROM lfg_members lm_me
          WHERE lm_me.party_id = lp.id AND lm_me.user_id = $${viewerIdx}::uuid
          LIMIT 1
        ) AS my_membership,
        COALESCE(
          (
            SELECT json_agg(
              json_build_object(
                'target_user_id', lf.target_user_id,
                'rating_type', lf.rating_type
              )
            )
            FROM lfg_feedback lf
            WHERE lf.party_id = lp.id AND lf.from_user_id = $${viewerIdx}::uuid
          ),
          '[]'::json
        ) AS my_feedback_targets`
      : `NULL::json AS my_membership, '[]'::json AS my_feedback_targets`;

  const result = await pool.query(
    `SELECT
      lp.id,
      lp.title,
      lp.game_slug,
      gc.name AS game_name,
      gc.short_name AS game_short_name,
      gc.platform AS game_platform,
      gc.roles_available AS game_roles_available,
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
      ST_Y(cv.location::geometry)::float8 AS venue_lat,
      ST_X(cv.location::geometry)::float8 AS venue_lng,
      ${distanceSelect},
      lp.max_slots,
      lp.rank_requirement,
      lp.roles_needed,
      lp.mic_required,
      lp.scheduled_label,
      lp.scheduled_at,
      lp.expires_at,
      COALESCE(lp.is_instant_now, FALSE) AS is_instant_now,
      COALESCE(lp.join_policy, 'instant') AS join_policy,
      COALESCE(lp.lobby_code, '') AS lobby_code,
      COALESCE(lp.voice_link, '') AS voice_link,
      COALESCE(lp.seat_info, '') AS seat_info,
      lp.note,
      lp.status,
      lp.created_at,
      hu.id AS host_id,
      hu.username AS host_username,
      hu.display_name AS host_display_name,
      hu.avatar_initials AS host_initials,
      hu.avatar_tone AS host_tone,
      COALESCE(hu.lfg_completed_count, 0) AS host_lfg_completed_count,
      GREATEST(40, LEAST(100, ROUND(100 - COALESCE(hu.lfg_noshow_count, 0) * 12 + LEAST(COALESCE(hu.lfg_commend_count, 0), 10) * 0.5)))::int AS host_lfg_trust_pct,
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
              'member_status', COALESCE(lm.member_status, 'joined'),
              'readiness', COALESCE(lm.readiness, 'idle'),
              'join_note', COALESCE(lm.join_note, ''),
              'arrived_at', lm.arrived_at,
              'arrival_distance_meters', lm.arrival_distance_meters,
              'ign_for_game', lga.ign_display,
              'rank_for_game', lga.current_rank,
              'verification_tier', lga.verification_tier,
              'lfg_completed_count', COALESCE(mu.lfg_completed_count, 0),
              'lfg_trust_pct', GREATEST(40, LEAST(100, ROUND(100 - COALESCE(mu.lfg_noshow_count, 0) * 12 + LEAST(COALESCE(mu.lfg_commend_count, 0), 10) * 0.5)))::int
            ) ORDER BY CASE WHEN mu.id = lp.host_id THEN 0 ELSE 1 END, lm.joined_at ASC
          )
          FROM lfg_members lm
          JOIN users mu ON mu.id = lm.user_id
          LEFT JOIN LATERAL (
            SELECT lga.ign_display, lga.current_rank, lga.verification_tier
            FROM linked_game_accounts lga
            WHERE lga.user_id = mu.id AND lga.game_slug = lp.game_slug
            ORDER BY lga.created_at ASC
            LIMIT 1
          ) lga ON TRUE
          WHERE lm.party_id = lp.id AND COALESCE(lm.member_status, 'joined') = 'joined'
        ),
        '[]'::json
      ) AS members,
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
              'join_note', COALESCE(lm.join_note, ''),
              'joined_at', lm.joined_at,
              'ign_for_game', lga.ign_display,
              'rank_for_game', lga.current_rank,
              'verification_tier', lga.verification_tier,
              'lfg_completed_count', COALESCE(mu.lfg_completed_count, 0),
              'lfg_trust_pct', GREATEST(40, LEAST(100, ROUND(100 - COALESCE(mu.lfg_noshow_count, 0) * 12 + LEAST(COALESCE(mu.lfg_commend_count, 0), 10) * 0.5)))::int
            ) ORDER BY lm.joined_at ASC
          )
          FROM lfg_members lm
          JOIN users mu ON mu.id = lm.user_id
          LEFT JOIN LATERAL (
            SELECT lga.ign_display, lga.current_rank, lga.verification_tier
            FROM linked_game_accounts lga
            WHERE lga.user_id = mu.id AND lga.game_slug = lp.game_slug
            ORDER BY lga.created_at ASC
            LIMIT 1
          ) lga ON TRUE
          WHERE lm.party_id = lp.id AND lm.member_status = 'pending'
        ),
        '[]'::json
      ) AS pending_requests,
      (
        SELECT COUNT(*)::int FROM lfg_messages m WHERE m.party_id = lp.id
      ) AS message_count,
      ${myMembershipSelect}
    FROM lfg_parties lp
    JOIN game_catalog gc ON gc.slug = lp.game_slug
    JOIN users hu ON hu.id = lp.host_id
    LEFT JOIN cyber_venues cv ON cv.id = lp.venue_id
    ${whereClause}
    ${orderClause}
    LIMIT 60`,
    params
  );

  return result.rows.map((r) => sanitizePartyForViewer(r as PartyRowRaw, options.viewerUserId));
}

// GET /api/lfg - List LFG Parties (PC & Mobile, Online & Offline LAN at CyberMap Venues)
lfgRouter.get('/', async (req, res) => {
  try {
    const {
      platform,
      gameSlug,
      city,
      mode,
      venueId,
      partyId,
      q,
      onlyOpen,
      mine,
      instantOnly,
      micOnly,
      includeArchived,
      lat,
      lng,
      sort,
      radiusKm,
      userId,
    } = req.query;

    const rawLat = lat !== undefined && lat !== '' ? Number(lat) : req.authUser?.home_lat ?? null;
    const rawLng = lng !== undefined && lng !== '' ? Number(lng) : req.authUser?.home_lng ?? null;
    const viewerUserId = req.authUser?.id || (userId ? String(userId) : null);

    const parties = await queryParties({
      viewerUserId,
      partyId: partyId ? String(partyId) : undefined,
      platform: platform ? String(platform) : undefined,
      gameSlug: gameSlug ? String(gameSlug) : undefined,
      city: city ? String(city) : undefined,
      mode: mode ? String(mode) : undefined,
      venueId: venueId ? String(venueId) : undefined,
      q: q ? String(q) : undefined,
      onlyOpen: onlyOpen === 'true',
      mine: mine === 'true',
      instantOnly: instantOnly === 'true',
      micOnly: micOnly === 'true',
      includeArchived: includeArchived === 'true',
      lat: rawLat !== null && Number.isFinite(rawLat) ? rawLat : null,
      lng: rawLng !== null && Number.isFinite(rawLng) ? rawLng : null,
      sort: sort ? String(sort) : 'nearest',
      radiusKm: radiusKm ? Number(radiusKm) : undefined,
    });

    res.json({ parties });
  } catch (err) {
    console.error('Error listing LFG parties:', err);
    res.status(500).json({ error: 'Không tải được danh sách phòng tìm team.' });
  }
});

// Micro-Social Pulse Feed endpoints (kept above /:id to avoid route collision)
const ALLOWED_POST_TAGS = new Set([
  'review_quan',
  'tim_team',
  'highlight',
  'giai_phong_trao',
]);
const ALLOWED_EXPERIENCE_TAGS = new Set([
  'ping_muot',
  'man_240hz',
  'dieu_hoa_mat',
  'khong_khoi_thuoc',
  'wifi_mobile_on',
  'de_gui_xe',
  'ghe_em',
  'phim_co_ngon',
]);
const ALLOWED_REPORT_REASONS = new Set([
  'spam',
  'fake_seeding',
  'toxic',
  'wrong_info',
  'other',
]);
const MAX_IMAGE_DATA_URL_CHARS = 360_000;
const FEED_RATE_LIMIT_PER_HOUR = 5;

function validateFeedImageUrl(
  raw: unknown
): { ok: true; value: string | null } | { ok: false; error: string } {
  if (raw === undefined || raw === null || raw === '') {
    return { ok: true, value: null };
  }
  if (typeof raw !== 'string') {
    return { ok: false, error: 'Định dạng ảnh đính kèm không hợp lệ.' };
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: true, value: null };
  }
  if (trimmed.startsWith('data:image/')) {
    if (!/^data:image\/(webp|jpeg|jpg|png);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)) {
      return {
        ok: false,
        error: 'Ảnh đính kèm chỉ hỗ trợ định dạng WebP, JPEG hoặc PNG.',
      };
    }
    if (trimmed.length > MAX_IMAGE_DATA_URL_CHARS) {
      return {
        ok: false,
        error: 'Ảnh đính kèm vượt quá dung lượng cho phép (tối đa ~250KB sau khi nén).',
      };
    }
    return { ok: true, value: trimmed };
  }
  if (/^https?:\/\/\S+$/i.test(trimmed) && trimmed.length <= 1000) {
    return { ok: true, value: trimmed };
  }
  return {
    ok: false,
    error: 'URL ảnh không hợp lệ (cần https:// hoặc chọn ảnh trực tiếp từ thiết bị).',
  };
}

function sanitizeExperienceTags(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const unique = new Set<string>();
  for (const item of raw) {
    const code = String(item || '').trim();
    if (ALLOWED_EXPERIENCE_TAGS.has(code)) {
      unique.add(code);
    }
    if (unique.size >= 8) break;
  }
  return [...unique];
}

function hasModeratorPrivilege(req: {
  authUser?: { role_code?: string; permissions?: Record<string, { update?: boolean; delete?: boolean }> };
}): boolean {
  if (!req.authUser) return false;
  if (req.authUser.role_code === 'admin' || req.authUser.role_code === 'manager') {
    return true;
  }
  return Boolean(
    req.authUser.permissions?.social_posts?.delete || req.authUser.permissions?.social_posts?.update
  );
}

async function checkAuthorVerifiedVenueVisit(
  userId: string,
  venueId: string | null
): Promise<boolean> {
  if (!venueId || !UUID_REGEX.test(venueId)) return false;
  const check = await pool.query(
    `SELECT 1 FROM venue_verifications
     WHERE venue_id = $1::uuid AND user_id = $2::uuid AND is_gps_verified = TRUE
     LIMIT 1`,
    [venueId, userId]
  );
  return (check.rowCount ?? 0) > 0;
}

async function queryFeedPosts(options: {
  viewerUserId: string | null;
  postId?: string;
  city?: string;
  tag?: string;
  gameSlug?: string;
  venueId?: string;
  q?: string;
  verifiedOnly?: boolean;
  bookmarkedOnly?: boolean;
  sort?: string;
  limit?: number;
  before?: string;
  offset?: number;
  includeHiddenForOwnerOrAdmin?: boolean;
  lat: number | null;
  lng: number | null;
}) {
  const params: unknown[] = [];
  const conds: string[] = [];

  if (!options.includeHiddenForOwnerOrAdmin) {
    conds.push('COALESCE(sp.is_hidden, FALSE) = FALSE');
  }

  let viewerIdx = 0;
  if (options.viewerUserId && UUID_REGEX.test(options.viewerUserId)) {
    params.push(options.viewerUserId);
    viewerIdx = params.length;
  }

  const hasCoords =
    options.lat !== null &&
    options.lng !== null &&
    Number.isFinite(options.lat) &&
    Number.isFinite(options.lng);

  let distanceSelect = 'NULL::float8 AS venue_distance_meters';
  if (hasCoords) {
    params.push(options.lng, options.lat);
    const lngIdx = params.length - 1;
    const latIdx = params.length;
    distanceSelect = `CASE WHEN cv.location IS NOT NULL THEN ROUND(ST_Distance(cv.location, ST_SetSRID(ST_MakePoint($${lngIdx}::float8, $${latIdx}::float8), 4326)::geography)::numeric, 1)::float8 ELSE NULL END AS venue_distance_meters`;
  }

  if (options.postId) {
    params.push(options.postId);
    conds.push(`sp.id = $${params.length}::uuid`);
  }
  if (options.city && options.city !== 'ALL') {
    params.push(options.city);
    conds.push(`(u.city_code = $${params.length}::varchar OR cv.city_code = $${params.length}::varchar)`);
  }
  if (options.tag && options.tag !== 'ALL' && ALLOWED_POST_TAGS.has(options.tag)) {
    params.push(options.tag);
    conds.push(`sp.post_tag = $${params.length}::varchar`);
  }
  if (options.gameSlug && options.gameSlug !== 'ALL') {
    params.push(options.gameSlug);
    conds.push(`sp.game_slug = $${params.length}::varchar`);
  }
  if (options.venueId && UUID_REGEX.test(options.venueId)) {
    params.push(options.venueId);
    conds.push(`sp.venue_id = $${params.length}::uuid`);
  }
  if (options.q && options.q.trim()) {
    params.push(`%${options.q.trim()}%`);
    const qIdx = params.length;
    conds.push(
      `(sp.content ILIKE $${qIdx}::text OR COALESCE(cv.name, '') ILIKE $${qIdx}::text OR COALESCE(cv.district_name, '') ILIKE $${qIdx}::text OR COALESCE(cv.street_address, '') ILIKE $${qIdx}::text OR u.display_name ILIKE $${qIdx}::text OR u.username ILIKE $${qIdx}::text OR COALESCE(gc.short_name, '') ILIKE $${qIdx}::text OR COALESCE(gc.name, '') ILIKE $${qIdx}::text)`
    );
  }
  if (options.verifiedOnly) {
    conds.push('COALESCE(sp.is_verified_visit, FALSE) = TRUE');
  }
  if (options.bookmarkedOnly) {
    if (!viewerIdx) {
      return { rows: [], hasMore: false, nextCursor: null };
    }
    conds.push(
      `EXISTS (SELECT 1 FROM social_post_bookmarks spb_f WHERE spb_f.post_id = sp.id AND spb_f.user_id = $${viewerIdx}::uuid)`
    );
  }

  const sortMode =
    options.sort === 'helpful' || options.sort === 'verified' ? options.sort : 'newest';

  if (sortMode === 'newest' && options.before) {
    const parts = options.before.split('|');
    const tsRaw = parts[0];
    const idRaw = parts[1];
    const parsedTs = new Date(tsRaw);
    if (!Number.isNaN(parsedTs.getTime())) {
      if (idRaw && UUID_REGEX.test(idRaw)) {
        params.push(parsedTs.toISOString(), idRaw);
        const tsIdx = params.length - 1;
        const idIdx = params.length;
        conds.push(`(sp.created_at, sp.id) < ($${tsIdx}::timestamptz, $${idIdx}::uuid)`);
      } else {
        params.push(parsedTs.toISOString());
        conds.push(`sp.created_at < $${params.length}::timestamptz`);
      }
    }
  }

  const where = conds.length > 0 ? `WHERE ${conds.join(' AND ')}` : '';

  const orderBy =
    sortMode === 'helpful'
      ? 'ORDER BY sp.likes_count DESC, COALESCE(sp.comments_count, 0) DESC, sp.created_at DESC, sp.id DESC'
      : sortMode === 'verified'
        ? 'ORDER BY COALESCE(sp.is_verified_visit, FALSE) DESC, sp.likes_count DESC, sp.created_at DESC, sp.id DESC'
        : 'ORDER BY sp.created_at DESC, sp.id DESC';

  const limit = Math.min(50, Math.max(1, options.limit ?? 15));
  params.push(limit + 1);
  const limitIdx = params.length;

  let offsetClause = '';
  if (sortMode !== 'newest' && options.offset && options.offset > 0) {
    params.push(Math.max(0, options.offset));
    offsetClause = `OFFSET $${params.length}::int`;
  }

  const viewerCols = viewerIdx
    ? `EXISTS (SELECT 1 FROM social_post_likes spl WHERE spl.post_id = sp.id AND spl.user_id = $${viewerIdx}::uuid) AS liked_by_me,
       EXISTS (SELECT 1 FROM social_post_bookmarks spb WHERE spb.post_id = sp.id AND spb.user_id = $${viewerIdx}::uuid) AS bookmarked_by_me,
       (sp.author_id = $${viewerIdx}::uuid) AS is_author`
    : `FALSE AS liked_by_me,
       FALSE AS bookmarked_by_me,
       FALSE AS is_author`;

  const result = await pool.query(
    `SELECT
      sp.id,
      sp.author_id,
      sp.post_tag,
      sp.content,
      sp.rating_stars,
      sp.reported_price_vnd,
      COALESCE(sp.experience_tags, '{}') AS experience_tags,
      sp.image_url,
      sp.linked_party_id,
      COALESCE(sp.is_verified_visit, FALSE) AS is_verified_visit,
      sp.likes_count,
      COALESCE(sp.comments_count, 0) AS comments_count,
      COALESCE(sp.is_hidden, FALSE) AS is_hidden,
      sp.updated_at,
      sp.created_at,
      TO_CHAR(sp.created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS created_at_cursor,
      ${viewerCols},
      u.username AS author_username,
      u.display_name AS author_display_name,
      u.avatar_initials AS author_initials,
      u.avatar_tone AS author_tone,
      u.scout_title AS author_scout_title,
      COALESCE(u.lfg_completed_count, 0) AS author_lfg_completed_count,
      COALESCE(u.lfg_commend_count, 0) AS author_lfg_commend_count,
      sp.game_slug,
      gc.short_name AS game_short_name,
      gc.name AS game_name,
      gc.platform AS game_platform,
      cv.id AS venue_id,
      cv.name AS venue_name,
      cv.district_name AS venue_district,
      cv.city_code AS venue_city,
      cv.verification_status AS venue_verification_status,
      cv.min_price_vnd AS venue_min_price_vnd,
      cv.max_price_vnd AS venue_max_price_vnd,
      CASE WHEN cv.location IS NOT NULL THEN ST_Y(cv.location::geometry)::float8 ELSE NULL END AS venue_lat,
      CASE WHEN cv.location IS NOT NULL THEN ST_X(cv.location::geometry)::float8 ELSE NULL END AS venue_lng,
      ${distanceSelect},
      CASE
        WHEN lp.id IS NOT NULL THEN json_build_object(
          'id', lp.id,
          'title', lp.title,
          'game_slug', lp.game_slug,
          'game_short_name', COALESCE(lpgc.short_name, lp.game_slug),
          'game_platform', COALESCE(lpgc.platform, 'PC'),
          'mode_label', lp.mode_label,
          'max_slots', lp.max_slots,
          'joined_count', COALESCE((
            SELECT COUNT(*)::int FROM lfg_members lm
            WHERE lm.party_id = lp.id AND lm.member_status = 'joined'
          ), 1),
          'status', lp.status,
          'scheduled_label', lp.scheduled_label,
          'is_instant_now', COALESCE(lp.is_instant_now, FALSE)
        )
        ELSE NULL
      END AS linked_party
    FROM social_posts sp
    JOIN users u ON u.id = sp.author_id
    LEFT JOIN game_catalog gc ON gc.slug = sp.game_slug
    LEFT JOIN cyber_venues cv ON cv.id = sp.venue_id
    LEFT JOIN lfg_parties lp ON lp.id = sp.linked_party_id
    LEFT JOIN game_catalog lpgc ON lpgc.slug = lp.game_slug
    ${where}
    ${orderBy}
    LIMIT $${limitIdx}::int
    ${offsetClause}`,
    params
  );

  const hasMore = result.rows.length > limit;
  const rows = hasMore ? result.rows.slice(0, limit) : result.rows;
  const lastRow = rows[rows.length - 1];
  const nextCursor =
    hasMore && sortMode === 'newest' && lastRow
      ? `${lastRow.created_at_cursor}|${lastRow.id}`
      : null;

  return { rows, hasMore, nextCursor };
}

async function queryTopScouts(city?: string) {
  const params: unknown[] = [];
  let cityFilter = '';
  if (city && city !== 'ALL') {
    params.push(city);
    cityFilter = 'AND u.city_code = $1::varchar';
  }
  const result = await pool.query(
    `SELECT
      u.id,
      u.username,
      u.display_name,
      u.avatar_initials,
      u.avatar_tone,
      u.scout_title,
      u.city_code,
      u.district_name,
      COALESCE(vv_agg.verified_checkins, 0)::int AS verified_checkins,
      COALESCE(sp_agg.posts_count, 0)::int AS posts_count,
      COALESCE(sp_agg.likes_received, 0)::int AS likes_received,
      COALESCE(sp_agg.verified_reviews, 0)::int AS verified_reviews
    FROM users u
    LEFT JOIN LATERAL (
      SELECT COUNT(*)::int AS verified_checkins
      FROM venue_verifications vv
      WHERE vv.user_id = u.id AND vv.is_gps_verified = TRUE
    ) vv_agg ON TRUE
    LEFT JOIN LATERAL (
      SELECT
        COUNT(*)::int AS posts_count,
        COALESCE(SUM(sp.likes_count), 0)::int AS likes_received,
        COUNT(*) FILTER (WHERE COALESCE(sp.is_verified_visit, FALSE) = TRUE)::int AS verified_reviews
      FROM social_posts sp
      WHERE sp.author_id = u.id AND COALESCE(sp.is_hidden, FALSE) = FALSE
    ) sp_agg ON TRUE
    WHERE u.is_active = TRUE
      AND (COALESCE(vv_agg.verified_checkins, 0) > 0 OR COALESCE(sp_agg.posts_count, 0) > 0)
      ${cityFilter}
    ORDER BY
      (COALESCE(vv_agg.verified_checkins, 0) * 5 + COALESCE(sp_agg.verified_reviews, 0) * 3 + COALESCE(sp_agg.likes_received, 0) + COALESCE(sp_agg.posts_count, 0) * 2) DESC,
      COALESCE(vv_agg.verified_checkins, 0) DESC,
      u.karma_score DESC,
      u.trust_weight DESC
    LIMIT 3`,
    params
  );
  return result.rows;
}

lfgRouter.get('/feed/posts', async (req, res) => {
  try {
    const city = req.query.city ? String(req.query.city) : undefined;
    const tag = req.query.tag ? String(req.query.tag) : undefined;
    const gameSlug = req.query.gameSlug ? String(req.query.gameSlug) : undefined;
    const venueId = req.query.venueId ? String(req.query.venueId) : undefined;
    const q = req.query.q ? String(req.query.q) : undefined;
    const verifiedOnly =
      req.query.verifiedOnly === 'true' || req.query.verifiedOnly === '1';
    const bookmarkedOnly =
      req.query.bookmarkedOnly === 'true' || req.query.bookmarkedOnly === '1';
    const sort = req.query.sort ? String(req.query.sort) : 'newest';
    const before = req.query.before ? String(req.query.before) : undefined;
    const offset = req.query.offset ? Number(req.query.offset) : 0;
    const limit = req.query.limit ? Number(req.query.limit) : 15;
    const rawLat = req.query.lat ? Number(req.query.lat) : req.authUser?.home_lat ?? null;
    const rawLng = req.query.lng ? Number(req.query.lng) : req.authUser?.home_lng ?? null;
    const viewerUserId = req.authUser?.id || null;

    const [feedRes, topScouts, verifiedVisitsRes] = await Promise.all([
      queryFeedPosts({
        viewerUserId,
        city,
        tag,
        gameSlug,
        venueId,
        q,
        verifiedOnly,
        bookmarkedOnly,
        sort,
        limit,
        before,
        offset,
        lat: rawLat !== null && Number.isFinite(rawLat) ? rawLat : null,
        lng: rawLng !== null && Number.isFinite(rawLng) ? rawLng : null,
      }),
      queryTopScouts(city),
      viewerUserId
        ? pool.query(
            `SELECT DISTINCT venue_id FROM venue_verifications WHERE user_id = $1::uuid AND is_gps_verified = TRUE`,
            [viewerUserId]
          )
        : Promise.resolve({ rows: [] as Array<{ venue_id: string }> }),
    ]);

    res.json({
      posts: feedRes.rows,
      nextCursor: feedRes.nextCursor,
      hasMore: feedRes.hasMore,
      topScouts,
      myVerifiedVenueIds: verifiedVisitsRes.rows.map((r) => r.venue_id),
    });
  } catch (err) {
    console.error('Error fetching feed:', err);
    res.status(500).json({ error: 'Không tải được bảng tin cộng đồng.' });
  }
});

lfgRouter.get('/feed/posts/:id', async (req, res) => {
  try {
    const postId = String(req.params.id);
    if (!UUID_REGEX.test(postId)) {
      res.status(404).json({ error: 'Không tìm thấy bài viết.' });
      return;
    }
    const rawLat = req.query.lat ? Number(req.query.lat) : req.authUser?.home_lat ?? null;
    const rawLng = req.query.lng ? Number(req.query.lng) : req.authUser?.home_lng ?? null;
    const viewerUserId = req.authUser?.id || null;

    const feedRes = await queryFeedPosts({
      viewerUserId,
      postId,
      includeHiddenForOwnerOrAdmin: true,
      limit: 1,
      lat: rawLat !== null && Number.isFinite(rawLat) ? rawLat : null,
      lng: rawLng !== null && Number.isFinite(rawLng) ? rawLng : null,
    });

    const post = feedRes.rows[0];
    if (!post) {
      res.status(404).json({ error: 'Không tìm thấy bài viết.' });
      return;
    }
    if (post.is_hidden && !post.is_author && !hasModeratorPrivilege(req)) {
      res.status(404).json({ error: 'Bài viết không tồn tại hoặc đang bị tạm ẩn.' });
      return;
    }

    res.json({ post });
  } catch (err) {
    console.error('Error fetching single post:', err);
    res.status(500).json({ error: 'Không tải được chi tiết bài viết.' });
  }
});

lfgRouter.post('/feed/posts', async (req, res) => {
  try {
    const effectiveAuthorId = req.authUser?.id;
    if (!effectiveAuthorId) {
      res.status(401).json({ error: 'Vui lòng đăng nhập để đăng bài lên Bảng Tin.' });
      return;
    }

    const {
      gameSlug,
      venueId,
      postTag,
      content,
      ratingStars,
      reportedPriceVnd,
      experienceTags,
      imageUrl,
      linkedPartyId,
    } = req.body;

    const trimmedContent = typeof content === 'string' ? content.trim() : '';
    if (trimmedContent.length < 10 || trimmedContent.length > 1500) {
      res.status(400).json({ error: 'Nội dung bài viết cần từ 10 đến 1.500 ký tự.' });
      return;
    }

    const normalizedTag = postTag ? String(postTag) : 'review_quan';
    if (!ALLOWED_POST_TAGS.has(normalizedTag)) {
      res.status(400).json({ error: 'Loại bài viết không hợp lệ.' });
      return;
    }

    let parsedRating: number | null = null;
    if (ratingStars !== undefined && ratingStars !== null && ratingStars !== '') {
      const n = Number(ratingStars);
      if (!Number.isInteger(n) || n < 1 || n > 5) {
        res.status(400).json({ error: 'Số sao đánh giá phải từ 1 đến 5.' });
        return;
      }
      parsedRating = n;
    }

    let parsedPrice: number | null = null;
    if (
      reportedPriceVnd !== undefined &&
      reportedPriceVnd !== null &&
      reportedPriceVnd !== ''
    ) {
      const p = Math.round(Number(reportedPriceVnd));
      if (!Number.isFinite(p) || p < 0 || p > 500_000) {
        res.status(400).json({ error: 'Giá giờ chơi phải nằm trong khoảng 0 - 500.000đ.' });
        return;
      }
      parsedPrice = p;
    }

    const imgCheck = validateFeedImageUrl(imageUrl);
    if (!imgCheck.ok) {
      res.status(400).json({ error: imgCheck.error });
      return;
    }

    let normalizedVenueId: string | null = null;
    if (venueId) {
      const vStr = String(venueId);
      if (!UUID_REGEX.test(vStr)) {
        res.status(400).json({ error: 'Quán nét được chọn không hợp lệ.' });
        return;
      }
      const venueExists = await pool.query(
        `SELECT 1 FROM cyber_venues WHERE id = $1::uuid LIMIT 1`,
        [vStr]
      );
      if ((venueExists.rowCount ?? 0) === 0) {
        res.status(400).json({ error: 'Không tìm thấy quán nét đã chọn.' });
        return;
      }
      normalizedVenueId = vStr;
    }

    let normalizedPartyId: string | null = null;
    if (linkedPartyId) {
      const pStr = String(linkedPartyId);
      if (!UUID_REGEX.test(pStr)) {
        res.status(400).json({ error: 'Phòng LFG đính kèm không hợp lệ.' });
        return;
      }
      const partyExists = await pool.query(
        `SELECT 1 FROM lfg_parties WHERE id = $1::uuid LIMIT 1`,
        [pStr]
      );
      if ((partyExists.rowCount ?? 0) === 0) {
        res.status(400).json({ error: 'Không tìm thấy phòng LFG đính kèm.' });
        return;
      }
      normalizedPartyId = pStr;
    }

    let normalizedGameSlug: string | null = null;
    if (gameSlug) {
      const gStr = String(gameSlug).trim();
      const gameExists = await pool.query(
        `SELECT slug FROM game_catalog WHERE slug = $1::varchar LIMIT 1`,
        [gStr]
      );
      if ((gameExists.rowCount ?? 0) === 0) {
        res.status(400).json({ error: 'Tựa game được chọn không tồn tại.' });
        return;
      }
      normalizedGameSlug = gStr;
    }

    // Anti-spam rate limit: max 5 posts per hour per account
    const rateRes = await pool.query(
      `SELECT COUNT(*)::int AS cnt
       FROM social_posts
       WHERE author_id = $1::uuid AND created_at > NOW() - INTERVAL '1 hour'`,
      [effectiveAuthorId]
    );
    if ((rateRes.rows[0]?.cnt ?? 0) >= FEED_RATE_LIMIT_PER_HOUR) {
      res.status(429).json({
        error: `Bạn đã đăng tối đa ${FEED_RATE_LIMIT_PER_HOUR} bài trong 1 giờ qua. Vui lòng thử lại sau.`,
      });
      return;
    }

    const cleanTags = sanitizeExperienceTags(experienceTags);
    const isVerifiedVisit = await checkAuthorVerifiedVenueVisit(
      effectiveAuthorId,
      normalizedVenueId
    );

    const insertRes = await pool.query(
      `INSERT INTO social_posts (
         author_id, game_slug, venue_id, post_tag, content,
         rating_stars, reported_price_vnd, experience_tags,
         image_url, linked_party_id, is_verified_visit
       )
       VALUES ($1::uuid, $2::varchar, $3::uuid, $4::varchar, $5::text, $6::smallint, $7::int, $8::text[], $9::text, $10::uuid, $11::boolean)
       RETURNING id`,
      [
        effectiveAuthorId,
        normalizedGameSlug,
        normalizedVenueId,
        normalizedTag,
        trimmedContent,
        parsedRating,
        parsedPrice,
        cleanTags,
        imgCheck.value,
        normalizedPartyId,
        isVerifiedVisit,
      ]
    );

    const newPostId = insertRes.rows[0].id;
    const hydrated = await queryFeedPosts({
      viewerUserId: effectiveAuthorId,
      postId: newPostId,
      includeHiddenForOwnerOrAdmin: true,
      limit: 1,
      lat: req.authUser?.home_lat ?? null,
      lng: req.authUser?.home_lng ?? null,
    });

    res.status(201).json({
      postId: newPostId,
      post: hydrated.rows[0] ?? null,
    });
  } catch (err) {
    console.error('Error creating post:', err);
    res.status(500).json({ error: 'Không đăng được bài viết.' });
  }
});

lfgRouter.patch('/feed/posts/:id', async (req, res) => {
  try {
    if (!req.authUser) {
      res.status(401).json({ error: 'Vui lòng đăng nhập để chỉnh sửa bài viết.' });
      return;
    }
    const postId = String(req.params.id);
    if (!UUID_REGEX.test(postId)) {
      res.status(404).json({ error: 'Không tìm thấy bài viết.' });
      return;
    }

    const existing = await pool.query(
      `SELECT id, author_id, post_tag, game_slug, venue_id, content, rating_stars,
              reported_price_vnd, experience_tags, image_url, linked_party_id
       FROM social_posts
       WHERE id = $1::uuid`,
      [postId]
    );
    if ((existing.rowCount ?? 0) === 0) {
      res.status(404).json({ error: 'Không tìm thấy bài viết.' });
      return;
    }
    const prev = existing.rows[0];
    const isAdmin = hasModeratorPrivilege(req);
    if (prev.author_id !== req.authUser.id && !isAdmin) {
      res.status(403).json({ error: 'Bạn chỉ có thể chỉnh sửa bài viết của chính mình.' });
      return;
    }

    const body = req.body ?? {};
    const nextContent =
      body.content !== undefined ? String(body.content).trim() : String(prev.content);
    if (nextContent.length < 10 || nextContent.length > 1500) {
      res.status(400).json({ error: 'Nội dung bài viết cần từ 10 đến 1.500 ký tự.' });
      return;
    }

    const nextTag = body.postTag !== undefined ? String(body.postTag) : String(prev.post_tag);
    if (!ALLOWED_POST_TAGS.has(nextTag)) {
      res.status(400).json({ error: 'Loại bài viết không hợp lệ.' });
      return;
    }

    let nextRating: number | null = prev.rating_stars;
    if (body.ratingStars !== undefined) {
      if (body.ratingStars === null || body.ratingStars === '') {
        nextRating = null;
      } else {
        const n = Number(body.ratingStars);
        if (!Number.isInteger(n) || n < 1 || n > 5) {
          res.status(400).json({ error: 'Số sao đánh giá phải từ 1 đến 5.' });
          return;
        }
        nextRating = n;
      }
    }

    let nextPrice: number | null = prev.reported_price_vnd;
    if (body.reportedPriceVnd !== undefined) {
      if (body.reportedPriceVnd === null || body.reportedPriceVnd === '') {
        nextPrice = null;
      } else {
        const p = Math.round(Number(body.reportedPriceVnd));
        if (!Number.isFinite(p) || p < 0 || p > 500_000) {
          res.status(400).json({ error: 'Giá giờ chơi phải nằm trong khoảng 0 - 500.000đ.' });
          return;
        }
        nextPrice = p;
      }
    }

    let nextImageUrl: string | null = prev.image_url;
    if (body.imageUrl !== undefined) {
      const imgCheck = validateFeedImageUrl(body.imageUrl);
      if (!imgCheck.ok) {
        res.status(400).json({ error: imgCheck.error });
        return;
      }
      nextImageUrl = imgCheck.value;
    }

    let nextVenueId: string | null = prev.venue_id;
    if (body.venueId !== undefined) {
      if (!body.venueId) {
        nextVenueId = null;
      } else if (!UUID_REGEX.test(String(body.venueId))) {
        res.status(400).json({ error: 'Quán nét được chọn không hợp lệ.' });
        return;
      } else {
        nextVenueId = String(body.venueId);
      }
    }

    let nextGameSlug: string | null = prev.game_slug;
    if (body.gameSlug !== undefined) {
      nextGameSlug = body.gameSlug ? String(body.gameSlug).trim() : null;
    }

    let nextLinkedPartyId: string | null = prev.linked_party_id;
    if (body.linkedPartyId !== undefined) {
      if (!body.linkedPartyId) {
        nextLinkedPartyId = null;
      } else if (!UUID_REGEX.test(String(body.linkedPartyId))) {
        res.status(400).json({ error: 'Phòng LFG đính kèm không hợp lệ.' });
        return;
      } else {
        nextLinkedPartyId = String(body.linkedPartyId);
      }
    }

    const nextExpTags =
      body.experienceTags !== undefined
        ? sanitizeExperienceTags(body.experienceTags)
        : prev.experience_tags || [];
    const nextVerifiedVisit = await checkAuthorVerifiedVenueVisit(prev.author_id, nextVenueId);

    await pool.query(
      `UPDATE social_posts
       SET post_tag = $2::varchar,
           game_slug = $3::varchar,
           venue_id = $4::uuid,
           content = $5::text,
           rating_stars = $6::smallint,
           reported_price_vnd = $7::int,
           experience_tags = $8::text[],
           image_url = $9::text,
           linked_party_id = $10::uuid,
           is_verified_visit = $11::boolean,
           updated_at = NOW()
       WHERE id = $1::uuid`,
      [
        postId,
        nextTag,
        nextGameSlug,
        nextVenueId,
        nextContent,
        nextRating,
        nextPrice,
        nextExpTags,
        nextImageUrl,
        nextLinkedPartyId,
        nextVerifiedVisit,
      ]
    );

    if (prev.author_id !== req.authUser.id && isAdmin) {
      await recordAuditLog({
        actorUserId: req.authUser.id,
        actorUsername: req.authUser.username,
        action: 'EDIT_SOCIAL_POST',
        featureCode: 'social_posts',
        targetId: postId,
        requestId: req.requestId,
      });
    }

    const hydrated = await queryFeedPosts({
      viewerUserId: req.authUser.id,
      postId,
      includeHiddenForOwnerOrAdmin: true,
      limit: 1,
      lat: req.authUser.home_lat ?? null,
      lng: req.authUser.home_lng ?? null,
    });

    res.json({ post: hydrated.rows[0] ?? null });
  } catch (err) {
    console.error('Error updating post:', err);
    res.status(500).json({ error: 'Không thể cập nhật bài viết.' });
  }
});

lfgRouter.delete('/feed/posts/:id', async (req, res) => {
  try {
    if (!req.authUser) {
      res.status(401).json({ error: 'Vui lòng đăng nhập để xóa bài viết.' });
      return;
    }
    const postId = String(req.params.id);
    if (!UUID_REGEX.test(postId)) {
      res.status(404).json({ error: 'Không tìm thấy bài viết.' });
      return;
    }

    const existing = await pool.query(
      `SELECT id, author_id FROM social_posts WHERE id = $1::uuid`,
      [postId]
    );
    if ((existing.rowCount ?? 0) === 0) {
      res.status(404).json({ error: 'Không tìm thấy bài viết.' });
      return;
    }
    const isAdmin = hasModeratorPrivilege(req);
    if (existing.rows[0].author_id !== req.authUser.id && !isAdmin) {
      res.status(403).json({ error: 'Bạn chỉ có thể xóa bài viết của chính mình.' });
      return;
    }

    await pool.query(`DELETE FROM social_posts WHERE id = $1::uuid`, [postId]);

    if (existing.rows[0].author_id !== req.authUser.id && isAdmin) {
      await recordAuditLog({
        actorUserId: req.authUser.id,
        actorUsername: req.authUser.username,
        action: 'DELETE_SOCIAL_POST',
        featureCode: 'social_posts',
        targetId: postId,
        requestId: req.requestId,
      });
    }

    res.json({ deleted: true, id: postId });
  } catch (err) {
    console.error('Error deleting post:', err);
    res.status(500).json({ error: 'Không thể xóa bài viết.' });
  }
});

lfgRouter.post('/feed/posts/:id/like', async (req, res) => {
  const client = await pool.connect();
  try {
    if (!req.authUser) {
      res.status(401).json({ error: 'Vui lòng đăng nhập để thả tim Hữu ích.' });
      return;
    }
    const postId = String(req.params.id);
    if (!UUID_REGEX.test(postId)) {
      res.status(404).json({ error: 'Không tìm thấy bài viết.' });
      return;
    }

    await client.query('BEGIN');
    const postCheck = await client.query(
      `SELECT id FROM social_posts WHERE id = $1::uuid`,
      [postId]
    );
    if ((postCheck.rowCount ?? 0) === 0) {
      await client.query('ROLLBACK');
      res.status(404).json({ error: 'Không tìm thấy bài viết.' });
      return;
    }

    const deleted = await client.query(
      `DELETE FROM social_post_likes WHERE post_id = $1::uuid AND user_id = $2::uuid RETURNING post_id`,
      [postId, req.authUser.id]
    );
    let liked = false;
    if ((deleted.rowCount ?? 0) === 0) {
      await client.query(
        `INSERT INTO social_post_likes (post_id, user_id) VALUES ($1::uuid, $2::uuid) ON CONFLICT DO NOTHING`,
        [postId, req.authUser.id]
      );
      liked = true;
    }

    const countRes = await client.query(
      `UPDATE social_posts
       SET likes_count = (SELECT COUNT(*)::int FROM social_post_likes WHERE post_id = $1::uuid)
       WHERE id = $1::uuid
       RETURNING likes_count`,
      [postId]
    );
    await client.query('COMMIT');

    res.json({
      liked,
      likesCount: countRes.rows[0]?.likes_count ?? 0,
    });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Error toggling like:', err);
    res.status(500).json({ error: 'Không thể cập nhật lượt Hữu ích.' });
  } finally {
    client.release();
  }
});

lfgRouter.post('/feed/posts/:id/bookmark', async (req, res) => {
  try {
    if (!req.authUser) {
      res.status(401).json({ error: 'Vui lòng đăng nhập để lưu bài viết.' });
      return;
    }
    const postId = String(req.params.id);
    if (!UUID_REGEX.test(postId)) {
      res.status(404).json({ error: 'Không tìm thấy bài viết.' });
      return;
    }

    const exists = await pool.query(`SELECT id FROM social_posts WHERE id = $1::uuid`, [postId]);
    if ((exists.rowCount ?? 0) === 0) {
      res.status(404).json({ error: 'Không tìm thấy bài viết.' });
      return;
    }

    const deleted = await pool.query(
      `DELETE FROM social_post_bookmarks WHERE post_id = $1::uuid AND user_id = $2::uuid RETURNING post_id`,
      [postId, req.authUser.id]
    );
    let bookmarked = false;
    if ((deleted.rowCount ?? 0) === 0) {
      await pool.query(
        `INSERT INTO social_post_bookmarks (post_id, user_id) VALUES ($1::uuid, $2::uuid) ON CONFLICT DO NOTHING`,
        [postId, req.authUser.id]
      );
      bookmarked = true;
    }

    res.json({ bookmarked });
  } catch (err) {
    console.error('Error toggling bookmark:', err);
    res.status(500).json({ error: 'Không thể lưu/bỏ lưu bài viết.' });
  }
});

lfgRouter.get('/feed/posts/:id/comments', async (req, res) => {
  try {
    const postId = String(req.params.id);
    if (!UUID_REGEX.test(postId)) {
      res.status(404).json({ error: 'Không tìm thấy bài viết.' });
      return;
    }

    const postRes = await pool.query(
      `SELECT id, author_id, venue_id FROM social_posts WHERE id = $1::uuid`,
      [postId]
    );
    if ((postRes.rowCount ?? 0) === 0) {
      res.status(404).json({ error: 'Không tìm thấy bài viết.' });
      return;
    }

    const viewerId = req.authUser?.id || null;
    const isAdmin = hasModeratorPrivilege(req);
    const postAuthorId = postRes.rows[0].author_id;
    const postVenueId = postRes.rows[0].venue_id;

    const params: unknown[] = [postId, postAuthorId];
    let canDeleteExpr = isAdmin ? 'TRUE' : 'FALSE';
    if (viewerId && !isAdmin) {
      params.push(viewerId);
      const vIdx = params.length;
      canDeleteExpr = `(spc.user_id = $${vIdx}::uuid OR $2::uuid = $${vIdx}::uuid)`;
    }

    let verifiedVisitorExpr = 'FALSE';
    if (postVenueId) {
      params.push(postVenueId);
      verifiedVisitorExpr = `EXISTS (
        SELECT 1 FROM venue_verifications vv
        WHERE vv.venue_id = $${params.length}::uuid
          AND vv.user_id = spc.user_id
          AND vv.is_gps_verified = TRUE
      )`;
    }

    const result = await pool.query(
      `SELECT
        spc.id,
        spc.post_id,
        spc.user_id,
        spc.content,
        spc.created_at,
        u.username AS author_username,
        u.display_name AS author_display_name,
        u.avatar_initials AS author_initials,
        u.avatar_tone AS author_tone,
        u.scout_title AS author_scout_title,
        (spc.user_id = $2::uuid) AS is_post_author,
        ${canDeleteExpr} AS can_delete,
        ${verifiedVisitorExpr} AS is_verified_visitor
      FROM social_post_comments spc
      JOIN users u ON u.id = spc.user_id
      WHERE spc.post_id = $1::uuid AND COALESCE(spc.is_hidden, FALSE) = FALSE
      ORDER BY spc.created_at ASC`,
      params
    );

    res.json({ comments: result.rows });
  } catch (err) {
    console.error('Error fetching post comments:', err);
    res.status(500).json({ error: 'Không tải được bình luận.' });
  }
});

lfgRouter.post('/feed/posts/:id/comments', async (req, res) => {
  const client = await pool.connect();
  try {
    if (!req.authUser) {
      res.status(401).json({ error: 'Vui lòng đăng nhập để bình luận.' });
      return;
    }
    const postId = String(req.params.id);
    if (!UUID_REGEX.test(postId)) {
      res.status(404).json({ error: 'Không tìm thấy bài viết.' });
      return;
    }

    const content = typeof req.body?.content === 'string' ? req.body.content.trim() : '';
    if (content.length < 2 || content.length > 500) {
      res.status(400).json({ error: 'Bình luận cần từ 2 đến 500 ký tự.' });
      return;
    }

    await client.query('BEGIN');
    const postRes = await client.query(
      `SELECT id, author_id, venue_id, is_hidden FROM social_posts WHERE id = $1::uuid`,
      [postId]
    );
    if ((postRes.rowCount ?? 0) === 0 || postRes.rows[0].is_hidden) {
      await client.query('ROLLBACK');
      res.status(404).json({ error: 'Bài viết không tồn tại hoặc đã bị ẩn.' });
      return;
    }

    const insertRes = await client.query(
      `INSERT INTO social_post_comments (post_id, user_id, content)
       VALUES ($1::uuid, $2::uuid, $3::text)
       RETURNING id, post_id, user_id, content, created_at`,
      [postId, req.authUser.id, content]
    );

    const countRes = await client.query(
      `UPDATE social_posts
       SET comments_count = (
         SELECT COUNT(*)::int FROM social_post_comments
         WHERE post_id = $1::uuid AND COALESCE(is_hidden, FALSE) = FALSE
       )
       WHERE id = $1::uuid
       RETURNING comments_count`,
      [postId]
    );

    let isVerifiedVisitor = false;
    if (postRes.rows[0].venue_id) {
      const vvRes = await client.query(
        `SELECT 1 FROM venue_verifications
         WHERE venue_id = $1::uuid AND user_id = $2::uuid AND is_gps_verified = TRUE
         LIMIT 1`,
        [postRes.rows[0].venue_id, req.authUser.id]
      );
      isVerifiedVisitor = (vvRes.rowCount ?? 0) > 0;
    }

    await client.query('COMMIT');

    const row = insertRes.rows[0];
    res.status(201).json({
      comment: {
        ...row,
        author_username: req.authUser.username,
        author_display_name: req.authUser.display_name,
        author_initials: req.authUser.avatar_initials,
        author_tone: req.authUser.avatar_tone,
        author_scout_title: req.authUser.scout_title,
        is_post_author: postRes.rows[0].author_id === req.authUser.id,
        can_delete: true,
        is_verified_visitor: isVerifiedVisitor,
      },
      commentsCount: countRes.rows[0]?.comments_count ?? 0,
    });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Error posting comment:', err);
    res.status(500).json({ error: 'Không gửi được bình luận.' });
  } finally {
    client.release();
  }
});

lfgRouter.delete('/feed/comments/:commentId', async (req, res) => {
  const client = await pool.connect();
  try {
    if (!req.authUser) {
      res.status(401).json({ error: 'Vui lòng đăng nhập để xóa bình luận.' });
      return;
    }
    const commentId = String(req.params.commentId);
    if (!UUID_REGEX.test(commentId)) {
      res.status(404).json({ error: 'Không tìm thấy bình luận.' });
      return;
    }

    await client.query('BEGIN');
    const cRes = await client.query(
      `SELECT spc.id, spc.post_id, spc.user_id, sp.author_id AS post_author_id
       FROM social_post_comments spc
       JOIN social_posts sp ON sp.id = spc.post_id
       WHERE spc.id = $1::uuid`,
      [commentId]
    );
    if ((cRes.rowCount ?? 0) === 0) {
      await client.query('ROLLBACK');
      res.status(404).json({ error: 'Không tìm thấy bình luận.' });
      return;
    }

    const row = cRes.rows[0];
    const isAdmin = hasModeratorPrivilege(req);
    if (row.user_id !== req.authUser.id && row.post_author_id !== req.authUser.id && !isAdmin) {
      await client.query('ROLLBACK');
      res.status(403).json({ error: 'Bạn không có quyền xóa bình luận này.' });
      return;
    }

    await client.query(`DELETE FROM social_post_comments WHERE id = $1::uuid`, [commentId]);
    const countRes = await client.query(
      `UPDATE social_posts
       SET comments_count = (
         SELECT COUNT(*)::int FROM social_post_comments
         WHERE post_id = $1::uuid AND COALESCE(is_hidden, FALSE) = FALSE
       )
       WHERE id = $1::uuid
       RETURNING comments_count`,
      [row.post_id]
    );
    await client.query('COMMIT');

    res.json({
      deleted: true,
      postId: row.post_id,
      commentsCount: countRes.rows[0]?.comments_count ?? 0,
    });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Error deleting comment:', err);
    res.status(500).json({ error: 'Không thể xóa bình luận.' });
  } finally {
    client.release();
  }
});

lfgRouter.post('/feed/posts/:id/report', async (req, res) => {
  const client = await pool.connect();
  try {
    if (!req.authUser) {
      res.status(401).json({ error: 'Vui lòng đăng nhập để báo cáo bài viết vi phạm.' });
      return;
    }
    const postId = String(req.params.id);
    if (!UUID_REGEX.test(postId)) {
      res.status(404).json({ error: 'Không tìm thấy bài viết.' });
      return;
    }

    const reason = req.body?.reason ? String(req.body.reason).trim() : '';
    if (!ALLOWED_REPORT_REASONS.has(reason)) {
      res.status(400).json({ error: 'Lý do báo cáo không hợp lệ.' });
      return;
    }
    const detail =
      typeof req.body?.detail === 'string' ? req.body.detail.trim().slice(0, 300) : '';

    await client.query('BEGIN');
    const postRes = await client.query(
      `SELECT id, author_id FROM social_posts WHERE id = $1::uuid`,
      [postId]
    );
    if ((postRes.rowCount ?? 0) === 0) {
      await client.query('ROLLBACK');
      res.status(404).json({ error: 'Không tìm thấy bài viết.' });
      return;
    }
    if (postRes.rows[0].author_id === req.authUser.id) {
      await client.query('ROLLBACK');
      res.status(400).json({ error: 'Bạn không thể tự báo cáo bài viết của chính mình.' });
      return;
    }

    const ins = await client.query(
      `INSERT INTO social_post_reports (post_id, reporter_id, reason, detail)
       VALUES ($1::uuid, $2::uuid, $3::varchar, $4::text)
       ON CONFLICT (post_id, reporter_id) DO NOTHING
       RETURNING id`,
      [postId, req.authUser.id, reason, detail]
    );
    if ((ins.rowCount ?? 0) === 0) {
      await client.query('ROLLBACK');
      res.status(409).json({ error: 'Bạn đã báo cáo bài viết này trước đó.' });
      return;
    }

    const cntRes = await client.query(
      `SELECT COUNT(*)::int AS report_count
       FROM social_post_reports
       WHERE post_id = $1::uuid AND status != 'dismissed'`,
      [postId]
    );
    const reportCount = cntRes.rows[0]?.report_count ?? 1;
    let autoHidden = false;
    if (reportCount >= 3) {
      await client.query(`UPDATE social_posts SET is_hidden = TRUE WHERE id = $1::uuid`, [postId]);
      autoHidden = true;
    }

    await client.query('COMMIT');
    res.status(201).json({ reported: true, reportCount, autoHidden });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Error reporting post:', err);
    res.status(500).json({ error: 'Không gửi được báo cáo bài viết.' });
  } finally {
    client.release();
  }
});

// GET /api/lfg/:id - Single Party Room Detail
lfgRouter.get('/:id', async (req, res) => {
  try {
    const partyId = String(req.params.id);
    if (!UUID_REGEX.test(partyId)) {
      res.status(404).json({ error: 'Không tìm thấy phòng LFG.' });
      return;
    }

    const rawLat = req.query.lat ? Number(req.query.lat) : req.authUser?.home_lat ?? null;
    const rawLng = req.query.lng ? Number(req.query.lng) : req.authUser?.home_lng ?? null;
    const viewerUserId = req.authUser?.id || (req.query.userId ? String(req.query.userId) : null);

    const rows = await queryParties({
      viewerUserId,
      partyId,
      lat: rawLat !== null && Number.isFinite(rawLat) ? rawLat : null,
      lng: rawLng !== null && Number.isFinite(rawLng) ? rawLng : null,
      includeArchived: true,
    });

    if (rows.length === 0) {
      res.status(404).json({ error: 'Không tìm thấy phòng LFG.' });
      return;
    }

    res.json({ party: rows[0] });
  } catch (err) {
    console.error('Error fetching single LFG party:', err);
    res.status(500).json({ error: 'Không tải được chi tiết phòng tìm team.' });
  }
});

// POST /api/lfg - Create a new LFG Party (15s Quick Create)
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
      scheduledAt,
      isInstantNow,
      joinPolicy,
      lobbyCode,
      voiceLink,
      seatInfo,
      hostRole,
      note,
    } = req.body;

    const effectiveHostId = req.authUser?.id || hostId;

    if (!effectiveHostId || !gameSlug) {
      res.status(400).json({ error: 'Thiếu thông tin người mở phòng hoặc tựa game.' });
      return;
    }

    const parsedSlots = Math.min(10, Math.max(2, Number(maxSlots || 5)));
    const parsedScheduledAt =
      scheduledAt && !Number.isNaN(new Date(String(scheduledAt)).getTime())
        ? new Date(String(scheduledAt))
        : null;
    const instantFlag = Boolean(isInstantNow);
    const expiresAt = computeExpiresAt(parsedScheduledAt, instantFlag);
    const cleanJoinPolicy = joinPolicy === 'approval' ? 'approval' : 'instant';
    const cleanRoles = Array.isArray(rolesNeeded) && rolesNeeded.length > 0
      ? rolesNeeded.map((r) => String(r).trim()).filter(Boolean).slice(0, 6)
      : ['Flex'];

    await client.query('BEGIN');

    // Anti-spam guard: max 3 simultaneous active parties hosted by same user
    const activeHostRes = await client.query(
      `SELECT COUNT(*)::int AS active_cnt
       FROM lfg_parties
       WHERE host_id = $1::uuid
         AND status IN ('open', 'full', 'ready_check', 'in_progress')
         AND (expires_at IS NULL OR expires_at > NOW())`,
      [effectiveHostId]
    );

    if ((activeHostRes.rows[0]?.active_cnt || 0) >= MAX_ACTIVE_HOST_PARTIES) {
      await client.query('ROLLBACK');
      res.status(429).json({
        error: `Bạn đang mở tối đa ${MAX_ACTIVE_HOST_PARTIES} phòng hoạt động cùng lúc. Hãy đóng bớt phòng cũ trước khi mở kèo mới.`,
      });
      return;
    }

    let resolvedTitle = String(title || '').trim();
    if (!resolvedTitle) {
      const gameInfo = await client.query(
        `SELECT short_name FROM game_catalog WHERE slug = $1 LIMIT 1`,
        [gameSlug]
      );
      const shortGame = gameInfo.rows[0]?.short_name || gameSlug;
      resolvedTitle = `${shortGame} (${parsedSlots} người) · ${cleanRoles.slice(0, 2).join(', ')}`;
    }

    const insertRes = await client.query(
      `INSERT INTO lfg_parties (
        host_id, title, game_slug, mode_label, city_code, is_offline_lan, venue_id,
        max_slots, rank_requirement, roles_needed, mic_required,
        scheduled_label, scheduled_at, expires_at, is_instant_now,
        join_policy, lobby_code, voice_link, seat_info, note
      )
      VALUES (
        $1, $2, $3, $4, $5, $6, $7,
        $8, $9, $10, $11,
        $12, $13, $14, $15,
        $16, $17, $18, $19, $20
      )
      RETURNING id`,
      [
        effectiveHostId,
        resolvedTitle.slice(0, 140),
        gameSlug,
        String(modeLabel || (isOfflineLan ? 'Offline Quán Nét' : 'Ranked Online')).trim(),
        cityCode || req.authUser?.city_code || 'HN',
        Boolean(isOfflineLan),
        isOfflineLan && venueId ? venueId : null,
        parsedSlots,
        String(rankRequirement || 'Mọi bậc rank').trim().slice(0, 64),
        cleanRoles,
        Boolean(micRequired ?? true),
        String(scheduledLabel || (instantFlag ? 'Chiến ngay (trong 15p)' : 'Tối nay 20:30')).trim().slice(0, 80),
        parsedScheduledAt ? parsedScheduledAt.toISOString() : null,
        expiresAt.toISOString(),
        instantFlag,
        cleanJoinPolicy,
        String(lobbyCode || '').trim().slice(0, 80),
        String(voiceLink || '').trim().slice(0, 255),
        String(seatInfo || '').trim().slice(0, 120),
        String(note || '').trim(),
      ]
    );

    const partyId = insertRes.rows[0].id;

    await client.query(
      `INSERT INTO lfg_members (party_id, user_id, selected_role, member_status, readiness)
       VALUES ($1, $2, $3, 'joined', 'ready')`,
      [partyId, effectiveHostId, String(hostRole || 'Host / Flex').slice(0, 64)]
    );

    await client.query(
      `INSERT INTO lfg_messages (party_id, user_id, message_type, content)
       VALUES ($1, $2, 'system', $3)`,
      [
        partyId,
        effectiveHostId,
        isOfflineLan
          ? 'Đã mở phòng hẹn Offline! Đồng đội vào phòng bấm Sẵn sàng hoặc Điểm danh GPS khi tới quán nhé.'
          : 'Đã mở phòng tìm đồng đội Online! Vào phòng để xem Mã phòng, copy IGN và chiến ngay.',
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

// PATCH /api/lfg/:id - Host updates seat info, lobby code, voice link, or party lifecycle status
lfgRouter.patch('/:id', async (req, res) => {
  const client = await pool.connect();
  try {
    const partyId = String(req.params.id);
    if (!UUID_REGEX.test(partyId)) {
      res.status(404).json({ error: 'Không tìm thấy phòng LFG.' });
      return;
    }

    const effectiveUserId = req.authUser?.id || req.body?.userId;
    if (!effectiveUserId) {
      res.status(401).json({ error: 'Vui lòng đăng nhập để chỉnh sửa phòng.' });
      return;
    }

    const { status, seatInfo, lobbyCode, voiceLink, scheduledLabel, note, joinPolicy, rolesNeeded } =
      req.body;

    await client.query('BEGIN');

    const existingRes = await client.query(
      `SELECT id, host_id, status, seat_info, lobby_code, voice_link, scheduled_label, note, join_policy, roles_needed
       FROM lfg_parties
       WHERE id = $1::uuid
       FOR UPDATE`,
      [partyId]
    );

    if (existingRes.rowCount === 0) {
      await client.query('ROLLBACK');
      res.status(404).json({ error: 'Không tìm thấy phòng LFG.' });
      return;
    }

    const existing = existingRes.rows[0];
    const isAdmin = req.authUser?.role_code === 'super_admin';
    if (existing.host_id !== effectiveUserId && !isAdmin) {
      await client.query('ROLLBACK');
      res.status(403).json({ error: 'Chỉ chủ phòng mới có quyền cập nhật cài đặt phòng này.' });
      return;
    }

    const allowedStatuses = ['open', 'full', 'ready_check', 'in_progress', 'completed', 'cancelled', 'closed'];
    const nextStatus = status && allowedStatuses.includes(status) ? status : existing.status;
    const nextSeatInfo = seatInfo !== undefined ? String(seatInfo).trim().slice(0, 120) : existing.seat_info;
    const nextLobbyCode = lobbyCode !== undefined ? String(lobbyCode).trim().slice(0, 80) : existing.lobby_code;
    const nextVoiceLink = voiceLink !== undefined ? String(voiceLink).trim().slice(0, 255) : existing.voice_link;
    const nextScheduledLabel =
      scheduledLabel !== undefined ? String(scheduledLabel).trim().slice(0, 80) : existing.scheduled_label;
    const nextNote = note !== undefined ? String(note).trim() : existing.note;
    const nextJoinPolicy =
      joinPolicy === 'approval' || joinPolicy === 'instant' ? joinPolicy : existing.join_policy;
    const nextRoles =
      Array.isArray(rolesNeeded) && rolesNeeded.length > 0
        ? rolesNeeded.map((r) => String(r).trim()).filter(Boolean).slice(0, 6)
        : existing.roles_needed;

    await client.query(
      `UPDATE lfg_parties
       SET status = $2,
           seat_info = $3,
           lobby_code = $4,
           voice_link = $5,
           scheduled_label = $6,
           note = $7,
           join_policy = $8,
           roles_needed = $9
       WHERE id = $1::uuid`,
      [
        partyId,
        nextStatus,
        nextSeatInfo,
        nextLobbyCode,
        nextVoiceLink,
        nextScheduledLabel,
        nextNote,
        nextJoinPolicy,
        nextRoles,
      ]
    );

    // Reward completed party counts once upon transitioning into 'completed'
    if (nextStatus === 'completed' && existing.status !== 'completed') {
      await client.query(
        `UPDATE users u
         SET lfg_completed_count = COALESCE(u.lfg_completed_count, 0) + 1
         FROM lfg_members lm
         WHERE lm.party_id = $1::uuid
           AND lm.user_id = u.id
           AND COALESCE(lm.member_status, 'joined') = 'joined'`,
        [partyId]
      );
    }

    const sysLogs: Array<{ type: 'system' | 'seat_update'; msg: string }> = [];
    if (seatInfo !== undefined && nextSeatInfo !== existing.seat_info && nextSeatInfo) {
      sysLogs.push({
        type: 'seat_update',
        msg: `Chủ phòng cập nhật vị trí máy ngồi: "${nextSeatInfo}"`,
      });
    }
    if (lobbyCode !== undefined && nextLobbyCode !== existing.lobby_code && nextLobbyCode) {
      sysLogs.push({
        type: 'seat_update',
        msg: `Chủ phòng đã cập nhật Mã Phòng Game: "${nextLobbyCode}"`,
      });
    }
    if (status && nextStatus !== existing.status) {
      const statusTextMap: Record<string, string> = {
        ready_check: 'Chủ phòng đã bật Điểm danh Sẵn Sàng (Ready Check)! Anh em xác nhận trạng thái nhé.',
        in_progress: 'Đội hình đã vào trận / đang chiến tại điểm hẹn!',
        completed: 'Kèo đã hoàn thành! Hãy đánh giá uy tín cho đồng đội nhé.',
        cancelled: 'Chủ phòng đã hủy phòng hẹn này.',
        open: 'Phòng đã mở lại tuyển thành viên.',
      };
      if (statusTextMap[nextStatus]) {
        sysLogs.push({ type: 'system', msg: statusTextMap[nextStatus] });
      }
    }

    for (const log of sysLogs) {
      await client.query(
        `INSERT INTO lfg_messages (party_id, user_id, message_type, content)
         VALUES ($1::uuid, $2::uuid, $3, $4)`,
        [partyId, effectiveUserId, log.type, log.msg]
      );
    }

    await client.query('COMMIT');
    res.json({ ok: true, status: nextStatus });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Error updating LFG party:', err);
    res.status(500).json({ error: 'Không thể cập nhật thông tin phòng LFG.' });
  } finally {
    client.release();
  }
});

// POST /api/lfg/:id/join - Join LFG Party, request approval, change role, or quick-link IGN
lfgRouter.post('/:id/join', async (req, res) => {
  const client = await pool.connect();
  try {
    const partyId = String(req.params.id);
    if (!UUID_REGEX.test(partyId)) {
      res.status(404).json({ error: 'Không tìm thấy phòng LFG.' });
      return;
    }

    const { userId, selectedRole, joinNote, quickIgn, quickRank, confirmOverlap } = req.body;
    const effectiveUserId = req.authUser?.id || userId;

    if (!effectiveUserId) {
      res.status(400).json({ error: 'Thiếu thông tin người tham gia.' });
      return;
    }

    const cleanRole = String(selectedRole || 'Flex').trim().slice(0, 64) || 'Flex';
    const cleanJoinNote = String(joinNote || '').trim().slice(0, 160);

    await client.query('BEGIN');

    const partyRes = await client.query(
      `SELECT lp.id, lp.title, lp.game_slug, lp.max_slots, lp.status, lp.is_offline_lan,
              lp.scheduled_at, COALESCE(lp.join_policy, 'instant') AS join_policy,
              u.display_name AS actor_name, u.username AS actor_username,
              (SELECT COUNT(*)::int FROM lfg_members lm WHERE lm.party_id = lp.id AND COALESCE(lm.member_status, 'joined') = 'joined') AS current_count
       FROM lfg_parties lp
       JOIN users u ON u.id = $2::uuid
       WHERE lp.id = $1::uuid
       FOR UPDATE OF lp`,
      [partyId, effectiveUserId]
    );

    if (partyRes.rowCount === 0) {
      await client.query('ROLLBACK');
      res.status(404).json({ error: 'Không tìm thấy phòng LFG.' });
      return;
    }

    const party = partyRes.rows[0];

    if (['completed', 'expired', 'cancelled', 'closed'].includes(party.status)) {
      await client.query('ROLLBACK');
      res.status(409).json({ error: 'Phòng kèo này đã kết thúc hoặc bị hủy.' });
      return;
    }

    // Optional quick-link IGN straight from join modal
    let linkedQuickAccount = false;
    if (quickIgn && String(quickIgn).trim()) {
      const cleanIgn = String(quickIgn).trim().slice(0, 80);
      await client.query(
        `INSERT INTO linked_game_accounts (
          user_id, game_slug, ign_display, account_uid, verification_tier, current_rank, main_role
        )
        VALUES ($1::uuid, $2, $3, '', 'self_declared', $4, $5)
        ON CONFLICT (user_id, game_slug, ign_display) DO UPDATE SET
          main_role = EXCLUDED.main_role`,
        [
          effectiveUserId,
          party.game_slug,
          cleanIgn,
          String(quickRank || 'Đang leo rank').trim() || 'Đang leo rank',
          cleanRole,
        ]
      );
      linkedQuickAccount = true;
    }

    const existingMemberRes = await client.query(
      `SELECT COALESCE(member_status, 'joined') AS member_status, selected_role
       FROM lfg_members
       WHERE party_id = $1::uuid AND user_id = $2::uuid`,
      [partyId, effectiveUserId]
    );

    const existingMember = existingMemberRes.rows[0];
    if (existingMember?.member_status === 'joined') {
      // Allow switching role cleanly
      if (cleanRole !== existingMember.selected_role) {
        await client.query(
          `UPDATE lfg_members SET selected_role = $3 WHERE party_id = $1::uuid AND user_id = $2::uuid`,
          [partyId, effectiveUserId, cleanRole]
        );
        await client.query(
          `INSERT INTO lfg_messages (party_id, user_id, message_type, content)
           VALUES ($1::uuid, $2::uuid, 'system', $3)`,
          [partyId, effectiveUserId, `${party.actor_name} (@${party.actor_username}) vừa đổi vị trí sang "${cleanRole}".`]
        );
      }
      await client.query('COMMIT');
      res.json({
        joined: true,
        alreadyMember: true,
        roleUpdated: cleanRole !== existingMember.selected_role,
        linkedQuickAccount,
      });
      return;
    }

    // Check overlap warning if joining another offline party within +/- 60 mins
    if (party.is_offline_lan && party.scheduled_at && !confirmOverlap) {
      const overlapRes = await client.query(
        `SELECT lp2.id, lp2.title, lp2.scheduled_label
         FROM lfg_members lm2
         JOIN lfg_parties lp2 ON lp2.id = lm2.party_id
         WHERE lm2.user_id = $1::uuid
           AND lm2.party_id <> $2::uuid
           AND COALESCE(lm2.member_status, 'joined') = 'joined'
           AND lp2.is_offline_lan = TRUE
           AND lp2.scheduled_at IS NOT NULL
           AND lp2.status IN ('open', 'full', 'ready_check', 'in_progress')
           AND ABS(EXTRACT(EPOCH FROM (lp2.scheduled_at - $3::timestamptz))) <= 3600
         LIMIT 1`,
        [effectiveUserId, partyId, party.scheduled_at]
      );
      if (overlapRes.rowCount && overlapRes.rowCount > 0) {
        await client.query('ROLLBACK');
        const conflict = overlapRes.rows[0];
        res.status(409).json({
          errorCode: 'TIME_CONFLICT',
          conflictingPartyTitle: conflict.title,
          conflictingScheduledLabel: conflict.scheduled_label,
          error: `Bạn đang tham gia kèo Offline "${conflict.title}" (${conflict.scheduled_label}) trùng khung giờ này.`,
        });
        return;
      }
    }

    if (party.join_policy === 'approval') {
      await client.query(
        `INSERT INTO lfg_members (party_id, user_id, selected_role, member_status, readiness, join_note)
         VALUES ($1::uuid, $2::uuid, $3, 'pending', 'idle', $4)
         ON CONFLICT (party_id, user_id) DO UPDATE SET
           selected_role = EXCLUDED.selected_role,
           member_status = 'pending',
           join_note = EXCLUDED.join_note,
           joined_at = NOW()`,
        [partyId, effectiveUserId, cleanRole, cleanJoinNote]
      );
      await client.query(
        `INSERT INTO lfg_messages (party_id, user_id, message_type, content)
         VALUES ($1::uuid, $2::uuid, 'system', $3)`,
        [
          partyId,
          effectiveUserId,
          `${party.actor_name} (@${party.actor_username}) vừa gửi đơn xin vào vị trí ${cleanRole}${cleanJoinNote ? `: "${cleanJoinNote}"` : ''}.`,
        ]
      );
      await client.query('COMMIT');
      res.json({ joined: false, pendingApproval: true, linkedQuickAccount });
      return;
    }

    if (party.current_count >= party.max_slots) {
      await client.query('ROLLBACK');
      res.status(409).json({ error: 'Phòng này đã đủ thành viên!' });
      return;
    }

    await client.query(
      `INSERT INTO lfg_members (party_id, user_id, selected_role, member_status, readiness, join_note)
       VALUES ($1::uuid, $2::uuid, $3, 'joined', 'ready', $4)
       ON CONFLICT (party_id, user_id) DO UPDATE SET
         selected_role = EXCLUDED.selected_role,
         member_status = 'joined',
         readiness = 'ready',
         join_note = EXCLUDED.join_note,
         joined_at = NOW()`,
      [partyId, effectiveUserId, cleanRole, cleanJoinNote]
    );

    if (party.current_count + 1 >= party.max_slots && party.status === 'open') {
      await client.query(
        `UPDATE lfg_parties SET status = 'full' WHERE id = $1::uuid`,
        [partyId]
      );
    }

    await client.query(
      `INSERT INTO lfg_messages (party_id, user_id, message_type, content)
       VALUES ($1::uuid, $2::uuid, 'system', $3)`,
      [
        partyId,
        effectiveUserId,
        `${party.actor_name} (@${party.actor_username}) đã vào team ở vị trí ${cleanRole}!`,
      ]
    );

    await client.query('COMMIT');
    res.json({ joined: true, pendingApproval: false, linkedQuickAccount });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Error joining LFG party:', err);
    res.status(500).json({ error: 'Không thể tham gia phòng.' });
  } finally {
    client.release();
  }
});

// DELETE /api/lfg/:id/leave - Leave party (with auto host transfer or auto reopen slot)
lfgRouter.delete('/:id/leave', async (req, res) => {
  const client = await pool.connect();
  try {
    const partyId = String(req.params.id);
    if (!UUID_REGEX.test(partyId)) {
      res.status(404).json({ error: 'Không tìm thấy phòng LFG.' });
      return;
    }

    const effectiveUserId = req.authUser?.id || (req.body?.userId ? String(req.body.userId) : '');
    if (!effectiveUserId) {
      res.status(401).json({ error: 'Vui lòng đăng nhập để rời phòng.' });
      return;
    }

    await client.query('BEGIN');

    const partyRes = await client.query(
      `SELECT lp.id, lp.host_id, lp.max_slots, lp.status, u.display_name AS actor_name, u.username AS actor_username
       FROM lfg_parties lp
       JOIN users u ON u.id = $2::uuid
       WHERE lp.id = $1::uuid
       FOR UPDATE OF lp`,
      [partyId, effectiveUserId]
    );

    if (partyRes.rowCount === 0) {
      await client.query('ROLLBACK');
      res.status(404).json({ error: 'Không tìm thấy phòng LFG.' });
      return;
    }

    const party = partyRes.rows[0];
    const delRes = await client.query(
      `DELETE FROM lfg_members
       WHERE party_id = $1::uuid AND user_id = $2::uuid
       RETURNING COALESCE(member_status, 'joined') AS member_status`,
      [partyId, effectiveUserId]
    );

    if (delRes.rowCount === 0) {
      await client.query('ROLLBACK');
      res.json({ left: true, wasMember: false });
      return;
    }

    const remainingRes = await client.query(
      `SELECT lm.user_id, u.display_name, u.username
       FROM lfg_members lm
       JOIN users u ON u.id = lm.user_id
       WHERE lm.party_id = $1::uuid AND COALESCE(lm.member_status, 'joined') = 'joined'
       ORDER BY lm.joined_at ASC`,
      [partyId]
    );

    const remainingCount = remainingRes.rowCount ?? 0;

    if (remainingCount === 0) {
      await client.query(
        `UPDATE lfg_parties SET status = 'cancelled' WHERE id = $1::uuid`,
        [partyId]
      );
    } else {
      if (party.host_id === effectiveUserId && remainingRes.rows[0]) {
        const nextHost = remainingRes.rows[0];
        await client.query(
          `UPDATE lfg_parties SET host_id = $2::uuid WHERE id = $1::uuid`,
          [partyId, nextHost.user_id]
        );
        await client.query(
          `INSERT INTO lfg_messages (party_id, user_id, message_type, content)
           VALUES ($1::uuid, $2::uuid, 'system', $3)`,
          [
            partyId,
            nextHost.user_id,
            `${party.actor_name} đã rời phòng. Quyền chủ phòng được chuyển sang ${nextHost.display_name} (@${nextHost.username}).`,
          ]
        );
      } else if (delRes.rows[0].member_status === 'joined') {
        await client.query(
          `INSERT INTO lfg_messages (party_id, user_id, message_type, content)
           VALUES ($1::uuid, $2::uuid, 'system', $3)`,
          [
            partyId,
            effectiveUserId,
            `${party.actor_name} (@${party.actor_username}) đã rời đội hình.`,
          ]
        );
      }

      if (party.status === 'full' && remainingCount < party.max_slots) {
        await client.query(
          `UPDATE lfg_parties SET status = 'open' WHERE id = $1::uuid`,
          [partyId]
        );
      }
    }

    await client.query('COMMIT');
    res.json({ left: true, remainingCount });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Error leaving LFG party:', err);
    res.status(500).json({ error: 'Không thể rời phòng LFG.' });
  } finally {
    client.release();
  }
});

// PATCH /api/lfg/:id/members/:targetUserId - Host approves, rejects, or kicks a member
lfgRouter.patch('/:id/members/:targetUserId', async (req, res) => {
  const client = await pool.connect();
  try {
    const partyId = String(req.params.id);
    const targetUserId = String(req.params.targetUserId);
    if (!UUID_REGEX.test(partyId) || !UUID_REGEX.test(targetUserId)) {
      res.status(400).json({ error: 'Mã định danh không hợp lệ.' });
      return;
    }

    const effectiveHostId = req.authUser?.id || req.body?.hostId;
    const { action } = req.body as { action?: 'approve' | 'reject' | 'kick' };

    if (!effectiveHostId || !action || !['approve', 'reject', 'kick'].includes(action)) {
      res.status(400).json({ error: 'Thiếu thao tác duyệt thành viên hợp lệ.' });
      return;
    }

    await client.query('BEGIN');

    const partyRes = await client.query(
      `SELECT lp.id, lp.host_id, lp.max_slots, lp.status,
              tu.display_name AS target_name, tu.username AS target_username,
              (SELECT COUNT(*)::int FROM lfg_members lm WHERE lm.party_id = lp.id AND COALESCE(lm.member_status, 'joined') = 'joined') AS current_count
       FROM lfg_parties lp
       JOIN users tu ON tu.id = $2::uuid
       WHERE lp.id = $1::uuid
       FOR UPDATE OF lp`,
      [partyId, targetUserId]
    );

    if (partyRes.rowCount === 0) {
      await client.query('ROLLBACK');
      res.status(404).json({ error: 'Không tìm thấy phòng LFG.' });
      return;
    }

    const party = partyRes.rows[0];
    if (party.host_id !== effectiveHostId && req.authUser?.role_code !== 'super_admin') {
      await client.query('ROLLBACK');
      res.status(403).json({ error: 'Chỉ chủ phòng mới có quyền duyệt hoặc mời thành viên ra.' });
      return;
    }

    if (targetUserId === party.host_id && action === 'kick') {
      await client.query('ROLLBACK');
      res.status(400).json({ error: 'Chủ phòng không thể tự kick chính mình.' });
      return;
    }

    if (action === 'approve') {
      if (party.current_count >= party.max_slots) {
        await client.query('ROLLBACK');
        res.status(409).json({ error: 'Phòng đã đủ slot thành viên.' });
        return;
      }
      await client.query(
        `UPDATE lfg_members
         SET member_status = 'joined', readiness = 'ready'
         WHERE party_id = $1::uuid AND user_id = $2::uuid`,
        [partyId, targetUserId]
      );
      if (party.current_count + 1 >= party.max_slots && party.status === 'open') {
        await client.query(`UPDATE lfg_parties SET status = 'full' WHERE id = $1::uuid`, [partyId]);
      }
      await client.query(
        `INSERT INTO lfg_messages (party_id, user_id, message_type, content)
         VALUES ($1::uuid, $2::uuid, 'system', $3)`,
        [partyId, targetUserId, `${party.target_name} (@${party.target_username}) đã được duyệt vào đội hình!`]
      );
    } else if (action === 'reject') {
      await client.query(
        `UPDATE lfg_members SET member_status = 'rejected' WHERE party_id = $1::uuid AND user_id = $2::uuid`,
        [partyId, targetUserId]
      );
    } else if (action === 'kick') {
      await client.query(
        `DELETE FROM lfg_members WHERE party_id = $1::uuid AND user_id = $2::uuid`,
        [partyId, targetUserId]
      );
      if (party.status === 'full') {
        await client.query(`UPDATE lfg_parties SET status = 'open' WHERE id = $1::uuid`, [partyId]);
      }
      await client.query(
        `INSERT INTO lfg_messages (party_id, user_id, message_type, content)
         VALUES ($1::uuid, $2::uuid, 'system', $3)`,
        [partyId, effectiveHostId, `${party.target_name} (@${party.target_username}) đã rời khỏi đội hình.`]
      );
    }

    await client.query('COMMIT');
    res.json({ ok: true, action });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Error managing LFG member:', err);
    res.status(500).json({ error: 'Không thể cập nhật thành viên phòng LFG.' });
  } finally {
    client.release();
  }
});

// PATCH /api/lfg/:id/readiness - Ready Check & Offline GPS Arrival Check-in
lfgRouter.patch('/:id/readiness', async (req, res) => {
  const client = await pool.connect();
  try {
    const partyId = String(req.params.id);
    if (!UUID_REGEX.test(partyId)) {
      res.status(404).json({ error: 'Không tìm thấy phòng LFG.' });
      return;
    }

    const effectiveUserId = req.authUser?.id || req.body?.userId;
    const { readiness, lat, lng } = req.body as {
      readiness?: 'idle' | 'ready' | 'on_the_way' | 'arrived_gps';
      lat?: number | null;
      lng?: number | null;
    };

    if (!effectiveUserId) {
      res.status(401).json({ error: 'Vui lòng đăng nhập để cập nhật trạng thái.' });
      return;
    }

    if (!readiness || !['idle', 'ready', 'on_the_way', 'arrived_gps'].includes(readiness)) {
      res.status(400).json({ error: 'Trạng thái sẵn sàng không hợp lệ.' });
      return;
    }

    await client.query('BEGIN');

    const checkRes = await client.query(
      `SELECT lp.id, lp.is_offline_lan, lp.venue_id, cv.name AS venue_name,
              cv.verification_status AS venue_verification_status,
              u.display_name AS actor_name,
              lm.member_status,
              CASE WHEN cv.location IS NOT NULL AND $3::float8 IS NOT NULL AND $4::float8 IS NOT NULL
                THEN ROUND(ST_Distance(cv.location, ST_SetSRID(ST_MakePoint($4::float8, $3::float8), 4326)::geography)::numeric, 1)::float8
                ELSE NULL
              END AS distance_meters
       FROM lfg_parties lp
       JOIN lfg_members lm ON lm.party_id = lp.id AND lm.user_id = $2::uuid
       JOIN users u ON u.id = $2::uuid
       LEFT JOIN cyber_venues cv ON cv.id = lp.venue_id
       WHERE lp.id = $1::uuid`,
      [
        partyId,
        effectiveUserId,
        lat !== undefined && lat !== null && Number.isFinite(Number(lat)) ? Number(lat) : null,
        lng !== undefined && lng !== null && Number.isFinite(Number(lng)) ? Number(lng) : null,
      ]
    );

    if (checkRes.rowCount === 0 || checkRes.rows[0].member_status !== 'joined') {
      await client.query('ROLLBACK');
      res.status(403).json({ error: 'Bạn cần là thành viên trong phòng để cập nhật trạng thái.' });
      return;
    }

    const row = checkRes.rows[0];
    let distanceMeters: number | null =
      row.distance_meters !== null && row.distance_meters !== undefined
        ? Number(row.distance_meters)
        : null;

    if (readiness === 'arrived_gps') {
      if (!row.is_offline_lan || !row.venue_id) {
        await client.query('ROLLBACK');
        res.status(400).json({ error: 'Chỉ kèo Offline tại quán nét mới điểm danh GPS tới quán.' });
        return;
      }
      if (distanceMeters === null) {
        await client.query('ROLLBACK');
        res.status(400).json({ error: 'Hãy bật GPS trên thiết bị để xác nhận bạn đã tới quán nét.' });
        return;
      }
      if (distanceMeters > ARRIVAL_GPS_RADIUS_METERS) {
        await client.query('ROLLBACK');
        res.status(400).json({
          distanceMeters,
          error: `Bạn đang cách ${row.venue_name} khoảng ${Math.round(distanceMeters)}m (yêu cầu <= ${ARRIVAL_GPS_RADIUS_METERS}m). Hãy chọn "Đang di chuyển" hoặc tới quán rồi điểm danh nhé!`,
        });
        return;
      }
    }

    await client.query(
      `UPDATE lfg_members
       SET readiness = $3::varchar,
           arrived_at = CASE WHEN $3::varchar = 'arrived_gps' THEN NOW() ELSE arrived_at END,
           arrival_distance_meters = CASE WHEN $3::varchar = 'arrived_gps' THEN $4::numeric ELSE arrival_distance_meters END
       WHERE party_id = $1::uuid AND user_id = $2::uuid`,
      [partyId, effectiveUserId, readiness, distanceMeters]
    );

    const statusLabelMap: Record<string, string> = {
      ready: `${row.actor_name} đã bấm Sẵn Sàng chiến!`,
      on_the_way: `${row.actor_name} báo Đang di chuyển tới điểm hẹn.`,
      arrived_gps: `${row.actor_name} đã điểm danh GPS có mặt tại ${row.venue_name} (cách ${Math.round(distanceMeters ?? 0)}m)!`,
    };

    if (statusLabelMap[readiness]) {
      await client.query(
        `INSERT INTO lfg_messages (party_id, user_id, message_type, content)
         VALUES ($1::uuid, $2::uuid, 'system', $3)`,
        [partyId, effectiveUserId, statusLabelMap[readiness]]
      );
    }

    await client.query('COMMIT');
    res.json({
      ok: true,
      readiness,
      distanceMeters,
      venueVerificationStatus: row.venue_verification_status,
      canVerifyVenue: Boolean(
        readiness === 'arrived_gps' &&
          row.venue_id &&
          row.venue_verification_status !== 'official_partner'
      ),
    });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Error updating readiness:', err);
    res.status(500).json({ error: 'Không cập nhật được trạng thái sẵn sàng.' });
  } finally {
    client.release();
  }
});

// GET & POST /api/lfg/:id/messages - Party Huddle Chat (supports incremental `after` polling)
lfgRouter.get('/:id/messages', async (req, res) => {
  try {
    const partyId = String(req.params.id);
    if (!UUID_REGEX.test(partyId)) {
      res.status(404).json({ error: 'Không tìm thấy phòng LFG.' });
      return;
    }

    const after = req.query.after ? String(req.query.after).trim() : '';
    const params: unknown[] = [partyId];
    let afterCond = '';
    if (after && !Number.isNaN(new Date(after).getTime())) {
      params.push(after);
      afterCond = `AND m.created_at > $2::timestamptz`;
    }

    const result = await pool.query(
      `SELECT
        m.id,
        COALESCE(m.message_type, 'text') AS message_type,
        m.content,
        TO_CHAR(m.created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS created_at,
        u.id AS user_id,
        u.username,
        u.display_name,
        u.avatar_initials,
        u.avatar_tone
      FROM lfg_messages m
      JOIN users u ON u.id = m.user_id
      WHERE m.party_id = $1::uuid
        ${afterCond}
      ORDER BY m.created_at ASC
      LIMIT 120`,
      params
    );
    res.json({ messages: result.rows });
  } catch (err) {
    console.error('Error loading chat:', err);
    res.status(500).json({ error: 'Không tải được tin nhắn phòng chờ.' });
  }
});

lfgRouter.post('/:id/messages', async (req, res) => {
  try {
    const partyId = String(req.params.id);
    if (!UUID_REGEX.test(partyId)) {
      res.status(404).json({ error: 'Không tìm thấy phòng LFG.' });
      return;
    }

    const { userId, content, messageType } = req.body;
    const effectiveUserId = req.authUser?.id || userId;
    if (!effectiveUserId || !content || !String(content).trim()) {
      res.status(400).json({ error: 'Tin nhắn không được để trống.' });
      return;
    }

    const memberCheck = await pool.query(
      `SELECT COALESCE(member_status, 'joined') AS member_status
       FROM lfg_members
       WHERE party_id = $1::uuid AND user_id = $2::uuid`,
      [partyId, effectiveUserId]
    );

    if (memberCheck.rowCount === 0 || memberCheck.rows[0].member_status === 'rejected') {
      res.status(403).json({ error: 'Hãy xin vào phòng để trò chuyện cùng đồng đội!' });
      return;
    }

    const cleanType = ['text', 'quick_reply', 'seat_update'].includes(messageType)
      ? messageType
      : 'text';

    const insertRes = await pool.query(
      `INSERT INTO lfg_messages (party_id, user_id, message_type, content)
       VALUES ($1::uuid, $2::uuid, $3, $4)
       RETURNING id, message_type, content, created_at`,
      [partyId, effectiveUserId, cleanType, String(content).trim().slice(0, 500)]
    );

    res.status(201).json({
      messageId: insertRes.rows[0].id,
      message: insertRes.rows[0],
    });
  } catch (err) {
    console.error('Error posting message:', err);
    res.status(500).json({ error: 'Không gửi được tin nhắn.' });
  }
});

// POST /api/lfg/:id/commend - Post-match commendation / no-show report
lfgRouter.post('/:id/commend', async (req, res) => {
  const client = await pool.connect();
  try {
    const partyId = String(req.params.id);
    if (!UUID_REGEX.test(partyId)) {
      res.status(404).json({ error: 'Không tìm thấy phòng LFG.' });
      return;
    }

    const fromUserId = req.authUser?.id || req.body?.fromUserId;
    const { targetUserId, ratingType, comment } = req.body as {
      targetUserId?: string;
      ratingType?: 'commend' | 'no_show';
      comment?: string;
    };

    if (!fromUserId || !targetUserId || !UUID_REGEX.test(targetUserId)) {
      res.status(400).json({ error: 'Thiếu thông tin người được đánh giá.' });
      return;
    }

    if (fromUserId === targetUserId) {
      res.status(400).json({ error: 'Không thể tự đánh giá chính mình.' });
      return;
    }

    if (!ratingType || !['commend', 'no_show'].includes(ratingType)) {
      res.status(400).json({ error: 'Loại đánh giá phải là commend hoặc no_show.' });
      return;
    }

    await client.query('BEGIN');

    const partyRes = await client.query(
      `SELECT lp.status,
              (SELECT COUNT(*)::int FROM lfg_members lm WHERE lm.party_id = lp.id AND COALESCE(lm.member_status, 'joined') = 'joined') AS joined_count,
              EXISTS(SELECT 1 FROM lfg_members lm WHERE lm.party_id = lp.id AND lm.user_id = $2::uuid AND COALESCE(lm.member_status, 'joined') = 'joined') AS from_joined,
              EXISTS(SELECT 1 FROM lfg_members lm WHERE lm.party_id = lp.id AND lm.user_id = $3::uuid AND COALESCE(lm.member_status, 'joined') = 'joined') AS target_joined
       FROM lfg_parties lp
       WHERE lp.id = $1::uuid`,
      [partyId, fromUserId, targetUserId]
    );

    if (partyRes.rowCount === 0) {
      await client.query('ROLLBACK');
      res.status(404).json({ error: 'Không tìm thấy phòng LFG.' });
      return;
    }

    const pr = partyRes.rows[0];
    if (!pr.from_joined || !pr.target_joined) {
      await client.query('ROLLBACK');
      res.status(403).json({ error: 'Chỉ thành viên cùng phòng mới có thể đánh giá lẫn nhau.' });
      return;
    }

    if (!['in_progress', 'completed', 'ready_check'].includes(pr.status)) {
      await client.query('ROLLBACK');
      res.status(409).json({ error: 'Chỉ có thể đánh giá uy tín khi kèo đang diễn ra hoặc đã hoàn thành.' });
      return;
    }

    await client.query(
      `INSERT INTO lfg_feedback (party_id, from_user_id, target_user_id, rating_type, comment)
       VALUES ($1::uuid, $2::uuid, $3::uuid, $4, $5)
       ON CONFLICT (party_id, from_user_id, target_user_id) DO UPDATE SET
         rating_type = EXCLUDED.rating_type,
         comment = EXCLUDED.comment`,
      [partyId, fromUserId, targetUserId, ratingType, String(comment || '').trim().slice(0, 160)]
    );

    // Recompute target user's commend count & consensus no-show count cleanly
    await client.query(
      `UPDATE users u
       SET
         lfg_commend_count = (
           SELECT COUNT(*)::int FROM lfg_feedback lf
           WHERE lf.target_user_id = $1::uuid AND lf.rating_type = 'commend'
         ),
         lfg_noshow_count = (
           SELECT COUNT(*)::int FROM (
             SELECT lf.party_id
             FROM lfg_feedback lf
             JOIN lfg_parties p2 ON p2.id = lf.party_id
             WHERE lf.target_user_id = $1::uuid AND lf.rating_type = 'no_show'
             GROUP BY lf.party_id, p2.max_slots
             HAVING COUNT(*) >= CASE WHEN p2.max_slots <= 2 THEN 1 ELSE 2 END
           ) consensus_noshows
         )
       WHERE u.id = $1::uuid`,
      [targetUserId]
    );

    await client.query('COMMIT');
    res.json({ ok: true, ratingType });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Error submitting LFG feedback:', err);
    res.status(500).json({ error: 'Không thể gửi đánh giá đồng đội.' });
  } finally {
    client.release();
  }
});

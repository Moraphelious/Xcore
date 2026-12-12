import { Router, type Response } from 'express';
import { pool } from '../db.js';
import {
  CITY_DEFAULT_COORDS,
  generateSessionToken,
  hashPassword,
  hashSessionToken,
  verifyPassword,
} from '../authUtils.js';
import {
  extractSessionToken,
  loadUserWithPermissions,
  requireAuth,
} from '../middleware/auth.js';
import { isValidRegionCode, resolveRegionByCoords } from './regions.js';

export const authRouter = Router();

const SESSION_DAYS = 30;
const GAMER_ROLE_ID = '33333333-3333-4333-8333-333333333304';

function computeInitials(name: string): string {
  const words = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0]}${words[words.length - 1][0]}`.toUpperCase();
  }
  return name.trim().slice(0, 2).toUpperCase() || 'XC';
}

function setSessionCookie(res: Response, rawToken: string): void {
  const maxAge = SESSION_DAYS * 24 * 60 * 60;
  const secureFlag = process.env.VERCEL ? '; Secure' : '';
  res.setHeader(
    'Set-Cookie',
    `xcore_session=${encodeURIComponent(rawToken)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAge}${secureFlag}`
  );
}

function clearSessionCookie(res: Response): void {
  const secureFlag = process.env.VERCEL ? '; Secure' : '';
  res.setHeader(
    'Set-Cookie',
    `xcore_session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0${secureFlag}`
  );
}

async function createSessionForUser(userId: string, res: Response): Promise<string> {
  const rawToken = generateSessionToken();
  const tokenHash = hashSessionToken(rawToken);
  await pool.query(
    `INSERT INTO user_sessions (user_id, token_hash, expires_at)
     VALUES ($1, $2, NOW() + INTERVAL '${SESSION_DAYS} days')`,
    [userId, tokenHash]
  );
  setSessionCookie(res, rawToken);
  return rawToken;
}

// POST /api/auth/register - Register new account with immediate GPS / 34-Province Location Setup
authRouter.post('/register', async (req, res) => {
  const client = await pool.connect();
  try {
    const {
      username,
      email,
      password,
      displayName,
      cityCode,
      districtName,
      lat,
      lng,
      bio,
      playSchedule,
      initialGameSlug,
      initialIgn,
      initialRank,
      initialRole,
    } = req.body;

    const cleanUsername = String(username || '')
      .trim()
      .toLowerCase();
    const cleanEmail = email ? String(email).trim().toLowerCase() : null;
    const cleanDisplayName = String(displayName || cleanUsername).trim();
    const rawPassword = String(password || '');

    if (!/^[a-z0-9_]{3,32}$/.test(cleanUsername)) {
      res.status(400).json({
        error: 'Tên đăng nhập phải dài 3–32 ký tự và chỉ gồm chữ thường, số hoặc dấu gạch dưới (_).',
      });
      return;
    }

    if (rawPassword.length < 6) {
      res.status(400).json({
        error: 'Mật khẩu phải có ít nhất 6 ký tự.',
      });
      return;
    }

    if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      res.status(400).json({ error: 'Địa chỉ email không hợp lệ.' });
      return;
    }

    const dupCheck = await client.query(
      `SELECT username, email FROM users
       WHERE LOWER(username) = LOWER($1)
          OR ($2::text IS NOT NULL AND LOWER(email) = LOWER($2::text))
       LIMIT 1`,
      [cleanUsername, cleanEmail]
    );

    if (dupCheck.rowCount && dupCheck.rowCount > 0) {
      const existing = dupCheck.rows[0];
      res.status(409).json({
        error:
          existing.username?.toLowerCase() === cleanUsername
            ? `Tên đăng nhập "@${cleanUsername}" đã được sử dụng.`
            : `Email "${cleanEmail}" đã được đăng ký trước đó.`,
      });
      return;
    }

    const parsedLat = lat !== undefined && lat !== null && lat !== '' ? Number(lat) : null;
    const parsedLng = lng !== undefined && lng !== null && lng !== '' ? Number(lng) : null;
    const hasValidGps =
      parsedLat !== null &&
      parsedLng !== null &&
      Number.isFinite(parsedLat) &&
      Number.isFinite(parsedLng) &&
      Math.abs(parsedLat) <= 90 &&
      Math.abs(parsedLng) <= 180;

    let resolvedCity = 'HN';
    let homeCoords = CITY_DEFAULT_COORDS.HN;
    let resolvedRegionShortName = 'Hà Nội';

    if (hasValidGps) {
      const gpsRegion = await resolveRegionByCoords(parsedLat as number, parsedLng as number);
      resolvedCity = gpsRegion.region?.code || 'HN';
      resolvedRegionShortName = gpsRegion.region?.short_name || resolvedCity;
      homeCoords = { lat: parsedLat as number, lng: parsedLng as number };
    } else if (cityCode && (await isValidRegionCode(String(cityCode)))) {
      resolvedCity = String(cityCode).trim().toUpperCase();
      const regionRow = await client.query(
        `SELECT short_name, ST_Y(center_point::geometry)::float8 AS lat, ST_X(center_point::geometry)::float8 AS lng
         FROM admin_regions WHERE code = $1 LIMIT 1`,
        [resolvedCity]
      );
      if (regionRow.rows[0]) {
        resolvedRegionShortName = regionRow.rows[0].short_name;
        homeCoords = {
          lat: Number(regionRow.rows[0].lat),
          lng: Number(regionRow.rows[0].lng),
        };
      }
    }

    const resolvedDistrict =
      String(districtName || '').trim() ||
      (resolvedCity === 'HN'
        ? 'Cầu Giấy'
        : resolvedCity === 'HCM'
          ? 'Quận 10'
          : resolvedCity === 'DN'
            ? 'Hải Châu'
            : `Trung tâm ${resolvedRegionShortName}`);

    const tones = ['emerald', 'sky', 'amber', 'teal', 'slate'];
    const avatarTone = tones[cleanUsername.length % tones.length];
    const passwordHash = hashPassword(rawPassword);

    await client.query('BEGIN');

    const insertRes = await client.query(
      `INSERT INTO users (
        username, email, password_hash, display_name, avatar_initials, avatar_tone,
        city_code, district_name, bio, play_schedule, playstyle_tags,
        trust_weight, karma_score, scout_title, role_id, is_active, home_location, location_updated_at
      )
      VALUES (
        $1, $2, $3, $4, $5, $6,
        $7, $8, $9, $10, $11,
        1.00, 100, 'Tân Binh Dò Đường', $12::uuid, TRUE,
        ST_SetSRID(ST_MakePoint($13::float8, $14::float8), 4326)::geography, NOW()
      )
      RETURNING id`,
      [
        cleanUsername,
        cleanEmail,
        passwordHash,
        cleanDisplayName,
        computeInitials(cleanDisplayName),
        avatarTone,
        resolvedCity,
        resolvedDistrict,
        String(bio || 'Game thủ mới gia nhập Xcore Vietnam — sẵn sàng lập team gần khu vực!').trim(),
        String(playSchedule || '20:00 - 23:30').trim(),
        ['Tân binh Xcore', hasValidGps ? 'Đã bật GPS tìm kèo gần' : 'Chờ cập nhật GPS'],
        GAMER_ROLE_ID,
        homeCoords.lng,
        homeCoords.lat,
      ]
    );

    const newUserId = insertRes.rows[0].id;

    if (initialGameSlug && initialIgn && String(initialIgn).trim()) {
      await client.query(
        `INSERT INTO linked_game_accounts (
          user_id, game_slug, ign_display, account_uid, verification_tier,
          current_rank, main_role
        )
        VALUES ($1, $2, $3, '', 'self_declared', $4, $5)
        ON CONFLICT DO NOTHING`,
        [
          newUserId,
          String(initialGameSlug),
          String(initialIgn).trim(),
          String(initialRank || 'Đang leo rank').trim(),
          String(initialRole || 'Flex').trim(),
        ]
      );
    }

    await client.query('COMMIT');

    const token = await createSessionForUser(newUserId, res);
    const user = await loadUserWithPermissions(newUserId);

    res.status(201).json({ user, token });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Error registering user:', err);
    res.status(500).json({ error: 'Không thể đăng ký tài khoản mới.' });
  } finally {
    client.release();
  }
});

// POST /api/auth/login - Login by username or email
authRouter.post('/login', async (req, res) => {
  try {
    const { identifier, password } = req.body;
    const cleanIdentifier = String(identifier || '').trim();
    const rawPassword = String(password || '');

    if (!cleanIdentifier || !rawPassword) {
      res.status(400).json({ error: 'Vui lòng nhập tên đăng nhập/email và mật khẩu.' });
      return;
    }

    const userRes = await pool.query(
      `SELECT id, password_hash, COALESCE(is_active, TRUE) AS is_active
       FROM users
       WHERE LOWER(username) = LOWER($1) OR LOWER(email) = LOWER($1)
       LIMIT 1`,
      [cleanIdentifier]
    );

    if (userRes.rowCount === 0) {
      res.status(401).json({ error: 'Tên đăng nhập hoặc mật khẩu chưa chính xác.' });
      return;
    }

    const record = userRes.rows[0];
    if (!record.is_active) {
      res.status(403).json({ error: 'Tài khoản này đang bị tạm khóa.' });
      return;
    }

    if (!record.password_hash || !verifyPassword(rawPassword, record.password_hash)) {
      res.status(401).json({ error: 'Tên đăng nhập hoặc mật khẩu chưa chính xác.' });
      return;
    }

    const token = await createSessionForUser(record.id, res);
    const user = await loadUserWithPermissions(record.id);

    res.json({ user, token });
  } catch (err) {
    console.error('Error logging in:', err);
    res.status(500).json({ error: 'Lỗi đăng nhập hệ thống.' });
  }
});

// POST /api/auth/logout
authRouter.post('/logout', async (req, res) => {
  try {
    const token = extractSessionToken(req);
    if (token) {
      const tokenHash = hashSessionToken(token);
      await pool.query(`DELETE FROM user_sessions WHERE token_hash = $1`, [tokenHash]);
    }
  } catch (err) {
    console.error('Error during logout:', err);
  }
  clearSessionCookie(res);
  res.json({ ok: true });
});

// GET /api/auth/me
authRouter.get('/me', (req, res) => {
  res.json({ user: req.authUser || null });
});

// PUT /api/auth/me/location - Update current gamer GPS coordinates & resolved admin region
authRouter.put('/me/location', requireAuth, async (req, res) => {
  try {
    const { lat, lng, cityCode, districtName } = req.body;
    const parsedLat = Number(lat);
    const parsedLng = Number(lng);

    if (
      !Number.isFinite(parsedLat) ||
      !Number.isFinite(parsedLng) ||
      Math.abs(parsedLat) > 90 ||
      Math.abs(parsedLng) > 180
    ) {
      res.status(400).json({ error: 'Tọa độ GPS không hợp lệ.' });
      return;
    }

    let resolvedCity = 'HN';
    if (cityCode && (await isValidRegionCode(String(cityCode)))) {
      resolvedCity = String(cityCode).trim().toUpperCase();
    } else {
      const gpsRegion = await resolveRegionByCoords(parsedLat, parsedLng);
      resolvedCity = gpsRegion.region?.code || 'HN';
    }

    const cleanDistrict = districtName ? String(districtName).trim() : null;

    await pool.query(
      `UPDATE users
       SET home_location = ST_SetSRID(ST_MakePoint($1::float8, $2::float8), 4326)::geography,
           city_code = $3,
           district_name = COALESCE($4, district_name),
           location_updated_at = NOW()
       WHERE id = $5`,
      [parsedLng, parsedLat, resolvedCity, cleanDistrict, req.authUser!.id]
    );

    const user = await loadUserWithPermissions(req.authUser!.id);
    res.json({ user });
  } catch (err) {
    console.error('Error updating user location:', err);
    res.status(500).json({ error: 'Không cập nhật được vị trí GPS.' });
  }
});

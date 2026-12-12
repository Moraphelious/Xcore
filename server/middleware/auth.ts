import type { NextFunction, Request, Response } from 'express';
import { pool } from '../db.js';
import { hashSessionToken, parseCookies } from '../authUtils.js';

export type CrudAction = 'create' | 'read' | 'update' | 'delete';

export interface FeaturePermission {
  create: boolean;
  read: boolean;
  update: boolean;
  delete: boolean;
}

export interface AuthenticatedUser {
  id: string;
  username: string;
  email: string | null;
  display_name: string;
  avatar_initials: string;
  avatar_tone: string;
  city_code: string;
  region_name?: string;
  district_name: string;
  bio: string;
  play_schedule: string;
  playstyle_tags: string[];
  trust_weight: number;
  karma_score: number;
  scout_title: string;
  is_active: boolean;
  role_id: string | null;
  role_code: string;
  role_name: string;
  home_lat: number | null;
  home_lng: number | null;
  location_updated_at: string | null;
  permissions: Record<string, FeaturePermission>;
}

declare global {
  namespace Express {
    interface Request {
      authUser?: AuthenticatedUser;
    }
  }
}

export async function loadUserWithPermissions(
  userId: string
): Promise<AuthenticatedUser | null> {
  const userRes = await pool.query(
    `SELECT
      u.id,
      u.username,
      u.email,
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
      COALESCE(u.is_active, TRUE) AS is_active,
      r.id AS role_id,
      COALESCE(r.code, 'gamer') AS role_code,
      COALESCE(r.name, 'Game Thủ Thành Viên') AS role_name,
      ST_Y(u.home_location::geometry) AS home_lat,
      ST_X(u.home_location::geometry) AS home_lng,
      u.location_updated_at
    FROM users u
    LEFT JOIN roles r ON r.id = u.role_id
    LEFT JOIN admin_regions ar ON ar.code = u.city_code
    WHERE u.id = $1
    LIMIT 1`,
    [userId]
  );

  if (userRes.rowCount === 0) return null;
  const row = userRes.rows[0];

  const permissions: Record<string, FeaturePermission> = {};
  if (row.role_id) {
    const permRes = await pool.query(
      `SELECT feature_code, can_create, can_read, can_update, can_delete
       FROM role_feature_permissions
       WHERE role_id = $1`,
      [row.role_id]
    );
    for (const p of permRes.rows) {
      permissions[p.feature_code] = {
        create: Boolean(p.can_create),
        read: Boolean(p.can_read),
        update: Boolean(p.can_update),
        delete: Boolean(p.can_delete),
      };
    }
  }

  return {
    id: row.id,
    username: row.username,
    email: row.email,
    display_name: row.display_name,
    avatar_initials: row.avatar_initials,
    avatar_tone: row.avatar_tone,
    city_code: row.city_code,
    region_name: row.region_name,
    district_name: row.district_name,
    bio: row.bio,
    play_schedule: row.play_schedule,
    playstyle_tags: row.playstyle_tags || [],
    trust_weight: Number(row.trust_weight ?? 1.0),
    karma_score: Number(row.karma_score ?? 100),
    scout_title: row.scout_title,
    is_active: Boolean(row.is_active),
    role_id: row.role_id,
    role_code: row.role_code,
    role_name: row.role_name,
    home_lat: row.home_lat !== null && row.home_lat !== undefined ? Number(row.home_lat) : null,
    home_lng: row.home_lng !== null && row.home_lng !== undefined ? Number(row.home_lng) : null,
    location_updated_at: row.location_updated_at ? String(row.location_updated_at) : null,
    permissions,
  };
}

export function extractSessionToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.toLowerCase().startsWith('bearer ')) {
    const token = authHeader.slice(7).trim();
    if (token) return token;
  }
  const cookies = parseCookies(req.headers.cookie);
  return cookies.xcore_session || null;
}

export async function attachSessionUser(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const token = extractSessionToken(req);
    if (!token) {
      next();
      return;
    }

    const tokenHash = hashSessionToken(token);
    const sessionRes = await pool.query(
      `SELECT user_id
       FROM user_sessions
       WHERE token_hash = $1 AND expires_at > NOW()
       LIMIT 1`,
      [tokenHash]
    );

    if (sessionRes.rowCount && sessionRes.rowCount > 0) {
      const user = await loadUserWithPermissions(sessionRes.rows[0].user_id);
      if (user) {
        req.authUser = user;
      }
    }
  } catch (err) {
    console.error('Error attaching session user:', err);
  }
  next();
}

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  if (!req.authUser) {
    res.status(401).json({ error: 'Vui lòng đăng nhập để sử dụng chức năng này.' });
    return;
  }
  if (!req.authUser.is_active) {
    res.status(403).json({ error: 'Tài khoản đã bị tạm khóa bởi quản trị viên.' });
    return;
  }
  next();
}

export function userHasPermission(
  user: AuthenticatedUser | undefined,
  featureCode: string,
  action: CrudAction
): boolean {
  if (!user || !user.is_active) return false;
  if (user.role_code === 'super_admin') return true;
  return Boolean(user.permissions[featureCode]?.[action]);
}

export function userHasAnyAdminPermission(user: AuthenticatedUser | undefined): boolean {
  if (!user || !user.is_active) return false;
  if (user.role_code === 'super_admin') return true;

  const p = user.permissions;
  return Boolean(
    p.game_catalog?.create ||
      p.game_catalog?.update ||
      p.game_catalog?.delete ||
      p.cyber_venues?.update ||
      p.cyber_venues?.delete ||
      p.venue_verification?.update ||
      p.venue_verification?.delete ||
      p.lfg_parties?.update ||
      p.lfg_parties?.delete ||
      p.social_posts?.update ||
      p.social_posts?.delete ||
      p.users_accounts?.read ||
      p.users_accounts?.update ||
      p.users_accounts?.delete ||
      p.roles_permissions?.read ||
      p.roles_permissions?.create ||
      p.roles_permissions?.update ||
      p.roles_permissions?.delete ||
      p.system_errors?.read ||
      p.system_errors?.update ||
      p.system_errors?.delete
  );
}

const ACTION_LABELS: Record<CrudAction, string> = {
  create: 'tạo mới (Create)',
  read: 'xem (Read)',
  update: 'cập nhật (Update)',
  delete: 'xóa (Delete)',
};

export function requirePermission(featureCode: string, action: CrudAction) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.authUser) {
      res.status(401).json({ error: 'Vui lòng đăng nhập để sử dụng chức năng quản trị.' });
      return;
    }
    if (!req.authUser.is_active) {
      res.status(403).json({ error: 'Tài khoản đã bị tạm khóa bởi quản trị viên.' });
      return;
    }
    if (!userHasPermission(req.authUser, featureCode, action)) {
      res.status(403).json({
        error: `Vai trò "${req.authUser.role_name}" không có quyền ${ACTION_LABELS[action]} trên chức năng "${featureCode}".`,
      });
      return;
    }
    next();
  };
}

export function requireAnyAdminPermission(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  if (!req.authUser) {
    res.status(401).json({ error: 'Vui lòng đăng nhập để truy cập trang quản trị.' });
    return;
  }
  if (!req.authUser.is_active) {
    res.status(403).json({ error: 'Tài khoản đã bị tạm khóa bởi quản trị viên.' });
    return;
  }
  if (!userHasAnyAdminPermission(req.authUser)) {
    res.status(403).json({
      error: `Vai trò "${req.authUser.role_name}" chưa được cấp quyền vào Trang Quản Trị Backend.`,
    });
    return;
  }
  next();
}

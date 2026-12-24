import { pool } from './db.js';
import { hashPassword } from './authUtils.js';
import { importHanoiRealVenues } from './importHanoiRealVenues.js';

let bootstrapPromise: Promise<void> | null = null;

async function isSchemaAndPackReady(): Promise<boolean> {
  try {
    const check = await pool.query(`
      SELECT
        to_regclass('public.roles') IS NOT NULL AS has_roles,
        to_regclass('public.app_features') IS NOT NULL AS has_features,
        to_regclass('public.role_feature_permissions') IS NOT NULL AS has_perms,
        to_regclass('public.user_sessions') IS NOT NULL AS has_sessions,
        to_regclass('public.admin_regions') IS NOT NULL AS has_regions,
        to_regclass('public.system_error_logs') IS NOT NULL AS has_errors,
        to_regclass('public.admin_audit_logs') IS NOT NULL AS has_audits,
        EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_schema = 'public' AND table_name = 'cyber_venues' AND column_name = 'updated_at'
        ) AS has_venue_updated_at,
        EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_schema = 'public' AND table_name = 'cyber_venues' AND column_name = 'area_alias'
        ) AS has_venue_alias,
        EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_schema = 'public' AND table_name = 'users' AND column_name = 'home_location'
        ) AS has_user_loc,
        EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_schema = 'public' AND table_name = 'users' AND column_name = 'lfg_completed_count'
        ) AS has_user_lfg_trust,
        EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_schema = 'public' AND table_name = 'lfg_parties' AND column_name = 'join_policy'
        ) AS has_lfg_v2,
        EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_schema = 'public' AND table_name = 'lfg_members' AND column_name = 'member_status'
        ) AS has_lfg_members_v2,
        EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_schema = 'public' AND table_name = 'lfg_messages' AND column_name = 'message_type'
        ) AS has_lfg_messages_v2,
        to_regclass('public.lfg_feedback') IS NOT NULL AS has_lfg_feedback,
        EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_schema = 'public' AND table_name = 'social_posts' AND column_name = 'is_verified_visit'
        ) AS has_social_pulse_v2,
        to_regclass('public.social_post_likes') IS NOT NULL AS has_social_likes,
        to_regclass('public.social_post_comments') IS NOT NULL AS has_social_comments,
        to_regclass('public.social_post_bookmarks') IS NOT NULL AS has_social_bookmarks,
        to_regclass('public.social_post_reports') IS NOT NULL AS has_social_reports
    `);
    const r = check.rows[0];
    if (
      !r?.has_roles ||
      !r?.has_features ||
      !r?.has_perms ||
      !r?.has_sessions ||
      !r?.has_regions ||
      !r?.has_errors ||
      !r?.has_audits ||
      !r?.has_venue_updated_at ||
      !r?.has_venue_alias ||
      !r?.has_user_loc ||
      !r?.has_user_lfg_trust ||
      !r?.has_lfg_v2 ||
      !r?.has_lfg_members_v2 ||
      !r?.has_lfg_messages_v2 ||
      !r?.has_lfg_feedback ||
      !r?.has_social_pulse_v2 ||
      !r?.has_social_likes ||
      !r?.has_social_comments ||
      !r?.has_social_bookmarks ||
      !r?.has_social_reports
    ) {
      return false;
    }

    const counts = await pool.query(`
      SELECT
        (SELECT COUNT(*)::int FROM admin_regions) AS region_count,
        (SELECT COUNT(*)::int FROM cyber_venues WHERE city_code = 'HN') AS hn_venues,
        EXISTS (SELECT 1 FROM app_features WHERE code = 'system_errors') AS has_err_feature,
        EXISTS (SELECT 1 FROM users WHERE username = 'admin') AS has_admin,
        EXISTS (
          SELECT 1 FROM pg_constraint
          WHERE contype = 'c'
            AND conrelid IN ('users'::regclass, 'cyber_venues'::regclass, 'lfg_parties'::regclass)
            AND pg_get_constraintdef(oid) LIKE '%city_code%'
        ) AS has_legacy_city_check
    `);
    const c = counts.rows[0];
    return Boolean(
      c &&
        c.region_count >= 34 &&
        c.hn_venues >= 100 &&
        c.has_err_feature &&
        c.has_admin &&
        !c.has_legacy_city_check
    );
  } catch {
    return false;
  }
}

async function runBootstrap(): Promise<void> {
  // Fast-path read-only guard prevents repeated DDL locks during serverless cold starts
  if (await isSchemaAndPackReady()) {
    return;
  }

  const client = await pool.connect();
  try {
    // 1. Auth + RBAC + Session tables (Migration 002)
    await client.query(`
      CREATE TABLE IF NOT EXISTS roles (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        code VARCHAR(40) UNIQUE NOT NULL,
        name VARCHAR(80) NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        is_system BOOLEAN NOT NULL DEFAULT FALSE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS app_features (
        code VARCHAR(48) PRIMARY KEY,
        name VARCHAR(100) NOT NULL,
        module_group VARCHAR(48) NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        sort_order INT NOT NULL DEFAULT 0
      );

      CREATE TABLE IF NOT EXISTS role_feature_permissions (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        role_id UUID NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
        feature_code VARCHAR(48) NOT NULL REFERENCES app_features(code) ON DELETE CASCADE,
        can_create BOOLEAN NOT NULL DEFAULT FALSE,
        can_read BOOLEAN NOT NULL DEFAULT FALSE,
        can_update BOOLEAN NOT NULL DEFAULT FALSE,
        can_delete BOOLEAN NOT NULL DEFAULT FALSE,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        UNIQUE (role_id, feature_code)
      );

      ALTER TABLE users ADD COLUMN IF NOT EXISTS email VARCHAR(120) UNIQUE;
      ALTER TABLE users ADD COLUMN IF NOT EXISTS password_hash TEXT;
      ALTER TABLE users ADD COLUMN IF NOT EXISTS role_id UUID REFERENCES roles(id) ON DELETE SET NULL;
      ALTER TABLE users ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;
      ALTER TABLE users ADD COLUMN IF NOT EXISTS home_location GEOGRAPHY(Point, 4326);
      ALTER TABLE users ADD COLUMN IF NOT EXISTS location_updated_at TIMESTAMPTZ;

      CREATE INDEX IF NOT EXISTS idx_users_home_location ON users USING GIST (home_location);

      CREATE TABLE IF NOT EXISTS user_sessions (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        token_hash VARCHAR(128) UNIQUE NOT NULL,
        expires_at TIMESTAMPTZ NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE INDEX IF NOT EXISTS idx_user_sessions_user_id ON user_sessions (user_id);
      CREATE INDEX IF NOT EXISTS idx_user_sessions_expires_at ON user_sessions (expires_at);

      ALTER TABLE social_posts ADD COLUMN IF NOT EXISTS is_hidden BOOLEAN NOT NULL DEFAULT FALSE;
    `);

    // 2. Migration 003 Schema: admin_regions (34 provinces), scale indexes, error/audit tables
    await client.query(`
      CREATE TABLE IF NOT EXISTS admin_regions (
        code VARCHAR(16) PRIMARY KEY,
        name VARCHAR(80) NOT NULL,
        short_name VARCHAR(48) NOT NULL,
        region_type VARCHAR(16) NOT NULL CHECK (region_type IN ('municipality', 'province')),
        center_point GEOGRAPHY(Point, 4326) NOT NULL,
        bbox_geom GEOMETRY(Polygon, 4326) NOT NULL,
        default_zoom NUMERIC(4,2) NOT NULL DEFAULT 12.20,
        has_curated_pack BOOLEAN NOT NULL DEFAULT FALSE,
        sort_order INT NOT NULL DEFAULT 100
      );

      CREATE INDEX IF NOT EXISTS idx_admin_regions_bbox ON admin_regions USING GIST (bbox_geom);
      CREATE INDEX IF NOT EXISTS idx_admin_regions_center ON admin_regions USING GIST (center_point);

      INSERT INTO admin_regions (
        code, name, short_name, region_type, center_point, bbox_geom, default_zoom, has_curated_pack, sort_order
      ) VALUES
        ('HN', 'TP. Hà Nội', 'Hà Nội', 'municipality', ST_SetSRID(ST_MakePoint(105.8180, 21.0180), 4326)::geography, ST_MakeEnvelope(105.28, 20.56, 106.02, 21.39, 4326), 12.60, TRUE, 1),
        ('HCM', 'TP. Hồ Chí Minh', 'TP.HCM', 'municipality', ST_SetSRID(ST_MakePoint(106.6880, 10.7880), 4326)::geography, ST_MakeEnvelope(106.35, 10.37, 107.18, 11.20, 4326), 12.50, TRUE, 2),
        ('DN', 'TP. Đà Nẵng', 'Đà Nẵng', 'municipality', ST_SetSRID(ST_MakePoint(108.1920, 16.0540), 4326)::geography, ST_MakeEnvelope(107.82, 15.85, 108.40, 16.25, 4326), 12.40, TRUE, 3),
        ('HP', 'TP. Hải Phòng', 'Hải Phòng', 'municipality', ST_SetSRID(ST_MakePoint(106.6881, 20.8449), 4326)::geography, ST_MakeEnvelope(106.42, 20.62, 106.92, 21.00, 4326), 12.20, FALSE, 4),
        ('HUE', 'TP. Huế', 'Huế', 'municipality', ST_SetSRID(ST_MakePoint(107.5909, 16.4637), 4326)::geography, ST_MakeEnvelope(107.02, 15.99, 108.12, 16.74, 4326), 12.20, FALSE, 5),
        ('CT', 'TP. Cần Thơ', 'Cần Thơ', 'municipality', ST_SetSRID(ST_MakePoint(105.7469, 10.0452), 4326)::geography, ST_MakeEnvelope(105.22, 9.75, 106.08, 10.32, 4326), 12.20, FALSE, 6),
        ('AG', 'Tỉnh An Giang', 'An Giang', 'province', ST_SetSRID(ST_MakePoint(105.4352, 10.3864), 4326)::geography, ST_MakeEnvelope(104.70, 10.00, 105.62, 10.95, 4326), 11.40, FALSE, 11),
        ('BN', 'Tỉnh Bắc Ninh', 'Bắc Ninh', 'province', ST_SetSRID(ST_MakePoint(106.0763, 21.1861), 4326)::geography, ST_MakeEnvelope(105.90, 21.02, 106.48, 21.48, 4326), 11.80, FALSE, 12),
        ('CM', 'Tỉnh Cà Mau', 'Cà Mau', 'province', ST_SetSRID(ST_MakePoint(105.1524, 9.1769), 4326)::geography, ST_MakeEnvelope(104.75, 8.55, 105.55, 9.58, 4326), 11.20, FALSE, 13),
        ('CB', 'Tỉnh Cao Bằng', 'Cao Bằng', 'province', ST_SetSRID(ST_MakePoint(106.2579, 22.6657), 4326)::geography, ST_MakeEnvelope(105.40, 22.35, 106.85, 23.12, 4326), 11.20, FALSE, 14),
        ('DL', 'Tỉnh Đắk Lắk', 'Đắk Lắk', 'province', ST_SetSRID(ST_MakePoint(108.0500, 12.6667), 4326)::geography, ST_MakeEnvelope(107.45, 12.15, 109.35, 13.45, 4326), 11.20, FALSE, 15),
        ('DB', 'Tỉnh Điện Biên', 'Điện Biên', 'province', ST_SetSRID(ST_MakePoint(103.0230, 21.3860), 4326)::geography, ST_MakeEnvelope(102.15, 20.90, 103.60, 22.55, 4326), 11.00, FALSE, 16),
        ('DNAI', 'Tỉnh Đồng Nai', 'Đồng Nai', 'province', ST_SetSRID(ST_MakePoint(106.8427, 10.9465), 4326)::geography, ST_MakeEnvelope(106.65, 10.55, 107.65, 11.95, 4326), 11.40, FALSE, 17),
        ('DT', 'Tỉnh Đồng Tháp', 'Đồng Tháp', 'province', ST_SetSRID(ST_MakePoint(105.6329, 10.4602), 4326)::geography, ST_MakeEnvelope(105.18, 10.12, 106.50, 10.95, 4326), 11.40, FALSE, 18),
        ('GL', 'Tỉnh Gia Lai', 'Gia Lai', 'province', ST_SetSRID(ST_MakePoint(108.0000, 13.9833), 4326)::geography, ST_MakeEnvelope(107.35, 13.05, 109.25, 14.65, 4326), 11.20, FALSE, 19),
        ('HT', 'Tỉnh Hà Tĩnh', 'Hà Tĩnh', 'province', ST_SetSRID(ST_MakePoint(105.9057, 18.3428), 4326)::geography, ST_MakeEnvelope(105.10, 17.90, 106.50, 18.75, 4326), 11.40, FALSE, 20),
        ('HY', 'Tỉnh Hưng Yên', 'Hưng Yên', 'province', ST_SetSRID(ST_MakePoint(106.0511, 20.6464), 4326)::geography, ST_MakeEnvelope(105.88, 20.32, 106.40, 21.02, 4326), 11.80, FALSE, 21),
        ('KH', 'Tỉnh Khánh Hòa', 'Khánh Hòa', 'province', ST_SetSRID(ST_MakePoint(109.1967, 12.2388), 4326)::geography, ST_MakeEnvelope(108.65, 11.25, 109.45, 12.88, 4326), 11.50, FALSE, 22),
        ('LCH', 'Tỉnh Lai Châu', 'Lai Châu', 'province', ST_SetSRID(ST_MakePoint(103.4582, 22.3964), 4326)::geography, ST_MakeEnvelope(102.30, 21.70, 103.95, 22.85, 4326), 11.00, FALSE, 23),
        ('LD', 'Tỉnh Lâm Đồng', 'Lâm Đồng', 'province', ST_SetSRID(ST_MakePoint(108.4583, 11.9404), 4326)::geography, ST_MakeEnvelope(107.25, 10.60, 108.95, 12.40, 4326), 11.30, FALSE, 24),
        ('LS', 'Tỉnh Lạng Sơn', 'Lạng Sơn', 'province', ST_SetSRID(ST_MakePoint(106.7615, 21.8537), 4326)::geography, ST_MakeEnvelope(106.05, 21.32, 107.38, 22.46, 4326), 11.20, FALSE, 25),
        ('LC', 'Tỉnh Lào Cai', 'Lào Cai', 'province', ST_SetSRID(ST_MakePoint(103.9755, 22.4809), 4326)::geography, ST_MakeEnvelope(103.50, 21.35, 105.10, 22.85, 4326), 11.20, FALSE, 26),
        ('NA', 'Tỉnh Nghệ An', 'Nghệ An', 'province', ST_SetSRID(ST_MakePoint(105.6813, 18.6796), 4326)::geography, ST_MakeEnvelope(103.85, 18.55, 105.85, 20.00, 4326), 11.20, FALSE, 27),
        ('NB', 'Tỉnh Ninh Bình', 'Ninh Bình', 'province', ST_SetSRID(ST_MakePoint(105.9745, 20.2506), 4326)::geography, ST_MakeEnvelope(105.55, 19.95, 106.55, 20.68, 4326), 11.60, FALSE, 28),
        ('PT', 'Tỉnh Phú Thọ', 'Phú Thọ', 'province', ST_SetSRID(ST_MakePoint(105.4020, 21.3227), 4326)::geography, ST_MakeEnvelope(104.80, 20.52, 105.88, 21.75, 4326), 11.40, FALSE, 29),
        ('QNG', 'Tỉnh Quảng Ngãi', 'Quảng Ngãi', 'province', ST_SetSRID(ST_MakePoint(108.8044, 15.1214), 4326)::geography, ST_MakeEnvelope(107.45, 14.35, 109.15, 15.45, 4326), 11.30, FALSE, 30),
        ('QNI', 'Tỉnh Quảng Ninh', 'Quảng Ninh', 'province', ST_SetSRID(ST_MakePoint(107.0734, 20.9505), 4326)::geography, ST_MakeEnvelope(106.94, 20.72, 108.15, 21.68, 4326), 11.30, FALSE, 31),
        ('QT', 'Tỉnh Quảng Trị', 'Quảng Trị', 'province', ST_SetSRID(ST_MakePoint(107.1003, 16.8163), 4326)::geography, ST_MakeEnvelope(105.65, 16.30, 107.45, 17.95, 4326), 11.20, FALSE, 32),
        ('SL', 'Tỉnh Sơn La', 'Sơn La', 'province', ST_SetSRID(ST_MakePoint(103.9188, 21.3256), 4326)::geography, ST_MakeEnvelope(103.18, 20.65, 105.05, 21.98, 4326), 11.00, FALSE, 33),
        ('TN', 'Tỉnh Tây Ninh', 'Tây Ninh', 'province', ST_SetSRID(ST_MakePoint(106.0983, 11.3100), 4326)::geography, ST_MakeEnvelope(105.75, 10.45, 106.75, 11.78, 4326), 11.40, FALSE, 34),
        ('TNG', 'Tỉnh Thái Nguyên', 'Thái Nguyên', 'province', ST_SetSRID(ST_MakePoint(105.8482, 21.5942), 4326)::geography, ST_MakeEnvelope(105.45, 21.32, 106.25, 22.45, 4326), 11.50, FALSE, 35),
        ('TH', 'Tỉnh Thanh Hóa', 'Thanh Hóa', 'province', ST_SetSRID(ST_MakePoint(105.7852, 19.8067), 4326)::geography, ST_MakeEnvelope(104.35, 19.28, 106.10, 20.66, 4326), 11.20, FALSE, 36),
        ('TQ', 'Tỉnh Tuyên Quang', 'Tuyên Quang', 'province', ST_SetSRID(ST_MakePoint(105.2142, 21.8236), 4326)::geography, ST_MakeEnvelope(104.30, 21.50, 105.65, 23.38, 4326), 11.00, FALSE, 37),
        ('VL', 'Tỉnh Vĩnh Long', 'Vĩnh Long', 'province', ST_SetSRID(ST_MakePoint(105.9722, 10.2537), 4326)::geography, ST_MakeEnvelope(105.65, 9.52, 106.68, 10.45, 4326), 11.40, FALSE, 38)
      ON CONFLICT (code) DO NOTHING;

      DO $$
      DECLARE
        r RECORD;
      BEGIN
        FOR r IN
          SELECT conname, conrelid::regclass::text AS tbl
          FROM pg_constraint
          WHERE contype = 'c'
            AND conrelid IN ('users'::regclass, 'cyber_venues'::regclass, 'lfg_parties'::regclass)
            AND pg_get_constraintdef(oid) LIKE '%city_code%'
        LOOP
          EXECUTE format('ALTER TABLE %s DROP CONSTRAINT IF EXISTS %I', r.tbl, r.conname);
        END LOOP;
      END $$;

      ALTER TABLE cyber_venues ADD COLUMN IF NOT EXISTS area_alias VARCHAR(120) NOT NULL DEFAULT '';
      ALTER TABLE cyber_venues ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

      UPDATE cyber_venues
      SET area_alias = CASE id::text
        WHEN '22222222-2222-4222-8222-222222222201' THEN 'Cầu Giấy, Trần Thái Tông, Dịch Vọng Hậu'
        WHEN '22222222-2222-4222-8222-222222222202' THEN 'Đống Đa, Thái Hà, Trung Liệt, Chùa Bộc'
        WHEN '22222222-2222-4222-8222-222222222203' THEN 'Bách Khoa, Bách Kinh Xây, Hai Bà Trưng, Trần Đại Nghĩa'
        WHEN '22222222-2222-4222-8222-222222222204' THEN 'Quận 10, Tô Hiến Thành, Sư Vạn Hạnh'
        WHEN '22222222-2222-4222-8222-222222222205' THEN 'Bình Thạnh, Đường D2, Nguyễn Gia Trí, HUTECH'
        WHEN '22222222-2222-4222-8222-222222222206' THEN 'Hải Châu, Phan Đăng Lưu'
        WHEN '22222222-2222-4222-8222-222222222207' THEN 'Liên Chiểu, Bách Khoa Đà Nẵng, Hòa Khánh'
        ELSE area_alias
      END
      WHERE area_alias = '';

      CREATE INDEX IF NOT EXISTS idx_venue_zones_venue_id ON venue_zones (venue_id);
      CREATE INDEX IF NOT EXISTS idx_venue_verifications_venue_id ON venue_verifications (venue_id);
      CREATE INDEX IF NOT EXISTS idx_venue_verifications_user_id ON venue_verifications (user_id);
      CREATE INDEX IF NOT EXISTS idx_lfg_parties_venue_status ON lfg_parties (venue_id, status);
      CREATE INDEX IF NOT EXISTS idx_lfg_parties_city_created ON lfg_parties (city_code, created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_linked_accounts_user_game ON linked_game_accounts (user_id, game_slug);
      CREATE INDEX IF NOT EXISTS idx_social_posts_visible_created ON social_posts (is_hidden, created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_cyber_venues_city_updated ON cyber_venues (city_code, updated_at DESC);

      CREATE TABLE IF NOT EXISTS system_error_logs (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        fingerprint VARCHAR(64) UNIQUE NOT NULL,
        source VARCHAR(24) NOT NULL CHECK (source IN ('frontend', 'backend', 'database', 'user_report')),
        severity VARCHAR(16) NOT NULL CHECK (severity IN ('fatal', 'error', 'warn')),
        error_code VARCHAR(64) NOT NULL DEFAULT 'UNHANDLED_ERROR',
        message TEXT NOT NULL,
        stack_trace TEXT,
        route_or_url TEXT,
        http_status INT,
        request_id VARCHAR(36),
        user_id UUID REFERENCES users(id) ON DELETE SET NULL,
        device_info JSONB NOT NULL DEFAULT '{}'::jsonb,
        occurrence_count INT NOT NULL DEFAULT 1,
        first_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        status VARCHAR(20) NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'investigating', 'resolved', 'ignored')),
        resolution_note TEXT NOT NULL DEFAULT ''
      );

      CREATE INDEX IF NOT EXISTS idx_error_logs_status_last_seen ON system_error_logs (status, last_seen_at DESC);
      CREATE INDEX IF NOT EXISTS idx_error_logs_source_severity ON system_error_logs (source, severity);

      CREATE TABLE IF NOT EXISTS admin_audit_logs (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        actor_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
        actor_username VARCHAR(64) NOT NULL,
        action VARCHAR(64) NOT NULL,
        feature_code VARCHAR(48) NOT NULL,
        target_id VARCHAR(120),
        target_label VARCHAR(160),
        before_snapshot JSONB,
        after_snapshot JSONB,
        request_id VARCHAR(36),
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON admin_audit_logs (created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_audit_logs_feature_created ON admin_audit_logs (feature_code, created_at DESC);
    `);

    // 3. Roles, Features & Permissions
    await client.query(`
      INSERT INTO roles (id, code, name, description, is_system) VALUES
        ('33333333-3333-4333-8333-333333333301', 'super_admin', 'Super Admin', 'Toàn quyền kiểm soát hệ thống, nội dung, tài khoản và phân quyền CRUD.', TRUE),
        ('33333333-3333-4333-8333-333333333302', 'content_manager', 'Quản Lý Nội Dung & Game', 'Quản lý danh mục game, duyệt quán nét, kiểm duyệt kèo LFG và bảng tin.', TRUE),
        ('33333333-3333-4333-8333-333333333303', 'local_scout', 'Thổ Địa / Scout', 'Thành viên đóng góp và check-in GPS xác thực quán nét tại khu vực.', FALSE),
        ('33333333-3333-4333-8333-333333333304', 'gamer', 'Game Thủ Thành Viên', 'Thành viên tham gia CyberMap, LFG và Social Pulse.', TRUE)
      ON CONFLICT (code) DO NOTHING;

      INSERT INTO app_features (code, name, module_group, description, sort_order) VALUES
        ('game_catalog', 'Quản lý Danh mục Game', 'Nội dung', 'Thêm, sửa, xóa tựa game PC/Mobile/Cross và danh sách role trong hệ thống.', 1),
        ('cyber_venues', 'Quản lý Quán Nét / CyberMap', 'Bản đồ', 'Quản lý danh sách quán nét, cập nhật thông tin địa điểm, giá VNĐ/giờ.', 2),
        ('venue_verification', 'Duyệt Tích Xanh & GPS Check-in', 'Bản đồ', 'Kiểm duyệt trạng thái Tích Xanh, Tích Vàng hoặc đánh dấu quán cần xác minh lại.', 3),
        ('lfg_parties', 'Quản lý Phòng Tìm Team (LFG)', 'Cộng đồng', 'Theo dõi, đóng/mở hoặc xóa các phòng tìm đồng đội LFG vi phạm.', 4),
        ('social_posts', 'Kiểm duyệt Bảng Tin (Social Pulse)', 'Cộng đồng', 'Ẩn/hiện hoặc xóa bài đăng cộng đồng trên Bảng Tin.', 5),
        ('users_accounts', 'Quản lý Tài khoản Người dùng', 'Hệ thống', 'Xem danh sách tài khoản, gán vai trò, khóa/mở khóa và điều chỉnh trọng số.', 6),
        ('roles_permissions', 'Phân quyền Vai trò & Ma trận CRUD', 'Hệ thống', 'Tạo vai trò mới và phân quyền Create/Read/Update/Delete chi tiết từng chức năng.', 7),
        ('system_errors', 'Theo dõi & Quản lý Lỗi + Audit Log', 'Hệ thống', 'Xem, xử lý sự cố hệ thống, phản hồi lỗi người dùng và nhật ký kiểm toán quản trị.', 8)
      ON CONFLICT (code) DO NOTHING;

      INSERT INTO role_feature_permissions (role_id, feature_code, can_create, can_read, can_update, can_delete)
      SELECT r.id, f.code,
        CASE
          WHEN r.code = 'super_admin' THEN TRUE
          WHEN r.code = 'content_manager' AND f.code IN ('game_catalog', 'cyber_venues', 'venue_verification', 'lfg_parties', 'social_posts') THEN TRUE
          WHEN r.code IN ('local_scout', 'gamer') AND f.code IN ('cyber_venues', 'venue_verification', 'lfg_parties', 'social_posts') THEN TRUE
          ELSE FALSE
        END AS can_create,
        CASE
          WHEN r.code IN ('super_admin', 'content_manager') THEN TRUE
          WHEN r.code IN ('local_scout', 'gamer') AND f.code IN ('game_catalog', 'cyber_venues', 'venue_verification', 'lfg_parties', 'social_posts') THEN TRUE
          ELSE FALSE
        END AS can_read,
        CASE
          WHEN r.code = 'super_admin' THEN TRUE
          WHEN r.code = 'content_manager' AND f.code IN ('game_catalog', 'cyber_venues', 'venue_verification', 'lfg_parties', 'social_posts', 'system_errors') THEN TRUE
          ELSE FALSE
        END AS can_update,
        CASE
          WHEN r.code = 'super_admin' THEN TRUE
          WHEN r.code = 'content_manager' AND f.code IN ('game_catalog', 'cyber_venues', 'venue_verification', 'lfg_parties', 'social_posts') THEN TRUE
          ELSE FALSE
        END AS can_delete
      FROM roles r
      CROSS JOIN app_features f
      ON CONFLICT (role_id, feature_code) DO NOTHING;
    `);

    const defaultPasswordHash = hashPassword('xcore123');

    await client.query(
      `INSERT INTO users (
        id, username, email, password_hash, display_name, avatar_initials, avatar_tone,
        city_code, district_name, bio, play_schedule, playstyle_tags,
        trust_weight, karma_score, scout_title, role_id, is_active, home_location, location_updated_at
      ) VALUES
        (
          '11111111-1111-4111-8111-111111111199',
          'admin',
          'admin@xcore.vn',
          $1,
          'Admin Xcore',
          'AD',
          'sky',
          'HN',
          'Cầu Giấy',
          'Tài khoản quản trị toàn hệ thống Xcore: kiểm duyệt nội dung, thêm tựa game và phân quyền RBAC CRUD.',
          '09:00 - 23:30',
          ARRAY['Quản trị hệ thống', 'Kiểm duyệt CyberMap', 'Tích Vàng/Tích Xanh'],
          2.50,
          500,
          'Quản Trị Viên Hệ Thống',
          '33333333-3333-4333-8333-333333333301',
          TRUE,
          ST_SetSRID(ST_MakePoint(105.7886, 21.0338), 4326)::geography,
          NOW()
        ),
        (
          '11111111-1111-4111-8111-111111111198',
          'manager',
          'manager@xcore.vn',
          $1,
          'Quản Lý Nội Dung & Game',
          'QL',
          'amber',
          'HCM',
          'Quận 10',
          'Điều phối danh mục game PC/Mobile, duyệt quán nét và giữ sân chơi LFG lành mạnh.',
          '10:00 - 22:00',
          ARRAY['Quản lý Game', 'Duyệt Quán Nét', 'Điều phối LFG'],
          2.20,
          320,
          'Điều Phối Viên Nội Dung',
          '33333333-3333-4333-8333-333333333302',
          TRUE,
          ST_SetSRID(ST_MakePoint(106.6669, 10.7745), 4326)::geography,
          NOW()
        )
      ON CONFLICT (username) DO UPDATE SET
        role_id = COALESCE(users.role_id, EXCLUDED.role_id),
        email = COALESCE(users.email, EXCLUDED.email),
        password_hash = COALESCE(users.password_hash, EXCLUDED.password_hash),
        home_location = COALESCE(users.home_location, EXCLUDED.home_location)`,
      [defaultPasswordHash]
    );

    const seedDefaults = [
      {
        username: 'moraphelious',
        email: 'moraphelious@xcore.vn',
        roleId: '33333333-3333-4333-8333-333333333301',
        lng: 105.792,
        lat: 21.031,
      },
      {
        username: 'kiet_saigon',
        email: 'kiet_saigon@xcore.vn',
        roleId: '33333333-3333-4333-8333-333333333302',
        lng: 106.666,
        lat: 10.774,
      },
      {
        username: 'linhchi_fps',
        email: 'linhchi_fps@xcore.vn',
        roleId: '33333333-3333-4333-8333-333333333303',
        lng: 105.819,
        lat: 21.013,
      },
      {
        username: 'huy_danang',
        email: 'huy_danang@xcore.vn',
        roleId: '33333333-3333-4333-8333-333333333303',
        lng: 108.221,
        lat: 16.054,
      },
      {
        username: 'nam_bachkhoa',
        email: 'nam_bachkhoa@xcore.vn',
        roleId: '33333333-3333-4333-8333-333333333304',
        lng: 105.844,
        lat: 21.001,
      },
    ];

    for (const u of seedDefaults) {
      await client.query(
        `UPDATE users
         SET role_id = COALESCE(role_id, $2::uuid),
             email = COALESCE(email, $3),
             password_hash = COALESCE(password_hash, $4),
             home_location = COALESCE(home_location, ST_SetSRID(ST_MakePoint($5::float8, $6::float8), 4326)::geography),
             location_updated_at = COALESCE(location_updated_at, NOW())
         WHERE username = $1`,
        [u.username, u.roleId, u.email, defaultPasswordHash, u.lng, u.lat]
      );
    }

    await client.query(`
      UPDATE users
      SET role_id = '33333333-3333-4333-8333-333333333304'
      WHERE role_id IS NULL
    `);

    // 4. Seed Hà Nội First Curated Pack (14 additional venues covering 11 Hà Nội clusters)
    await client.query(`
      INSERT INTO cyber_venues (
        id, slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
        alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
        min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
        amenities, supported_games, cover_image_url, verification_status, trust_score,
        verified_voter_count, gps_checkin_count, submitted_by, verified_at
      ) VALUES
        ('22222222-2222-4222-8222-222222222211', 'gamingx-cau-giay-duong-khue', 'GamingX Arena Cầu Giấy', 'esports_arena', 'HN', 'Cầu Giấy', 'Cầu Giấy, Dương Khuê, Mai Dịch, Hồ Tùng Mậu', 'Mai Dịch', 'Số 12 Dương Khuê, Mai Dịch, Cầu Giấy, Hà Nội', 'mat_tien', 'Mặt phố Dương Khuê gần Đại học Thương Mại, biển LED xanh lớn dễ thấy.', 'Hầm gửi xe miễn phí qua đêm cho hội viên', ST_SetSRID(ST_MakePoint(105.7745, 21.0369), 4326)::geography, 160, 12000, 26000, 58000, 'Gcafe', TRUE, TRUE, ARRAY['Màn 360Hz Zowie', 'Phòng VIP 5v5', 'Khu Mobile Sofa Wi-Fi 6', 'Đồ ăn nóng 24/7'], ARRAY['valorant', 'lol', 'cs2', 'pubg-pc', 'lien-quan', 'toc-chien'], '/images/cyber-arena.jpg', 'community_verified', 295.0, 5, 4, '11111111-1111-4111-8111-111111111101', NOW() - INTERVAL '11 days'),
        ('22222222-2222-4222-8222-222222222212', 'pegasus-club-ngoxuanthuy-cau-giay', 'Pegasus Cyber Club Xuân Thủy', 'mini_cyber', 'HN', 'Cầu Giấy', 'Cầu Giấy, Xuân Thủy, Sư Phạm, Quốc Gia', 'Dịch Vọng Hậu', 'Ngõ 165 Xuân Thủy, Cầu Giấy, Hà Nội', 'ngo_oto', 'Cạnh chợ Nhà Xanh đi vào Ngõ 165 tầm 40m bên tay trái.', 'Sân để xe máy rộng, vé 5k ban ngày / miễn phí đêm', ST_SetSRID(ST_MakePoint(105.7834, 21.0368), 4326)::geography, 85, 9500, 18000, 45000, 'Gcafe', TRUE, TRUE, ARRAY['Phòng không hút thuốc', 'Điều hòa mát sâu', 'Sạc nhanh 65W'], ARRAY['lol', 'valorant', 'cs2', 'lien-quan', 'toc-chien'], '/images/mini-cyber.jpg', 'community_verified', 240.0, 4, 3, '11111111-1111-4111-8111-111111111101', NOW() - INTERVAL '8 days'),
        ('22222222-2222-4222-8222-222222222213', 'vikings-le-thanh-nghi-bach-kinh-xay', 'Vikings Gaming Lê Thanh Nghị', 'esports_arena', 'HN', 'Hai Bà Trưng', 'Bách Kinh Xây, Lê Thanh Nghị, Bách Khoa', 'Bách Khoa', '195 Lê Thanh Nghị, Hai Bà Trưng, Hà Nội', 'mat_tien', 'Đối diện sân vận động Bách Khoa, mặt phố Lê Thanh Nghị.', 'Hầm gửi xe 2 tầng rộng rãi', ST_SetSRID(ST_MakePoint(105.8472, 21.0024), 4326)::geography, 240, 13000, 29000, 62000, 'Gcafe', TRUE, TRUE, ARRAY['Sân khấu 5v5', 'RTX 4070 Super', 'Màn 360Hz', 'Bếp Vikings 24/7'], ARRAY['valorant', 'lol', 'cs2', 'pubg-pc', 'lien-quan'], '/images/cyber-arena.jpg', 'official_partner', 485.0, 10, 7, '11111111-1111-4111-8111-111111111105', NOW() - INTERVAL '20 days'),
        ('22222222-2222-4222-8222-222222222214', 'cybercore-chua-lang-dong-da', 'CyberCore Stadium Chùa Láng', 'esports_arena', 'HN', 'Đống Đa', 'Đống Đa, Chùa Láng, Ngoại Thương, Luật', 'Láng Thượng', 'Số 84 Chùa Láng, Láng Thượng, Đống Đa, Hà Nội', 'mat_tien', 'Giữa phố Chùa Láng, cách ĐH Ngoại Thương 180m.', 'Gửi xe miễn phí tầng hầm cho khách chơi trên 3 giờ', ST_SetSRID(ST_MakePoint(105.8049, 21.0235), 4326)::geography, 150, 12000, 24000, 52000, 'ICAfe8', TRUE, TRUE, ARRAY['Couple Zone', 'Khu Mobile Wi-Fi 6', 'Ghế Ergonomic', 'Không khói thuốc'], ARRAY['lol', 'valorant', 'genshin', 'lien-quan', 'toc-chien'], '/images/cyber-arena.jpg', 'community_verified', 274.0, 4, 3, '11111111-1111-4111-8111-111111111102', NOW() - INTERVAL '7 days'),
        ('22222222-2222-4222-8222-222222222215', 'gamehome-my-dinh-le-duc-tho', 'GameHome Center Mỹ Đình', 'esports_arena', 'HN', 'Nam Từ Liêm', 'Mỹ Đình, Lê Đức Thọ, Hàm Nghi, Sân Mỹ Đình', 'Mỹ Đình 2', '19 Hồ Tùng Mậu / Khu đô thị Mỹ Đình 2, Nam Từ Liêm, Hà Nội', 'ngo_oto', 'Sau tòa FLC Lê Đức Thọ, đường ô tô đỗ cửa.', 'Bãi xe có mái che, trông 24/24', ST_SetSRID(ST_MakePoint(105.7689, 21.0315), 4326)::geography, 190, 11000, 24000, 50000, 'Gcafe', TRUE, TRUE, ARRAY['Streaming Booth', 'Màn 240Hz-360Hz', 'Ghế Sofa Mobile'], ARRAY['valorant', 'cs2', 'lol', 'pubg-pc', 'pubg-mobile'], '/images/cyber-arena.jpg', 'community_verified', 262.0, 4, 3, '11111111-1111-4111-8111-111111111101', NOW() - INTERVAL '14 days'),
        ('22222222-2222-4222-8222-222222222216', 'spartacus-ho-tung-mau-bac-tu-liem', 'Spartacus Gaming Hồ Tùng Mậu', 'mini_cyber', 'HN', 'Bắc Từ Liêm', 'Bắc Từ Liêm, Hồ Tùng Mậu, Cầu Diễn, Tài Nguyên', 'Phú Diễn', '136 Hồ Tùng Mậu, Phú Diễn, Bắc Từ Liêm, Hà Nội', 'mat_tien', 'Mặt đường Hồ Tùng Mậu cạnh ga tàu điện trên cao Cầu Diễn.', 'Để xe tầng 1 miễn phí cho hội viên', ST_SetSRID(ST_MakePoint(105.7621, 21.0414), 4326)::geography, 95, 10000, 19000, 46000, 'Gcafe', TRUE, TRUE, ARRAY['Gần ga Metro', 'Màn IPS 240Hz', 'Cơm trộn & trà đào ngon'], ARRAY['lol', 'valorant', 'cs2', 'toc-chien'], '/images/mini-cyber.jpg', 'community_verified', 228.0, 3, 2, '11111111-1111-4111-8111-111111111101', NOW() - INTERVAL '6 days'),
        ('22222222-2222-4222-8222-222222222217', 'net-co-88-ngo-ao-sen-ha-dong', 'Net Cỏ 88 Ngõ Ao Sen — Hà Đông', 'net_co', 'HN', 'Hà Đông', 'Hà Đông, Ao Sen, Kiến Trúc, Bưu Chính', 'Mộ Lao', 'Số 88 Ngõ Ao Sen, Trần Phú, Hà Đông, Hà Nội', 'ngo_xe_may', 'Đi vào Ngõ Ao Sen cạnh ĐH Kiến Trúc 120m rẽ trái ngách đầu.', 'Sân để xe trong ngõ miễn phí, bảo vệ khóa đêm', ST_SetSRID(ST_MakePoint(105.7885, 20.9802), 4326)::geography, 42, 7500, 12000, 36000, 'CSM', TRUE, FALSE, ARRAY['Giá sinh viên Kiến Trúc/PTIT', 'Mì xào bò 20k', 'Tai nghe HyperX'], ARRAY['lol', 'valorant', 'cs2', 'pubg-pc'], '/images/net-co.jpg', 'pending_review', 140.0, 2, 1, '11111111-1111-4111-8111-111111111105', NULL),
        ('22222222-2222-4222-8222-222222222218', 'net-sinh-vien-ngo-66-trieu-khuc-thanh-xuan', 'Net Sinh Viên Ngõ 66 Triều Khúc', 'net_co', 'HN', 'Thanh Xuân', 'Thanh Xuân, Triều Khúc, Nguyễn Trãi, Giao Thông', 'Thanh Xuân Nam', 'Số 34 Ngõ 66 Triều Khúc, Thanh Xuân, Hà Nội', 'ngo_xe_may', 'Đầu ngõ 66 Triều Khúc đi vào 70m đối diện ký túc xá.', 'Để xe trước cửa có camera & khóa càng', ST_SetSRID(ST_MakePoint(105.7982, 20.9854), 4326)::geography, 36, 7000, 11000, 34000, 'CSM', TRUE, TRUE, ARRAY['Giá rẻ 7k/h', 'Wi-Fi riêng tầng 1 cho Liên Quân', 'Màn 180Hz mới thay'], ARRAY['lol', 'valorant', 'lien-quan', 'free-fire'], '/images/net-co.jpg', 'pending_review', 135.0, 2, 1, '11111111-1111-4111-8111-111111111105', NULL),
        ('22222222-2222-4222-8222-222222222219', 'cyber-allgame-lac-long-quan-tay-ho', 'AllGame Cyber Lạc Long Quân', 'mini_cyber', 'HN', 'Tây Hồ', 'Tây Hồ, Lạc Long Quân, Hồ Tây, Võ Chí Công', 'Xuân La', '412 Lạc Long Quân, Nhật Tân, Tây Hồ, Hà Nội', 'mat_tien', 'Mặt phố Lạc Long Quân nhìn thẳng sang công viên nước Hồ Tây.', 'Sân rộng để xe máy và ô tô thoải mái', ST_SetSRID(ST_MakePoint(105.8112, 21.0645), 4326)::geography, 70, 10000, 18000, 45000, 'Gcafe', TRUE, TRUE, ARRAY['View thoáng gần Hồ Tây', 'Không khói thuốc', 'Khu Lounge Mobile'], ARRAY['valorant', 'lol', 'genshin', 'toc-chien'], '/images/mini-cyber.jpg', 'community_verified', 218.0, 3, 2, '11111111-1111-4111-8111-111111111102', NOW() - INTERVAL '5 days'),
        ('22222222-2222-4222-8222-222222222220', 'oeg-stadium-kim-ma-ba-dinh', 'OEG Stadium Ba Đình — Kim Mã', 'esports_arena', 'HN', 'Ba Đình', 'Ba Đình, Kim Mã, Ngọc Khánh, Lotte', 'Ngọc Khánh', 'Tầng 4 Số 521 Kim Mã, Ngọc Khánh, Ba Đình, Hà Nội', 'mat_tien', 'Tòa nhà cạnh hồ Thủ Lệ, đi thang máy trung tâm lên tầng 4.', 'Hầm gửi xe tiêu chuẩn trung tâm thương mại', ST_SetSRID(ST_MakePoint(105.8095, 21.0298), 4326)::geography, 200, 15000, 32000, 70000, 'Gcafe', TRUE, TRUE, ARRAY['Sàn đấu giải 200 chỗ', 'Khu Cafe Mobile Wi-Fi 6E', 'Bếp 5 sao'], ARRAY['valorant', 'lol', 'cs2', 'pubg-pc', 'lien-quan', 'toc-chien'], '/images/cyber-arena.jpg', 'official_partner', 495.0, 11, 7, '11111111-1111-4111-8111-111111111101', NOW() - INTERVAL '15 days'),
        ('22222222-2222-4222-8222-222222222221', '1990s-mini-cyber-hang-bong-hoan-kiem', '1990s Mini Cyber Hàng Bông', 'mini_cyber', 'HN', 'Hoàn Kiếm', 'Hoàn Kiếm, Phố Cổ, Hàng Bông, Cửa Nam', 'Hàng Bông', 'Tầng 2 Ngõ Tạm Thương, Hàng Bông, Hoàn Kiếm, Hà Nội', 'ngo_xe_may', 'Vào Ngõ Tạm Thương 25m cầu thang bên phải lên tầng 2.', 'Gửi xe ngay đầu ngõ Phố Cổ 10k/lượt', ST_SetSRID(ST_MakePoint(105.8458, 21.0314), 4326)::geography, 48, 12000, 20000, 50000, 'ICAfe8', TRUE, TRUE, ARRAY['Trung tâm Phố Cổ', 'Màn 240Hz', 'Trà chanh & bánh mì'], ARRAY['lol', 'valorant', 'cs2', 'genshin'], '/images/mini-cyber.jpg', 'community_verified', 212.0, 3, 2, '11111111-1111-4111-8111-111111111102', NOW() - INTERVAL '4 days'),
        ('22222222-2222-4222-8222-222222222222', 'titan-gaming-truong-dinh-hoang-mai', 'Titan Gaming Trương Định', 'mini_cyber', 'HN', 'Hoàng Mai', 'Hoàng Mai, Trương Định, Tân Mai, Bến xe Giáp Bát', 'Tân Mai', '284 Trương Định, Tương Mai, Hoàng Mai, Hà Nội', 'mat_tien', 'Mặt phố Trương Định gần ngã ba Tân Mai.', 'Để xe máy miễn phí trước cửa có bảo vệ', ST_SetSRID(ST_MakePoint(105.8476, 20.9858), 4326)::geography, 80, 9000, 16000, 42000, 'Gcafe', TRUE, TRUE, ARRAY['Giá hợp lý khu Nam', 'Màn 180Hz-240Hz', 'Phòng lạnh riêng'], ARRAY['lol', 'valorant', 'cs2', 'lien-quan', 'pubg-mobile'], '/images/mini-cyber.jpg', 'community_verified', 224.0, 4, 2, '11111111-1111-4111-8111-111111111105', NOW() - INTERVAL '9 days'),
        ('22222222-2222-4222-8222-222222222223', 'dragon-cyber-co-linh-long-bien', 'Dragon Cyber Cổ Linh — Long Biên', 'esports_arena', 'HN', 'Long Biên', 'Long Biên, Cổ Linh, Aeon Mall, Cầu Vĩnh Tuy', 'Long Biên', '118 Cổ Linh, Thạch Bàn, Long Biên, Hà Nội', 'mat_tien', 'Cách Aeon Mall Long Biên 300m hướng cầu Vĩnh Tuy.', 'Bãi đỗ xe rộng miễn phí cả ô tô và xe máy', ST_SetSRID(ST_MakePoint(105.8995, 21.0241), 4326)::geography, 130, 10000, 22000, 50000, 'Gcafe', TRUE, TRUE, ARRAY['Phòng 5v5 riêng', 'Khu Cafe Mobile Wi-Fi 6', 'Bãi ô tô miễn phí'], ARRAY['lol', 'valorant', 'cs2', 'pubg-pc', 'lien-quan'], '/images/cyber-arena.jpg', 'community_verified', 238.0, 4, 3, '11111111-1111-4111-8111-111111111101', NOW() - INTERVAL '10 days'),
        ('22222222-2222-4222-8222-222222222224', 'fpt-hoa-lac-cyber-hub-thach-that', 'Hòa Lạc Cyber Hub — ĐH FPT', 'mini_cyber', 'HN', 'Thạch Thất', 'Hòa Lạc, Đại học FPT, Khu Công nghệ cao', 'Thạch Hòa', 'Khu Tân Xã gần cổng sau ĐH FPT Hòa Lạc, Thạch Thất, Hà Nội', 'ngo_oto', 'Đường Tân Xã rẽ vào 100m cạnh khu trọ sinh viên FPT.', 'Sân để xe rộng miên man miễn phí', ST_SetSRID(ST_MakePoint(105.5270, 21.0135), 4326)::geography, 65, 8000, 15000, 38000, 'ICAfe8', TRUE, TRUE, ARRAY['Điểm hẹn anh em FPTU', 'Khu Mobile Sofa Wi-Fi 6', 'Phục vụ đêm thi'], ARRAY['lol', 'valorant', 'cs2', 'lien-quan', 'toc-chien'], '/images/mini-cyber.jpg', 'pending_review', 145.0, 2, 1, '11111111-1111-4111-8111-111111111105', NULL)
      ON CONFLICT (id) DO NOTHING;

      INSERT INTO venue_zones (venue_id, zone_name, price_per_hour_vnd, pc_count, cpu_spec, gpu_spec, ram_gb, monitor_hz, monitor_spec, gear_spec)
      SELECT v.venue_id::uuid, v.zone_name, v.price_per_hour_vnd, v.pc_count, v.cpu_spec, v.gpu_spec, v.ram_gb, v.monitor_hz, v.monitor_spec, v.gear_spec
      FROM (VALUES
        ('22222222-2222-4222-8222-222222222211', 'Pro Stage 360Hz', 26000, 40, 'Intel Core i7-14700F', 'RTX 4070 12GB', 32, 360, 'Zowie XL2566K 360Hz', 'Logitech G Pro X + Wooting'),
        ('22222222-2222-4222-8222-222222222211', 'Standard Non-Smoking', 12000, 120, 'Intel Core i5-13400F', 'RTX 4060 8GB', 32, 240, 'LG UltraGear 240Hz IPS', 'Logitech G304 + Phím cơ'),
        ('22222222-2222-4222-8222-222222222212', 'Phòng Lạnh FPS', 18000, 35, 'Intel Core i5-13400F', 'RTX 4060 8GB', 32, 240, 'AOC 240Hz IPS', 'Razer DeathAdder V3'),
        ('22222222-2222-4222-8222-222222222212', 'Dàn Phổ Thông', 9500, 50, 'Intel Core i5-12400F', 'RTX 3060 12GB', 16, 180, 'ViewSonic 180Hz', 'Logitech G102 Gen2'),
        ('22222222-2222-4222-8222-222222222213', 'Vikings Pro 360Hz', 29000, 50, 'Intel Core i7-14700KF', 'RTX 4070 Super', 32, 360, 'Zowie XL2566K 360Hz', 'Logitech G Pro X 2'),
        ('22222222-2222-4222-8222-222222222213', 'Standard Zone', 13000, 190, 'Intel Core i5-13400F', 'RTX 4060 8GB', 32, 240, 'ASUS TUF 240Hz', 'DareU Pro Gaming'),
        ('22222222-2222-4222-8222-222222222214', 'VIP Zone 240Hz', 24000, 40, 'Intel Core i7-13700F', 'RTX 4060 Ti', 32, 240, 'ASUS ROG 240Hz', 'Razer Viper V3'),
        ('22222222-2222-4222-8222-222222222214', 'MOBA Zone', 12000, 110, 'Intel Core i5-12400F', 'RTX 3060 12GB', 16, 180, 'LG UltraGear 180Hz', 'Logitech G403 Hero'),
        ('22222222-2222-4222-8222-222222222215', 'Streaming & Tournament', 24000, 40, 'Intel Core i7-13700K', 'RTX 4070 12GB', 32, 360, 'Zowie 360Hz', 'HyperX Cloud III + Superlight'),
        ('22222222-2222-4222-8222-222222222215', 'Phổ Thông 240Hz', 11000, 150, 'Intel Core i5-12400F', 'RTX 3060 12GB', 16, 240, 'MSI 240Hz IPS', 'Logitech G102'),
        ('22222222-2222-4222-8222-222222222216', 'Dàn VIP Cầu Diễn', 19000, 35, 'Intel Core i5-13400F', 'RTX 4060 8GB', 32, 240, 'AOC 240Hz', 'Zowie EC2'),
        ('22222222-2222-4222-8222-222222222216', 'Dàn Thường', 10000, 60, 'Intel Core i5-12400F', 'RTX 3060 12GB', 16, 180, 'ASUS 180Hz', 'Logitech G102'),
        ('22222222-2222-4222-8222-222222222217', 'Dàn VIP Sinh Viên', 12000, 20, 'Intel Core i5-12400F', 'RTX 3060 12GB', 16, 240, 'ViewSonic 240Hz', 'Logitech G403 + Akko'),
        ('22222222-2222-4222-8222-222222222217', 'Dàn Thường Ao Sen', 7500, 22, 'Intel Core i3-12100F', 'GTX 1660 Super', 16, 165, 'HKC 165Hz', 'Fuhlen L102'),
        ('22222222-2222-4222-8222-222222222218', 'Tầng 2 Mới Lắp', 11000, 16, 'Intel Core i5-12400F', 'RTX 3060 12GB', 16, 180, 'AOC 180Hz IPS', 'Logitech G304'),
        ('22222222-2222-4222-8222-222222222218', 'Dàn 7k Sinh Viên', 7000, 20, 'Intel Core i3-10105F', 'GTX 1660 Super', 16, 144, 'Samsung 144Hz', 'Fuhlen L102'),
        ('22222222-2222-4222-8222-222222222219', 'Phòng Lạnh Hồ Tây', 18000, 30, 'Intel Core i5-13400F', 'RTX 4060 8GB', 32, 240, 'LG UltraGear 240Hz', 'Razer Cobra'),
        ('22222222-2222-4222-8222-222222222219', 'Dàn Standard', 10000, 40, 'Intel Core i5-12400F', 'RTX 3060 12GB', 16, 165, 'ViewSonic 165Hz', 'Logitech G102'),
        ('22222222-2222-4222-8222-222222222220', 'OEG Pro Stage', 32000, 50, 'Intel Core i7-14700KF', 'RTX 4070 Ti Super', 32, 360, 'Zowie XL2566K 360Hz', 'Wooting 60HE + G Pro X 2'),
        ('22222222-2222-4222-8222-222222222220', 'Standard Zone', 15000, 150, 'Intel Core i5-13400F', 'RTX 4060 8GB', 32, 240, 'ASUS 240Hz IPS', 'Razer DeathAdder V3'),
        ('22222222-2222-4222-8222-222222222221', 'Phố Cổ Zone', 12000, 48, 'Intel Core i5-12400F', 'RTX 3060 12GB', 16, 240, 'AOC 240Hz', 'Logitech G304 + Phím cơ'),
        ('22222222-2222-4222-8222-222222222222', 'Dàn VIP Trương Định', 16000, 30, 'Intel Core i5-13400F', 'RTX 4060 8GB', 32, 240, 'MSI 240Hz', 'Razer Viper'),
        ('22222222-2222-4222-8222-222222222222', 'Dàn Thường', 9000, 50, 'Intel Core i5-11400F', 'GTX 1660 Super', 16, 180, 'AOC 180Hz', 'Logitech G102'),
        ('22222222-2222-4222-8222-222222222223', 'Arena Long Biên', 22000, 40, 'Intel Core i7-13700F', 'RTX 4070 12GB', 32, 360, 'Zowie 360Hz', 'Logitech G Pro X'),
        ('22222222-2222-4222-8222-222222222223', 'Standard Zone', 10000, 90, 'Intel Core i5-12400F', 'RTX 3060 12GB', 16, 180, 'LG UltraGear 180Hz', 'Logitech G102'),
        ('22222222-2222-4222-8222-222222222224', 'FPTU Tryhard Zone', 15000, 25, 'Intel Core i5-13400F', 'RTX 4060 8GB', 32, 240, 'ASUS 240Hz', 'Logitech G304'),
        ('22222222-2222-4222-8222-222222222224', 'Dàn Sinh Viên', 8000, 40, 'Intel Core i5-12400F', 'RTX 3050 8GB', 16, 165, 'AOC 165Hz', 'DareU EK87 + G102')
      ) AS v(venue_id, zone_name, price_per_hour_vnd, pc_count, cpu_spec, gpu_spec, ram_gb, monitor_hz, monitor_spec, gear_spec)
      WHERE EXISTS (SELECT 1 FROM cyber_venues cv WHERE cv.id = v.venue_id::uuid)
        AND NOT EXISTS (SELECT 1 FROM venue_zones vz WHERE vz.venue_id = v.venue_id::uuid AND vz.zone_name = v.zone_name);

      INSERT INTO venue_verifications (venue_id, user_id, vote_type, distance_meters, is_gps_verified, has_photo_proof, price_confirmed_vnd, applied_score, comment)
      VALUES
        ('22222222-2222-4222-8222-222222222217', '11111111-1111-4111-8111-111111111105', 'approve', 24.0, TRUE, TRUE, 7500, 92.0, 'Ngõ Ao Sen cạnh ĐH Kiến Trúc, giá 7.5k rất hợp túi tiền sinh viên.'),
        ('22222222-2222-4222-8222-222222222218', '11111111-1111-4111-8111-111111111105', 'approve', 19.5, TRUE, TRUE, 7000, 90.0, 'Đoạn Triều Khúc tầng 1 có Wi-Fi riêng cho Liên Quân.'),
        ('22222222-2222-4222-8222-222222222224', '11111111-1111-4111-8111-111111111105', 'approve', 31.0, TRUE, TRUE, 8000, 94.0, 'Sát ký túc xá FPT Hòa Lạc, màn 240Hz mượt.')
      ON CONFLICT (venue_id, user_id) DO NOTHING;
    `);

    await importHanoiRealVenues(client);

    // 5. Migration 005: LFG Arena End-User v2 (Lifecycle, Approval, Readiness GPS, Feedback)
    await client.query(`
      ALTER TABLE users ADD COLUMN IF NOT EXISTS lfg_completed_count INT NOT NULL DEFAULT 0;
      ALTER TABLE users ADD COLUMN IF NOT EXISTS lfg_noshow_count INT NOT NULL DEFAULT 0;
      ALTER TABLE users ADD COLUMN IF NOT EXISTS lfg_commend_count INT NOT NULL DEFAULT 0;

      ALTER TABLE lfg_parties ADD COLUMN IF NOT EXISTS join_policy VARCHAR(16) NOT NULL DEFAULT 'instant';
      ALTER TABLE lfg_parties ADD COLUMN IF NOT EXISTS scheduled_at TIMESTAMPTZ;
      ALTER TABLE lfg_parties ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ;
      ALTER TABLE lfg_parties ADD COLUMN IF NOT EXISTS is_instant_now BOOLEAN NOT NULL DEFAULT FALSE;
      ALTER TABLE lfg_parties ADD COLUMN IF NOT EXISTS lobby_code VARCHAR(80) NOT NULL DEFAULT '';
      ALTER TABLE lfg_parties ADD COLUMN IF NOT EXISTS voice_link VARCHAR(255) NOT NULL DEFAULT '';
      ALTER TABLE lfg_parties ADD COLUMN IF NOT EXISTS seat_info VARCHAR(120) NOT NULL DEFAULT '';

      DO $$
      DECLARE
        r RECORD;
      BEGIN
        FOR r IN
          SELECT conname
          FROM pg_constraint
          WHERE conrelid = 'lfg_parties'::regclass
            AND contype = 'c'
            AND pg_get_constraintdef(oid) LIKE '%status%'
        LOOP
          EXECUTE format('ALTER TABLE lfg_parties DROP CONSTRAINT IF EXISTS %I', r.conname);
        END LOOP;
      END $$;

      ALTER TABLE lfg_parties
        ADD CONSTRAINT lfg_parties_status_check
        CHECK (status IN ('open', 'full', 'ready_check', 'in_progress', 'completed', 'expired', 'cancelled', 'closed'));

      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM pg_constraint
          WHERE conrelid = 'lfg_parties'::regclass
            AND conname = 'lfg_parties_join_policy_check'
        ) THEN
          ALTER TABLE lfg_parties
            ADD CONSTRAINT lfg_parties_join_policy_check
            CHECK (join_policy IN ('instant', 'approval'));
        END IF;
      END $$;

      ALTER TABLE lfg_members ADD COLUMN IF NOT EXISTS member_status VARCHAR(16) NOT NULL DEFAULT 'joined';
      ALTER TABLE lfg_members ADD COLUMN IF NOT EXISTS readiness VARCHAR(20) NOT NULL DEFAULT 'idle';
      ALTER TABLE lfg_members ADD COLUMN IF NOT EXISTS join_note VARCHAR(160) NOT NULL DEFAULT '';
      ALTER TABLE lfg_members ADD COLUMN IF NOT EXISTS arrived_at TIMESTAMPTZ;
      ALTER TABLE lfg_members ADD COLUMN IF NOT EXISTS arrival_distance_meters NUMERIC(8,1);

      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM pg_constraint
          WHERE conrelid = 'lfg_members'::regclass
            AND conname = 'lfg_members_status_check'
        ) THEN
          ALTER TABLE lfg_members
            ADD CONSTRAINT lfg_members_status_check
            CHECK (member_status IN ('pending', 'joined', 'rejected'));
        END IF;

        IF NOT EXISTS (
          SELECT 1 FROM pg_constraint
          WHERE conrelid = 'lfg_members'::regclass
            AND conname = 'lfg_members_readiness_check'
        ) THEN
          ALTER TABLE lfg_members
            ADD CONSTRAINT lfg_members_readiness_check
            CHECK (readiness IN ('idle', 'ready', 'on_the_way', 'arrived_gps'));
        END IF;
      END $$;

      ALTER TABLE lfg_messages ADD COLUMN IF NOT EXISTS message_type VARCHAR(24) NOT NULL DEFAULT 'text';

      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM pg_constraint
          WHERE conrelid = 'lfg_messages'::regclass
            AND conname = 'lfg_messages_type_check'
        ) THEN
          ALTER TABLE lfg_messages
            ADD CONSTRAINT lfg_messages_type_check
            CHECK (message_type IN ('text', 'system', 'quick_reply', 'seat_update'));
        END IF;
      END $$;

      CREATE TABLE IF NOT EXISTS lfg_feedback (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        party_id UUID NOT NULL REFERENCES lfg_parties(id) ON DELETE CASCADE,
        from_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        target_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        rating_type VARCHAR(16) NOT NULL CHECK (rating_type IN ('commend', 'no_show')),
        comment VARCHAR(160) NOT NULL DEFAULT '',
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        UNIQUE (party_id, from_user_id, target_user_id)
      );

      CREATE INDEX IF NOT EXISTS idx_lfg_parties_active ON lfg_parties (status, expires_at, created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_lfg_members_party_status ON lfg_members (party_id, member_status, joined_at ASC);
      CREATE INDEX IF NOT EXISTS idx_lfg_messages_party_created ON lfg_messages (party_id, created_at ASC);
      CREATE INDEX IF NOT EXISTS idx_lfg_feedback_target ON lfg_feedback (target_user_id, rating_type);

      UPDATE lfg_parties
      SET seat_info = CASE id::text
            WHEN '33333333-3333-4333-8333-333333333301' THEN 'Dãy B12–B16 Khu 360Hz (Tầng 3)'
            WHEN '33333333-3333-4333-8333-333333333302' THEN 'Bàn Sofa S04 Khu Wi-Fi 6'
            WHEN '33333333-3333-4333-8333-333333333303' THEN 'Dãy Tầng 2 màn 240Hz'
            ELSE seat_info
          END,
          lobby_code = CASE id::text
            WHEN '33333333-3333-4333-8333-333333333304' THEN 'XCORE-WR88'
            ELSE lobby_code
          END
      WHERE seat_info = '' AND lobby_code = '';

      ALTER TABLE social_posts ADD COLUMN IF NOT EXISTS rating_stars SMALLINT;
      ALTER TABLE social_posts ADD COLUMN IF NOT EXISTS reported_price_vnd INT;
      ALTER TABLE social_posts ADD COLUMN IF NOT EXISTS experience_tags TEXT[] NOT NULL DEFAULT '{}';
      ALTER TABLE social_posts ADD COLUMN IF NOT EXISTS image_url TEXT;
      ALTER TABLE social_posts ADD COLUMN IF NOT EXISTS linked_party_id UUID REFERENCES lfg_parties(id) ON DELETE SET NULL;
      ALTER TABLE social_posts ADD COLUMN IF NOT EXISTS is_verified_visit BOOLEAN NOT NULL DEFAULT FALSE;
      ALTER TABLE social_posts ADD COLUMN IF NOT EXISTS comments_count INT NOT NULL DEFAULT 0;
      ALTER TABLE social_posts ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ;

      UPDATE social_posts
      SET updated_at = created_at
      WHERE updated_at IS NULL OR created_at < '2026-12-24T00:00:00Z'::timestamptz;

      ALTER TABLE social_posts ALTER COLUMN updated_at SET DEFAULT NOW();

      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM pg_constraint
          WHERE conrelid = 'social_posts'::regclass
            AND conname = 'social_posts_rating_stars_check'
        ) THEN
          ALTER TABLE social_posts
            ADD CONSTRAINT social_posts_rating_stars_check
            CHECK (rating_stars IS NULL OR (rating_stars >= 1 AND rating_stars <= 5));
        END IF;

        IF NOT EXISTS (
          SELECT 1 FROM pg_constraint
          WHERE conrelid = 'social_posts'::regclass
            AND conname = 'social_posts_reported_price_check'
        ) THEN
          ALTER TABLE social_posts
            ADD CONSTRAINT social_posts_reported_price_check
            CHECK (reported_price_vnd IS NULL OR (reported_price_vnd >= 0 AND reported_price_vnd <= 500000));
        END IF;
      END $$;

      CREATE TABLE IF NOT EXISTS social_post_likes (
        post_id UUID NOT NULL REFERENCES social_posts(id) ON DELETE CASCADE,
        user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        PRIMARY KEY (post_id, user_id)
      );

      CREATE TABLE IF NOT EXISTS social_post_comments (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        post_id UUID NOT NULL REFERENCES social_posts(id) ON DELETE CASCADE,
        user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        content TEXT NOT NULL,
        is_hidden BOOLEAN NOT NULL DEFAULT FALSE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS social_post_bookmarks (
        post_id UUID NOT NULL REFERENCES social_posts(id) ON DELETE CASCADE,
        user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        PRIMARY KEY (post_id, user_id)
      );

      CREATE TABLE IF NOT EXISTS social_post_reports (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        post_id UUID NOT NULL REFERENCES social_posts(id) ON DELETE CASCADE,
        reporter_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        reason VARCHAR(64) NOT NULL,
        detail TEXT NOT NULL DEFAULT '',
        status VARCHAR(24) NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'reviewed', 'dismissed')),
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        UNIQUE (post_id, reporter_id)
      );

      CREATE INDEX IF NOT EXISTS idx_social_posts_feed ON social_posts (is_hidden, created_at DESC, id DESC);
      CREATE INDEX IF NOT EXISTS idx_social_posts_tag_created ON social_posts (post_tag, created_at DESC) WHERE is_hidden = FALSE;
      CREATE INDEX IF NOT EXISTS idx_social_posts_venue ON social_posts (venue_id, created_at DESC) WHERE venue_id IS NOT NULL;
      CREATE INDEX IF NOT EXISTS idx_social_posts_author ON social_posts (author_id, created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_social_post_comments_post ON social_post_comments (post_id, created_at ASC) WHERE is_hidden = FALSE;
      CREATE INDEX IF NOT EXISTS idx_social_post_bookmarks_user ON social_post_bookmarks (user_id, created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_social_post_reports_post ON social_post_reports (post_id, status);

      UPDATE social_posts sp
      SET is_verified_visit = TRUE
      WHERE sp.venue_id IS NOT NULL
        AND sp.is_verified_visit = FALSE
        AND EXISTS (
          SELECT 1 FROM venue_verifications vv
          WHERE vv.venue_id = sp.venue_id
            AND vv.user_id = sp.author_id
            AND vv.is_gps_verified = TRUE
        );
    `);
  } finally {
    client.release();
  }
}

export async function ensureExtendedSchema(): Promise<void> {
  if (!bootstrapPromise) {
    bootstrapPromise = runBootstrap().catch((err) => {
      bootstrapPromise = null;
      throw err;
    });
  }
  return bootstrapPromise;
}

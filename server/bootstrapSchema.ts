import { pool } from './db.js';
import { hashPassword } from './authUtils.js';

let bootstrapPromise: Promise<void> | null = null;

async function runBootstrap(): Promise<void> {
  const client = await pool.connect();
  try {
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
        ('roles_permissions', 'Phân quyền Vai trò & Ma trận CRUD', 'Hệ thống', 'Tạo vai trò mới và phân quyền Create/Read/Update/Delete chi tiết từng chức năng.', 7)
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
          WHEN r.code = 'content_manager' AND f.code IN ('game_catalog', 'cyber_venues', 'venue_verification', 'lfg_parties', 'social_posts') THEN TRUE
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

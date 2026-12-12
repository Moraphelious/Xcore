-- Xcore Migration 002: Auth, Sessions, Granular Per-Feature RBAC CRUD, Content Moderation & User GPS Home Location
-- Fully idempotent: safe to run multiple times on Neon, Supabase, or local Docker PostGIS.

CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Roles
CREATE TABLE IF NOT EXISTS roles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code VARCHAR(40) UNIQUE NOT NULL,
    name VARCHAR(80) NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    is_system BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Application Features Registry (for Per-Feature CRUD Matrix)
CREATE TABLE IF NOT EXISTS app_features (
    code VARCHAR(48) PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    module_group VARCHAR(48) NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    sort_order INT NOT NULL DEFAULT 0
);

-- 3. Role x Feature CRUD Permission Matrix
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

-- 4. Alter Users with Auth, RBAC Role, Active flag & PostGIS Home Location
ALTER TABLE users ADD COLUMN IF NOT EXISTS email VARCHAR(120) UNIQUE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS password_hash TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS role_id UUID REFERENCES roles(id) ON DELETE SET NULL;
ALTER TABLE users ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS home_location GEOGRAPHY(Point, 4326);
ALTER TABLE users ADD COLUMN IF NOT EXISTS location_updated_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_users_home_location ON users USING GIST (home_location);

-- 5. User Sessions
CREATE TABLE IF NOT EXISTS user_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash VARCHAR(128) UNIQUE NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_user_sessions_user_id ON user_sessions (user_id);
CREATE INDEX IF NOT EXISTS idx_user_sessions_expires_at ON user_sessions (expires_at);

-- 6. Social Posts Moderation Flag
ALTER TABLE social_posts ADD COLUMN IF NOT EXISTS is_hidden BOOLEAN NOT NULL DEFAULT FALSE;

-- 7. Seed Default Roles
INSERT INTO roles (id, code, name, description, is_system) VALUES
  ('33333333-3333-4333-8333-333333333301', 'super_admin', 'Super Admin', 'Toàn quyền kiểm soát hệ thống, nội dung, tài khoản và phân quyền CRUD.', TRUE),
  ('33333333-3333-4333-8333-333333333302', 'content_manager', 'Quản Lý Nội Dung & Game', 'Quản lý danh mục game, duyệt quán nét, kiểm duyệt kèo LFG và bảng tin.', TRUE),
  ('33333333-3333-4333-8333-333333333303', 'local_scout', 'Thổ Địa / Scout', 'Thành viên đóng góp và check-in GPS xác thực quán nét tại khu vực.', FALSE),
  ('33333333-3333-4333-8333-333333333304', 'gamer', 'Game Thủ Thành Viên', 'Thành viên tham gia CyberMap, LFG và Social Pulse.', TRUE)
ON CONFLICT (code) DO NOTHING;

-- 8. Seed Default Named App Features
INSERT INTO app_features (code, name, module_group, description, sort_order) VALUES
  ('game_catalog', 'Quản lý Danh mục Game', 'Nội dung', 'Thêm, sửa, xóa tựa game PC/Mobile/Cross và danh sách role trong hệ thống.', 1),
  ('cyber_venues', 'Quản lý Quán Nét / CyberMap', 'Bản đồ', 'Quản lý danh sách quán nét, cập nhật thông tin địa điểm, giá VNĐ/giờ.', 2),
  ('venue_verification', 'Duyệt Tích Xanh & GPS Check-in', 'Bản đồ', 'Kiểm duyệt trạng thái Tích Xanh, Tích Vàng hoặc đánh dấu quán cần xác minh lại.', 3),
  ('lfg_parties', 'Quản lý Phòng Tìm Team (LFG)', 'Cộng đồng', 'Theo dõi, đóng/mở hoặc xóa các phòng tìm đồng đội LFG vi phạm.', 4),
  ('social_posts', 'Kiểm duyệt Bảng Tin (Social Pulse)', 'Cộng đồng', 'Ẩn/hiện hoặc xóa bài đăng cộng đồng trên Bảng Tin.', 5),
  ('users_accounts', 'Quản lý Tài khoản Người dùng', 'Hệ thống', 'Xem danh sách tài khoản, gán vai trò, khóa/mở khóa và điều chỉnh trọng số.', 6),
  ('roles_permissions', 'Phân quyền Vai trò & Ma trận CRUD', 'Hệ thống', 'Tạo vai trò mới và phân quyền Create/Read/Update/Delete chi tiết từng chức năng.', 7)
ON CONFLICT (code) DO NOTHING;

-- 9. Seed Default Role x Feature CRUD Matrix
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

-- Xcore Migration 003:
-- 1. Vietnam 34 Administrative Regions (post-07/2025 2-tier model) + PostGIS GPS resolution
-- 2. Hà Nội First Curated CyberMap Pack (14 additional venues across key Hà Nội clusters)
-- 3. Scale Performance Indexes (7 missing foreign/filter/sort indexes) + updated_at for Delta Sync
-- 4. Internal Error Tracker (system_error_logs) + Admin Audit Log (admin_audit_logs) + RBAC system_errors feature
-- Fully idempotent for Neon, Supabase, and Local Docker PostGIS.

CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Vietnam 34 Administrative Regions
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
    -- 6 Centrally-Run Municipalities
    ('HN', 'TP. Hà Nội', 'Hà Nội', 'municipality', ST_SetSRID(ST_MakePoint(105.8180, 21.0180), 4326)::geography, ST_MakeEnvelope(105.28, 20.56, 106.02, 21.39, 4326), 12.60, TRUE, 1),
    ('HCM', 'TP. Hồ Chí Minh', 'TP.HCM', 'municipality', ST_SetSRID(ST_MakePoint(106.6880, 10.7880), 4326)::geography, ST_MakeEnvelope(106.35, 10.37, 107.18, 11.20, 4326), 12.50, TRUE, 2),
    ('DN', 'TP. Đà Nẵng', 'Đà Nẵng', 'municipality', ST_SetSRID(ST_MakePoint(108.1920, 16.0540), 4326)::geography, ST_MakeEnvelope(107.82, 15.85, 108.40, 16.25, 4326), 12.40, TRUE, 3),
    ('HP', 'TP. Hải Phòng', 'Hải Phòng', 'municipality', ST_SetSRID(ST_MakePoint(106.6881, 20.8449), 4326)::geography, ST_MakeEnvelope(106.42, 20.62, 106.92, 21.00, 4326), 12.20, FALSE, 4),
    ('HUE', 'TP. Huế', 'Huế', 'municipality', ST_SetSRID(ST_MakePoint(107.5909, 16.4637), 4326)::geography, ST_MakeEnvelope(107.02, 15.99, 108.12, 16.74, 4326), 12.20, FALSE, 5),
    ('CT', 'TP. Cần Thơ', 'Cần Thơ', 'municipality', ST_SetSRID(ST_MakePoint(105.7469, 10.0452), 4326)::geography, ST_MakeEnvelope(105.22, 9.75, 106.08, 10.32, 4326), 12.20, FALSE, 6),

    -- 28 Provinces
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

-- 2. Drop rigid city_code CHECK constraints on users, cyber_venues, lfg_parties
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

-- 3. Add Delta Sync updated_at & neighborhood area_alias to cyber_venues
ALTER TABLE cyber_venues ADD COLUMN IF NOT EXISTS area_alias VARCHAR(120) NOT NULL DEFAULT '';
ALTER TABLE cyber_venues ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

-- Populate aliases on existing Hà Nội / HCM / ĐN seeds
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

-- 4. Performance Indexes (7 missing scale indexes + Delta Sync index)
CREATE INDEX IF NOT EXISTS idx_venue_zones_venue_id ON venue_zones (venue_id);
CREATE INDEX IF NOT EXISTS idx_venue_verifications_venue_id ON venue_verifications (venue_id);
CREATE INDEX IF NOT EXISTS idx_venue_verifications_user_id ON venue_verifications (user_id);
CREATE INDEX IF NOT EXISTS idx_lfg_parties_venue_status ON lfg_parties (venue_id, status);
CREATE INDEX IF NOT EXISTS idx_lfg_parties_city_created ON lfg_parties (city_code, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_linked_accounts_user_game ON linked_game_accounts (user_id, game_slug);
CREATE INDEX IF NOT EXISTS idx_social_posts_visible_created ON social_posts (is_hidden, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_cyber_venues_city_updated ON cyber_venues (city_code, updated_at DESC);

-- 5. Hà Nội First Curated Pack (14 additional realistic venues covering 11 Hà Nội clusters)
-- NOTE: Does NOT alter existing seed 22222222-...-2203 so automated PostGIS Tích Xanh tests stay untouched.
INSERT INTO cyber_venues (
    id, slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
    alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
    min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
    amenities, supported_games, cover_image_url, verification_status, trust_score,
    verified_voter_count, gps_checkin_count, submitted_by, verified_at
) VALUES
  (
    '22222222-2222-4222-8222-222222222211',
    'gamingx-cau-giay-duong-khue',
    'GamingX Arena Cầu Giấy',
    'esports_arena', 'HN', 'Cầu Giấy', 'Cầu Giấy, Dương Khuê, Mai Dịch, Hồ Tùng Mậu', 'Mai Dịch',
    'Số 12 Dương Khuê, Mai Dịch, Cầu Giấy, Hà Nội',
    'mat_tien', 'Mặt phố Dương Khuê gần Đại học Thương Mại, biển LED xanh lớn dễ thấy.',
    'Hầm gửi xe miễn phí qua đêm cho hội viên',
    ST_SetSRID(ST_MakePoint(105.7745, 21.0369), 4326)::geography,
    160, 12000, 26000, 58000, 'Gcafe', TRUE, TRUE,
    ARRAY['Màn 360Hz Zowie', 'Phòng VIP 5v5', 'Khu Mobile Sofa Wi-Fi 6', 'Đồ ăn nóng 24/7'],
    ARRAY['valorant', 'lol', 'cs2', 'pubg-pc', 'lien-quan', 'toc-chien'],
    '/images/cyber-arena.jpg', 'community_verified', 295.0, 5, 4, '11111111-1111-4111-8111-111111111101', NOW() - INTERVAL '11 days'
  ),
  (
    '22222222-2222-4222-8222-222222222212',
    'pegasus-club-ngoxuanthuy-cau-giay',
    'Pegasus Cyber Club Xuân Thủy',
    'mini_cyber', 'HN', 'Cầu Giấy', 'Cầu Giấy, Xuân Thủy, Sư Phạm, Quốc Gia', 'Dịch Vọng Hậu',
    'Ngõ 165 Xuân Thủy, Cầu Giấy, Hà Nội',
    'ngo_oto', 'Cạnh chợ Nhà Xanh đi vào Ngõ 165 tầm 40m bên tay trái.',
    'Sân để xe máy rộng, vé 5k ban ngày / miễn phí đêm',
    ST_SetSRID(ST_MakePoint(105.7834, 21.0368), 4326)::geography,
    85, 9500, 18000, 45000, 'Gcafe', TRUE, TRUE,
    ARRAY['Phòng không hút thuốc', 'Điều hòa mát sâu', 'Sạc nhanh 65W'],
    ARRAY['lol', 'valorant', 'cs2', 'lien-quan', 'toc-chien'],
    '/images/mini-cyber.jpg', 'community_verified', 240.0, 4, 3, '11111111-1111-4111-8111-111111111101', NOW() - INTERVAL '8 days'
  ),
  (
    '22222222-2222-4222-8222-222222222213',
    'vikings-le-thanh-nghi-bach-kinh-xay',
    'Vikings Gaming Lê Thanh Nghị',
    'esports_arena', 'HN', 'Hai Bà Trưng', 'Bách Kinh Xây, Lê Thanh Nghị, Bách Khoa', 'Bách Khoa',
    '195 Lê Thanh Nghị, Hai Bà Trưng, Hà Nội',
    'mat_tien', 'Đối diện sân vận động Bách Khoa, mặt phố Lê Thanh Nghị.',
    'Hầm gửi xe 2 tầng rộng rãi',
    ST_SetSRID(ST_MakePoint(105.8472, 21.0024), 4326)::geography,
    240, 13000, 29000, 62000, 'Gcafe', TRUE, TRUE,
    ARRAY['Sân khấu 5v5', 'RTX 4070 Super', 'Màn 360Hz', 'Bếp Vikings 24/7'],
    ARRAY['valorant', 'lol', 'cs2', 'pubg-pc', 'lien-quan'],
    '/images/cyber-arena.jpg', 'official_partner', 485.0, 10, 7, '11111111-1111-4111-8111-111111111105', NOW() - INTERVAL '20 days'
  ),
  (
    '22222222-2222-4222-8222-222222222214',
    'cybercore-chua-lang-dong-da',
    'CyberCore Stadium Chùa Láng',
    'esports_arena', 'HN', 'Đống Đa', 'Đống Đa, Chùa Láng, Ngoại Thương, Luật', 'Láng Thượng',
    'Số 84 Chùa Láng, Láng Thượng, Đống Đa, Hà Nội',
    'mat_tien', 'Giữa phố Chùa Láng, cách ĐH Ngoại Thương 180m.',
    'Gửi xe miễn phí tầng hầm cho khách chơi trên 3 giờ',
    ST_SetSRID(ST_MakePoint(105.8049, 21.0235), 4326)::geography,
    150, 12000, 24000, 52000, 'ICAfe8', TRUE, TRUE,
    ARRAY['Couple Zone', 'Khu Mobile Wi-Fi 6', 'Ghế Ergonomic', 'Không khói thuốc'],
    ARRAY['lol', 'valorant', 'genshin', 'lien-quan', 'toc-chien'],
    '/images/cyber-arena.jpg', 'community_verified', 274.0, 4, 3, '11111111-1111-4111-8111-111111111102', NOW() - INTERVAL '7 days'
  ),
  (
    '22222222-2222-4222-8222-222222222215',
    'gamehome-my-dinh-le-duc-tho',
    'GameHome Center Mỹ Đình',
    'esports_arena', 'HN', 'Nam Từ Liêm', 'Mỹ Đình, Lê Đức Thọ, Hàm Nghi, Sân Mỹ Đình', 'Mỹ Đình 2',
    '19 Hồ Tùng Mậu / Khu đô thị Mỹ Đình 2, Nam Từ Liêm, Hà Nội',
    'ngo_oto', 'Sau tòa FLC Lê Đức Thọ, đường ô tô đỗ cửa.',
    'Bãi xe có mái che, trông 24/24',
    ST_SetSRID(ST_MakePoint(105.7689, 21.0315), 4326)::geography,
    190, 11000, 24000, 50000, 'Gcafe', TRUE, TRUE,
    ARRAY['Streaming Booth', 'Màn 240Hz-360Hz', 'Ghế Sofa Mobile'],
    ARRAY['valorant', 'cs2', 'lol', 'pubg-pc', 'pubg-mobile'],
    '/images/cyber-arena.jpg', 'community_verified', 262.0, 4, 3, '11111111-1111-4111-8111-111111111101', NOW() - INTERVAL '14 days'
  ),
  (
    '22222222-2222-4222-8222-222222222216',
    'spartacus-ho-tung-mau-bac-tu-liem',
    'Spartacus Gaming Hồ Tùng Mậu',
    'mini_cyber', 'HN', 'Bắc Từ Liêm', 'Bắc Từ Liêm, Hồ Tùng Mậu, Cầu Diễn, Tài Nguyên', 'Phú Diễn',
    '136 Hồ Tùng Mậu, Phú Diễn, Bắc Từ Liêm, Hà Nội',
    'mat_tien', 'Mặt đường Hồ Tùng Mậu cạnh ga tàu điện trên cao Cầu Diễn.',
    'Để xe tầng 1 miễn phí cho hội viên',
    ST_SetSRID(ST_MakePoint(105.7621, 21.0414), 4326)::geography,
    95, 10000, 19000, 46000, 'Gcafe', TRUE, TRUE,
    ARRAY['Gần ga Metro', 'Màn IPS 240Hz', 'Cơm trộn & trà đào ngon'],
    ARRAY['lol', 'valorant', 'cs2', 'toc-chien'],
    '/images/mini-cyber.jpg', 'community_verified', 228.0, 3, 2, '11111111-1111-4111-8111-111111111101', NOW() - INTERVAL '6 days'
  ),
  (
    '22222222-2222-4222-8222-222222222217',
    'net-co-88-ngo-ao-sen-ha-dong',
    'Net Cỏ 88 Ngõ Ao Sen — Hà Đông',
    'net_co', 'HN', 'Hà Đông', 'Hà Đông, Ao Sen, Kiến Trúc, Bưu Chính', 'Mộ Lao',
    'Số 88 Ngõ Ao Sen, Trần Phú, Hà Đông, Hà Nội',
    'ngo_xe_may', 'Đi vào Ngõ Ao Sen cạnh ĐH Kiến Trúc 120m rẽ trái ngách đầu.',
    'Sân để xe trong ngõ miễn phí, bảo vệ khóa đêm',
    ST_SetSRID(ST_MakePoint(105.7885, 20.9802), 4326)::geography,
    42, 7500, 12000, 36000, 'CSM', TRUE, FALSE,
    ARRAY['Giá sinh viên Kiến Trúc/PTIT', 'Mì xào bò 20k', 'Tai nghe HyperX'],
    ARRAY['lol', 'valorant', 'cs2', 'pubg-pc'],
    '/images/net-co.jpg', 'pending_review', 140.0, 2, 1, '11111111-1111-4111-8111-111111111105', NULL
  ),
  (
    '22222222-2222-4222-8222-222222222218',
    'net-sinh-vien-ngo-66-trieu-khuc-thanh-xuan',
    'Net Sinh Viên Ngõ 66 Triều Khúc',
    'net_co', 'HN', 'Thanh Xuân', 'Thanh Xuân, Triều Khúc, Nguyễn Trãi, Giao Thông', 'Thanh Xuân Nam',
    'Số 34 Ngõ 66 Triều Khúc, Thanh Xuân, Hà Nội',
    'ngo_xe_may', 'Đầu ngõ 66 Triều Khúc đi vào 70m đối diện ký túc xá.',
    'Để xe trước cửa có camera & khóa càng',
    ST_SetSRID(ST_MakePoint(105.7982, 20.9854), 4326)::geography,
    36, 7000, 11000, 34000, 'CSM', TRUE, TRUE,
    ARRAY['Giá rẻ 7k/h', 'Wi-Fi riêng tầng 1 cho Liên Quân', 'Màn 180Hz mới thay'],
    ARRAY['lol', 'valorant', 'lien-quan', 'free-fire'],
    '/images/net-co.jpg', 'pending_review', 135.0, 2, 1, '11111111-1111-4111-8111-111111111105', NULL
  ),
  (
    '22222222-2222-4222-8222-222222222219',
    'cyber-allgame-lac-long-quan-tay-ho',
    'AllGame Cyber Lạc Long Quân',
    'mini_cyber', 'HN', 'Tây Hồ', 'Tây Hồ, Lạc Long Quân, Hồ Tây, Võ Chí Công', 'Xuân La',
    '412 Lạc Long Quân, Nhật Tân, Tây Hồ, Hà Nội',
    'mat_tien', 'Mặt phố Lạc Long Quân nhìn thẳng sang công viên nước Hồ Tây.',
    'Sân rộng để xe máy và ô tô thoải mái',
    ST_SetSRID(ST_MakePoint(105.8112, 21.0645), 4326)::geography,
    70, 10000, 18000, 45000, 'Gcafe', TRUE, TRUE,
    ARRAY['View thoáng gần Hồ Tây', 'Không khói thuốc', 'Khu Lounge Mobile'],
    ARRAY['valorant', 'lol', 'genshin', 'toc-chien'],
    '/images/mini-cyber.jpg', 'community_verified', 218.0, 3, 2, '11111111-1111-4111-8111-111111111102', NOW() - INTERVAL '5 days'
  ),
  (
    '22222222-2222-4222-8222-222222222220',
    'oeg-stadium-kim-ma-ba-dinh',
    'OEG Stadium Ba Đình — Kim Mã',
    'esports_arena', 'HN', 'Ba Đình', 'Ba Đình, Kim Mã, Ngọc Khánh, Lotte', 'Ngọc Khánh',
    'Tầng 4 Số 521 Kim Mã, Ngọc Khánh, Ba Đình, Hà Nội',
    'mat_tien', 'Tòa nhà cạnh hồ Thủ Lệ, đi thang máy trung tâm lên tầng 4.',
    'Hầm gửi xe tiêu chuẩn trung tâm thương mại',
    ST_SetSRID(ST_MakePoint(105.8095, 21.0298), 4326)::geography,
    200, 15000, 32000, 70000, 'Gcafe', TRUE, TRUE,
    ARRAY['Sàn đấu giải 200 chỗ', 'Khu Cafe Mobile Wi-Fi 6E', 'Bếp 5 sao'],
    ARRAY['valorant', 'lol', 'cs2', 'pubg-pc', 'lien-quan', 'toc-chien'],
    '/images/cyber-arena.jpg', 'official_partner', 495.0, 11, 7, '11111111-1111-4111-8111-111111111101', NOW() - INTERVAL '15 days'
  ),
  (
    '22222222-2222-4222-8222-222222222221',
    '1990s-mini-cyber-hang-bong-hoan-kiem',
    '1990s Mini Cyber Hàng Bông',
    'mini_cyber', 'HN', 'Hoàn Kiếm', 'Hoàn Kiếm, Phố Cổ, Hàng Bông, Cửa Nam', 'Hàng Bông',
    'Tầng 2 Ngõ Tạm Thương, Hàng Bông, Hoàn Kiếm, Hà Nội',
    'ngo_xe_may', 'Vào Ngõ Tạm Thương 25m cầu thang bên phải lên tầng 2.',
    'Gửi xe ngay đầu ngõ Phố Cổ 10k/lượt',
    ST_SetSRID(ST_MakePoint(105.8458, 21.0314), 4326)::geography,
    48, 12000, 20000, 50000, 'ICAfe8', TRUE, TRUE,
    ARRAY['Trung tâm Phố Cổ', 'Màn 240Hz', 'Trà chanh & bánh mì'],
    ARRAY['lol', 'valorant', 'cs2', 'genshin'],
    '/images/mini-cyber.jpg', 'community_verified', 212.0, 3, 2, '11111111-1111-4111-8111-111111111102', NOW() - INTERVAL '4 days'
  ),
  (
    '22222222-2222-4222-8222-222222222222',
    'titan-gaming-truong-dinh-hoang-mai',
    'Titan Gaming Trương Định',
    'mini_cyber', 'HN', 'Hoàng Mai', 'Hoàng Mai, Trương Định, Tân Mai, Bến xe Giáp Bát', 'Tân Mai',
    '284 Trương Định, Tương Mai, Hoàng Mai, Hà Nội',
    'mat_tien', 'Mặt phố Trương Định gần ngã ba Tân Mai.',
    'Để xe máy miễn phí trước cửa có bảo vệ',
    ST_SetSRID(ST_MakePoint(105.8476, 20.9858), 4326)::geography,
    80, 9000, 16000, 42000, 'Gcafe', TRUE, TRUE,
    ARRAY['Giá hợp lý khu Nam', 'Màn 180Hz-240Hz', 'Phòng lạnh riêng'],
    ARRAY['lol', 'valorant', 'cs2', 'lien-quan', 'pubg-mobile'],
    '/images/mini-cyber.jpg', 'community_verified', 224.0, 4, 2, '11111111-1111-4111-8111-111111111105', NOW() - INTERVAL '9 days'
  ),
  (
    '22222222-2222-4222-8222-222222222223',
    'dragon-cyber-co-linh-long-bien',
    'Dragon Cyber Cổ Linh — Long Biên',
    'esports_arena', 'HN', 'Long Biên', 'Long Biên, Cổ Linh, Aeon Mall, Cầu Vĩnh Tuy', 'Long Biên',
    '118 Cổ Linh, Thạch Bàn, Long Biên, Hà Nội',
    'mat_tien', 'Cách Aeon Mall Long Biên 300m hướng cầu Vĩnh Tuy.',
    'Bãi đỗ xe rộng miễn phí cả ô tô và xe máy',
    ST_SetSRID(ST_MakePoint(105.8995, 21.0241), 4326)::geography,
    130, 10000, 22000, 50000, 'Gcafe', TRUE, TRUE,
    ARRAY['Phòng 5v5 riêng', 'Khu Cafe Mobile Wi-Fi 6', 'Bãi ô tô miễn phí'],
    ARRAY['lol', 'valorant', 'cs2', 'pubg-pc', 'lien-quan'],
    '/images/cyber-arena.jpg', 'community_verified', 238.0, 4, 3, '11111111-1111-4111-8111-111111111101', NOW() - INTERVAL '10 days'
  ),
  (
    '22222222-2222-4222-8222-222222222224',
    'fpt-hoa-lac-cyber-hub-thach-that',
    'Hòa Lạc Cyber Hub — ĐH FPT',
    'mini_cyber', 'HN', 'Thạch Thất', 'Hòa Lạc, Đại học FPT, Khu Công nghệ cao', 'Thạch Hòa',
    'Khu Tân Xã gần cổng sau ĐH FPT Hòa Lạc, Thạch Thất, Hà Nội',
    'ngo_oto', 'Đường Tân Xã rẽ vào 100m cạnh khu trọ sinh viên FPT.',
    'Sân để xe rộng miên man miễn phí',
    ST_SetSRID(ST_MakePoint(105.5270, 21.0135), 4326)::geography,
    65, 8000, 15000, 38000, 'ICAfe8', TRUE, TRUE,
    ARRAY['Điểm hẹn anh em FPTU', 'Khu Mobile Sofa Wi-Fi 6', 'Phục vụ đêm thi'],
    ARRAY['lol', 'valorant', 'cs2', 'lien-quan', 'toc-chien'],
    '/images/mini-cyber.jpg', 'pending_review', 145.0, 2, 1, '11111111-1111-4111-8111-111111111105', NULL
  )
ON CONFLICT (id) DO NOTHING;

-- Seed default hardware zones for the 14 newly added Hà Nội venues (idempotent via NOT EXISTS)
INSERT INTO venue_zones (venue_id, zone_name, price_per_hour_vnd, pc_count, cpu_spec, gpu_spec, ram_gb, monitor_hz, monitor_spec, gear_spec)
SELECT
  v.venue_id::uuid,
  v.zone_name,
  v.price_per_hour_vnd,
  v.pc_count,
  v.cpu_spec,
  v.gpu_spec,
  v.ram_gb,
  v.monitor_hz,
  v.monitor_spec,
  v.gear_spec
FROM (
  VALUES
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

-- Seed 1 initial GPS verification vote for pending Hà Nội venues (1/2 GPS check-in -> ready to hunt!)
INSERT INTO venue_verifications (venue_id, user_id, vote_type, distance_meters, is_gps_verified, has_photo_proof, price_confirmed_vnd, applied_score, comment)
VALUES
  ('22222222-2222-4222-8222-222222222217', '11111111-1111-4111-8111-111111111105', 'approve', 24.0, TRUE, TRUE, 7500, 92.0, 'Ngõ Ao Sen cạnh ĐH Kiến Trúc, giá 7.5k rất hợp túi tiền sinh viên.'),
  ('22222222-2222-4222-8222-222222222218', '11111111-1111-4111-8111-111111111105', 'approve', 19.5, TRUE, TRUE, 7000, 90.0, 'Đoạn Triều Khúc tầng 1 có Wi-Fi riêng cho Liên Quân.'),
  ('22222222-2222-4222-8222-222222222224', '11111111-1111-4111-8111-111111111105', 'approve', 31.0, TRUE, TRUE, 8000, 94.0, 'Sát ký túc xá FPT Hòa Lạc, màn 240Hz mượt.')
ON CONFLICT (venue_id, user_id) DO NOTHING;

-- 6. Internal Error Tracker & Admin Audit Log Tables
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

-- 7. Add RBAC Feature for Error Tracker & Audit Log
INSERT INTO app_features (code, name, module_group, description, sort_order) VALUES
  ('system_errors', 'Theo dõi & Quản lý Lỗi + Audit Log', 'Hệ thống', 'Xem, xử lý sự cố hệ thống, phản hồi lỗi người dùng và nhật ký kiểm toán quản trị.', 8)
ON CONFLICT (code) DO NOTHING;

INSERT INTO role_feature_permissions (role_id, feature_code, can_create, can_read, can_update, can_delete)
SELECT r.id, 'system_errors',
  CASE WHEN r.code = 'super_admin' THEN TRUE ELSE FALSE END,
  CASE WHEN r.code IN ('super_admin', 'content_manager') THEN TRUE ELSE FALSE END,
  CASE WHEN r.code IN ('super_admin', 'content_manager') THEN TRUE ELSE FALSE END,
  CASE WHEN r.code = 'super_admin' THEN TRUE ELSE FALSE END
FROM roles r
ON CONFLICT (role_id, feature_code) DO NOTHING;

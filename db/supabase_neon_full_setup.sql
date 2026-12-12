-- Xcore MVP Database Schema (PostgreSQL 16 + PostGIS 3.4)
-- Supports: PC & Mobile Gamer Passports, Online/Offline LFG, Vietnam CyberMap (Ngõ/Hẻm + VNĐ/giờ) & Mandatory GPS Proof-of-Presence Tích Xanh

CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 0. RBAC Roles & Feature Permissions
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

-- 1. Gamers / Users
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    username VARCHAR(40) UNIQUE NOT NULL,
    email VARCHAR(120) UNIQUE,
    password_hash TEXT,
    display_name VARCHAR(80) NOT NULL,
    avatar_initials VARCHAR(4) NOT NULL,
    avatar_tone VARCHAR(24) NOT NULL DEFAULT 'emerald',
    city_code VARCHAR(16) NOT NULL CHECK (city_code IN ('HN', 'HCM', 'DN')),
    district_name VARCHAR(80) NOT NULL,
    bio TEXT NOT NULL DEFAULT '',
    play_schedule VARCHAR(80) NOT NULL DEFAULT '20:00 - 23:30',
    playstyle_tags TEXT[] NOT NULL DEFAULT '{}',
    trust_weight NUMERIC(4,2) NOT NULL DEFAULT 1.00,
    karma_score INT NOT NULL DEFAULT 100,
    scout_title VARCHAR(64) NOT NULL DEFAULT 'Tân Binh Dò Đường',
    role_id UUID REFERENCES roles(id) ON DELETE SET NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    home_location GEOGRAPHY(Point, 4326),
    location_updated_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_users_home_location ON users USING GIST (home_location);

CREATE TABLE IF NOT EXISTS user_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash VARCHAR(128) UNIQUE NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Game Catalog (PC + Mobile Parallel Support)
CREATE TABLE IF NOT EXISTS game_catalog (
    slug VARCHAR(32) PRIMARY KEY,
    name VARCHAR(80) NOT NULL,
    short_name VARCHAR(24) NOT NULL,
    platform VARCHAR(16) NOT NULL CHECK (platform IN ('PC', 'MOBILE', 'CROSS')),
    publisher VARCHAR(64) NOT NULL,
    auth_method VARCHAR(32) NOT NULL CHECK (auth_method IN ('OAUTH_API', 'INGAME_OTP', 'UID_SCREENSHOT')),
    id_label VARCHAR(80) NOT NULL,
    roles_available TEXT[] NOT NULL DEFAULT '{}'
);

-- 3. Linked Game Accounts on Gamer Passport
CREATE TABLE IF NOT EXISTS linked_game_accounts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    game_slug VARCHAR(32) NOT NULL REFERENCES game_catalog(slug) ON DELETE CASCADE,
    ign_display VARCHAR(80) NOT NULL,
    account_uid VARCHAR(64) NOT NULL DEFAULT '',
    verification_tier VARCHAR(24) NOT NULL CHECK (verification_tier IN ('api_verified', 'otp_verified', 'screenshot_checked', 'self_declared')),
    current_rank VARCHAR(64) NOT NULL,
    peak_rank VARCHAR(64),
    main_role VARCHAR(64) NOT NULL,
    win_rate_pct NUMERIC(4,1),
    server_region VARCHAR(32) NOT NULL DEFAULT 'VN',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (user_id, game_slug, ign_display)
);

-- 4. Cybergame & Quán Nét Venues (PostGIS Geography + Vietnam Alley/Hẻm & VNĐ/hour)
CREATE TABLE IF NOT EXISTS cyber_venues (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug VARCHAR(120) UNIQUE NOT NULL,
    name VARCHAR(140) NOT NULL,
    venue_scale VARCHAR(24) NOT NULL CHECK (venue_scale IN ('esports_arena', 'mini_cyber', 'net_co')),
    city_code VARCHAR(16) NOT NULL CHECK (city_code IN ('HN', 'HCM', 'DN')),
    district_name VARCHAR(80) NOT NULL,
    ward_name VARCHAR(80) NOT NULL DEFAULT '',
    street_address VARCHAR(200) NOT NULL,
    alley_access_type VARCHAR(24) NOT NULL DEFAULT 'mat_tien' CHECK (alley_access_type IN ('mat_tien', 'ngo_oto', 'ngo_xe_may', 'hem_sau')),
    alley_landmark_note TEXT NOT NULL DEFAULT '',
    parking_note VARCHAR(160) NOT NULL DEFAULT 'Có chỗ để xe máy',
    location GEOGRAPHY(Point, 4326) NOT NULL,
    total_pcs INT NOT NULL DEFAULT 30,
    min_price_vnd INT NOT NULL,
    max_price_vnd INT NOT NULL,
    night_combo_vnd INT,
    billing_software VARCHAR(32) NOT NULL DEFAULT 'Gcafe',
    is_24h BOOLEAN NOT NULL DEFAULT TRUE,
    has_mobile_wifi_lounge BOOLEAN NOT NULL DEFAULT FALSE,
    amenities TEXT[] NOT NULL DEFAULT '{}',
    supported_games TEXT[] NOT NULL DEFAULT '{}',
    cover_image_url TEXT NOT NULL DEFAULT '/images/cyber-arena.jpg',
    verification_status VARCHAR(24) NOT NULL DEFAULT 'pending_review' CHECK (verification_status IN ('pending_review', 'community_verified', 'official_partner', 'needs_reverify')),
    trust_score NUMERIC(7,2) NOT NULL DEFAULT 0,
    verified_voter_count INT NOT NULL DEFAULT 0,
    gps_checkin_count INT NOT NULL DEFAULT 0,
    flag_count INT NOT NULL DEFAULT 0,
    submitted_by UUID REFERENCES users(id) ON DELETE SET NULL,
    verified_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_cyber_venues_location ON cyber_venues USING GIST (location);
CREATE INDEX IF NOT EXISTS idx_cyber_venues_city_status ON cyber_venues (city_code, verification_status);

-- 5. Hardware & Mobile Zones per Venue (VNĐ/giờ)
CREATE TABLE IF NOT EXISTS venue_zones (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    venue_id UUID NOT NULL REFERENCES cyber_venues(id) ON DELETE CASCADE,
    zone_name VARCHAR(80) NOT NULL,
    price_per_hour_vnd INT NOT NULL,
    pc_count INT NOT NULL DEFAULT 20,
    cpu_spec VARCHAR(80) NOT NULL,
    gpu_spec VARCHAR(80) NOT NULL,
    ram_gb INT NOT NULL DEFAULT 16,
    monitor_hz INT NOT NULL DEFAULT 144,
    monitor_spec VARCHAR(80) NOT NULL,
    gear_spec VARCHAR(160) NOT NULL
);

-- 6. Crowd Verifications & Mandatory GPS Proof-of-Presence Logs
-- Privacy-by-design: stores only computed distance_meters & boolean is_gps_verified, never raw personal GPS history.
CREATE TABLE IF NOT EXISTS venue_verifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    venue_id UUID NOT NULL REFERENCES cyber_venues(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    vote_type VARCHAR(16) NOT NULL CHECK (vote_type IN ('approve', 'flag_closed', 'flag_fake')),
    distance_meters NUMERIC(8,1),
    is_gps_verified BOOLEAN NOT NULL DEFAULT FALSE,
    has_photo_proof BOOLEAN NOT NULL DEFAULT FALSE,
    photo_proof_url TEXT,
    price_confirmed_vnd INT,
    applied_score NUMERIC(6,2) NOT NULL DEFAULT 0,
    comment TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (venue_id, user_id)
);

-- 7. LFG Parties (Online & Offline LAN/Cafe Meetup for both PC & Mobile)
CREATE TABLE IF NOT EXISTS lfg_parties (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    host_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title VARCHAR(140) NOT NULL,
    game_slug VARCHAR(32) NOT NULL REFERENCES game_catalog(slug) ON DELETE CASCADE,
    mode_label VARCHAR(64) NOT NULL,
    city_code VARCHAR(16) NOT NULL CHECK (city_code IN ('HN', 'HCM', 'DN')),
    is_offline_lan BOOLEAN NOT NULL DEFAULT FALSE,
    venue_id UUID REFERENCES cyber_venues(id) ON DELETE SET NULL,
    max_slots INT NOT NULL DEFAULT 5 CHECK (max_slots BETWEEN 2 AND 10),
    rank_requirement VARCHAR(64) NOT NULL DEFAULT 'Mọi bậc rank',
    roles_needed TEXT[] NOT NULL DEFAULT '{}',
    mic_required BOOLEAN NOT NULL DEFAULT TRUE,
    scheduled_label VARCHAR(80) NOT NULL DEFAULT 'Tối nay 20:30',
    note TEXT NOT NULL DEFAULT '',
    status VARCHAR(16) NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'full', 'closed')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS lfg_members (
    party_id UUID NOT NULL REFERENCES lfg_parties(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    selected_role VARCHAR(64) NOT NULL DEFAULT 'Flex',
    joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (party_id, user_id)
);

CREATE TABLE IF NOT EXISTS lfg_messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    party_id UUID NOT NULL REFERENCES lfg_parties(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    content TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. Micro-Social Pulse Posts
CREATE TABLE IF NOT EXISTS social_posts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    author_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    game_slug VARCHAR(32) REFERENCES game_catalog(slug) ON DELETE SET NULL,
    venue_id UUID REFERENCES cyber_venues(id) ON DELETE SET NULL,
    post_tag VARCHAR(32) NOT NULL DEFAULT 'review_quan' CHECK (post_tag IN ('review_quan', 'tim_team', 'highlight', 'giai_phong_trao')),
    content TEXT NOT NULL,
    likes_count INT NOT NULL DEFAULT 0,
    is_hidden BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
-- Xcore Vietnam Pilot Seed Data (Hà Nội, TP.HCM, Đà Nẵng)
-- Parallel PC + Mobile Games, Alley/Hẻm CyberMap Venues, and LFG Parties

-- 1. Game Catalog (PC + Mobile)
INSERT INTO game_catalog (slug, name, short_name, platform, publisher, auth_method, id_label, roles_available) VALUES
  ('valorant', 'VALORANT', 'Valorant', 'PC', 'Riot Games / VNGGames', 'OAUTH_API', 'Riot ID (VD: TenBan#VN2)', ARRAY['Duelist', 'Initiator', 'Controller', 'Sentinel', 'Flex']),
  ('lol', 'Liên Minh Huyền Thoại', 'LMHT', 'PC', 'Riot Games / VNGGames', 'OAUTH_API', 'Riot ID (VD: HideOnBush#VN2)', ARRAY['Đường Trên', 'Đi Rừng', 'Đường Giữa', 'Xạ Thủ', 'Hỗ Trợ']),
  ('cs2', 'Counter-Strike 2', 'CS2', 'PC', 'Valve (Steam)', 'OAUTH_API', 'Steam ID / Friend Code', ARRAY['AWPer', 'Entry Fragger', 'IGL', 'Support', 'Lurker']),
  ('pubg-pc', 'PUBG: Battlegrounds', 'PUBG PC', 'PC', 'Krafton (Steam)', 'OAUTH_API', 'In-Game Name (Steam)', ARRAY['IGL', 'Scout', 'Fragger', 'Sniper']),
  ('genshin', 'Genshin Impact', 'Genshin', 'CROSS', 'HoYoverse', 'INGAME_OTP', 'UID 9 chữ số (Server Asia)', ARRAY['Co-op Boss', 'La Hoàn / Bí Cảnh', 'Khám Phá Map']),
  ('lien-quan', 'Liên Quân Mobile', 'Liên Quân', 'MOBILE', 'Garena', 'UID_SCREENSHOT', 'IGN + OpenID Liên Quân', ARRAY['Đường Tà Thần', 'Đi Rừng', 'Đường Giữa', 'Xạ Thủ', 'Trợ Thủ']),
  ('toc-chien', 'LMHT: Tốc Chiến', 'Tốc Chiến', 'MOBILE', 'Riot Games / VNGGames', 'OAUTH_API', 'Riot ID (VD: WildRift#VN2)', ARRAY['Baron Lane', 'Đi Rừng', 'Mid', 'Dragon Lane', 'Hỗ Trợ']),
  ('free-fire', 'Garena Free Fire', 'Free Fire', 'MOBILE', 'Garena', 'UID_SCREENSHOT', 'UID Free Fire (8-10 số)', ARRAY['Rusher', 'Sniper', 'Bomber', 'Support']),
  ('pubg-mobile', 'PUBG Mobile VN', 'PUBG Mobile', 'MOBILE', 'VNGGames / Tencent', 'UID_SCREENSHOT', 'UID Nhân Vật PUBG Mobile', ARRAY['IGL', 'Assaulter', 'Scout', 'Support'])
ON CONFLICT (slug) DO NOTHING;

-- 2. Seed Vietnamese Gamers (Fixed UUIDs for deterministic references)
INSERT INTO users (id, username, display_name, avatar_initials, avatar_tone, city_code, district_name, bio, play_schedule, playstyle_tags, trust_weight, karma_score, scout_title) VALUES
  ('11111111-1111-4111-8111-111111111101', 'moraphelious', 'Minh Hoàng', 'MH', 'emerald', 'HN', 'Cầu Giấy', 'Chuyên Controller Valorant & Rừng Liên Quân. Cuối tuần hay ngồi cyber quanh Cầu Giấy - Bách Khoa.', '20:30 - 00:30', ARRAY['Tryhard leo rank', 'Mic On', 'Hay ra Cyber cuối tuần'], 1.80, 148, 'Thổ Địa Quận Cầu Giấy'),
  ('11111111-1111-4111-8111-111111111102', 'linhchi_fps', 'Linh Chi', 'LC', 'sky', 'HN', 'Đống Đa', 'Main Sentinel Valorant & Support Tốc Chiến. Tìm team lịch sự không toxic, ưu tiên kèo LAN trà chanh.', '19:30 - 23:00', ARRAY['Vui vẻ không quạo', 'Mic On', 'LAN Offline'], 1.50, 132, 'Cyber Scout Cấp 2'),
  ('11111111-1111-4111-8111-111111111103', 'kiet_saigon', 'Tuấn Kiệt', 'TK', 'amber', 'HCM', 'Quận 10', 'Bắn CS2 Faceit Lv9 buổi tối, chiều hay tụ tập anh em Liên Quân ở khu Tô Hiến Thành Q10.', '18:00 - 01:00', ARRAY['Tryhard giải phong trào', 'Call team tốt', 'Đúng giờ'], 2.10, 195, 'Cyber Hunter Sài Gòn'),
  ('11111111-1111-4111-8111-111111111104', 'huy_danang', 'Quốc Huy', 'QH', 'teal', 'DN', 'Hải Châu', 'Mid LMHT & Rusher Free Fire Đà Nẵng. Rành hết các quán nét từ Hải Châu qua Bách Khoa Liên Chiểu.', '20:00 - 23:30', ARRAY['Thân thiện', 'Mic On', 'Hỗ trợ tân thủ'], 1.65, 140, 'Thổ Địa Sông Hàn'),
  ('11111111-1111-4111-8111-111111111105', 'nam_bachkhoa', 'Hoàng Nam', 'HN', 'slate', 'HN', 'Hai Bà Trưng', 'Sinh viên Bách Khoa, chuyên săn nét cỏ cấu hình ngon giá dưới 10k/giờ quanh khu Bách - Kinh - Xây.', '21:00 - 02:00', ARRAY['Cày đêm', 'Nét cỏ sinh viên', 'Flex mọi vị trí'], 1.35, 118, 'Người Khai Phá Nét Cỏ')
ON CONFLICT (id) DO NOTHING;

-- 3. Linked PC & Mobile Game Accounts
INSERT INTO linked_game_accounts (user_id, game_slug, ign_display, account_uid, verification_tier, current_rank, peak_rank, main_role, win_rate_pct, server_region) VALUES
  ('11111111-1111-4111-8111-111111111101', 'valorant', 'Moraphelious#VN2', 'riot-puuid-9821', 'api_verified', 'Ascendant 2', 'Immortal 1', 'Controller', 54.6, 'AP-Singapore/HK'),
  ('11111111-1111-4111-8111-111111111101', 'lol', 'Moraphelious#VN2', 'riot-puuid-9821', 'api_verified', 'Cao Thủ 185 LP', 'Đại Cao Thủ', 'Đi Rừng', 56.2, 'VN2'),
  ('11111111-1111-4111-8111-111111111101', 'lien-quan', 'Mora.Jungle', 'UID: 48291038441', 'screenshot_checked', 'Chiến Tướng 52 Sao', 'Thách Đấu', 'Đi Rừng', 61.4, 'Việt Nam'),
  ('11111111-1111-4111-8111-111111111101', 'cs2', 'mora_awp', 'STEAM_76561198142', 'api_verified', 'Premier 18,450', 'Premier 19,800', 'AWPer', 53.0, 'SEA'),

  ('11111111-1111-4111-8111-111111111102', 'valorant', 'ChiChi#0911', 'riot-puuid-3310', 'api_verified', 'Diamond 3', 'Ascendant 1', 'Sentinel', 52.8, 'AP-HK'),
  ('11111111-1111-4111-8111-111111111102', 'toc-chien', 'ChiSupport#VN2', 'riot-wr-3310', 'api_verified', 'Cao Thủ', 'Đại Cao Thủ', 'Hỗ Trợ', 57.5, 'SEA/VN'),
  ('11111111-1111-4111-8111-111111111102', 'genshin', 'LinhChi', 'UID: 812409552', 'otp_verified', 'AR 60 - Thế Giới 9', 'La Hoàn 36 Sao', 'Co-op Boss', NULL, 'Asia'),

  ('11111111-1111-4111-8111-111111111103', 'cs2', 'KietSGN_aim', 'STEAM_76561198099', 'api_verified', 'Premier 21,300 (Faceit 9)', 'Faceit Level 10', 'Entry Fragger', 58.1, 'SEA'),
  ('11111111-1111-4111-8111-111111111103', 'lien-quan', 'SGN.KietADL', 'UID: 30192847511', 'screenshot_checked', 'Thách Đấu 88 Sao', 'Thách Đấu', 'Xạ Thủ', 63.0, 'Việt Nam'),
  ('11111111-1111-4111-8111-111111111103', 'pubg-mobile', 'SGNxKiet99', 'UID: 5192837465', 'screenshot_checked', 'Chí Tôn (Conqueror)', 'Chí Tôn', 'IGL', 28.4, 'VN'),

  ('11111111-1111-4111-8111-111111111104', 'lol', 'SongHanMid#VN2', 'riot-puuid-7741', 'api_verified', 'Kim Cương I', 'Cao Thủ', 'Đường Giữa', 53.9, 'VN2'),
  ('11111111-1111-4111-8111-111111111104', 'free-fire', 'DN_HuyRush', 'UID: 1948275610', 'screenshot_checked', 'Đại Kiện Tướng', 'Huyền Thoại', 'Rusher', 34.2, 'Việt Nam'),
  ('11111111-1111-4111-8111-111111111104', 'genshin', 'HuyDaNang', 'UID: 804921833', 'otp_verified', 'AR 60', 'La Hoàn 36 Sao', 'La Hoàn / Bí Cảnh', NULL, 'Asia'),

  ('11111111-1111-4111-8111-111111111105', 'lol', 'BK_TopGod#VN2', 'riot-puuid-5519', 'api_verified', 'Lục Bảo I', 'Kim Cương III', 'Đường Trên', 51.7, 'VN2'),
  ('11111111-1111-4111-8111-111111111105', 'lien-quan', 'NamBK.Top', 'UID: 41092837122', 'self_declared', 'Cao Thủ 28 Sao', 'Chiến Tướng', 'Đường Tà Thần', 54.0, 'Việt Nam')
ON CONFLICT DO NOTHING;

-- 4. Seed Cybergame & Quán Nét Venues across Hà Nội, TP.HCM, Đà Nẵng
INSERT INTO cyber_venues (
    id, slug, name, venue_scale, city_code, district_name, ward_name, street_address,
    alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
    min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
    amenities, supported_games, cover_image_url, verification_status, trust_score,
    verified_voter_count, gps_checkin_count, submitted_by, verified_at
) VALUES
  (
    '22222222-2222-4222-8222-222222222201',
    'vikings-esports-arena-dich-vong-hau',
    'Vikings Esports Arena Cầu Giấy',
    'esports_arena', 'HN', 'Cầu Giấy', 'Dịch Vọng Hậu',
    'Tầng 3, 71 Trần Thái Tông, Cầu Giấy, Hà Nội',
    'mat_tien', 'Mặt đường lớn Trần Thái Tông, đi thang máy tòa nhà lên thẳng tầng 3.',
    'Hầm gửi xe máy 5.000đ & có bãi đỗ ô tô trước sảnh',
    ST_SetSRID(ST_MakePoint(105.7886, 21.0338), 4326)::geography,
    220, 14000, 28000, 65000, 'Gcafe', TRUE, TRUE,
    ARRAY['Phòng không hút thuốc', 'Sàn thi đấu 5v5', 'Khu Sofa Mobile Wi-Fi 6', 'Bếp ăn 24/7', 'Điều hòa trung tâm'],
    ARRAY['valorant', 'lol', 'cs2', 'pubg-pc', 'lien-quan', 'toc-chien'],
    '/images/cyber-arena.jpg',
    'official_partner', 460.0, 9, 6, '11111111-1111-4111-8111-111111111101', NOW() - INTERVAL '18 days'
  ),
  (
    '22222222-2222-4222-8222-222222222202',
    'spartacus-gaming-thai-ha',
    'Spartacus Gaming Center Thái Hà',
    'esports_arena', 'HN', 'Đống Đa', 'Trung Liệt',
    'Ngõ 165 Thái Hà, Đống Đa, Hà Nội',
    'ngo_oto', 'Đầu ngõ 165 Thái Hà (cạnh rạp chiếu phim Quốc Gia 150m), đường rộng 2 ô tô tránh nhau.',
    'Bãi xe có bảo vệ trông xuyên đêm miễn phí vé cho hội viên',
    ST_SetSRID(ST_MakePoint(105.8194, 21.0126), 4326)::geography,
    180, 12000, 25000, 55000, 'Gcafe', TRUE, TRUE,
    ARRAY['Phòng không hút thuốc', 'Màn Zowie 360Hz', 'Couple Zone', 'Pha chế trà chanh/cà phê'],
    ARRAY['valorant', 'lol', 'cs2', 'pubg-pc', 'genshin', 'toc-chien'],
    '/images/cyber-arena.jpg',
    'community_verified', 312.5, 5, 4, '11111111-1111-4111-8111-111111111102', NOW() - INTERVAL '9 days'
  ),
  (
    '22222222-2222-4222-8222-222222222203',
    'tuan-net-co-ngo-tu-do-bach-khoa',
    'Tuấn Net Cỏ Ngõ Tự Do — Bách Khoa',
    'net_co', 'HN', 'Hai Bà Trưng', 'Đồng Tâm',
    'Số 28 Ngõ Tự Do, Trần Đại Nghĩa, Hai Bà Trưng, Hà Nội',
    'ngo_xe_may', 'Đi từ cổng sau KTX Kinh Tế Quốc Dân vào Ngõ Tự Do 60m, cạnh quán bún trộn Nam Béo, biển LED xanh tầng 2.',
    'Để xe máy miễn phí trong sân tầng 1 có khóa cổng từ',
    ST_SetSRID(ST_MakePoint(105.8438, 21.0008), 4326)::geography,
    38, 7000, 11000, 35000, 'CSM', TRUE, FALSE,
    ARRAY['Giá sinh viên', 'Mì tôm trứng 15k', 'Trà đá ca 3k', 'Màn 180Hz-240Hz mới nâng cấp'],
    ARRAY['lol', 'valorant', 'cs2', 'pubg-pc'],
    '/images/net-co.jpg',
    'pending_review', 142.0, 2, 1, '11111111-1111-4111-8111-111111111105', NULL
  ),
  (
    '22222222-2222-4222-8222-222222222204',
    'ways-station-to-hien-thanh-q10',
    'Ways Station Mini Cyber & Mobile Lounge Q10',
    'mini_cyber', 'HCM', 'Quận 10', 'Phường 15',
    'Hẻm 268 Tô Hiến Thành, Quận 10, TP.HCM',
    'ngo_oto', 'Hẻm nhựa rộng sát BigC Miền Đông cũ, đi vào 45m nhìn bên tay phải tòa nhà kính đen.',
    'Giữ xe miễn phí trước cửa có bảo vệ 24/24',
    ST_SetSRID(ST_MakePoint(106.6639, 10.7792), 4326)::geography,
    75, 11000, 20000, 50000, 'ICAfe8', TRUE, TRUE,
    ARRAY['Khu Sofa Mobile Wi-Fi 6 Ping 8ms', 'Phòng kính không khói thuốc', 'Trà sữa trân châu nhà làm', 'Ổ sạc nhanh 65W tại bàn'],
    ARRAY['cs2', 'valorant', 'lol', 'lien-quan', 'pubg-mobile', 'toc-chien'],
    '/images/mini-cyber.jpg',
    'community_verified', 284.0, 4, 3, '11111111-1111-4111-8111-111111111103', NOW() - INTERVAL '6 days'
  ),
  (
    '22222222-2222-4222-8222-222222222205',
    'hem-cyber-247-nguyen-gia-tri-binh-thanh',
    'Hẻm Cyber 247 Nguyễn Gia Trí (Đường D2)',
    'net_co', 'HCM', 'Bình Thạnh', 'Phường 25',
    'Hẻm 69 Nguyễn Gia Trí (D2 cũ), Bình Thạnh, TP.HCM',
    'ngo_xe_may', 'Hẻm sinh viên đối diện cổng phụ HUTECH đi vào 80m, rẽ phải hẻm đầu tiên thấy bảng Hẻm Cyber.',
    'Bãi xe trong nhà miễn phí, tối sau 23h bấm chuông bảo vệ mở cửa',
    ST_SetSRID(ST_MakePoint(106.7158, 10.8021), 4326)::geography,
    45, 8500, 14000, 40000, 'Gcafe', TRUE, TRUE,
    ARRAY['Combo đêm sinh viên 40k', 'Wi-Fi riêng cho anh em Liên Quân', 'Cơm chiên dương châu nóng'],
    ARRAY['lol', 'valorant', 'lien-quan', 'free-fire', 'pubg-mobile'],
    '/images/net-co.jpg',
    'pending_review', 148.0, 2, 1, '11111111-1111-4111-8111-111111111103', NULL
  ),
  (
    '22222222-2222-4222-8222-222222222206',
    'rio-esports-arena-hai-chau-da-nang',
    'Rio Esports Center Phan Đăng Lưu',
    'esports_arena', 'DN', 'Hải Châu', 'Hòa Cường Bắc',
    '142 Phan Đăng Lưu, Hải Châu, Đà Nẵng',
    'mat_tien', 'Mặt tiền đường Phan Đăng Lưu gần Công viên Châu Á, biển hiệu lớn rất dễ tìm.',
    'Sân để xe rộng rãi miễn phí cả xe máy và ô tô',
    ST_SetSRID(ST_MakePoint(108.2208, 16.0369), 4326)::geography,
    140, 10000, 22000, 48000, 'Gcafe', TRUE, TRUE,
    ARRAY['Phòng thi đấu cách âm', 'Khu Cafe Mobile máy lạnh', 'Màn hình 240Hz-360Hz', 'Mở cửa 24/7'],
    ARRAY['lol', 'valorant', 'cs2', 'genshin', 'free-fire', 'lien-quan'],
    '/images/cyber-arena.jpg',
    'community_verified', 268.0, 4, 3, '11111111-1111-4111-8111-111111111104', NOW() - INTERVAL '12 days'
  ),
  (
    '22222222-2222-4222-8222-222222222207',
    'net-bk-hem-nguyen-luong-bang-da-nang',
    'Quán Nét Anh Khoa — Hẻm ĐH Bách Khoa ĐN',
    'net_co', 'DN', 'Liên Chiểu', 'Hòa Khánh Bắc',
    'K54/18 Nguyễn Lương Bằng, Liên Chiểu, Đà Nẵng',
    'hem_sau', 'Kiệt 54 đối diện cổng chính ĐH Bách Khoa Đà Nẵng đi thẳng vào 90m cạnh tiệm photocopy.',
    'Để xe sát tường dọc sân quán miễn phí',
    ST_SetSRID(ST_MakePoint(108.1512, 16.0742), 4326)::geography,
    32, 6500, 10000, 30000, 'CSM', FALSE, TRUE,
    ARRAY['Giá siêu rẻ 6.5k/h', 'Nước mía & mì xào bò', 'Ghế lưới thoáng mát'],
    ARRAY['lol', 'valorant', 'free-fire', 'lien-quan'],
    '/images/mini-cyber.jpg',
    'pending_review', 136.0, 2, 1, '11111111-1111-4111-8111-111111111104', NULL
  )
ON CONFLICT (id) DO NOTHING;

-- 5. Hardware & Mobile Lounge Zones
INSERT INTO venue_zones (venue_id, zone_name, price_per_hour_vnd, pc_count, cpu_spec, gpu_spec, ram_gb, monitor_hz, monitor_spec, gear_spec) VALUES
  ('22222222-2222-4222-8222-222222222201', 'Pro FPS Zone 360Hz', 28000, 40, 'Intel Core i7-14700KF', 'RTX 4070 Super 12GB', 32, 360, 'Zowie XL2566K 24.5" TN 360Hz', 'Logitech G Pro X Superlight 2 + Wooting 60HE'),
  ('22222222-2222-4222-8222-222222222201', 'Standard Non-Smoking', 14000, 140, 'Intel Core i5-13400F', 'RTX 4060 8GB', 32, 240, 'ASUS TUF 27" Fast IPS 240Hz', 'Razer DeathAdder V3 + DareU EK87 Pro'),
  ('22222222-2222-4222-8222-222222222201', 'Mobile Esports Sofa Wi-Fi 6', 10000, 40, 'Wi-Fi 6E Chuyên Dụng Dual-WAN', 'Ping nội địa < 9ms', 0, 120, 'Sofa bọc da + Bàn kê khuỷu tay chống mỏi', 'Cáp sạc nhanh Type-C / Lightning PD 65W tại ghế'),

  ('22222222-2222-4222-8222-222222222202', 'Competitive Arena', 24000, 50, 'Intel Core i7-13700F', 'RTX 4070 12GB', 32, 360, 'Zowie XL2566K 360Hz', 'Zowie EC2-CW Wireless + HyperX Cloud II'),
  ('22222222-2222-4222-8222-222222222202', 'MOBA & Chill Zone', 12000, 130, 'Intel Core i5-12400F', 'RTX 3060 Ti 8GB', 16, 180, 'LG UltraGear 27" IPS 180Hz', 'Logitech G102 Gen2 + Phím cơ Quang học'),

  ('22222222-2222-4222-8222-222222222203', 'Dàn VIP Mới Lắp Tầng 2', 11000, 18, 'Intel Core i5-12400F', 'RTX 3060 12GB', 16, 240, 'AOC 24G2ZE 240Hz IPS', 'Logitech G403 Hero + Phím cơ Akko'),
  ('22222222-2222-4222-8222-222222222203', 'Dàn Sinh Viên Cày Rank', 7000, 20, 'Intel Core i3-12100F', 'GTX 1660 Super 6GB', 16, 165, 'ViewSonic 24" 165Hz', 'Fuhlen L102 huyền thoại + DareU EH416'),

  ('22222222-2222-4222-8222-222222222204', 'VIP Glass Room', 20000, 35, 'Intel Core i5-13600K', 'RTX 4060 Ti 8GB', 32, 240, 'MSI G253PF 24.5" 240Hz', 'Razer Cobra Pro + Tai nghe HyperX Cloud III'),
  ('22222222-2222-4222-8222-222222222204', 'Mobile Squad Sofa Zone', 11000, 25, 'Router Gaming Wi-Fi 6 ROG Rapture', 'Đường truyền quang riêng Viettel + FPT', 0, 120, 'Ghế lười Beanbag & Sofa 5 chỗ cho 1 team', 'Sạc nhanh đa cổng + Quạt tản nhiệt sò lạnh mượn miễn phí'),

  ('22222222-2222-4222-8222-222222222205', 'Phòng Lạnh Tryhard', 14000, 20, 'Intel Core i5-12400F', 'RTX 3060 12GB', 16, 180, 'ASUS VG249Q3A 180Hz', 'Logitech G304 Wireless + Phím cơ Red Switch'),
  ('22222222-2222-4222-8222-222222222205', 'Phòng Thường Mở 24/7', 8500, 25, 'Intel Core i5-11400F', 'RTX 2060 6GB', 16, 144, 'Samsung Odyssey G3 144Hz', 'Logitech G102 + Tai nghe Zidli'),

  ('22222222-2222-4222-8222-222222222206', 'Esports Stage 240Hz', 22000, 40, 'Intel Core i7-13700K', 'RTX 4070 12GB', 32, 240, 'BenQ Zowie XL2546K 240Hz DyAc+', 'Vaxee XE Wireless + Phím Rapid Trigger'),
  ('22222222-2222-4222-8222-222222222206', 'Standard Zone', 10000, 100, 'Intel Core i5-12400F', 'RTX 3060 12GB', 16, 165, 'Gigabyte G24F 2 165Hz IPS', 'Razer DeathAdder Essential + Phím cơ'),

  ('22222222-2222-4222-8222-222222222207', 'Dàn Chính Máy Lạnh', 10000, 16, 'Intel Core i5-12400F', 'RTX 3050 8GB', 16, 165, 'AOC 24G2 165Hz', 'Logitech G102 + Phím cơ DareU'),
  ('22222222-2222-4222-8222-222222222207', 'Dàn Tiết Kiệm', 6500, 16, 'Intel Core i3-10105F', 'GTX 1650 Super', 16, 144, 'HKC 24" 144Hz', 'Fuhlen L102 + Phím giả cơ');

-- 6. Initial Crowd Verification Votes
-- Notice venues 203 (HN), 205 (HCM), 207 (DN) each have 2 voters and 1 GPS check-in (score ~136-148).
-- Just ONE more GPS check-in (<= 200m) by another verified gamer will push gps_checkin_count -> 2, voters -> 3, score >= 180 -> Automatic Tích Xanh!
INSERT INTO venue_verifications (venue_id, user_id, vote_type, distance_meters, is_gps_verified, has_photo_proof, price_confirmed_vnd, applied_score, comment) VALUES
  ('22222222-2222-4222-8222-222222222203', '11111111-1111-4111-8111-111111111105', 'approve', 28.4, TRUE, TRUE, 7000, 94.5, 'Quán ruột anh Tuấn ngay Ngõ Tự Do, dàn tầng 2 mới lên màn 240Hz bắn Valorant rất mượt, trà đá 3k đầy ắp.'),
  ('22222222-2222-4222-8222-222222222203', '11111111-1111-4111-8111-111111111103', 'approve', 1420.0, FALSE, FALSE, 7000, 47.5, 'Đợt ra Hà Nội từng ghé ngồi cùng thằng bạn Bách Khoa, đúng ngõ Tự Do cạnh hàng bún trộn.'),

  ('22222222-2222-4222-8222-222222222205', '11111111-1111-4111-8111-111111111103', 'approve', 41.2, TRUE, TRUE, 8500, 105.0, 'Đúng hẻm 69 D2 đối diện HUTECH nhé anh em, Wi-Fi kéo Liên Quân ổn định không giật ping.'),
  ('22222222-2222-4222-8222-222222222205', '11111111-1111-4111-8111-111111111104', 'approve', 890.0, FALSE, FALSE, 9000, 43.0, 'Xác nhận địa chỉ chuẩn, giá combo đêm 40k.'),

  ('22222222-2222-4222-8222-222222222207', '11111111-1111-4111-8111-111111111104', 'approve', 35.0, TRUE, TRUE, 6500, 92.0, 'Nét sinh viên đúng nghĩa ngay K54 Bách Khoa Đà Nẵng, 6k5/tiếng máy chạy LMHT max setting 165fps.'),
  ('22222222-2222-4222-8222-222222222207', '11111111-1111-4111-8111-111111111105', 'approve', 610.0, FALSE, FALSE, 7000, 44.0, 'Anh chủ nhiệt tình, gửi xe ngay sân trước.')
ON CONFLICT DO NOTHING;

-- 7. Seed LFG Parties (PC + Mobile, Online + Offline LAN at CyberMap Venues!)
INSERT INTO lfg_parties (id, host_id, title, game_slug, mode_label, city_code, is_offline_lan, venue_id, max_slots, rank_requirement, roles_needed, mic_required, scheduled_label, note, status) VALUES
  (
    '33333333-3333-4333-8333-333333333301',
    '11111111-1111-4111-8111-111111111101',
    'Kèo Offline 5-Stack Valorant Khu 360Hz Vikings Cầu Giấy',
    'valorant', 'Competitive 5v5 (Offline LAN)', 'HN', TRUE,
    '22222222-2222-4222-8222-222222222201', 5,
    'Diamond 2 - Immortal 1', ARRAY['Duelist', 'Initiator'], TRUE,
    'Tối nay 20:00 tại Tầng 3 Vikings',
    'Đã book sẵn 5 máy dãy B khu 360Hz không hút thuốc. Anh em tới đọc pass Xcore-Mora ngồi chung leo rank + uống trà tắc.',
    'open'
  ),
  (
    '33333333-3333-4333-8333-333333333302',
    '11111111-1111-4111-8111-111111111103',
    'Tuyển 2 bạn Rừng + Trợ Thủ Liên Quân ngồi Sofa Ways Station Q10',
    'lien-quan', 'Đấu Hạng 5 Người (Mobile Cafe)', 'HCM', TRUE,
    '22222222-2222-4222-8222-222222222204', 5,
    'Cao Thủ 30+ Sao / Chiến Tướng', ARRAY['Đi Rừng', 'Trợ Thủ'], TRUE,
    'Chiều nay 18:30 — Hẻm 268 Tô Hiến Thành',
    'Team có sẵn Mid, Top, AD đang ngồi khu Sofa Wi-Fi 6 máy lạnh. Ghé chiến chuỗi 10 trận lên Thách Đấu!',
    'open'
  ),
  (
    '33333333-3333-4333-8333-333333333303',
    '11111111-1111-4111-8111-111111111105',
    'Rủ 2 anh em Bách Khoa test dàn 240Hz & Check-in duyệt Tích Xanh Tuấn Net Cỏ',
    'lol', 'Xếp Hạng Linh Hoạt 5v5 (Offline)', 'HN', TRUE,
    '22222222-2222-4222-8222-222222222203', 5,
    'Vàng - Kim Cương', ARRAY['Xạ Thủ', 'Hỗ Trợ'], FALSE,
    'Tối nay 21:00 — Ngõ Tự Do',
    'Quán ruột giá 11k màn 240Hz đang thiếu 1 lượt GPS check-in nữa là lên Tích Xanh trên Xcore. Anh em qua chiến Flex luôn!',
    'open'
  ),
  (
    '33333333-3333-4333-8333-333333333304',
    '11111111-1111-4111-8111-111111111102',
    'Tìm Duo / Trio Tốc Chiến leo Đại Cao Thủ buổi tối (Online Mic On)',
    'toc-chien', 'Ranked Mobile Online', 'HN', FALSE,
    NULL, 3,
    'Lục Bảo - Cao Thủ', ARRAY['Dragon Lane', 'Đi Rừng'], TRUE,
    'Online ngay 20:15',
    'Mình main Lulu / Nami / Karma winrate 57%, cần AD hoặc Rừng đánh chắc tay không quạo.',
    'open'
  ),
  (
    '33333333-3333-4333-8333-333333333305',
    '11111111-1111-4111-8111-111111111104',
    'Lập Squad Free Fire Sinh Tồn & Giao Lưu tại Rio Esports Đà Nẵng',
    'free-fire', 'Tử Chiến / Sinh Tồn Squad', 'DN', TRUE,
    '22222222-2222-4222-8222-222222222206', 4,
    'Huyền Thoại trở lên', ARRAY['Sniper', 'Support'], TRUE,
    'Thứ 7 19:00 — 142 Phan Đăng Lưu',
    'Tập dượt chuẩn bị giải phong trào cuối tháng tại khu Cafe Mobile của Rio Hải Châu.',
    'open'
  )
ON CONFLICT (id) DO NOTHING;

INSERT INTO lfg_members (party_id, user_id, selected_role) VALUES
  ('33333333-3333-4333-8333-333333333301', '11111111-1111-4111-8111-111111111101', 'Controller'),
  ('33333333-3333-4333-8333-333333333301', '11111111-1111-4111-8111-111111111102', 'Sentinel'),
  ('33333333-3333-4333-8333-333333333301', '11111111-1111-4111-8111-111111111105', 'Flex'),

  ('33333333-3333-4333-8333-333333333302', '11111111-1111-4111-8111-111111111103', 'Xạ Thủ'),
  ('33333333-3333-4333-8333-333333333302', '11111111-1111-4111-8111-111111111101', 'Đường Giữa'),
  ('33333333-3333-4333-8333-333333333302', '11111111-1111-4111-8111-111111111104', 'Đường Tà Thần'),

  ('33333333-3333-4333-8333-333333333303', '11111111-1111-4111-8111-111111111105', 'Đường Trên'),
  ('33333333-3333-4333-8333-333333333303', '11111111-1111-4111-8111-111111111102', 'Đường Giữa'),
  ('33333333-3333-4333-8333-333333333303', '11111111-1111-4111-8111-111111111101', 'Đi Rừng'),

  ('33333333-3333-4333-8333-333333333304', '11111111-1111-4111-8111-111111111102', 'Hỗ Trợ'),

  ('33333333-3333-4333-8333-333333333305', '11111111-1111-4111-8111-111111111104', 'Rusher'),
  ('33333333-3333-4333-8333-333333333305', '11111111-1111-4111-8111-111111111103', 'Bomber')
ON CONFLICT DO NOTHING;

INSERT INTO lfg_messages (party_id, user_id, content) VALUES
  ('33333333-3333-4333-8333-333333333301', '11111111-1111-4111-8111-111111111101', 'Mình vừa tới sảnh tầng 3 Vikings rồi nhé, máy số B11 tới B15.'),
  ('33333333-3333-4333-8333-333333333301', '11111111-1111-4111-8111-111111111102', 'Ok anh ơi 15 phút nữa em gửi xe dưới hầm lên liền!'),
  ('33333333-3333-4333-8333-333333333302', '11111111-1111-4111-8111-111111111103', 'Wi-Fi 6 ở Ways Station chiều nay ping 8ms mượt lắm, anh em mang theo sạc hoặc mượn cáp PD ở quầy nha.'),
  ('33333333-3333-4333-8333-333333333303', '11111111-1111-4111-8111-111111111105', 'Anh em nào ghé nhớ bật định vị GPS trên Xcore bấm Xác nhận giúp quán anh Tuấn lên Tích Xanh luôn nhé!');

-- 8. Seed Micro-Social Pulse Posts
INSERT INTO social_posts (author_id, game_slug, venue_id, post_tag, content, likes_count) VALUES
  (
    '11111111-1111-4111-8111-111111111105',
    'valorant',
    '22222222-2222-4222-8222-222222222203',
    'review_quan',
    'Mới phát hiện dàn tầng 2 của Tuấn Net Cỏ trong Ngõ Tự Do (Bách Khoa) vừa nâng cấp 18 máy RTX 3060 + màn 240Hz mà giá chỉ 11.000đ/giờ, combo đêm 35k. Mình đã ghim lên bản đồ và check-in GPS đầu tiên, anh em Bách-Kinh-Xây ai từng ngồi vào xác nhận cho quán lên Tích Xanh nhé!',
    29
  ),
  (
    '11111111-1111-4111-8111-111111111103',
    'lien-quan',
    '22222222-2222-4222-8222-222222222204',
    'tim_team',
    'Game thủ Mobile giờ ra Cyber sướng thật sự — khu Sofa ở Ways Station Hẻm 268 Tô Hiến Thành có đường truyền Wi-Fi 6 riêng ping ổn định 8ms, khỏi lo nóng máy tụt FPS khi combat tổng Liên Quân 5v5.',
    41
  ),
  (
    '11111111-1111-4111-8111-111111111104',
    'free-fire',
    '22222222-2222-4222-8222-222222222206',
    'giai_phong_trao',
    'Cuối tuần này ở Rio Esports Phan Đăng Lưu (Đà Nẵng) có kèo giao lưu cả PC lẫn Mobile Squad. Anh em miền Trung link UID lên Gamer Passport rồi vào tab Tìm Team ghép đội nhé!',
    18
  );

-- 9. Seed Default RBAC Roles, App Features, Permissions & Seed User Coordinates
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
  END,
  CASE
    WHEN r.code IN ('super_admin', 'content_manager') THEN TRUE
    WHEN r.code IN ('local_scout', 'gamer') AND f.code IN ('game_catalog', 'cyber_venues', 'venue_verification', 'lfg_parties', 'social_posts') THEN TRUE
    ELSE FALSE
  END,
  CASE
    WHEN r.code = 'super_admin' THEN TRUE
    WHEN r.code = 'content_manager' AND f.code IN ('game_catalog', 'cyber_venues', 'venue_verification', 'lfg_parties', 'social_posts') THEN TRUE
    ELSE FALSE
  END,
  CASE
    WHEN r.code = 'super_admin' THEN TRUE
    WHEN r.code = 'content_manager' AND f.code IN ('game_catalog', 'cyber_venues', 'venue_verification', 'lfg_parties', 'social_posts') THEN TRUE
    ELSE FALSE
  END
FROM roles r
CROSS JOIN app_features f
ON CONFLICT (role_id, feature_code) DO NOTHING;

UPDATE users SET
  role_id = COALESCE(role_id, '33333333-3333-4333-8333-333333333301'),
  email = COALESCE(email, 'moraphelious@xcore.vn'),
  home_location = COALESCE(home_location, ST_SetSRID(ST_MakePoint(105.792, 21.031), 4326)::geography)
WHERE username = 'moraphelious';

UPDATE users SET
  role_id = COALESCE(role_id, '33333333-3333-4333-8333-333333333302'),
  email = COALESCE(email, 'kiet_saigon@xcore.vn'),
  home_location = COALESCE(home_location, ST_SetSRID(ST_MakePoint(106.666, 10.774), 4326)::geography)
WHERE username = 'kiet_saigon';

UPDATE users SET
  role_id = COALESCE(role_id, '33333333-3333-4333-8333-333333333303'),
  email = COALESCE(email, 'linhchi_fps@xcore.vn'),
  home_location = COALESCE(home_location, ST_SetSRID(ST_MakePoint(105.819, 21.013), 4326)::geography)
WHERE username = 'linhchi_fps';

UPDATE users SET
  role_id = COALESCE(role_id, '33333333-3333-4333-8333-333333333303'),
  email = COALESCE(email, 'huy_danang@xcore.vn'),
  home_location = COALESCE(home_location, ST_SetSRID(ST_MakePoint(108.221, 16.054), 4326)::geography)
WHERE username = 'huy_danang';

UPDATE users SET
  role_id = COALESCE(role_id, '33333333-3333-4333-8333-333333333304'),
  email = COALESCE(email, 'nam_bachkhoa@xcore.vn'),
  home_location = COALESCE(home_location, ST_SetSRID(ST_MakePoint(105.844, 21.001), 4326)::geography)
WHERE username = 'nam_bachkhoa';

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

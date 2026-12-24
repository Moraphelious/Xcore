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
    city_code VARCHAR(16) NOT NULL,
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
    lfg_completed_count INT NOT NULL DEFAULT 0,
    lfg_noshow_count INT NOT NULL DEFAULT 0,
    lfg_commend_count INT NOT NULL DEFAULT 0,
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
    city_code VARCHAR(16) NOT NULL,
    district_name VARCHAR(80) NOT NULL,
    area_alias VARCHAR(120) NOT NULL DEFAULT '',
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
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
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
    city_code VARCHAR(16) NOT NULL,
    is_offline_lan BOOLEAN NOT NULL DEFAULT FALSE,
    venue_id UUID REFERENCES cyber_venues(id) ON DELETE SET NULL,
    max_slots INT NOT NULL DEFAULT 5 CHECK (max_slots BETWEEN 2 AND 10),
    rank_requirement VARCHAR(64) NOT NULL DEFAULT 'Mọi bậc rank',
    roles_needed TEXT[] NOT NULL DEFAULT '{}',
    mic_required BOOLEAN NOT NULL DEFAULT TRUE,
    scheduled_label VARCHAR(80) NOT NULL DEFAULT 'Tối nay 20:30',
    scheduled_at TIMESTAMPTZ,
    expires_at TIMESTAMPTZ,
    is_instant_now BOOLEAN NOT NULL DEFAULT FALSE,
    join_policy VARCHAR(16) NOT NULL DEFAULT 'instant' CHECK (join_policy IN ('instant', 'approval')),
    lobby_code VARCHAR(80) NOT NULL DEFAULT '',
    voice_link VARCHAR(255) NOT NULL DEFAULT '',
    seat_info VARCHAR(120) NOT NULL DEFAULT '',
    note TEXT NOT NULL DEFAULT '',
    status VARCHAR(16) NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'full', 'ready_check', 'in_progress', 'completed', 'expired', 'cancelled', 'closed')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS lfg_members (
    party_id UUID NOT NULL REFERENCES lfg_parties(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    selected_role VARCHAR(64) NOT NULL DEFAULT 'Flex',
    member_status VARCHAR(16) NOT NULL DEFAULT 'joined' CHECK (member_status IN ('pending', 'joined', 'rejected')),
    readiness VARCHAR(20) NOT NULL DEFAULT 'idle' CHECK (readiness IN ('idle', 'ready', 'on_the_way', 'arrived_gps')),
    join_note VARCHAR(160) NOT NULL DEFAULT '',
    arrived_at TIMESTAMPTZ,
    arrival_distance_meters NUMERIC(8,1),
    joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (party_id, user_id)
);

CREATE TABLE IF NOT EXISTS lfg_messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    party_id UUID NOT NULL REFERENCES lfg_parties(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    message_type VARCHAR(24) NOT NULL DEFAULT 'text' CHECK (message_type IN ('text', 'system', 'quick_reply', 'seat_update')),
    content TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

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

-- 8. Micro-Social Pulse Posts
CREATE TABLE IF NOT EXISTS social_posts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    author_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    game_slug VARCHAR(32) REFERENCES game_catalog(slug) ON DELETE SET NULL,
    venue_id UUID REFERENCES cyber_venues(id) ON DELETE SET NULL,
    post_tag VARCHAR(32) NOT NULL DEFAULT 'review_quan' CHECK (post_tag IN ('review_quan', 'tim_team', 'highlight', 'giai_phong_trao')),
    content TEXT NOT NULL,
    rating_stars SMALLINT CHECK (rating_stars IS NULL OR (rating_stars >= 1 AND rating_stars <= 5)),
    reported_price_vnd INT CHECK (reported_price_vnd IS NULL OR (reported_price_vnd >= 0 AND reported_price_vnd <= 500000)),
    experience_tags TEXT[] NOT NULL DEFAULT '{}',
    image_url TEXT,
    linked_party_id UUID REFERENCES lfg_parties(id) ON DELETE SET NULL,
    is_verified_visit BOOLEAN NOT NULL DEFAULT FALSE,
    likes_count INT NOT NULL DEFAULT 0,
    comments_count INT NOT NULL DEFAULT 0,
    is_hidden BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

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


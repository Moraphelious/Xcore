-- Xcore Migration 004: Import 116 Real Hà Nội Quán Nét / Cybergame Records (No AI editing)
-- Sources: OpenStreetMap Overpass/Nominatim, BenQ ZOWIE Vietnam Partner List, MeeyMap Google Maps Directory
-- Uses ST_DWithin(..., 45) spatial anti-duplicate guard and honest 0 price/PC counts until verified by gamers.

BEGIN;

INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-skynet-839e5f',
  'Skynet',
  'net_co',
  'HN',
  'Gia Lâm',
  'Gia Lâm',
  '',
  'An Đào A, Gia Lâm, Hà Nội',
  'mat_tien',
  'Giờ: 24/7 · Nguồn: osm:node/5187795725',
  '',
  ST_SetSRID(ST_MakePoint(105.9391763, 21.003007), 4326)::geography,
  0, 0, 0, NULL, '', TRUE, FALSE,
  '{}'::text[],
  '{}'::text[],
  '/images/net-co.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.9391763, 21.003007), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-quan-net-thanh-long-f3d3ed',
  'Quán net Thành Long',
  'net_co',
  'HN',
  'Bắc Từ Liêm',
  'Bắc Từ Liêm',
  '',
  'Đường Cổ Nhuế, Cổ Nhuế, Bắc Từ Liêm, Hà Nội',
  'mat_tien',
  'Nguồn: osm:node/8345668272',
  '',
  ST_SetSRID(ST_MakePoint(105.7789217, 21.066979), 4326)::geography,
  0, 0, 0, NULL, '', FALSE, FALSE,
  '{}'::text[],
  '{}'::text[],
  '/images/net-co.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.7789217, 21.066979), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-black-moon-gaming-4f06f6',
  'Black Moon Gaming',
  'mini_cyber',
  'HN',
  'Đống Đa',
  'Đống Đa',
  '',
  'Ngõ Thông Phong, Đống Đa, Hà Nội',
  'ngo_xe_may',
  'Nguồn: osm:node/9738371424',
  '',
  ST_SetSRID(ST_MakePoint(105.8340022, 21.0262416), 4326)::geography,
  0, 0, 0, NULL, '', FALSE, FALSE,
  '{}'::text[],
  '{}'::text[],
  '/images/mini-cyber.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.8340022, 21.0262416), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-gaming-alpha-75e0cc',
  'Gaming Alpha',
  'mini_cyber',
  'HN',
  'Cầu Giấy',
  'Cầu Giấy',
  '',
  'Ngõ 234 Đường Hoàng Quốc Việt, Phường Nghĩa Đô, Hà Nội',
  'ngo_xe_may',
  'Nguồn: osm:node/11215223958',
  '',
  ST_SetSRID(ST_MakePoint(105.7842875, 21.0468081), 4326)::geography,
  0, 0, 0, NULL, '', FALSE, FALSE,
  '{}'::text[],
  '{}'::text[],
  '/images/mini-cyber.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.7842875, 21.0468081), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-speed-gaming-605e67',
  'Speed Gaming',
  'mini_cyber',
  'HN',
  'Bắc Từ Liêm',
  'Bắc Từ Liêm',
  '',
  'Khu vực Sông Nhuệ, Phường Đông Ngạc, Hà Nội',
  'mat_tien',
  'Nguồn: osm:way/898226399',
  '',
  ST_SetSRID(ST_MakePoint(105.7721388, 21.0755869), 4326)::geography,
  0, 0, 0, NULL, '', FALSE, FALSE,
  '{}'::text[],
  '{}'::text[],
  '/images/mini-cyber.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.7721388, 21.0755869), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-quan-net-thanh-long-viet-hung-c002ea',
  'Quán net Thanh Long (Việt Hưng)',
  'net_co',
  'HN',
  'Long Biên',
  'Long Biên',
  '',
  '6 Ngõ 4 Phố Ô Cách, Việt Hưng, Long Biên, Hà Nội',
  'ngo_xe_may',
  'Nguồn: osm:way/582751762',
  '',
  ST_SetSRID(ST_MakePoint(105.8946995, 21.060983), 4326)::geography,
  0, 0, 0, NULL, '', FALSE, FALSE,
  '{}'::text[],
  '{}'::text[],
  '/images/net-co.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.8946995, 21.060983), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-gaming-x-123-nguyen-ngoc-vu-e0b8d4',
  'Gaming X 123 Nguyễn Ngọc Vũ',
  'esports_arena',
  'HN',
  'Cầu Giấy',
  'Cầu Giấy',
  '',
  '123 Nguyễn Ngọc Vũ, phường Trung Hòa, quận Cầu Giấy, Hà Nội',
  'mat_tien',
  'Giờ: 24h/7 · SĐT: 0944385885 · Nguồn: BenQ ZOWIE Vietnam',
  '',
  ST_SetSRID(ST_MakePoint(105.810277, 21.010299), 4326)::geography,
  0, 0, 0, NULL, '', TRUE, FALSE,
  ARRAY['ZOWIE'],
  '{}'::text[],
  '/images/cyber-arena.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.810277, 21.010299), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO venue_zones (
  venue_id, zone_name, price_per_hour_vnd, pc_count, cpu_spec, gpu_spec, ram_gb, monitor_hz, monitor_spec, gear_spec
)
SELECT cv.id, 'Khu trải nghiệm ZOWIE (Chính hãng)', 0, 0, '', '', 0, 240, 'ZOWIE', ''
FROM cyber_venues cv
WHERE cv.slug = 'hn-gaming-x-123-nguyen-ngoc-vu-e0b8d4'
  AND NOT EXISTS (SELECT 1 FROM venue_zones vz WHERE vz.venue_id = cv.id);
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-gaming-x-90-thai-thinh-252357',
  'Gaming X 90 Thái Thịnh',
  'esports_arena',
  'HN',
  'Đống Đa',
  'Đống Đa',
  '',
  'Số 90 Thái Thịnh, Đống Đa, Hà Nội',
  'mat_tien',
  'Giờ: 24h/7 · SĐT: 0944385885 · Nguồn: BenQ ZOWIE Vietnam',
  '',
  ST_SetSRID(ST_MakePoint(105.821401, 21.007106), 4326)::geography,
  0, 0, 0, NULL, '', TRUE, FALSE,
  ARRAY['ZOWIE'],
  '{}'::text[],
  '/images/cyber-arena.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.821401, 21.007106), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO venue_zones (
  venue_id, zone_name, price_per_hour_vnd, pc_count, cpu_spec, gpu_spec, ram_gb, monitor_hz, monitor_spec, gear_spec
)
SELECT cv.id, 'Khu trải nghiệm ZOWIE (Chính hãng)', 0, 0, '', '', 0, 240, 'ZOWIE', ''
FROM cyber_venues cv
WHERE cv.slug = 'hn-gaming-x-90-thai-thinh-252357'
  AND NOT EXISTS (SELECT 1 FROM venue_zones vz WHERE vz.venue_id = cv.id);
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-gaming-x-5-40-tran-duy-hung-e73a07',
  'Gaming X 5/40 Trần Duy Hưng',
  'mini_cyber',
  'HN',
  'Cầu Giấy',
  'Cầu Giấy',
  '',
  'Số 5/40 Trần Duy Hưng, phường Trung Hoà, quận Cầu Giấy, Hà Nội',
  'mat_tien',
  'Giờ: 24h/7 · SĐT: 0944385885 · Nguồn: BenQ ZOWIE Vietnam',
  '',
  ST_SetSRID(ST_MakePoint(105.801682, 21.012802), 4326)::geography,
  0, 0, 0, NULL, '', TRUE, FALSE,
  ARRAY['ZOWIE'],
  '{}'::text[],
  '/images/mini-cyber.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.801682, 21.012802), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO venue_zones (
  venue_id, zone_name, price_per_hour_vnd, pc_count, cpu_spec, gpu_spec, ram_gb, monitor_hz, monitor_spec, gear_spec
)
SELECT cv.id, 'Khu trải nghiệm ZOWIE (Chính hãng)', 0, 0, '', '', 0, 240, 'ZOWIE', ''
FROM cyber_venues cv
WHERE cv.slug = 'hn-gaming-x-5-40-tran-duy-hung-e73a07'
  AND NOT EXISTS (SELECT 1 FROM venue_zones vz WHERE vz.venue_id = cv.id);
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-gaming-x-424-nguyen-trai-cab358',
  'Gaming X 424 Nguyễn Trãi',
  'esports_arena',
  'HN',
  'Thanh Xuân',
  'Thanh Xuân',
  '',
  'Tầng 3 Số 424 Nguyễn Trãi, Thanh Xuân, Hà Nội',
  'mat_tien',
  'Giờ: 24h/7 · SĐT: 0944385885 · Nguồn: BenQ ZOWIE Vietnam',
  '',
  ST_SetSRID(ST_MakePoint(105.80518, 20.993159), 4326)::geography,
  0, 0, 0, NULL, '', TRUE, FALSE,
  ARRAY['ZOWIE'],
  '{}'::text[],
  '/images/cyber-arena.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.80518, 20.993159), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO venue_zones (
  venue_id, zone_name, price_per_hour_vnd, pc_count, cpu_spec, gpu_spec, ram_gb, monitor_hz, monitor_spec, gear_spec
)
SELECT cv.id, 'Khu trải nghiệm ZOWIE (Chính hãng)', 0, 0, '', '', 0, 240, 'ZOWIE', ''
FROM cyber_venues cv
WHERE cv.slug = 'hn-gaming-x-424-nguyen-trai-cab358'
  AND NOT EXISTS (SELECT 1 FROM venue_zones vz WHERE vz.venue_id = cv.id);
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-vikings-gaming-697-giai-phong-df8ce9',
  'Vikings Gaming 697 Giải Phóng',
  'esports_arena',
  'HN',
  'Hoàng Mai',
  'Hoàng Mai',
  '',
  'Tầng 4, 697 Giải Phóng, phường Giáp Bát, quận Hoàng Mai, Hà Nội',
  'mat_tien',
  'Giờ: Thứ 2 - Chủ Nhật (08:00 - 22:00) · SĐT: (+84) 24 7303 6886 · Nguồn: BenQ ZOWIE Vietnam',
  '',
  ST_SetSRID(ST_MakePoint(105.841252, 20.988507), 4326)::geography,
  0, 0, 0, NULL, '', FALSE, FALSE,
  ARRAY['ZOWIE XL2540K 240Hz / XL2546K 240Hz / XL2566K 360Hz / XL2586X 540Hz'],
  '{}'::text[],
  '/images/cyber-arena.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.841252, 20.988507), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO venue_zones (
  venue_id, zone_name, price_per_hour_vnd, pc_count, cpu_spec, gpu_spec, ram_gb, monitor_hz, monitor_spec, gear_spec
)
SELECT cv.id, 'Khu trải nghiệm ZOWIE (Chính hãng)', 0, 0, '', '', 0, 540, 'ZOWIE XL2540K 240Hz / XL2546K 240Hz / XL2566K 360Hz / XL2586X 540Hz', ''
FROM cyber_venues cv
WHERE cv.slug = 'hn-vikings-gaming-697-giai-phong-df8ce9'
  AND NOT EXISTS (SELECT 1 FROM venue_zones vz WHERE vz.venue_id = cv.id);
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-vikings-gaming-713-hoang-hoa-tham-6a2fbe',
  'Vikings Gaming 713 Hoàng Hoa Thám',
  'esports_arena',
  'HN',
  'Ba Đình',
  'Ba Đình',
  '',
  'Tầng 5, 6, 7, 713 Hoàng Hoa Thám, phường Vĩnh Phúc, quận Ba Đình, Hà Nội',
  'mat_tien',
  'Giờ: Thứ 2 - Chủ Nhật (08:00 - 22:00) · SĐT: (+84) 24 7303 6886 · Nguồn: BenQ ZOWIE Vietnam',
  '',
  ST_SetSRID(ST_MakePoint(105.807173, 21.047383), 4326)::geography,
  0, 0, 0, NULL, '', FALSE, FALSE,
  ARRAY['ZOWIE XL2540K 240Hz / XL2546K 240Hz / XL2566K 360Hz / XL2586X 540Hz'],
  '{}'::text[],
  '/images/cyber-arena.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.807173, 21.047383), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO venue_zones (
  venue_id, zone_name, price_per_hour_vnd, pc_count, cpu_spec, gpu_spec, ram_gb, monitor_hz, monitor_spec, gear_spec
)
SELECT cv.id, 'Khu trải nghiệm ZOWIE (Chính hãng)', 0, 0, '', '', 0, 540, 'ZOWIE XL2540K 240Hz / XL2546K 240Hz / XL2566K 360Hz / XL2586X 540Hz', ''
FROM cyber_venues cv
WHERE cv.slug = 'hn-vikings-gaming-713-hoang-hoa-tham-6a2fbe'
  AND NOT EXISTS (SELECT 1 FROM venue_zones vz WHERE vz.venue_id = cv.id);
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-vikings-gaming-64-bach-dang-42be1e',
  'Vikings Gaming 64 Bạch Đằng',
  'esports_arena',
  'HN',
  'Hoàn Kiếm',
  'Hoàn Kiếm',
  '',
  'Tầng 3, 64 Bạch Đằng, phường Chương Dương, quận Hoàn Kiếm, Hà Nội',
  'mat_tien',
  'Giờ: Thứ 2 - Chủ Nhật (08:00 - 22:00) · SĐT: (+84) 24 7303 6886 · Nguồn: BenQ ZOWIE Vietnam',
  '',
  ST_SetSRID(ST_MakePoint(105.859453, 21.030437), 4326)::geography,
  0, 0, 0, NULL, '', FALSE, FALSE,
  ARRAY['ZOWIE XL2540K 240Hz / XL2546K 240Hz / XL2566K 360Hz / XL2586X 540Hz'],
  '{}'::text[],
  '/images/cyber-arena.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.859453, 21.030437), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO venue_zones (
  venue_id, zone_name, price_per_hour_vnd, pc_count, cpu_spec, gpu_spec, ram_gb, monitor_hz, monitor_spec, gear_spec
)
SELECT cv.id, 'Khu trải nghiệm ZOWIE (Chính hãng)', 0, 0, '', '', 0, 540, 'ZOWIE XL2540K 240Hz / XL2546K 240Hz / XL2566K 360Hz / XL2586X 540Hz', ''
FROM cyber_venues cv
WHERE cv.slug = 'hn-vikings-gaming-64-bach-dang-42be1e'
  AND NOT EXISTS (SELECT 1 FROM venue_zones vz WHERE vz.venue_id = cv.id);
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-game-home-19-ho-tung-mau-9188da',
  'Game Home 19 Hồ Tùng Mậu',
  'esports_arena',
  'HN',
  'Cầu Giấy',
  'Cầu Giấy',
  '',
  '19 Hồ Tùng Mậu, phường Mai Dịch, quận Cầu Giấy, Hà Nội',
  'mat_tien',
  'Giờ: 24h/7 · SĐT: 035 357 7616 · Nguồn: BenQ ZOWIE Vietnam',
  '',
  ST_SetSRID(ST_MakePoint(105.777894, 21.036387), 4326)::geography,
  0, 0, 0, NULL, '', TRUE, FALSE,
  ARRAY['ZOWIE XL2546K 240Hz / XL2566K 360Hz'],
  '{}'::text[],
  '/images/cyber-arena.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.777894, 21.036387), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO venue_zones (
  venue_id, zone_name, price_per_hour_vnd, pc_count, cpu_spec, gpu_spec, ram_gb, monitor_hz, monitor_spec, gear_spec
)
SELECT cv.id, 'Khu trải nghiệm ZOWIE (Chính hãng)', 0, 0, '', '', 0, 360, 'ZOWIE XL2546K 240Hz / XL2566K 360Hz', ''
FROM cyber_venues cv
WHERE cv.slug = 'hn-game-home-19-ho-tung-mau-9188da'
  AND NOT EXISTS (SELECT 1 FROM venue_zones vz WHERE vz.venue_id = cv.id);
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-game-home-1174-duong-lang-52edd9',
  'Game Home 1174 Đường Láng',
  'esports_arena',
  'HN',
  'Đống Đa',
  'Đống Đa',
  '',
  '1174 Đường Láng, phường Láng Thượng, quận Đống Đa, Hà Nội',
  'mat_tien',
  'Giờ: 24h/7 · SĐT: 035 357 7616 · Nguồn: BenQ ZOWIE Vietnam',
  '',
  ST_SetSRID(ST_MakePoint(105.799404, 21.027108), 4326)::geography,
  0, 0, 0, NULL, '', TRUE, FALSE,
  ARRAY['ZOWIE XL2546K 240Hz / XL2566K 360Hz'],
  '{}'::text[],
  '/images/cyber-arena.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.799404, 21.027108), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO venue_zones (
  venue_id, zone_name, price_per_hour_vnd, pc_count, cpu_spec, gpu_spec, ram_gb, monitor_hz, monitor_spec, gear_spec
)
SELECT cv.id, 'Khu trải nghiệm ZOWIE (Chính hãng)', 0, 0, '', '', 0, 360, 'ZOWIE XL2546K 240Hz / XL2566K 360Hz', ''
FROM cyber_venues cv
WHERE cv.slug = 'hn-game-home-1174-duong-lang-52edd9'
  AND NOT EXISTS (SELECT 1 FROM venue_zones vz WHERE vz.venue_id = cv.id);
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-oeg-stadium-178-tay-son-72ed76',
  'OEG Stadium 178 Tây Sơn',
  'esports_arena',
  'HN',
  'Đống Đa',
  'Đống Đa',
  '',
  '178 Tây Sơn, quận Đống Đa, Hà Nội',
  'mat_tien',
  'Giờ: 24h/7 · SĐT: 036 345 9459 · Nguồn: BenQ ZOWIE Vietnam',
  '',
  ST_SetSRID(ST_MakePoint(105.824759, 21.010428), 4326)::geography,
  0, 0, 0, NULL, '', TRUE, FALSE,
  ARRAY['ZOWIE XL2566K 360Hz'],
  '{}'::text[],
  '/images/cyber-arena.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.824759, 21.010428), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO venue_zones (
  venue_id, zone_name, price_per_hour_vnd, pc_count, cpu_spec, gpu_spec, ram_gb, monitor_hz, monitor_spec, gear_spec
)
SELECT cv.id, 'Khu trải nghiệm ZOWIE (Chính hãng)', 0, 0, '', '', 0, 360, 'ZOWIE XL2566K 360Hz', ''
FROM cyber_venues cv
WHERE cv.slug = 'hn-oeg-stadium-178-tay-son-72ed76'
  AND NOT EXISTS (SELECT 1 FROM venue_zones vz WHERE vz.venue_id = cv.id);
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-loka-space-34b99b',
  'Loka Space',
  'esports_arena',
  'HN',
  'Thanh Xuân',
  'Thanh Xuân',
  '',
  '557 Vũ Tông Phan, phường Khương Đình, quận Thanh Xuân, Hà Nội',
  'mat_tien',
  'Giờ: 24h/7 · SĐT: 038 548 1616 · Nguồn: BenQ ZOWIE Vietnam',
  '',
  ST_SetSRID(ST_MakePoint(105.815133, 20.984708), 4326)::geography,
  0, 0, 0, NULL, '', TRUE, FALSE,
  ARRAY['ZOWIE XL2546K 240Hz / XL2566K 360Hz'],
  '{}'::text[],
  '/images/cyber-arena.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.815133, 20.984708), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO venue_zones (
  venue_id, zone_name, price_per_hour_vnd, pc_count, cpu_spec, gpu_spec, ram_gb, monitor_hz, monitor_spec, gear_spec
)
SELECT cv.id, 'Khu trải nghiệm ZOWIE (Chính hãng)', 0, 0, '', '', 0, 360, 'ZOWIE XL2546K 240Hz / XL2566K 360Hz', ''
FROM cyber_venues cv
WHERE cv.slug = 'hn-loka-space-34b99b'
  AND NOT EXISTS (SELECT 1 FROM venue_zones vz WHERE vz.venue_id = cv.id);
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-oeg-stadium-459-bach-mai-3dd580',
  'OEG Stadium 459 Bạch Mai',
  'esports_arena',
  'HN',
  'Hai Bà Trưng',
  'Hai Bà Trưng',
  '',
  '459 Bạch Mai, quận Hai Bà Trưng, Hà Nội',
  'mat_tien',
  'Giờ: 24h/7 · SĐT: 036 345 9459 · Nguồn: BenQ ZOWIE Vietnam',
  '',
  ST_SetSRID(ST_MakePoint(105.853641, 21.001774), 4326)::geography,
  0, 0, 0, NULL, '', TRUE, FALSE,
  ARRAY['ZOWIE XL2566K 360Hz'],
  '{}'::text[],
  '/images/cyber-arena.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.853641, 21.001774), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO venue_zones (
  venue_id, zone_name, price_per_hour_vnd, pc_count, cpu_spec, gpu_spec, ram_gb, monitor_hz, monitor_spec, gear_spec
)
SELECT cv.id, 'Khu trải nghiệm ZOWIE (Chính hãng)', 0, 0, '', '', 0, 360, 'ZOWIE XL2566K 360Hz', ''
FROM cyber_venues cv
WHERE cv.slug = 'hn-oeg-stadium-459-bach-mai-3dd580'
  AND NOT EXISTS (SELECT 1 FROM venue_zones vz WHERE vz.venue_id = cv.id);
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-oeg-stadium-101-chien-thang-b7733f',
  'OEG Stadium 101 Chiến Thắng',
  'esports_arena',
  'HN',
  'Hà Đông',
  'Hà Đông',
  '',
  '101 Chiến Thắng, quận Hà Đông, Hà Nội',
  'mat_tien',
  'Giờ: 24h/7 · SĐT: 036 345 9459 · Nguồn: BenQ ZOWIE Vietnam',
  '',
  ST_SetSRID(ST_MakePoint(105.794344, 20.98128), 4326)::geography,
  0, 0, 0, NULL, '', TRUE, FALSE,
  ARRAY['ZOWIE XL2566K 360Hz'],
  '{}'::text[],
  '/images/cyber-arena.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.794344, 20.98128), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO venue_zones (
  venue_id, zone_name, price_per_hour_vnd, pc_count, cpu_spec, gpu_spec, ram_gb, monitor_hz, monitor_spec, gear_spec
)
SELECT cv.id, 'Khu trải nghiệm ZOWIE (Chính hãng)', 0, 0, '', '', 0, 360, 'ZOWIE XL2566K 360Hz', ''
FROM cyber_venues cv
WHERE cv.slug = 'hn-oeg-stadium-101-chien-thang-b7733f'
  AND NOT EXISTS (SELECT 1 FROM venue_zones vz WHERE vz.venue_id = cv.id);
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-ocean-gaming-center-195fbf',
  'Ocean Gaming Center',
  'mini_cyber',
  'HN',
  'Ba Đình',
  'Ba Đình',
  '',
  '168 P. Ngọc Khánh, Giảng Võ, Ba Đình, Hà Nội',
  'mat_tien',
  'Giờ: Mở cả ngày · SĐT: 0386 203 168 · Nguồn: Danh bạ Google Maps Hà Nội (MeeyMap)',
  '',
  ST_SetSRID(ST_MakePoint(105.818746, 21.025092), 4326)::geography,
  0, 0, 0, NULL, '', TRUE, FALSE,
  '{}'::text[],
  '{}'::text[],
  '/images/mini-cyber.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.818746, 21.025092), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-cyber-game-vipgaming-net-6005fd',
  'Cyber Game VIPGAMING Net',
  'mini_cyber',
  'HN',
  'Ba Đình',
  'Ba Đình',
  '',
  '185 P. Đội Cấn, Đội Cấn, Ba Đình, Hà Nội',
  'mat_tien',
  'Giờ: Mở cả ngày · SĐT: 0948 308 037 · Nguồn: Danh bạ Google Maps Hà Nội (MeeyMap)',
  '',
  ST_SetSRID(ST_MakePoint(105.82425, 21.03503), 4326)::geography,
  0, 0, 0, NULL, '', TRUE, FALSE,
  '{}'::text[],
  '{}'::text[],
  '/images/mini-cyber.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.82425, 21.03503), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-cyber-xanh-gaming-cho-buoi-252514',
  'CYBER XANH GAMING chợ Bưởi',
  'mini_cyber',
  'HN',
  'Ba Đình',
  'Ba Đình',
  '',
  '722 Đ. Hoàng Hoa Thám, Bưởi, Ba Đình, Hà Nội',
  'mat_tien',
  'Giờ: Mở cả ngày · SĐT: 0972 288 388 · Nguồn: Danh bạ Google Maps Hà Nội (MeeyMap)',
  '',
  ST_SetSRID(ST_MakePoint(105.806435, 21.047625), 4326)::geography,
  0, 0, 0, NULL, '', TRUE, FALSE,
  '{}'::text[],
  '{}'::text[],
  '/images/mini-cyber.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.806435, 21.047625), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-quan-net-gamingx-dfe12a',
  'Quán nét GamingX',
  'esports_arena',
  'HN',
  'Ba Đình',
  'Ba Đình',
  '',
  '21 Ng. 465 P. Đội Cấn, Vĩnh Phú, Ba Đình, Hà Nội',
  'mat_tien',
  'Giờ: Đang mở cửa ⋅ Đóng cửa lúc 0:00 · SĐT: 0978 196 886 · Nguồn: Danh bạ Google Maps Hà Nội (MeeyMap)',
  '',
  ST_SetSRID(ST_MakePoint(105.807674, 21.038958), 4326)::geography,
  0, 0, 0, NULL, '', FALSE, FALSE,
  '{}'::text[],
  '{}'::text[],
  '/images/cyber-arena.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.807674, 21.038958), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-phoenix886-gaming-dd0131',
  'Phoenix886 Gaming',
  'mini_cyber',
  'HN',
  'Đống Đa',
  'Đống Đa',
  '',
  '13 Ng. Hoà Bình, Thổ Quan, Đống Đa, Hà Nội',
  'mat_tien',
  'Giờ: Mở cả ngày · SĐT: 0977 761 102 · Nguồn: Danh bạ Google Maps Hà Nội (MeeyMap)',
  '',
  ST_SetSRID(ST_MakePoint(105.835344, 21.019604), 4326)::geography,
  0, 0, 0, NULL, '', TRUE, FALSE,
  '{}'::text[],
  '{}'::text[],
  '/images/mini-cyber.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.835344, 21.019604), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-cyber-game-net-speed-gaming-ii-d0fedd',
  'Cyber Game Net – Speed Gaming II',
  'mini_cyber',
  'HN',
  'Đống Đa',
  'Đống Đa',
  '',
  '77 Ng. 252 P. Tây Sơn, Trung Liệt, Đống Đa, Hà Nội',
  'mat_tien',
  'Giờ: Mở cả ngày · SĐT: 0988 895 635 · Nguồn: Danh bạ Google Maps Hà Nội (MeeyMap)',
  '',
  ST_SetSRID(ST_MakePoint(105.8235, 21.007944), 4326)::geography,
  0, 0, 0, NULL, '', TRUE, FALSE,
  '{}'::text[],
  '{}'::text[],
  '/images/mini-cyber.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.8235, 21.007944), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-quan-internet-quang-dung-89-ham-tu-quan-560649',
  'Quán Internet Quang Dung 89 Hàm Tử Quan',
  'net_co',
  'HN',
  'Hoàn Kiếm',
  'Hoàn Kiếm',
  '',
  '89 Hàm Tử Quan, Phúc Tân, Hoàn Kiếm, Hà Nội',
  'mat_tien',
  'Giờ: Đang mở cửa ⋅ Đóng cửa lúc 23:00 · SĐT: 0367 872 222 · Nguồn: Danh bạ Google Maps Hà Nội (MeeyMap)',
  '',
  ST_SetSRID(ST_MakePoint(105.858873, 21.032321), 4326)::geography,
  0, 0, 0, NULL, '', FALSE, FALSE,
  '{}'::text[],
  '{}'::text[],
  '/images/net-co.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.858873, 21.032321), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-quan-gamestop-b619b0',
  'Quán gamestop',
  'net_co',
  'HN',
  'Tây Hồ',
  'Tây Hồ',
  '',
  '462 Đ. Âu Cơ, Nhật Tân, Tây Hồ, Hà Nội',
  'mat_tien',
  'Giờ: Mở cả ngày · SĐT: 0968 668 683 · Nguồn: Danh bạ Google Maps Hà Nội (MeeyMap)',
  '',
  ST_SetSRID(ST_MakePoint(105.818844, 21.080437), 4326)::geography,
  0, 0, 0, NULL, '', TRUE, FALSE,
  '{}'::text[],
  '{}'::text[],
  '/images/net-co.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.818844, 21.080437), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-gaming-x-cybercafe-tang-3b-ctm-complex-139-cau-giay-cf8be8',
  'Gaming X cybercafe – Tầng 3B CTM Complex 139 Cầu Giấy',
  'esports_arena',
  'HN',
  'Cầu Giấy',
  'Cầu Giấy',
  '',
  '139 Đ. Cầu Giấy, Quan Hoa, Cầu Giấy, Hà Nội',
  'mat_tien',
  'Giờ: Mở cả ngày · SĐT: 024 3386 3939 · Nguồn: Danh bạ Google Maps Hà Nội (MeeyMap)',
  '',
  ST_SetSRID(ST_MakePoint(105.799177, 21.031907), 4326)::geography,
  0, 0, 0, NULL, '', TRUE, FALSE,
  '{}'::text[],
  '{}'::text[],
  '/images/cyber-arena.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.799177, 21.031907), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-cybergame-cau-giay-84acf6',
  'Cybergame cầu giấy',
  'mini_cyber',
  'HN',
  'Cầu Giấy',
  'Cầu Giấy',
  '',
  '25 Ng. 68 Đ. Cầu Giấy, Quan Hoa, Cầu Giấy, Hà Nội',
  'mat_tien',
  'Giờ: Mở cả ngày · SĐT: 0936 646 426 · Nguồn: Danh bạ Google Maps Hà Nội (MeeyMap)',
  '',
  ST_SetSRID(ST_MakePoint(105.800475, 21.031087), 4326)::geography,
  0, 0, 0, NULL, '', TRUE, FALSE,
  '{}'::text[],
  '{}'::text[],
  '/images/mini-cyber.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.800475, 21.031087), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-hung-net-cyber-game-0ac9ac',
  'Hùng Nét Cyber Game',
  'mini_cyber',
  'HN',
  'Cầu Giấy',
  'Cầu Giấy',
  '',
  '18 Ng. 43 P. Trung Kính, Trung Hoà, Cầu Giấy, Hà Nội',
  'mat_tien',
  'Giờ: Mở cả ngày · SĐT: 024 3784 6420 · Nguồn: Danh bạ Google Maps Hà Nội (MeeyMap)',
  '',
  ST_SetSRID(ST_MakePoint(105.80057, 21.013232), 4326)::geography,
  0, 0, 0, NULL, '', TRUE, FALSE,
  '{}'::text[],
  '{}'::text[],
  '/images/mini-cyber.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.80057, 21.013232), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-kow-gaming-internet-0093e8',
  'Kow Gaming Internet',
  'mini_cyber',
  'HN',
  'Cầu Giấy',
  'Cầu Giấy',
  '',
  'Số 5, ngõ 40, Trần Duy Hưng, Ngõ 15 P. Trung Kính, nhỏ, Cầu Giấy, Hà Nội',
  'ngo_xe_may',
  'Giờ: Mở cả ngày · SĐT: 0359 460 589 · Nguồn: Danh bạ Google Maps Hà Nội (MeeyMap)',
  '',
  ST_SetSRID(ST_MakePoint(105.791501, 21.020676), 4326)::geography,
  0, 0, 0, NULL, '', TRUE, FALSE,
  '{}'::text[],
  '{}'::text[],
  '/images/mini-cyber.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.791501, 21.020676), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-vikings-esports-arena-cau-giay-a9adf4',
  'Vikings Esports Arena Cầu Giấy',
  'esports_arena',
  'HN',
  'Cầu Giấy',
  'Cầu Giấy',
  '',
  '20 Ng. 165 Đ. Cầu Giấy, Dịch Vọng, Cầu Giấy, Hà Nội',
  'mat_tien',
  'Giờ: Mở cả ngày · SĐT: 0387 922 247 · Nguồn: Danh bạ Google Maps Hà Nội (MeeyMap)',
  '',
  ST_SetSRID(ST_MakePoint(105.798362, 21.032735), 4326)::geography,
  0, 0, 0, NULL, '', TRUE, FALSE,
  '{}'::text[],
  '{}'::text[],
  '/images/cyber-arena.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.798362, 21.032735), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-king-esports-cyber-game-9818b7',
  'King Esports Cyber Game',
  'mini_cyber',
  'HN',
  'Cầu Giấy',
  'Cầu Giấy',
  '',
  '201 Đ. Cầu Giấy, Dịch Vọng, Cầu Giấy, Hà Nội',
  'mat_tien',
  'Giờ: Mở cả ngày · SĐT: 0926 855 444 · Nguồn: Danh bạ Google Maps Hà Nội (MeeyMap)',
  '',
  ST_SetSRID(ST_MakePoint(105.79779, 21.03327), 4326)::geography,
  0, 0, 0, NULL, '', TRUE, FALSE,
  '{}'::text[],
  '{}'::text[],
  '/images/mini-cyber.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.79779, 21.03327), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-vns-gaming-center-9f245c',
  'VNS Gaming Center',
  'mini_cyber',
  'HN',
  'Đống Đa',
  'Đống Đa',
  '',
  '524 Đ. Láng, Trung Hoà, Đống Đa, Hà Nội',
  'mat_tien',
  'Giờ: Mở cả ngày · SĐT: 0964 456 693 · Nguồn: Danh bạ Google Maps Hà Nội (MeeyMap)',
  '',
  ST_SetSRID(ST_MakePoint(105.811668, 21.010634), 4326)::geography,
  0, 0, 0, NULL, '', TRUE, FALSE,
  '{}'::text[],
  '{}'::text[],
  '/images/mini-cyber.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.811668, 21.010634), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-gaming-quan-net-van-chuong-32e40b',
  'GAMING QUÁN NÉT VĂN CHƯƠNG',
  'mini_cyber',
  'HN',
  'Đống Đa',
  'Đống Đa',
  '',
  '12 P. Hồ Văn Chương, Thổ Quan, Đống Đa, Hà Nội',
  'mat_tien',
  'Giờ: Mở cả ngày · SĐT: 0974 689 966 · Nguồn: Danh bạ Google Maps Hà Nội (MeeyMap)',
  '',
  ST_SetSRID(ST_MakePoint(105.833973, 21.020744), 4326)::geography,
  0, 0, 0, NULL, '', TRUE, FALSE,
  '{}'::text[],
  '{}'::text[],
  '/images/mini-cyber.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.833973, 21.020744), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-internet-speed-game-4c183e',
  'internet Speed Game',
  'net_co',
  'HN',
  'Đống Đa',
  'Đống Đa',
  '',
  '94 Ngõ 165 P. Chùa Bộc, Trung Liệt, Đống Đa, Hà Nội',
  'ngo_xe_may',
  'Giờ: Mở cả ngày · SĐT: 0356 227 451 · Nguồn: Danh bạ Google Maps Hà Nội (MeeyMap)',
  '',
  ST_SetSRID(ST_MakePoint(105.827263, 21.007875), 4326)::geography,
  0, 0, 0, NULL, '', TRUE, FALSE,
  '{}'::text[],
  '{}'::text[],
  '/images/net-co.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.827263, 21.007875), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-paradise-gaming-center-fe7665',
  'Paradise gaming center',
  'mini_cyber',
  'HN',
  'Đống Đa',
  'Đống Đa',
  '',
  'Số 34 Ng. 41 Phố Đông Tác, Kim Liên, Đống Đa, Hà Nội',
  'mat_tien',
  'Giờ: Mở cả ngày · SĐT: 0964 030 694 · Nguồn: Danh bạ Google Maps Hà Nội (MeeyMap)',
  '',
  ST_SetSRID(ST_MakePoint(105.832878, 21.00579), 4326)::geography,
  0, 0, 0, NULL, '', TRUE, FALSE,
  '{}'::text[],
  '{}'::text[],
  '/images/mini-cyber.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.832878, 21.00579), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-gaming-x-cyber-mini-5-tran-dai-nghia-c6f488',
  'Gaming X Cyber Mini – 5 Trần Đại Nghĩa',
  'esports_arena',
  'HN',
  'Hai Bà Trưng',
  'Hai Bà Trưng',
  '',
  '5 P. Trần Đại Nghĩa, Bách Khoa, Hai Bà Trưng, Hà Nội',
  'mat_tien',
  'Giờ: Mở cả ngày · SĐT: 0962 240 296 · Nguồn: Danh bạ Google Maps Hà Nội (MeeyMap)',
  '',
  ST_SetSRID(ST_MakePoint(105.844187, 21.007326), 4326)::geography,
  0, 0, 0, NULL, '', TRUE, FALSE,
  '{}'::text[],
  '{}'::text[],
  '/images/cyber-arena.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.844187, 21.007326), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-poseidon-cyber-game-164-le-thanh-nghi-258546',
  'Poseidon Cyber Game – 164 Lê Thanh Nghị',
  'mini_cyber',
  'HN',
  'Hai Bà Trưng',
  'Hai Bà Trưng',
  '',
  '164 P. Lê Thanh Nghị, Đồng Tâm, Hai Bà Trưng, Hà Nội',
  'mat_tien',
  'Giờ: Mở cả ngày · SĐT: 0989 346 696 · Nguồn: Danh bạ Google Maps Hà Nội (MeeyMap)',
  '',
  ST_SetSRID(ST_MakePoint(105.844386, 21.00188), 4326)::geography,
  0, 0, 0, NULL, '', TRUE, FALSE,
  '{}'::text[],
  '{}'::text[],
  '/images/mini-cyber.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.844386, 21.00188), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-vikings-esports-arena-doan-tran-nghiep-2a89e1',
  'Vikings Esports Arena Đoàn Trần Nghiệp',
  'esports_arena',
  'HN',
  'Hai Bà Trưng',
  'Hai Bà Trưng',
  '',
  '15 P. Đoàn Trần Nghiệp, Lê Đại Hành, Hai Bà Trưng, Hà Nội',
  'mat_tien',
  'Giờ: Mở cả ngày · SĐT: 0792 002 247 · Nguồn: Danh bạ Google Maps Hà Nội (MeeyMap)',
  '',
  ST_SetSRID(ST_MakePoint(105.848836, 21.011758), 4326)::geography,
  0, 0, 0, NULL, '', TRUE, FALSE,
  '{}'::text[],
  '{}'::text[],
  '/images/cyber-arena.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.848836, 21.011758), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-stargaming-center-140-tran-dai-nghia-c1ba46',
  'StarGaming Center 140 Trần Đại Nghĩa',
  'mini_cyber',
  'HN',
  'Hai Bà Trưng',
  'Hai Bà Trưng',
  '',
  '140 P. Trần Đại Nghĩa, Đồng Tâm, Hai Bà Trưng, Hà Nội',
  'mat_tien',
  'Giờ: Mở cả ngày · SĐT: 0986 178 934 · Nguồn: Danh bạ Google Maps Hà Nội (MeeyMap)',
  '',
  ST_SetSRID(ST_MakePoint(105.845112, 20.995426), 4326)::geography,
  0, 0, 0, NULL, '', TRUE, FALSE,
  '{}'::text[],
  '{}'::text[],
  '/images/mini-cyber.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.845112, 20.995426), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-dich-vu-internet-hoang-thi-anh-phuong-0b221f',
  'Dịch Vụ Internet Hoàng Thị Ánh Phương',
  'net_co',
  'HN',
  'Hai Bà Trưng',
  'Hai Bà Trưng',
  '',
  '114E3 P. Lê Thanh Nghị, Cầu Dền, Hai Bà Trưng, Hà Nội',
  'mat_tien',
  'SĐT: 0988 069 972 · Nguồn: Danh bạ Google Maps Hà Nội (MeeyMap)',
  '',
  ST_SetSRID(ST_MakePoint(105.848848, 21.003279), 4326)::geography,
  0, 0, 0, NULL, '', FALSE, FALSE,
  '{}'::text[],
  '{}'::text[],
  '/images/net-co.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.848848, 21.003279), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-atlantis-cyber-game-422c8a',
  'Atlantis cyber game',
  'mini_cyber',
  'HN',
  'Hoàng Mai',
  'Hoàng Mai',
  '',
  '313 Trương Định, Tương Mai, Hoàng Mai, Hà Nội',
  'mat_tien',
  'Giờ: Mở cả ngày · SĐT: 0528 311 111 · Nguồn: Danh bạ Google Maps Hà Nội (MeeyMap)',
  '',
  ST_SetSRID(ST_MakePoint(105.847235, 20.988281), 4326)::geography,
  0, 0, 0, NULL, '', TRUE, FALSE,
  '{}'::text[],
  '{}'::text[],
  '/images/mini-cyber.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.847235, 20.988281), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-quan-net-thi-huyen-a33186',
  'Quán nét thi – huyền',
  'net_co',
  'HN',
  'Hoàng Mai',
  'Hoàng Mai',
  '',
  '56 Ngh. 99/110 P. Định Công Hạ, Định Công, Hoàng Mai, Hà Nội',
  'mat_tien',
  'Giờ: Đang mở cửa ⋅ Đóng cửa lúc 22:00 · SĐT: 0976 191 689 · Nguồn: Danh bạ Google Maps Hà Nội (MeeyMap)',
  '',
  ST_SetSRID(ST_MakePoint(105.826973, 20.983001), 4326)::geography,
  0, 0, 0, NULL, '', FALSE, FALSE,
  '{}'::text[],
  '{}'::text[],
  '/images/net-co.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.826973, 20.983001), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-poseidon-cyber-game-11-389-truong-dinh-57926b',
  'Poseidon Cyber Game – 11/389 Trương Định',
  'mini_cyber',
  'HN',
  'Hoàng Mai',
  'Hoàng Mai',
  '',
  '11 Ng. 389 Đ. Trương Định, Tân Mai, Hoàng Mai, Hà Nội',
  'mat_tien',
  'Giờ: Mở cả ngày · SĐT: 0989 346 696 · Nguồn: Danh bạ Google Maps Hà Nội (MeeyMap)',
  '',
  ST_SetSRID(ST_MakePoint(105.846874, 20.986766), 4326)::geography,
  0, 0, 0, NULL, '', TRUE, FALSE,
  '{}'::text[],
  '{}'::text[],
  '/images/mini-cyber.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.846874, 20.986766), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-gamehome-linh-nam-f7dcb0',
  'GameHome Lĩnh Nam',
  'esports_arena',
  'HN',
  'Hoàng Mai',
  'Hoàng Mai',
  '',
  'Toà nhà HH01 (Khu Văn Phòng, 87 Đ. Lĩnh Nam, Mai Động, Hoàng Mai, Hà Nội',
  'mat_tien',
  'Giờ: Mở cả ngày · SĐT: 0386 199 368 · Nguồn: Danh bạ Google Maps Hà Nội (MeeyMap)',
  '',
  ST_SetSRID(ST_MakePoint(105.865731, 20.989225), 4326)::geography,
  0, 0, 0, NULL, '', TRUE, FALSE,
  '{}'::text[],
  '{}'::text[],
  '/images/cyber-arena.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.865731, 20.989225), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-gaming-center-hoang-beo-182d88',
  'Gaming Center Hoàng Béo',
  'mini_cyber',
  'HN',
  'Thanh Xuân',
  'Thanh Xuân',
  '',
  '46 P.Khương Trung, Khương Trung, Thanh Xuân, Hà Nội',
  'mat_tien',
  'Giờ: Mở cả ngày · SĐT: 0969 393 186 · Nguồn: Danh bạ Google Maps Hà Nội (MeeyMap)',
  '',
  ST_SetSRID(ST_MakePoint(105.818601, 20.9989), 4326)::geography,
  0, 0, 0, NULL, '', TRUE, FALSE,
  '{}'::text[],
  '{}'::text[],
  '/images/mini-cyber.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.818601, 20.9989), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-gaming-cyber-xanh-thanh-xuan-tang-5-176-nguyen-tuan-7bedf7',
  'GAMING CYBER XANH THANH XUÂN tầng 5 176 nguyễn tuân',
  'mini_cyber',
  'HN',
  'Thanh Xuân',
  'Thanh Xuân',
  '',
  '176 Đ. Nguyễn Tuân, Nhân Chính, Thanh Xuân, Hà Nội',
  'mat_tien',
  'Giờ: Mở cả ngày · SĐT: 0835 335 125 · Nguồn: Danh bạ Google Maps Hà Nội (MeeyMap)',
  '',
  ST_SetSRID(ST_MakePoint(105.802536, 20.99945), 4326)::geography,
  0, 0, 0, NULL, '', TRUE, FALSE,
  '{}'::text[],
  '{}'::text[],
  '/images/mini-cyber.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.802536, 20.99945), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-quan-net-88-gaming-01125e',
  'Quán net 88 gaming',
  'mini_cyber',
  'HN',
  'Long Biên',
  'Long Biên',
  '',
  '88 Đ. Cổ Linh, Long Biên, Hà Nội',
  'mat_tien',
  'Giờ: Mở cả ngày · SĐT: 0961 690 204 · Nguồn: Danh bạ Google Maps Hà Nội (MeeyMap)',
  '',
  ST_SetSRID(ST_MakePoint(105.89201, 21.028014), 4326)::geography,
  0, 0, 0, NULL, '', TRUE, FALSE,
  '{}'::text[],
  '{}'::text[],
  '/images/mini-cyber.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.89201, 21.028014), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-20-tl-gaming-2f17a3',
  '20 TL Gaming',
  'mini_cyber',
  'HN',
  'Long Biên',
  'Long Biên',
  '',
  '20 P. Hồng Tiến, Bồ Đề, Long Biên, Hà Nội',
  'mat_tien',
  'Giờ: Mở cả ngày · SĐT: 0336 011 082 · Nguồn: Danh bạ Google Maps Hà Nội (MeeyMap)',
  '',
  ST_SetSRID(ST_MakePoint(105.873336, 21.042304), 4326)::geography,
  0, 0, 0, NULL, '', TRUE, FALSE,
  '{}'::text[],
  '{}'::text[],
  '/images/mini-cyber.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.873336, 21.042304), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-ak-47-gaming-f12ec5',
  'AK 47 Gaming',
  'mini_cyber',
  'HN',
  'Long Biên',
  'Long Biên',
  '',
  '126 Đ. Cổ Linh, Long Biên, Hà Nội',
  'mat_tien',
  'Giờ: Đang mở cửa ⋅ Đóng cửa lúc 23:00 · SĐT: 0968 468 530 · Nguồn: Danh bạ Google Maps Hà Nội (MeeyMap)',
  '',
  ST_SetSRID(ST_MakePoint(105.892976, 21.027821), 4326)::geography,
  0, 0, 0, NULL, '', FALSE, FALSE,
  '{}'::text[],
  '{}'::text[],
  '/images/mini-cyber.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.892976, 21.027821), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-cyber-xanh-aof-cdd433',
  'Cyber Xanh – AOF',
  'mini_cyber',
  'HN',
  'Bắc Từ Liêm',
  'Bắc Từ Liêm',
  '',
  '16 Ngõ 58 Phố Lê Văn Hiến, Đông Ngạc, Bắc Từ Liêm, Hà Nội',
  'ngo_xe_may',
  'Giờ: Mở cả ngày · SĐT: 0364 836 305 · Nguồn: Danh bạ Google Maps Hà Nội (MeeyMap)',
  '',
  ST_SetSRID(ST_MakePoint(105.773547, 21.074655), 4326)::geography,
  0, 0, 0, NULL, '', TRUE, FALSE,
  '{}'::text[],
  '{}'::text[],
  '/images/mini-cyber.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.773547, 21.074655), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-top-gaming-072294',
  'Top Gaming',
  'mini_cyber',
  'HN',
  'Bắc Từ Liêm',
  'Bắc Từ Liêm',
  '',
  '43 Ng. 172 Đ. Phú Diễn, Phú Diễn, Bắc Từ Liêm, Hà Nội',
  'mat_tien',
  'Giờ: Mở cả ngày · SĐT: 0365 157 907 · Nguồn: Danh bạ Google Maps Hà Nội (MeeyMap)',
  '',
  ST_SetSRID(ST_MakePoint(105.763178, 21.04669), 4326)::geography,
  0, 0, 0, NULL, '', TRUE, FALSE,
  '{}'::text[],
  '{}'::text[],
  '/images/mini-cyber.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.763178, 21.04669), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-quan-net-gaming-victor-268-c40964',
  'Quán Net Gaming Victor 268',
  'mini_cyber',
  'HN',
  'Từ Liêm',
  'Từ Liêm',
  '',
  '473 Phúc Diễn, Xuân Phương, Từ Liêm, Hà Nội',
  'mat_tien',
  'Giờ: Mở cả ngày · SĐT: 0877 310 092 · Nguồn: Danh bạ Google Maps Hà Nội (MeeyMap)',
  '',
  ST_SetSRID(ST_MakePoint(105.754012, 21.025044), 4326)::geography,
  0, 0, 0, NULL, '', TRUE, FALSE,
  '{}'::text[],
  '{}'::text[],
  '/images/mini-cyber.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.754012, 21.025044), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-cyber-xanh-gaming-center-573573',
  'Cyber Xanh Gaming Center',
  'mini_cyber',
  'HN',
  'Nam Từ Liêm',
  'Nam Từ Liêm',
  '',
  '19 Đ. Hoàng Công Chất, Cầu Diễn, Nam Từ Liêm, Hà Nội',
  'mat_tien',
  'Giờ: Mở cả ngày · SĐT: 0866 659 965 · Nguồn: Danh bạ Google Maps Hà Nội (MeeyMap)',
  '',
  ST_SetSRID(ST_MakePoint(105.762098, 21.042044), 4326)::geography,
  0, 0, 0, NULL, '', TRUE, FALSE,
  '{}'::text[],
  '{}'::text[],
  '/images/mini-cyber.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.762098, 21.042044), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-titan-army-gaming-center-02-f622fa',
  'TITAN ARMY GAMING CENTER 02',
  'mini_cyber',
  'HN',
  'Hà Đông',
  'Hà Đông',
  '',
  '5 Ng. 583 Đ. Nguyễn Trãi, P. Văn Quán, Hà Đông, Hà Nội',
  'mat_tien',
  'Giờ: Mở cả ngày · SĐT: 0878 366 696 · Nguồn: Danh bạ Google Maps Hà Nội (MeeyMap)',
  '',
  ST_SetSRID(ST_MakePoint(105.795384, 20.985784), 4326)::geography,
  0, 0, 0, NULL, '', TRUE, FALSE,
  '{}'::text[],
  '{}'::text[],
  '/images/mini-cyber.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.795384, 20.985784), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-hm-gaming-ha-dong-b022e3',
  'HM Gaming Hà Đông',
  'mini_cyber',
  'HN',
  'Hà Đông',
  'Hà Đông',
  '',
  'LK3A01 Ngõ 17, P. Nguyễn Văn Lộc, P. Mộ Lao, Hà Đông, Hà Nội',
  'ngo_xe_may',
  'Giờ: Mở cả ngày · SĐT: 0388 899 555 · Nguồn: Danh bạ Google Maps Hà Nội (MeeyMap)',
  '',
  ST_SetSRID(ST_MakePoint(105.789247, 20.982477), 4326)::geography,
  0, 0, 0, NULL, '', TRUE, FALSE,
  '{}'::text[],
  '{}'::text[],
  '/images/mini-cyber.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.789247, 20.982477), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-netvip-so1-7c5cfe',
  'Netvip so1',
  'net_co',
  'HN',
  'Sơn Tây',
  'Sơn Tây',
  '',
  '1 P. Phạm Hồng Thái, P. Quang Trung, Sơn Tây, Hà Nội',
  'mat_tien',
  'SĐT: 0976 172 272 · Nguồn: Danh bạ Google Maps Hà Nội (MeeyMap)',
  '',
  ST_SetSRID(ST_MakePoint(105.507555, 21.139914), 4326)::geography,
  0, 0, 0, NULL, '', FALSE, FALSE,
  '{}'::text[],
  '{}'::text[],
  '/images/net-co.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.507555, 21.139914), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-pro-game-3-f50b94',
  'Pro Game 3',
  'net_co',
  'HN',
  'Gia Lâm',
  'Gia Lâm',
  '',
  '173, Trâu Quỳ, Gia Lâm, Hà Nội',
  'mat_tien',
  'Giờ: Mở cả ngày · SĐT: 0966 444 222 · Nguồn: Danh bạ Google Maps Hà Nội (MeeyMap)',
  '',
  ST_SetSRID(ST_MakePoint(105.937119, 21.006346), 4326)::geography,
  0, 0, 0, NULL, '', TRUE, FALSE,
  '{}'::text[],
  '{}'::text[],
  '/images/net-co.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.937119, 21.006346), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-hiep-beo-gamecenter3-f8c920',
  'Hiệp Béo GameCenter3',
  'net_co',
  'HN',
  'Gia Lâm',
  'Gia Lâm',
  '',
  'Ng. 86 Đ. Trâu Quỳ, Trâu Quỳ, Gia Lâm, Hà Nội',
  'mat_tien',
  'Giờ: Mở cả ngày · SĐT: 0979 434 969 · Nguồn: Danh bạ Google Maps Hà Nội (MeeyMap)',
  '',
  ST_SetSRID(ST_MakePoint(105.937927, 21.005038), 4326)::geography,
  0, 0, 0, NULL, '', TRUE, FALSE,
  '{}'::text[],
  '{}'::text[],
  '/images/net-co.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.937927, 21.005038), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-atom-gaming-7beab5',
  'Atom gaming',
  'mini_cyber',
  'HN',
  'Thanh Trì',
  'Thanh Trì',
  '',
  '76 Đ. Cầu Bươu, Tân Triều, Thanh Trì, Hà Nội',
  'mat_tien',
  'Giờ: Đang mở cửa · SĐT: 0345 212 403 · Nguồn: Danh bạ Google Maps Hà Nội (MeeyMap)',
  '',
  ST_SetSRID(ST_MakePoint(105.803734, 20.959303), 4326)::geography,
  0, 0, 0, NULL, '', FALSE, FALSE,
  '{}'::text[],
  '{}'::text[],
  '/images/mini-cyber.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.803734, 20.959303), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-game-barto-d29ce4',
  'Game Barto',
  'net_co',
  'HN',
  'Thanh Trì',
  'Thanh Trì',
  '',
  '528 Đ. Kim Giang, Thanh Liệt, Thanh Trì, Hà Nội',
  'mat_tien',
  'Giờ: Mở cả ngày · SĐT: 0869 113 504 · Nguồn: Danh bạ Google Maps Hà Nội (MeeyMap)',
  '',
  ST_SetSRID(ST_MakePoint(105.823471, 20.968814), 4326)::geography,
  0, 0, 0, NULL, '', TRUE, FALSE,
  '{}'::text[],
  '{}'::text[],
  '/images/net-co.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.823471, 20.968814), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-quan-net-hh-gaming-efff3b',
  'Quán Nét – HH Gaming',
  'mini_cyber',
  'HN',
  'Đan Phượng',
  'Đan Phượng',
  '',
  '118 Đường Tân Thành, Thượng Mỗ, Đan Phượng, Hà Nội',
  'mat_tien',
  'SĐT: 0966 949 197 · Nguồn: Danh bạ Google Maps Hà Nội (MeeyMap)',
  '',
  ST_SetSRID(ST_MakePoint(105.677444, 21.111496), 4326)::geography,
  0, 0, 0, NULL, '', FALSE, FALSE,
  '{}'::text[],
  '{}'::text[],
  '/images/mini-cyber.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.677444, 21.111496), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-quan-net-star-gaming-a3f673',
  'Quán Net Star Gaming',
  'mini_cyber',
  'HN',
  'Ba Đình',
  'Ba Đình',
  '',
  'Ng. 173 Đ. Hoàng Hoa Thám/75 Đ. Hoàng Hoa Thám, Ngọc Hồ, Ba Đình, Hà Nội',
  'mat_tien',
  'Giờ: Mở cả ngày · SĐT: 0832 378 866 · Nguồn: Danh bạ Google Maps Hà Nội (MeeyMap)',
  '',
  ST_SetSRID(ST_MakePoint(105.826936, 21.039802), 4326)::geography,
  0, 0, 0, NULL, '', TRUE, FALSE,
  '{}'::text[],
  '{}'::text[],
  '/images/mini-cyber.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.826936, 21.039802), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-g-gaming-center-0db35f',
  'G Gaming Center',
  'mini_cyber',
  'HN',
  'Bắc Từ Liêm',
  'Bắc Từ Liêm',
  '',
  '59 Phạm Văn Đồng, Cổ Nhuế, Bắc Từ Liêm, Hà Nội',
  'mat_tien',
  'Giờ: Mở cả ngày · SĐT: 0349 991 936 · Nguồn: Danh bạ Google Maps Hà Nội (MeeyMap)',
  '',
  ST_SetSRID(ST_MakePoint(105.787612, 21.077846), 4326)::geography,
  0, 0, 0, NULL, '', TRUE, FALSE,
  '{}'::text[],
  '{}'::text[],
  '/images/mini-cyber.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.787612, 21.077846), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-quan-net-my-phuong-ef27cf',
  'Quán Nét Mỹ Phượng',
  'net_co',
  'HN',
  'Hà Đông',
  'Hà Đông',
  '',
  '126a P. Văn Phúc, Khu đô thị Văn Phú, Hà Đông, Hà Nội',
  'mat_tien',
  'Giờ: Đang mở cửa ⋅ Đóng cửa lúc 23:00 · SĐT: 0911 992 558 · Nguồn: Danh bạ Google Maps Hà Nội (MeeyMap)',
  '',
  ST_SetSRID(ST_MakePoint(105.762811, 20.959816), 4326)::geography,
  0, 0, 0, NULL, '', FALSE, FALSE,
  '{}'::text[],
  '{}'::text[],
  '/images/net-co.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.762811, 20.959816), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-shin-gaming-2cd7b5',
  'Shin gaming',
  'mini_cyber',
  'HN',
  'Thanh Trì',
  'Thanh Trì',
  '',
  '15 Ng. 72 Tựu Liệt, Văn Điển, Thanh Trì, Hà Nội',
  'mat_tien',
  'Giờ: Mở cả ngày · SĐT: 0968 921 088 · Nguồn: Danh bạ Google Maps Hà Nội (MeeyMap)',
  '',
  ST_SetSRID(ST_MakePoint(105.841283, 20.954918), 4326)::geography,
  0, 0, 0, NULL, '', TRUE, FALSE,
  '{}'::text[],
  '{}'::text[],
  '/images/mini-cyber.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.841283, 20.954918), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-quan-net-nguyen-ngoc-vu-0b864c',
  'Quán Net Nguyễn Ngọc Vũ',
  'net_co',
  'HN',
  'Cầu Giấy',
  'Cầu Giấy',
  '',
  '169 Đ. Nguyễn Ngọc Vũ, Trung Hoà, Cầu Giấy, Hà Nội',
  'mat_tien',
  'Giờ: Đang mở cửa · Nguồn: Danh bạ Google Maps Hà Nội (MeeyMap)',
  '',
  ST_SetSRID(ST_MakePoint(105.807676, 21.012105), 4326)::geography,
  0, 0, 0, NULL, '', FALSE, FALSE,
  '{}'::text[],
  '{}'::text[],
  '/images/net-co.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.807676, 21.012105), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-spartacus-gaming-center-85eaed',
  'Spartacus Gaming Center',
  'esports_arena',
  'HN',
  'Đống Đa',
  'Đống Đa',
  '',
  '195 P. Khâm Thiên, Thổ Quan, Đống Đa, Hà Nội',
  'mat_tien',
  'Giờ: Đang mở cửa · Nguồn: Danh bạ Google Maps Hà Nội (MeeyMap)',
  '',
  ST_SetSRID(ST_MakePoint(105.834639, 21.019114), 4326)::geography,
  0, 0, 0, NULL, '', FALSE, FALSE,
  '{}'::text[],
  '{}'::text[],
  '/images/cyber-arena.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.834639, 21.019114), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-quan-game-odds-5-8cf2a9',
  'Quán Game ODDS 5',
  'net_co',
  'HN',
  'Cầu Giấy',
  'Cầu Giấy',
  '',
  '59d Ng. 148 Đ. Trần Duy Hưng, Trung Hoà, Cầu Giấy, Hà Nội',
  'mat_tien',
  'Giờ: Mở cả ngày · Nguồn: Danh bạ Google Maps Hà Nội (MeeyMap)',
  '',
  ST_SetSRID(ST_MakePoint(105.798667, 21.010118), 4326)::geography,
  0, 0, 0, NULL, '', TRUE, FALSE,
  '{}'::text[],
  '{}'::text[],
  '/images/net-co.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.798667, 21.010118), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-quan-net-yen-hoa-cd8bb6',
  'Quán Net Yên Hòa',
  'net_co',
  'HN',
  'Cầu Giấy',
  'Cầu Giấy',
  '',
  '25 Ngõ 259 P. Yên Hòa, Yên Hoà, Cầu Giấy, Hà Nội',
  'ngo_xe_may',
  'Giờ: Mở cả ngày · Nguồn: Danh bạ Google Maps Hà Nội (MeeyMap)',
  '',
  ST_SetSRID(ST_MakePoint(105.791862, 21.022014), 4326)::geography,
  0, 0, 0, NULL, '', TRUE, FALSE,
  '{}'::text[],
  '{}'::text[],
  '/images/net-co.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.791862, 21.022014), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-game-internet-hong-phat-mai-dich-cau-giay-c97b9e',
  'Game internet Hồng Phát- Mai Dịch- Cầu Giấy',
  'net_co',
  'HN',
  'Cầu Giấy',
  'Cầu Giấy',
  '',
  '15 Ngõ 169 P. Doãn Kế Thiện, Mai Dịch, Cầu Giấy, Hà Nội',
  'ngo_xe_may',
  'Giờ: Mở cả ngày · Nguồn: Danh bạ Google Maps Hà Nội (MeeyMap)',
  '',
  ST_SetSRID(ST_MakePoint(105.776795, 21.041385), 4326)::geography,
  0, 0, 0, NULL, '', TRUE, FALSE,
  '{}'::text[],
  '{}'::text[],
  '/images/net-co.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.776795, 21.041385), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-gaming-vip-ngo-170-la-thanh-76418a',
  'Gaming VIP Ngõ 170 La Thành',
  'mini_cyber',
  'HN',
  'Đống Đa',
  'Đống Đa',
  '',
  'Ngõ 170 Đ. La Thành, P, Đống Đa, Hà Nội',
  'ngo_xe_may',
  'Giờ: Mở cả ngày · Nguồn: Danh bạ Google Maps Hà Nội (MeeyMap)',
  '',
  ST_SetSRID(ST_MakePoint(105.827417, 21.020465), 4326)::geography,
  0, 0, 0, NULL, '', TRUE, FALSE,
  '{}'::text[],
  '{}'::text[],
  '/images/mini-cyber.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.827417, 21.020465), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-reborn-gaming-e91038',
  'Reborn Gaming',
  'mini_cyber',
  'HN',
  'Hai Bà Trưng',
  'Hai Bà Trưng',
  '',
  '101 K11A P. Tạ Quang Bửu, Bách Khoa, Hai Bà Trưng, Hà Nội',
  'mat_tien',
  'Giờ: Mở cả ngày · Nguồn: Danh bạ Google Maps Hà Nội (MeeyMap)',
  '',
  ST_SetSRID(ST_MakePoint(105.849419, 21.001469), 4326)::geography,
  0, 0, 0, NULL, '', TRUE, FALSE,
  '{}'::text[],
  '{}'::text[],
  '/images/mini-cyber.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.849419, 21.001469), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-quan-internet-hq-gaming-bc3299',
  'Quán internet HQ Gaming',
  'mini_cyber',
  'HN',
  'Hai Bà Trưng',
  'Hai Bà Trưng',
  '',
  '16 Ngách 44 Ng. 158 Đ. Trương Định, Trương Định, Hai Bà Trưng, Hà Nội',
  'hem_sau',
  'Giờ: Đang mở cửa ⋅ Đóng cửa lúc 23:00 · Nguồn: Danh bạ Google Maps Hà Nội (MeeyMap)',
  '',
  ST_SetSRID(ST_MakePoint(105.849143, 20.991795), 4326)::geography,
  0, 0, 0, NULL, '', FALSE, FALSE,
  '{}'::text[],
  '{}'::text[],
  '/images/mini-cyber.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.849143, 20.991795), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-ingame-playstation-e73124',
  'iNGame Playstation',
  'net_co',
  'HN',
  'Hai Bà Trưng',
  'Hai Bà Trưng',
  '',
  '229 Ng. 35 P. Nguyễn An Ninh, Đồng Tâm, Hai Bà Trưng, Hà Nội',
  'mat_tien',
  'Giờ: Đang mở cửa ⋅ Đóng cửa lúc 23:00 · Nguồn: Danh bạ Google Maps Hà Nội (MeeyMap)',
  '',
  ST_SetSRID(ST_MakePoint(105.845888, 20.98894), 4326)::geography,
  0, 0, 0, NULL, '', FALSE, FALSE,
  '{}'::text[],
  '{}'::text[],
  '/images/net-co.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.845888, 20.98894), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-titan-army-gaming-center-88c2dd',
  'TITAN ARMY GAMING CENTER',
  'mini_cyber',
  'HN',
  'Hoàng Mai',
  'Hoàng Mai',
  '',
  '52 Đ. Lĩnh Nam, Mai Động, Hoàng Mai, Hà Nội',
  'mat_tien',
  'Giờ: Mở cả ngày · Nguồn: Danh bạ Google Maps Hà Nội (MeeyMap)',
  '',
  ST_SetSRID(ST_MakePoint(105.865099, 20.98962), 4326)::geography,
  0, 0, 0, NULL, '', TRUE, FALSE,
  '{}'::text[],
  '{}'::text[],
  '/images/mini-cyber.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.865099, 20.98962), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-mavis-gaming-tang-4-so-47-nguyen-tuan-9f841a',
  'Mavis Gaming Tầng 4 – Số 47 Nguyễn Tuân',
  'mini_cyber',
  'HN',
  'Thanh Xuân',
  'Thanh Xuân',
  '',
  '47 Đ. Nguyễn Tuân, Thanh Xuân Trung, Thanh Xuân, Hà Nội',
  'mat_tien',
  'Giờ: Mở cả ngày · Nguồn: Danh bạ Google Maps Hà Nội (MeeyMap)',
  '',
  ST_SetSRID(ST_MakePoint(105.805934, 20.995054), 4326)::geography,
  0, 0, 0, NULL, '', TRUE, FALSE,
  '{}'::text[],
  '{}'::text[],
  '/images/mini-cyber.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.805934, 20.995054), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-mavis-gaming-96-dinh-cong-47b321',
  'Mavis Gaming 96 Định Công',
  'mini_cyber',
  'HN',
  'Thanh Xuân',
  'Thanh Xuân',
  '',
  '96 P. Định Công, Phương Liệt, Thanh Xuân, Hà Nội',
  'mat_tien',
  'Giờ: Mở cả ngày · Nguồn: Danh bạ Google Maps Hà Nội (MeeyMap)',
  '',
  ST_SetSRID(ST_MakePoint(105.838705, 20.984524), 4326)::geography,
  0, 0, 0, NULL, '', TRUE, FALSE,
  '{}'::text[],
  '{}'::text[],
  '/images/mini-cyber.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.838705, 20.984524), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-net-co-0581ea',
  'NET CỎ',
  'net_co',
  'HN',
  'Bắc Từ Liêm',
  'Bắc Từ Liêm',
  '',
  '422 Đ. Hồ Tùng Mậu, Cầu Diễn, Bắc Từ Liêm, Hà Nội',
  'mat_tien',
  'Giờ: Mở cả ngày · Nguồn: Danh bạ Google Maps Hà Nội (MeeyMap)',
  '',
  ST_SetSRID(ST_MakePoint(105.762526, 21.041486), 4326)::geography,
  0, 0, 0, NULL, '', TRUE, FALSE,
  '{}'::text[],
  '{}'::text[],
  '/images/net-co.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.762526, 21.041486), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-gaming-quan-net-my-dinh-ca96dd',
  'GAMING QUÁN NÉT MỸ ĐÌNH',
  'mini_cyber',
  'HN',
  'Nam Từ Liêm',
  'Nam Từ Liêm',
  '',
  '531 Phúc Diễn, Xuân Phương, Nam Từ Liêm, Hà Nội',
  'mat_tien',
  'Giờ: Mở cả ngày · Nguồn: Danh bạ Google Maps Hà Nội (MeeyMap)',
  '',
  ST_SetSRID(ST_MakePoint(105.754585, 21.0235), 4326)::geography,
  0, 0, 0, NULL, '', TRUE, FALSE,
  '{}'::text[],
  '{}'::text[],
  '/images/mini-cyber.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.754585, 21.0235), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-spartacus-gaming-center-b1ee3c',
  'Spartacus Gaming Center',
  'esports_arena',
  'HN',
  'Hà Đông',
  'Hà Đông',
  '',
  '8 Đ. Quang Trung, P. Nguyễn Trãi, Hà Đông, Hà Nội',
  'mat_tien',
  'Giờ: Đang mở cửa · Nguồn: Danh bạ Google Maps Hà Nội (MeeyMap)',
  '',
  ST_SetSRID(ST_MakePoint(105.777337, 20.972424), 4326)::geography,
  0, 0, 0, NULL, '', FALSE, FALSE,
  '{}'::text[],
  '{}'::text[],
  '/images/cyber-arena.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.777337, 20.972424), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-the-thuong-gaming-513f2a',
  'Thế Thưởng Gaming',
  'mini_cyber',
  'HN',
  'Đan Phượng',
  'Đan Phượng',
  '',
  '39 Đ. Thống Nhất, Thọ Xuân, Đan Phượng, Hà Nội',
  'mat_tien',
  'Nguồn: Danh bạ Google Maps Hà Nội (MeeyMap)',
  '',
  ST_SetSRID(ST_MakePoint(105.648479, 21.119843), 4326)::geography,
  0, 0, 0, NULL, '', FALSE, FALSE,
  '{}'::text[],
  '{}'::text[],
  '/images/mini-cyber.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.648479, 21.119843), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-hm-gaming-adec8a',
  'HM Gaming',
  'mini_cyber',
  'HN',
  'Hà Đông',
  'Hà Đông',
  '',
  '69 P. Xốm, Quang Lãm, Hà Đông, Hà Nội',
  'mat_tien',
  'Giờ: Đang mở cửa · Nguồn: Danh bạ Google Maps Hà Nội (MeeyMap)',
  '',
  ST_SetSRID(ST_MakePoint(105.757015, 20.945797), 4326)::geography,
  0, 0, 0, NULL, '', FALSE, FALSE,
  '{}'::text[],
  '{}'::text[],
  '/images/mini-cyber.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.757015, 20.945797), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-ezgaming-d6dc11',
  'Ezgaming',
  'mini_cyber',
  'HN',
  'Hoàn Kiếm',
  'Hoàn Kiếm',
  '',
  'Trung Tâm Thương Mại Hàng Da, 1 P. Hàng Da, Hàng Bông, Hoàn Kiếm, Hà Nội',
  'mat_tien',
  'Giờ: Mở cả ngày · SĐT: 0365 335 599 · Nguồn: Danh bạ Google Maps Hà Nội (MeeyMap)',
  '',
  ST_SetSRID(ST_MakePoint(105.846326, 21.031142), 4326)::geography,
  0, 0, 0, NULL, '', TRUE, FALSE,
  '{}'::text[],
  '{}'::text[],
  '/images/mini-cyber.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.846326, 21.031142), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-red-game-nhat-internet-74b946',
  'Red Game Nhật Internet',
  'net_co',
  'HN',
  'Đống Đa',
  'Đống Đa',
  '',
  '102 A2 P. Thành Công, Thành Công, Đống Đa, Hà Nội',
  'mat_tien',
  'SĐT: 0912 019 547 · Nguồn: Danh bạ Google Maps Hà Nội (MeeyMap)',
  '',
  ST_SetSRID(ST_MakePoint(105.813386, 21.021702), 4326)::geography,
  0, 0, 0, NULL, '', FALSE, FALSE,
  '{}'::text[],
  '{}'::text[],
  '/images/net-co.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.813386, 21.021702), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-cardcenter-cyber-game-2-828dfd',
  'CardCenter Cyber Game 2',
  'mini_cyber',
  'HN',
  'Hai Bà Trưng',
  'Hai Bà Trưng',
  '',
  '233 P. Chùa Quỳnh, Quỳnh Lôi, Hai Bà Trưng, Hà Nội',
  'mat_tien',
  'Giờ: Mở cả ngày · SĐT: 0976 887 117 · Nguồn: Danh bạ Google Maps Hà Nội (MeeyMap)',
  '',
  ST_SetSRID(ST_MakePoint(105.853719, 20.999861), 4326)::geography,
  0, 0, 0, NULL, '', TRUE, FALSE,
  '{}'::text[],
  '{}'::text[],
  '/images/mini-cyber.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.853719, 20.999861), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-dich-vu-internet-game-viet-33c4c9',
  'Dịch Vụ Internet Game Việt',
  'net_co',
  'HN',
  'Hoàng Mai',
  'Hoàng Mai',
  '',
  '471 Trương Định, Tân Mai, Hoàng Mai, Hà Nội',
  'mat_tien',
  'Giờ: Mở cả ngày · SĐT: 0967 163 565 · Nguồn: Danh bạ Google Maps Hà Nội (MeeyMap)',
  '',
  ST_SetSRID(ST_MakePoint(105.845885, 20.983064), 4326)::geography,
  0, 0, 0, NULL, '', TRUE, FALSE,
  '{}'::text[],
  '{}'::text[],
  '/images/net-co.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.845885, 20.983064), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-cyberbit-gaming-center-cyber-game-vip-47fa70',
  'Cyberbit Gaming Center (Cyber Game VIP)',
  'mini_cyber',
  'HN',
  'Long Biên',
  'Long Biên',
  '',
  '34 ngõ 56/phố Nguyễn Lam, Phúc Đồng, Long Biên, Hà Nội',
  'ngo_xe_may',
  'Giờ: Mở cả ngày · SĐT: 0901 776 550 · Nguồn: Danh bạ Google Maps Hà Nội (MeeyMap)',
  '',
  ST_SetSRID(ST_MakePoint(105.902373, 21.04249), 4326)::geography,
  0, 0, 0, NULL, '', TRUE, FALSE,
  '{}'::text[],
  '{}'::text[],
  '/images/mini-cyber.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.902373, 21.04249), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-at-gaming-center-b927e1',
  'AT GAMING CENTER',
  'mini_cyber',
  'HN',
  'Từ Liêm',
  'Từ Liêm',
  '',
  'BT02 Hateco, Đ. Xuân Phương, Xuân Phương, Từ Liêm, Hà Nội',
  'mat_tien',
  'Giờ: Mở cả ngày · SĐT: 0911 422 363 · Nguồn: Danh bạ Google Maps Hà Nội (MeeyMap)',
  '',
  ST_SetSRID(ST_MakePoint(105.741302, 21.026038), 4326)::geography,
  0, 0, 0, NULL, '', TRUE, FALSE,
  '{}'::text[],
  '{}'::text[],
  '/images/mini-cyber.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.741302, 21.026038), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-cypher-gaming-9ad6fa',
  'Cypher gaming',
  'mini_cyber',
  'HN',
  'Hà Đông',
  'Hà Đông',
  '',
  'Cc Ngô Thì Nhậm, Hà Cầu, Hà Đông, Hà Nội',
  'mat_tien',
  'SĐT: 0919 715 929 · Nguồn: Danh bạ Google Maps Hà Nội (MeeyMap)',
  '',
  ST_SetSRID(ST_MakePoint(105.768275, 20.969837), 4326)::geography,
  0, 0, 0, NULL, '', FALSE, FALSE,
  '{}'::text[],
  '{}'::text[],
  '/images/mini-cyber.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.768275, 20.969837), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-t-t-gaming-net-ps4-b9e169',
  'T&T Gaming ( Net Ps4 )',
  'mini_cyber',
  'HN',
  'Thanh Trì',
  'Thanh Trì',
  '',
  '6 Đ. Yên Xá, Tân Triều, Thanh Trì, Hà Nội',
  'mat_tien',
  'Giờ: Đang mở cửa · SĐT: 0971 666 612 · Nguồn: Danh bạ Google Maps Hà Nội (MeeyMap)',
  '',
  ST_SetSRID(ST_MakePoint(105.797266, 20.968621), 4326)::geography,
  0, 0, 0, NULL, '', FALSE, FALSE,
  '{}'::text[],
  '{}'::text[],
  '/images/mini-cyber.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.797266, 20.968621), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-ks-gaming-3-30523e',
  'KS GAMING 3',
  'mini_cyber',
  'HN',
  'Thanh Trì',
  'Thanh Trì',
  '',
  'Thôn 3, Thanh Trì, Hà Nội',
  'mat_tien',
  'Giờ: Mở cả ngày · SĐT: 0855 786 866 · Nguồn: Danh bạ Google Maps Hà Nội (MeeyMap)',
  '',
  ST_SetSRID(ST_MakePoint(105.860001, 20.938914), 4326)::geography,
  0, 0, 0, NULL, '', TRUE, FALSE,
  '{}'::text[],
  '{}'::text[],
  '/images/mini-cyber.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.860001, 20.938914), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-beo-cyber-040d3b',
  'Béo Cyber',
  'mini_cyber',
  'HN',
  'Đan Phượng',
  'Đan Phượng',
  '',
  'QL32, Đan Phượng, Hà Nội',
  'mat_tien',
  'Giờ: Mở cả ngày · SĐT: 0946 677 226 · Nguồn: Danh bạ Google Maps Hà Nội (MeeyMap)',
  '',
  ST_SetSRID(ST_MakePoint(105.655774, 21.085293), 4326)::geography,
  0, 0, 0, NULL, '', TRUE, FALSE,
  '{}'::text[],
  '{}'::text[],
  '/images/mini-cyber.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.655774, 21.085293), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-quan-ps2-ps5-bi-a-internet-cat-toc-d5f353',
  'Quán -Ps2-Ps5 -Bi A – internet- Cắt Tóc',
  'net_co',
  'HN',
  'Quốc Oai',
  'Quốc Oai',
  '',
  'Xóm 3 thôn 1, Phượng Cách, Quốc Oai, Hà Nội',
  'mat_tien',
  'Giờ: Mở cả ngày · SĐT: 0388 766 361 · Nguồn: Danh bạ Google Maps Hà Nội (MeeyMap)',
  '',
  ST_SetSRID(ST_MakePoint(105.66092, 21.01171), 4326)::geography,
  0, 0, 0, NULL, '', TRUE, FALSE,
  '{}'::text[],
  '{}'::text[],
  '/images/net-co.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.66092, 21.01171), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-mit-gaming-f42ff5',
  'Mít Gaming',
  'mini_cyber',
  'HN',
  'Thạch Thất',
  'Thạch Thất',
  '',
  'Thôn 3, Thạch Thất, Hà Nội',
  'mat_tien',
  'SĐT: 0969 663 199 · Nguồn: Danh bạ Google Maps Hà Nội (MeeyMap)',
  '',
  ST_SetSRID(ST_MakePoint(105.580213, 21.053875), 4326)::geography,
  0, 0, 0, NULL, '', FALSE, FALSE,
  '{}'::text[],
  '{}'::text[],
  '/images/mini-cyber.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.580213, 21.053875), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-net-an-khang-2d49fb',
  'Net An Khang',
  'net_co',
  'HN',
  'Sóc Sơn',
  'Sóc Sơn',
  '',
  'QL3, Xuân Sơn, Sóc Sơn, Hà Nội',
  'mat_tien',
  'Giờ: Mở cả ngày · SĐT: 0976 549 985 · Nguồn: Danh bạ Google Maps Hà Nội (MeeyMap)',
  '',
  ST_SetSRID(ST_MakePoint(105.858422, 21.279662), 4326)::geography,
  0, 0, 0, NULL, '', TRUE, FALSE,
  '{}'::text[],
  '{}'::text[],
  '/images/net-co.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.858422, 21.279662), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-minh-khang-gamecenter-quan-net-39fccc',
  'Minh Khang GameCenter (Quán Nét )',
  'net_co',
  'HN',
  'Gia Lâm',
  'Gia Lâm',
  '',
  'Cầu Chùa, Kiêu Kỵ, Gia Lâm, Hà Nội',
  'mat_tien',
  'Giờ: Đang mở cửa ⋅ Đóng cửa lúc 22:30 · SĐT: 0976 444 634 · Nguồn: Danh bạ Google Maps Hà Nội (MeeyMap)',
  '',
  ST_SetSRID(ST_MakePoint(105.936654, 21.01522), 4326)::geography,
  0, 0, 0, NULL, '', FALSE, FALSE,
  '{}'::text[],
  '{}'::text[],
  '/images/net-co.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.936654, 21.01522), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-cyber-88-internet-8622bc',
  'Cyber 88 Internet',
  'mini_cyber',
  'HN',
  'Chương Mỹ',
  'Chương Mỹ',
  '',
  'ĐT419, Đại Yên, Chương Mỹ, Hà Nội',
  'mat_tien',
  'SĐT: 0988 141 866 · Nguồn: Danh bạ Google Maps Hà Nội (MeeyMap)',
  '',
  ST_SetSRID(ST_MakePoint(105.679712, 20.954457), 4326)::geography,
  0, 0, 0, NULL, '', FALSE, FALSE,
  '{}'::text[],
  '{}'::text[],
  '/images/mini-cyber.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.679712, 20.954457), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-quan-net-lam-game-6fbf45',
  'Quán Net Lâm Game',
  'net_co',
  'HN',
  'Hoàng Mai',
  'Hoàng Mai',
  '',
  '100 ngõ 250 Đ. Kim Giang, Đại Kim, Hoàng Mai, Hà Nội',
  'ngo_xe_may',
  'Giờ: Mở cả ngày · SĐT: 0984 359 146 · Nguồn: Danh bạ Google Maps Hà Nội (MeeyMap)',
  '',
  ST_SetSRID(ST_MakePoint(105.819091, 20.978086), 4326)::geography,
  0, 0, 0, NULL, '', TRUE, FALSE,
  '{}'::text[],
  '{}'::text[],
  '/images/net-co.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.819091, 20.978086), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-quan-net-gaming-1988-7975b5',
  'Quán Nét – Gaming 1988',
  'mini_cyber',
  'HN',
  'Sơn Tây',
  'Sơn Tây',
  '',
  'Phố Mía, Sơn Tây, Hà Nội',
  'mat_tien',
  'Giờ: Mở cả ngày · SĐT: 0385 686 188 · Nguồn: Danh bạ Google Maps Hà Nội (MeeyMap)',
  '',
  ST_SetSRID(ST_MakePoint(105.470889, 21.163692), 4326)::geography,
  0, 0, 0, NULL, '', TRUE, FALSE,
  '{}'::text[],
  '{}'::text[],
  '/images/mini-cyber.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.470889, 21.163692), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-ebn-gaming-cyber-game-97c894',
  'EBN GAMING Cyber game',
  'mini_cyber',
  'HN',
  'Gia Lâm',
  'Gia Lâm',
  '',
  '15 ngách 367/100 Cửu Việt 2, Trâu Quỳ, Gia Lâm, Hà Nội',
  'hem_sau',
  'Giờ: Đang mở cửa · SĐT: 0865 808 126 · Nguồn: Danh bạ Google Maps Hà Nội (MeeyMap)',
  '',
  ST_SetSRID(ST_MakePoint(105.937328, 21.008914), 4326)::geography,
  0, 0, 0, NULL, '', FALSE, FALSE,
  '{}'::text[],
  '{}'::text[],
  '/images/mini-cyber.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.937328, 21.008914), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-ks-gaming-center-10856e',
  'KS GAMING CENTER',
  'mini_cyber',
  'HN',
  'Thanh Trì',
  'Thanh Trì',
  '',
  'Ngũ Hiệp, Thanh Trì, Hà Nội',
  'mat_tien',
  'Giờ: Mở cả ngày · SĐT: 0962 890 422 · Nguồn: Danh bạ Google Maps Hà Nội (MeeyMap)',
  '',
  ST_SetSRID(ST_MakePoint(105.851973, 20.927138), 4326)::geography,
  0, 0, 0, NULL, '', TRUE, FALSE,
  '{}'::text[],
  '{}'::text[],
  '/images/mini-cyber.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.851973, 20.927138), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-quan-net-binh-gate-db1903',
  'Quán Nét Bình Gate',
  'net_co',
  'HN',
  'Đan Phượng',
  'Đan Phượng',
  '',
  'Trung Châu, Đan Phượng, Hà Nội',
  'mat_tien',
  'SĐT: 0975 431 995 · Nguồn: Danh bạ Google Maps Hà Nội (MeeyMap)',
  '',
  ST_SetSRID(ST_MakePoint(105.661401, 21.125176), 4326)::geography,
  0, 0, 0, NULL, '', FALSE, FALSE,
  '{}'::text[],
  '{}'::text[],
  '/images/net-co.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.661401, 21.125176), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-game-online-24h-65bac5',
  'Game online 24h',
  'net_co',
  'HN',
  'Hoài Đức',
  'Hoài Đức',
  '',
  'An Khánh, Hoài Đức, Hà Nội',
  'mat_tien',
  'Giờ: Đang mở cửa ⋅ Đóng cửa lúc 22:00 · SĐT: 0982 168 885 · Nguồn: Danh bạ Google Maps Hà Nội (MeeyMap)',
  '',
  ST_SetSRID(ST_MakePoint(105.717974, 21.002316), 4326)::geography,
  0, 0, 0, NULL, '', FALSE, FALSE,
  '{}'::text[],
  '{}'::text[],
  '/images/net-co.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.717974, 21.002316), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-quan-game-8386-canh-nau-thach-that-ha-noi-2fe354',
  'Quán game 8386 canh nậu thạch thất hà nội',
  'net_co',
  'HN',
  'Thạch Thất',
  'Thạch Thất',
  '',
  'Canh Nậu, Thạch Thất, Hà Nội',
  'mat_tien',
  'Giờ: Mở cả ngày · SĐT: 0339 396 781 · Nguồn: Danh bạ Google Maps Hà Nội (MeeyMap)',
  '',
  ST_SetSRID(ST_MakePoint(105.615411, 21.055033), 4326)::geography,
  0, 0, 0, NULL, '', TRUE, FALSE,
  '{}'::text[],
  '{}'::text[],
  '/images/net-co.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.615411, 21.055033), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-cyber-city-gaming-cb772a',
  'Cyber City Gaming',
  'mini_cyber',
  'HN',
  'Thạch Thất',
  'Thạch Thất',
  '',
  '79 cụm 1, Thạch Hoà, Thạch Thất, Hà Nội',
  'mat_tien',
  'Giờ: Mở cả ngày · SĐT: 0833 243 366 · Nguồn: Danh bạ Google Maps Hà Nội (MeeyMap)',
  '',
  ST_SetSRID(ST_MakePoint(105.521262, 20.992289), 4326)::geography,
  0, 0, 0, NULL, '', TRUE, FALSE,
  '{}'::text[],
  '{}'::text[],
  '/images/mini-cyber.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.521262, 20.992289), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-quan-net-cau-hinh-khung-d7f0f1',
  'Quán nét cấu hình khủng',
  'net_co',
  'HN',
  'Thạch Thất',
  'Thạch Thất',
  '',
  'Thạch Hoà, Thạch Thất, Hà Nội',
  'mat_tien',
  'Giờ: Mở cả ngày · SĐT: 0339 333 659 · Nguồn: Danh bạ Google Maps Hà Nội (MeeyMap)',
  '',
  ST_SetSRID(ST_MakePoint(105.530981, 20.983089), 4326)::geography,
  0, 0, 0, NULL, '', TRUE, FALSE,
  '{}'::text[],
  '{}'::text[],
  '/images/net-co.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.530981, 20.983089), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-netviet-cybergame-57039e',
  'NetViet Cybergame',
  'mini_cyber',
  'HN',
  'Chương Mỹ',
  'Chương Mỹ',
  '',
  'TT. Xuân Mai, Chương Mỹ, Hà Nội',
  'mat_tien',
  'SĐT: 0936 538 786 · Nguồn: Danh bạ Google Maps Hà Nội (MeeyMap)',
  '',
  ST_SetSRID(ST_MakePoint(105.5764, 20.897815), 4326)::geography,
  0, 0, 0, NULL, '', FALSE, FALSE,
  '{}'::text[],
  '{}'::text[],
  '/images/mini-cyber.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.5764, 20.897815), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-skynet-cyber-game-b6ce7e',
  'Skynet cyber game',
  'mini_cyber',
  'HN',
  'Chương Mỹ',
  'Chương Mỹ',
  '',
  'Xóm Nứa, Chương Mỹ, Hà Nội',
  'mat_tien',
  'Giờ: Mở cả ngày · SĐT: 0981 038 009 · Nguồn: Danh bạ Google Maps Hà Nội (MeeyMap)',
  '',
  ST_SetSRID(ST_MakePoint(105.698951, 20.90848), 4326)::geography,
  0, 0, 0, NULL, '', TRUE, FALSE,
  '{}'::text[],
  '{}'::text[],
  '/images/mini-cyber.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.698951, 20.90848), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-minh-zom-game-daa414',
  'Minh Zòm Game',
  'net_co',
  'HN',
  'Hoàng Mai',
  'Hoàng Mai',
  '',
  '5 Hẻm 15/18 Ng. Gốc Đề, Hoàng Văn Thụ, Hoàng Mai, Hà Nội',
  'hem_sau',
  'Giờ: Đang mở cửa ⋅ Đóng cửa lúc 23:00 · Nguồn: Danh bạ Google Maps Hà Nội (MeeyMap)',
  '',
  ST_SetSRID(ST_MakePoint(105.855562, 20.991459), 4326)::geography,
  0, 0, 0, NULL, '', FALSE, FALSE,
  '{}'::text[],
  '{}'::text[],
  '/images/net-co.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.855562, 20.991459), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-quan-net-68-47c828',
  'Quán nét 68',
  'net_co',
  'HN',
  'Hà Đông',
  'Hà Đông',
  '',
  'P. Văn Quán, Hà Đông, Hà Nội',
  'mat_tien',
  'Giờ: Mở cả ngày · Nguồn: Danh bạ Google Maps Hà Nội (MeeyMap)',
  '',
  ST_SetSRID(ST_MakePoint(105.795472, 20.97937), 4326)::geography,
  0, 0, 0, NULL, '', TRUE, FALSE,
  '{}'::text[],
  '{}'::text[],
  '/images/net-co.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.795472, 20.97937), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-pk-gaming-center-3cef49',
  'PK GAMING CENTER',
  'mini_cyber',
  'HN',
  'Bắc Từ Liêm',
  'Bắc Từ Liêm',
  '',
  'Tầng 5 toà No1 – T3, Khu Ngoại giao đoàn, Từ Liêm, Hà Nội',
  'mat_tien',
  'Giờ: Mở cả ngày · Nguồn: Danh bạ Google Maps Hà Nội (MeeyMap)',
  '',
  ST_SetSRID(ST_MakePoint(105.790114, 21.063055), 4326)::geography,
  0, 0, 0, NULL, '', TRUE, FALSE,
  '{}'::text[],
  '{}'::text[],
  '/images/mini-cyber.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.790114, 21.063055), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-game-x-internet-2e0452',
  'Game X Internet',
  'net_co',
  'HN',
  'Quốc Oai',
  'Quốc Oai',
  '',
  'TT. Quốc Oai, Quốc Oai, Hà Nội',
  'mat_tien',
  'Nguồn: Danh bạ Google Maps Hà Nội (MeeyMap)',
  '',
  ST_SetSRID(ST_MakePoint(105.630216, 21.001935), 4326)::geography,
  0, 0, 0, NULL, '', FALSE, FALSE,
  '{}'::text[],
  '{}'::text[],
  '/images/net-co.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.630216, 21.001935), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-game-home-internet-f335db',
  'Game Home Internet',
  'esports_arena',
  'HN',
  'Thạch Thất',
  'Thạch Thất',
  '',
  'Tân Xá, Thạch Thất, Hà Nội',
  'mat_tien',
  'Giờ: Mở cả ngày · Nguồn: Danh bạ Google Maps Hà Nội (MeeyMap)',
  '',
  ST_SetSRID(ST_MakePoint(105.550455, 21.02114), 4326)::geography,
  0, 0, 0, NULL, '', TRUE, FALSE,
  '{}'::text[],
  '{}'::text[],
  '/images/cyber-arena.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.550455, 21.02114), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO cyber_venues (
  slug, name, venue_scale, city_code, district_name, area_alias, ward_name, street_address,
  alley_access_type, alley_landmark_note, parking_note, location, total_pcs,
  min_price_vnd, max_price_vnd, night_combo_vnd, billing_software, is_24h, has_mobile_wifi_lounge,
  amenities, supported_games, cover_image_url, verification_status, trust_score,
  verified_voter_count, gps_checkin_count
)
SELECT
  'hn-quan-net-hai-long-16f24a',
  'Quán net Hải Long',
  'net_co',
  'HN',
  'Hà Nội',
  'Hà Nội',
  '',
  'Phú Xuyên, Hà Nội',
  'mat_tien',
  'Giờ: Đang mở cửa ⋅ Đóng cửa lúc 22:00 · Nguồn: Danh bạ Google Maps Hà Nội (MeeyMap)',
  '',
  ST_SetSRID(ST_MakePoint(105.912933, 20.736903), 4326)::geography,
  0, 0, 0, NULL, '', FALSE, FALSE,
  '{}'::text[],
  '{}'::text[],
  '/images/net-co.jpg',
  'pending_review',
  0, 0, 0
WHERE NOT EXISTS (
  SELECT 1 FROM cyber_venues cv
  WHERE ST_DWithin(cv.location, ST_SetSRID(ST_MakePoint(105.912933, 20.736903), 4326)::geography, 45)
)
ON CONFLICT (slug) DO NOTHING;

COMMIT;

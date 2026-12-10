export type CityCode = 'ALL' | 'HN' | 'HCM' | 'DN';

export type VerificationStatus =
  | 'official_partner'
  | 'community_verified'
  | 'pending_review'
  | 'needs_reverify';

export type VenueScale = 'esports_arena' | 'mini_cyber' | 'net_co';

export type AlleyAccessType = 'mat_tien' | 'ngo_oto' | 'ngo_xe_may' | 'hem_sau';

export type AccountVerificationTier =
  | 'api_verified'
  | 'otp_verified'
  | 'screenshot_checked'
  | 'self_declared';

export interface GameCatalogItem {
  slug: string;
  name: string;
  short_name: string;
  platform: 'PC' | 'MOBILE' | 'CROSS';
  publisher: string;
  auth_method: 'OAUTH_API' | 'INGAME_OTP' | 'UID_SCREENSHOT';
  id_label: string;
  roles_available: string[];
}

export interface LinkedGameAccount {
  id: string;
  game_slug: string;
  game_name: string;
  short_name: string;
  platform: 'PC' | 'MOBILE' | 'CROSS';
  publisher: string;
  ign_display: string;
  account_uid: string;
  verification_tier: AccountVerificationTier;
  current_rank: string;
  peak_rank: string | null;
  main_role: string;
  win_rate_pct: number | null;
  server_region: string;
}

export interface GamerProfile {
  id: string;
  username: string;
  display_name: string;
  avatar_initials: string;
  avatar_tone: string;
  city_code: 'HN' | 'HCM' | 'DN';
  district_name: string;
  bio: string;
  play_schedule: string;
  playstyle_tags: string[];
  trust_weight: number;
  karma_score: number;
  scout_title: string;
  gps_verified_contributions?: number;
  venues_discovered?: number;
  linked_accounts: LinkedGameAccount[];
}

export interface VenueZone {
  id: string;
  zone_name: string;
  price_per_hour_vnd: number;
  pc_count: number;
  cpu_spec: string;
  gpu_spec: string;
  ram_gb: number;
  monitor_hz: number;
  monitor_spec: string;
  gear_spec: string;
}

export interface VenueVerificationLog {
  id: string;
  user_id: string;
  username: string;
  display_name: string;
  scout_title: string;
  vote_type: 'approve' | 'flag_closed' | 'flag_fake';
  distance_meters: number | null;
  is_gps_verified: boolean;
  has_photo_proof: boolean;
  price_confirmed_vnd: number | null;
  applied_score: number;
  comment: string;
  created_at: string;
}

export interface VerificationRules {
  MIN_TRUST_SCORE: number;
  MIN_VERIFIED_VOTERS: number;
  MIN_GPS_CHECKINS: number;
  MAX_GPS_RADIUS_METERS: number;
}

export interface CyberVenue {
  id: string;
  slug: string;
  name: string;
  venue_scale: VenueScale;
  city_code: 'HN' | 'HCM' | 'DN';
  district_name: string;
  ward_name: string;
  street_address: string;
  alley_access_type: AlleyAccessType;
  alley_landmark_note: string;
  parking_note: string;
  lat: number;
  lng: number;
  user_distance_meters: number | null;
  total_pcs: number;
  min_price_vnd: number;
  max_price_vnd: number;
  night_combo_vnd: number | null;
  billing_software: string;
  is_24h: boolean;
  has_mobile_wifi_lounge: boolean;
  amenities: string[];
  supported_games: string[];
  cover_image_url: string;
  verification_status: VerificationStatus;
  trust_score: number;
  verified_voter_count: number;
  gps_checkin_count: number;
  flag_count: number;
  submitter_username: string | null;
  submitter_display_name: string | null;
  open_lfg_count: number;
  zones: VenueZone[];
  verifications: VenueVerificationLog[];
}

export interface LfgMember {
  user_id: string;
  username: string;
  display_name: string;
  avatar_initials: string;
  avatar_tone: string;
  selected_role: string;
  ign_for_game: string | null;
  rank_for_game: string | null;
  verification_tier: AccountVerificationTier | null;
}

export interface LfgParty {
  id: string;
  title: string;
  game_slug: string;
  game_name: string;
  game_short_name: string;
  game_platform: 'PC' | 'MOBILE' | 'CROSS';
  mode_label: string;
  city_code: 'HN' | 'HCM' | 'DN';
  is_offline_lan: boolean;
  venue_id: string | null;
  venue_name: string | null;
  venue_district: string | null;
  venue_address: string | null;
  venue_alley_type: AlleyAccessType | null;
  venue_verification_status: VerificationStatus | null;
  venue_min_price_vnd: number | null;
  max_slots: number;
  rank_requirement: string;
  roles_needed: string[];
  mic_required: boolean;
  scheduled_label: string;
  note: string;
  status: 'open' | 'full' | 'closed';
  host_id: string;
  host_username: string;
  host_display_name: string;
  host_initials: string;
  host_tone: string;
  members: LfgMember[];
  message_count: number;
}

export interface LfgChatMessage {
  id: string;
  content: string;
  created_at: string;
  user_id: string;
  username: string;
  display_name: string;
  avatar_initials: string;
  avatar_tone: string;
}

export interface SocialPost {
  id: string;
  post_tag: 'review_quan' | 'tim_team' | 'highlight' | 'giai_phong_trao';
  content: string;
  likes_count: number;
  created_at: string;
  author_username: string;
  author_display_name: string;
  author_initials: string;
  author_tone: string;
  author_scout_title: string;
  game_short_name: string | null;
  game_platform: 'PC' | 'MOBILE' | 'CROSS' | null;
  venue_id: string | null;
  venue_name: string | null;
  venue_district: string | null;
  venue_city: string | null;
  venue_verification_status: VerificationStatus | null;
}

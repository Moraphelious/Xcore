export type CityCode = string;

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

export interface AdminRegion {
  code: string;
  name: string;
  short_name: string;
  region_type: 'municipality' | 'province';
  center_lat: number;
  center_lng: number;
  min_lng: number;
  min_lat: number;
  max_lng: number;
  max_lat: number;
  default_zoom: number;
  has_curated_pack: boolean;
  venue_count?: number;
}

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
  city_code: string;
  region_name?: string;
  district_name: string;
  bio: string;
  play_schedule: string;
  playstyle_tags: string[];
  trust_weight: number;
  karma_score: number;
  scout_title: string;
  gps_verified_contributions?: number;
  venues_discovered?: number;
  lfg_completed_count?: number;
  lfg_trust_pct?: number;
  role_id?: string | null;
  role_code?: string;
  role_name?: string;
  home_lat?: number | null;
  home_lng?: number | null;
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

export interface CyberVenuePin {
  id: string;
  slug: string;
  name: string;
  venue_scale: VenueScale;
  city_code: string;
  district_name: string;
  area_alias?: string;
  street_address: string;
  alley_access_type: AlleyAccessType;
  lat: number;
  lng: number;
  user_distance_meters: number | null;
  total_pcs: number;
  min_price_vnd: number;
  max_price_vnd: number;
  night_combo_vnd: number | null;
  is_24h: boolean;
  has_mobile_wifi_lounge: boolean;
  verification_status: VerificationStatus;
  trust_score: number;
  verified_voter_count: number;
  gps_checkin_count: number;
  open_lfg_count?: number;
  updated_at?: string;
}

export interface CyberVenue extends CyberVenuePin {
  ward_name: string;
  alley_landmark_note: string;
  parking_note: string;
  billing_software: string;
  amenities: string[];
  supported_games: string[];
  cover_image_url: string;
  flag_count: number;
  submitter_username: string | null;
  submitter_display_name: string | null;
  open_lfg_count: number;
  review_count?: number;
  zones: VenueZone[];
  verifications: VenueVerificationLog[];
}

export type LfgPartyStatus =
  | 'open'
  | 'full'
  | 'ready_check'
  | 'in_progress'
  | 'completed'
  | 'expired'
  | 'cancelled'
  | 'closed';

export type LfgJoinPolicy = 'instant' | 'approval';
export type LfgMemberStatus = 'pending' | 'joined' | 'rejected';
export type LfgReadiness = 'idle' | 'ready' | 'on_the_way' | 'arrived_gps';

export interface LfgMember {
  user_id: string;
  username: string;
  display_name: string;
  avatar_initials: string;
  avatar_tone: string;
  selected_role: string;
  member_status?: LfgMemberStatus;
  readiness?: LfgReadiness;
  join_note?: string;
  arrived_at?: string | null;
  arrival_distance_meters?: number | null;
  ign_for_game: string | null;
  rank_for_game: string | null;
  verification_tier: AccountVerificationTier | null;
  lfg_completed_count?: number;
  lfg_trust_pct?: number;
}

export interface LfgPendingRequest {
  user_id: string;
  username: string;
  display_name: string;
  avatar_initials: string;
  avatar_tone: string;
  selected_role: string;
  join_note: string;
  joined_at: string;
  ign_for_game: string | null;
  rank_for_game: string | null;
  verification_tier: AccountVerificationTier | null;
  lfg_completed_count?: number;
  lfg_trust_pct?: number;
}

export interface LfgParty {
  id: string;
  title: string;
  game_slug: string;
  game_name: string;
  game_short_name: string;
  game_platform: 'PC' | 'MOBILE' | 'CROSS';
  game_roles_available?: string[];
  mode_label: string;
  city_code: string;
  is_offline_lan: boolean;
  venue_id: string | null;
  venue_name: string | null;
  venue_district: string | null;
  venue_address: string | null;
  venue_alley_type: AlleyAccessType | null;
  venue_verification_status: VerificationStatus | null;
  venue_min_price_vnd: number | null;
  venue_lat?: number | null;
  venue_lng?: number | null;
  distance_meters?: number | null;
  max_slots: number;
  rank_requirement: string;
  roles_needed: string[];
  mic_required: boolean;
  scheduled_label: string;
  scheduled_at?: string | null;
  expires_at?: string | null;
  is_instant_now?: boolean;
  join_policy?: LfgJoinPolicy;
  lobby_code?: string;
  voice_link?: string;
  seat_info?: string;
  has_lobby_code?: boolean;
  has_voice_link?: boolean;
  has_seat_info?: boolean;
  note: string;
  status: LfgPartyStatus;
  created_at?: string;
  host_id: string;
  host_username: string;
  host_display_name: string;
  host_initials: string;
  host_tone: string;
  host_lfg_completed_count?: number;
  host_lfg_trust_pct?: number;
  members: LfgMember[];
  pending_requests?: LfgPendingRequest[];
  pending_count?: number;
  message_count: number;
  my_membership?: {
    member_status: LfgMemberStatus;
    selected_role: string;
    readiness: LfgReadiness;
    arrived_at: string | null;
    arrival_distance_meters: number | null;
  } | null;
  my_feedback_targets?: Array<{
    target_user_id: string;
    rating_type: 'commend' | 'no_show';
  }>;
}

export interface LfgChatMessage {
  id: string;
  message_type?: 'text' | 'system' | 'quick_reply' | 'seat_update';
  content: string;
  created_at: string;
  user_id: string;
  username: string;
  display_name: string;
  avatar_initials: string;
  avatar_tone: string;
}

export type PostTag =
  | 'review_quan'
  | 'tim_team'
  | 'highlight'
  | 'giai_phong_trao';

export interface LinkedFeedParty {
  id: string;
  title: string;
  game_slug: string;
  game_short_name: string;
  game_platform: 'PC' | 'MOBILE' | 'CROSS';
  mode_label: string;
  max_slots: number;
  joined_count: number;
  status: LfgPartyStatus;
  scheduled_label: string;
  is_instant_now: boolean;
}

export interface SocialPost {
  id: string;
  author_id?: string;
  post_tag: PostTag;
  content: string;
  rating_stars?: number | null;
  reported_price_vnd?: number | null;
  experience_tags?: string[];
  image_url?: string | null;
  linked_party_id?: string | null;
  is_verified_visit?: boolean;
  likes_count: number;
  comments_count?: number;
  is_hidden?: boolean;
  updated_at?: string;
  created_at: string;
  liked_by_me?: boolean;
  bookmarked_by_me?: boolean;
  is_author?: boolean;
  author_username: string;
  author_display_name: string;
  author_initials: string;
  author_tone: string;
  author_scout_title: string;
  author_lfg_completed_count?: number;
  author_lfg_commend_count?: number;
  game_slug?: string | null;
  game_short_name: string | null;
  game_name?: string | null;
  game_platform: 'PC' | 'MOBILE' | 'CROSS' | null;
  venue_id: string | null;
  venue_name: string | null;
  venue_district: string | null;
  venue_city: string | null;
  venue_verification_status: VerificationStatus | null;
  venue_min_price_vnd?: number | null;
  venue_max_price_vnd?: number | null;
  venue_lat?: number | null;
  venue_lng?: number | null;
  venue_distance_meters?: number | null;
  linked_party?: LinkedFeedParty | null;
}

export interface SocialPostComment {
  id: string;
  post_id: string;
  user_id: string;
  content: string;
  created_at: string;
  author_username: string;
  author_display_name: string;
  author_initials: string;
  author_tone: string;
  author_scout_title: string;
  is_post_author: boolean;
  can_delete: boolean;
  is_verified_visitor: boolean;
}

export interface TopScoutItem {
  id: string;
  username: string;
  display_name: string;
  avatar_initials: string;
  avatar_tone: string;
  scout_title: string;
  city_code: string;
  district_name: string;
  verified_checkins: number;
  posts_count: number;
  likes_received: number;
  verified_reviews: number;
}

export interface FeedQueryParams {
  city?: string;
  tag?: string;
  gameSlug?: string;
  venueId?: string;
  q?: string;
  verifiedOnly?: boolean;
  bookmarkedOnly?: boolean;
  sort?: 'newest' | 'helpful' | 'verified';
  limit?: number;
  before?: string;
  offset?: number;
  lat?: number | null;
  lng?: number | null;
}

export type CrudAction = 'create' | 'read' | 'update' | 'delete';

export interface FeaturePermission {
  create: boolean;
  read: boolean;
  update: boolean;
  delete: boolean;
}

export interface AuthUser {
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
  lfg_completed_count?: number;
  lfg_commend_count?: number;
  lfg_noshow_count?: number;
  lfg_trust_pct?: number;
  linked_accounts?: LinkedGameAccount[];
  permissions: Record<string, FeaturePermission>;
}

export interface RbacRole {
  id: string;
  code: string;
  name: string;
  description: string;
  is_system: boolean;
  created_at: string;
  user_count: number;
}

export interface AppFeature {
  code: string;
  name: string;
  module_group: string;
  description: string;
  sort_order: number;
}

export interface RoleFeaturePermission {
  role_id: string;
  feature_code: string;
  can_create: boolean;
  can_read: boolean;
  can_update: boolean;
  can_delete: boolean;
}

export interface AdminOverview {
  users_total: number;
  users_active: number;
  games_total: number;
  games_pc: number;
  games_mobile: number;
  venues_total: number;
  venues_verified: number;
  venues_pending: number;
  lfg_total: number;
  lfg_open: number;
  posts_total: number;
  posts_hidden: number;
  roles_total: number;
  errors_open?: number;
  errors_fatal_open?: number;
  audit_logs_24h?: number;
}

export interface AdminUserItem {
  id: string;
  username: string;
  email: string | null;
  display_name: string;
  avatar_initials: string;
  avatar_tone: string;
  city_code: string;
  district_name: string;
  trust_weight: number;
  karma_score: number;
  scout_title: string;
  is_active: boolean;
  role_id: string | null;
  role_code: string;
  role_name: string;
  created_at: string;
  linked_accounts_count: number;
}

export interface AdminVenueItem {
  id: string;
  slug: string;
  name: string;
  venue_scale: VenueScale;
  city_code: string;
  district_name: string;
  street_address: string;
  min_price_vnd: number;
  max_price_vnd: number;
  night_combo_vnd: number | null;
  total_pcs: number;
  is_24h: boolean;
  has_mobile_wifi_lounge: boolean;
  verification_status: VerificationStatus;
  trust_score: number;
  verified_voter_count: number;
  gps_checkin_count: number;
  flag_count: number;
  created_at: string;
  submitter_username: string | null;
}

export interface AdminLfgItem {
  id: string;
  title: string;
  game_slug: string;
  game_short_name: string;
  game_platform: 'PC' | 'MOBILE' | 'CROSS';
  city_code: string;
  is_offline_lan: boolean;
  max_slots: number;
  status: LfgPartyStatus;
  scheduled_label: string;
  created_at: string;
  host_username: string;
  host_display_name: string;
  venue_name: string | null;
  member_count: number;
}

export interface AdminPostItem {
  id: string;
  post_tag: 'review_quan' | 'tim_team' | 'highlight' | 'giai_phong_trao';
  content: string;
  likes_count: number;
  comments_count?: number;
  rating_stars?: number | null;
  is_verified_visit?: boolean;
  is_hidden: boolean;
  created_at: string;
  author_username: string;
  author_display_name: string;
  game_short_name: string | null;
  venue_name: string | null;
  report_count?: number;
  report_reasons?: string | null;
}

export interface SystemErrorLog {
  id: string;
  fingerprint: string;
  source: 'frontend' | 'backend' | 'database' | 'user_report';
  severity: 'fatal' | 'error' | 'warn';
  error_code: string;
  message: string;
  stack_trace: string | null;
  route_or_url: string | null;
  http_status: number | null;
  request_id: string | null;
  user_id: string | null;
  reporter_username: string | null;
  device_info: Record<string, unknown>;
  occurrence_count: number;
  first_seen_at: string;
  last_seen_at: string;
  status: 'open' | 'investigating' | 'resolved' | 'ignored';
  resolution_note: string;
}

export interface ErrorLogSummary {
  open_count: number;
  fatal_open_count: number;
  user_report_open_count: number;
  total_occurrences: number;
}

export interface AdminAuditLog {
  id: string;
  actor_user_id: string | null;
  actor_username: string;
  action: string;
  feature_code: string;
  target_id: string | null;
  target_label: string | null;
  before_snapshot: Record<string, unknown> | null;
  after_snapshot: Record<string, unknown> | null;
  request_id: string | null;
  created_at: string;
}

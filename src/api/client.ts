import type {
  AdminAuditLog,
  AdminLfgItem,
  AdminOverview,
  AdminPostItem,
  AdminRegion,
  AdminUserItem,
  AdminVenueItem,
  AppFeature,
  AuthUser,
  CrudAction,
  CyberVenue,
  CyberVenuePin,
  ErrorLogSummary,
  FeedQueryParams,
  GameCatalogItem,
  GamerProfile,
  LfgChatMessage,
  LfgParty,
  RbacRole,
  RoleFeaturePermission,
  SocialPost,
  SocialPostComment,
  SystemErrorLog,
  TopScoutItem,
  VerificationRules,
} from '../types/xcore';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';
const TOKEN_STORAGE_KEY = 'xcore_auth_token';

export class XcoreApiError extends Error {
  status: number;
  errorCode?: string;
  requestId?: string;

  constructor(
    message: string,
    status: number,
    errorCode?: string,
    requestId?: string
  ) {
    super(message);
    this.name = 'XcoreApiError';
    this.status = status;
    this.errorCode = errorCode;
    this.requestId = requestId;
  }
}

export function getStoredAuthToken(): string | null {
  try {
    return window.localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredAuthToken(token: string | null): void {
  try {
    if (token) {
      window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      window.localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const token = getStoredAuthToken();
  const res = await fetch(`${API_BASE}${path}`, {
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init?.headers || {}),
    },
    ...init,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new XcoreApiError(
      data.error || `HTTP ${res.status}`,
      res.status,
      data.errorCode,
      data.requestId || res.headers.get('X-Request-Id') || undefined
    );
  }
  return data as T;
}

export const xcoreApi = {
  auth: {
    me: () => requestJson<{ user: AuthUser | null }>('/auth/me'),

    login: async (payload: { identifier: string; password: string }) => {
      const res = await requestJson<{ user: AuthUser; token: string }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      if (res.token) setStoredAuthToken(res.token);
      return res;
    },

    register: async (payload: {
      username: string;
      email?: string;
      password: string;
      displayName: string;
      cityCode?: string;
      districtName?: string;
      lat?: number | null;
      lng?: number | null;
      bio?: string;
      playSchedule?: string;
      initialGameSlug?: string;
      initialIgn?: string;
      initialRank?: string;
      initialRole?: string;
    }) => {
      const res = await requestJson<{ user: AuthUser; token: string }>('/auth/register', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      if (res.token) setStoredAuthToken(res.token);
      return res;
    },

    logout: async () => {
      try {
        await requestJson<{ ok: boolean }>('/auth/logout', { method: 'POST' });
      } finally {
        setStoredAuthToken(null);
      }
    },

    updateLocation: (payload: {
      lat: number;
      lng: number;
      cityCode?: string;
      districtName?: string;
    }) =>
      requestJson<{ user: AuthUser }>('/auth/me/location', {
        method: 'PUT',
        body: JSON.stringify(payload),
      }),
  },

  getRegions: () => requestJson<{ regions: AdminRegion[] }>('/regions'),

  resolveRegion: (lat: number, lng: number) =>
    requestJson<{
      region: AdminRegion;
      nearestCuratedRegion: AdminRegion | null;
      distanceToCuratedKm: number | null;
    }>(`/regions/resolve?lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(lng)}`),

  getVenuePins: (params: Record<string, string | number | undefined>) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== '') qs.set(k, String(v));
    });
    return requestJson<{
      rules: VerificationRules;
      serverTime: string;
      delta: boolean;
      regionCode: string;
      pins: CyberVenuePin[];
    }>(`/venues/pins?${qs.toString()}`);
  },

  getVenueDetail: (venueId: string, coords?: { lat: number; lng: number } | null) => {
    const qs = new URLSearchParams();
    if (coords) {
      qs.set('lat', String(coords.lat));
      qs.set('lng', String(coords.lng));
    }
    const qStr = qs.toString();
    return requestJson<{ rules: VerificationRules; venue: CyberVenue }>(
      `/venues/${encodeURIComponent(venueId)}${qStr ? `?${qStr}` : ''}`
    );
  },

  admin: {
    getOverview: () => requestJson<{ overview: AdminOverview }>('/admin/overview'),

    getGames: () => requestJson<{ games: GameCatalogItem[] }>('/admin/games'),
    createGame: (payload: {
      slug?: string;
      name: string;
      shortName: string;
      platform: 'PC' | 'MOBILE' | 'CROSS';
      publisher: string;
      authMethod: 'OAUTH_API' | 'INGAME_OTP' | 'UID_SCREENSHOT';
      idLabel: string;
      rolesAvailable: string[] | string;
    }) =>
      requestJson<{ game: GameCatalogItem }>('/admin/games', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    updateGame: (
      slug: string,
      payload: Partial<{
        name: string;
        shortName: string;
        platform: 'PC' | 'MOBILE' | 'CROSS';
        publisher: string;
        authMethod: 'OAUTH_API' | 'INGAME_OTP' | 'UID_SCREENSHOT';
        idLabel: string;
        rolesAvailable: string[] | string;
      }>
    ) =>
      requestJson<{ game: GameCatalogItem }>(`/admin/games/${encodeURIComponent(slug)}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      }),
    deleteGame: (slug: string) =>
      requestJson<{ deleted: boolean }>(`/admin/games/${encodeURIComponent(slug)}`, {
        method: 'DELETE',
      }),

    getVenues: () => requestJson<{ venues: AdminVenueItem[] }>('/admin/venues'),
    updateVenue: (
      venueId: string,
      payload: Partial<{
        name: string;
        minPriceVnd: number;
        maxPriceVnd: number;
        nightComboVnd: number | null;
        streetAddress: string;
        districtName: string;
        is24h: boolean;
        hasMobileWifiLounge: boolean;
        venueScale: string;
      }>
    ) =>
      requestJson<{ venue: AdminVenueItem }>(`/admin/venues/${venueId}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      }),
    updateVenueStatus: (venueId: string, verificationStatus: string) =>
      requestJson<{ venue: AdminVenueItem }>(`/admin/venues/${venueId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ verificationStatus }),
      }),
    deleteVenue: (venueId: string) =>
      requestJson<{ deleted: boolean }>(`/admin/venues/${venueId}`, {
        method: 'DELETE',
      }),

    getLfg: () => requestJson<{ parties: AdminLfgItem[] }>('/admin/lfg'),
    updateLfgStatus: (partyId: string, status: AdminLfgItem['status']) =>
      requestJson<{ party: { id: string; status: string } }>(`/admin/lfg/${partyId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }),
    deleteLfg: (partyId: string) =>
      requestJson<{ deleted: boolean }>(`/admin/lfg/${partyId}`, {
        method: 'DELETE',
      }),

    getPosts: () => requestJson<{ posts: AdminPostItem[] }>('/admin/posts'),
    togglePostHidden: (postId: string, isHidden?: boolean) =>
      requestJson<{ post: { id: string; is_hidden: boolean } }>(`/admin/posts/${postId}`, {
        method: 'PATCH',
        body: JSON.stringify(isHidden !== undefined ? { isHidden } : {}),
      }),
    deletePost: (postId: string) =>
      requestJson<{ deleted: boolean }>(`/admin/posts/${postId}`, {
        method: 'DELETE',
      }),

    getUsers: () => requestJson<{ users: AdminUserItem[] }>('/admin/users'),
    updateUser: (
      userId: string,
      payload: Partial<{
        roleId: string;
        isActive: boolean;
        trustWeight: number;
        scoutTitle: string;
      }>
    ) =>
      requestJson<{ user: AdminUserItem }>(`/admin/users/${userId}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }),
    deleteUser: (userId: string) =>
      requestJson<{ deleted: boolean }>(`/admin/users/${userId}`, {
        method: 'DELETE',
      }),

    getRbac: () =>
      requestJson<{
        roles: RbacRole[];
        features: AppFeature[];
        permissions: RoleFeaturePermission[];
      }>('/admin/rbac'),
    createRole: (payload: { name: string; code?: string; description?: string }) =>
      requestJson<{ role: RbacRole }>('/admin/rbac/roles', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    saveRolePermissions: (
      roleId: string,
      permissions: Array<{
        feature_code: string;
        can_create: boolean;
        can_read: boolean;
        can_update: boolean;
        can_delete: boolean;
      }>
    ) =>
      requestJson<{ ok: boolean }>(`/admin/rbac/roles/${roleId}/permissions`, {
        method: 'PUT',
        body: JSON.stringify({ permissions }),
      }),
    deleteRole: (roleId: string) =>
      requestJson<{ deleted: boolean }>(`/admin/rbac/roles/${roleId}`, {
        method: 'DELETE',
      }),

    getErrors: (params: Record<string, string | undefined> = {}) => {
      const qs = new URLSearchParams();
      Object.entries(params).forEach(([k, v]) => {
        if (v !== undefined && v !== '') qs.set(k, v);
      });
      return requestJson<{ errors: SystemErrorLog[]; summary: ErrorLogSummary }>(
        `/admin/errors?${qs.toString()}`
      );
    },
    updateError: (
      errorId: string,
      payload: { status?: SystemErrorLog['status']; resolutionNote?: string }
    ) =>
      requestJson<{ errorLog: SystemErrorLog }>(`/admin/errors/${errorId}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }),
    deleteError: (errorId: string) =>
      requestJson<{ deleted: boolean }>(`/admin/errors/${errorId}`, {
        method: 'DELETE',
      }),
    getAuditLogs: (params: Record<string, string | undefined> = {}) => {
      const qs = new URLSearchParams();
      Object.entries(params).forEach(([k, v]) => {
        if (v !== undefined && v !== '') qs.set(k, v);
      });
      return requestJson<{ auditLogs: AdminAuditLog[] }>(
        `/admin/audit-logs?${qs.toString()}`
      );
    },
  },

  getGames: () => requestJson<{ games: GameCatalogItem[] }>('/gamers/games'),

  getGamers: (search?: string) =>
    requestJson<{ gamers: GamerProfile[] }>(
      `/gamers${search ? `?search=${encodeURIComponent(search)}` : ''}`
    ),

  linkGameAccount: (
    userId: string,
    payload: {
      gameSlug: string;
      ignDisplay: string;
      accountUid: string;
      verificationTier: string;
      currentRank: string;
      peakRank?: string;
      mainRole: string;
      winRatePct?: number;
    }
  ) =>
    requestJson(`/gamers/${userId}/accounts`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getVenues: (params: Record<string, string | number | boolean | undefined>) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== '') qs.set(k, String(v));
    });
    return requestJson<{ rules: VerificationRules; venues: CyberVenue[] }>(
      `/venues?${qs.toString()}`
    );
  },

  createVenue: (payload: Record<string, unknown>) =>
    requestJson<{ venueId: string; slug: string; message: string }>('/venues', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  verifyVenue: (
    venueId: string,
    payload: {
      userId: string;
      voteType: 'approve' | 'flag_closed' | 'flag_fake';
      userLat?: number | null;
      userLng?: number | null;
      requireStrictGps?: boolean;
      hasPhotoProof?: boolean;
      priceConfirmedVnd?: number;
      comment?: string;
    }
  ) =>
    requestJson<{
      outcome: {
        distanceMeters: number | null;
        isGpsVerified: boolean;
        appliedScore: number;
        previousStatus: string;
        newStatus: string;
        justUnlockedBlueTick: boolean;
        trustScore: number;
        verifiedVoterCount: number;
        gpsCheckinCount: number;
      };
      rules: VerificationRules;
    }>(`/venues/${venueId}/checkin`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getLfgParties: (params: Record<string, string | number | boolean | undefined>) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== '') qs.set(k, String(v));
    });
    return requestJson<{ parties: LfgParty[] }>(`/lfg?${qs.toString()}`);
  },

  getLfgParty: (partyId: string, coords?: { lat: number; lng: number } | null) => {
    const qs = new URLSearchParams();
    if (coords) {
      qs.set('lat', String(coords.lat));
      qs.set('lng', String(coords.lng));
    }
    const qStr = qs.toString();
    return requestJson<{ party: LfgParty }>(
      `/lfg/${encodeURIComponent(partyId)}${qStr ? `?${qStr}` : ''}`
    );
  },

  createLfgParty: (payload: Record<string, unknown>) =>
    requestJson<{ partyId: string }>('/lfg', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateLfgParty: (
    partyId: string,
    payload: Partial<{
      userId: string;
      status: LfgParty['status'];
      seatInfo: string;
      lobbyCode: string;
      voiceLink: string;
      scheduledLabel: string;
      note: string;
      joinPolicy: 'instant' | 'approval';
      rolesNeeded: string[];
    }>
  ) =>
    requestJson<{ ok: boolean; status: LfgParty['status'] }>(`/lfg/${partyId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  joinLfgParty: (
    partyId: string,
    payload: {
      userId: string;
      selectedRole: string;
      joinNote?: string;
      quickIgn?: string;
      quickRank?: string;
      confirmOverlap?: boolean;
    }
  ) =>
    requestJson<{
      joined: boolean;
      pendingApproval?: boolean;
      alreadyMember?: boolean;
      roleUpdated?: boolean;
      linkedQuickAccount?: boolean;
    }>(`/lfg/${partyId}/join`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  leaveLfgParty: (partyId: string, userId?: string) =>
    requestJson<{ left: boolean; remainingCount?: number }>(`/lfg/${partyId}/leave`, {
      method: 'DELETE',
      body: JSON.stringify(userId ? { userId } : {}),
    }),

  manageLfgMember: (
    partyId: string,
    targetUserId: string,
    action: 'approve' | 'reject' | 'kick'
  ) =>
    requestJson<{ ok: boolean; action: string }>(
      `/lfg/${partyId}/members/${encodeURIComponent(targetUserId)}`,
      {
        method: 'PATCH',
        body: JSON.stringify({ action }),
      }
    ),

  updateLfgReadiness: (
    partyId: string,
    payload: {
      readiness: 'idle' | 'ready' | 'on_the_way' | 'arrived_gps';
      lat?: number | null;
      lng?: number | null;
    }
  ) =>
    requestJson<{
      ok: boolean;
      readiness: string;
      distanceMeters: number | null;
      venueVerificationStatus?: string;
      canVerifyVenue?: boolean;
    }>(`/lfg/${partyId}/readiness`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  getLfgMessages: (partyId: string, after?: string) => {
    const qs = after ? `?after=${encodeURIComponent(after)}` : '';
    return requestJson<{ messages: LfgChatMessage[] }>(`/lfg/${partyId}/messages${qs}`);
  },

  sendLfgMessage: (
    partyId: string,
    payload: {
      userId: string;
      content: string;
      messageType?: 'text' | 'quick_reply' | 'seat_update';
    }
  ) =>
    requestJson<{ messageId: string; message?: LfgChatMessage }>(`/lfg/${partyId}/messages`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  commendLfgTeammate: (
    partyId: string,
    payload: {
      targetUserId: string;
      ratingType: 'commend' | 'no_show';
      comment?: string;
    }
  ) =>
    requestJson<{ ok: boolean; ratingType: string }>(`/lfg/${partyId}/commend`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getFeedPosts: (params: FeedQueryParams = {}) => {
    const qs = new URLSearchParams();
    if (params.city && params.city !== 'ALL') qs.set('city', params.city);
    if (params.tag && params.tag !== 'ALL') qs.set('tag', params.tag);
    if (params.gameSlug && params.gameSlug !== 'ALL') qs.set('gameSlug', params.gameSlug);
    if (params.venueId) qs.set('venueId', params.venueId);
    if (params.q && params.q.trim()) qs.set('q', params.q.trim());
    if (params.verifiedOnly) qs.set('verifiedOnly', 'true');
    if (params.bookmarkedOnly) qs.set('bookmarkedOnly', 'true');
    if (params.sort) qs.set('sort', params.sort);
    if (params.limit) qs.set('limit', String(params.limit));
    if (params.before) qs.set('before', params.before);
    if (params.offset && params.offset > 0) qs.set('offset', String(params.offset));
    if (params.lat != null && params.lng != null) {
      qs.set('lat', String(params.lat));
      qs.set('lng', String(params.lng));
    }
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return requestJson<{
      posts: SocialPost[];
      nextCursor: string | null;
      hasMore: boolean;
      topScouts: TopScoutItem[];
      myVerifiedVenueIds: string[];
    }>(`/lfg/feed/posts${suffix}`);
  },

  getFeedPostById: (postId: string, coords?: { lat: number; lng: number } | null) => {
    const qs =
      coords != null
        ? `?lat=${encodeURIComponent(String(coords.lat))}&lng=${encodeURIComponent(String(coords.lng))}`
        : '';
    return requestJson<{ post: SocialPost }>(`/lfg/feed/posts/${postId}${qs}`);
  },

  createFeedPost: (payload: {
    gameSlug?: string | null;
    venueId?: string | null;
    postTag: string;
    content: string;
    ratingStars?: number | null;
    reportedPriceVnd?: number | null;
    experienceTags?: string[];
    imageUrl?: string | null;
    linkedPartyId?: string | null;
  }) =>
    requestJson<{ postId: string; post: SocialPost | null }>('/lfg/feed/posts', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateFeedPost: (
    postId: string,
    payload: {
      gameSlug?: string | null;
      venueId?: string | null;
      postTag?: string;
      content?: string;
      ratingStars?: number | null;
      reportedPriceVnd?: number | null;
      experienceTags?: string[];
      imageUrl?: string | null;
      linkedPartyId?: string | null;
    }
  ) =>
    requestJson<{ post: SocialPost }>(`/lfg/feed/posts/${postId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  deleteFeedPost: (postId: string) =>
    requestJson<{ deleted: boolean; id: string }>(`/lfg/feed/posts/${postId}`, {
      method: 'DELETE',
    }),

  likeFeedPost: (postId: string) =>
    requestJson<{ liked: boolean; likesCount: number }>(`/lfg/feed/posts/${postId}/like`, {
      method: 'POST',
    }),

  bookmarkFeedPost: (postId: string) =>
    requestJson<{ bookmarked: boolean }>(`/lfg/feed/posts/${postId}/bookmark`, {
      method: 'POST',
    }),

  getFeedPostComments: (postId: string) =>
    requestJson<{ comments: SocialPostComment[] }>(`/lfg/feed/posts/${postId}/comments`),

  addFeedPostComment: (postId: string, content: string) =>
    requestJson<{ comment: SocialPostComment; commentsCount: number }>(
      `/lfg/feed/posts/${postId}/comments`,
      {
        method: 'POST',
        body: JSON.stringify({ content }),
      }
    ),

  deleteFeedComment: (commentId: string) =>
    requestJson<{ deleted: boolean; postId: string; commentsCount: number }>(
      `/lfg/feed/comments/${commentId}`,
      {
        method: 'DELETE',
      }
    ),

  reportFeedPost: (postId: string, payload: { reason: string; detail?: string }) =>
    requestJson<{ reported: boolean; reportCount: number; autoHidden: boolean }>(
      `/lfg/feed/posts/${postId}/report`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),

    reportClientError: (payload: {
      source?: 'frontend' | 'user_report';
      severity?: 'fatal' | 'error' | 'warn';
      errorCode?: string;
      message: string;
      stackTrace?: string | null;
      routeOrUrl?: string;
      deviceInfo?: Record<string, unknown>;
    }) =>
      requestJson<{ ok: boolean; errorId?: string | null; requestId?: string | null }>(
        '/telemetry/client-error',
        {
          method: 'POST',
          body: JSON.stringify(payload),
        }
      ),

    geo: {
      search: (q: string) =>
        requestJson<{
          results: Array<{
            placeId: number;
            lat: number;
            lng: number;
            label: string;
            displayName: string;
            streetAddress: string;
            districtName: string;
            wardName: string;
            cityCode: string;
            cityName: string;
          }>;
        }>(`/geo/search?q=${encodeURIComponent(q)}`),

      reverse: (lat: number, lng: number) =>
        requestJson<{
          lat: number;
          lng: number;
          cityCode: string;
          cityName: string;
          districtName: string;
          wardName: string;
          streetAddress: string;
          displayName: string;
        }>(`/geo/reverse?lat=${lat}&lng=${lng}`),

      parseMapsLink: (input: string) =>
        requestJson<{
          lat: number;
          lng: number;
          suggestedName: string | null;
          cityCode: string;
          cityName: string;
          districtName: string;
          wardName: string;
          streetAddress: string;
          displayName: string;
        }>('/geo/parse-maps-link', {
          method: 'POST',
          body: JSON.stringify({ input }),
        }),
    },
  };

export function haversineMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371000;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function buildGoogleMapsDirectionsUrl(lat: number, lng: number): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&travelmode=driving`;
}

export function formatDistanceMeters(meters?: number | null): string {
  if (meters === null || meters === undefined || !Number.isFinite(meters)) return '';
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(1)} km`;
}

export function hasFeaturePermission(
  user: AuthUser | null,
  featureCode: string,
  action: CrudAction
): boolean {
  if (!user || !user.is_active) return false;
  if (user.role_code === 'super_admin') return true;
  return Boolean(user.permissions?.[featureCode]?.[action]);
}

export function canAccessAdmin(user: AuthUser | null): boolean {
  if (!user || !user.is_active) return false;
  if (user.role_code === 'super_admin') return true;
  const p = user.permissions || {};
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

export function formatVnd(amount: number): string {
  return `${amount.toLocaleString('vi-VN')}đ`;
}

export const CITY_META: Record<
  string,
  { name: string; center: [number, number]; zoom: number }
> = {
  HN: { name: 'TP. Hà Nội', center: [105.818, 21.018], zoom: 12.6 },
  HCM: { name: 'TP. Hồ Chí Minh', center: [106.688, 10.788], zoom: 12.5 },
  DN: { name: 'TP. Đà Nẵng', center: [108.192, 16.054], zoom: 12.4 },
  HP: { name: 'TP. Hải Phòng', center: [106.6881, 20.8449], zoom: 12.2 },
  HUE: { name: 'TP. Huế', center: [107.5909, 16.4637], zoom: 12.2 },
  CT: { name: 'TP. Cần Thơ', center: [105.7469, 10.0452], zoom: 12.2 },
};

export function getRegionMeta(
  code: string,
  regions: AdminRegion[] = []
): { name: string; shortName: string; center: [number, number]; zoom: number } {
  const found = regions.find((r) => r.code === code);
  if (found) {
    return {
      name: found.name,
      shortName: found.short_name,
      center: [found.center_lng, found.center_lat],
      zoom: found.default_zoom || 12.4,
    };
  }
  const fb = CITY_META[code] || CITY_META.HN;
  return {
    name: fb.name,
    shortName: fb.name.replace(/^TP\.\s*/, ''),
    center: fb.center,
    zoom: fb.zoom,
  };
}

export const ALLEY_LABELS: Record<string, string> = {
  mat_tien: 'Mặt tiền đường lớn',
  ngo_oto: 'Ngõ / Hẻm ô tô vào được',
  ngo_xe_may: 'Ngõ / Hẻm xe máy',
  hem_sau: 'Hẻm / Kiệt sâu khu dân cư',
};

export const SCALE_LABELS: Record<string, string> = {
  esports_arena: 'Cybergame Lớn / Arena',
  mini_cyber: 'Mini Cyber',
  net_co: 'Nét Cỏ / Quán Quen',
};

import type {
  AdminLfgItem,
  AdminOverview,
  AdminPostItem,
  AdminUserItem,
  AdminVenueItem,
  AppFeature,
  AuthUser,
  CrudAction,
  CyberVenue,
  GameCatalogItem,
  GamerProfile,
  LfgChatMessage,
  LfgParty,
  RbacRole,
  RoleFeaturePermission,
  SocialPost,
  VerificationRules,
} from '../types/xcore';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';
const TOKEN_STORAGE_KEY = 'xcore_auth_token';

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
    throw new Error(data.error || `HTTP ${res.status}`);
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
      cityCode?: 'HN' | 'HCM' | 'DN';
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
      cityCode?: 'HN' | 'HCM' | 'DN';
      districtName?: string;
    }) =>
      requestJson<{ user: AuthUser }>('/auth/me/location', {
        method: 'PUT',
        body: JSON.stringify(payload),
      }),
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
    updateLfgStatus: (partyId: string, status: 'open' | 'full' | 'closed') =>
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
  },

  getGames: () => requestJson<{ games: GameCatalogItem[] }>('/gamers/games'),

  getGamers: () => requestJson<{ gamers: GamerProfile[] }>('/gamers'),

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

  getLfgParties: (params: Record<string, string | number | undefined>) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== '') qs.set(k, String(v));
    });
    return requestJson<{ parties: LfgParty[] }>(`/lfg?${qs.toString()}`);
  },

  createLfgParty: (payload: Record<string, unknown>) =>
    requestJson<{ partyId: string }>('/lfg', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  joinLfgParty: (partyId: string, payload: { userId: string; selectedRole: string }) =>
    requestJson<{ joined: boolean }>(`/lfg/${partyId}/join`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getLfgMessages: (partyId: string) =>
    requestJson<{ messages: LfgChatMessage[] }>(`/lfg/${partyId}/messages`),

  sendLfgMessage: (partyId: string, payload: { userId: string; content: string }) =>
    requestJson<{ messageId: string }>(`/lfg/${partyId}/messages`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getFeedPosts: (city?: string) =>
    requestJson<{ posts: SocialPost[] }>(
      `/lfg/feed/posts${city && city !== 'ALL' ? `?city=${city}` : ''}`
    ),

  createFeedPost: (payload: {
    authorId: string;
    gameSlug?: string;
    venueId?: string;
    postTag: string;
    content: string;
  }) =>
    requestJson<{ postId: string }>('/lfg/feed/posts', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  likeFeedPost: (postId: string) =>
    requestJson<{ likesCount: number }>(`/lfg/feed/posts/${postId}/like`, {
      method: 'POST',
    }),
};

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
      p.roles_permissions?.delete
  );
}

export function formatVnd(amount: number): string {
  return `${amount.toLocaleString('vi-VN')}đ`;
}

export const CITY_META: Record<
  'HN' | 'HCM' | 'DN',
  { name: string; center: [number, number]; zoom: number }
> = {
  HN: { name: 'Hà Nội', center: [105.818, 21.016], zoom: 12.6 },
  HCM: { name: 'TP.HCM', center: [106.688, 10.788], zoom: 12.6 },
  DN: { name: 'Đà Nẵng', center: [108.192, 16.054], zoom: 12.4 },
};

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

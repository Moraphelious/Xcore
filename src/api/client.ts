import type {
  CyberVenue,
  GameCatalogItem,
  GamerProfile,
  LfgChatMessage,
  LfgParty,
  SocialPost,
  VerificationRules,
} from '../types/xcore';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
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

  getLfgParties: (params: Record<string, string | undefined>) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v) qs.set(k, v);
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

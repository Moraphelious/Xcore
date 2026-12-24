import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  Bookmark,
  CheckCircle2,
  Compass,
  Filter,
  Globe2,
  LocateFixed,
  MapPin,
  Plus,
  Search,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react';
import { formatDistanceMeters, getRegionMeta, xcoreApi } from '../api/client';
import type {
  AdminRegion,
  CityCode,
  CyberVenuePin,
  GameCatalogItem,
  GamerProfile,
  LfgParty,
  SocialPost,
  TopScoutItem,
} from '../types/xcore';
import { PulseCard } from './PulseCard';
import { SmartPulseComposer } from './SmartPulseComposer';

interface SocialPulseViewProps {
  posts: SocialPost[];
  games: GameCatalogItem[];
  venues: CyberVenuePin[];
  parties: LfgParty[];
  regions?: AdminRegion[];
  selectedCity: CityCode;
  userCoords: { lat: number; lng: number } | null;
  currentGamer: GamerProfile | null;
  initialPostId?: string | null;
  onClearInitialPostId?: () => void;
  initialVenueFilterId?: string | null;
  onClearInitialVenueFilterId?: () => void;
  onJumpToVenueOnMap: (venueId: string) => void;
  onJumpToPendingVenuesOnMap: () => void;
  onJumpToParty: (partyId: string) => void;
  onOpenGamerProfile: (username: string) => void;
  onRequireAuth: (hint: string, mode?: 'login' | 'register') => void;
  onRefreshData: () => Promise<void>;
  onNotify: (msg: string, tone?: 'default' | 'blue-tick' | 'error') => void;
}

type TopicTab =
  | 'ALL'
  | 'review_quan'
  | 'tim_team'
  | 'giai_phong_trao'
  | 'highlight'
  | 'BOOKMARKED';

export function SocialPulseView({
  posts: initialPosts,
  games,
  venues,
  parties,
  regions = [],
  selectedCity,
  userCoords,
  currentGamer,
  initialPostId = null,
  onClearInitialPostId,
  initialVenueFilterId = null,
  onClearInitialVenueFilterId,
  onJumpToVenueOnMap,
  onJumpToPendingVenuesOnMap,
  onJumpToParty,
  onOpenGamerProfile,
  onRequireAuth,
  onRefreshData,
  onNotify,
}: SocialPulseViewProps) {
  const [feedPosts, setFeedPosts] = useState<SocialPost[]>(initialPosts);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState<boolean>(false);
  const [topScouts, setTopScouts] = useState<TopScoutItem[]>([]);
  const [myVerifiedVenueIds, setMyVerifiedVenueIds] = useState<string[]>([]);
  const [loadingFeed, setLoadingFeed] = useState<boolean>(false);
  const [loadingMore, setLoadingMore] = useState<boolean>(false);

  const [activeTopic, setActiveTopic] = useState<TopicTab>('ALL');
  const [cityScope, setCityScope] = useState<'local' | 'national'>('local');
  const [verifiedOnly, setVerifiedOnly] = useState<boolean>(false);
  const [selectedGameSlug, setSelectedGameSlug] = useState<string>('ALL');
  const [sortBy, setSortBy] = useState<'newest' | 'helpful' | 'verified'>('newest');
  const [searchInput, setSearchInput] = useState<string>('');
  const [debouncedSearch, setDebouncedSearch] = useState<string>('');
  const [venueFilterId, setVenueFilterId] = useState<string | null>(initialVenueFilterId);

  const [composerOpen, setComposerOpen] = useState<boolean>(false);
  const [editingPost, setEditingPost] = useState<SocialPost | null>(null);
  const [highlightedPost, setHighlightedPost] = useState<SocialPost | null>(null);
  const composerAnchorRef = useRef<HTMLDivElement | null>(null);
  const fetchSeqRef = useRef<number>(0);

  // Sync external initialVenueFilterId (e.g., jumped from CyberMap venue sheet)
  useEffect(() => {
    if (initialVenueFilterId) {
      setVenueFilterId(initialVenueFilterId);
      setCityScope('national');
      setActiveTopic('ALL');
      onClearInitialVenueFilterId?.();
    }
  }, [initialVenueFilterId, onClearInitialVenueFilterId]);

  // Reset bookmark tab if user logs out
  useEffect(() => {
    if (!currentGamer && activeTopic === 'BOOKMARKED') {
      setActiveTopic('ALL');
    }
  }, [currentGamer, activeTopic]);

  // Debounce keyword search
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 260);
    return () => clearTimeout(timer);
  }, [searchInput]);

  // Handle deep-link post (?tab=pulse&post=<uuid>)
  useEffect(() => {
    if (!initialPostId) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await xcoreApi.getFeedPostById(initialPostId, userCoords);
        if (!cancelled && res.post) {
          setHighlightedPost(res.post);
        }
      } catch (err) {
        if (!cancelled) {
          onNotify(
            err instanceof Error
              ? err.message
              : 'Bài viết được chia sẻ không tồn tại hoặc đã bị ẩn.',
            'error'
          );
        }
      } finally {
        if (!cancelled) onClearInitialPostId?.();
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [initialPostId, userCoords, onClearInitialPostId, onNotify]);

  const effectiveCityCode =
    cityScope === 'local' && selectedCity !== 'ALL' ? selectedCity : 'ALL';

  const activeRegionMeta = useMemo(
    () => getRegionMeta(selectedCity, regions),
    [selectedCity, regions]
  );

  const fetchFeed = useCallback(
    async (reset: boolean) => {
      const seq = ++fetchSeqRef.current;
      if (reset) setLoadingFeed(true);
      else setLoadingMore(true);

      try {
        const res = await xcoreApi.getFeedPosts({
          city: effectiveCityCode,
          tag: activeTopic !== 'ALL' && activeTopic !== 'BOOKMARKED' ? activeTopic : 'ALL',
          bookmarkedOnly: activeTopic === 'BOOKMARKED',
          gameSlug: selectedGameSlug,
          venueId: venueFilterId || undefined,
          q: debouncedSearch || undefined,
          verifiedOnly,
          sort: sortBy,
          limit: 15,
          before: !reset && sortBy === 'newest' ? nextCursor || undefined : undefined,
          offset: !reset && sortBy !== 'newest' ? feedPosts.length : 0,
          lat: userCoords?.lat ?? null,
          lng: userCoords?.lng ?? null,
        });
        if (seq !== fetchSeqRef.current) return;

        if (reset) {
          setFeedPosts(res.posts);
        } else {
          setFeedPosts((prev) => {
            const seen = new Set(prev.map((p) => p.id));
            return [...prev, ...res.posts.filter((p) => !seen.has(p.id))];
          });
        }
        setNextCursor(res.nextCursor);
        setHasMore(res.hasMore);
        setTopScouts(res.topScouts || []);
        setMyVerifiedVenueIds(res.myVerifiedVenueIds || []);
      } catch (err) {
        if (seq === fetchSeqRef.current) {
          onNotify(
            err instanceof Error ? err.message : 'Không tải được Bảng Tin Cộng Đồng.',
            'error'
          );
        }
      } finally {
        if (seq === fetchSeqRef.current) {
          setLoadingFeed(false);
          setLoadingMore(false);
        }
      }
    },
    [
      effectiveCityCode,
      activeTopic,
      selectedGameSlug,
      venueFilterId,
      debouncedSearch,
      verifiedOnly,
      sortBy,
      nextCursor,
      feedPosts.length,
      userCoords?.lat,
      userCoords?.lng,
      onNotify,
    ]
  );

  useEffect(() => {
    void fetchFeed(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    effectiveCityCode,
    activeTopic,
    selectedGameSlug,
    venueFilterId,
    debouncedSearch,
    verifiedOnly,
    sortBy,
    currentGamer?.id,
    userCoords?.lat,
    userCoords?.lng,
  ]);

  // Sort games so linked IGN games come first in horizontal pill filter
  const prioritizedGames = useMemo(() => {
    const linkedSlugs = new Set(
      (currentGamer?.linked_accounts || []).map((a) => a.game_slug)
    );
    return [...games].sort((a, b) => {
      const aLinked = linkedSlugs.has(a.slug) ? 0 : 1;
      const bLinked = linkedSlugs.has(b.slug) ? 0 : 1;
      if (aLinked !== bLinked) return aLinked - bLinked;
      return a.short_name.localeCompare(b.short_name);
    });
  }, [games, currentGamer]);

  // Strictly capped Priority Queue for Blue-Tick Quests (Fixes 120-card scale bug)
  const { pendingAllCount, pendingDesktopTop4, pendingMobileTop6 } = useMemo(() => {
    const scoped =
      effectiveCityCode !== 'ALL'
        ? venues.filter((v) => v.city_code === effectiveCityCode)
        : venues;
    const baseList = scoped.length > 0 ? scoped : venues;
    const pendingList = baseList.filter((v) => v.verification_status === 'pending_review');
    const sorted = [...pendingList].sort((a, b) => {
      const aGps = a.gps_checkin_count ?? 0;
      const bGps = b.gps_checkin_count ?? 0;
      if (bGps !== aGps) return bGps - aGps;
      const aDist = a.user_distance_meters ?? Number.MAX_SAFE_INTEGER;
      const bDist = b.user_distance_meters ?? Number.MAX_SAFE_INTEGER;
      if (aDist !== bDist) return aDist - bDist;
      return b.trust_score - a.trust_score;
    });
    return {
      pendingAllCount: sorted.length,
      pendingDesktopTop4: sorted.slice(0, 4),
      pendingMobileTop6: sorted.slice(0, 6),
    };
  }, [venues, effectiveCityCode]);

  const filteredVenuePin = useMemo(
    () => (venueFilterId ? venues.find((v) => v.id === venueFilterId) || null : null),
    [venues, venueFilterId]
  );

  const visibleFeedPosts = useMemo(() => {
    if (!highlightedPost) return feedPosts;
    return feedPosts.filter((p) => p.id !== highlightedPost.id);
  }, [feedPosts, highlightedPost]);

  const handleToggleLike = useCallback(
    async (postId: string) => {
      try {
        const res = await xcoreApi.likeFeedPost(postId);
        setFeedPosts((prev) =>
          prev.map((p) =>
            p.id === postId
              ? { ...p, liked_by_me: res.liked, likes_count: res.likesCount }
              : p
          )
        );
        setHighlightedPost((prev) =>
          prev && prev.id === postId
            ? { ...prev, liked_by_me: res.liked, likes_count: res.likesCount }
            : prev
        );
      } catch (err) {
        onNotify(
          err instanceof Error ? err.message : 'Không thể thả tim Hữu ích.',
          'error'
        );
      }
    },
    [onNotify]
  );

  const handleToggleBookmark = useCallback(
    async (postId: string) => {
      try {
        const res = await xcoreApi.bookmarkFeedPost(postId);
        setFeedPosts((prev) => {
          const updated = prev.map((p) =>
            p.id === postId ? { ...p, bookmarked_by_me: res.bookmarked } : p
          );
          if (activeTopic === 'BOOKMARKED' && !res.bookmarked) {
            return updated.filter((p) => p.id !== postId);
          }
          return updated;
        });
        setHighlightedPost((prev) =>
          prev && prev.id === postId ? { ...prev, bookmarked_by_me: res.bookmarked } : prev
        );
        onNotify(
          res.bookmarked
            ? 'Đã lưu bài viết vào danh sách 🔖 Đã lưu!'
            : 'Đã bỏ lưu bài viết.'
        );
      } catch (err) {
        onNotify(
          err instanceof Error ? err.message : 'Không thể cập nhật trạng thái lưu.',
          'error'
        );
      }
    },
    [activeTopic, onNotify]
  );

  const handleRequestEdit = useCallback((post: SocialPost) => {
    setEditingPost(post);
    setComposerOpen(true);
    composerAnchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, []);

  const handlePostCreated = useCallback(
    async (created: SocialPost | null) => {
      if (created) {
        setFeedPosts((prev) => [created, ...prev.filter((p) => p.id !== created.id)]);
      } else {
        await fetchFeed(true);
      }
      void onRefreshData();
    },
    [fetchFeed, onRefreshData]
  );

  const handlePostUpdated = useCallback(
    async (updated: SocialPost) => {
      setFeedPosts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
      setHighlightedPost((prev) => (prev && prev.id === updated.id ? updated : prev));
      void onRefreshData();
    },
    [onRefreshData]
  );

  const handleDeleted = useCallback(
    (postId: string) => {
      setFeedPosts((prev) => prev.filter((p) => p.id !== postId));
      setHighlightedPost((prev) => (prev && prev.id === postId ? null : prev));
      void onRefreshData();
    },
    [onRefreshData]
  );

  const handleReported = useCallback((postId: string, autoHidden: boolean) => {
    if (autoHidden) {
      setFeedPosts((prev) => prev.filter((p) => p.id !== postId));
      setHighlightedPost((prev) => (prev && prev.id === postId ? null : prev));
    }
  }, []);

  const handleCommentsCountChange = useCallback((postId: string, nextCount: number) => {
    setFeedPosts((prev) =>
      prev.map((p) => (p.id === postId ? { ...p, comments_count: nextCount } : p))
    );
    setHighlightedPost((prev) =>
      prev && prev.id === postId ? { ...prev, comments_count: nextCount } : prev
    );
  }, []);

  return (
    <section className="pulse-v2-root" aria-label="Bảng Tin Cộng Đồng Game Thủ">
      {/* Header + Top CTA */}
      <div className="section-heading pulse-v2-heading">
        <div>
          <h1 style={{ fontSize: '1.35rem', margin: 0 }}>Bảng Tin Cộng Đồng Game Thủ</h1>
          <p className="muted-caption" style={{ margin: '0.2rem 0 0' }}>
            Review quán nét thực chứng từ GPS Check-in, kèo lập team &amp; chia sẻ cấu hình thực tế
          </p>
        </div>
        <button
          type="button"
          id="btn-pulse-header-compose"
          className="btn btn-primary btn-sm"
          onClick={() => {
            if (!currentGamer) {
              onRequireAuth('Đăng nhập tài khoản Xcore để đăng bài lên Bảng Tin!');
              return;
            }
            setEditingPost(null);
            setComposerOpen(true);
            composerAnchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          }}
        >
          <Plus size={15} />
          Viết Review / Đăng Bài
        </button>
      </div>

      {/* Topic Tabs */}
      <div className="pulse-topic-tabs" role="tablist" aria-label="Lọc theo chủ đề">
        {(
          [
            { key: 'ALL', label: 'Tất cả' },
            { key: 'review_quan', label: 'Review Quán Nét' },
            { key: 'tim_team', label: 'Rủ Lập Team' },
            { key: 'giai_phong_trao', label: 'Giải Phong Trào' },
            { key: 'highlight', label: 'Khoảnh Khắc Game' },
          ] as Array<{ key: TopicTab; label: string }>
        ).map((tab) => (
          <button
            key={tab.key}
            type="button"
            role="tab"
            aria-selected={activeTopic === tab.key}
            className={`filter-chip ${activeTopic === tab.key ? 'active' : ''}`}
            onClick={() => setActiveTopic(tab.key)}
          >
            {tab.label}
          </button>
        ))}

        {currentGamer && (
          <button
            type="button"
            role="tab"
            aria-selected={activeTopic === 'BOOKMARKED'}
            className={`filter-chip ${activeTopic === 'BOOKMARKED' ? 'active' : ''}`}
            onClick={() => setActiveTopic('BOOKMARKED')}
          >
            <Bookmark size={13} />
            Đã lưu
          </button>
        )}
      </div>

      {/* Sub-Filter Toolbar */}
      <div className="surface-card pulse-subfilter-bar">
        <div className="pulse-subfilter-top">
          <div className="search-input-wrap pulse-search-box">
            <Search size={14} />
            <input
              id="pulse-search-input"
              type="text"
              className="input-control"
              placeholder="Tìm tên quán, quận, game, nội dung review..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
            />
            {searchInput && (
              <button
                type="button"
                className="pulse-search-clear"
                aria-label="Xóa từ khóa"
                onClick={() => setSearchInput('')}
              >
                <X size={13} />
              </button>
            )}
          </div>

          <div className="pulse-filter-actions">
            {selectedCity !== 'ALL' && (
              <button
                type="button"
                id="btn-pulse-scope-toggle"
                className={`filter-chip ${cityScope === 'local' ? 'active' : ''}`}
                onClick={() =>
                  setCityScope((prev) => (prev === 'local' ? 'national' : 'local'))
                }
                title="Chuyển nhanh giữa khu vực của bạn và toàn quốc"
              >
                {cityScope === 'local' ? (
                  <>
                    <LocateFixed size={13} />
                    Quanh {activeRegionMeta.shortName}
                  </>
                ) : (
                  <>
                    <Globe2 size={13} />
                    Toàn quốc
                  </>
                )}
              </button>
            )}

            <button
              type="button"
              id="btn-pulse-verified-only"
              className={`filter-chip ${verifiedOnly ? 'active' : ''}`}
              onClick={() => setVerifiedOnly((v) => !v)}
            >
              <CheckCircle2 size={13} />
              Verified GPS
            </button>

            <select
              id="pulse-sort-select"
              aria-label="Sắp xếp bảng tin"
              className="select-control pulse-sort-select"
              value={sortBy}
              onChange={(e) =>
                setSortBy(e.target.value as 'newest' | 'helpful' | 'verified')
              }
            >
              <option value="newest">Mới nhất</option>
              <option value="helpful">Hữu ích nhất</option>
              <option value="verified">✓ Verified GPS trước</option>
            </select>
          </div>
        </div>

        {/* Game Pills */}
        {prioritizedGames.length > 0 && (
          <div className="pulse-game-pills">
            <button
              type="button"
              className={`filter-chip ${selectedGameSlug === 'ALL' ? 'active' : ''}`}
              onClick={() => setSelectedGameSlug('ALL')}
            >
              Tất cả game
            </button>
            {prioritizedGames.map((g) => (
              <button
                key={g.slug}
                type="button"
                className={`filter-chip ${selectedGameSlug === g.slug ? 'active' : ''}`}
                onClick={() =>
                  setSelectedGameSlug((prev) => (prev === g.slug ? 'ALL' : g.slug))
                }
              >
                {g.short_name}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Venue Filter Pill if jumped from CyberMap sheet */}
      {venueFilterId && (
        <div className="surface-card pulse-active-filter-banner">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
            <Filter size={14} color="var(--reui-primary)" />
            <span>
              Đang lọc bài viết của quán:{' '}
              <strong>{filteredVenuePin?.name || 'Quán nét đã chọn'}</strong>
            </span>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => setVenueFilterId(null)}
          >
            <X size={13} />
            Xem tất cả quán
          </button>
        </div>
      )}

      {/* Mobile Blue-Tick Priority Strip (Strictly Capped at Top 6!) */}
      {pendingMobileTop6.length > 0 && (
        <div className="mobile-pending-strip" aria-label="Săn Tích Xanh gần bạn">
          <div className="pulse-mobile-strip-head">
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <Compass size={15} color="var(--reui-blue)" />
              <strong>Săn Tích Xanh Gần Bạn</strong>
              <span className="mini-meta-pill">Top {pendingMobileTop6.length}</span>
            </div>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={onJumpToPendingVenuesOnMap}
            >
              Xem {pendingAllCount} quán →
            </button>
          </div>
          <div className="mobile-pending-scroll">
            {pendingMobileTop6.map((v) => {
              const gpsCount = v.gps_checkin_count ?? 0;
              return (
                <button
                  key={v.id}
                  type="button"
                  className="pending-strip-card"
                  onClick={() => onJumpToVenueOnMap(v.id)}
                >
                  <strong className="pending-strip-title">{v.name}</strong>
                  <span className="pending-strip-sub">
                    {v.district_name}
                    {v.user_distance_meters != null
                      ? ` · ${formatDistanceMeters(v.user_distance_meters)}`
                      : ''}
                  </span>
                  <span
                    className={`v-badge ${gpsCount >= 1 ? 'v-badge-blue' : 'v-badge-pending'}`}
                    style={{ marginTop: 4 }}
                  >
                    {gpsCount}/2 GPS {gpsCount === 1 ? '· Sắp mở khóa!' : ''}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Two-Column Main Desktop Grid + Single-Column Mobile */}
      <div className="pulse-layout pulse-v2-layout">
        <div className="pulse-feed-col">
          {/* Smart Composer (Create / Edit) */}
          <div ref={composerAnchorRef}>
            <SmartPulseComposer
              currentGamer={currentGamer}
              games={games}
              venues={venues}
              parties={parties}
              myVerifiedVenueIds={myVerifiedVenueIds}
              open={composerOpen}
              onOpenChange={setComposerOpen}
              editingPost={editingPost}
              onCancelEdit={() => {
                setEditingPost(null);
                setComposerOpen(false);
              }}
              onPostCreated={handlePostCreated}
              onPostUpdated={handlePostUpdated}
              onRequireAuth={onRequireAuth}
              onNotify={onNotify}
            />
          </div>

          {/* Highlighted Shared Deep-Link Post */}
          {highlightedPost && (
            <div className="pulse-spotlight-wrap">
              <div className="pulse-spotlight-bar">
                <span>
                  <Sparkles size={14} /> Đang xem bài viết từ liên kết chia sẻ
                </span>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => setHighlightedPost(null)}
                >
                  <X size={13} />
                  Đóng ghim
                </button>
              </div>
              <PulseCard
                post={highlightedPost}
                currentGamer={currentGamer}
                isHighlighted
                onToggleLike={handleToggleLike}
                onToggleBookmark={handleToggleBookmark}
                onRequestEdit={handleRequestEdit}
                onDeleted={handleDeleted}
                onReported={handleReported}
                onCommentsCountChange={handleCommentsCountChange}
                onJumpToVenueOnMap={onJumpToVenueOnMap}
                onJumpToParty={onJumpToParty}
                onOpenGamerProfile={onOpenGamerProfile}
                onRequireAuth={onRequireAuth}
                onNotify={onNotify}
              />
            </div>
          )}

          {/* Main Posts List */}
          {loadingFeed && visibleFeedPosts.length === 0 ? (
            <div className="surface-card pulse-empty-card">
              <p className="muted-caption">Đang tải Bảng Tin Cộng Đồng...</p>
            </div>
          ) : visibleFeedPosts.length === 0 && !highlightedPost ? (
            <div className="surface-card pulse-empty-card">
              <p style={{ margin: 0, fontWeight: 600 }}>
                Chưa có bài viết phù hợp với bộ lọc hiện tại.
              </p>
              <p className="muted-caption" style={{ margin: '0.35rem 0 0.75rem' }}>
                {activeTopic === 'BOOKMARKED'
                  ? 'Hãy bấm "Lưu" ở các bài review quán hay để xem lại sau nhé!'
                  : 'Thử chuyển sang phạm vi Toàn quốc hoặc mở bộ lọc khác.'}
              </p>
              <div style={{ display: 'flex', justifyContent: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                {cityScope === 'local' && selectedCity !== 'ALL' && (
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setCityScope('national')}
                  >
                    <Globe2 size={13} />
                    Xem Toàn quốc
                  </button>
                )}
                {(activeTopic !== 'ALL' || verifiedOnly || selectedGameSlug !== 'ALL' || searchInput || venueFilterId) && (
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => {
                      setActiveTopic('ALL');
                      setVerifiedOnly(false);
                      setSelectedGameSlug('ALL');
                      setSearchInput('');
                      setVenueFilterId(null);
                    }}
                  >
                    Đặt lại bộ lọc
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="post-list">
              {visibleFeedPosts.map((post) => (
                <PulseCard
                  key={post.id}
                  post={post}
                  currentGamer={currentGamer}
                  onToggleLike={handleToggleLike}
                  onToggleBookmark={handleToggleBookmark}
                  onRequestEdit={handleRequestEdit}
                  onDeleted={handleDeleted}
                  onReported={handleReported}
                  onCommentsCountChange={handleCommentsCountChange}
                  onJumpToVenueOnMap={onJumpToVenueOnMap}
                  onJumpToParty={onJumpToParty}
                  onOpenGamerProfile={onOpenGamerProfile}
                  onRequireAuth={onRequireAuth}
                  onNotify={onNotify}
                />
              ))}
            </div>
          )}

          {/* Cursor Pagination Load More */}
          {hasMore && (
            <div style={{ display: 'flex', justifyContent: 'center', paddingTop: '0.35rem' }}>
              <button
                type="button"
                id="btn-pulse-load-more"
                className="btn btn-secondary btn-sm"
                disabled={loadingMore}
                onClick={() => void fetchFeed(false)}
              >
                {loadingMore ? 'Đang tải thêm...' : 'Xem thêm bài viết'}
              </button>
            </div>
          )}
        </div>

        {/* Sticky Desktop Sidebar (Zero Clutter: Top 4 Blue-Tick Quests + Top 3 Local Scouts) */}
        <aside className="pulse-side-col">
          {/* Card 1: Top 4 Blue-Tick Verification Quests */}
          <div className="surface-card pulse-sidebar-card" id="sidebar-blue-tick-quests">
            <div className="pulse-sidebar-head">
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                <MapPin size={16} color="var(--reui-blue)" />
                <strong>Săn Tích Xanh Gần Bạn</strong>
              </div>
              <span className="mini-meta-pill">Top {pendingDesktopTop4.length}</span>
            </div>
            <p className="muted-caption" style={{ margin: '0.25rem 0 0.7rem', lineHeight: 1.4 }}>
              Ưu tiên các quán đã đạt 1/2 lượt GPS (chỉ cần 1 lượt check-in nữa để lên Tích Xanh) và gần bạn nhất.
            </p>

            <div className="pulse-quest-list">
              {pendingDesktopTop4.length === 0 ? (
                <p className="muted-caption">Tất cả quán khu vực này đã được xác minh!</p>
              ) : (
                pendingDesktopTop4.map((v) => {
                  const gpsCount = v.gps_checkin_count ?? 0;
                  const pct = Math.min(100, Math.round((gpsCount / 2) * 100));
                  return (
                    <button
                      key={v.id}
                      type="button"
                      className="pulse-quest-item"
                      onClick={() => onJumpToVenueOnMap(v.id)}
                    >
                      <div className="pulse-quest-top">
                        <strong>{v.name}</strong>
                        <span
                          className={`v-badge ${
                            gpsCount >= 1 ? 'v-badge-blue' : 'v-badge-pending'
                          }`}
                        >
                          {gpsCount}/2 GPS
                        </span>
                      </div>
                      <div className="pulse-quest-meta">
                        <span>{v.district_name}</span>
                        {v.user_distance_meters != null && (
                          <span className="mono">
                            · Cách {formatDistanceMeters(v.user_distance_meters)}
                          </span>
                        )}
                      </div>
                      <div className="pulse-quest-progress">
                        <div
                          className={`pulse-quest-progress-bar ${gpsCount >= 1 ? 'near-done' : ''}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            {pendingAllCount > 0 && (
              <button
                type="button"
                id="btn-sidebar-view-all-pending"
                className="btn btn-secondary btn-sm"
                style={{ width: '100%', marginTop: '0.75rem' }}
                onClick={onJumpToPendingVenuesOnMap}
              >
                <Compass size={14} />
                Xem toàn bộ {pendingAllCount} quán chờ duyệt trên CyberMap →
              </button>
            )}
          </div>

          {/* Card 2: Top 3 Regional Scouts Leaderboard */}
          <div className="surface-card pulse-sidebar-card" id="sidebar-top-scouts">
            <div className="pulse-sidebar-head">
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                <Trophy size={16} color="var(--reui-amber)" />
                <strong>Bảng Vàng Thổ Địa</strong>
              </div>
              <span className="mini-meta-pill">
                {effectiveCityCode !== 'ALL' ? activeRegionMeta.shortName : 'Toàn quốc'}
              </span>
            </div>
            <p className="muted-caption" style={{ margin: '0.25rem 0 0.7rem', lineHeight: 1.4 }}>
              Thành viên tích cực kiểm chứng GPS quán thật và đóng góp review hữu ích.
            </p>

            {topScouts.length === 0 ? (
              <p className="muted-caption">Chưa có dữ liệu Thổ Địa cho khu vực này.</p>
            ) : (
              <div className="pulse-scout-list">
                {topScouts.map((s, idx) => (
                  <button
                    key={s.id}
                    type="button"
                    className="pulse-scout-row"
                    onClick={() => onOpenGamerProfile(s.username)}
                  >
                    <span className={`scout-rank-badge rank-${idx + 1}`}>#{idx + 1}</span>
                    <div
                      className="avatar-badge"
                      style={{ background: s.avatar_tone, width: 32, height: 32, fontSize: '0.72rem' }}
                    >
                      {s.avatar_initials}
                    </div>
                    <div className="pulse-scout-info">
                      <strong>{s.display_name}</strong>
                      <span>
                        <Award size={11} style={{ display: 'inline', marginRight: 3 }} />
                        {s.scout_title}
                      </span>
                    </div>
                    <div className="pulse-scout-stats mono">
                      <span>✓ {s.verified_checkins} GPS</span>
                      <span>❤️ {s.likes_received}</span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </aside>
      </div>
    </section>
  );
}

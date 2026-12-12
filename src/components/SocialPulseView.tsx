import { useState } from 'react';
import { Heart, MapPin, Send, Sparkles } from 'lucide-react';
import { xcoreApi } from '../api/client';
import type {
  CyberVenue,
  GameCatalogItem,
  GamerProfile,
  SocialPost,
} from '../types/xcore';
import { PlatformBadge, VenueVerificationBadge } from './VerifiedBadge';

interface SocialPulseViewProps {
  posts: SocialPost[];
  games: GameCatalogItem[];
  venues: CyberVenue[];
  currentGamer: GamerProfile | null;
  onJumpToVenueOnMap: (venueId: string) => void;
  onRequireAuth: (hint: string, mode?: 'login' | 'register') => void;
  onRefreshData: () => Promise<void>;
  onNotify: (msg: string, tone?: 'default' | 'blue-tick' | 'error') => void;
}

const TAG_LABELS: Record<string, string> = {
  review_quan: 'Review Quán Nét',
  tim_team: 'Rủ Lập Team',
  highlight: 'Khoảnh Khắc Leo Rank',
  giai_phong_trao: 'Giải Phong Trào Phòng Máy',
};

export function SocialPulseView({
  posts,
  games,
  venues,
  currentGamer,
  onJumpToVenueOnMap,
  onRequireAuth,
  onRefreshData,
  onNotify,
}: SocialPulseViewProps) {
  const [content, setContent] = useState('');
  const [postTag, setPostTag] = useState('review_quan');
  const [gameSlug, setGameSlug] = useState('');
  const [venueId, setVenueId] = useState('');
  const [posting, setPosting] = useState(false);

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentGamer) {
      onRequireAuth('Vui lòng đăng nhập để đăng bài lên Bảng tin cộng đồng Xcore!');
      return;
    }
    if (!content.trim()) return;
    setPosting(true);
    try {
      await xcoreApi.createFeedPost({
        authorId: currentGamer.id,
        gameSlug: gameSlug || undefined,
        venueId: venueId || undefined,
        postTag,
        content: content.trim(),
      });
      setContent('');
      await onRefreshData();
      onNotify('Đã đăng bài lên Bảng tin cộng đồng Xcore!');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Lỗi đăng bài.', 'error');
    } finally {
      setPosting(false);
    }
  };

  const handleLike = async (postId: string) => {
    try {
      await xcoreApi.likeFeedPost(postId);
      await onRefreshData();
    } catch {
      // ignore transient error
    }
  };

  const pendingVenues = venues.filter(
    (v) => v.verification_status === 'pending_review'
  );

  return (
    <section aria-labelledby="pulse-heading">
      <div className="page-header-row">
        <div>
          <h1 id="pulse-heading">Bảng Tin Cộng Đồng Game Thủ (Pulse Feed)</h1>
          <p className="page-lead">
            Nơi anh em chia sẻ đánh giá thực tế cấu hình phòng máy, kêu gọi xác nhận{' '}
            <strong>Tích Xanh</strong> cho quán nét quen và rủ nhau tham gia giải phong trào.
          </p>
        </div>
      </div>

      <div className="pulse-layout">
        <div>
          {/* Composer or Guest Prompt */}
          {currentGamer ? (
            <form className="surface-card post-composer" onSubmit={handlePublish}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                <span className={`avatar-badge tone-${currentGamer.avatar_tone}`}>
                  {currentGamer.avatar_initials}
                </span>
                <div>
                  <strong>{currentGamer.display_name}</strong>{' '}
                  <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                    @{currentGamer.username} · {currentGamer.scout_title}
                  </span>
                </div>
              </div>

              <textarea
                id="pulse-composer-textarea"
                rows={3}
                className="textarea-control"
                placeholder="Chia sẻ trải nghiệm quán nét vừa ngồi, ping Wi-Fi chơi Liên Quân/Tốc Chiến, hoặc rủ anh em cùng quận tối nay ra nét..."
                value={content}
                onChange={(e) => setContent(e.target.value)}
              />

              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
                  <select
                    className="select-control"
                    value={postTag}
                    onChange={(e) => setPostTag(e.target.value)}
                    aria-label="Chủ đề bài viết"
                  >
                    <option value="review_quan">Review Quán Nét</option>
                    <option value="tim_team">Rủ Lập Team</option>
                    <option value="giai_phong_trao">Giải Đấu Phòng Máy</option>
                    <option value="highlight">Khoảnh Khắc Game</option>
                  </select>

                  <select
                    className="select-control"
                    value={gameSlug}
                    onChange={(e) => setGameSlug(e.target.value)}
                    aria-label="Gắn thẻ game"
                  >
                    <option value="">+ Gắn thẻ Game</option>
                    {games.map((g) => (
                      <option key={g.slug} value={g.slug}>
                        [{g.platform}] {g.short_name}
                      </option>
                    ))}
                  </select>

                  <select
                    className="select-control"
                    value={venueId}
                    onChange={(e) => setVenueId(e.target.value)}
                    aria-label="Gắn địa điểm phòng máy"
                  >
                    <option value="">+ Gắn Quán Nét từ CyberMap</option>
                    {venues.map((v) => (
                      <option key={v.id} value={v.id}>
                        [{v.city_code}] {v.name}
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  type="submit"
                  id="btn-publish-pulse-post"
                  className="btn btn-primary btn-sm"
                  disabled={posting || !content.trim()}
                >
                  <Send size={14} />
                  Đăng Bài
                </button>
              </div>
            </form>
          ) : (
            <div
              className="surface-card post-composer"
              style={{
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
              }}
            >
              <div>
                <strong>Bạn đang xem Bảng tin ở chế độ Khách</strong>
                <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                  Đăng nhập hoặc đăng ký tài khoản để đăng review quán nét &amp; rủ anh em lập team.
                </p>
              </div>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() =>
                  onRequireAuth('Đăng nhập tài khoản Xcore để đăng bài lên Bảng tin!')
                }
              >
                Đăng nhập để đăng bài
              </button>
            </div>
          )}

          {/* Feed List */}
          <div className="post-list">
            {posts.map((post) => (
              <article key={post.id} className="surface-card post-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.5rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                    <span className={`avatar-badge tone-${post.author_tone}`}>
                      {post.author_initials}
                    </span>
                    <div>
                      <div>
                        <strong>{post.author_display_name}</strong>{' '}
                        <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                          @{post.author_username}
                        </span>
                      </div>
                      <span style={{ fontSize: '0.74rem', color: 'hsl(158 70% 60%)' }}>
                        {post.author_scout_title}
                      </span>
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: '0.35rem', alignItems: 'center', flexWrap: 'wrap' }}>
                    <span className="meta-chip">{TAG_LABELS[post.post_tag] || post.post_tag}</span>
                    {post.game_short_name && post.game_platform && (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                        <PlatformBadge platform={post.game_platform} />
                        <span className="meta-chip">{post.game_short_name}</span>
                      </span>
                    )}
                  </div>
                </div>

                <p style={{ fontSize: '0.92rem', lineHeight: 1.6 }}>{post.content}</p>

                {post.venue_id && post.venue_name && (
                  <div className="lfg-venue-banner">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                      <MapPin size={14} />
                      <strong>{post.venue_name}</strong>
                      <span style={{ color: 'var(--text-secondary)', fontSize: '0.78rem' }}>
                        ({post.venue_district})
                      </span>
                      {post.venue_verification_status && (
                        <VenueVerificationBadge status={post.venue_verification_status} />
                      )}
                    </div>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => onJumpToVenueOnMap(post.venue_id!)}
                    >
                      Mở trên Bản đồ
                    </button>
                  </div>
                )}

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => handleLike(post.id)}
                  >
                    <Heart size={14} />
                    Hữu ích ({post.likes_count})
                  </button>
                </div>
              </article>
            ))}
          </div>
        </div>

        {/* Right Sidebar: Community Verification Missions */}
        <aside className="surface-card" style={{ padding: '1.15rem', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
            <Sparkles size={17} color="hsl(199 92% 58%)" />
            <h3>Nhiệm Vụ Săn Tích Xanh Quanh Bạn</h3>
          </div>
          <p style={{ fontSize: '0.81rem', color: 'var(--text-secondary)' }}>
            Các quán nét dưới đây đã được game thủ địa phương ghim lên bản đồ và có 1 lượt GPS Check-in. Hãy ghé xác nhận lượt GPS thứ 2 để mở khóa{' '}
            <strong>Tích Xanh Cộng Đồng</strong> (+8 Karma):
          </p>

          {pendingVenues.length === 0 ? (
            <p style={{ fontSize: '0.82rem', color: 'hsl(158 72% 62%)' }}>
              Tất cả địa điểm hiện tại đều đã được cộng đồng xác thực Tích Xanh!
            </p>
          ) : (
            pendingVenues.map((pv) => (
              <div
                key={pv.id}
                style={{
                  padding: '0.75rem',
                  borderRadius: '10px',
                  background: 'rgba(255,255,255,0.035)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.4rem',
                }}
              >
                <div style={{ fontWeight: 600, fontSize: '0.86rem' }}>{pv.name}</div>
                <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)' }}>
                  {pv.district_name} ({pv.city_code}) · Đã có{' '}
                  <strong className="mono">{pv.gps_checkin_count}/2</strong> GPS Check-in
                </div>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => onJumpToVenueOnMap(pv.id)}
                >
                  Đến Bản Đồ Xác Nhận Ngay
                </button>
              </div>
            ))
          )}
        </aside>
      </div>
    </section>
  );
}

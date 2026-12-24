import { useState } from 'react';
import {
  Bookmark,
  CheckCircle2,
  ExternalLink,
  Flag,
  Heart,
  MapPin,
  MessageCircle,
  MoreHorizontal,
  Navigation,
  Pencil,
  Send,
  Share2,
  Star,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  buildGoogleMapsDirectionsUrl,
  formatDistanceMeters,
  formatVnd,
  xcoreApi,
} from '../api/client';
import type { GamerProfile, SocialPost, SocialPostComment } from '../types/xcore';
import { PlatformBadge, VenueVerificationBadge } from './VerifiedBadge';
import {
  EXPERIENCE_CHIP_MAP,
  POST_TAG_META,
  QUICK_COMMENT_REPLIES,
  REPORT_REASON_OPTIONS,
  formatRelativeTimeVi,
} from './pulseConstants';

interface PulseCardProps {
  post: SocialPost;
  currentGamer: GamerProfile | null;
  isHighlighted?: boolean;
  onToggleLike: (postId: string) => Promise<void>;
  onToggleBookmark: (postId: string) => Promise<void>;
  onRequestEdit: (post: SocialPost) => void;
  onDeleted: (postId: string) => void;
  onReported: (postId: string, autoHidden: boolean) => void;
  onCommentsCountChange: (postId: string, nextCount: number) => void;
  onJumpToVenueOnMap: (venueId: string) => void;
  onJumpToParty: (partyId: string) => void;
  onOpenGamerProfile: (username: string) => void;
  onRequireAuth: (hint: string, mode?: 'login' | 'register') => void;
  onNotify: (msg: string, tone?: 'default' | 'blue-tick' | 'error') => void;
}

export function PulseCard({
  post,
  currentGamer,
  isHighlighted = false,
  onToggleLike,
  onToggleBookmark,
  onRequestEdit,
  onDeleted,
  onReported,
  onCommentsCountChange,
  onJumpToVenueOnMap,
  onJumpToParty,
  onOpenGamerProfile,
  onRequireAuth,
  onNotify,
}: PulseCardProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState('fake_seeding');
  const [reportDetail, setReportDetail] = useState('');
  const [submittingReport, setSubmittingReport] = useState(false);
  const [expandedText, setExpandedText] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  const [liking, setLiking] = useState(false);
  const [bookmarking, setBookmarking] = useState(false);

  const [commentsOpen, setCommentsOpen] = useState(false);
  const [commentsLoaded, setCommentsLoaded] = useState(false);
  const [loadingComments, setLoadingComments] = useState(false);
  const [comments, setComments] = useState<SocialPostComment[]>([]);
  const [commentInput, setCommentInput] = useState('');
  const [sendingComment, setSendingComment] = useState(false);

  const isAuthor =
    Boolean(post.is_author) ||
    Boolean(currentGamer && currentGamer.username === post.author_username);
  const tagInfo = POST_TAG_META[post.post_tag] || POST_TAG_META.review_quan;

  const isLongText =
    post.content.length > 280 || post.content.split('\n').length > 5;
  const visibleContent =
    isLongText && !expandedText
      ? `${post.content.slice(0, 260).trimEnd()}...`
      : post.content;

  const wasEdited =
    Boolean(post.updated_at) &&
    Math.abs(
      new Date(post.updated_at!).getTime() - new Date(post.created_at).getTime()
    ) > 30_000;

  const handleLikeClick = async () => {
    if (!currentGamer) {
      onRequireAuth('Đăng nhập để thả tim Hữu ích cho bài viết.');
      return;
    }
    if (liking) return;
    setLiking(true);
    try {
      await onToggleLike(post.id);
    } finally {
      setLiking(false);
    }
  };

  const handleBookmarkClick = async () => {
    if (!currentGamer) {
      onRequireAuth('Đăng nhập để lưu bài viết vào danh sách Đã lưu cá nhân.');
      return;
    }
    if (bookmarking) return;
    setBookmarking(true);
    try {
      await onToggleBookmark(post.id);
    } finally {
      setBookmarking(false);
    }
  };

  const handleShareLink = async () => {
    const shareUrl = `${window.location.origin}/?tab=pulse&post=${post.id}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      onNotify('Đã sao chép liên kết bài viết!', 'blue-tick');
    } catch {
      onNotify(`Liên kết bài viết: ${shareUrl}`);
    }
    setMenuOpen(false);
  };

  const handleConfirmDelete = async () => {
    setDeleting(true);
    try {
      await xcoreApi.deleteFeedPost(post.id);
      onDeleted(post.id);
      onNotify('Đã xóa bài viết khỏi Bảng Tin.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Không xóa được bài viết.', 'error');
    } finally {
      setDeleting(false);
      setDeleteConfirmOpen(false);
    }
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentGamer) {
      onRequireAuth('Đăng nhập để báo cáo bài viết vi phạm.');
      return;
    }
    setSubmittingReport(true);
    try {
      const res = await xcoreApi.reportFeedPost(post.id, {
        reason: reportReason,
        detail: reportDetail.trim(),
      });
      setReportOpen(false);
      setReportDetail('');
      onReported(post.id, res.autoHidden);
      onNotify(
        res.autoHidden
          ? 'Bài viết đã đạt ngưỡng cộng đồng báo cáo và được tạm ẩn để Admin kiểm duyệt.'
          : 'Đã gửi báo cáo tới quản trị viên Xcore. Cảm ơn bạn!',
        'blue-tick'
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Không gửi được báo cáo.', 'error');
    } finally {
      setSubmittingReport(false);
    }
  };

  const handleToggleComments = async () => {
    const nextOpen = !commentsOpen;
    setCommentsOpen(nextOpen);
    if (nextOpen && !commentsLoaded) {
      setLoadingComments(true);
      try {
        const res = await xcoreApi.getFeedPostComments(post.id);
        setComments(res.comments);
        setCommentsLoaded(true);
        onCommentsCountChange(post.id, res.comments.length);
      } catch (err) {
        onNotify(
          err instanceof Error ? err.message : 'Không tải được bình luận.',
          'error'
        );
      } finally {
        setLoadingComments(false);
      }
    }
  };

  const handleSendComment = async (textOverride?: string) => {
    if (!currentGamer) {
      onRequireAuth('Đăng nhập để bình luận thảo luận dưới bài viết.');
      return;
    }
    const text = (textOverride ?? commentInput).trim();
    if (text.length < 2) {
      onNotify('Bình luận cần tối thiểu 2 ký tự.', 'error');
      return;
    }
    setSendingComment(true);
    try {
      const res = await xcoreApi.addFeedPostComment(post.id, text);
      setComments((prev) => [...prev, res.comment]);
      setCommentsLoaded(true);
      onCommentsCountChange(post.id, res.commentsCount);
      if (!textOverride) setCommentInput('');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Không gửi được bình luận.', 'error');
    } finally {
      setSendingComment(false);
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    try {
      const res = await xcoreApi.deleteFeedComment(commentId);
      setComments((prev) => prev.filter((c) => c.id !== commentId));
      onCommentsCountChange(post.id, res.commentsCount);
      onNotify('Đã xóa bình luận.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Không xóa được bình luận.', 'error');
    }
  };

  const hasStructuredReview =
    post.rating_stars != null ||
    post.reported_price_vnd != null ||
    (post.experience_tags && post.experience_tags.length > 0);

  return (
    <article
      id={`pulse-post-${post.id}`}
      className={`surface-card pulse-card ${isHighlighted ? 'highlighted' : ''}`}
    >
      {/* Layer 1: Author, Trust & Actions Menu */}
      <div className="pulse-card-head">
        <div className="pulse-card-top-row">
          <div className="pulse-author-block">
            <button
              type="button"
              className="pulse-author-trigger"
              title={`Xem Hồ Sơ Gamer Passport của ${post.author_display_name}`}
              onClick={() => onOpenGamerProfile(post.author_username)}
            >
              <div
                className="avatar-badge"
                style={{ background: post.author_tone, width: 38, height: 38 }}
              >
                {post.author_initials}
              </div>
              <div className="pulse-author-meta">
                <div className="pulse-author-name-row">
                  <strong>{post.author_display_name}</strong>
                  <span className="mono pulse-author-handle">@{post.author_username}</span>
                  {(post.author_lfg_commend_count ?? 0) > 0 && (
                    <span className="mini-meta-pill" title="Lượt khen từ đồng đội LFG">
                      +{post.author_lfg_commend_count} uy tín
                    </span>
                  )}
                </div>
                <div className="pulse-author-sub">
                  <span>{post.author_scout_title}</span>
                  <span>·</span>
                  <time
                    dateTime={post.created_at}
                    title={new Date(post.created_at).toLocaleString('vi-VN')}
                  >
                    {formatRelativeTimeVi(post.created_at)}
                  </time>
                  {wasEdited && <span>· đã sửa</span>}
                </div>
              </div>
            </button>
          </div>

          <div style={{ position: 'relative', flexShrink: 0 }}>
            <button
              type="button"
              className="btn btn-ghost btn-sm pulse-menu-trigger"
              aria-label="Tùy chọn bài viết"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((v) => !v)}
            >
              <MoreHorizontal size={16} />
            </button>

            {menuOpen && (
              <div className="pulse-card-menu surface-card">
                <button type="button" onClick={handleShareLink}>
                  <Share2 size={14} />
                  Sao chép liên kết
                </button>
                {isAuthor ? (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onRequestEdit(post);
                      }}
                    >
                      <Pencil size={14} />
                      Chỉnh sửa bài
                    </button>
                    <button
                      type="button"
                      className="danger-item"
                      onClick={() => {
                        setMenuOpen(false);
                        setDeleteConfirmOpen(true);
                      }}
                    >
                      <Trash2 size={14} />
                      Xóa bài viết
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    className="danger-item"
                    onClick={() => {
                      setMenuOpen(false);
                      if (!currentGamer) {
                        onRequireAuth('Đăng nhập để báo cáo bài viết vi phạm.');
                        return;
                      }
                      setReportOpen((v) => !v);
                    }}
                  >
                    <Flag size={14} />
                    Báo cáo vi phạm
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="pulse-head-badges">
          {post.is_verified_visit && (
            <span
              className="v-badge v-badge-emerald pulse-gps-visit-badge"
              title="Tác giả đã từng check-in GPS thực tế <= 200m tại quán này"
            >
              <CheckCircle2 size={12} />
              Đã tới quán (GPS)
            </span>
          )}
          <span className={`v-badge ${tagInfo.badgeClass}`}>{tagInfo.shortLabel}</span>
          {post.game_short_name && post.game_platform && (
            <>
              <span className="mini-meta-pill">{post.game_short_name}</span>
              <PlatformBadge platform={post.game_platform} />
            </>
          )}
        </div>
      </div>

      {/* Inline 2-step Delete Confirm */}
      {deleteConfirmOpen && (
        <div className="pulse-inline-confirm">
          <span>Bạn chắc chắn muốn xóa bài viết này?</span>
          <div style={{ display: 'flex', gap: '0.4rem' }}>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setDeleteConfirmOpen(false)}
            >
              Huỷ
            </button>
            <button
              type="button"
              className="btn btn-danger btn-sm"
              disabled={deleting}
              onClick={handleConfirmDelete}
            >
              {deleting ? 'Đang xóa...' : 'Xác nhận xóa'}
            </button>
          </div>
        </div>
      )}

      {/* Inline Report Box */}
      {reportOpen && (
        <form className="pulse-report-box" onSubmit={handleSubmitReport}>
          <div className="pulse-report-head">
            <strong>Báo cáo bài viết vi phạm</strong>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setReportOpen(false)}
            >
              <X size={14} />
            </button>
          </div>
          <div className="pulse-report-reasons">
            {REPORT_REASON_OPTIONS.map((opt) => (
              <label key={opt.code} className="pulse-radio-label">
                <input
                  type="radio"
                  name={`report-${post.id}`}
                  value={opt.code}
                  checked={reportReason === opt.code}
                  onChange={(e) => setReportReason(e.target.value)}
                />
                <span>{opt.label}</span>
              </label>
            ))}
          </div>
          <input
            type="text"
            className="input-control"
            maxLength={300}
            placeholder="Mô tả ngắn thêm nếu có (tùy chọn)..."
            value={reportDetail}
            onChange={(e) => setReportDetail(e.target.value)}
          />
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.4rem' }}>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setReportOpen(false)}
            >
              Đóng
            </button>
            <button
              type="submit"
              className="btn btn-danger btn-sm"
              disabled={submittingReport}
            >
              {submittingReport ? 'Đang gửi...' : 'Gửi báo cáo'}
            </button>
          </div>
        </form>
      )}

      {/* Layer 2: Structured Review Metrics + Content + Image */}
      {hasStructuredReview && (
        <div className="pulse-review-metrics">
          {post.rating_stars != null && (
            <span className="pulse-rating-badge">
              <Star size={13} fill="currentColor" />
              <strong className="mono">{post.rating_stars}.0/5</strong>
            </span>
          )}
          {post.reported_price_vnd != null && post.reported_price_vnd > 0 && (
            <span className="pulse-price-badge mono">
              Giá xác nhận: {formatVnd(post.reported_price_vnd)}/h
            </span>
          )}
          {(post.experience_tags || []).map((tagCode) => (
            <span key={tagCode} className="pulse-exp-pill">
              {EXPERIENCE_CHIP_MAP[tagCode] || tagCode}
            </span>
          ))}
        </div>
      )}

      <div className="pulse-content-wrap">
        <p className="pulse-content-text">{visibleContent}</p>
        {isLongText && (
          <button
            type="button"
            className="pulse-readmore-btn"
            onClick={() => setExpandedText((v) => !v)}
          >
            {expandedText ? 'Thu gọn' : 'Xem thêm'}
          </button>
        )}
      </div>

      {post.image_url && (
        <button
          type="button"
          className="pulse-image-trigger"
          onClick={() => setLightboxOpen(true)}
          title="Bấm để phóng to ảnh"
        >
          <img
            src={post.image_url}
            alt="Ảnh bài viết cộng đồng"
            loading="lazy"
            className="pulse-card-image"
          />
        </button>
      )}

      {/* Layer 3: Attached CyberMap Venue & Linked LFG Party */}
      {post.venue_id && post.venue_name && (
        <div className="pulse-venue-attachment">
          <div className="pulse-venue-attach-info">
            <div className="pulse-venue-attach-title">
              <MapPin size={14} color="var(--reui-primary)" />
              <strong>{post.venue_name}</strong>
              {post.venue_verification_status && (
                <VenueVerificationBadge
                  status={post.venue_verification_status}
                  compact
                />
              )}
            </div>
            <div className="pulse-venue-attach-meta">
              <span>{post.venue_district}</span>
              {post.venue_distance_meters != null && (
                <span>· Cách {formatDistanceMeters(post.venue_distance_meters)}</span>
              )}
              <span>
                ·{' '}
                {post.venue_min_price_vnd && post.venue_min_price_vnd > 0
                  ? `${formatVnd(post.venue_min_price_vnd)}–${formatVnd(
                      post.venue_max_price_vnd || post.venue_min_price_vnd
                    )}/h`
                  : 'Chưa rõ giá'}
              </span>
            </div>
          </div>

          <div className="pulse-venue-attach-actions">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => onJumpToVenueOnMap(post.venue_id!)}
            >
              <MapPin size={13} />
              Xem Map
            </button>
            {post.venue_lat != null && post.venue_lng != null && (
              <a
                href={buildGoogleMapsDirectionsUrl(post.venue_lat, post.venue_lng)}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-maps btn-sm"
              >
                <Navigation size={13} />
                Đường đi
                <ExternalLink size={11} />
              </a>
            )}
          </div>
        </div>
      )}

      {post.linked_party && (
        <div className="pulse-lfg-attachment">
          <div className="pulse-lfg-attach-info">
            <div className="pulse-lfg-attach-title">
              <PlatformBadge platform={post.linked_party.game_platform} />
              <span className="mini-meta-pill">
                {post.linked_party.game_short_name}
              </span>
              <strong>{post.linked_party.title}</strong>
            </div>
            <div className="pulse-lfg-attach-meta">
              <span>
                Slot: {post.linked_party.joined_count}/{post.linked_party.max_slots}
              </span>
              <span>· {post.linked_party.mode_label}</span>
              <span>· {post.linked_party.scheduled_label}</span>
            </div>
          </div>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => onJumpToParty(post.linked_party!.id)}
          >
            <Users size={13} />
            Vào Team ngay
          </button>
        </div>
      )}

      {/* Layer 4: Two-Way Action Bar */}
      <div className="pulse-action-bar">
        <button
          type="button"
          className={`btn btn-ghost btn-sm pulse-action-btn ${post.liked_by_me ? 'liked' : ''}`}
          disabled={liking}
          onClick={handleLikeClick}
        >
          <Heart size={14} fill={post.liked_by_me ? 'currentColor' : 'none'} />
          <span>Hữu ích ({post.likes_count})</span>
        </button>

        <button
          type="button"
          className={`btn btn-ghost btn-sm pulse-action-btn ${commentsOpen ? 'active' : ''}`}
          onClick={handleToggleComments}
        >
          <MessageCircle size={14} />
          <span>Bình luận ({post.comments_count ?? 0})</span>
        </button>

        <button
          type="button"
          className={`btn btn-ghost btn-sm pulse-action-btn ${post.bookmarked_by_me ? 'bookmarked' : ''}`}
          disabled={bookmarking}
          onClick={handleBookmarkClick}
        >
          <Bookmark size={14} fill={post.bookmarked_by_me ? 'currentColor' : 'none'} />
          <span>{post.bookmarked_by_me ? 'Đã lưu' : 'Lưu'}</span>
        </button>

        <button
          type="button"
          className="btn btn-ghost btn-sm pulse-action-btn"
          onClick={handleShareLink}
        >
          <Share2 size={14} />
          <span>Chia sẻ</span>
        </button>
      </div>

      {/* On-Demand Inline Comments Drawer */}
      {commentsOpen && (
        <div className="pulse-comments-drawer">
          {loadingComments ? (
            <p className="muted-caption">Đang tải bình luận...</p>
          ) : comments.length === 0 ? (
            <p className="muted-caption">Chưa có bình luận nào — hãy mở lời hỏi thăm đầu tiên!</p>
          ) : (
            <div className="pulse-comments-list">
              {comments.map((c) => (
                <div key={c.id} className="pulse-comment-row">
                  <button
                    type="button"
                    className="avatar-badge pulse-comment-avatar"
                    style={{ background: c.author_tone }}
                    onClick={() => onOpenGamerProfile(c.author_username)}
                    title={`Xem Passport @${c.author_username}`}
                  >
                    {c.author_initials}
                  </button>
                  <div className="pulse-comment-body">
                    <div className="pulse-comment-head">
                      <button
                        type="button"
                        className="pulse-comment-author"
                        onClick={() => onOpenGamerProfile(c.author_username)}
                      >
                        <strong>{c.author_display_name}</strong>
                      </button>
                      {c.is_post_author && (
                        <span className="mini-meta-pill">Tác giả</span>
                      )}
                      {c.is_verified_visitor && (
                        <span className="v-badge v-badge-emerald">✓ Đã GPS</span>
                      )}
                      <span className="muted-caption">
                        {formatRelativeTimeVi(c.created_at)}
                      </span>
                      {c.can_delete && (
                        <button
                          type="button"
                          className="pulse-comment-delete"
                          title="Xóa bình luận"
                          onClick={() => handleDeleteComment(c.id)}
                        >
                          <Trash2 size={12} />
                        </button>
                      )}
                    </div>
                    <p className="pulse-comment-text">{c.content}</p>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Quick Reply Chips */}
          <div className="pulse-quick-replies">
            {QUICK_COMMENT_REPLIES.map((qr) => (
              <button
                key={qr}
                type="button"
                className="quick-reply-chip"
                onClick={() => {
                  if (!currentGamer) {
                    onRequireAuth('Đăng nhập để bình luận nhanh.');
                    return;
                  }
                  setCommentInput(qr);
                }}
              >
                {qr}
              </button>
            ))}
          </div>

          <form
            className="pulse-comment-form"
            onSubmit={(e) => {
              e.preventDefault();
              void handleSendComment();
            }}
          >
            <input
              type="text"
              className="input-control"
              maxLength={500}
              placeholder={
                currentGamer
                  ? 'Hỏi cấu hình, chỗ ngồi hoặc chia sẻ thêm...'
                  : 'Đăng nhập để tham gia bình luận...'
              }
              value={commentInput}
              onChange={(e) => setCommentInput(e.target.value)}
            />
            <button
              type="submit"
              className="btn btn-primary btn-sm"
              disabled={sendingComment}
            >
              <Send size={13} />
              Gửi
            </button>
          </form>
        </div>
      )}

      {/* Fullscreen Image Lightbox */}
      {lightboxOpen && post.image_url && (
        <div
          className="modal-backdrop pulse-lightbox-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={() => setLightboxOpen(false)}
        >
          <div
            className="pulse-lightbox-content"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="btn btn-secondary btn-sm pulse-lightbox-close"
              onClick={() => setLightboxOpen(false)}
            >
              <X size={16} />
              Đóng
            </button>
            <img src={post.image_url} alt="Ảnh xem toàn màn hình" />
          </div>
        </div>
      )}
    </article>
  );
}

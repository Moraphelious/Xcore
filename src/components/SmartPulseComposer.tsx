import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Link2,
  MapPin,
  Plus,
  Search,
  Send,
  Star,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { formatDistanceMeters, formatVnd, xcoreApi } from '../api/client';
import type {
  CyberVenuePin,
  GameCatalogItem,
  GamerProfile,
  LfgParty,
  PostTag,
  SocialPost,
} from '../types/xcore';
import { compressImageToWebp } from '../utils/imageCompress';
import { EXPERIENCE_CHIP_OPTIONS, POST_TAG_META } from './pulseConstants';

interface SmartPulseComposerProps {
  currentGamer: GamerProfile | null;
  games: GameCatalogItem[];
  venues: CyberVenuePin[];
  parties: LfgParty[];
  myVerifiedVenueIds: string[];
  open: boolean;
  onOpenChange: (nextOpen: boolean) => void;
  editingPost?: SocialPost | null;
  onCancelEdit?: () => void;
  onPostCreated: (post: SocialPost | null) => Promise<void> | void;
  onPostUpdated: (post: SocialPost) => Promise<void> | void;
  onRequireAuth: (hint: string, mode?: 'login' | 'register') => void;
  onNotify: (msg: string, tone?: 'default' | 'blue-tick' | 'error') => void;
}

const ORDERED_TAGS: PostTag[] = [
  'review_quan',
  'tim_team',
  'giai_phong_trao',
  'highlight',
];

export function SmartPulseComposer({
  currentGamer,
  games,
  venues,
  parties,
  myVerifiedVenueIds,
  open,
  onOpenChange,
  editingPost = null,
  onCancelEdit,
  onPostCreated,
  onPostUpdated,
  onRequireAuth,
  onNotify,
}: SmartPulseComposerProps) {
  const isEditing = Boolean(editingPost);
  const [postTag, setPostTag] = useState<PostTag>('review_quan');
  const [gameSlug, setGameSlug] = useState<string>('');
  const [venueId, setVenueId] = useState<string>('');
  const [venueSearch, setVenueSearch] = useState('');
  const [venueDropdownOpen, setVenueDropdownOpen] = useState(false);
  const [ratingStars, setRatingStars] = useState<number | null>(null);
  const [reportedPriceVnd, setReportedPriceVnd] = useState<string>('');
  const [experienceTags, setExperienceTags] = useState<string[]>([]);
  const [linkedPartyId, setLinkedPartyId] = useState<string>('');
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [imageInfoText, setImageInfoText] = useState<string>('');
  const [urlInputOpen, setUrlInputOpen] = useState(false);
  const [rawImageUrlInput, setRawImageUrlInput] = useState('');
  const [compressingImg, setCompressingImg] = useState(false);
  const [content, setContent] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!editingPost) return;
    setPostTag(editingPost.post_tag);
    setGameSlug(editingPost.game_slug || '');
    setVenueId(editingPost.venue_id || '');
    setRatingStars(editingPost.rating_stars ?? null);
    setReportedPriceVnd(
      editingPost.reported_price_vnd != null ? String(editingPost.reported_price_vnd) : ''
    );
    setExperienceTags(editingPost.experience_tags || []);
    setLinkedPartyId(editingPost.linked_party_id || '');
    setImageUrl(editingPost.image_url || null);
    setImageInfoText(editingPost.image_url ? 'Ảnh đính kèm hiện tại' : '');
    setContent(editingPost.content);
    setVenueDropdownOpen(false);
    setUrlInputOpen(false);
  }, [editingPost]);

  const resetForm = () => {
    setPostTag('review_quan');
    setGameSlug('');
    setVenueId('');
    setVenueSearch('');
    setVenueDropdownOpen(false);
    setRatingStars(null);
    setReportedPriceVnd('');
    setExperienceTags([]);
    setLinkedPartyId('');
    setImageUrl(null);
    setImageInfoText('');
    setUrlInputOpen(false);
    setRawImageUrlInput('');
    setContent('');
  };

  const prioritizedGames = useMemo(() => {
    const linkedSlugs = new Set((currentGamer?.linked_accounts || []).map((a) => a.game_slug));
    return [...games].sort((a, b) => {
      const aLinked = linkedSlugs.has(a.slug) ? 0 : 1;
      const bLinked = linkedSlugs.has(b.slug) ? 0 : 1;
      if (aLinked !== bLinked) return aLinked - bLinked;
      return a.short_name.localeCompare(b.short_name);
    });
  }, [games, currentGamer]);

  const nearestVenues = useMemo(() => {
    return venues
      .filter((v) => v.user_distance_meters != null)
      .sort(
        (a, b) =>
          (a.user_distance_meters ?? Number.MAX_SAFE_INTEGER) -
          (b.user_distance_meters ?? Number.MAX_SAFE_INTEGER)
      )
      .slice(0, 3);
  }, [venues]);

  const matchedVenues = useMemo(() => {
    const q = venueSearch.trim().toLowerCase();
    const list = q
      ? venues.filter((v) => {
          const hay = `${v.name} ${v.district_name} ${v.street_address} ${v.area_alias || ''}`.toLowerCase();
          return hay.includes(q);
        })
      : venues;
    return [...list]
      .sort((a, b) => {
        const da = a.user_distance_meters ?? Number.MAX_SAFE_INTEGER;
        const db = b.user_distance_meters ?? Number.MAX_SAFE_INTEGER;
        if (da !== db) return da - db;
        return b.trust_score - a.trust_score;
      })
      .slice(0, 12);
  }, [venues, venueSearch]);

  const selectedVenue = useMemo(
    () => venues.find((v) => v.id === venueId) || null,
    [venues, venueId]
  );

  const isSelectedVenueVerifiedVisit = Boolean(
    venueId && myVerifiedVenueIds.includes(venueId)
  );

  const joinableParties = useMemo(() => {
    if (!currentGamer) return [];
    return parties.filter(
      (p) =>
        (p.host_id === currentGamer.id ||
          p.my_membership?.member_status === 'joined') &&
        ['open', 'ready_check', 'in_progress'].includes(p.status)
    );
  }, [parties, currentGamer]);

  const toggleExperienceTag = (code: string) => {
    setExperienceTags((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : prev.length < 8 ? [...prev, code] : prev
    );
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCompressingImg(true);
    try {
      const compressed = await compressImageToWebp(file);
      setImageUrl(compressed.dataUrl);
      setImageInfoText(`${compressed.width}×${compressed.height} · ${compressed.sizeKb} KB`);
      setUrlInputOpen(false);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Không xử lý được ảnh.', 'error');
    } finally {
      setCompressingImg(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleApplyRawUrl = () => {
    const trimmed = rawImageUrlInput.trim();
    if (!trimmed) return;
    if (!/^https?:\/\/\S+$/i.test(trimmed)) {
      onNotify('URL ảnh phải bắt đầu bằng https:// hoặc http://', 'error');
      return;
    }
    setImageUrl(trimmed);
    setImageInfoText('Ảnh từ liên kết');
    setUrlInputOpen(false);
    setRawImageUrlInput('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentGamer) {
      onRequireAuth('Đăng nhập tài khoản Xcore để chia sẻ bài viết lên Bảng Tin.');
      return;
    }

    const trimmed = content.trim();
    if (trimmed.length < 10) {
      onNotify('Nội dung bài viết cần tối thiểu 10 ký tự.', 'error');
      return;
    }

    const parsedPrice =
      reportedPriceVnd.trim() !== '' ? Math.round(Number(reportedPriceVnd.trim())) : null;

    setSubmitting(true);
    try {
      if (editingPost) {
        const res = await xcoreApi.updateFeedPost(editingPost.id, {
          postTag,
          gameSlug: gameSlug || null,
          venueId: venueId || null,
          content: trimmed,
          ratingStars,
          reportedPriceVnd: parsedPrice,
          experienceTags,
          imageUrl,
          linkedPartyId: linkedPartyId || null,
        });
        await onPostUpdated(res.post);
        onNotify('Đã cập nhật bài viết trên Bảng Tin!', 'blue-tick');
        resetForm();
        onCancelEdit?.();
      } else {
        const res = await xcoreApi.createFeedPost({
          postTag,
          gameSlug: gameSlug || null,
          venueId: venueId || null,
          content: trimmed,
          ratingStars,
          reportedPriceVnd: parsedPrice,
          experienceTags,
          imageUrl,
          linkedPartyId: linkedPartyId || null,
        });
        await onPostCreated(res.post);
        onNotify(
          res.post?.is_verified_visit
            ? 'Đã đăng review kèm huy hiệu ✓ Đã tới quán (GPS)!'
            : 'Đã đăng bài mới lên Bảng Tin Xcore!',
          res.post?.is_verified_visit ? 'blue-tick' : 'default'
        );
        resetForm();
        onOpenChange(false);
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Không gửi được bài viết.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (!open && !isEditing) {
    return (
      <div className="surface-card pulse-collapsed-bar">
        <div
          className="avatar-badge"
          style={{
            background: currentGamer?.avatar_tone || 'linear-gradient(135deg, #059669, #38bdf8)',
          }}
        >
          {currentGamer?.avatar_initials || 'XC'}
        </div>
        <button
          type="button"
          id="btn-open-pulse-composer"
          className="composer-collapsed-btn"
          style={{ flex: 1 }}
          onClick={() => {
            if (!currentGamer) {
              onRequireAuth('Đăng nhập để chia sẻ review quán nét hoặc rủ kèo lên Bảng Tin!');
              return;
            }
            onOpenChange(true);
          }}
        >
          <span>
            {currentGamer
              ? `${currentGamer.display_name} ơi, chia sẻ review quán, giá giờ chơi hoặc rủ team...`
              : 'Đăng nhập để viết review quán nét, khoảnh khắc leo rank hoặc rủ team...'}
          </span>
          <span className="btn btn-primary btn-sm">
            <Plus size={14} />
            Đăng Bài
          </span>
        </button>
      </div>
    );
  }

  return (
    <form
      id="smart-pulse-composer"
      className="surface-card pulse-smart-composer"
      onSubmit={handleSubmit}
    >
      <div className="pulse-composer-header">
        <div>
          <h3>{isEditing ? 'Chỉnh sửa bài viết' : 'Đăng bài lên Bảng Tin Cộng Đồng'}</h3>
          <p className="muted-caption">
            {isEditing
              ? 'Cập nhật nội dung, đánh giá sao hoặc quán nét đính kèm'
              : 'Review quán có GPS Check-in sẽ tự động gắn huy hiệu Xác Thực Tới Quán'}
          </p>
        </div>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          aria-label="Đóng khung soạn bài"
          onClick={() => {
            resetForm();
            if (isEditing) onCancelEdit?.();
            else onOpenChange(false);
          }}
        >
          <X size={16} />
        </button>
      </div>

      {/* 4 Pill Tag Tabs */}
      <div className="pulse-tag-tabs" role="tablist" aria-label="Loại bài viết">
        {ORDERED_TAGS.map((tagKey) => (
          <button
            key={tagKey}
            type="button"
            role="tab"
            aria-selected={postTag === tagKey}
            className={`filter-chip ${postTag === tagKey ? 'active' : ''}`}
            onClick={() => setPostTag(tagKey)}
          >
            {POST_TAG_META[tagKey].shortLabel}
          </button>
        ))}
      </div>

      {/* Game & Searchable Venue Row */}
      <div className="pulse-composer-selectors">
        <div className="form-field">
          <label htmlFor="pulse-game-select">Tựa game (tùy chọn)</label>
          <select
            id="pulse-game-select"
            className="select-control"
            value={gameSlug}
            onChange={(e) => setGameSlug(e.target.value)}
          >
            <option value="">Không gắn game</option>
            {prioritizedGames.map((g) => {
              const hasIgn = (currentGamer?.linked_accounts || []).some(
                (a) => a.game_slug === g.slug
              );
              return (
                <option key={g.slug} value={g.slug}>
                  {hasIgn ? '★ ' : ''}
                  {g.short_name} ({g.platform})
                </option>
              );
            })}
          </select>
        </div>

        <div className="form-field" style={{ position: 'relative' }}>
          <label htmlFor="pulse-venue-search">Quán nét / Cybergame (tùy chọn)</label>
          {selectedVenue ? (
            <div className="pulse-selected-venue-pill">
              <div style={{ minWidth: 0, flex: 1 }}>
                <div className="pulse-selected-venue-name">
                  <MapPin size={13} />
                  <span>{selectedVenue.name}</span>
                </div>
                <div className="pulse-selected-venue-meta">
                  {selectedVenue.district_name}
                  {selectedVenue.user_distance_meters != null
                    ? ` · ${formatDistanceMeters(selectedVenue.user_distance_meters)}`
                    : ''}
                  {` · ${selectedVenue.gps_checkin_count}/2 GPS`}
                </div>
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                aria-label="Bỏ chọn quán"
                onClick={() => {
                  setVenueId('');
                  setVenueSearch('');
                }}
              >
                <X size={14} />
              </button>
            </div>
          ) : (
            <div className="pulse-venue-picker-wrap">
              <div className="search-input-wrap" style={{ width: '100%' }}>
                <Search size={14} />
                <input
                  id="pulse-venue-search"
                  type="text"
                  className="input-control"
                  placeholder="Gõ tìm 133+ quán, quận, ngõ..."
                  value={venueSearch}
                  onFocus={() => setVenueDropdownOpen(true)}
                  onChange={(e) => {
                    setVenueSearch(e.target.value);
                    setVenueDropdownOpen(true);
                  }}
                />
              </div>

              {venueDropdownOpen && (
                <div className="pulse-venue-dropdown surface-card">
                  <div className="pulse-venue-dropdown-head">
                    <span>
                      {venueSearch.trim()
                        ? `Kết quả tìm kiếm (${matchedVenues.length})`
                        : nearestVenues.length > 0
                          ? 'Gợi ý gần vị trí GPS & Phổ biến'
                          : 'Chọn quán nét'}
                    </span>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => setVenueDropdownOpen(false)}
                    >
                      Đóng
                    </button>
                  </div>
                  <div className="pulse-venue-dropdown-list">
                    {matchedVenues.length === 0 ? (
                      <div className="pulse-venue-empty">Không thấy quán phù hợp.</div>
                    ) : (
                      matchedVenues.map((v) => (
                        <button
                          key={v.id}
                          type="button"
                          className="pulse-venue-option"
                          onClick={() => {
                            setVenueId(v.id);
                            setVenueDropdownOpen(false);
                          }}
                        >
                          <div style={{ minWidth: 0, textAlign: 'left' }}>
                            <div className="pulse-venue-opt-name">{v.name}</div>
                            <div className="pulse-venue-opt-sub">
                              {v.district_name} · {v.street_address}
                            </div>
                          </div>
                          <div className="pulse-venue-opt-right">
                            {v.user_distance_meters != null && (
                              <span className="mini-meta-pill">
                                {formatDistanceMeters(v.user_distance_meters)}
                              </span>
                            )}
                            <span
                              className={`v-badge ${
                                v.verification_status === 'pending_review'
                                  ? 'v-badge-pending'
                                  : 'v-badge-emerald'
                              }`}
                            >
                              {v.verification_status === 'pending_review'
                                ? `${v.gps_checkin_count}/2 GPS`
                                : 'Tích Xanh ✓'}
                            </span>
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Automatic Verified-Visit Banner when a venue is chosen */}
      {selectedVenue && (
        <div
          className={`pulse-visit-status-banner ${isSelectedVenueVerifiedVisit ? 'verified' : ''}`}
        >
          <CheckCircle2 size={15} />
          <span>
            {isSelectedVenueVerifiedVisit
              ? 'Tài khoản của bạn đã từng GPS Check-in tại quán này — bài viết sẽ có huy hiệu ✓ Đã tới quán (GPS)!'
              : 'Bạn chưa GPS Check-in tại quán này trên CyberMap — bài vẫn đăng bình thường và có thể check-in khi ngồi quán.'}
          </span>
        </div>
      )}

      {/* Quick-Review Block (Stars + Price + 1-Tap Experience Chips) */}
      {(postTag === 'review_quan' || selectedVenue) && (
        <div className="pulse-quick-review-box">
          <div className="pulse-quick-review-top">
            <div className="pulse-star-picker">
              <span className="field-inline-label">Chấm điểm:</span>
              <div className="star-row" role="group" aria-label="Chấm số sao">
                {[1, 2, 3, 4, 5].map((star) => {
                  const active = (ratingStars ?? 0) >= star;
                  return (
                    <button
                      key={star}
                      type="button"
                      className={`star-btn ${active ? 'active' : ''}`}
                      aria-label={`${star} sao`}
                      onClick={() =>
                        setRatingStars((prev) => (prev === star ? null : star))
                      }
                    >
                      <Star size={16} fill={active ? 'currentColor' : 'none'} />
                    </button>
                  );
                })}
                {ratingStars ? (
                  <span className="mono star-label">{ratingStars}/5</span>
                ) : null}
              </div>
            </div>

            <div className="pulse-price-input-wrap">
              <label htmlFor="pulse-price-input" className="field-inline-label">
                Giá vừa ngồi (đ/h):
              </label>
              <input
                id="pulse-price-input"
                type="number"
                min={0}
                max={500000}
                step={1000}
                className="input-control mono"
                style={{ width: 130 }}
                placeholder="VD: 12000"
                value={reportedPriceVnd}
                onChange={(e) => setReportedPriceVnd(e.target.value)}
              />
              {reportedPriceVnd && Number(reportedPriceVnd) > 0 && (
                <span className="mono muted-caption">
                  {formatVnd(Number(reportedPriceVnd))}/h
                </span>
              )}
            </div>
          </div>

          <div className="pulse-exp-chips-row">
            {EXPERIENCE_CHIP_OPTIONS.map((chip) => {
              const active = experienceTags.includes(chip.code);
              return (
                <button
                  key={chip.code}
                  type="button"
                  className={`filter-chip exp-chip ${active ? 'active' : ''}`}
                  onClick={() => toggleExperienceTag(chip.code)}
                >
                  {chip.label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Attach Active LFG Party when postTag === 'tim_team' */}
      {postTag === 'tim_team' && (
        <div className="pulse-lfg-attach-box">
          <div className="field-inline-label">
            <Users size={14} /> Đính kèm kèo LFG đang mở của bạn (Tùy chọn)
          </div>
          {joinableParties.length === 0 ? (
            <p className="muted-caption" style={{ margin: '0.3rem 0 0' }}>
              Bạn chưa có phòng LFG đang mở — có thể tạo nhanh bên Sảnh Tìm Team rồi gắn vào đây.
            </p>
          ) : (
            <select
              id="pulse-lfg-attach-select"
              className="select-control"
              style={{ marginTop: '0.35rem' }}
              value={linkedPartyId}
              onChange={(e) => setLinkedPartyId(e.target.value)}
            >
              <option value="">Không đính kèm phòng</option>
              {joinableParties.map((party) => (
                <option key={party.id} value={party.id}>
                  [{party.game_short_name}] {party.title} ({party.members?.length ?? 1}/
                  {party.max_slots} · {party.scheduled_label})
                </option>
              ))}
            </select>
          )}
        </div>
      )}

      {/* Main Content Textarea */}
      <div className="form-field">
        <textarea
          id="pulse-post-content"
          className="textarea-control"
          rows={3}
          maxLength={1500}
          placeholder={
            postTag === 'review_quan'
              ? 'Chia sẻ trải nghiệm máy, ping, điều hòa, chỗ gửi xe hoặc giá phòng VIP/Thường vừa ngồi...'
              : postTag === 'tim_team'
                ? 'Rủ anh em bắn giải / leo rank tối nay ở quán hoặc online, yêu cầu rank/role...'
                : 'Chia sẻ highlight, ảnh check-in hoặc thông tin giải phong trào tại quán...'
          }
          value={content}
          onChange={(e) => setContent(e.target.value)}
          required
        />
      </div>

      {/* Image Upload + Preview */}
      {imageUrl && (
        <div className="pulse-image-preview-wrap">
          <img src={imageUrl} alt="Ảnh đính kèm" className="pulse-image-preview-thumb" />
          <div className="pulse-image-preview-meta">
            <span>{imageInfoText || 'Ảnh đính kèm'}</span>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => {
                setImageUrl(null);
                setImageInfoText('');
              }}
            >
              <Trash2 size={13} />
              Gỡ ảnh
            </button>
          </div>
        </div>
      )}

      {urlInputOpen && (
        <div className="pulse-url-attach-row">
          <input
            type="url"
            className="input-control"
            placeholder="Dán liên kết ảnh https://..."
            value={rawImageUrlInput}
            onChange={(e) => setRawImageUrlInput(e.target.value)}
          />
          <button type="button" className="btn btn-secondary btn-sm" onClick={handleApplyRawUrl}>
            Gắn URL
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => setUrlInputOpen(false)}
          >
            Huỷ
          </button>
        </div>
      )}

      <div className="pulse-composer-footer">
        <div className="pulse-media-actions">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            style={{ display: 'none' }}
            onChange={handleFileSelected}
          />
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            disabled={compressingImg}
            onClick={() => fileInputRef.current?.click()}
          >
            <Camera size={14} />
            {compressingImg ? 'Đang nén WebP...' : 'Thêm ảnh'}
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => setUrlInputOpen((v) => !v)}
          >
            <Link2 size={14} />
            URL ảnh
          </button>
        </div>

        <div className="pulse-submit-group">
          <span className="mono muted-caption">{content.trim().length}/1500</span>
          <button
            type="submit"
            id="btn-submit-pulse-post"
            className="btn btn-primary btn-sm"
            disabled={submitting || compressingImg}
          >
            <Send size={14} />
            {submitting ? 'Đang lưu...' : isEditing ? 'Lưu Thay Đổi' : 'Đăng Bài'}
          </button>
        </div>
      </div>
    </form>
  );
}

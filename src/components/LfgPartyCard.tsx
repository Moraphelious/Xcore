import {
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  Flame,
  Lock,
  MapPin,
  MessageSquare,
  Mic,
  Navigation,
  ShieldCheck,
  Sparkles,
  UserPlus,
} from 'lucide-react';
import {
  buildGoogleMapsDirectionsUrl,
  formatDistanceMeters,
  formatVnd,
  getRegionMeta,
} from '../api/client';
import type { AdminRegion, LfgParty } from '../types/xcore';
import { PlatformBadge, VenueVerificationBadge } from './VerifiedBadge';

interface LfgPartyCardProps {
  party: LfgParty;
  regions: AdminRegion[];
  currentUserId: string | null;
  onOpenJoinPopover: (party: LfgParty) => void;
  onOpenDrawer: (party: LfgParty, initialTab?: 'roster' | 'chat') => void;
  onJumpToVenueOnMap: (venueId: string) => void;
  onCopyText: (text: string, label: string) => void;
}

const STATUS_BADGE_META: Record<
  string,
  { label: string; className: string }
> = {
  ready_check: { label: 'Điểm danh', className: 'reui-badge-blue' },
  in_progress: { label: 'Đang chiến', className: 'reui-badge-success' },
  completed: { label: 'Đã xong', className: 'reui-badge-muted' },
  cancelled: { label: 'Đã hủy', className: 'reui-badge-danger' },
  expired: { label: 'Hết giờ', className: 'reui-badge-muted' },
  closed: { label: 'Đã đóng', className: 'reui-badge-muted' },
};

export function LfgPartyCard({
  party,
  regions,
  currentUserId,
  onOpenJoinPopover,
  onOpenDrawer,
  onJumpToVenueOnMap,
  onCopyText,
}: LfgPartyCardProps) {
  const joinedMembers = party.members || [];
  const emptyCount = Math.max(0, party.max_slots - joinedMembers.length);

  const isJoined = Boolean(
    currentUserId &&
      (party.my_membership?.member_status === 'joined' ||
        joinedMembers.some((m) => m.user_id === currentUserId))
  );
  const isPending = Boolean(
    currentUserId && party.my_membership?.member_status === 'pending'
  );
  const isHost = Boolean(currentUserId && party.host_id === currentUserId);

  const hostMember = joinedMembers.find((m) => m.user_id === party.host_id) || joinedMembers[0];
  const hostIgn = hostMember?.ign_for_game || null;

  // Smart missing roles hint
  const takenRolesLower = new Set(
    joinedMembers.map((m) => m.selected_role.toLowerCase())
  );
  const missingRoles = (party.roles_needed || []).filter(
    (r) => !takenRolesLower.has(r.toLowerCase())
  );
  const displayRolesNeeded =
    missingRoles.length > 0 ? missingRoles : party.roles_needed || [];

  const statusMeta = STATUS_BADGE_META[party.status];
  const canJoinOpen =
    !isJoined &&
    !isPending &&
    ['open', 'ready_check'].includes(party.status) &&
    emptyCount > 0;

  return (
    <article
      className={`surface-card lfg-compact-card ${isJoined ? 'is-member' : ''}`}
      data-party-id={party.id}
    >
      {/* Row 1: Context + Live Timing + Slot Counter */}
      <div className="lfg-compact-top">
        <div className="lfg-compact-game">
          <PlatformBadge platform={party.game_platform} />
          <strong className="lfg-game-name">{party.game_short_name}</strong>
          {party.is_instant_now && ['open', 'ready_check'].includes(party.status) ? (
            <span className="lfg-live-pill">
              <Flame size={11} />
              Tìm ngay
            </span>
          ) : statusMeta ? (
            <span className={`lfg-status-pill ${statusMeta.className}`}>
              {statusMeta.label}
            </span>
          ) : (
            <span className="lfg-schedule-pill" title={party.scheduled_label}>
              <Clock size={11} style={{ flexShrink: 0 }} />
              <span className="truncate-line">{party.scheduled_label}</span>
            </span>
          )}
        </div>

        <div className="lfg-compact-slots-wrap">
          {party.distance_meters !== null && party.distance_meters !== undefined && (
            <span className="distance-pill mono">
              {formatDistanceMeters(party.distance_meters)}
            </span>
          )}
          <span
            className="slot-dots-pill"
            title={`${joinedMembers.length}/${party.max_slots} thành viên`}
          >
            {Array.from({ length: party.max_slots }).map((_, idx) => (
              <span
                key={idx}
                className={`slot-dot ${idx < joinedMembers.length ? 'filled' : ''}`}
              />
            ))}
            <span className="mono" style={{ fontSize: '0.73rem', marginLeft: 4 }}>
              {joinedMembers.length}/{party.max_slots}
            </span>
          </span>
        </div>
      </div>

      {/* Row 2: Title + Key Criteria Chips */}
      <div className="lfg-compact-title-wrap">
        <h3
          className="lfg-compact-title"
          onClick={() => onOpenDrawer(party, 'roster')}
        >
          {party.title}
        </h3>
        <div className="lfg-compact-chips">
          <span className="meta-chip">{party.rank_requirement}</span>
          {emptyCount > 0 && displayRolesNeeded.length > 0 && (
            <span className="meta-chip lfg-role-chip">
              Cần: {displayRolesNeeded.slice(0, 2).join(', ')}
              {displayRolesNeeded.length > 2 ? ` +${displayRolesNeeded.length - 2}` : ''}
            </span>
          )}
          {party.mic_required && (
            <span className="meta-chip">
              <Mic size={11} style={{ display: 'inline', marginRight: 3 }} />
              Mic On
            </span>
          )}
          {party.join_policy === 'approval' && (
            <span className="meta-chip" title="Chủ phòng sẽ duyệt thành viên trước khi vào">
              <ShieldCheck size={11} style={{ display: 'inline', marginRight: 3 }} />
              Duyệt đơn
            </span>
          )}
          {(party.host_lfg_trust_pct ?? 100) > 0 && (
            <span className="meta-chip lfg-trust-chip" title="Tỷ lệ hoàn thành kèo uy tín của chủ phòng">
              <Sparkles size={10} style={{ display: 'inline', marginRight: 3 }} />
              Uy tín {party.host_lfg_trust_pct ?? 100}%
            </span>
          )}
        </div>
      </div>

      {/* Row 3: Venue Strip (Offline) or Connection Strip (Online) */}
      {party.is_offline_lan && party.venue_name ? (
        <div className="lfg-compact-venue">
          <div style={{ minWidth: 0, flex: 1, overflow: 'hidden' }}>
            <div className="lfg-venue-title-row">
              <MapPin size={13} style={{ flexShrink: 0, color: 'var(--reui-blue)' }} />
              <strong className="truncate-line">{party.venue_name}</strong>
              {party.venue_verification_status && (
                <VenueVerificationBadge status={party.venue_verification_status} compact />
              )}
            </div>
            <div className="lfg-venue-sub truncate-line">
              <span>
                {party.venue_district} ({getRegionMeta(party.city_code, regions).shortName})
                {party.venue_min_price_vnd && party.venue_min_price_vnd > 0
                  ? ` · ${formatVnd(party.venue_min_price_vnd)}/h`
                  : ''}
              </span>
              {isJoined && party.seat_info && (
                <span className="lfg-seat-inline"> · Máy: {party.seat_info}</span>
              )}
            </div>
          </div>

          <div className="lfg-venue-actions">
            {party.venue_id && (
              <button
                type="button"
                className="btn btn-ghost btn-xs"
                onClick={() => onJumpToVenueOnMap(party.venue_id!)}
              >
                Map
              </button>
            )}
            {party.venue_lat && party.venue_lng && (
              <a
                href={buildGoogleMapsDirectionsUrl(party.venue_lat, party.venue_lng)}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-maps btn-xs"
                title="Chỉ đường tới quán bằng Google Maps"
              >
                <Navigation size={11} />
                Đường đi
                <ExternalLink size={10} />
              </a>
            )}
          </div>
        </div>
      ) : (
        <div className="lfg-compact-online">
          <span>
            Online · {party.mode_label} · <Clock size={11} style={{ display: 'inline' }} /> {party.scheduled_label}
          </span>
          {(party.has_lobby_code || party.lobby_code) && (
            <span className="lfg-secret-pill">
              <Lock size={10} />
              {isJoined && party.lobby_code ? `Mã: ${party.lobby_code}` : 'Có sẵn Mã phòng'}
            </span>
          )}
        </div>
      )}

      {/* Row 4: Avatar Stack + Host IGN + Primary CTA */}
      <div className="lfg-compact-footer">
        <div className="lfg-avatar-summary">
          <div className="lfg-avatar-stack">
            {joinedMembers.slice(0, 3).map((m) => (
              <span
                key={m.user_id}
                className={`avatar-badge tone-${m.avatar_tone} lfg-stack-avatar`}
                title={`${m.display_name} (${m.selected_role})`}
              >
                {m.avatar_initials}
              </span>
            ))}
            {emptyCount > 0 && (
              <span className="lfg-stack-plus">+{emptyCount}</span>
            )}
          </div>

          <div className="lfg-host-ign-mini">
            <span className="lfg-host-line">
              {isHost ? 'Bạn (Host)' : party.host_display_name}
              {isHost && (party.pending_count ?? 0) > 0 && (
                <span className="lfg-pending-dot"> · {party.pending_count} đơn chờ</span>
              )}
            </span>
            {hostIgn ? (
              <button
                type="button"
                className="lfg-copy-ign-inline mono"
                onClick={() => onCopyText(hostIgn, 'tên tài khoản IGN')}
                title={`Sao chép IGN: ${hostIgn}`}
              >
                <span className="truncate-line">{hostIgn}</span>
                <Copy size={10} style={{ flexShrink: 0 }} />
              </button>
            ) : (
              <span className="lfg-host-sub truncate-line">@{party.host_username}</span>
            )}
          </div>
        </div>

        <div className="lfg-footer-actions">
          {isJoined ? (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => onOpenDrawer(party, 'chat')}
            >
              <MessageSquare size={14} />
              Mở Phòng ({party.message_count})
            </button>
          ) : isPending ? (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => onOpenDrawer(party, 'roster')}
            >
              <CheckCircle2 size={14} />
              Chờ duyệt
            </button>
          ) : canJoinOpen ? (
            <>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => onOpenJoinPopover(party)}
              >
                <UserPlus size={14} />
                {party.join_policy === 'approval' ? 'Xin Vào' : 'Vào Team'}
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                title="Xem đội hình & chat hẹn"
                onClick={() => onOpenDrawer(party, 'roster')}
              >
                <MessageSquare size={14} />
                {party.message_count}
              </button>
            </>
          ) : (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => onOpenDrawer(party, 'roster')}
            >
              <MessageSquare size={14} />
              Chi Tiết ({party.message_count})
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

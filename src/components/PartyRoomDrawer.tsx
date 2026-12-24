import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Clock,
  Copy,
  ExternalLink,
  Flame,
  LocateFixed,
  Lock,
  LogOut,
  MapPin,
  MessageSquare,
  Mic,
  Navigation,
  Play,
  Send,
  Share2,
  ShieldCheck,
  Sparkles,
  ThumbsUp,
  UserMinus,
  UserPlus,
  Users,
  X,
  AlertTriangle,
} from 'lucide-react';
import {
  buildGoogleMapsDirectionsUrl,
  formatDistanceMeters,
  getRegionMeta,
  xcoreApi,
} from '../api/client';
import type {
  AdminRegion,
  GamerProfile,
  LfgChatMessage,
  LfgParty,
  LfgReadiness,
} from '../types/xcore';
import { AccountTierBadge, PlatformBadge, VenueVerificationBadge } from './VerifiedBadge';

interface PartyRoomDrawerProps {
  party: LfgParty | null;
  initialTab?: 'roster' | 'chat';
  regions: AdminRegion[];
  currentGamer: GamerProfile | null;
  userCoords: { lat: number; lng: number } | null;
  onClose: () => void;
  onPartyUpdated: (updated?: LfgParty) => Promise<void>;
  onJumpToVenueOnMap: (venueId: string) => void;
  onRequireAuth: (hint: string, mode?: 'login' | 'register') => void;
  onNotify: (msg: string, tone?: 'default' | 'blue-tick' | 'error') => void;
}

const READINESS_META: Record<LfgReadiness, { label: string; className: string }> = {
  idle: { label: 'Chờ phản hồi', className: 'reui-badge-muted' },
  ready: { label: 'Sẵn sàng', className: 'reui-badge-success' },
  on_the_way: { label: 'Đang qua', className: 'reui-badge-warning' },
  arrived_gps: { label: 'Đã tới quán (GPS)', className: 'reui-badge-blue' },
};

const QUICK_REPLIES_OFFLINE = [
  '🛵 Đang qua (~10 phút nữa tới)',
  '📍 Mình đã tới quán rồi!',
  '💻 Anh em ngồi máy dãy nào thế?',
  '🅿️ Gửi xe chỗ nào tiện nhất ạ?',
];

const QUICK_REPLIES_ONLINE = [
  '🎮 Xin mã phòng game nhé!',
  '✅ Đã gửi kết bạn IGN trong game',
  '🎙️ Vào voice nói chuyện luôn nhé',
  '🔥 Sẵn sàng bấm tìm trận!',
];

export function PartyRoomDrawer({
  party,
  initialTab = 'chat',
  regions,
  currentGamer,
  userCoords,
  onClose,
  onPartyUpdated,
  onJumpToVenueOnMap,
  onRequireAuth,
  onNotify,
}: PartyRoomDrawerProps) {
  const [drawerTab, setDrawerTab] = useState<'roster' | 'chat'>(initialTab);
  const [liveParty, setLiveParty] = useState<LfgParty | null>(party);
  const [messages, setMessages] = useState<LfgChatMessage[]>([]);
  const [loadingChat, setLoadingChat] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [sendingChat, setSendingChat] = useState(false);

  // Join inline state when viewer is not yet a member
  const [selectedRole, setSelectedRole] = useState('Flex');
  const [joinNote, setJoinNote] = useState('');
  const [quickIgn, setQuickIgn] = useState('');
  const [joining, setJoining] = useState(false);

  // Host quick edit secret/seat strip
  const [editingSecret, setEditingSecret] = useState(false);
  const [secretInput, setSecretInput] = useState('');
  const [voiceInput, setVoiceInput] = useState('');
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [gpsCheckinHintVenueId, setGpsCheckinHintVenueId] = useState<string | null>(null);

  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const lastMsgTsRef = useRef<string | undefined>(undefined);

  useEffect(() => {
    setDrawerTab(initialTab);
  }, [initialTab, party?.id]);

  useEffect(() => {
    setLiveParty(party);
    if (party) {
      setSecretInput(party.is_offline_lan ? party.seat_info || '' : party.lobby_code || '');
      setVoiceInput(party.voice_link || '');
      const roles = party.roles_needed?.length
        ? party.roles_needed
        : party.game_roles_available || ['Flex'];
      setSelectedRole(party.my_membership?.selected_role || roles[0] || 'Flex');
      setGpsCheckinHintVenueId(null);
      setEditingSecret(false);
      lastMsgTsRef.current = undefined;
    } else {
      setMessages([]);
    }
  }, [party?.id]);

  useEffect(() => {
    if (party && liveParty?.id === party.id) {
      setLiveParty(party);
    }
  }, [party, liveParty?.id]);

  const refreshSingleParty = useCallback(async () => {
    if (!liveParty?.id) return;
    try {
      const res = await xcoreApi.getLfgParty(liveParty.id, userCoords);
      setLiveParty(res.party);
    } catch {
      // ignore transient polling failure
    }
  }, [liveParty?.id, userCoords]);

  const fetchChatIncremental = useCallback(
    async (fullReload = false) => {
      if (!liveParty?.id) return;
      if (fullReload) setLoadingChat(true);
      try {
        const res = await xcoreApi.getLfgMessages(
          liveParty.id,
          fullReload ? undefined : lastMsgTsRef.current
        );
        if (fullReload) {
          setMessages(res.messages);
        } else if (res.messages.length > 0) {
          setMessages((prev) => {
            const seen = new Set(prev.map((m) => m.id));
            const additions = res.messages.filter((m) => !seen.has(m.id));
            return additions.length > 0 ? [...prev, ...additions] : prev;
          });
        }
        if (res.messages.length > 0) {
          lastMsgTsRef.current = res.messages[res.messages.length - 1].created_at;
        }
      } catch {
        if (fullReload) setMessages([]);
      } finally {
        if (fullReload) setLoadingChat(false);
      }
    },
    [liveParty?.id]
  );

  // Initial chat load + smart 4s auto-polling while drawer is open
  useEffect(() => {
    if (!liveParty?.id) return;
    void fetchChatIncremental(true);

    const timer = setInterval(() => {
      void fetchChatIncremental(false);
      void refreshSingleParty();
    }, 4500);

    return () => clearInterval(timer);
  }, [liveParty?.id, fetchChatIncremental, refreshSingleParty]);

  useEffect(() => {
    if (drawerTab === 'chat' && chatEndRef.current) {
      chatEndRef.current.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [messages.length, drawerTab]);

  const activeParty = liveParty;

  const hasLinkedCurrentGame = useMemo(() => {
    if (!currentGamer || !activeParty) return true;
    return (currentGamer.linked_accounts || []).some(
      (a) => a.game_slug === activeParty.game_slug
    );
  }, [currentGamer, activeParty]);

  if (!activeParty) return null;

  const joinedMembers = activeParty.members || [];
  const pendingRequests = activeParty.pending_requests || [];
  const emptyCount = Math.max(0, activeParty.max_slots - joinedMembers.length);

  const isHost = Boolean(currentGamer && activeParty.host_id === currentGamer.id);
  const myMembership = activeParty.my_membership;
  const isJoined = Boolean(
    currentGamer &&
      (myMembership?.member_status === 'joined' ||
        joinedMembers.some((m) => m.user_id === currentGamer.id))
  );
  const isPending = Boolean(currentGamer && myMembership?.member_status === 'pending');

  const allRoleChoices = Array.from(
    new Set([
      ...(activeParty.roles_needed || []),
      ...(activeParty.game_roles_available || []),
      'Flex',
    ])
  ).slice(0, 8);

  const copyText = (text: string, label: string) => {
    navigator.clipboard?.writeText(text);
    onNotify(`Đã sao chép ${label}!`);
  };

  const handleCopyAllIgns = () => {
    const igns = joinedMembers
      .map((m) =>
        m.ign_for_game
          ? `${m.display_name} (${m.selected_role}): ${m.ign_for_game}`
          : `${m.display_name} (${m.selected_role}): @${m.username}`
      )
      .join('\n');
    navigator.clipboard?.writeText(igns);
    onNotify('Đã sao chép toàn bộ danh sách IGN đội hình!');
  };

  const handleShareParty = () => {
    const shareUrl = `${window.location.origin}/?tab=lfg&party=${activeParty.id}`;
    const whereText =
      activeParty.is_offline_lan && activeParty.venue_name
        ? `tại ${activeParty.venue_name}`
        : 'Online';
    const inviteMsg = `[Xcore] Lập team ${activeParty.game_short_name} (${joinedMembers.length}/${activeParty.max_slots}) ${whereText} · ${activeParty.scheduled_label}. Xem đội hình & nhận slot tại: ${shareUrl}`;
    navigator.clipboard?.writeText(inviteMsg);
    onNotify('Đã sao chép link mời kèo kèm thông tin gửi Zalo/Messenger/Discord!', 'blue-tick');
  };

  const sendMessageContent = async (
    text: string,
    messageType: 'text' | 'quick_reply' = 'text'
  ) => {
    if (!text.trim()) return;
    if (!currentGamer) {
      onRequireAuth('Vui lòng đăng nhập để trò chuyện trong phòng LFG!');
      return;
    }
    setSendingChat(true);
    try {
      await xcoreApi.sendLfgMessage(activeParty.id, {
        userId: currentGamer.id,
        content: text.trim(),
        messageType,
      });
      if (messageType === 'text') setChatInput('');
      await fetchChatIncremental(false);
      await onPartyUpdated();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Không gửi được tin nhắn.', 'error');
    } finally {
      setSendingChat(false);
    }
  };

  const handleJoinOrChangeRole = async (confirmOverlap = false) => {
    if (!currentGamer) {
      onRequireAuth('Đăng nhập hoặc đăng ký nhanh để vào phòng LFG!');
      return;
    }
    setJoining(true);
    try {
      const res = await xcoreApi.joinLfgParty(activeParty.id, {
        userId: currentGamer.id,
        selectedRole,
        joinNote: joinNote.trim() || undefined,
        quickIgn: !hasLinkedCurrentGame && quickIgn.trim() ? quickIgn.trim() : undefined,
        confirmOverlap,
      });
      await refreshSingleParty();
      await fetchChatIncremental(false);
      await onPartyUpdated();
      if (res.pendingApproval) {
        onNotify('Đã gửi đơn xin vào phòng! Chờ chủ phòng duyệt nhé.', 'blue-tick');
      } else if (res.roleUpdated) {
        onNotify(`Đã đổi vị trí sang "${selectedRole}"!`);
      } else {
        onNotify(
          res.linkedQuickAccount
            ? `Đã lưu IGN vào Hồ sơ & vào phòng với vị trí ${selectedRole}!`
            : `Đã vào phòng với vị trí ${selectedRole}!`,
          'blue-tick'
        );
      }
      setQuickIgn('');
      setJoinNote('');
    } catch (err: unknown) {
      const apiErr = err as { errorCode?: string; message?: string };
      if (apiErr?.errorCode === 'TIME_CONFLICT') {
        const ok = window.confirm(
          `${apiErr.message}\n\nBạn vẫn muốn tham gia kèo này chứ?`
        );
        if (ok) {
          await handleJoinOrChangeRole(true);
          return;
        }
      } else {
        onNotify(
          err instanceof Error ? err.message : 'Không thể tham gia phòng.',
          'error'
        );
      }
    } finally {
      setJoining(false);
    }
  };

  const handleLeaveParty = async () => {
    if (!currentGamer) return;
    setBusyAction('leave');
    try {
      await xcoreApi.leaveLfgParty(activeParty.id, currentGamer.id);
      await onPartyUpdated();
      onNotify(isPending ? 'Đã rút đơn xin vào phòng.' : 'Bạn đã rời khỏi phòng kèo.');
      onClose();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Không thể rời phòng.', 'error');
    } finally {
      setBusyAction(null);
    }
  };

  const handleManageMember = async (
    targetUserId: string,
    action: 'approve' | 'reject' | 'kick'
  ) => {
    setBusyAction(`${action}-${targetUserId}`);
    try {
      await xcoreApi.manageLfgMember(activeParty.id, targetUserId, action);
      await refreshSingleParty();
      await fetchChatIncremental(false);
      await onPartyUpdated();
      onNotify(
        action === 'approve'
          ? 'Đã duyệt đồng đội vào team!'
          : action === 'reject'
            ? 'Đã từ chối đơn xin vào.'
            : 'Đã mời thành viên khỏi phòng.'
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Lỗi thao tác thành viên.', 'error');
    } finally {
      setBusyAction(null);
    }
  };

  const handleUpdatePartyField = async (
    payload: Parameters<typeof xcoreApi.updateLfgParty>[1],
    successMsg: string
  ) => {
    setBusyAction('update-party');
    try {
      await xcoreApi.updateLfgParty(activeParty.id, payload);
      await refreshSingleParty();
      await fetchChatIncremental(false);
      await onPartyUpdated();
      setEditingSecret(false);
      onNotify(successMsg, 'blue-tick');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Không thể cập nhật phòng.', 'error');
    } finally {
      setBusyAction(null);
    }
  };

  const handleReadinessChange = async (readiness: LfgReadiness) => {
    if (!currentGamer) return;
    setBusyAction(`ready-${readiness}`);
    try {
      let coordsToSend = userCoords;
      if (readiness === 'arrived_gps' && navigator.geolocation) {
        coordsToSend = await new Promise<{ lat: number; lng: number } | null>((resolve) => {
          navigator.geolocation.getCurrentPosition(
            (pos) =>
              resolve({
                lat: Number(pos.coords.latitude.toFixed(6)),
                lng: Number(pos.coords.longitude.toFixed(6)),
              }),
            () => resolve(userCoords),
            { enableHighAccuracy: true, timeout: 6000 }
          );
        });
      }

      const res = await xcoreApi.updateLfgReadiness(activeParty.id, {
        readiness,
        ...(coordsToSend ? { lat: coordsToSend.lat, lng: coordsToSend.lng } : {}),
      });
      await refreshSingleParty();
      await fetchChatIncremental(false);
      await onPartyUpdated();

      if (readiness === 'arrived_gps') {
        if (res.canVerifyVenue && activeParty.venue_id) {
          setGpsCheckinHintVenueId(activeParty.venue_id);
        }
        onNotify(
          `Điểm danh GPS thành công (cách quán ${Math.round(res.distanceMeters ?? 0)}m)!`,
          'blue-tick'
        );
      } else {
        onNotify(`Đã cập nhật trạng thái: ${READINESS_META[readiness].label}`);
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Không cập nhật được trạng thái.', 'error');
    } finally {
      setBusyAction(null);
    }
  };

  const handleCommend = async (
    targetUserId: string,
    ratingType: 'commend' | 'no_show'
  ) => {
    setBusyAction(`commend-${targetUserId}`);
    try {
      await xcoreApi.commendLfgTeammate(activeParty.id, { targetUserId, ratingType });
      await refreshSingleParty();
      await onPartyUpdated();
      onNotify(
        ratingType === 'commend'
          ? 'Đã gửi đánh giá đồng đội uy tín!'
          : 'Đã ghi nhận phản ánh bùng kèo.',
        ratingType === 'commend' ? 'blue-tick' : 'default'
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Không gửi được đánh giá.', 'error');
    } finally {
      setBusyAction(null);
    }
  };

  const canFeedbackParty = ['in_progress', 'completed', 'ready_check'].includes(
    activeParty.status
  );
  const quickReplies = activeParty.is_offline_lan
    ? QUICK_REPLIES_OFFLINE
    : QUICK_REPLIES_ONLINE;

  return (
    <div
      className="modal-backdrop party-drawer-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={`Phòng kèo ${activeParty.title}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside className="party-room-drawer">
        {/* Drawer Header */}
        <div className="party-drawer-header">
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
              <PlatformBadge platform={activeParty.game_platform} />
              <strong style={{ fontSize: '0.82rem', color: 'var(--reui-primary)' }}>
                {activeParty.game_name}
              </strong>
              <span className="meta-chip">
                <Clock size={11} style={{ display: 'inline', marginRight: 3 }} />
                {activeParty.scheduled_label}
              </span>
              {activeParty.status === 'ready_check' && (
                <span className="lfg-status-pill reui-badge-blue">Đang Ready Check</span>
              )}
              {activeParty.status === 'in_progress' && (
                <span className="lfg-status-pill reui-badge-success">Đang chiến</span>
              )}
              {activeParty.status === 'completed' && (
                <span className="lfg-status-pill reui-badge-muted">Đã hoàn thành</span>
              )}
              {activeParty.status === 'cancelled' && (
                <span className="lfg-status-pill reui-badge-danger">Đã hủy</span>
              )}
            </div>
            <h2 className="party-drawer-title">{activeParty.title}</h2>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexShrink: 0 }}>
            <button
              type="button"
              id="btn-share-lfg-party"
              className="btn btn-secondary btn-sm"
              title="Sao chép link mời bạn bè"
              onClick={handleShareParty}
            >
              <Share2 size={14} />
              Mời bạn
            </button>
            <button
              type="button"
              id="btn-close-party-drawer"
              className="btn btn-ghost btn-sm"
              aria-label="Đóng phòng kèo"
              onClick={onClose}
            >
              <X size={17} />
            </button>
          </div>
        </div>

        {/* Pinned Venue / Secret Lobby Strip */}
        <div className="party-pinned-strip">
          {activeParty.is_offline_lan && activeParty.venue_name ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                <div style={{ minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
                    <MapPin size={13} color="var(--reui-blue)" />
                    <strong style={{ fontSize: '0.84rem' }}>{activeParty.venue_name}</strong>
                    {activeParty.venue_verification_status && (
                      <VenueVerificationBadge status={activeParty.venue_verification_status} compact />
                    )}
                    {activeParty.distance_meters !== null && activeParty.distance_meters !== undefined && (
                      <span className="distance-pill mono">
                        Cách {formatDistanceMeters(activeParty.distance_meters)}
                      </span>
                    )}
                  </div>
                  <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>
                    {activeParty.venue_address || activeParty.venue_district} (
                    {getRegionMeta(activeParty.city_code, regions).shortName})
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
                  {activeParty.venue_id && (
                    <button
                      type="button"
                      className="btn btn-ghost btn-xs"
                      onClick={() => onJumpToVenueOnMap(activeParty.venue_id!)}
                    >
                      CyberMap
                    </button>
                  )}
                  {activeParty.venue_lat && activeParty.venue_lng && (
                    <a
                      href={buildGoogleMapsDirectionsUrl(activeParty.venue_lat, activeParty.venue_lng)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-maps btn-xs"
                    >
                      <Navigation size={11} />
                      Chỉ đường
                      <ExternalLink size={10} />
                    </a>
                  )}
                </div>
              </div>

              {/* Seat Info (visible only to joined members) */}
              {isJoined ? (
                <div className="party-secret-row">
                  <span style={{ fontSize: '0.76rem', color: 'var(--text-secondary)' }}>
                    💻 Vị trí máy:{' '}
                    <strong style={{ color: 'var(--reui-fg)' }}>
                      {activeParty.seat_info || 'Chưa ghim số máy'}
                    </strong>
                  </span>
                  {isHost && (
                    <button
                      type="button"
                      className="btn btn-ghost btn-xs"
                      onClick={() => setEditingSecret((v) => !v)}
                    >
                      {editingSecret ? 'Đóng' : 'Sửa số máy'}
                    </button>
                  )}
                </div>
              ) : (
                <div className="party-secret-locked">
                  <Lock size={12} />
                  Vào phòng để xem số máy đang ngồi &amp; check-in điểm danh với đồng đội.
                </div>
              )}
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
              {isJoined ? (
                <div className="party-secret-row" style={{ flexWrap: 'wrap', gap: '0.45rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                    <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                      🎮 Mã phòng:{' '}
                      <strong className="mono" style={{ color: 'var(--reui-primary)' }}>
                        {activeParty.lobby_code || 'Chưa đặt'}
                      </strong>
                    </span>
                    {activeParty.lobby_code && (
                      <button
                        type="button"
                        className="btn btn-secondary btn-xs"
                        onClick={() => copyText(activeParty.lobby_code!, 'mã phòng')}
                      >
                        <Copy size={11} />
                        Copy mã
                      </button>
                    )}
                    {activeParty.voice_link && (
                      <a
                        href={activeParty.voice_link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn btn-maps btn-xs"
                      >
                        <Mic size={11} />
                        Vào Voice
                        <ExternalLink size={10} />
                      </a>
                    )}
                  </div>
                  {isHost && (
                    <button
                      type="button"
                      className="btn btn-ghost btn-xs"
                      onClick={() => setEditingSecret((v) => !v)}
                    >
                      {editingSecret ? 'Đóng' : 'Đặt / Đổi mã phòng'}
                    </button>
                  )}
                </div>
              ) : (
                <div className="party-secret-locked">
                  <Lock size={12} />
                  Mã phòng game &amp; Link Voice Discord được bảo mật — chỉ hiển thị cho thành viên đã vào team.
                </div>
              )}
            </div>
          )}

          {/* Host Inline Editor for Seat / Lobby Code */}
          {isHost && editingSecret && (
            <div className="party-host-secret-editor">
              <input
                type="text"
                className="input-control"
                style={{ flex: 1, minWidth: 160 }}
                placeholder={
                  activeParty.is_offline_lan
                    ? 'Nhập dãy máy / bàn ngồi (VD: Dãy B12–B16)...'
                    : 'Nhập Mã phòng game (VD: VAL-8821)...'
                }
                value={secretInput}
                onChange={(e) => setSecretInput(e.target.value)}
              />
              {!activeParty.is_offline_lan && (
                <input
                  type="text"
                  className="input-control"
                  style={{ flex: 1, minWidth: 160 }}
                  placeholder="Link Voice Discord (tùy chọn)"
                  value={voiceInput}
                  onChange={(e) => setVoiceInput(e.target.value)}
                />
              )}
              <button
                type="button"
                className="btn btn-primary btn-xs"
                disabled={busyAction === 'update-party'}
                onClick={() =>
                  handleUpdatePartyField(
                    activeParty.is_offline_lan
                      ? { seatInfo: secretInput }
                      : { lobbyCode: secretInput, voiceLink: voiceInput },
                    'Đã cập nhật & thông báo cho cả đội!'
                  )
                }
              >
                Lưu &amp; Báo team
              </button>
            </div>
          )}

          {gpsCheckinHintVenueId && (
            <div className="gps-badge-ok" style={{ justifyContent: 'space-between', marginTop: 4 }}>
              <span>Bạn vừa điểm danh tới quán! Góp 1 tích xanh Tích Xanh CyberMap chứ?</span>
              <button
                type="button"
                className="btn btn-primary btn-xs"
                onClick={() => onJumpToVenueOnMap(gpsCheckinHintVenueId)}
              >
                Xác nhận quán ngay
              </button>
            </div>
          )}
        </div>

        {/* Host Lifecycle Control Bar */}
        {isHost && !['completed', 'cancelled', 'expired'].includes(activeParty.status) && (
          <div className="party-host-toolbar">
            <span style={{ fontSize: '0.73rem', color: 'var(--text-muted)', fontWeight: 600 }}>
              Điều phối kèo:
            </span>
            <button
              type="button"
              className="btn btn-secondary btn-xs"
              disabled={busyAction === 'update-party' || activeParty.status === 'ready_check'}
              onClick={() =>
                handleUpdatePartyField(
                  { status: 'ready_check' },
                  'Đã bật Ready Check điểm danh toàn đội!'
                )
              }
            >
              <Flame size={12} />
              Ready Check
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-xs"
              disabled={busyAction === 'update-party' || activeParty.status === 'in_progress'}
              onClick={() =>
                handleUpdatePartyField({ status: 'in_progress' }, 'Đội hình đang vào trận!')
              }
            >
              <Play size={12} />
              Đang chiến
            </button>
            <button
              type="button"
              className="btn btn-primary btn-xs"
              disabled={busyAction === 'update-party'}
              onClick={() =>
                handleUpdatePartyField(
                  { status: 'completed' },
                  'Đã chốt hoàn thành kèo! Các thành viên được cộng +1 kèo uy tín.'
                )
              }
            >
              <Check size={12} />
              Hoàn thành kèo
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-xs"
              style={{ marginLeft: 'auto', color: 'var(--reui-danger)' }}
              disabled={busyAction === 'update-party'}
              onClick={() =>
                handleUpdatePartyField({ status: 'cancelled' }, 'Đã hủy phòng hẹn kèo.')
              }
            >
              Hủy phòng
            </button>
          </div>
        )}

        {/* Drawer Sub-tabs */}
        <div className="sheet-tab-bar" role="tablist">
          <button
            type="button"
            role="tab"
            id="drawer-tab-roster"
            aria-selected={drawerTab === 'roster'}
            className={`sheet-tab-btn ${drawerTab === 'roster' ? 'active' : ''}`}
            onClick={() => setDrawerTab('roster')}
          >
            <Users size={13} style={{ display: 'inline', marginRight: 5 }} />
            Đội hình ({joinedMembers.length}/{activeParty.max_slots})
            {isHost && pendingRequests.length > 0 && (
              <span className="lfg-pending-pill">{pendingRequests.length} chờ</span>
            )}
          </button>
          <button
            type="button"
            role="tab"
            id="drawer-tab-chat"
            aria-selected={drawerTab === 'chat'}
            className={`sheet-tab-btn ${drawerTab === 'chat' ? 'active' : ''}`}
            onClick={() => setDrawerTab('chat')}
          >
            <MessageSquare size={13} style={{ display: 'inline', marginRight: 5 }} />
            Chat Hẹn ({messages.length || activeParty.message_count})
          </button>
        </div>

        {/* Tab 1: Roster, Readiness, Approvals & Join/Leave Controls */}
        {drawerTab === 'roster' ? (
          <div className="party-drawer-scroll">
            {activeParty.note && (
              <div className="info-box-subtle" style={{ fontSize: '0.8rem' }}>
                {activeParty.note}
              </div>
            )}

            {/* Viewer Readiness Bar (when joined) OR Join Box (when not joined) */}
            {isJoined ? (
              <div className="party-my-status-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <strong style={{ fontSize: '0.8rem' }}>Trạng thái của bạn</strong>
                  <button
                    type="button"
                    id="btn-leave-lfg-party"
                    className="btn btn-ghost btn-xs"
                    style={{ color: 'var(--reui-danger)' }}
                    disabled={busyAction === 'leave'}
                    onClick={handleLeaveParty}
                  >
                    <LogOut size={12} />
                    Rời phòng
                  </button>
                </div>

                <div className="chip-toggle-grid" style={{ marginTop: 6 }}>
                  <button
                    type="button"
                    className={`chip-toggle ${myMembership?.readiness === 'ready' ? 'active' : ''}`}
                    disabled={busyAction !== null}
                    onClick={() => handleReadinessChange('ready')}
                  >
                    🟢 Sẵn sàng
                  </button>
                  <button
                    type="button"
                    className={`chip-toggle ${myMembership?.readiness === 'on_the_way' ? 'active' : ''}`}
                    disabled={busyAction !== null}
                    onClick={() => handleReadinessChange('on_the_way')}
                  >
                    🛵 Đang di chuyển
                  </button>
                  {activeParty.is_offline_lan && activeParty.venue_id && (
                    <button
                      type="button"
                      id="btn-lfg-arrived-gps"
                      className={`chip-toggle ${myMembership?.readiness === 'arrived_gps' ? 'active' : ''}`}
                      disabled={busyAction !== null}
                      onClick={() => handleReadinessChange('arrived_gps')}
                    >
                      <LocateFixed size={11} style={{ display: 'inline', marginRight: 3 }} />
                      Đã tới quán (GPS ≤ 200m)
                    </button>
                  )}
                </div>

                {/* Quick Role Switcher */}
                <div style={{ marginTop: 8, display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                  <span style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>Đổi vị trí:</span>
                  {allRoleChoices.slice(0, 5).map((r) => (
                    <button
                      key={r}
                      type="button"
                      className={`chip-toggle ${myMembership?.selected_role === r ? 'active' : ''}`}
                      style={{ padding: '0.18rem 0.5rem', fontSize: '0.7rem' }}
                      onClick={() => {
                        setSelectedRole(r);
                        void xcoreApi
                          .joinLfgParty(activeParty.id, {
                            userId: currentGamer!.id,
                            selectedRole: r,
                          })
                          .then(async () => {
                            await refreshSingleParty();
                            await fetchChatIncremental(false);
                            onNotify(`Đã đổi vị trí sang ${r}!`);
                          });
                      }}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>
            ) : isPending ? (
              <div className="party-my-status-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
                  <span style={{ fontSize: '0.82rem' }}>
                    ⏳ Đã gửi đơn xin vị trí <strong>{myMembership?.selected_role}</strong>. Đang chờ chủ phòng duyệt.
                  </span>
                  <button
                    type="button"
                    className="btn btn-ghost btn-xs"
                    style={{ color: 'var(--reui-danger)' }}
                    onClick={handleLeaveParty}
                  >
                    Rút đơn
                  </button>
                </div>
              </div>
            ) : ['open', 'ready_check'].includes(activeParty.status) && emptyCount > 0 ? (
              <div className="party-join-inline-card">
                <strong style={{ fontSize: '0.84rem' }}>
                  <UserPlus size={14} style={{ display: 'inline', marginRight: 5 }} />
                  {activeParty.join_policy === 'approval'
                    ? 'Gửi đơn xin vào đội hình'
                    : 'Chọn vị trí để vào đội hình ngay'}
                </strong>

                <div className="chip-toggle-grid" style={{ marginTop: 6 }}>
                  {allRoleChoices.map((r) => (
                    <button
                      key={r}
                      type="button"
                      className={`chip-toggle ${selectedRole === r ? 'active' : ''}`}
                      onClick={() => setSelectedRole(r)}
                    >
                      {r}
                    </button>
                  ))}
                </div>

                {!hasLinkedCurrentGame && currentGamer && (
                  <input
                    type="text"
                    className="input-control"
                    style={{ marginTop: 8 }}
                    placeholder={`Gắn nhanh IGN ${activeParty.game_short_name} của bạn (lưu vào Hồ sơ)`}
                    value={quickIgn}
                    onChange={(e) => setQuickIgn(e.target.value)}
                  />
                )}

                <div style={{ display: 'flex', gap: '0.45rem', marginTop: 8 }}>
                  <input
                    type="text"
                    className="input-control"
                    style={{ flex: 1 }}
                    placeholder="Lời nhắn ngắn cho chủ phòng (tùy chọn)..."
                    value={joinNote}
                    onChange={(e) => setJoinNote(e.target.value)}
                  />
                  <button
                    type="button"
                    id="btn-drawer-join-party"
                    className="btn btn-primary btn-sm"
                    disabled={joining}
                    onClick={() => handleJoinOrChangeRole(false)}
                  >
                    {joining
                      ? 'Đang xử lý...'
                      : activeParty.join_policy === 'approval'
                        ? 'Gửi đơn'
                        : 'Vào ngay'}
                  </button>
                </div>
              </div>
            ) : null}

            {/* Host Pending Approval Queue */}
            {isHost && pendingRequests.length > 0 && (
              <div className="party-approval-queue">
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.82rem', fontWeight: 700 }}>
                  <ShieldCheck size={14} color="var(--reui-amber)" />
                  Đơn xin vào phòng ({pendingRequests.length})
                </div>
                {pendingRequests.map((req) => (
                  <div key={req.user_id} className="party-approval-row">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', minWidth: 0, flex: 1 }}>
                      <span className={`avatar-badge tone-${req.avatar_tone}`}>
                        {req.avatar_initials}
                      </span>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: '0.82rem' }}>
                          <strong>{req.display_name}</strong>{' '}
                          <span className="meta-chip" style={{ fontSize: '0.68rem' }}>
                            Xin: {req.selected_role}
                          </span>
                          <span className="meta-chip" style={{ fontSize: '0.68rem', marginLeft: 4 }}>
                            Uy tín {req.lfg_trust_pct ?? 100}%
                          </span>
                        </div>
                        <div style={{ fontSize: '0.73rem', color: 'var(--text-secondary)' }}>
                          {req.ign_for_game ? (
                            <span className="mono" style={{ color: 'var(--reui-blue)' }}>
                              {req.ign_for_game} {req.rank_for_game ? `· ${req.rank_for_game}` : ''}
                            </span>
                          ) : (
                            <span>@{req.username}</span>
                          )}
                          {req.join_note ? ` — "${req.join_note}"` : ''}
                        </div>
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: '0.35rem' }}>
                      <button
                        type="button"
                        className="btn btn-primary btn-xs"
                        disabled={busyAction !== null}
                        onClick={() => handleManageMember(req.user_id, 'approve')}
                      >
                        Duyệt
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-xs"
                        disabled={busyAction !== null}
                        onClick={() => handleManageMember(req.user_id, 'reject')}
                      >
                        Từ chối
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Joined Roster Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                Thành viên đội hình ({joinedMembers.length}/{activeParty.max_slots})
              </strong>
              <button
                type="button"
                className="btn btn-ghost btn-xs"
                onClick={handleCopyAllIgns}
              >
                <Copy size={12} />
                Copy toàn bộ IGN
              </button>
            </div>

            {/* Member Rows */}
            <div className="lfg-slots-row">
              {joinedMembers.map((m) => {
                const readiness = m.readiness || 'idle';
                const rMeta = READINESS_META[readiness];
                const myFeedback = activeParty.my_feedback_targets?.find(
                  (f) => f.target_user_id === m.user_id
                );

                return (
                  <div key={m.user_id} className="party-roster-item">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', minWidth: 0, flex: 1 }}>
                      <span className={`avatar-badge tone-${m.avatar_tone}`}>
                        {m.avatar_initials}
                      </span>
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
                          <strong style={{ fontSize: '0.84rem' }}>{m.display_name}</strong>
                          {m.user_id === activeParty.host_id && (
                            <span className="lfg-status-pill reui-badge-warning">Host</span>
                          )}
                          <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                            ({m.selected_role})
                          </span>
                          <span className={`lfg-status-pill ${rMeta.className}`}>
                            {rMeta.label}
                          </span>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap', marginTop: 2 }}>
                          {m.ign_for_game ? (
                            <>
                              <span className="mono" style={{ fontSize: '0.76rem', color: 'var(--reui-blue)' }}>
                                {m.ign_for_game}
                              </span>
                              {m.rank_for_game && (
                                <span style={{ fontSize: '0.73rem', color: 'var(--text-secondary)' }}>
                                  · {m.rank_for_game}
                                </span>
                              )}
                              {m.verification_tier && (
                                <AccountTierBadge tier={m.verification_tier} />
                              )}
                            </>
                          ) : (
                            <span style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>
                              @{m.username} (chưa gắn IGN {activeParty.game_short_name})
                            </span>
                          )}
                          <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                            · Uy tín {m.lfg_trust_pct ?? 100}%
                          </span>
                        </div>
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', flexShrink: 0 }}>
                      {m.ign_for_game && (
                        <button
                          type="button"
                          className="btn btn-ghost btn-xs"
                          title="Copy IGN"
                          onClick={() => copyText(m.ign_for_game!, 'IGN')}
                        >
                          <Copy size={12} />
                        </button>
                      )}

                      {isJoined &&
                        canFeedbackParty &&
                        currentGamer &&
                        m.user_id !== currentGamer.id && (
                          <>
                            <button
                              type="button"
                              className={`btn btn-xs ${
                                myFeedback?.rating_type === 'commend'
                                  ? 'btn-primary'
                                  : 'btn-ghost'
                              }`}
                              title="Đánh giá đồng đội uy tín"
                              onClick={() => handleCommend(m.user_id, 'commend')}
                            >
                              <ThumbsUp size={12} />
                            </button>
                            <button
                              type="button"
                              className={`btn btn-xs ${
                                myFeedback?.rating_type === 'no_show'
                                  ? 'btn-danger'
                                  : 'btn-ghost'
                              }`}
                              title="Báo cáo bùng kèo (no-show)"
                              onClick={() => handleCommend(m.user_id, 'no_show')}
                            >
                              <AlertTriangle size={12} />
                            </button>
                          </>
                        )}

                      {isHost && m.user_id !== activeParty.host_id && (
                        <button
                          type="button"
                          className="btn btn-ghost btn-xs"
                          style={{ color: 'var(--reui-danger)' }}
                          title="Mời thành viên khỏi phòng"
                          onClick={() => handleManageMember(m.user_id, 'kick')}
                        >
                          <UserMinus size={12} />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}

              {Array.from({ length: emptyCount }).map((_, idx) => (
                <div key={idx} className="lfg-empty-slot">
                  <span>
                    Slot trống · Cần: {activeParty.roles_needed[idx] || 'Mọi vị trí (Flex)'}
                  </span>
                  <span className="mono">Đang tìm</span>
                </div>
              ))}
            </div>
          </div>
        ) : (
          /* Tab 2: Live Auto-Polling Huddle Chat + Quick-Reply Chips */
          <div className="party-chat-shell">
            <div className="party-chat-messages">
              {loadingChat && messages.length === 0 ? (
                <p style={{ color: 'var(--text-muted)', fontSize: '0.82rem' }}>
                  Đang tải phòng chat...
                </p>
              ) : messages.length === 0 ? (
                <p style={{ color: 'var(--text-muted)', fontSize: '0.82rem' }}>
                  Chưa có tin nhắn nào. Hãy nhắn hoặc bấm trả lời nhanh bên dưới!
                </p>
              ) : (
                messages.map((msg) => {
                  const isSystem =
                    msg.message_type === 'system' || msg.message_type === 'seat_update';
                  if (isSystem) {
                    return (
                      <div
                        key={msg.id}
                        className={`party-chat-system ${
                          msg.message_type === 'seat_update' ? 'highlight' : ''
                        }`}
                      >
                        <Sparkles size={11} style={{ flexShrink: 0 }} />
                        <span>{msg.content}</span>
                      </div>
                    );
                  }
                  const isMine = Boolean(currentGamer && msg.user_id === currentGamer.id);
                  return (
                    <div
                      key={msg.id}
                      className={`party-chat-bubble-row ${isMine ? 'mine' : ''}`}
                    >
                      {!isMine && (
                        <span
                          className={`avatar-badge tone-${msg.avatar_tone}`}
                          style={{ width: 28, height: 28, fontSize: '0.7rem' }}
                        >
                          {msg.avatar_initials}
                        </span>
                      )}
                      <div className={`party-chat-bubble ${isMine ? 'mine' : ''}`}>
                        {!isMine && (
                          <div className="party-chat-sender">
                            <strong>{msg.display_name}</strong>{' '}
                            <span>@{msg.username}</span>
                          </div>
                        )}
                        <p>{msg.content}</p>
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={chatEndRef} />
            </div>

            {isJoined ? (
              <div className="party-chat-composer">
                <div className="chip-scroll-row" style={{ paddingBottom: 4 }}>
                  {quickReplies.map((qr) => (
                    <button
                      key={qr}
                      type="button"
                      className="filter-chip"
                      style={{ fontSize: '0.71rem', padding: '0.24rem 0.55rem' }}
                      disabled={sendingChat}
                      onClick={() => sendMessageContent(qr, 'quick_reply')}
                    >
                      {qr}
                    </button>
                  ))}
                </div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void sendMessageContent(chatInput, 'text');
                  }}
                  style={{ display: 'flex', gap: '0.45rem' }}
                >
                  <input
                    id="party-chat-input"
                    type="text"
                    className="input-control"
                    style={{ flex: 1 }}
                    placeholder={
                      activeParty.is_offline_lan
                        ? 'Nhắn số máy, giờ tới quán, hoặc chỗ gửi xe...'
                        : 'Nhắn hỏi mã phòng, mời vào sảnh game...'
                    }
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                  />
                  <button
                    type="submit"
                    id="btn-send-party-chat"
                    className="btn btn-primary"
                    disabled={sendingChat || !chatInput.trim()}
                  >
                    <Send size={15} />
                    Gửi
                  </button>
                </form>
              </div>
            ) : (
              <div className="party-chat-locked-bar">
                <span>
                  {isPending
                    ? 'Đang chờ chủ phòng duyệt để mở khóa Chat & Mã phòng.'
                    : 'Xin vào team để trò chuyện, xem Mã phòng & Số máy đang ngồi.'}
                </span>
                {!isPending && ['open', 'ready_check'].includes(activeParty.status) && (
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => setDrawerTab('roster')}
                  >
                    Chọn Role &amp; Vào ngay
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </aside>
    </div>
  );
}

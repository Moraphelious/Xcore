import { CheckCircle2, Clock, Crown, ShieldCheck, Smartphone, Monitor } from 'lucide-react';
import type {
  AccountVerificationTier,
  VerificationStatus,
} from '../types/xcore';

export function VenueVerificationBadge({
  status,
  compact = false,
  gpsCount,
  minGpsRequired = 2,
}: {
  status: VerificationStatus;
  compact?: boolean;
  gpsCount?: number;
  minGpsRequired?: number;
}) {
  if (status === 'official_partner') {
    return (
      <span
        className="v-badge v-badge-gold"
        title="Official Partner — Phòng máy chính chủ đã xác thực giấy phép & cấu hình"
      >
        <Crown size={13} strokeWidth={2.4} />
        {!compact && 'Tích Vàng Chính Chủ'}
      </span>
    );
  }

  if (status === 'community_verified') {
    return (
      <span
        className="v-badge v-badge-blue"
        title="Tích Xanh Cộng Đồng — Đã đủ điểm tin cậy và tối thiểu 2 lượt GPS Check-in thực tế tại quán"
      >
        <CheckCircle2 size={13} strokeWidth={2.5} />
        {!compact && 'Tích Xanh Cộng Đồng'}
      </span>
    );
  }

  return (
    <span
      className="v-badge v-badge-pending"
      title="Địa điểm mới do game thủ đóng góp — Cần đủ xác nhận & GPS Check-in thực tế để lên Tích Xanh"
    >
      <Clock size={12} strokeWidth={2.2} />
      {!compact &&
        (typeof gpsCount === 'number'
          ? `Chờ GPS (${gpsCount}/${minGpsRequired})`
          : 'Chờ Duyệt Cộng Đồng')}
    </span>
  );
}

export function AccountTierBadge({ tier }: { tier: AccountVerificationTier }) {
  if (tier === 'api_verified') {
    return (
      <span className="v-badge v-badge-blue" title="Đã xác thực trực tiếp qua OAuth2 / OpenID">
        <ShieldCheck size={12} />
        API Verified
      </span>
    );
  }
  if (tier === 'otp_verified') {
    return (
      <span className="v-badge v-badge-emerald" title="Đã xác minh mã OTP chữ ký trong game">
        <CheckCircle2 size={12} />
        In-Game Verified
      </span>
    );
  }
  if (tier === 'screenshot_checked') {
    return (
      <span className="v-badge v-badge-gold" title="Đã đối chiếu UID & ảnh chụp hồ sơ game Mobile">
        <CheckCircle2 size={12} />
        UID Đã Kiểm
      </span>
    );
  }
  return <span className="v-badge v-badge-pending">Tự Khai Báo</span>;
}

export function PlatformBadge({
  platform,
}: {
  platform: 'PC' | 'MOBILE' | 'CROSS';
}) {
  if (platform === 'MOBILE') {
    return (
      <span className="platform-tag mobile">
        <Smartphone size={11} />
        MOBILE
      </span>
    );
  }
  if (platform === 'PC') {
    return (
      <span className="platform-tag pc">
        <Monitor size={11} />
        PC
      </span>
    );
  }
  return <span className="platform-tag">PC / MOBILE</span>;
}

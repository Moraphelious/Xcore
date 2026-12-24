import type { PostTag } from '../types/xcore';

export const POST_TAG_META: Record<
  PostTag,
  { label: string; shortLabel: string; badgeClass: string }
> = {
  review_quan: {
    label: 'Review Quán Nét',
    shortLabel: 'Review Quán',
    badgeClass: 'v-badge-blue',
  },
  tim_team: {
    label: 'Rủ Lập Team',
    shortLabel: 'Rủ Team',
    badgeClass: 'v-badge-emerald',
  },
  giai_phong_trao: {
    label: 'Giải Phong Trào',
    shortLabel: 'Giải Đấu',
    badgeClass: 'v-badge-amber',
  },
  highlight: {
    label: 'Khoảnh Khắc Game',
    shortLabel: 'Khoảnh Khắc',
    badgeClass: 'v-badge-purple',
  },
};

export const EXPERIENCE_CHIP_OPTIONS: Array<{ code: string; label: string }> = [
  { code: 'ping_muot', label: '⚡ Ping mượt' },
  { code: 'man_240hz', label: '🖥️ Màn 240Hz+' },
  { code: 'dieu_hoa_mat', label: '❄️ Điều hòa mát' },
  { code: 'khong_khoi_thuoc', label: '🚭 Không khói thuốc' },
  { code: 'wifi_mobile_on', label: '📶 Wi-Fi Mobile ổn' },
  { code: 'de_gui_xe', label: '🛵 Dễ gửi xe' },
  { code: 'ghe_em', label: '🪑 Ghế êm' },
  { code: 'phim_co_ngon', label: '⌨️ Gear chuẩn' },
];

export const EXPERIENCE_CHIP_MAP: Record<string, string> = Object.fromEntries(
  EXPERIENCE_CHIP_OPTIONS.map((item) => [item.code, item.label])
);

export const REPORT_REASON_OPTIONS: Array<{ code: string; label: string }> = [
  { code: 'fake_seeding', label: 'Seeding ảo / sai sự thật về quán' },
  { code: 'spam', label: 'Spam / quảng cáo rác' },
  { code: 'wrong_info', label: 'Sai giá giờ chơi / quán đã đóng cửa' },
  { code: 'toxic', label: 'Ngôn từ xúc phạm / công kích' },
  { code: 'other', label: 'Lý do khác' },
];

export const QUICK_COMMENT_REPLIES: string[] = [
  'Còn nhiều máy trống không bạn?',
  'Quán có chỗ gửi xe đêm không?',
  'Wi-Fi Mobile ở quán có ổn định không?',
  'Còn slot không cho mình xin 1 chân!',
];

export function formatRelativeTimeVi(iso: string): string {
  const ts = new Date(iso).getTime();
  if (Number.isNaN(ts)) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return 'Vừa xong';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} phút trước`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours} giờ trước`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return 'Hôm qua';
  if (diffDays < 7) return `${diffDays} ngày trước`;
  return new Date(ts).toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

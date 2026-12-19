import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bug,
  Flame,
  IdCard,
  LocateFixed,
  MapPin,
  Moon,
  Plus,
  Search,
  ShieldCheck,
  Sun,
  Users,
  X,
} from 'lucide-react';
import type { AdminRegion, CyberVenuePin } from '../types/xcore';
import type { ActiveTab } from './TopNav';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  showAdminTab: boolean;
  pins: CyberVenuePin[];
  regions: AdminRegion[];
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  onSelectTab: (tab: ActiveTab) => void;
  onSelectCity: (cityCode: string) => void;
  onJumpToVenue: (venueId: string) => void;
  onUpdateGps: () => void;
  onQuickAddVenue: () => void;
  onQuickCreateLfg: () => void;
  onQuickBugReport: () => void;
}

export function CommandPalette({
  open,
  onClose,
  showAdminTab,
  pins,
  regions,
  theme,
  onToggleTheme,
  onSelectTab,
  onSelectCity,
  onJumpToVenue,
  onUpdateGps,
  onQuickAddVenue,
  onQuickCreateLfg,
  onQuickBugReport,
}: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    const t = window.setTimeout(() => inputRef.current?.focus(), 20);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  const normalized = query.trim().toLowerCase();

  const matchedVenues = useMemo(() => {
    if (!normalized) return pins.slice(0, 4);
    return pins
      .filter(
        (p) =>
          p.name.toLowerCase().includes(normalized) ||
          p.district_name.toLowerCase().includes(normalized) ||
          (p.area_alias ?? '').toLowerCase().includes(normalized)
      )
      .slice(0, 6);
  }, [pins, normalized]);

  const matchedRegions = useMemo(() => {
    if (!normalized) return regions.filter((r) => r.has_curated_pack).slice(0, 4);
    return regions
      .filter(
        (r) =>
          r.name.toLowerCase().includes(normalized) ||
          r.code.toLowerCase().includes(normalized)
      )
      .slice(0, 6);
  }, [regions, normalized]);

  if (!open) return null;

  return (
    <div
      className="reui-cmd-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Tìm kiếm nhanh Xcore"
      onClick={onClose}
    >
      <div className="reui-cmd-dialog" onClick={(e) => e.stopPropagation()}>
        <div className="reui-cmd-input-row">
          <Search size={16} className="reui-muted-icon" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm quán net, 34 tỉnh/thành, điều hướng hoặc hành động nhanh..."
            className="reui-cmd-input"
          />
          <button type="button" className="reui-icon-btn" onClick={onClose} aria-label="Đóng">
            <X size={15} />
          </button>
        </div>

        <div className="reui-cmd-body">
          {/* Quick Navigation */}
          <div className="reui-cmd-group">
            <div className="reui-cmd-label">Điều hướng nhanh</div>
            <div className="reui-cmd-grid">
              <button
                type="button"
                className="reui-cmd-item"
                onClick={() => {
                  onSelectTab('map');
                  onClose();
                }}
              >
                <MapPin size={15} />
                <span>Bản đồ CyberMap</span>
              </button>
              <button
                type="button"
                className="reui-cmd-item"
                onClick={() => {
                  onSelectTab('lfg');
                  onClose();
                }}
              >
                <Users size={15} />
                <span>Sảnh Tìm Team LFG</span>
              </button>
              <button
                type="button"
                className="reui-cmd-item"
                onClick={() => {
                  onSelectTab('pulse');
                  onClose();
                }}
              >
                <Flame size={15} />
                <span>Bảng Tin Cộng Đồng</span>
              </button>
              <button
                type="button"
                className="reui-cmd-item"
                onClick={() => {
                  onSelectTab('passport');
                  onClose();
                }}
              >
                <IdCard size={15} />
                <span>Hồ Sơ Gamer Passport</span>
              </button>
              {showAdminTab && (
                <button
                  type="button"
                  className="reui-cmd-item"
                  onClick={() => {
                    onSelectTab('admin');
                    onClose();
                  }}
                >
                  <ShieldCheck size={15} />
                  <span>Trang Quản Trị (/admin)</span>
                </button>
              )}
            </div>
          </div>

          {/* Quick Actions */}
          <div className="reui-cmd-group">
            <div className="reui-cmd-label">Hành động nhanh</div>
            <div className="reui-cmd-grid">
              <button
                type="button"
                className="reui-cmd-item"
                onClick={() => {
                  onUpdateGps();
                  onClose();
                }}
              >
                <LocateFixed size={15} />
                <span>Định vị GPS của tôi</span>
              </button>
              <button
                type="button"
                className="reui-cmd-item"
                onClick={() => {
                  onQuickAddVenue();
                  onClose();
                }}
              >
                <Plus size={15} />
                <span>Ghim quán nét mới</span>
              </button>
              <button
                type="button"
                className="reui-cmd-item"
                onClick={() => {
                  onQuickCreateLfg();
                  onClose();
                }}
              >
                <Users size={15} />
                <span>Tạo phòng LFG mới</span>
              </button>
              <button
                type="button"
                className="reui-cmd-item"
                onClick={() => {
                  onToggleTheme();
                  onClose();
                }}
              >
                {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
                <span>Chuyển giao diện {theme === 'dark' ? 'Sáng (Light)' : 'Tối (Dark)'}</span>
              </button>
              <button
                type="button"
                className="reui-cmd-item"
                onClick={() => {
                  onQuickBugReport();
                  onClose();
                }}
              >
                <Bug size={15} />
                <span>Báo lỗi nhanh cho Admin</span>
              </button>
            </div>
          </div>

          {/* Venues */}
          {matchedVenues.length > 0 && (
            <div className="reui-cmd-group">
              <div className="reui-cmd-label">Quán Net / Cybergame ({matchedVenues.length})</div>
              <div className="reui-cmd-list">
                {matchedVenues.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    className="reui-cmd-row"
                    onClick={() => {
                      onJumpToVenue(v.id);
                      onClose();
                    }}
                  >
                    <div className="reui-cmd-row-main">
                      <span
                        className={`reui-dot ${
                          v.verification_status === 'community_verified' ||
                          v.verification_status === 'official_partner'
                            ? 'dot-success'
                            : 'dot-warning'
                        }`}
                      />
                      <span className="reui-cmd-row-title">{v.name}</span>
                      <span className="reui-cmd-row-sub">{v.district_name}</span>
                    </div>
                    <span className="mono reui-cmd-row-meta">
                      {v.min_price_vnd && v.min_price_vnd > 0
                        ? `${Math.round(v.min_price_vnd / 1000)}k/h`
                        : 'Chưa rõ giá'}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Regions */}
          {matchedRegions.length > 0 && (
            <div className="reui-cmd-group">
              <div className="reui-cmd-label">Khu vực hành chính (34 tỉnh/TP)</div>
              <div className="reui-cmd-chips">
                {matchedRegions.map((r) => (
                  <button
                    key={r.code}
                    type="button"
                    className="reui-filter-pill"
                    onClick={() => {
                      onSelectCity(r.code);
                      onClose();
                    }}
                  >
                    <MapPin size={12} />
                    <span>{r.name}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="reui-cmd-footer">
          <span>ESC để đóng</span>
          <span>⌘K / Ctrl+K mở nhanh ở mọi màn hình</span>
        </div>
      </div>
    </div>
  );
}

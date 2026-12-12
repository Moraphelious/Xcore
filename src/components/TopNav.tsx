import { useMemo, useState } from 'react';
import {
  Bug,
  Flame,
  IdCard,
  LocateFixed,
  LogIn,
  LogOut,
  MapPin,
  Plus,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { canAccessAdmin, getRegionMeta } from '../api/client';
import type { AdminRegion, AuthUser, CityCode } from '../types/xcore';

export type ActiveTab = 'map' | 'lfg' | 'pulse' | 'passport' | 'admin';

interface TopNavProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  selectedCity: CityCode;
  onSelectCity: (city: CityCode) => void;
  regions: AdminRegion[];
  authUser: AuthUser | null;
  onOpenAuth: (mode: 'login' | 'register', hint?: string) => void;
  onLogout: () => void;
  onUpdateGps: () => void;
  updatingGps: boolean;
  onOpenQuickBugReport: () => void;
  onTriggerQuickAddVenue: () => void;
  onTriggerQuickCreateLfg: () => void;
  venueCount: number;
  openPartyCount: number;
}

export function TopNav({
  activeTab,
  onSelectTab,
  selectedCity,
  onSelectCity,
  regions,
  authUser,
  onOpenAuth,
  onLogout,
  onUpdateGps,
  updatingGps,
  onOpenQuickBugReport,
  onTriggerQuickAddVenue,
  onTriggerQuickCreateLfg,
  venueCount,
  openPartyCount,
}: TopNavProps) {
  const [regionPopoverOpen, setRegionPopoverOpen] = useState(false);
  const [quickSheetOpen, setQuickSheetOpen] = useState(false);

  const showAdminTab = canAccessAdmin(authUser);

  const activeRegionLabel = useMemo(() => {
    if (selectedCity === 'ALL') return 'Toàn quốc (34 tỉnh/TP)';
    return getRegionMeta(selectedCity, regions).name;
  }, [selectedCity, regions]);

  return (
    <>
      <header className="top-header">
        <div className="top-header-inner">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
            <button
              type="button"
              id="nav-brand-home"
              className="brand-lockup"
              onClick={() => onSelectTab('map')}
            >
              <span className="brand-mark">XC</span>
              <span>
                <span className="brand-title">Xcore</span>
                <span className="brand-subtitle hide-mobile">CyberMap &amp; Gamer Social</span>
              </span>
            </button>

            {/* Region Indicator Chip (replaces 4 city buttons) */}
            <div style={{ position: 'relative' }}>
              <button
                type="button"
                id="btn-header-region-picker"
                className="region-chip-btn"
                onClick={() => setRegionPopoverOpen((v) => !v)}
                title="Đổi khu vực hành chính hoặc cập nhật GPS"
              >
                <MapPin size={14} color="hsl(158 72% 58%)" />
                <span>{activeRegionLabel}</span>
              </button>

              {regionPopoverOpen && (
                <div className="region-popover surface-card" role="dialog" aria-label="Chọn khu vực">
                  <div className="region-popover-head">
                    <strong>Chọn khu vực hành chính</strong>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => setRegionPopoverOpen(false)}
                    >
                      <X size={14} />
                    </button>
                  </div>

                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    style={{ width: '100%', marginBottom: '0.55rem' }}
                    disabled={updatingGps}
                    onClick={() => {
                      setRegionPopoverOpen(false);
                      onUpdateGps();
                    }}
                  >
                    <LocateFixed size={14} />
                    {updatingGps ? 'Đang định vị GPS...' : 'Tự nhận diện bằng GPS của tôi'}
                  </button>

                  <select
                    aria-label="Chọn trong 34 Tỉnh/Thành phố"
                    className="select-control"
                    style={{ width: '100%', fontSize: '0.83rem' }}
                    value={selectedCity}
                    onChange={(e) => {
                      onSelectCity(e.target.value);
                      setRegionPopoverOpen(false);
                    }}
                  >
                    <option value="ALL">Toàn quốc (Tất cả tỉnh/thành)</option>
                    {regions.map((r) => (
                      <option key={r.code} value={r.code}>
                        {r.name}
                        {r.has_curated_pack ? ' ★ (Gói dữ liệu chi tiết)' : ''}
                        {r.venue_count ? ` · ${r.venue_count} quán` : ''}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          </div>

          {/* Desktop Primary Nav */}
          <nav className="primary-nav hide-mobile" aria-label="Điều hướng chính">
            <button
              type="button"
              id="tab-btn-map"
              className={`nav-tab ${activeTab === 'map' ? 'active' : ''}`}
              onClick={() => onSelectTab('map')}
            >
              <MapPin size={15} />
              CyberMap
              <span className="nav-count">{venueCount}</span>
            </button>

            <button
              type="button"
              id="tab-btn-lfg"
              className={`nav-tab ${activeTab === 'lfg' ? 'active' : ''}`}
              onClick={() => onSelectTab('lfg')}
            >
              <Users size={15} />
              Tìm Team
              <span className="nav-count">{openPartyCount}</span>
            </button>

            <button
              type="button"
              id="tab-btn-pulse"
              className={`nav-tab ${activeTab === 'pulse' ? 'active' : ''}`}
              onClick={() => onSelectTab('pulse')}
            >
              <Flame size={15} />
              Bảng Tin
            </button>

            <button
              type="button"
              id="tab-btn-passport"
              className={`nav-tab ${activeTab === 'passport' ? 'active' : ''}`}
              onClick={() => onSelectTab('passport')}
            >
              <IdCard size={15} />
              Hồ Sơ
            </button>

            {showAdminTab && (
              <button
                type="button"
                id="tab-btn-admin"
                className={`nav-tab admin-tab ${activeTab === 'admin' ? 'active' : ''}`}
                onClick={() => onSelectTab('admin')}
              >
                <ShieldCheck size={15} />
                Quản Trị
              </button>
            )}
          </nav>

          <div className="header-controls">
            <button
              type="button"
              id="btn-header-bug-report"
              className="btn btn-ghost btn-sm hide-mobile"
              title="Báo lỗi nhanh cho Admin"
              onClick={onOpenQuickBugReport}
            >
              <Bug size={14} />
              <span className="hide-tablet">Báo lỗi</span>
            </button>

            {authUser ? (
              <div className="gamer-switcher" style={{ gap: '0.45rem' }}>
                <span className={`avatar-badge tone-${authUser.avatar_tone}`}>
                  {authUser.avatar_initials}
                </span>
                <div className="hide-mobile" style={{ lineHeight: 1.2 }}>
                  <div style={{ fontSize: '0.78rem', fontWeight: 700 }}>
                    @{authUser.username}
                  </div>
                  <div style={{ fontSize: '0.67rem', color: 'hsl(158 70% 62%)' }}>
                    {authUser.role_name}
                  </div>
                </div>
                <button
                  type="button"
                  id="btn-header-logout"
                  className="btn btn-ghost btn-sm"
                  title="Đăng xuất tài khoản"
                  onClick={onLogout}
                >
                  <LogOut size={14} />
                </button>
              </div>
            ) : (
              <button
                type="button"
                id="btn-header-login"
                className="btn btn-primary btn-sm"
                onClick={() => onOpenAuth('login')}
              >
                <LogIn size={14} />
                <span>Đăng nhập</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Bottom Tab Bar */}
      <nav className="mobile-bottom-nav" aria-label="Điều hướng di động">
        <button
          type="button"
          className={`mobile-nav-item ${activeTab === 'map' ? 'active' : ''}`}
          onClick={() => onSelectTab('map')}
        >
          <MapPin size={18} />
          <span>Map</span>
        </button>

        <button
          type="button"
          className={`mobile-nav-item ${activeTab === 'lfg' ? 'active' : ''}`}
          onClick={() => onSelectTab('lfg')}
        >
          <Users size={18} />
          <span>LFG</span>
        </button>

        <button
          type="button"
          className="mobile-nav-fab"
          aria-label="Hành động nhanh"
          onClick={() => setQuickSheetOpen(true)}
        >
          <Plus size={22} />
        </button>

        <button
          type="button"
          className={`mobile-nav-item ${activeTab === 'pulse' ? 'active' : ''}`}
          onClick={() => onSelectTab('pulse')}
        >
          <Flame size={18} />
          <span>Bảng Tin</span>
        </button>

        <button
          type="button"
          className={`mobile-nav-item ${
            activeTab === 'passport' || activeTab === 'admin' ? 'active' : ''
          }`}
          onClick={() => onSelectTab(showAdminTab && activeTab === 'passport' ? 'admin' : 'passport')}
        >
          {showAdminTab && activeTab === 'admin' ? <ShieldCheck size={18} /> : <IdCard size={18} />}
          <span>{showAdminTab && activeTab === 'admin' ? 'Quản Trị' : 'Hồ Sơ'}</span>
        </button>
      </nav>

      {/* Mobile Quick Action Sheet */}
      {quickSheetOpen && (
        <div
          className="modal-backdrop"
          onClick={() => setQuickSheetOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Hành động nhanh"
        >
          <div
            className="modal-card mobile-action-sheet"
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3>Hành động nhanh Xcore</h3>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setQuickSheetOpen(false)}
              >
                <X size={16} />
              </button>
            </div>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                setQuickSheetOpen(false);
                onTriggerQuickAddVenue();
              }}
            >
              <MapPin size={16} />
              Ghim quán nét mới lên bản đồ
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                setQuickSheetOpen(false);
                onTriggerQuickCreateLfg();
              }}
            >
              <Users size={16} />
              Tạo phòng tìm team LFG
            </button>
            {showAdminTab && (
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  setQuickSheetOpen(false);
                  onSelectTab('admin');
                }}
              >
                <ShieldCheck size={16} />
                Mở Trang Quản Trị (/admin)
              </button>
            )}
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => {
                setQuickSheetOpen(false);
                onOpenQuickBugReport();
              }}
            >
              <Bug size={16} />
              Báo lỗi nhanh cho Admin
            </button>
          </div>
        </div>
      )}
    </>
  );
}

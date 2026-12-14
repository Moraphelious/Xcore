import { memo, useMemo, useState } from 'react';
import {
  Bug,
  ChevronLeft,
  ChevronRight,
  Flame,
  IdCard,
  LocateFixed,
  LogIn,
  LogOut,
  MapPin,
  Moon,
  Plus,
  Search,
  ShieldCheck,
  Sun,
  Users,
  X,
} from 'lucide-react';
import { canAccessAdmin, getRegionMeta } from '../api/client';
import type { AdminRegion, AuthUser, CityCode } from '../types/xcore';

export type ActiveTab = 'map' | 'lfg' | 'pulse' | 'passport' | 'admin';

interface TopNavProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  onPrefetchTab?: (tab: ActiveTab) => void;
  selectedCity: CityCode;
  onSelectCity: (city: CityCode) => void;
  regions: AdminRegion[];
  authUser: AuthUser | null;
  onOpenAuth: (mode: 'login' | 'register', hint?: string) => void;
  onLogout: () => void;
  onUpdateGps: () => void;
  updatingGps: boolean;
  onOpenQuickBugReport: () => void;
  onOpenCommandPalette: () => void;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  sidebarCollapsed: boolean;
  onToggleSidebar: () => void;
  onTriggerQuickAddVenue: () => void;
  onTriggerQuickCreateLfg: () => void;
  venueCount: number;
  openPartyCount: number;
}

const PAGE_TITLES: Record<ActiveTab, { title: string; subtitle: string }> = {
  map: { title: 'Bản đồ CyberMap', subtitle: 'Quán Net & Cybergame Tích Xanh' },
  lfg: { title: 'Sảnh Tìm Team LFG', subtitle: 'Ghép kèo PC & Mobile quanh bạn' },
  pulse: { title: 'Bảng Tin Cộng Đồng', subtitle: 'Check-in GPS & Review thực tế' },
  passport: { title: 'Hồ Sơ Gamer Passport', subtitle: 'Liên kết tài khoản & Uy tín Scout' },
  admin: { title: 'Quản Trị Hệ Thống', subtitle: 'RBAC CRUD · Error Tracker · Audit Log' },
};

export const TopNav = memo(function TopNav({
  activeTab,
  onSelectTab,
  onPrefetchTab,
  selectedCity,
  onSelectCity,
  regions,
  authUser,
  onOpenAuth,
  onLogout,
  onUpdateGps,
  updatingGps,
  onOpenQuickBugReport,
  onOpenCommandPalette,
  theme,
  onToggleTheme,
  sidebarCollapsed,
  onToggleSidebar,
  onTriggerQuickAddVenue,
  onTriggerQuickCreateLfg,
  venueCount,
  openPartyCount,
}: TopNavProps) {
  const [regionPopoverOpen, setRegionPopoverOpen] = useState(false);
  const [quickSheetOpen, setQuickSheetOpen] = useState(false);

  const showAdminTab = canAccessAdmin(authUser);

  const activeRegionLabel = useMemo(() => {
    if (selectedCity === 'ALL') return 'Toàn quốc (34 tỉnh)';
    return getRegionMeta(selectedCity, regions).name;
  }, [selectedCity, regions]);

  const activeMeta = PAGE_TITLES[activeTab];

  return (
    <>
      {/* Desktop ReUI Left Sidebar */}
      <aside
        className={`reui-sidebar hide-mobile ${sidebarCollapsed ? 'collapsed' : ''}`}
        aria-label="Thanh điều hướng ReUI"
      >
        <div className="reui-sidebar-top">
          <button
            type="button"
            id="nav-brand-home"
            className="reui-brand-btn"
            onClick={() => onSelectTab('map')}
            title="Xcore — CyberMap & Gamer Social"
          >
            <span className="brand-mark">XC</span>
            {!sidebarCollapsed && (
              <span className="reui-brand-copy">
                <span className="brand-title">Xcore</span>
                <span className="brand-subtitle">Vietnam Pilot</span>
              </span>
            )}
          </button>

          <button
            type="button"
            className="reui-icon-btn"
            onClick={onToggleSidebar}
            title={sidebarCollapsed ? 'Mở rộng thanh bên' : 'Thu gọn thanh bên'}
            aria-label="Thu gọn hoặc mở rộng thanh điều hướng"
          >
            {sidebarCollapsed ? <ChevronRight size={15} /> : <ChevronLeft size={15} />}
          </button>
        </div>

        <nav className="reui-sidebar-nav" aria-label="Điều hướng chính">
          {!sidebarCollapsed && <div className="reui-nav-group-label">Không gian Game thủ</div>}

          <button
            type="button"
            id="tab-btn-map"
            className={`reui-sidebar-item ${activeTab === 'map' ? 'active' : ''}`}
            onClick={() => onSelectTab('map')}
            title="CyberMap"
          >
            <MapPin size={16} />
            {!sidebarCollapsed && (
              <>
                <span className="reui-sidebar-label">CyberMap</span>
                <span className="nav-count">{venueCount}</span>
              </>
            )}
          </button>

          <button
            type="button"
            id="tab-btn-lfg"
            className={`reui-sidebar-item ${activeTab === 'lfg' ? 'active' : ''}`}
            onPointerEnter={() => onPrefetchTab?.('lfg')}
            onClick={() => onSelectTab('lfg')}
            title="Tìm Team LFG"
          >
            <Users size={16} />
            {!sidebarCollapsed && (
              <>
                <span className="reui-sidebar-label">Tìm Team</span>
                <span className="nav-count">{openPartyCount}</span>
              </>
            )}
          </button>

          <button
            type="button"
            id="tab-btn-pulse"
            className={`reui-sidebar-item ${activeTab === 'pulse' ? 'active' : ''}`}
            onPointerEnter={() => onPrefetchTab?.('pulse')}
            onClick={() => onSelectTab('pulse')}
            title="Bảng Tin Cộng Đồng"
          >
            <Flame size={16} />
            {!sidebarCollapsed && <span className="reui-sidebar-label">Bảng Tin</span>}
          </button>

          <button
            type="button"
            id="tab-btn-passport"
            className={`reui-sidebar-item ${activeTab === 'passport' ? 'active' : ''}`}
            onPointerEnter={() => onPrefetchTab?.('passport')}
            onClick={() => onSelectTab('passport')}
            title="Hồ Sơ Gamer Passport"
          >
            <IdCard size={16} />
            {!sidebarCollapsed && <span className="reui-sidebar-label">Hồ Sơ</span>}
          </button>

          {showAdminTab && (
            <>
              {!sidebarCollapsed && <div className="reui-nav-group-label">Vận hành &amp; QA</div>}
              <button
                type="button"
                id="tab-btn-admin"
                className={`reui-sidebar-item admin-item ${activeTab === 'admin' ? 'active' : ''}`}
                onPointerEnter={() => onPrefetchTab?.('admin')}
                onClick={() => onSelectTab('admin')}
                title="Quản Trị Hệ Thống"
              >
                <ShieldCheck size={16} />
                {!sidebarCollapsed && <span className="reui-sidebar-label">Quản Trị</span>}
              </button>
            </>
          )}
        </nav>

        <div className="reui-sidebar-footer">
          {!sidebarCollapsed && (
            <div className="reui-sidebar-quick-actions">
              <button
                type="button"
                className="btn btn-primary btn-sm"
                style={{ width: '100%', justifyContent: 'center' }}
                onClick={onTriggerQuickAddVenue}
              >
                <Plus size={14} />
                Ghim quán Net mới
              </button>
            </div>
          )}

          {authUser ? (
            <div className="reui-sidebar-user">
              <span className={`avatar-badge tone-${authUser.avatar_tone}`}>
                {authUser.avatar_initials}
              </span>
              {!sidebarCollapsed && (
                <div className="reui-sidebar-user-meta">
                  <div className="reui-sidebar-user-name">@{authUser.username}</div>
                  <div className="reui-sidebar-user-role">{authUser.role_name}</div>
                </div>
              )}
              {!sidebarCollapsed && (
                <button
                  type="button"
                  id="btn-sidebar-logout"
                  className="reui-icon-btn"
                  title="Đăng xuất tài khoản"
                  onClick={onLogout}
                >
                  <LogOut size={14} />
                </button>
              )}
            </div>
          ) : (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              style={{ width: '100%', justifyContent: 'center' }}
              onClick={() => onOpenAuth('login')}
              title="Đăng nhập"
            >
              <LogIn size={14} />
              {!sidebarCollapsed && <span>Đăng nhập</span>}
            </button>
          )}
        </div>
      </aside>

      {/* Top Command Bar (Desktop & Mobile unified ReUI Header) */}
      <header className="top-header">
        <div className="top-header-inner">
          <div className="reui-topbar-left">
            {/* Mobile Brand Mark */}
            <button
              type="button"
              className="brand-lockup show-mobile-only"
              onClick={() => onSelectTab('map')}
            >
              <span className="brand-mark">XC</span>
            </button>

            {/* Breadcrumb / Page Title */}
            <div className="reui-page-heading">
              <span className="reui-page-title">{activeMeta.title}</span>
              <span className="reui-page-sep hide-mobile">/</span>
              <span className="reui-page-sub hide-tablet">{activeMeta.subtitle}</span>
            </div>

            {/* Region Indicator Chip */}
            <div style={{ position: 'relative' }}>
              <button
                type="button"
                id="btn-header-region-picker"
                className="region-chip-btn"
                onClick={() => setRegionPopoverOpen((v) => !v)}
                title="Đổi khu vực hành chính hoặc cập nhật GPS"
              >
                <MapPin size={13} className="reui-accent-icon" />
                <span>{activeRegionLabel}</span>
              </button>

              {regionPopoverOpen && (
                <div className="region-popover surface-card" role="dialog" aria-label="Chọn khu vực">
                  <div className="region-popover-head">
                    <strong>Chọn khu vực hành chính</strong>
                    <button
                      type="button"
                      className="reui-icon-btn"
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

          <div className="header-controls">
            {/* ReUI Command Search Trigger */}
            <button
              type="button"
              id="btn-header-command-search"
              className="reui-cmd-trigger hide-mobile"
              onClick={onOpenCommandPalette}
              title="Tìm nhanh quán net, tỉnh thành, hành động (Ctrl+K)"
            >
              <Search size={13} />
              <span>Tìm nhanh...</span>
              <kbd className="reui-kbd">⌘K</kbd>
            </button>

            {/* Light / Dark Theme Toggle */}
            <button
              type="button"
              id="btn-header-theme-toggle"
              className="reui-icon-btn"
              onClick={onToggleTheme}
              title={theme === 'dark' ? 'Chuyển sang giao diện Sáng' : 'Chuyển sang giao diện Tối'}
              aria-label="Đổi giao diện Sáng hoặc Tối"
            >
              {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
            </button>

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
              <div className="gamer-switcher show-mobile-flex" style={{ gap: '0.35rem' }}>
                <span className={`avatar-badge tone-${authUser.avatar_tone}`}>
                  {authUser.avatar_initials}
                </span>
                <button
                  type="button"
                  id="btn-header-logout"
                  className="reui-icon-btn"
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
          <Plus size={20} />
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
                className="reui-icon-btn"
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
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                setQuickSheetOpen(false);
                onOpenCommandPalette();
              }}
            >
              <Search size={16} />
              Tìm nhanh quán &amp; 34 tỉnh/thành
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
});

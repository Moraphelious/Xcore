import { MapPin, Users, Flame, IdCard, ShieldCheck, LogIn, LogOut } from 'lucide-react';
import { canAccessAdmin } from '../api/client';
import type { AuthUser, CityCode } from '../types/xcore';

export type ActiveTab = 'map' | 'lfg' | 'pulse' | 'passport' | 'admin';

interface TopNavProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  selectedCity: CityCode;
  onSelectCity: (city: CityCode) => void;
  authUser: AuthUser | null;
  onOpenAuth: (mode: 'login' | 'register', hint?: string) => void;
  onLogout: () => void;
  venueCount: number;
  openPartyCount: number;
}

export function TopNav({
  activeTab,
  onSelectTab,
  selectedCity,
  onSelectCity,
  authUser,
  onOpenAuth,
  onLogout,
  venueCount,
  openPartyCount,
}: TopNavProps) {
  const cities: { code: CityCode; label: string }[] = [
    { code: 'ALL', label: 'Toàn quốc' },
    { code: 'HN', label: 'Hà Nội' },
    { code: 'HCM', label: 'TP.HCM' },
    { code: 'DN', label: 'Đà Nẵng' },
  ];

  const showAdminTab = canAccessAdmin(authUser);

  return (
    <header className="top-header">
      <div className="top-header-inner">
        <button
          type="button"
          id="nav-brand-home"
          className="brand-lockup"
          onClick={() => onSelectTab('map')}
        >
          <span className="brand-mark">XC</span>
          <span>
            <span className="brand-title">Xcore</span>
            <span className="brand-subtitle">Vietnam Gamer Social &amp; CyberMap</span>
          </span>
        </button>

        <nav className="primary-nav" aria-label="Điều hướng chính">
          <button
            type="button"
            id="tab-btn-map"
            className={`nav-tab ${activeTab === 'map' ? 'active' : ''}`}
            onClick={() => onSelectTab('map')}
          >
            <MapPin size={16} />
            CyberMap
            <span className="nav-count">{venueCount}</span>
          </button>

          <button
            type="button"
            id="tab-btn-lfg"
            className={`nav-tab ${activeTab === 'lfg' ? 'active' : ''}`}
            onClick={() => onSelectTab('lfg')}
          >
            <Users size={16} />
            Tìm Team LFG
            <span className="nav-count">{openPartyCount}</span>
          </button>

          <button
            type="button"
            id="tab-btn-pulse"
            className={`nav-tab ${activeTab === 'pulse' ? 'active' : ''}`}
            onClick={() => onSelectTab('pulse')}
          >
            <Flame size={16} />
            Bảng Tin
          </button>

          <button
            type="button"
            id="tab-btn-passport"
            className={`nav-tab ${activeTab === 'passport' ? 'active' : ''}`}
            onClick={() => onSelectTab('passport')}
          >
            <IdCard size={16} />
            Hồ Sơ Game
          </button>

          {showAdminTab && (
            <button
              type="button"
              id="tab-btn-admin"
              className={`nav-tab admin-tab ${activeTab === 'admin' ? 'active' : ''}`}
              onClick={() => onSelectTab('admin')}
            >
              <ShieldCheck size={16} />
              Quản Trị
            </button>
          )}
        </nav>

        <div className="header-controls">
          <div className="city-pill-group" role="group" aria-label="Chọn thành phố thí điểm">
            {cities.map((c) => (
              <button
                key={c.code}
                type="button"
                id={`city-filter-${c.code.toLowerCase()}`}
                className={`city-btn ${selectedCity === c.code ? 'active' : ''}`}
                onClick={() => onSelectCity(c.code)}
              >
                {c.label}
              </button>
            ))}
          </div>

          {authUser ? (
            <div className="gamer-switcher" style={{ gap: '0.5rem' }}>
              <span className={`avatar-badge tone-${authUser.avatar_tone}`}>
                {authUser.avatar_initials}
              </span>
              <div style={{ lineHeight: 1.2 }}>
                <div style={{ fontSize: '0.8rem', fontWeight: 700 }}>
                  @{authUser.username}
                </div>
                <div style={{ fontSize: '0.68rem', color: 'hsl(158 70% 62%)' }}>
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
              Đăng nhập / Đăng ký
            </button>
          )}
        </div>
      </div>
    </header>
  );
}

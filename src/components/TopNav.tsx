import { MapPin, Users, Flame, IdCard } from 'lucide-react';
import type { CityCode, GamerProfile } from '../types/xcore';

export type ActiveTab = 'map' | 'lfg' | 'pulse' | 'passport';

interface TopNavProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  selectedCity: CityCode;
  onSelectCity: (city: CityCode) => void;
  gamers: GamerProfile[];
  currentGamer: GamerProfile | null;
  onSwitchGamer: (gamerId: string) => void;
  venueCount: number;
  openPartyCount: number;
}

export function TopNav({
  activeTab,
  onSelectTab,
  selectedCity,
  onSelectCity,
  gamers,
  currentGamer,
  onSwitchGamer,
  venueCount,
  openPartyCount,
}: TopNavProps) {
  const cities: { code: CityCode; label: string }[] = [
    { code: 'ALL', label: 'Toàn quốc' },
    { code: 'HN', label: 'Hà Nội' },
    { code: 'HCM', label: 'TP.HCM' },
    { code: 'DN', label: 'Đà Nẵng' },
  ];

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

          {currentGamer && (
            <div className="gamer-switcher" title="Đổi tài khoản Game thủ đang đăng nhập (để test duyệt Tích Xanh đa người dùng)">
              <span className={`avatar-badge tone-${currentGamer.avatar_tone}`}>
                {currentGamer.avatar_initials}
              </span>
              <select
                id="active-gamer-select"
                aria-label="Tài khoản game thủ hiện tại"
                value={currentGamer.id}
                onChange={(e) => onSwitchGamer(e.target.value)}
              >
                {gamers.map((g) => (
                  <option key={g.id} value={g.id}>
                    @{g.username} ({g.city_code})
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

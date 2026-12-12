import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, ShieldAlert, Sparkles } from 'lucide-react';
import { canAccessAdmin, xcoreApi } from './api/client';
import type {
  AuthUser,
  CityCode,
  CyberVenue,
  GameCatalogItem,
  GamerProfile,
  LfgParty,
  SocialPost,
  VerificationRules,
} from './types/xcore';
import { TopNav, type ActiveTab } from './components/TopNav';
import { CyberMapView } from './components/CyberMapView';
import { LfgArenaView } from './components/LfgArenaView';
import { GamerPassportView } from './components/GamerPassportView';
import { SocialPulseView } from './components/SocialPulseView';
import { AdminConsoleView } from './components/AdminConsoleView';
import { AuthModal } from './components/AuthModal';

const DEFAULT_RULES: VerificationRules = {
  MIN_TRUST_SCORE: 180,
  MIN_VERIFIED_VOTERS: 3,
  MIN_GPS_CHECKINS: 2,
  MAX_GPS_RADIUS_METERS: 200,
};

function tabFromPath(pathname: string): ActiveTab {
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (clean.startsWith('/lfg')) return 'lfg';
  if (clean.startsWith('/pulse')) return 'pulse';
  if (clean.startsWith('/passport') || clean.startsWith('/me')) return 'passport';
  if (clean.startsWith('/admin')) return 'admin';
  return 'map';
}

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>(() =>
    tabFromPath(window.location.pathname)
  );
  const [selectedCity, setSelectedCity] = useState<CityCode>('ALL');

  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [lfgSortNearest, setLfgSortNearest] = useState<boolean>(true);
  const [updatingGps, setUpdatingGps] = useState(false);

  const [authModalState, setAuthModalState] = useState<{
    open: boolean;
    mode: 'login' | 'register';
    hint?: string;
  }>({ open: false, mode: 'login' });

  const [games, setGames] = useState<GameCatalogItem[]>([]);
  const [gamers, setGamers] = useState<GamerProfile[]>([]);
  const [venues, setVenues] = useState<CyberVenue[]>([]);
  const [rules, setRules] = useState<VerificationRules>(DEFAULT_RULES);
  const [parties, setParties] = useState<LfgParty[]>([]);
  const [posts, setPosts] = useState<SocialPost[]>([]);
  const [loading, setLoading] = useState(true);

  const [preselectedVenueForLfg, setPreselectedVenueForLfg] =
    useState<CyberVenue | null>(null);

  const [toast, setToast] = useState<{
    message: string;
    tone: 'default' | 'blue-tick' | 'error';
  } | null>(null);

  const coordsRef = useRef<{ lat: number; lng: number } | null>(null);
  coordsRef.current = userCoords;
  const sortNearestRef = useRef<boolean>(lfgSortNearest);
  sortNearestRef.current = lfgSortNearest;

  const notify = useCallback(
    (message: string, tone: 'default' | 'blue-tick' | 'error' = 'default') => {
      setToast({ message, tone });
    },
    []
  );

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 5500);
    return () => clearTimeout(timer);
  }, [toast]);

  const navigateToTab = useCallback((tab: ActiveTab) => {
    setActiveTab(tab);
    const targetPath = tab === 'map' ? '/map' : `/${tab}`;
    if (window.location.pathname !== targetPath) {
      window.history.pushState(null, '', targetPath);
    }
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setActiveTab(tabFromPath(window.location.pathname));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const loadAllData = useCallback(
    async (
      overrideCoords?: { lat: number; lng: number } | null,
      overrideSortNearest?: boolean
    ) => {
      const effectiveCoords =
        overrideCoords !== undefined ? overrideCoords : coordsRef.current;
      const effectiveSort =
        overrideSortNearest !== undefined ? overrideSortNearest : sortNearestRef.current;

      try {
        const [gamesRes, gamersRes, venuesRes, lfgRes, feedRes] = await Promise.all([
          xcoreApi.getGames(),
          xcoreApi.getGamers(),
          xcoreApi.getVenues(
            effectiveCoords
              ? { lat: effectiveCoords.lat, lng: effectiveCoords.lng }
              : {}
          ),
          xcoreApi.getLfgParties({
            ...(effectiveCoords
              ? { lat: effectiveCoords.lat, lng: effectiveCoords.lng }
              : {}),
            sort: effectiveSort ? 'nearest' : 'newest',
          }),
          xcoreApi.getFeedPosts(),
        ]);

        setGames(gamesRes.games);
        setGamers(gamersRes.gamers);
        setVenues(venuesRes.venues);
        setRules(venuesRes.rules);
        setParties(lfgRes.parties);
        setPosts(feedRes.posts);
      } catch (err) {
        notify(
          err instanceof Error
            ? `Lỗi kết nối API PostGIS: ${err.message}`
            : 'Không thể kết nối máy chủ Xcore.',
          'error'
        );
      } finally {
        setLoading(false);
      }
    },
    [notify]
  );

  useEffect(() => {
    let cancelled = false;
    (async () => {
      let initialUser: AuthUser | null = null;
      try {
        const meRes = await xcoreApi.auth.me();
        initialUser = meRes.user;
      } catch {
        initialUser = null;
      }
      if (cancelled) return;

      let initialCoords: { lat: number; lng: number } | null = null;
      if (initialUser) {
        setAuthUser(initialUser);
        if (initialUser.home_lat && initialUser.home_lng) {
          initialCoords = { lat: initialUser.home_lat, lng: initialUser.home_lng };
          setUserCoords(initialCoords);
        }
        setSelectedCity(initialUser.city_code);
      }
      await loadAllData(initialCoords, true);
    })();
    return () => {
      cancelled = true;
    };
  }, [loadAllData]);

  const currentGamer = useMemo<GamerProfile | null>(() => {
    if (!authUser) return null;
    const found = gamers.find((g) => g.id === authUser.id);
    if (found) return found;
    return {
      ...authUser,
      linked_accounts: [],
    };
  }, [authUser, gamers]);

  const openAuthModal = useCallback(
    (mode: 'login' | 'register', hint?: string) => {
      setAuthModalState({ open: true, mode, hint });
    },
    []
  );

  const handleRequireAuth = useCallback(
    (hint: string, mode: 'login' | 'register' = 'login') => {
      openAuthModal(mode, hint);
    },
    [openAuthModal]
  );

  const handleAuthSuccess = useCallback(
    async (user: AuthUser) => {
      setAuthUser(user);
      setSelectedCity(user.city_code);
      const nextCoords =
        user.home_lat && user.home_lng
          ? { lat: user.home_lat, lng: user.home_lng }
          : coordsRef.current;
      if (nextCoords) {
        setUserCoords(nextCoords);
      }
      await loadAllData(nextCoords, sortNearestRef.current);
    },
    [loadAllData]
  );

  const handleLogout = useCallback(async () => {
    await xcoreApi.auth.logout();
    setAuthUser(null);
    if (activeTab === 'admin') {
      navigateToTab('map');
    }
    notify('Đã đăng xuất tài khoản Xcore.');
    await loadAllData(userCoords, sortNearestRef.current);
  }, [activeTab, navigateToTab, notify, loadAllData, userCoords]);

  const handleUpdateGpsLocation = useCallback(async () => {
    if (!navigator.geolocation) {
      notify('Trình duyệt không hỗ trợ định vị GPS.', 'error');
      return;
    }
    setUpdatingGps(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        const nextCoords = { lat, lng };
        setUserCoords(nextCoords);
        try {
          if (authUser) {
            const updated = await xcoreApi.auth.updateLocation(nextCoords);
            setAuthUser(updated.user);
            setSelectedCity(updated.user.city_code);
          }
          setLfgSortNearest(true);
          await loadAllData(nextCoords, true);
          notify(
            `Đã cập nhật GPS (${lat.toFixed(4)}, ${lng.toFixed(4)}) và tìm các kèo gần bạn nhất!`,
            'blue-tick'
          );
        } catch (err) {
          notify(
            err instanceof Error ? err.message : 'Lỗi cập nhật vị trí GPS.',
            'error'
          );
        } finally {
          setUpdatingGps(false);
        }
      },
      () => {
        setUpdatingGps(false);
        notify(
          'Không lấy được tọa độ GPS từ trình duyệt. Hãy bật quyền Vị trí rồi thử lại.',
          'error'
        );
      },
      { enableHighAccuracy: true, timeout: 7000 }
    );
  }, [authUser, loadAllData, notify]);

  const handleToggleSortNearest = useCallback(
    async (val: boolean) => {
      setLfgSortNearest(val);
      if (val && !userCoords) {
        await handleUpdateGpsLocation();
      } else {
        await loadAllData(userCoords, val);
      }
    },
    [handleUpdateGpsLocation, loadAllData, userCoords]
  );

  const handleCreateLfgAtVenue = useCallback(
    (venue: CyberVenue) => {
      if (!authUser) {
        openAuthModal('login', 'Đăng nhập tài khoản Xcore để mở phòng hẹn tại quán nét này!');
        return;
      }
      setPreselectedVenueForLfg(venue);
      navigateToTab('lfg');
    },
    [authUser, navigateToTab, openAuthModal]
  );

  const handleJumpToVenueOnMap = useCallback(
    (venueId: string) => {
      const target = venues.find((v) => v.id === venueId);
      if (target) {
        setSelectedCity(target.city_code);
      }
      navigateToTab('map');
    },
    [venues, navigateToTab]
  );

  return (
    <div className="app-shell">
      <TopNav
        activeTab={activeTab}
        onSelectTab={navigateToTab}
        selectedCity={selectedCity}
        onSelectCity={setSelectedCity}
        authUser={authUser}
        onOpenAuth={openAuthModal}
        onLogout={handleLogout}
        venueCount={venues.length}
        openPartyCount={parties.filter((p) => p.status === 'open').length}
      />

      <main className="page-container">
        {loading ? (
          <div className="surface-card" style={{ padding: '2.5rem', textAlign: 'center' }}>
            <p style={{ color: 'var(--text-secondary)' }}>
              Đang kết nối dữ liệu không gian PostGIS &amp; Gamer Passport...
            </p>
          </div>
        ) : (
          <>
            {activeTab === 'map' && (
              <CyberMapView
                venues={venues}
                rules={rules}
                selectedCity={selectedCity}
                onSelectCity={setSelectedCity}
                currentGamer={currentGamer}
                games={games}
                onRefreshData={() => loadAllData()}
                onCreateLfgAtVenue={handleCreateLfgAtVenue}
                onRequireAuth={handleRequireAuth}
                onNotify={notify}
              />
            )}

            {activeTab === 'lfg' && (
              <LfgArenaView
                parties={parties}
                games={games}
                venues={venues}
                selectedCity={selectedCity}
                currentGamer={currentGamer}
                userCoords={userCoords}
                sortNearest={lfgSortNearest}
                onToggleSortNearest={handleToggleSortNearest}
                onUpdateGpsLocation={handleUpdateGpsLocation}
                updatingGps={updatingGps}
                preselectedVenue={preselectedVenueForLfg}
                onClearPreselectedVenue={() => setPreselectedVenueForLfg(null)}
                onJumpToVenueOnMap={handleJumpToVenueOnMap}
                onRequireAuth={handleRequireAuth}
                onRefreshData={() => loadAllData()}
                onNotify={notify}
              />
            )}

            {activeTab === 'pulse' && (
              <SocialPulseView
                posts={posts}
                games={games}
                venues={venues}
                currentGamer={currentGamer}
                onJumpToVenueOnMap={handleJumpToVenueOnMap}
                onRequireAuth={handleRequireAuth}
                onRefreshData={() => loadAllData()}
                onNotify={notify}
              />
            )}

            {activeTab === 'passport' && (
              <GamerPassportView
                gamers={gamers}
                currentGamer={currentGamer}
                games={games}
                onUpdateGpsLocation={handleUpdateGpsLocation}
                updatingGps={updatingGps}
                onRequireAuth={handleRequireAuth}
                onRefreshData={() => loadAllData()}
                onNotify={notify}
              />
            )}

            {activeTab === 'admin' &&
              (canAccessAdmin(authUser) ? (
                <AdminConsoleView
                  authUser={authUser}
                  onRefreshGlobalData={async () => {
                    const [, meRes] = await Promise.all([
                      loadAllData(),
                      xcoreApi.auth.me().catch(() => ({ user: null })),
                    ]);
                    if (meRes.user) {
                      setAuthUser(meRes.user);
                    }
                  }}
                  onNotify={notify}
                />
              ) : (
                <div
                  className="surface-card"
                  style={{
                    padding: '2.5rem',
                    textAlign: 'center',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: '0.85rem',
                  }}
                >
                  <ShieldAlert size={34} color="hsl(38 92% 62%)" />
                  <h2>Khu Vực Quản Trị Backend &amp; Phân Quyền RBAC</h2>
                  <p style={{ color: 'var(--text-secondary)', maxWidth: 520 }}>
                    Bạn cần đăng nhập bằng tài khoản có quyền quản trị (thử nhanh tài khoản mẫu{' '}
                    <code>@admin</code> hoặc <code>@manager</code>, mật khẩu <code>xcore123</code>).
                  </p>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() =>
                      openAuthModal(
                        'login',
                        'Đăng nhập bằng @admin hoặc @manager để mở Trang Quản Trị.'
                      )
                    }
                  >
                    Đăng Nhập Tài Khoản Quản Trị
                  </button>
                </div>
              ))}
          </>
        )}
      </main>

      <AuthModal
        open={authModalState.open}
        initialMode={authModalState.mode}
        hint={authModalState.hint}
        games={games}
        onClose={() => setAuthModalState((prev) => ({ ...prev, open: false }))}
        onAuthSuccess={handleAuthSuccess}
        onNotify={notify}
      />

      {toast && (
        <div
          className={`toast-banner ${
            toast.tone === 'blue-tick'
              ? 'blue-tick'
              : toast.tone === 'error'
                ? 'error'
                : ''
          }`}
          role="status"
        >
          {toast.tone === 'blue-tick' ? (
            <Sparkles size={18} color="hsl(199 95% 68%)" style={{ flexShrink: 0, marginTop: 2 }} />
          ) : toast.tone === 'error' ? (
            <AlertCircle size={18} color="hsl(356 85% 66%)" style={{ flexShrink: 0, marginTop: 2 }} />
          ) : (
            <CheckCircle2 size={18} color="hsl(158 72% 60%)" style={{ flexShrink: 0, marginTop: 2 }} />
          )}
          <div>{toast.message}</div>
        </div>
      )}
    </div>
  );
}

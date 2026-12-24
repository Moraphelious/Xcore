import {
  Suspense,
  lazy,
  startTransition,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  AlertCircle,
  Bug,
  CheckCircle2,
  Send,
  ShieldAlert,
  Sparkles,
  X,
} from 'lucide-react';
import { XcoreApiError, canAccessAdmin, xcoreApi } from './api/client';
import type {
  AdminRegion,
  AuthUser,
  CityCode,
  CyberVenue,
  CyberVenuePin,
  GameCatalogItem,
  GamerProfile,
  LfgParty,
  SocialPost,
  VerificationRules,
} from './types/xcore';
import {
  attachClientDistances,
  loadCachedRegions,
  loadCachedUserLocation,
  loadRegionPinsFromCache,
  mergePinDeltas,
  saveCachedRegions,
  saveCachedUserLocation,
  saveRegionPinsToCache,
} from './utils/mapCache';
import { reportUserBug } from './utils/clientTelemetry';
import { TopNav, type ActiveTab } from './components/TopNav';
import { CyberMapView } from './components/CyberMapView';
import { AuthModal } from './components/AuthModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { CommandPalette } from './components/CommandPalette';

const loadLfgModule = () => import('./components/LfgArenaView');
const loadPulseModule = () => import('./components/SocialPulseView');
const loadPassportModule = () => import('./components/GamerPassportView');
const loadAdminModule = () => import('./components/AdminConsoleView');

const LfgArenaView = lazy(() =>
  loadLfgModule().then((m) => ({ default: m.LfgArenaView }))
);
const SocialPulseView = lazy(() =>
  loadPulseModule().then((m) => ({ default: m.SocialPulseView }))
);
const GamerPassportView = lazy(() =>
  loadPassportModule().then((m) => ({ default: m.GamerPassportView }))
);
const AdminConsoleView = lazy(() =>
  loadAdminModule().then((m) => ({ default: m.AdminConsoleView }))
);

function preloadTabChunk(tab: ActiveTab): void {
  if (tab === 'lfg') void loadLfgModule();
  else if (tab === 'pulse') void loadPulseModule();
  else if (tab === 'passport') void loadPassportModule();
  else if (tab === 'admin') void loadAdminModule();
}

const DEFAULT_RULES: VerificationRules = {
  MIN_TRUST_SCORE: 180,
  MIN_VERIFIED_VOTERS: 3,
  MIN_GPS_CHECKINS: 2,
  MAX_GPS_RADIUS_METERS: 200,
};

function tabFromLocation(pathname: string, search = ''): ActiveTab {
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (clean.startsWith('/lfg')) return 'lfg';
  if (clean.startsWith('/pulse')) return 'pulse';
  if (clean.startsWith('/passport') || clean.startsWith('/me')) return 'passport';
  if (clean.startsWith('/admin')) return 'admin';
  if (search) {
    const tabParam = new URLSearchParams(search).get('tab');
    if (tabParam === 'lfg' || tabParam === 'pulse' || tabParam === 'passport' || tabParam === 'admin') {
      return tabParam;
    }
  }
  return 'map';
}

export default function App() {
  const cachedLoc = useMemo(() => loadCachedUserLocation(), []);
  const initialRegionCode = cachedLoc?.regionCode || 'HN';
  const initialCachedPins = useMemo(
    () => loadRegionPinsFromCache(initialRegionCode),
    [initialRegionCode]
  );

  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    try {
      return localStorage.getItem('xcore_reui_theme') === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  });
  // Auto-collapse sidebar on landscape phones & compact tablets (<= 1180px) for breathing room
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(
    () => typeof window !== 'undefined' && window.innerWidth <= 1180
  );
  const [cmdOpen, setCmdOpen] = useState<boolean>(false);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem('xcore_reui_theme', theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const initialTabFromUrl = useMemo(
    () => tabFromLocation(window.location.pathname, window.location.search),
    []
  );
  const [initialLfgPartyId, setInitialLfgPartyId] = useState<string | null>(() => {
    const p = new URLSearchParams(window.location.search).get('party');
    return p || null;
  });
  const [initialPulsePostId, setInitialPulsePostId] = useState<string | null>(() => {
    const p = new URLSearchParams(window.location.search).get('post');
    return p || null;
  });
  const [lfgVenueFilterId, setLfgVenueFilterId] = useState<string | null>(null);
  const [pulseVenueFilterId, setPulseVenueFilterId] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<ActiveTab>(initialTabFromUrl);
  const [visualTab, setVisualTab] = useState<ActiveTab>(initialTabFromUrl);
  const [mapMounted, setMapMounted] = useState<boolean>(initialTabFromUrl === 'map');
  const [selectedCity, setSelectedCity] = useState<CityCode>(initialRegionCode);

  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(
    () => (cachedLoc ? { lat: cachedLoc.lat, lng: cachedLoc.lng } : null)
  );
  const [lfgSortNearest, setLfgSortNearest] = useState<boolean>(true);
  const [updatingGps, setUpdatingGps] = useState(false);

  const [authModalState, setAuthModalState] = useState<{
    open: boolean;
    mode: 'login' | 'register';
    hint?: string;
  }>({ open: false, mode: 'login' });

  const [regions, setRegions] = useState<AdminRegion[]>(() => loadCachedRegions());
  const [games, setGames] = useState<GameCatalogItem[]>([]);
  const [gamers, setGamers] = useState<GamerProfile[]>([]);
  const [pins, setPins] = useState<CyberVenuePin[]>(() =>
    initialCachedPins
      ? attachClientDistances(
          initialCachedPins.pins,
          cachedLoc ? { lat: cachedLoc.lat, lng: cachedLoc.lng } : null
        )
      : []
  );
  const [rules, setRules] = useState<VerificationRules>(DEFAULT_RULES);
  const [parties, setParties] = useState<LfgParty[]>([]);
  const [posts, setPosts] = useState<SocialPost[]>([]);
  const [loading, setLoading] = useState(() => !initialCachedPins);

  const [externalAddVenueTick, setExternalAddVenueTick] = useState(0);
  const [externalPendingMapTick, setExternalPendingMapTick] = useState(0);
  const [externalCreateLfgTick, setExternalCreateLfgTick] = useState(0);
  const [externalSelectedVenueId, setExternalSelectedVenueId] = useState<string | null>(null);
  const [initialGamerUsername, setInitialGamerUsername] = useState<string | null>(null);
  const [preselectedVenueForLfg, setPreselectedVenueForLfg] =
    useState<CyberVenue | null>(null);

  // Quick Bug Report Modal
  const [bugModalOpen, setBugModalOpen] = useState(false);
  const [bugMessage, setBugMessage] = useState('');
  const [bugSeverity, setBugSeverity] = useState<'warn' | 'error'>('warn');
  const [submittingBug, setSubmittingBug] = useState(false);

  const [toast, setToast] = useState<{
    message: string;
    tone: 'default' | 'blue-tick' | 'error';
  } | null>(null);

  const loadedTabsRef = useRef<Set<ActiveTab>>(new Set(['map']));
  const coordsRef = useRef<{ lat: number; lng: number } | null>(null);
  coordsRef.current = userCoords;
  const sortNearestRef = useRef<boolean>(lfgSortNearest);
  sortNearestRef.current = lfgSortNearest;
  const selectedCityRef = useRef<CityCode>(selectedCity);
  selectedCityRef.current = selectedCity;
  const pinsRef = useRef<CyberVenuePin[]>(pins);
  pinsRef.current = pins;
  const partiesRef = useRef<LfgParty[]>(parties);
  partiesRef.current = parties;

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
    setVisualTab(tab);
    if (tab === 'map') {
      setMapMounted(true);
    } else {
      preloadTabChunk(tab);
    }
    startTransition(() => {
      setActiveTab(tab);
    });
    const targetPath = tab === 'map' ? '/map' : `/${tab}`;
    if (window.location.pathname !== targetPath) {
      window.history.pushState(null, '', targetPath);
    }
  }, []);

  useEffect(() => {
    const onPopState = () => {
      const next = tabFromLocation(window.location.pathname, window.location.search);
      const qs = new URLSearchParams(window.location.search);
      const p = qs.get('party');
      const post = qs.get('post');
      if (p) setInitialLfgPartyId(p);
      if (post) setInitialPulsePostId(post);
      setVisualTab(next);
      if (next === 'map') setMapMounted(true);
      startTransition(() => {
        setActiveTab(next);
      });
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const syncRegionPins = useCallback(
    async (
      regionCode: CityCode,
      coords: { lat: number; lng: number } | null,
      forceFull = false
    ) => {
      const cacheKey = regionCode || 'ALL';
      const cached = !forceFull ? loadRegionPinsFromCache(cacheKey) : null;
      if (cached && cached.pins.length > 0 && pinsRef.current.length === 0) {
        setPins(attachClientDistances(cached.pins, coords));
        setLoading(false);
      }

      const res = await xcoreApi.getVenuePins({
        city: regionCode,
        ...(cached && !forceFull ? { since: cached.serverTime } : {}),
        ...(coords ? { lat: coords.lat, lng: coords.lng } : {}),
      });

      setRules(res.rules);
      const merged =
        res.delta && cached
          ? mergePinDeltas(cached.pins, res.pins)
          : res.pins;
      const withDistances = attachClientDistances(merged, coords);
      setPins(withDistances);
      saveRegionPinsToCache(cacheKey, merged, res.serverTime);
      setLoading(false);
    },
    []
  );

  const loadTabData = useCallback(
    async (
      tab: ActiveTab,
      overrideCoords?: { lat: number; lng: number } | null,
      overrideSortNearest?: boolean,
      forceFull = false
    ) => {
      const coords = overrideCoords !== undefined ? overrideCoords : coordsRef.current;
      const sortNearest =
        overrideSortNearest !== undefined ? overrideSortNearest : sortNearestRef.current;

      try {
        if (tab === 'map') {
          await syncRegionPins(selectedCityRef.current, coords, forceFull);
        } else if (tab === 'lfg') {
          const [lfgRes, meRes] = await Promise.all([
            xcoreApi.getLfgParties({
              ...(coords ? { lat: coords.lat, lng: coords.lng } : {}),
              sort: sortNearest ? 'nearest' : 'newest',
            }),
            xcoreApi.auth.me().catch(() => null),
          ]);
          setParties(lfgRes.parties);
          if (meRes?.user) setAuthUser(meRes.user);
          loadedTabsRef.current.add('lfg');
        } else if (tab === 'pulse') {
          const [feedRes, lfgRes] = await Promise.all([
            xcoreApi.getFeedPosts({
              city: selectedCityRef.current,
              limit: 15,
              ...(coords ? { lat: coords.lat, lng: coords.lng } : {}),
            }),
            partiesRef.current.length === 0
              ? xcoreApi
                  .getLfgParties({
                    ...(coords ? { lat: coords.lat, lng: coords.lng } : {}),
                  })
                  .catch(() => null)
              : Promise.resolve(null),
          ]);
          setPosts(feedRes.posts);
          if (lfgRes?.parties) setParties(lfgRes.parties);
          loadedTabsRef.current.add('pulse');
        } else if (tab === 'passport') {
          const gamersRes = await xcoreApi.getGamers();
          setGamers(gamersRes.gamers);
          loadedTabsRef.current.add('passport');
        }
      } catch (err) {
        const ref = err instanceof XcoreApiError && err.requestId ? ` (${err.requestId})` : '';
        notify(
          err instanceof Error
            ? `Lỗi tải dữ liệu${ref}: ${err.message}`
            : 'Không thể kết nối máy chủ Xcore.',
          'error'
        );
      } finally {
        setLoading(false);
      }
    },
    [notify, syncRegionPins]
  );

  // Boot: Instant localStorage paint -> auth.me + regions + games + region pins delta sync
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [meRes, regionsRes, gamesRes] = await Promise.all([
        xcoreApi.auth.me().catch(() => ({ user: null })),
        xcoreApi.getRegions().catch(() => ({ regions: [] as AdminRegion[] })),
        xcoreApi.getGames().catch(() => ({ games: [] as GameCatalogItem[] })),
      ]);
      if (cancelled) return;

      if (regionsRes.regions.length > 0) {
        setRegions(regionsRes.regions);
        saveCachedRegions(regionsRes.regions);
      }
      if (gamesRes.games.length > 0) {
        setGames(gamesRes.games);
      }

      const initialUser = meRes.user;
      let targetRegion = initialRegionCode;
      let nextCoords = coordsRef.current;

      if (initialUser) {
        setAuthUser(initialUser);
        targetRegion = initialUser.city_code || 'HN';
        setSelectedCity(targetRegion);
        if (initialUser.home_lat && initialUser.home_lng) {
          nextCoords = { lat: initialUser.home_lat, lng: initialUser.home_lng };
          setUserCoords(nextCoords);
          saveCachedUserLocation({
            lat: nextCoords.lat,
            lng: nextCoords.lng,
            regionCode: targetRegion,
            regionName: initialUser.region_name,
            updatedAt: Date.now(),
          });
        }
      }

      await syncRegionPins(targetRegion, nextCoords, false).catch(() => setLoading(false));

      // If user opened directly on /lfg, /pulse, or /passport URL, fetch that tab on demand
      const initialTab = tabFromLocation(window.location.pathname, window.location.search);
      if (initialTab !== 'map') {
        await loadTabData(initialTab, nextCoords, true);
      } else {
        // Silently warm up open LFG party count badge for sidebar
        xcoreApi
          .getLfgParties({
            ...(nextCoords ? { lat: nextCoords.lat, lng: nextCoords.lng } : {}),
            sort: 'nearest',
          })
          .then((res) => {
            if (!cancelled) {
              setParties(res.parties);
              loadedTabsRef.current.add('lfg');
            }
          })
          .catch(() => undefined);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [initialRegionCode, loadTabData, syncRegionPins]);

  // Lazy load tab data when switching tabs for the first time
  useEffect(() => {
    if (!loadedTabsRef.current.has(activeTab) && (activeTab === 'lfg' || activeTab === 'pulse' || activeTab === 'passport')) {
      void loadTabData(activeTab);
    }
  }, [activeTab, loadTabData]);

  // Sync map pins whenever user changes region picker
  const handleSelectCity = useCallback(
    (nextCity: CityCode) => {
      setSelectedCity(nextCity);
      const cached = loadRegionPinsFromCache(nextCity || 'ALL');
      if (cached) {
        setPins(attachClientDistances(cached.pins, coordsRef.current));
      }
      void syncRegionPins(nextCity, coordsRef.current, false).catch(() => undefined);
    },
    [syncRegionPins]
  );

  const currentGamer = useMemo<GamerProfile | null>(() => {
    if (!authUser) return null;
    const found = gamers.find((g) => g.id === authUser.id);
    if (found) return found;
    return {
      ...authUser,
      linked_accounts: authUser.linked_accounts || [],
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
      const nextRegion = user.city_code || 'HN';
      setSelectedCity(nextRegion);
      const nextCoords =
        user.home_lat && user.home_lng
          ? { lat: user.home_lat, lng: user.home_lng }
          : coordsRef.current;
      if (nextCoords) {
        setUserCoords(nextCoords);
        saveCachedUserLocation({
          lat: nextCoords.lat,
          lng: nextCoords.lng,
          regionCode: nextRegion,
          regionName: user.region_name,
          updatedAt: Date.now(),
        });
      }
      await syncRegionPins(nextRegion, nextCoords, false);
      if (activeTab !== 'map') {
        await loadTabData(activeTab, nextCoords, sortNearestRef.current);
      }
      if (activeTab !== 'lfg' && loadedTabsRef.current.has('lfg')) {
        void loadTabData('lfg', nextCoords, sortNearestRef.current);
      }
    },
    [activeTab, loadTabData, syncRegionPins]
  );

  const handleLogout = useCallback(async () => {
    await xcoreApi.auth.logout();
    setAuthUser(null);
    if (activeTab === 'admin') {
      navigateToTab('map');
    }
    if (loadedTabsRef.current.has('lfg')) {
      void loadTabData('lfg', coordsRef.current, sortNearestRef.current);
    }
    notify('Đã đăng xuất tài khoản Xcore.');
  }, [activeTab, loadTabData, navigateToTab, notify]);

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
          let resolvedCode = selectedCityRef.current || 'HN';
          let resolvedName = '';
          if (authUser) {
            const updated = await xcoreApi.auth.updateLocation(nextCoords);
            setAuthUser(updated.user);
            resolvedCode = updated.user.city_code;
            resolvedName = updated.user.region_name || '';
          } else {
            const resolved = await xcoreApi.resolveRegion(lat, lng).catch(() => null);
            if (resolved?.region) {
              resolvedCode = resolved.region.code;
              resolvedName = resolved.region.name;
            }
          }
          saveCachedUserLocation({
            lat,
            lng,
            regionCode: resolvedCode,
            regionName: resolvedName,
            updatedAt: Date.now(),
          });
          setSelectedCity(resolvedCode);
          setLfgSortNearest(true);
          await syncRegionPins(resolvedCode, nextCoords, false);
          if (loadedTabsRef.current.has('lfg')) {
            await loadTabData('lfg', nextCoords, true);
          }
          notify(
            `Đã cập nhật GPS (${resolvedName || resolvedCode}) & sắp xếp quán/kèo gần bạn nhất!`,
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
  }, [authUser, loadTabData, notify, syncRegionPins]);

  const handleToggleSortNearest = useCallback(
    async (val: boolean) => {
      setLfgSortNearest(val);
      if (val && !userCoords) {
        await handleUpdateGpsLocation();
      } else {
        await loadTabData('lfg', userCoords, val);
      }
    },
    [handleUpdateGpsLocation, loadTabData, userCoords]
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

  const handleViewVenueLfgs = useCallback(
    (venueId: string) => {
      setLfgVenueFilterId(venueId);
      navigateToTab('lfg');
    },
    [navigateToTab]
  );

  const handleViewPulseAtVenue = useCallback(
    (venueId: string) => {
      setPulseVenueFilterId(venueId);
      navigateToTab('pulse');
    },
    [navigateToTab]
  );

  const handleJumpToParty = useCallback(
    (partyId: string) => {
      setInitialLfgPartyId(partyId);
      navigateToTab('lfg');
    },
    [navigateToTab]
  );

  const handleJumpToPendingVenuesOnMap = useCallback(() => {
    setExternalPendingMapTick((n) => n + 1);
    navigateToTab('map');
  }, [navigateToTab]);

  const handleOpenGamerProfile = useCallback(
    (username: string) => {
      setInitialGamerUsername(username);
      navigateToTab('passport');
    },
    [navigateToTab]
  );

  const handleJumpToVenueOnMap = useCallback(
    (venueId: string) => {
      const target = pinsRef.current.find((v) => v.id === venueId);
      if (target && target.city_code !== selectedCityRef.current) {
        setSelectedCity(target.city_code);
        void syncRegionPins(target.city_code, coordsRef.current, false);
      }
      setExternalSelectedVenueId(venueId);
      navigateToTab('map');
    },
    [navigateToTab, syncRegionPins]
  );

  const handleSubmitBugReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bugMessage.trim()) return;
    setSubmittingBug(true);
    try {
      const res = await reportUserBug(bugMessage.trim(), bugSeverity);
      setBugModalOpen(false);
      setBugMessage('');
      notify(
        `Đã gửi báo cáo sự cố về trang Quản Trị${res.requestId ? ` (Mã: ${res.requestId})` : ''}. Cảm ơn bạn!`,
        'blue-tick'
      );
    } finally {
      setSubmittingBug(false);
    }
  };

  const tabFallback = (
    <div className="surface-card" style={{ padding: '2rem', textAlign: 'center' }}>
      <p style={{ color: 'var(--text-secondary)' }}>Đang tải phân hệ...</p>
    </div>
  );

  return (
    <div className={`app-shell reui-app-shell ${sidebarCollapsed ? 'sidebar-collapsed' : ''}`}>
      <TopNav
        activeTab={visualTab}
        onSelectTab={navigateToTab}
        onPrefetchTab={preloadTabChunk}
        selectedCity={selectedCity}
        onSelectCity={handleSelectCity}
        regions={regions}
        authUser={authUser}
        onOpenAuth={openAuthModal}
        onLogout={handleLogout}
        onUpdateGps={() => void handleUpdateGpsLocation()}
        updatingGps={updatingGps}
        onOpenQuickBugReport={() => setBugModalOpen(true)}
        onOpenCommandPalette={() => setCmdOpen(true)}
        theme={theme}
        onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
        sidebarCollapsed={sidebarCollapsed}
        onToggleSidebar={() => setSidebarCollapsed((v) => !v)}
        onTriggerQuickAddVenue={() => {
          navigateToTab('map');
          setExternalAddVenueTick((t) => t + 1);
        }}
        onTriggerQuickCreateLfg={() => {
          navigateToTab('lfg');
          setExternalCreateLfgTick((t) => t + 1);
        }}
        venueCount={pins.length}
        openPartyCount={parties.filter((p) => ['open', 'ready_check'].includes(p.status)).length}
      />

      <main className="page-container">
        {loading && pins.length === 0 ? (
          <div className="surface-card" style={{ padding: '2.5rem', textAlign: 'center' }}>
            <p style={{ color: 'var(--text-secondary)' }}>
              Đang nạp dữ liệu CyberMap &amp; khu vực quanh bạn...
            </p>
          </div>
        ) : (
          <>
            {mapMounted && (
              <div style={{ display: activeTab === 'map' ? undefined : 'none' }}>
                <ErrorBoundary sectionName="Bản đồ CyberMap" compact>
                  <CyberMapView
                    pins={pins}
                    rules={rules}
                    selectedCity={selectedCity}
                    onSelectCity={handleSelectCity}
                    regions={regions}
                    userCoords={userCoords}
                    onUpdateGpsLocation={handleUpdateGpsLocation}
                    updatingGps={updatingGps}
                    currentGamer={currentGamer}
                    games={games}
                    externalOpenAddTick={externalAddVenueTick}
                    externalPendingOnlyTick={externalPendingMapTick}
                    externalSelectedVenueId={externalSelectedVenueId}
                    onClearExternalSelectedVenue={() => setExternalSelectedVenueId(null)}
                    onRefreshData={() => loadTabData('map', undefined, undefined, true)}
                    onCreateLfgAtVenue={handleCreateLfgAtVenue}
                    onViewLfgAtVenue={handleViewVenueLfgs}
                    onViewPulseAtVenue={handleViewPulseAtVenue}
                    onRequireAuth={handleRequireAuth}
                    onNotify={notify}
                  />
                </ErrorBoundary>
              </div>
            )}

            {activeTab === 'lfg' && (
              <ErrorBoundary sectionName="Sảnh Tìm Team LFG" compact>
                <Suspense fallback={tabFallback}>
                  <LfgArenaView
                    parties={parties}
                    games={games}
                    venues={pins}
                    regions={regions}
                    selectedCity={selectedCity}
                    currentGamer={currentGamer}
                    userCoords={userCoords}
                    sortNearest={lfgSortNearest}
                    onToggleSortNearest={handleToggleSortNearest}
                    onUpdateGpsLocation={handleUpdateGpsLocation}
                    updatingGps={updatingGps}
                    preselectedVenue={preselectedVenueForLfg}
                    onClearPreselectedVenue={() => setPreselectedVenueForLfg(null)}
                    externalOpenCreateTick={externalCreateLfgTick}
                    initialPartyId={initialLfgPartyId}
                    onClearInitialPartyId={() => setInitialLfgPartyId(null)}
                    initialVenueFilterId={lfgVenueFilterId}
                    onClearInitialVenueFilterId={() => setLfgVenueFilterId(null)}
                    onJumpToVenueOnMap={handleJumpToVenueOnMap}
                    onRequireAuth={handleRequireAuth}
                    onRefreshData={async () => {
                      await Promise.all([
                        loadTabData('lfg'),
                        syncRegionPins(selectedCityRef.current, coordsRef.current, false).catch(
                          () => undefined
                        ),
                      ]);
                    }}
                    onNotify={notify}
                  />
                </Suspense>
              </ErrorBoundary>
            )}

            {activeTab === 'pulse' && (
              <ErrorBoundary sectionName="Bảng Tin Cộng Đồng" compact>
                <Suspense fallback={tabFallback}>
                  <SocialPulseView
                    posts={posts}
                    games={games}
                    venues={pins}
                    parties={parties}
                    regions={regions}
                    selectedCity={selectedCity}
                    userCoords={userCoords}
                    currentGamer={currentGamer}
                    initialPostId={initialPulsePostId}
                    onClearInitialPostId={() => setInitialPulsePostId(null)}
                    initialVenueFilterId={pulseVenueFilterId}
                    onClearInitialVenueFilterId={() => setPulseVenueFilterId(null)}
                    onJumpToVenueOnMap={handleJumpToVenueOnMap}
                    onJumpToPendingVenuesOnMap={handleJumpToPendingVenuesOnMap}
                    onJumpToParty={handleJumpToParty}
                    onOpenGamerProfile={handleOpenGamerProfile}
                    onRequireAuth={handleRequireAuth}
                    onRefreshData={() => loadTabData('pulse')}
                    onNotify={notify}
                  />
                </Suspense>
              </ErrorBoundary>
            )}

            {activeTab === 'passport' && (
              <ErrorBoundary sectionName="Hồ Sơ Gamer Passport" compact>
                <Suspense fallback={tabFallback}>
                  <GamerPassportView
                    gamers={gamers}
                    currentGamer={currentGamer}
                    games={games}
                    regions={regions}
                    initialGamerUsername={initialGamerUsername}
                    onClearInitialGamerUsername={() => setInitialGamerUsername(null)}
                    onUpdateGpsLocation={handleUpdateGpsLocation}
                    updatingGps={updatingGps}
                    onRequireAuth={handleRequireAuth}
                    onRefreshData={() => loadTabData('passport')}
                    onNotify={notify}
                  />
                </Suspense>
              </ErrorBoundary>
            )}

            {activeTab === 'admin' && (
              <ErrorBoundary sectionName="Trang Quản Trị & Error Tracker" compact>
                {canAccessAdmin(authUser) ? (
                  <Suspense fallback={tabFallback}>
                    <AdminConsoleView
                      authUser={authUser}
                      onRefreshGlobalData={async () => {
                        const [gamesRes, meRes] = await Promise.all([
                          xcoreApi.getGames().catch(() => null),
                          xcoreApi.auth.me().catch(() => ({ user: null })),
                        ]);
                        if (gamesRes?.games) setGames(gamesRes.games);
                        if (meRes.user) setAuthUser(meRes.user);
                        await syncRegionPins(selectedCityRef.current, coordsRef.current, true);
                      }}
                      onNotify={notify}
                    />
                  </Suspense>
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
                )}
              </ErrorBoundary>
            )}
          </>
        )}
      </main>

      <AuthModal
        open={authModalState.open}
        initialMode={authModalState.mode}
        hint={authModalState.hint}
        games={games}
        regions={regions}
        onClose={() => setAuthModalState((prev) => ({ ...prev, open: false }))}
        onAuthSuccess={handleAuthSuccess}
        onNotify={notify}
      />

      <CommandPalette
        open={cmdOpen}
        onClose={() => setCmdOpen(false)}
        showAdminTab={canAccessAdmin(authUser)}
        pins={pins}
        regions={regions}
        theme={theme}
        onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
        onSelectTab={navigateToTab}
        onSelectCity={handleSelectCity}
        onJumpToVenue={handleJumpToVenueOnMap}
        onUpdateGps={() => void handleUpdateGpsLocation()}
        onQuickAddVenue={() => {
          navigateToTab('map');
          setExternalAddVenueTick((t) => t + 1);
        }}
        onQuickCreateLfg={() => {
          navigateToTab('lfg');
          setExternalCreateLfgTick((t) => t + 1);
        }}
        onQuickBugReport={() => setBugModalOpen(true)}
      />

      {/* Quick User Bug Report Modal */}
      {bugModalOpen && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Báo lỗi nhanh">
          <form className="modal-card" style={{ maxWidth: 460 }} onSubmit={handleSubmitBugReport}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Bug size={18} color="hsl(38 92% 62%)" />
                <h3>Báo Lỗi Nhanh Cho Admin</h3>
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setBugModalOpen(false)}
              >
                <X size={16} />
              </button>
            </div>
            <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
              Mô tả lỗi giao diện, sai tọa độ quán nét hoặc chức năng không bấm được. Báo cáo sẽ vào thẳng mục <strong>Lỗi &amp; Audit Log</strong> trong <code>/admin</code>.
            </p>
            <div className="form-field">
              <label htmlFor="bug-severity-select">Mức độ</label>
              <select
                id="bug-severity-select"
                className="select-control"
                value={bugSeverity}
                onChange={(e) => setBugSeverity(e.target.value as 'warn' | 'error')}
              >
                <option value="warn">Cảnh báo / Sai dữ liệu nhỏ</option>
                <option value="error">Lỗi chức năng không hoạt động</option>
              </select>
            </div>
            <div className="form-field">
              <label htmlFor="bug-message-input">Nội dung sự cố *</label>
              <textarea
                id="bug-message-input"
                required
                rows={3}
                className="textarea-control"
                placeholder="VD: Bấm chỉ đường Google Maps tại quán X bị sai vị trí, hoặc bản đồ load chậm..."
                value={bugMessage}
                onChange={(e) => setBugMessage(e.target.value)}
              />
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setBugModalOpen(false)}
              >
                Đóng
              </button>
              <button
                type="submit"
                id="btn-submit-quick-bug"
                className="btn btn-primary btn-sm"
                disabled={submittingBug}
              >
                <Send size={14} />
                {submittingBug ? 'Đang gửi...' : 'Gửi Báo Lỗi'}
              </button>
            </div>
          </form>
        </div>
      )}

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

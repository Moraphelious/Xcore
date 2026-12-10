import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, Sparkles } from 'lucide-react';
import { xcoreApi } from './api/client';
import type {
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

const DEFAULT_RULES: VerificationRules = {
  MIN_TRUST_SCORE: 180,
  MIN_VERIFIED_VOTERS: 3,
  MIN_GPS_CHECKINS: 2,
  MAX_GPS_RADIUS_METERS: 200,
};

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('map');
  const [selectedCity, setSelectedCity] = useState<CityCode>('ALL');

  const [games, setGames] = useState<GameCatalogItem[]>([]);
  const [gamers, setGamers] = useState<GamerProfile[]>([]);
  const [currentGamerId, setCurrentGamerId] = useState<string>('');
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

  const loadAllData = useCallback(async () => {
    try {
      const [gamesRes, gamersRes, venuesRes, lfgRes, feedRes] = await Promise.all([
        xcoreApi.getGames(),
        xcoreApi.getGamers(),
        xcoreApi.getVenues({}),
        xcoreApi.getLfgParties({}),
        xcoreApi.getFeedPosts(),
      ]);

      setGames(gamesRes.games);
      setGamers(gamersRes.gamers);
      setVenues(venuesRes.venues);
      setRules(venuesRes.rules);
      setParties(lfgRes.parties);
      setPosts(feedRes.posts);

      setCurrentGamerId((prev) => prev || gamersRes.gamers[0]?.id || '');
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
  }, [notify]);

  useEffect(() => {
    loadAllData();
  }, [loadAllData]);

  const currentGamer = useMemo(
    () => gamers.find((g) => g.id === currentGamerId) || gamers[0] || null,
    [gamers, currentGamerId]
  );

  const handleCreateLfgAtVenue = useCallback((venue: CyberVenue) => {
    setPreselectedVenueForLfg(venue);
    setActiveTab('lfg');
  }, []);

  const handleJumpToVenueOnMap = useCallback(
    (venueId: string) => {
      const target = venues.find((v) => v.id === venueId);
      if (target) {
        setSelectedCity(target.city_code);
      }
      setActiveTab('map');
    },
    [venues]
  );

  return (
    <div className="app-shell">
      <TopNav
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        selectedCity={selectedCity}
        onSelectCity={setSelectedCity}
        gamers={gamers}
        currentGamer={currentGamer}
        onSwitchGamer={(id) => {
          setCurrentGamerId(id);
          const switched = gamers.find((g) => g.id === id);
          if (switched) {
            notify(
              `Đã chuyển sang tài khoản @${switched.username} (${switched.scout_title} · Trọng số ${switched.trust_weight}x)`
            );
          }
        }}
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
                onRefreshData={loadAllData}
                onCreateLfgAtVenue={handleCreateLfgAtVenue}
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
                preselectedVenue={preselectedVenueForLfg}
                onClearPreselectedVenue={() => setPreselectedVenueForLfg(null)}
                onJumpToVenueOnMap={handleJumpToVenueOnMap}
                onRefreshData={loadAllData}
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
                onRefreshData={loadAllData}
                onNotify={notify}
              />
            )}

            {activeTab === 'passport' && (
              <GamerPassportView
                gamers={gamers}
                currentGamer={currentGamer}
                games={games}
                onRefreshData={loadAllData}
                onNotify={notify}
              />
            )}
          </>
        )}
      </main>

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

import { useEffect, useState } from 'react';
import RouteMap from './components/RouteMap.jsx';
import Discover, { DEFAULT_PREFS } from './components/Discover.jsx';
import ActiveRun from './components/ActiveRun.jsx';
import Community from './components/Community.jsx';
import Business from './components/Business.jsx';
import You from './components/You.jsx';
import { StopCard } from './components/ui.jsx';
import { planRoute } from './planner.js';
import { CITY_LIST, DEFAULT_CITY, getCity } from './data.js';
import { useStored } from './store.js';

const TABS = [
  { id: 'discover', label: 'Discover', icon: 'M12 2l3 7 7 3-7 3-3 7-3-7-7-3 7-3z' },
  { id: 'social', label: 'Social', icon: 'M8 11a3 3 0 100-6 3 3 0 000 6zm8 0a3 3 0 100-6 3 3 0 000 6zM2 20c0-3 3-5 6-5s6 2 6 5M14 15c3 0 8 1 8 5' },
  { id: 'business', label: 'Business', icon: 'M3 21V9l9-6 9 6v12M9 21v-6h6v6' },
  { id: 'you', label: 'You', icon: 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c0-4 4-6 8-6s8 2 8 6' },
];

function readHash() {
  const h = location.hash.replace(/^#\/?/, '');
  const [tab, arg] = h.split('/');
  return { tab: TABS.some((t) => t.id === tab) || tab === 'redeem' ? tab : 'discover', arg };
}

export default function App() {
  const [{ tab, arg }, setLoc] = useState(readHash);
  const [route, setRoute] = useState(null);
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [picked, setPicked] = useState(null);
  const [cityId, setCityId] = useStored('city', DEFAULT_CITY);
  const city = getCity(cityId);

  const switchCity = (id) => { setCityId(id); setRoute(null); setRunning(false); setProgress(0); setPicked(null); };

  useEffect(() => {
    const on = () => setLoc(readHash());
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);

  // Leaving Discover ends any run in progress so it can't re-finish on return.
  useEffect(() => { if (tab !== 'discover') { setRunning(false); setProgress(0); } }, [tab]);

  const go = (t) => { location.hash = `/${t}`; window.scrollTo(0, 0); };

  const startRun = () => { setProgress(0); setRunning(true); };
  const exitRun = () => { setRunning(false); setProgress(0); };

  const planEvent = (e) => {
    const start = new Date(e.start);
    const end = city.businesses.find((b) => b.id === e.end);
    const prefs = { ...DEFAULT_PREFS, city: city.id, activity: e.activity, distance: e.distance, mode: 'social', destType: end.type, groupSize: 6, startHour: start.getHours(), trailId: e.trail, destId: e.end, difficulty: e.level === 'Advanced' ? 'hard' : e.level === 'Beginner' ? 'easy' : 'moderate', scenery: [] };
    const r = planRoute(prefs) ?? planRoute({ ...prefs, destId: null });
    setRunning(false);
    setRoute(r);
    go('discover');
  };

  const surprise = route?.prefs.mode === 'surprise';
  let revealKm = null;
  if (surprise) {
    const next = route.clues.find((c) => c.km > progress + 0.01);
    revealKm = running ? (next ? next.km : route.distance) : route.clues[0]?.km ?? Math.min(1.5, route.distance);
    if (running && progress >= route.distance - 0.01) revealKm = route.distance;
  }

  return (
    <div className={`app tab-${tab}`}>
      <header className="top">
        <a className="logo" href="#/discover" onClick={() => { setRoute(null); setRunning(false); }}>
          <svg viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="8" /><path d="M8 23c4-12 8 2 16-14" /></svg>
          RŌUTE
        </a>
        <nav className="tabs">
          {TABS.map((t) => (
            <a key={t.id} href={`#/${t.id}`} className={tab === t.id ? 'on' : ''}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d={t.icon} /></svg>
              <span>{t.label}</span>
            </a>
          ))}
        </nav>
        <label className="city-pick">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 22s7-6.3 7-12a7 7 0 10-14 0c0 5.7 7 12 7 12z" /><circle cx="12" cy="10" r="2.5" /></svg>
          <select value={city.id} onChange={(e) => switchCity(e.target.value)} aria-label="City">
            {CITY_LIST.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </label>
        <span className="tagline">Move. Meet. Discover.</span>
      </header>

      {tab === 'discover' && (
        <main className="split">
          <div className="map-wrap">
            <RouteMap city={city} route={route} progress={running ? progress : null} surprise={surprise} revealKm={revealKm} onPick={setPicked} />
            {!route && picked && (
              <div className="map-card">
                <button className="x" onClick={() => setPicked(null)} aria-label="Close">&times;</button>
                <StopCard business={picked} role="destination" />
              </div>
            )}
            {!route && (
              <div className="legend"><span><i className="dot organic" />Organic</span><span><i className="dot sponsored" />Sponsored partner</span></div>
            )}
          </div>
          <aside className="panel">
            {running && route ? (
              <ActiveRun key={route.id} route={route} progress={progress} setProgress={setProgress} onExit={exitRun} />
            ) : (
              <Discover city={city} route={route} setRoute={(r) => { setRoute(r); setPicked(null); }} onStart={startRun} />
            )}
          </aside>
        </main>
      )}
      {tab === 'social' && <Community city={city} onPlanEvent={planEvent} />}
      {tab === 'business' && <Business key={city.id} city={city} />}
      {tab === 'you' && <You />}
      {tab === 'redeem' && (
        <main className="page redeem">
          <p className="eyebrow">Partner check</p>
          <h1>Reward code {arg}</h1>
          <p className="lede">In the full product, staff scan this to confirm the visit and redeem the offer. This prototype doesn't check codes.</p>
          <button className="btn primary" onClick={() => go('discover')}>Plan a route</button>
        </main>
      )}

      <footer className="foot">Prototype · {city.name} pilot · sample businesses and data</footer>
    </div>
  );
}

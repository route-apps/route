import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { useWishlist, withWishlist } from './wishlist.js';
import RouteMap from './components/RouteMap.jsx';
import Discover, { DEFAULT_PREFS } from './components/Discover.jsx';
import Entry, { Mark } from './components/Entry.jsx';
import { MENU, PROFILE_PAGES, AccountPage, SettingsPage, HelpPage, PrivacyPage, Avatar } from './components/Profile.jsx';
import { StopCard } from './components/ui.jsx';
import { plannerContext, prefsFor } from './community.js';
import { planRoute, trailGeometries } from './planner.js';
import { loadElevation } from './elevation.js';
import { useLocation } from './location.js';
import { morph } from './motion.js';
import { consumeInitialRedirect } from './integrations/oauth.js';
import { CITY_LIST, DEFAULT_CITY, getCity } from './data.js';
import { useStored, read } from './store.js';
import { hasBackend, currentSession, onSignedOut, saveProfile, signOut } from './backend.js';
import { syncVenues } from './applications.js';
import { followActivity } from './activity.js';

// Pages other than Discover load the first time they're opened, so the first screen arrives sooner.
const named = (load, name) => lazy(() => load().then((m) => ({ default: m[name] })));
const ActiveRun = lazy(() => import('./components/ActiveRun.jsx'));
const Community = lazy(() => import('./components/Community.jsx'));
const Business = lazy(() => import('./components/Business.jsx'));
const You = lazy(() => import('./components/You.jsx'));
const Connections = lazy(() => import('./components/Connections.jsx'));
const Review = lazy(() => import('./components/Review.jsx'));
const bizPages = () => import('./components/BizPages.jsx');
const BizInfoPage = named(bizPages, 'BizInfoPage');
const SubscriptionPage = named(bizPages, 'SubscriptionPage');
const BillingPage = named(bizPages, 'BillingPage');
const EventRequestsPage = named(bizPages, 'EventRequestsPage');
const PromotionsPage = named(bizPages, 'PromotionsPage');
const coachPages = () => import('./components/Coach.jsx');
const CoachingPage = named(coachPages, 'CoachingPage');
const CoachProfilePage = named(coachPages, 'CoachProfilePage');

const TABS = [
  { id: 'coaching', label: 'Coaching', icon: 'M12 3l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.4 6.8 19.1l1-5.8L3.5 9.2l5.9-.9z' },
  { id: 'discover', label: 'Discover', icon: 'M12 2l3 7 7 3-7 3-3 7-3-7-7-3 7-3z' },
  { id: 'social', label: 'Social', icon: 'M8 11a3 3 0 100-6 3 3 0 000 6zm8 0a3 3 0 100-6 3 3 0 000 6zM2 20c0-3 3-5 6-5s6 2 6 5M14 15c3 0 8 1 8 5' },
  { id: 'review', label: 'Applications', icon: 'M9 11l3 3 8-8M20 12v7a2 2 0 01-2 2H6a2 2 0 01-2-2V5a2 2 0 012-2h9' },
  { id: 'business', label: 'Dashboard', icon: 'M3 21V9l9-6 9 6v12M9 21v-6h6v6' },
  { id: 'you', label: 'You', icon: 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c0-4 4-6 8-6s8 2 8 6' },
];

// Which pages each kind of account may open. Anything else sends them to their first page.
const ACCESS = {
  user: ['discover', 'social', 'you', 'account', 'settings', 'connections', 'help', 'privacy', 'coachprofile'],
  coach: ['coaching', 'discover', 'social', 'you', 'coachprofile', 'account', 'settings', 'connections', 'help', 'privacy'],
  admin: ['review', 'settings', 'help'],
  business: ['business', 'bizinfo', 'events', 'promotions', 'subscription', 'billing', 'settings', 'help', 'account', 'privacy'],
};

function readHash() {
  const h = location.hash.replace(/^#\/?/, '');
  const [tab, arg] = h.split('/');
  return { tab: TABS.some((t) => t.id === tab) || PROFILE_PAGES.includes(tab) || tab === 'redeem' ? tab : 'discover', arg };
}

export default function App() {
  const [session, setSession] = useStored('session', null);
  // Approved partner venues come from the server; subscribing re-renders the map when they arrive.
  useStored('approvedVenues', []);
  useEffect(() => { syncVenues(); }, []);
  // With real accounts, the stored session is only a copy: check it against Supabase on load,
  // and drop it if the sign-in ended. Demo sessions (no uid) stay on this device as before.
  useEffect(() => {
    if (!hasBackend) return undefined;
    let off = () => {};
    let live = true;
    currentSession()
      .then((s) => { if (!live) return; if (s) setSession(s); else if (read('session', null)?.uid) setSession(null); })
      .catch(() => { /* offline: keep the stored copy until we can check */ });
    onSignedOut(() => { if (read('session', null)?.uid) setSession(null); }).then((u) => { if (live) off = u; else u(); });
    return () => { live = false; off(); };
  }, []);

  // Runs, ratings and condition reports follow the account, not the device.
  const runner = session?.role === 'user' || session?.role === 'coach' ? session.uid : null;
  useEffect(() => followActivity(runner), [runner]);

  if (!session || !ACCESS[session.role]) {
    return <Entry onSignIn={(s) => morph(() => { setSession({ since: new Date().toISOString(), ...s }); location.hash = `/${ACCESS[s.role][0]}`; window.scrollTo(0, 0); }, 'page')} />;
  }
  const update = (patch) => {
    const next = { ...session, ...patch };
    setSession(next);
    if (next.uid) saveProfile(next).catch((e) => console.warn('Profile not saved', e));
  };
  const out = () => {
    if (session.uid) signOut().catch(() => {});
    morph(() => { setSession(null); location.hash = ''; }, 'page');
  };
  return <Signed session={session} onUpdate={update} onSignOut={out} />;
}

function Signed({ session, onUpdate, onSignOut }) {
  const allowed = ACCESS[session.role];
  const [loc, setLoc] = useState(readHash);
  const tab = loc.tab === 'redeem' || allowed.includes(loc.tab) ? loc.tab : allowed[0];
  const { arg } = loc;
  const isBiz = session.role === 'business';
  const [route, setRoute] = useState(null);
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [picked, setPicked] = useState(null);
  const [storedCity, setCityId] = useStored('city', DEFAULT_CITY);
  // A business account always sees its own venue's city.
  const city = getCity(isBiz ? session.city : storedCity);
  // Runners' and riders' own wishlist places show on the map and can end a route.
  const [wishlist] = useWishlist();
  const planCity = useMemo(() => (isBiz ? city : withWishlist(city, wishlist)), [city, wishlist, isBiz]);
  const [menu, setMenu] = useState(false);
  const venue = isBiz ? city.businesses.find((b) => b.id === session.businessId) : null;
  const geo = useLocation();

  // Real terrain heights for this city's trails (cached after the first load).
  useEffect(() => { if (!isBiz) loadElevation(trailGeometries(city.id)); }, [city.id, isBiz]);

  // Coming back from a Strava or Spotify sign-in.
  useEffect(() => { const r = consumeInitialRedirect(); if (r) import('./components/Connections.jsx').then((m) => m.finishConnection(r)); }, []);

  // Close the account menu whenever the page changes.
  useEffect(() => setMenu(false), [tab]);

  // Keep the address bar in step when someone opens a page their account can't use.
  useEffect(() => { if (tab !== loc.tab) history.replaceState(null, '', `#/${tab}`); }, [tab, loc.tab]);

  const switchCity = (id) => morph(() => { setCityId(id); setRoute(null); setRunning(false); setProgress(0); setPicked(null); }, 'page');

  useEffect(() => {
    const on = () => morph(() => setLoc(readHash()), 'page');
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
    const prefs = { ...DEFAULT_PREFS, city: city.id, activity: e.activity, distance: e.distance, mode: end ? 'social' : 'explore', destType: end?.type ?? 'any', groupSize: 6, startHour: start.getHours(), trailId: e.trail, destId: end?.id ?? null, difficulty: null, scenery: [] };
    const ctx = plannerContext(city.id);
    const r = planRoute(prefs, 0, null, ctx) ?? planRoute({ ...prefs, destId: null }, 0, null, ctx);
    setRunning(false);
    setRoute(r);
    go('discover');
  };

  // A route someone recommended in a message.
  const planRec = (rec) => {
    const c = getCity(rec.city);
    if (c.id !== city.id) setCityId(c.id);
    const p = prefsFor(rec, { ...DEFAULT_PREFS, ...read('prefs', {}) });
    const ctx = plannerContext(c.id);
    setRunning(false);
    setRoute(planRoute(p, 0, null, ctx) ?? planRoute({ ...p, destId: null, mode: 'explore' }, 0, null, ctx));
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
    <div className={`app tab-${tab} role-${session.role}`}>
      <header className="top">
        <a className="logo" href="#/discover" onClick={() => { setRoute(null); setRunning(false); }}>
          <Mark size={30} />
          RŌUTE
        </a>
        <nav className="tabs">
          {TABS.filter((t) => allowed.includes(t.id)).map((t) => (
            <a key={t.id} href={`#/${t.id}`} className={tab === t.id ? 'on' : ''}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d={t.icon} /></svg>
              <span>{t.label}</span>
            </a>
          ))}
        </nav>
        {isBiz ? (
          <span className="venue-tag">{venue?.name} · {city.name}</span>
        ) : (
          <label className="city-pick">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 22s7-6.3 7-12a7 7 0 10-14 0c0 5.7 7 12 7 12z" /><circle cx="12" cy="10" r="2.5" /></svg>
            <select value={city.id} onChange={(e) => switchCity(e.target.value)} aria-label="City">
              {CITY_LIST.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </label>
        )}
        <div className="account">
          <button type="button" className="avatar-btn" aria-haspopup="true" aria-expanded={menu} onClick={() => morph(() => setMenu(!menu), 'menu')} title={session.email} aria-label="Account menu">
            <Avatar session={session} size={36} />
          </button>
          {menu && (
            <div className="account-menu" role="menu">
              <div className="menu-who"><Avatar session={session} size={44} /><b>{session.name}</b></div>
              <span className="muted small">{session.email}</span>
              <span className="badge b-organic">{isBiz ? 'Business account' : session.role === 'coach' ? 'Coach account' : session.role === 'admin' ? 'RŌUTE staff' : 'Runner or rider'}</span>
              <nav className="menu-links">
                {MENU[session.role].map((m, i) => (m.sep ? <span key={`sep${i}`} className="menu-sep" role="separator" /> : (
                  <a key={m.id} role="menuitem" href={m.id === 'coachprofile' ? `#/coachprofile/${session.coachId}` : `#/${m.id}`} className={tab === m.id ? 'on' : ''} onClick={() => { setMenu(false); window.scrollTo(0, 0); }}>{m.label}</a>
                )))}
              </nav>
              <button type="button" className="btn small" role="menuitem" onClick={() => { setMenu(false); onSignOut(); }}>Log out</button>
            </div>
          )}
        </div>
      </header>

      <Suspense fallback={<main className="page"><p className="muted">Loading…</p></main>}>
      {tab === 'discover' && (
        <main className="split">
          <div className="map-wrap">
            <RouteMap city={planCity} route={route} progress={running ? progress : null} surprise={surprise} revealKm={revealKm} onPick={setPicked} here={geo.pos} />
            {!route && picked && (
              <div className="map-card">
                <button className="x" onClick={() => setPicked(null)} aria-label="Close">&times;</button>
                <StopCard business={picked} role="destination" />
              </div>
            )}
            {!route && (
              <div className="legend"><span><i className="dot organic" />Organic</span><span><i className="dot sponsored" />Sponsored partner</span>{planCity.businesses.some((b) => b.wished) && <span><i className="dot wished" />Your wishlist</span>}</div>
            )}
          </div>
          <aside className="panel">
            {/* Its own boundary: if the run screen is still loading, only the panel waits, and the map stays mounted. */}
            <Suspense fallback={<p className="muted">Loading…</p>}>
            {running && route ? (
              <ActiveRun key={route.id} route={route} progress={progress} setProgress={setProgress} onExit={() => morph(exitRun, 'panel')} places={planCity.businesses} city={city} />
            ) : (
              <Discover city={planCity} route={route} setRoute={(r) => morph(() => { setRoute(r); setPicked(null); }, 'panel')} onStart={() => morph(startRun, 'panel')} />
            )}
            </Suspense>
          </aside>
        </main>
      )}
      {tab === 'social' && <Community city={city} onPlanEvent={planEvent} onPlanRec={planRec} session={session} />}
      {tab === 'review' && <Review />}
      {tab === 'business' && <Business key={city.id} city={city} businessId={session.businessId} />}
      {tab === 'you' && <You city={city} />}
      {tab === 'coaching' && <CoachingPage session={session} city={city} />}
      {tab === 'coachprofile' && <CoachProfilePage id={arg || session.coachId} city={city} session={session} />}
      {tab === 'account' && <AccountPage session={session} onUpdate={onUpdate} venue={isBiz ? venue : null} />}
      {tab === 'settings' && <SettingsPage session={session} />}
      {tab === 'connections' && <Connections />}
      {tab === 'help' && <HelpPage session={session} />}
      {tab === 'privacy' && <PrivacyPage onClearData={async () => { await signOut().catch(() => {}); Object.keys(localStorage).filter((k) => k.startsWith('detour:')).forEach((k) => localStorage.removeItem(k)); location.hash = ''; location.reload(); }} />}
      {tab === 'bizinfo' && venue && <BizInfoPage key={venue.id} venue={venue} />}
      {tab === 'subscription' && venue && <SubscriptionPage venue={venue} currency={city.currency} city={city} />}
      {tab === 'billing' && venue && <BillingPage venue={venue} currency={city.currency} city={city} />}
      {tab === 'events' && venue && <EventRequestsPage venue={venue} city={city} />}
      {tab === 'promotions' && venue && <PromotionsPage venue={venue} city={city} />}
      {tab === 'redeem' && (
        <main className="page redeem">
          <p className="eyebrow">Partner check</p>
          <h1>Reward code {arg}</h1>
          <p className="lede">In the full product, staff scan this to confirm the visit and redeem the offer. This prototype doesn't check codes.</p>
          <button className="btn primary" onClick={() => go(allowed[0])}>{isBiz ? 'Back to the dashboard' : 'Plan a route'}</button>
        </main>
      )}
      </Suspense>

      <footer className="foot">Prototype · {city.name} pilot · sample businesses and data</footer>
      {menu && <button type="button" className="scrim" aria-label="Close menu" onClick={() => setMenu(false)} />}
    </div>
  );
}

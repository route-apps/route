import { useState } from 'react';
import { read, write, useStored } from '../store.js';
import { stravaReady, connectStrava, finishStrava, fetchStravaActivities, disconnectStrava, sampleFeed } from '../integrations/strava.js';
import { spotifyReady, connectSpotify, finishSpotify, disconnectSpotify, spotifyConnected } from '../integrations/spotify.js';
import { connectAppleMusic, disconnectAppleMusic, appleConnected } from '../integrations/applemusic.js';
import { useSettings } from './Profile.jsx';

// Trackers we can't connect from a web app today, and why.
const UNAVAILABLE = [
  { id: 'garmin', name: 'Garmin Connect', why: 'Garmin has paused approvals for new developer API access.' },
  { id: 'apple', name: 'Apple Health', why: 'Apple Health has no web API. It needs a native iPhone app.' },
  { id: 'googlefit', name: 'Google Fit', why: 'Google is shutting down the Fit API at the end of 2026.' },
];

/** Called once when the page loads from a Strava or Spotify sign-in redirect. */
export async function finishConnection(r) {
  const status = (s) => write('connStatus', { ...s, at: Date.now() });
  if (r.error) return status({ service: r.service, error: r.error === 'access_denied' ? 'You cancelled the sign-in.' : r.error });
  try {
    if (r.service === 'strava') {
      await finishStrava(r.code, r.scope);
      status({ service: 'strava', ok: 'Strava is connected. Syncing your activities…' });
      await syncFeed();
      status({ service: 'strava', ok: 'Strava is connected and your activities are synced.' });
    } else if (r.service === 'spotify') {
      await finishSpotify(r.code, r.pending);
      write('settings', { ...read('settings', {}), music: 'spotify' });
      status({ service: 'spotify', ok: 'Spotify is connected. The guide will turn it down while it talks.' });
    }
  } catch (e) {
    status({ service: r.service, error: e.message });
  }
}

/** Pull the latest activities from the connected tracker (or the sample feed) into storage. */
export async function syncFeed() {
  const cur = read('feed', null);
  if (read('strava', null)) {
    const activities = await fetchStravaActivities();
    write('feed', { source: 'strava', activities, syncedAt: Date.now() });
  } else if (cur?.source === 'sample') {
    write('feed', { source: 'sample', activities: sampleFeed(), syncedAt: Date.now() });
  }
}

export function useFeed() {
  const [feed] = useStored('feed', null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const sync = async () => { setBusy(true); setError(''); try { await syncFeed(); } catch (e) { setError(e.message); } setBusy(false); };
  return { feed, busy, error, sync };
}

/** Tracker list, shared by Connected apps and the You page. */
export function Trackers() {
  const [strava] = useStored('strava', null);
  const { feed, busy, error, sync } = useFeed();
  const sample = feed?.source === 'sample';

  return (
    <div className="conn-list">
      <div className="conn">
        <div>
          <b>Strava</b>
          <p className="muted small">
            {strava ? `Connected as ${strava.athlete?.firstname ?? 'you'}${feed?.syncedAt ? ` · synced ${new Date(feed.syncedAt).toLocaleString()}` : ''}`
              : sample ? 'Showing sample activities, not your real data.'
                : stravaReady() ? 'Reads your runs and rides to work out distance and pace.'
                  : 'Not set up on this site yet. You can try the sample feed instead.'}
          </p>
          {error && <p className="warn">{error}</p>}
        </div>
        <div className="conn-actions">
          {strava ? (
            <>
              <button type="button" className="btn small" onClick={sync} disabled={busy}>{busy ? 'Syncing…' : 'Sync now'}</button>
              <button type="button" className="btn small ghost" onClick={disconnectStrava}>Disconnect</button>
            </>
          ) : (
            <>
              {stravaReady() && <button type="button" className="btn small strava" onClick={connectStrava}>Connect with Strava</button>}
              {sample
                ? <button type="button" className="btn small ghost" onClick={() => write('feed', null)}>Remove sample</button>
                : <button type="button" className="btn small ghost" onClick={() => write('feed', { source: 'sample', activities: sampleFeed(), syncedAt: Date.now() })}>Use sample activities</button>}
            </>
          )}
        </div>
      </div>
      {UNAVAILABLE.map((u) => (
        <div key={u.id} className="conn off">
          <div><b>{u.name}</b><p className="muted small">{u.why}</p></div>
          <span className="badge b-sample">Coming soon</span>
        </div>
      ))}
    </div>
  );
}

function Music() {
  const [settings, set] = useSettings();
  const [, bump] = useState(0);
  const [msg, setMsg] = useState('');
  const sp = spotifyConnected();
  const am = appleConnected();

  const apple = async () => {
    setMsg('');
    try { await connectAppleMusic(); set({ music: 'apple' }); bump((x) => x + 1); } catch (e) { setMsg(e.message || 'Apple Music sign-in failed.'); }
  };

  return (
    <div className="conn-list">
      <div className="conn">
        <div>
          <b>Spotify</b>
          <p className="muted small">{sp ? 'Connected. Music keeps playing in the Spotify app; the guide lowers it, or pauses it on phones that block remote volume.' : spotifyReady() ? 'Needs Spotify Premium. Controls whichever device is playing.' : 'Not set up on this site yet.'}</p>
        </div>
        <div className="conn-actions">
          {sp ? (
            <>
              <label className="radio"><input type="radio" name="music" checked={settings.music === 'spotify'} onChange={() => set({ music: 'spotify' })} /> Use</label>
              <button type="button" className="btn small ghost" onClick={() => { disconnectSpotify(); if (settings.music === 'spotify') set({ music: 'none' }); bump((x) => x + 1); }}>Disconnect</button>
            </>
          ) : spotifyReady() && <button type="button" className="btn small spotify" onClick={connectSpotify}>Connect Spotify</button>}
        </div>
      </div>
      <div className="conn">
        <div>
          <b>Apple Music</b>
          <p className="muted small">{am ? 'Connected. Music plays inside RŌUTE, so the guide can fade it smoothly.' : 'Needs an Apple Music subscription. Plays your playlists inside RŌUTE.'}</p>
          {msg && <p className="warn">{msg}</p>}
        </div>
        <div className="conn-actions">
          {am ? (
            <>
              <label className="radio"><input type="radio" name="music" checked={settings.music === 'apple'} onChange={() => set({ music: 'apple' })} /> Use</label>
              <button type="button" className="btn small ghost" onClick={async () => { await disconnectAppleMusic(); if (settings.music === 'apple') set({ music: 'none' }); bump((x) => x + 1); }}>Disconnect</button>
            </>
          ) : <button type="button" className="btn small" onClick={apple}>Connect Apple Music</button>}
        </div>
      </div>
      <label className="radio none"><input type="radio" name="music" checked={settings.music === 'none'} onChange={() => set({ music: 'none' })} /> No music control</label>
    </div>
  );
}

export default function Connections() {
  const [status, setStatus] = useStored('connStatus', null);
  return (
    <div className="page narrow">
      <header className="intro">
        <p className="eyebrow">Account</p>
        <h1>Connected apps</h1>
        <p className="lede">Bring in your runs and rides, and choose the music the audio guide turns down while it talks.</p>
      </header>
      {status && (
        <p className={status.error ? 'warn' : 'ok-note'} role="status">
          {status.error ?? status.ok} <button type="button" className="linkish" onClick={() => setStatus(null)}>Dismiss</button>
        </p>
      )}
      <section className="card"><h3>Activity trackers</h3><Trackers /></section>
      <section className="card"><h3>Music</h3><Music /></section>
      <p className="muted small">Sign-in tokens for these apps are kept in this browser. Disconnect removes them.</p>
    </div>
  );
}

import { useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { fmtKm, fmtDuration, fmtPace, nearestOnPath, hav, pointAt } from '../geo.js';
import { useStored } from '../store.js';
import { Badge } from './ui.jsx';
import { useSettings } from './Profile.jsx';
import { buildCues, splitLine } from '../guide.js';
import { say, stopSpeaking, canSpeak, onSpeech } from '../voice.js';
import MusicBar from './MusicBar.jsx';
import { useReports, reportsOnRoute, conditionLabel } from '../conditions.js';
import { ReportForm, RateRoute } from './RouteFeedback.jsx';

const SPEEDS = [30, 60, 120];

export default function ActiveRun({ route, progress, setProgress, onExit, places = [] }) {
  const { prefs } = route;
  const surprise = prefs.mode === 'surprise';
  const [running, setRunning] = useState(false);
  const [speed, setSpeed] = useState(60);
  const [gps, setGps] = useState(false);
  const [gpsError, setGpsError] = useState('');
  const [elapsed, setElapsed] = useState(0); // simulated minutes
  const [feed, setFeed] = useState([]);
  const [reward, setReward] = useState(null);
  const [checkin, setCheckin] = useState(prefs.mode === 'explore');
  const [, setHistory] = useStored('history', []);
  const [, setVisits] = useStored('gpsVisits', {});
  const [, setDemoVisits] = useStored('demoVisits', {});
  const reports = useReports(route.trail.id);
  const ahead = useMemo(() => reportsOnRoute(route), [route.id, reports.active.length]);
  const [reportOpen, setReportOpen] = useState(false);
  const seen = useRef(new Set());
  const visited = useRef(new Set());
  const lastFix = useRef(null);
  const [settings, setSettings] = useSettings();
  const [spoken, setSpoken] = useState('');
  const said = useRef(new Set());
  const cues = useMemo(
    () => buildCues(route, { surroundings: settings.surroundings, places, activity: prefs.activity }),
    [route.id, settings.surroundings],
  );
  const guideOn = settings.audioGuide && canSpeak();

  useEffect(() => onSpeech(setSpoken), []);
  useEffect(() => () => stopSpeaking(), []);

  // Audio guide: speak each cue once as you reach it. Cues more than 300 m behind
  // (after a skip or a fast demo replay) are dropped rather than read out late.
  useEffect(() => {
    if (!guideOn || (!running && !gps)) return;
    for (const [i, c] of cues.entries()) {
      if (c.km > progress || said.current.has(i)) continue;
      said.current.add(i);
      if (c.kind !== 'turn' && c.kind !== 'finish' && progress - c.km > 0.3) continue;
      const text = c.kind === 'split' ? splitLine(c.split, elapsed || (c.split * route.pace), prefs.activity) : c.text;
      say(text, { urgent: c.urgent });
    }
  }, [progress, running, gps, guideOn]);

  const done = progress >= route.distance - 0.005;

  // Simulated movement
  useEffect(() => {
    if (!running || gps || done) return;
    const id = setInterval(() => {
      const dtMin = (0.25 * speed) / 60;
      setElapsed((e) => e + dtMin);
      setProgress((p) => Math.min(route.distance, p + dtMin / route.pace));
    }, 250);
    return () => clearInterval(id);
  }, [running, gps, speed, done]);

  // Real GPS movement
  useEffect(() => {
    if (!gps || done) return;
    if (!navigator.geolocation) { setGpsError('This device has no GPS access.'); setGps(false); return; }
    const t0 = Date.now() - elapsed * 60000;
    const id = navigator.geolocation.watchPosition(
      (pos) => {
        const p = [pos.coords.latitude, pos.coords.longitude];
        lastFix.current = p;
        const near = nearestOnPath(route.path, route.cum, p);
        if (near.d > 0.25) { setGpsError(`You are ${fmtKm(near.d)} from the route. Head to the start to begin.`); return; }
        setGpsError('');
        visited.current.add(Math.round(near.s * 10));
        setElapsed((Date.now() - t0) / 60000);
        setProgress((prev) => Math.max(prev, near.s));
      },
      (err) => { setGpsError(err.message || 'Location permission denied.'); setGps(false); },
      { enableHighAccuracy: true, maximumAge: 5000 },
    );
    return () => navigator.geolocation.clearWatch(id);
  }, [gps, done]);

  // Clues and stops as you pass them
  useEffect(() => {
    const events = [];
    route.clues.forEach((c, i) => {
      const key = `c${i}`;
      if (progress >= c.km && !seen.current.has(key)) { seen.current.add(key); events.push({ kind: 'clue', text: c.text, km: c.km }); }
    });
    route.stops.forEach((s) => {
      const key = `s${s.business.id}`;
      if (progress >= s.at - 0.15 && !seen.current.has(key)) {
        seen.current.add(key);
        events.push({ kind: 'stop', text: `${s.business.name} is just ahead${s.business.offer ? ` — ${s.business.offer.toLowerCase()}` : ''}.`, km: s.at, tier: s.business.tier });
      }
    });
    // Reported conditions: a heads-up about 300 m before you reach them.
    ahead.forEach((r) => {
      const key = `r${r.id}`;
      if (r.km == null || seen.current.has(key) || progress < r.km - 0.3 || progress > r.km) return;
      seen.current.add(key);
      const text = `${conditionLabel(r.type)} reported ${fmtKm(Math.max(0, r.km - progress))} ahead${r.note ? `: ${r.note}` : ''}.`;
      events.push({ kind: 'warn', text, km: r.km });
      if (guideOn && (running || gps)) say(text, { urgent: true });
    });
    if (events.length) setFeed((f) => [...events.reverse(), ...f]);
  }, [progress]);

  // Completion and verification
  useEffect(() => {
    if (!done || reward) return;
    setRunning(false);
    // Only a real GPS finish can be a verified visit: 80% of the route covered on GPS and the last fix
    // within 50 m of the finish. Demo playback is kept apart and never counts for the business.
    const demo = !gps;
    const coverage = gps ? Math.min(1, visited.current.size / Math.max(1, Math.round(route.distance * 10))) : 1;
    const endDist = gps && lastFix.current ? hav(lastFix.current, route.endPoint) : null;
    const verified = !demo && coverage >= 0.8 && endDist != null && endDist < 0.05;
    const code = `RTE-${Math.random().toString(36).slice(2, 6).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    const entry = {
      id: code, at: new Date().toISOString(), activity: prefs.activity, trail: route.trail.name,
      dest: route.dest?.name ?? null, destId: route.dest?.id ?? null, distance: route.distance,
      minutes: elapsed || route.minutes, gain: route.gain, kcal: route.kcal, verified, demo, mode: prefs.mode,
    };
    setHistory((h) => [entry, ...h].slice(0, 50));
    if (route.dest && verified) setVisits((v) => ({ ...v, [route.dest.id]: (v[route.dest.id] ?? 0) + 1 }));
    if (route.dest && demo) setDemoVisits((v) => ({ ...v, [route.dest.id]: (v[route.dest.id] ?? 0) + 1 }));
    const offer = route.dest?.offer;
    const base = { code, coverage, endDist, verified, demo, offer: null, url: null };
    // Demo playback still shows what the reward looks like, clearly marked as a preview.
    if ((verified || demo) && offer) {
      QRCode.toDataURL(`${location.origin}/#/redeem/${code}`, { margin: 1, width: 220, color: { dark: '#202c3b', light: '#ffffff' } })
        .then((url) => setReward({ ...base, url, offer }))
        .catch(() => setReward({ ...base, offer }));
    } else {
      setReward(base);
    }
  }, [done]);

  const nextClue = route.clues.find((c) => c.km > progress);
  const pct = Math.round((progress / route.distance) * 100);
  const remaining = route.distance - progress;
  const curPace = progress > 0.05 ? elapsed / progress : route.pace;

  if (done && reward) {
    return (
      <div className="panel-body">
        <p className="eyebrow">Route complete</p>
        <h1>{surprise && route.dest ? `You made it to ${route.dest.name}.` : 'Nice work.'}</h1>
        {surprise && route.dest && <div className="reveal"><Badge tier={route.dest.tier} /><p>{route.dest.perk}</p></div>}
        <div className="stats">
          <div className="stat"><span>Distance</span><b>{fmtKm(route.distance)}</b></div>
          <div className="stat"><span>Time</span><b>{fmtDuration(elapsed || route.minutes)}</b></div>
          <div className="stat"><span>{prefs.activity === 'ride' ? 'Speed' : 'Pace'}</span><b>{prefs.activity === 'ride' ? `${Math.round(60 / curPace)} km/h` : fmtPace(curPace)}</b></div>
          <div className="stat"><span>Energy</span><b>~{route.kcal} kcal</b></div>
        </div>
        {reward.offer ? (
          <section className={`reward ${reward.demo ? 'demo' : ''}`}>
            <div>
              <p className="eyebrow">{reward.demo ? 'Demo preview · not a real visit' : 'Verified visit · reward unlocked'}</p>
              <h3>{reward.offer}</h3>
              <p className="muted small">
                {reward.demo
                  ? `This is what the reward looks like. Demo playback doesn't unlock it and isn't counted as a visit to ${route.dest.name}. Use your GPS on a real ${prefs.activity} to earn it.`
                  : `Show this code at ${route.dest.name} within 3 hours. Route coverage ${Math.round(reward.coverage * 100)}%, finish confirmed at the door.`}
              </p>
              <p className="code">{reward.demo ? 'DEMO' : reward.code}</p>
            </div>
            {reward.url && !reward.demo && <img src={reward.url} alt={`Reward code ${reward.code}`} width="160" height="160" />}
          </section>
        ) : !reward.demo && !reward.verified && route.dest ? (
          <p className="warn">
            We couldn't verify this visit, so it isn't counted for {route.dest.name} and no reward unlocks.{' '}
            {reward.coverage < 0.8 ? `GPS tracked ${Math.round(reward.coverage * 100)}% of the route; at least 80% is needed.` : ''}
            {reward.endDist == null ? ' We had no GPS fix at the finish.' : reward.endDist >= 0.05 ? ` Your last GPS fix was ${fmtKm(reward.endDist)} from the finish.` : ''}
          </p>
        ) : (
          <p className="muted">Saved to your history{reward.demo ? ' as a demo run' : ''}.{route.dest && !route.dest.offer ? ` ${route.dest.name} has no active offer today.` : ''}</p>
        )}
        <RateRoute runId={reward.code} route={route} />
        <button className="btn primary big cta" onClick={onExit}>Done</button>
      </div>
    );
  }

  return (
    <div className="panel-body">
      <button className="back" onClick={onExit}>&larr; End {prefs.activity}</button>
      <p className="eyebrow">{surprise ? 'Surprise route' : route.dest ? `To ${route.dest.name}` : route.trail.name}</p>
      <div className="live">
        <div className="live-big"><b>{progress.toFixed(2)}</b><span>km of {route.distance.toFixed(1)}</span></div>
        <div className="bar"><i style={{ width: `${pct}%` }} /></div>
        <div className="stats compact">
          <div className="stat"><span>Time</span><b>{fmtDuration(elapsed)}</b></div>
          <div className="stat"><span>{prefs.activity === 'ride' ? 'Speed' : 'Pace'}</span><b>{prefs.activity === 'ride' ? `${Math.round(60 / curPace)} km/h` : fmtPace(curPace)}</b></div>
          <div className="stat"><span>To go</span><b>{fmtKm(remaining)}</b></div>
        </div>
      </div>

      {surprise && nextClue && <p className="hint">Next clue unlocks at {fmtKm(nextClue.km)}.</p>}

      <div className="actions">
        {!gps && <button className="btn primary big cta" onClick={() => setRunning(!running)}>{running ? 'Pause' : progress > 0 ? 'Resume' : 'Start'}</button>}
        <button className={`btn ${gps ? 'primary big' : 'ghost'}`} onClick={() => { setGps(!gps); setRunning(false); }}>{gps ? 'Stop GPS tracking' : 'Use my GPS'}</button>
      </div>
      {!gps && (
        <div className="sim">
          <span className="muted small">Demo playback speed</span>
          {SPEEDS.map((s) => <button key={s} className={`chip ${speed === s ? 'on' : ''}`} onClick={() => setSpeed(s)}>{s}&times;</button>)}
        </div>
      )}
      {gpsError && <p className="warn">{gpsError}</p>}
      {!gps && <p className="muted small">Demo playback is for trying the app. It doesn't count as a visit or unlock rewards.</p>}

      {reportOpen ? (
        <ReportForm
          where={gps && lastFix.current ? 'at your GPS position' : `at ${fmtKm(progress)} on this route`}
          onSubmit={(r) => { reports.add({ ...r, pos: gps && lastFix.current ? lastFix.current : pointAt(route.path, route.cum, progress) }); setReportOpen(false); setFeed((f) => [{ kind: 'warn', text: `Thanks. You reported ${conditionLabel(r.type).toLowerCase()} here.`, km: progress }, ...f]); }}
          onCancel={() => setReportOpen(false)}
        />
      ) : (
        <button type="button" className="btn ghost small" onClick={() => setReportOpen(true)}>Report a problem here</button>
      )}

      <section className="card guide">
        <div className="guide-top">
          <h3>Audio guide</h3>
          {canSpeak()
            ? <button type="button" role="switch" aria-checked={settings.audioGuide} aria-label="Audio guide" className={`switch ${settings.audioGuide ? 'on' : ''}`} onClick={() => { if (settings.audioGuide) stopSpeaking(); setSettings({ audioGuide: !settings.audioGuide }); }}><i /></button>
            : <span className="muted small">This browser can't speak</span>}
        </div>
        {guideOn && <p className="muted small">{spoken ? <>&ldquo;{spoken}&rdquo;</> : 'Turns, checkpoints and splits are read out as you go.'}</p>}
        <label className="toggle"><input type="checkbox" checked={settings.surroundings} onChange={(e) => setSettings({ surroundings: e.target.checked })} /> Tell me about my surroundings</label>
        <MusicBar />
      </section>

      <section className="card">
        <h3>Safety</h3>
        <label className="toggle"><input type="checkbox" checked={checkin} onChange={(e) => setCheckin(e.target.checked)} /> Check in with my emergency contact if I stop moving for 10 min</label>
        <p className="muted small">{route.trail.lit}.</p>
      </section>

      <section className="feed">
        {feed.length === 0 && <p className="muted small">Clues and stops appear here as you move.</p>}
        {feed.map((f, i) => (
          <div key={i} className={`feed-item ${f.kind}`}>
            <span>{fmtKm(f.km)}</span>
            <p>{f.kind === 'clue' ? '✨ ' : f.kind === 'warn' ? '⚠ ' : ''}{f.text}{f.tier && f.tier !== 'organic' ? <em> Sponsored</em> : null}</p>
          </div>
        ))}
      </section>
    </div>
  );
}


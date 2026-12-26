import { useState } from 'react';
import { useStored } from '../store.js';
import { clearRuns } from '../activity.js';
import { fmtKm, fmtDuration, fmtPace } from '../geo.js';
import { summarise } from '../integrations/strava.js';
import { Trackers, useFeed } from './Connections.jsx';
import { progressFor, useRatings, useConditions, useRecs } from '../community.js';

export default function You({ city }) {
  const [history] = useStored('history', []);
  const [clearing, setClearing] = useState(false);
  const [clearError, setClearError] = useState('');
  const clear = () => { setClearing(false); setClearError(''); clearRuns().catch((e) => setClearError(e.message)); };
  const [goal, setGoal] = useStored('goal', 20);
  const { feed } = useFeed();
  const tracked = feed?.activities ?? [];
  // Everything we know: routes done in RŌUTE plus the tracker feed. Routes you also recorded
  // on your tracker (same day, distance within 5%) are counted once.
  const own = history.map((h) => ({ ...h, source: 'route' }));
  const dup = (a) => own.some((h) => h.at.slice(0, 10) === a.at.slice(0, 10) && Math.abs(h.distance - a.distance) / a.distance < 0.05);
  const all = [...own, ...tracked.filter((a) => !dup(a))];
  const stats = summarise(all);
  const month = summarise(all.filter((a) => Date.now() - new Date(a.at) < 30 * 86400000));
  const sourceNote = feed?.source === 'strava' ? 'Includes your Strava activities.' : feed?.source === 'sample' ? 'Includes sample activities, not your real data.' : 'Connect a tracker to include runs and rides you record elsewhere.';

  const weekStart = new Date();
  weekStart.setHours(0, 0, 0, 0);
  weekStart.setDate(weekStart.getDate() - ((weekStart.getDay() + 6) % 7));
  const thisWeek = all.filter((h) => new Date(h.at) >= weekStart).reduce((n, h) => n + h.distance, 0);
  const pct = Math.min(100, (thisWeek / goal) * 100);

  const places = new Set(history.map((h) => h.destId).filter(Boolean)).size;
  const [ratings] = useRatings();
  const [conditions] = useConditions();
  const [recs] = useRecs();
  const game = progressFor({ history, ratings, conditions, recs, city });

  return (
    <div className="page">
      <header className="intro">
        <p className="eyebrow">Your activity</p>
        <h1>{history.length ? `${places} place${places === 1 ? '' : 's'} discovered so far.` : 'Your first route is waiting.'}</h1>
      </header>

      <section className="card goal">
        <div className="goal-top">
          <h3>This week</h3>
          <label className="small">Goal
            <select value={goal} onChange={(e) => setGoal(Number(e.target.value))}>
              {[10, 15, 20, 30, 40, 60, 100].map((g) => <option key={g} value={g}>{g} km</option>)}
            </select>
          </label>
        </div>
        <div className="ring-row">
          <svg viewBox="0 0 120 120" className="ring" aria-hidden="true">
            <circle cx="60" cy="60" r="50" className="ring-bg" />
            <circle cx="60" cy="60" r="50" className="ring-fg" strokeDasharray={`${(pct / 100) * 314} 314`} transform="rotate(-90 60 60)" />
          </svg>
          <div>
            <b className="big-num">{thisWeek.toFixed(1)} km</b>
            <p className="muted small">of {goal} km · {Math.round(pct)}%</p>
          </div>
        </div>
      </section>

      <section className="card challenges">
        <div className="goal-top">
          <h3>Challenges</h3>
          <span className="pts"><b>{game.points}</b> pts{game.streak ? ` · ${game.streak}-week discovery streak` : ''}</span>
        </div>
        <p className="muted small">Points for trying new trails (+25) and places (+15), rating routes (+5), reporting conditions (+10) and recommending routes (+20).</p>
        <h4>This week</h4>
        <ul className="ch-list">
          {game.weekly.map((c) => (
            <li key={c.id} className={c.done ? 'done' : ''}>
              <span className="ch-check" aria-hidden="true">{c.done ? '✓' : ''}</span>
              <span className="ch-body"><b>{c.title}</b><span className="muted small">{Math.min(c.have, c.need)} of {c.need} · +{c.pts} pts{c.suggest && !c.done ? ` · try ${c.suggest.name}` : ''}</span></span>
            </li>
          ))}
        </ul>
        <h4>Badges</h4>
        <div className="badge-grid">
          {game.badges.map((b) => (
            <div key={b.id} className={`badge-tile ${b.done ? 'done' : ''}`} title={b.hint}>
              <b>{b.title}</b>
              <span className="muted small">{b.hint}</span>
              <span className="meter" aria-label={`${Math.min(b.have, b.need)} of ${b.need}`}><i style={{ width: `${Math.min(100, (b.have / b.need) * 100)}%` }} /></span>
            </div>
          ))}
        </div>
      </section>

      <div className="kpis">
        <div className="kpi"><span>Last 30 days</span><b>{fmtKm(month.km)}</b><small>{month.count} activit{month.count === 1 ? 'y' : 'ies'}</small></div>
        <div className="kpi"><span>Average run pace</span><b>{stats.avgPace ? fmtPace(stats.avgPace) : '—'}</b><small>{stats.runKm ? `over ${fmtKm(stats.runKm)} of running` : 'no runs yet'}</small></div>
        <div className="kpi"><span>Best run pace</span><b>{stats.best ? fmtPace(stats.best.minutes / stats.best.distance) : '—'}</b><small>{stats.best ? `${fmtKm(stats.best.distance)} · ${new Date(stats.best.at).toLocaleDateString()}` : '1 km or longer'}</small></div>
        <div className="kpi"><span>Average ride speed</span><b>{stats.avgSpeed ? `${stats.avgSpeed.toFixed(1)} km/h` : '—'}</b><small>{stats.rideKm ? `over ${fmtKm(stats.rideKm)}` : 'no rides yet'}</small></div>
      </div>
      <p className="muted small kpi-note">{sourceNote} Pace is total moving time divided by total distance.</p>

      <div className="section-head"><h2>History</h2>{history.length > 0 && !clearing && <button className="btn ghost small" onClick={() => setClearing(true)}>Clear</button>}</div>
      {clearing && (
        <div className="actions">
          <span className="warn inline">This deletes every run, and can't be undone.</span>
          <button type="button" className="btn small primary" onClick={clear}>Yes, clear history</button>
          <button type="button" className="btn small ghost" onClick={() => setClearing(false)}>Cancel</button>
        </div>
      )}
      {clearError && <p className="warn">{clearError}</p>}
      {history.length === 0 && <p className="muted">Complete a route and it shows up here, with any rewards you earned.</p>}
      <div className="history">
        {history.map((h) => (
          <div key={h.id} className="h-item">
            <div>
              <b>{h.dest ?? h.trail}</b>
              <p className="muted small">{new Date(h.at).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })} · {h.activity === 'ride' ? 'Ride' : 'Run'} · {h.trail}{h.mode === 'surprise' ? ' · Surprise' : ''}</p>
            </div>
            <div className="h-stats">
              <span>{fmtKm(h.distance)}</span>
              <span>{fmtDuration(h.minutes)}</span>
              {h.verified && h.dest && <span className="badge b-organic">Verified</span>}
            </div>
          </div>
        ))}
      </div>

      {tracked.length > 0 && (
        <>
          <div className="section-head"><h2>From your tracker</h2><span className="muted small">{feed.source === 'sample' ? 'Sample data' : 'Strava'}</span></div>
          <div className="history">
            {tracked.slice(0, 8).map((a) => (
              <div key={a.id} className="h-item">
                <div>
                  <b>{a.name}</b>
                  <p className="muted small">{new Date(a.at).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })} · {a.activity === 'ride' ? 'Ride' : 'Run'}</p>
                </div>
                <div className="h-stats">
                  <span>{fmtKm(a.distance)}</span>
                  <span>{a.activity === 'ride' ? `${(a.distance / (a.minutes / 60)).toFixed(1)} km/h` : fmtPace(a.minutes / a.distance)}</span>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      <div className="section-head"><h2>Keep your tracker</h2><a className="small" href="#/connections">Connected apps</a></div>
      <p className="muted small">RŌUTE focuses on discovery. Connect the app you already use and your distance and pace are worked out from your real activities.</p>
      <Trackers />

      <section className="card premium">
        <p className="eyebrow">RŌUTE Plus</p>
        <h3>More routes, more places, more people.</h3>
        <ul>
          <li>Advanced route customisation and saved collections</li>
          <li>Members-only social events</li>
          <li>Travel mode: plan routes in a new city before you land</li>
          <li>Live location sharing and safety check-ins</li>
          <li>Training insights</li>
        </ul>
        <button className="btn primary">Try free for 14 days</button>
      </section>
    </div>
  );
}

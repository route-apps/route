import { useStored } from '../store.js';
import { fmtKm, fmtDuration, fmtPace } from '../geo.js';

const SERVICES = ['Strava', 'Garmin Connect', 'Apple Health', 'Google Fit'];

export default function You() {
  const [history, setHistory] = useStored('history', []);
  const [goal, setGoal] = useStored('goal', 20);
  const [links, setLinks] = useStored('links', []);

  const weekStart = new Date();
  weekStart.setHours(0, 0, 0, 0);
  weekStart.setDate(weekStart.getDate() - ((weekStart.getDay() + 6) % 7));
  const thisWeek = history.filter((h) => new Date(h.at) >= weekStart).reduce((n, h) => n + h.distance, 0);
  const pct = Math.min(100, (thisWeek / goal) * 100);

  const runs = history.filter((h) => h.activity === 'run');
  const longest = history.reduce((m, h) => (h.distance > (m?.distance ?? 0) ? h : m), null);
  const fastest = runs.reduce((m, h) => (h.minutes / h.distance < (m ? m.minutes / m.distance : Infinity) ? h : m), null);
  const places = new Set(history.map((h) => h.destId).filter(Boolean)).size;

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

      <div className="kpis">
        <div className="kpi"><span>Routes completed</span><b>{history.length}</b></div>
        <div className="kpi"><span>Total distance</span><b>{fmtKm(history.reduce((n, h) => n + h.distance, 0))}</b></div>
        <div className="kpi"><span>Longest</span><b>{longest ? fmtKm(longest.distance) : '—'}</b></div>
        <div className="kpi"><span>Best run pace</span><b>{fastest ? fmtPace(fastest.minutes / fastest.distance) : '—'}</b></div>
      </div>

      <div className="section-head"><h2>History</h2>{history.length > 0 && <button className="btn ghost small" onClick={() => setHistory([])}>Clear</button>}</div>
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

      <div className="section-head"><h2>Keep your tracker</h2></div>
      <p className="muted small">Detour focuses on discovery. Connect the app you already use and your activities sync both ways.</p>
      <div className="links">
        {SERVICES.map((s) => {
          const on = links.includes(s);
          return (
            <button key={s} className={`link ${on ? 'on' : ''}`} onClick={() => setLinks(on ? links.filter((x) => x !== s) : [...links, s])}>
              <span>{s}</span><small>{on ? 'Connected' : 'Connect'}</small>
            </button>
          );
        })}
      </div>

      <section className="card premium">
        <p className="eyebrow">Detour Plus</p>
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

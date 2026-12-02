import { useState } from 'react';
import { planRoute } from '../planner.js';
import { destTypesFor } from '../data.js';
import { fmtKm, fmtDuration, fmtPace } from '../geo.js';
import { useStored } from '../store.js';
import { StopCard, Seg } from './ui.jsx';

const MODES = [
  { id: 'destination', label: 'Destination', hint: 'End somewhere worth it' },
  { id: 'surprise', label: 'Surprise me', hint: 'Destination stays hidden' },
  { id: 'social', label: 'Social', hint: 'Matched with your pace' },
  { id: 'explore', label: 'Solo explore', hint: 'Just a good route' },
];

export const DEFAULT_PREFS = {
  activity: 'run', distance: 7, difficulty: 'moderate', scenery: ['waterfront'],
  destType: 'cafe', mode: 'destination', groupSize: 1, startHour: 9,
};

export default function Discover({ city, route, setRoute, onStart }) {
  const [prefs, setPrefs] = useStored('prefs', DEFAULT_PREFS);
  const [seed, setSeed] = useState(0);
  const [empty, setEmpty] = useState(false);
  const set = (k, v) => setPrefs((p) => ({ ...p, [k]: v }));
  const destTypes = destTypesFor(city);
  // Saved choices may come from another city: fall back to options this city has.
  const destType = destTypes.some((d) => d.id === prefs.destType) ? prefs.destType : 'any';
  const scenery = prefs.scenery.filter((s) => city.scenery.includes(s));

  const generate = (nextSeed = 0) => {
    const p = { ...prefs, city: city.id, destType, scenery, groupSize: prefs.mode === 'social' ? Math.max(prefs.groupSize, 6) : prefs.groupSize };
    const r = planRoute(p, nextSeed);
    setSeed(nextSeed);
    setEmpty(!r);
    setRoute(r);
  };

  if (route) return <RouteDetails route={route} onBack={() => setRoute(null)} onShuffle={() => generate(seed + 1)} onStart={onStart} />;

  const maxKm = prefs.activity === 'ride' ? 30 : 15;

  return (
    <div className="panel-body">
      <header className="intro">
        <p className="eyebrow">{city.name} pilot</p>
        <h1>The city feels different this way.</h1>
        <p className="serif">A little further. A little closer.</p>
        <p className="lede">Tell us how far and how you feel. We'll plan a route through the city's best stretches, ending somewhere worth arriving at.</p>
      </header>

      <form className="planner" onSubmit={(e) => { e.preventDefault(); generate(0); }}>
        <Field label="Activity">
          <Seg value={prefs.activity} onChange={(v) => setPrefs((p) => ({ ...p, activity: v, distance: v === 'ride' ? Math.max(p.distance, 12) : Math.min(p.distance, 15) }))}
            options={[{ id: 'run', label: 'Run' }, { id: 'ride', label: 'Ride' }]} />
        </Field>

        <Field label="Mode">
          <div className="modes">
            {MODES.map((m) => (
              <button type="button" key={m.id} className={`mode ${prefs.mode === m.id ? 'on' : ''}`} onClick={() => set('mode', m.id)}>
                <b>{m.label}</b><span>{m.hint}</span>
              </button>
            ))}
          </div>
        </Field>

        <Field label={`Distance · ${prefs.distance} km`}>
          <input type="range" min={prefs.activity === 'ride' ? 5 : 2} max={maxKm} step={0.5} value={prefs.distance}
            onChange={(e) => set('distance', Number(e.target.value))} />
        </Field>

        <Field label="Difficulty">
          <Seg value={prefs.difficulty} onChange={(v) => set('difficulty', v)}
            options={[{ id: 'easy', label: 'Easy' }, { id: 'moderate', label: 'Moderate' }, { id: 'hard', label: 'Hard' }]} />
        </Field>

        <Field label="Scenery">
          <div className="chips">
            {city.scenery.map((s) => (
              <button type="button" key={s} className={`chip ${scenery.includes(s) ? 'on' : ''}`}
                onClick={() => set('scenery', scenery.includes(s) ? scenery.filter((x) => x !== s) : [...scenery, s])}>
                {s}
              </button>
            ))}
          </div>
        </Field>

        {prefs.mode !== 'explore' && (
          <Field label="End at">
            <div className="chips">
              {destTypes.map((d) => (
                <button type="button" key={d.id} className={`chip ${destType === d.id ? 'on' : ''}`} onClick={() => set('destType', d.id)}>{d.label}</button>
              ))}
            </div>
          </Field>
        )}

        <div className="row2">
          <Field label="Start time">
            <select value={prefs.startHour} onChange={(e) => set('startHour', Number(e.target.value))}>
              {Array.from({ length: 16 }, (_, i) => i + 6).map((h) => <option key={h} value={h}>{`${h}:00`}</option>)}
            </select>
          </Field>
          {prefs.mode === 'social' && (
            <Field label="Group size">
              <select value={Math.max(prefs.groupSize, 6)} onChange={(e) => set('groupSize', Number(e.target.value))}>
                {[4, 6, 8, 10, 12].map((n) => <option key={n} value={n}>{n} people</option>)}
              </select>
            </Field>
          )}
        </div>

        <button className="btn primary big" type="submit">Plan my route</button>
        {empty && <p className="warn">No route fits all of that. Try another destination type, a later start time or a different distance.</p>}
      </form>
    </div>
  );
}

function Field({ label, children }) {
  return (
    <div className="field">
      <span className="field-label">{label}</span>
      {children}
    </div>
  );
}

function RouteDetails({ route, onBack, onShuffle, onStart }) {
  const { prefs } = route;
  const surprise = prefs.mode === 'surprise';
  const [reports, setReports] = useStored(`reports:${route.trail.id}`, []);
  const [reporting, setReporting] = useState(false);
  const [note, setNote] = useState('');

  const submitReport = (e) => {
    e.preventDefault();
    if (!note.trim()) return;
    setReports((r) => [{ note: note.trim(), at: new Date().toISOString() }, ...r].slice(0, 10));
    setNote('');
    setReporting(false);
  };

  return (
    <div className="panel-body">
      <button className="back" onClick={onBack}>&larr; Change preferences</button>

      {surprise ? (
        <header className="route-head">
          <p className="eyebrow">Surprise route · {prefs.activity === 'ride' ? 'Ride' : 'Run'}</p>
          <h1>Your destination is {fmtKm(route.distance)} away.</h1>
          <p className="lede">Follow the route to reveal it. The map shows the next stretch only; clues unlock as you go.</p>
        </header>
      ) : (
        <header className="route-head">
          <p className="eyebrow">{route.trail.area}</p>
          <h1>{route.dest ? <>{route.trail.name} <span className="arrow">&rarr;</span> {route.dest.name}</> : route.trail.name}</h1>
        </header>
      )}

      <div className="stats">
        <Stat k="Distance" v={fmtKm(route.distance)} />
        <Stat k="Time" v={fmtDuration(route.minutes)} />
        <Stat k={prefs.activity === 'ride' ? 'Speed' : 'Pace'} v={prefs.activity === 'ride' ? `${Math.round(60 / route.pace)} km/h` : fmtPace(route.pace)} />
        <Stat k="Climb" v={`${route.gain} m`} />
        <Stat k="Energy" v={`~${route.kcal} kcal`} />
      </div>

      <div className="actions">
        <button className="btn primary big" onClick={onStart}>Start {prefs.activity === 'ride' ? 'ride' : 'run'}</button>
        <button className="btn ghost" onClick={onShuffle}>Another route</button>
      </div>

      {route.group && (
        <section className="card">
          <h3>Your group</h3>
          <p className="muted">Matched with {route.group.length} {prefs.activity === 'ride' ? 'riders' : 'runners'} near your pace, meeting at the start at {prefs.startHour}:00.</p>
          <div className="avatars">
            {route.group.map((m) => (
              <span key={m.name} className="avatar" title={`${m.name} · ${fmtPace(m.pace)}`}>{m.name[0]}<small>{m.name}</small></span>
            ))}
          </div>
        </section>
      )}

      {!surprise && route.dest && (
        <section>
          <h3>Destination</h3>
          <StopCard business={route.dest} role="destination" elig={route.destElig} />
        </section>
      )}

      {route.stops.length > 0 && (
        <section>
          <h3>Along the way</h3>
          {route.stops.map((s) => (
            <StopCard key={s.business.id} business={s.business} role="stop" at={s.at} elig={s.elig} />
          ))}
        </section>
      )}

      <section className="card note">
        <h3>Why this route</h3>
        <p className="muted">
          Picked from {route.considered} options on distance, scenery and difficulty. Sponsored places never move a route up the list.
          They only appear when they pass the same checks as everyone else.
        </p>
      </section>

      <section className="card">
        <h3>Safety</h3>
        <ul className="safety">
          <li><b>Surface</b>{route.trail.surface}</li>
          <li><b>Lighting</b>{route.trail.lit}</li>
          <li><b>Reports</b>{reports.length ? `${reports.length} recent community report${reports.length > 1 ? 's' : ''}` : 'No recent issues reported'}</li>
        </ul>
        {reports.slice(0, 3).map((r) => (
          <p key={r.at} className="report">&ldquo;{r.note}&rdquo; <span>{new Date(r.at).toLocaleDateString()}</span></p>
        ))}
        {reporting ? (
          <form onSubmit={submitReport} className="report-form">
            <input autoFocus value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Path flooded near the pool" maxLength={140} />
            <button className="btn small" type="submit">Send</button>
          </form>
        ) : (
          <button className="btn ghost small" onClick={() => setReporting(true)}>Report an issue on this route</button>
        )}
      </section>
    </div>
  );
}

function Stat({ k, v }) {
  return (
    <div className="stat"><span>{k}</span><b>{v}</b></div>
  );
}


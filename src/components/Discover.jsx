import { useEffect, useMemo, useState } from 'react';
import { useReports, reportsOnRoute, blocksPath } from '../conditions.js';
import { ReportForm, ConditionsList, TasteNote } from './RouteFeedback.jsx';
import { planRoute, STEEPNESS } from '../planner.js';
import { locate, useLocation } from '../location.js';
import { hav } from '../geo.js';
import { ELEVATION_CREDIT } from '../elevation.js';
import { morph } from '../motion.js';
import { destTypesFor } from '../data.js';
import { fmtKm, fmtDuration, fmtPace } from '../geo.js';
import { useStored } from '../store.js';
import { StopCard, Seg } from './ui.jsx';
import Wishlist from './Wishlist.jsx';

const MODES = [
  { id: 'destination', label: 'Destination', hint: 'End somewhere worth it' },
  { id: 'surprise', label: 'Surprise me', hint: 'Destination stays hidden' },
  { id: 'social', label: 'Social', hint: 'Matched with your pace' },
  { id: 'explore', label: 'Solo explore', hint: 'Just a good route' },
];

export const DEFAULT_PREFS = {
  activity: 'run', distance: 7, difficulty: 'moderate', scenery: ['waterfront'],
  destType: 'cafe', mode: 'destination', groupSize: 1, startHour: 9,
  steepness: 'any', start: 'anywhere', startWithinKm: 3,
};

export default function Discover({ city, route, setRoute, onStart }) {
  const [stored, setPrefs] = useStored('prefs', DEFAULT_PREFS);
  const prefs = { ...DEFAULT_PREFS, ...stored };
  const loc = useLocation();
  // A location in another city can't be used to start a route here.
  const inCity = loc.pos && hav(loc.pos, city.center) < 40;
  const wantsLoc = prefs.start !== 'anywhere';
  useEffect(() => { if (wantsLoc && !loc.pos && !loc.loading && !loc.error) locate(); }, [wantsLoc]);
  const [seed, setSeed] = useState(0);
  const [empty, setEmpty] = useState(false);
  // A specific wishlist place to end at (set by "Route here"); "Another route" keeps it.
  const [target, setTarget] = useState(null);
  const set = (k, v) => setPrefs((p) => ({ ...p, [k]: v }));
  const hasWish = city.businesses.some((b) => b.wished);
  const destTypes = hasWish ? [{ id: 'wishlist', label: 'My wishlist' }, ...destTypesFor(city)] : destTypesFor(city);
  // Saved choices may come from another city: fall back to options this city has.
  const destType = destTypes.some((d) => d.id === prefs.destType) ? prefs.destType : 'any';
  const scenery = prefs.scenery.filter((s) => city.scenery.includes(s));

  const generate = (nextSeed = 0, destId = target) => {
    const p = { ...prefs, city: city.id, destType, scenery, groupSize: prefs.mode === 'social' ? Math.max(prefs.groupSize, 6) : prefs.groupSize };
    if (destId) Object.assign(p, { destId, mode: p.mode === 'explore' ? 'destination' : p.mode });
    const origin = wantsLoc && inCity ? loc.pos : null;
    const r = planRoute(wantsLoc && !origin ? { ...p, start: 'anywhere' } : p, nextSeed, origin);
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

      <Wishlist city={city} onPlan={(w) => { const id = w.placeId ?? w.id; setTarget(id); generate(0, id); }} />

      <form className="planner" onSubmit={(e) => { e.preventDefault(); setTarget(null); generate(0, null); }}>
        <Field label="Activity">
          <Seg value={prefs.activity} onChange={(v) => setPrefs((p) => ({ ...p, activity: v, distance: v === 'ride' ? Math.max(p.distance, 12) : Math.min(p.distance, 15) }))}
            options={[{ id: 'run', label: 'Run' }, { id: 'ride', label: 'Ride' }]} />
        </Field>

        <Field label="Mode">
          <div className="modes">
            {MODES.map((m) => (
              <button type="button" key={m.id} className={`mode ${prefs.mode === m.id ? 'on' : ''}`} style={prefs.mode === m.id ? { viewTransitionName: 'mode-card' } : undefined}
                onClick={() => prefs.mode !== m.id && morph(() => set('mode', m.id), 'seg')}>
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

        <Field label="Steepness">
          <Seg value={prefs.steepness} onChange={(v) => set('steepness', v)}
            options={[{ id: 'flat', label: `Flat (≤${STEEPNESS.flat}%)` }, { id: 'rolling', label: `Rolling (≤${STEEPNESS.rolling}%)` }, { id: 'any', label: 'Any hills' }]} />
        </Field>

        <Field label={prefs.start === 'within' ? `Start · within ${prefs.startWithinKm} km of me` : 'Start'}>
          <Seg value={prefs.start} onChange={(v) => set('start', v)}
            options={[{ id: 'anywhere', label: 'Anywhere' }, { id: 'here', label: 'From me' }, { id: 'within', label: 'Near me' }]} />
          {prefs.start === 'within' && (
            <input type="range" min={0.5} max={15} step={0.5} value={prefs.startWithinKm} aria-label="How far away the start can be"
              onChange={(e) => set('startWithinKm', Number(e.target.value))} />
          )}
          {wantsLoc && (
            loc.loading ? <p className="loc-note">Finding you…</p>
              : loc.error ? <p className="loc-note warn">{loc.error} <button type="button" className="linkish" onClick={locate}>Try again</button></p>
                : loc.pos && !inCity ? <p className="loc-note warn">You're not in {city.name} right now, so routes will start anywhere in the city.</p>
                  : loc.pos ? <p className="loc-note">{prefs.start === 'here' ? 'Routes will start at the nearest trail point to you.' : `Routes will start within ${prefs.startWithinKm} km of you.`} Your location stays on this device.</p>
                    : null
          )}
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

        <button className="btn primary big cta" type="submit">Plan my route</button>
        {empty && <p className="warn">No route fits all of that. Try another destination type, a later start time, a different distance{wantsLoc ? ' or a wider start distance' : ''}.</p>}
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
  const { active, add, clear } = useReports(route.trail.id);
  const reports = useMemo(() => reportsOnRoute(route), [route.id, active.length]);
  const blocking = reports.filter(blocksPath);
  const [reporting, setReporting] = useState(false);
  const [ratings] = useStored('routeRatings', {});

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
        {route.profile && <Stat k="Steepest" v={`${Math.abs(route.profile.maxGrade)}%`} />}
        <Stat k="Energy" v={`~${route.kcal} kcal`} />
      </div>

      {route.toStart != null && route.origin && (
        <p className="loc-note">The start is {fmtKm(route.toStart)} from you{route.toStart > 0.05 ? ' (dotted line on the map)' : ''}.</p>
      )}

      {!surprise && route.profile && <ElevationProfile profile={route.profile} />}

      <div className="actions">
        <button className="btn primary big cta" onClick={onStart}>Start {prefs.activity === 'ride' ? 'ride' : 'run'}</button>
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
          Picked from {route.considered} options on distance, scenery, difficulty and steepness{route.tasteBoosted ? ', and routes you rated highly' : ''}.
          {route.wishPick ? ' It ends at a place on your wishlist.' : ''}{' '}
          Routes with reported construction or closures move down. Sponsored places never move a route up the list.
          They only appear when they pass the same checks as everyone else.
        </p>
        {!surprise && <TasteNote route={route} all={ratings} />}
      </section>

      <section className="card">
        <h3>Route conditions</h3>
        <ul className="safety">
          <li><b>Surface</b>{route.trail.surface}</li>
          <li><b>Lighting</b>{route.trail.lit}</li>
          <li><b>Reports</b>{reports.length ? `${reports.length} active community report${reports.length > 1 ? 's' : ''}` : 'No current issues reported'}</li>
        </ul>
        {blocking.length > 0 && <p className="warn">Construction or a closure was reported on this route. We picked it because nothing else fit as well; expect a detour.</p>}
        <ConditionsList reports={reports} onClear={clear} />
        {reporting ? (
          <ReportForm where="on this route" onSubmit={(r) => { add(r); setReporting(false); }} onCancel={() => setReporting(false)} />
        ) : (
          <button className="btn ghost small" onClick={() => setReporting(true)}>Report a problem on this route</button>
        )}
        <p className="muted small">Reports expire on their own (construction after 2 weeks, flooding after 3 days). During a run you can report the exact spot.</p>
      </section>
    </div>
  );
}

function ElevationProfile({ profile }) {
  const { points, low, high, gain, loss, maxGrade } = profile;
  const W = 400;
  const H = 84;
  const span = Math.max(10, high - low);
  const total = points.at(-1).km || 1;
  const xy = points.map((p) => [(p.km / total) * W, H - 6 - ((p.ele - low) / span) * (H - 16)]);
  const line = xy.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('');
  return (
    <section className="elev" aria-label={`Elevation from ${low} to ${high} metres, ${gain} metres of climbing`}>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-hidden="true">
        <path className="area" d={`${line}L${W} ${H}L0 ${H}Z`} />
        <path className="line" d={line} vectorEffect="non-scaling-stroke" />
      </svg>
      <div className="elev-meta">
        <span><b>{gain} m</b> up · <b>{loss} m</b> down</span>
        <span>{low}–{high} m · steepest <b>{Math.abs(maxGrade)}%</b></span>
      </div>
      <p className="muted small">{ELEVATION_CREDIT}</p>
    </section>
  );
}

function Stat({ k, v }) {
  return (
    <div className="stat"><span>{k}</span><b>{v}</b></div>
  );
}


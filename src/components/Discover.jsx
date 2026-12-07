import { useEffect, useState } from 'react';
import { planRoute, opensToday } from '../planner.js';
import { BANDS, LEVELS, LEVEL_SUMMARY, PACES, levelIndex } from '../difficulty.js';
import { locate, useLocation } from '../location.js';
import { hav } from '../geo.js';
import { ELEVATION_CREDIT } from '../elevation.js';
import { morph } from '../motion.js';
import { destTypesFor } from '../data.js';
import { fmtKm, fmtDuration, fmtPace } from '../geo.js';
import { useStored } from '../store.js';
import { StopCard, Seg } from './ui.jsx';
import { plannerContext, prefsFor, conditionsOnRoute } from '../community.js';
import { ChallengeNudge, Favourites, RunnerPicks, RunInterests, RouteActions, RouteConditions, YourRating } from './RouteExtras.jsx';
import Wishlist from './Wishlist.jsx';

const MODES = [
  { id: 'destination', label: 'Destination', hint: 'End somewhere worth it' },
  { id: 'surprise', label: 'Surprise me', hint: 'Destination stays hidden' },
  { id: 'social', label: 'Social', hint: 'Matched with your pace' },
  { id: 'explore', label: 'Solo explore', hint: 'Just a good route' },
];

export const DEFAULT_PREFS = {
  activity: 'run', distance: 6, difficulty: 'moderate', pace: 'steady', scenery: ['waterfront'],
  destType: 'cafe', mode: 'destination', groupSize: 1, startHour: 9,
  start: 'anywhere', startWithinKm: 3, runInterests: null, preferNew: false,
};

export default function Discover({ city, route, setRoute, onStart }) {
  const [stored, setPrefs] = useStored('prefs', DEFAULT_PREFS);
  const [session] = useStored('session', null);
  const profileInterests = session?.interests ?? [];
  const prefs = { ...DEFAULT_PREFS, ...stored };
  // Your own average pace from completed routes, offered as a pace choice.
  const [history] = useStored('history', []);
  const done = history.filter((h) => h.activity === prefs.activity && h.distance > 0.5);
  const myPace = done.length >= 2 ? done.reduce((n, h) => n + h.minutes, 0) / done.reduce((n, h) => n + h.distance, 0) : null;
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
    const p = { ...prefs, myPace, city: city.id, destType, scenery, interests: prefs.runInterests ?? profileInterests, groupSize: prefs.mode === 'social' ? Math.max(prefs.groupSize, 6) : prefs.groupSize };
    if (destId) Object.assign(p, { destId, mode: p.mode === 'explore' ? 'destination' : p.mode });
    const origin = wantsLoc && inCity ? loc.pos : null;
    const r = planRoute(wantsLoc && !origin ? { ...p, start: 'anywhere' } : p, nextSeed, origin, plannerContext(city.id));
    setSeed(nextSeed);
    setEmpty(!r);
    setRoute(r);
  };

  // Plan straight from a favourite, a remix of one, a runner's recommendation, or a challenge.
  const planFrom = (p, nextSeed = 0) => {
    const ctx = plannerContext(city.id);
    let r = planRoute(p, nextSeed, null, ctx);
    // A recommended finish that's closed at your usual start time: start later so it's open when you arrive.
    const dest = p.destId && city.businesses.find((b) => b.id === p.destId);
    const opens = dest ? opensToday(dest) : null;
    if (!r && opens != null && opens > p.startHour && opens <= 21) {
      const startHour = Math.ceil(opens);
      r = planRoute({ ...p, startHour }, nextSeed, null, ctx);
      if (r) r.timeNote = `Starts at ${startHour}:00 so ${dest.name} is open when you arrive.`;
    }
    r ??= planRoute({ ...p, destId: null, mode: 'explore' }, nextSeed, null, ctx);
    setSeed(nextSeed);
    setEmpty(!r);
    setRoute(r);
  };
  const base = { ...prefs, myPace, city: city.id, interests: prefs.runInterests ?? profileInterests };
  const runFav = (f) => planFrom(prefsFor(f, base));
  const remixFav = (f) => planFrom({ ...prefsFor(f, base), destId: null, destType: 'any', mode: 'destination', remix: { from: f.trailName + (f.destName ? ` → ${f.destName}` : ''), excludeDestId: f.destId } });
  const planTrail = (trailId) => planFrom({ ...base, trailId, destId: null, destType: 'any', mode: prefs.mode === 'explore' ? 'explore' : 'destination', scenery: [] });

  if (route) {
    const again = route.prefs.trailId && !prefs.trailId ? () => planFrom(route.prefs, seed + 1) : () => generate(seed + 1);
    return <RouteDetails route={route} city={city} session={session} onBack={() => setRoute(null)} onShuffle={again} onStart={onStart} />;
  }

  // Difficulty sets the distance range; climbing and surface can then make a route harder (shown on the route).
  // "Over 4–8 km" means the slider starts just above the easier level's top.
  const bandOf = (act, id) => { const i = levelIndex(id); const [a, b] = BANDS[act][i]; return [i ? a + 0.5 : a, b]; };
  const band = bandOf(prefs.activity, prefs.difficulty);
  const clampTo = (b, d) => Math.min(b[1], Math.max(b[0], d));
  const setLevel = (id) => setPrefs((p) => ({ ...p, difficulty: id, distance: clampTo(bandOf(p.activity, id), p.distance) }));
  const paces = [...PACES[prefs.activity].map((o) => ({ id: o.id, label: o.label })), ...(myPace ? [{ id: 'mine', label: 'My pace' }] : [])];
  const paceId = paces.some((o) => o.id === prefs.pace) ? prefs.pace : 'steady';
  const paceHint = paceId === 'mine' ? (prefs.activity === 'ride' ? `${Math.round(60 / myPace)} km/h from your past rides` : `${Math.floor(myPace)}:${String(Math.round((myPace % 1) * 60)).padStart(2, '0')}/km from your past runs`)
    : prefs.activity === 'ride' ? `${PACES.ride.find((o) => o.id === paceId).kmh} km/h` : paceId === 'runwalk' ? '8–12 min/km, walk breaks welcome' : `${PACES.run.find((o) => o.id === paceId).lo === 7.5 ? '7:30' : PACES.run.find((o) => o.id === paceId).lo === 6.5 ? '6:30' : '5:30'}/km on flat ground`;

  return (
    <div className="panel-body">
      <header className="intro">
        <p className="eyebrow">{city.name} pilot</p>
        <h1>The city feels different this way.</h1>
        <p className="serif">A little further. A little closer.</p>
        <p className="lede">Tell us how far and how you feel. We'll plan a route through the city's best stretches, ending somewhere worth arriving at.</p>
      </header>

      <Wishlist city={city} onPlan={(w) => { const id = w.placeId ?? w.id; setTarget(id); generate(0, id); }} />
      <ChallengeNudge city={city} onPlanTrail={planTrail} />
      <Favourites city={city} onRun={runFav} onRemix={remixFav} />
      <RunnerPicks city={city} onTry={(r) => planFrom(prefsFor(r, base))} />

      <form className="planner" onSubmit={(e) => { e.preventDefault(); setTarget(null); generate(0, null); }}>
        <Field label="Activity">
          <Seg value={prefs.activity} onChange={(v) => setPrefs((p) => ({ ...p, activity: v, distance: clampTo(bandOf(v, p.difficulty), v === 'ride' ? p.distance * 3 : p.distance / 3) }))}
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

        <Field label="Difficulty">
          <Seg value={prefs.difficulty} onChange={setLevel} options={LEVELS.map((l) => ({ id: l.id, label: l.label }))} />
          <p className="muted small field-hint">{LEVEL_SUMMARY[prefs.activity][levelIndex(prefs.difficulty)]}</p>
        </Field>

        <Field label={`Distance · ${prefs.distance} km`}>
          <input type="range" min={band[0]} max={band[1]} step={0.5} value={clampTo(band, prefs.distance)}
            onChange={(e) => set('distance', Number(e.target.value))} aria-label="Distance" />
          <p className="muted small field-hint">{band[0]}–{band[1]} km for this level. Hills or rough ground can make a route a level harder; we’ll tell you why on the route.</p>
        </Field>

        <Field label={prefs.activity === 'ride' ? 'Your speed' : 'Your pace'}>
          <Seg value={paceId} onChange={(v) => set('pace', v)} options={paces} />
          <p className="muted small field-hint">{paceHint}. Used for time estimates and opening hours.</p>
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

        <Field label="Interests for this run">
          <RunInterests value={prefs.runInterests} profile={profileInterests} onChange={(v) => set('runInterests', v)} />
        </Field>

        <label className="toggle"><input type="checkbox" checked={prefs.preferNew} onChange={(e) => set('preferNew', e.target.checked)} /> Prefer trails and places I haven’t tried yet</label>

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

function RouteDetails({ route, city, session, onBack, onShuffle, onStart }) {
  const { prefs } = route;
  const surprise = prefs.mode === 'surprise';
  const [reported] = useStored('conditions', []);
  const blocked = conditionsOnRoute(route, reported, city.id).filter((c) => c.block);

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
          <p className="eyebrow">{route.remix ? `Remix of your favourite · ${route.remix}` : route.trail.area}</p>
          <h1>{route.dest ? <>{route.trail.name} <span className="arrow">&rarr;</span> {route.dest.name}</> : route.trail.name}</h1>
        </header>
      )}

      <div className="stats">
        <Stat k="Distance" v={fmtKm(route.distance)} />
        <Stat k="Time" v={route.time.range ? `${fmtDuration(route.time.lo)}–${fmtDuration(route.time.hi)}` : fmtDuration(route.time.lo)} />
        <Stat k={prefs.activity === 'ride' ? 'Speed' : 'Pace'} v={prefs.activity === 'ride' ? `${Math.round(60 / route.pace)} km/h` : fmtPace(route.pace)} />
        <Stat k="Climb" v={`${route.gainEstimated ? '~' : '+'}${route.gain} m`} />
        {route.profile && <Stat k="Steepest" v={`${Math.abs(route.profile.maxGrade)}%`} />}
        <Stat k="Energy" v={`~${route.kcal} kcal`} />
      </div>

      {blocked.length > 0 && <p className="warn">{blocked.map((c) => c.note).join(' ')} (reported {blocked.length === 1 ? 'on this route' : `${blocked.length} times on this route`})</p>}
      {route.timeNote && <p className="loc-note">{route.timeNote}</p>}
      {route.distanceNote && <p className="warn">{route.distanceNote} It's {fmtKm(route.distance)} instead of {fmtKm(route.prefs.distance)}.</p>}

      {route.toStart != null && route.origin && (
        <p className="loc-note">The start is {fmtKm(route.toStart)} from you{route.toStart > 0.05 ? ' (dotted line on the map)' : ''}.</p>
      )}

      <DifficultyCard route={route} />

      {!surprise && route.profile && <ElevationProfile profile={route.profile} />}
      <YourRating route={route} />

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
          <StopCard business={route.dest} role="destination" elig={route.destElig} isNew={route.destIsNew} />
        </section>
      )}

      {route.stops.length > 0 && (
        <section>
          <h3>Along the way</h3>
          {route.stops.map((s) => (
            <StopCard key={s.business.id} business={s.business} role="stop" at={s.at} elig={s.elig} isNew={s.isNew} />
          ))}
        </section>
      )}

      {!surprise && <RouteActions route={route} session={session} />}

      <section className="card note">
        <h3>Why this route</h3>
        <p className="muted">
          Picked from {route.considered} {route.considered === 1 ? 'option' : 'options'} on distance, scenery and difficulty, nudged by your interests, your ratings and reported conditions.{route.wishPick ? ' It ends at a place on your wishlist.' : ''}{' '}
          Sponsored places never move a route up the list. They only appear when they pass the same checks as everyone else.
        </p>
      </section>

      <section className="card">
        <h3>Safety</h3>
        <ul className="safety">
          <li><b>Surface</b>{route.trail.surface}</li>
          <li><b>Lighting</b>{route.trail.lit}</li>
        </ul>
      </section>

      <RouteConditions route={route} city={city} />
    </div>
  );
}

const LEVEL_CLASS = ['lvl-easy', 'lvl-medium', 'lvl-hard'];

/** The level, the details that set it, and the time at your pace. */
function DifficultyCard({ route }) {
  const { level, time } = route;
  const asked = route.prefs.difficulty ? LEVELS.findIndex((l) => l.id === route.prefs.difficulty) : null;
  const t = time.range ? `${fmtDuration(time.lo)}–${fmtDuration(time.hi)}` : fmtDuration(time.lo);
  return (
    <section className="card difficulty">
      <div className="diff-top">
        <span className={`lvl ${LEVEL_CLASS[level.level]}`}>{level.label}</span>
        <span className="diff-line">{fmtKm(route.distance)} · {t} · {route.gainEstimated ? '~' : '+'}{route.gain} m · {level.surface.label}</span>
      </div>
      <p className="diff-why">{level.why}</p>
      <ul className="diff-facts">
        {level.reasons.map((r) => (
          <li key={r.factor} className={r.level === level.level ? 'drives' : ''}><b>{r.factor}</b><span>{r.text}</span><i className={`lvl-dot ${LEVEL_CLASS[r.level]}`} title={LEVELS[r.level].label} /></li>
        ))}
        <li><b>Time</b><span>{t} at {route.paceLabel}{time.range && (level.perKm >= 10 || level.surface.level > 0) ? ', with extra time for the hills and ground' : ''}</span></li>
      </ul>
      {asked != null && level.level !== asked && <p className="muted small">You asked for {LEVELS[asked].label.toLowerCase()}. This was the closest fit here, but it rates {level.label.toLowerCase()}.</p>}
      {route.gainEstimated && <p className="muted small">Climbing is estimated until real elevation loads.</p>}
    </section>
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


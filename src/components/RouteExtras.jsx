import { useState } from 'react';
import { fmtKm, pointAt } from '../geo.js';
import { morph } from '../motion.js';
import { useStored } from '../store.js';
import { addRating, addReport, clearReport, confirmReport } from '../activity.js';
import {
  INTERESTS, RATING_TAGS, CONDITION_KINDS, RECOMMEND_AFTER, kindOf, favFrom, favKey, useFavs, useRatings, useConditions, useRecs,
  allRecs, canRecommend, newRec, newCondition, progressFor, activeConditions, conditionsOnRoute,
} from '../community.js';

const when = (iso) => {
  const h = (Date.now() - new Date(iso)) / 3600000;
  return h < 1 ? 'just now' : h < 24 ? `${Math.round(h)} h ago` : `${Math.round(h / 24)} d ago`;
};

// What to say once a condition report has been sent, queued or turned down.
const REPORT_NOTE = {
  sent: 'Thanks. Other runners will see this, and we’ll steer routes around it.',
  device: 'Thanks. We’ll steer your routes around it.',
  waiting: 'Saved on this device. We’ll share it with other runners once we can reach RŌUTE.',
  refused: 'We couldn’t accept that report. You may have sent too many today.',
};
const ReportNote = ({ result }) => (result ? <p className={`${result === 'refused' ? 'warn' : 'ok-note'} small`}>{REPORT_NOTE[result]}</p> : null);

// ---------------- Planner page

/** One line nudging you toward a trail you haven't run, from this week's challenges. */
export function ChallengeNudge({ city, onPlanTrail }) {
  const [history] = useStored('history', []);
  const p = progressFor({ history, ratings: [], conditions: [], recs: [], city });
  const c = p.weekly[0];
  if (c.done || !c.suggest) return null;
  return (
    <section className="card nudge">
      <div>
        <p className="eyebrow">This week’s challenge · +{c.pts} pts</p>
        <p><b>{c.title}.</b> {history.length ? 'Something new for you:' : 'Start with:'} {c.suggest.name}.</p>
      </div>
      <button type="button" className="btn small primary" onClick={() => onPlanTrail(c.suggest.id)}>Plan it</button>
    </section>
  );
}

export function Favourites({ city, onRun, onRemix }) {
  const [favs, setFavs] = useFavs();
  const mine = favs.filter((f) => f.city === city.id);
  if (!mine.length) return null;
  return (
    <section className="card">
      <h3>Your favourites</h3>
      <p className="muted small">Run one again, or remix it: same trail you love, with somewhere new in the middle and at the end.</p>
      <div className="favs">
        {mine.map((f) => (
          <div key={f.key} className="fav">
            <div className="fav-body"><b>{f.trailName}{f.destName ? ` → ${f.destName}` : ''}</b><span className="muted small">{f.activity === 'ride' ? 'Ride' : 'Run'} · {fmtKm(f.distance)}</span></div>
            <button type="button" className="btn small" onClick={() => onRun(f)}>Run again</button>
            <button type="button" className="btn small primary" onClick={() => onRemix(f)}>Remix</button>
            <button type="button" className="x small" aria-label={`Remove ${f.trailName} from favourites`} onClick={() => setFavs(favs.filter((x) => x.key !== f.key))}>&times;</button>
          </div>
        ))}
      </div>
    </section>
  );
}

export function RunnerPicks({ city, onTry }) {
  const [recs] = useRecs();
  const list = allRecs(recs, city.id);
  if (!list.length) return null;
  const dest = (id) => city.businesses.find((b) => b.id === id);
  const trail = (id) => city.trails.find((t) => t.id === id);
  return (
    <section className="card">
      <h3>Recommended by runners</h3>
      <p className="muted small">Routes frequent runners here think you should try.</p>
      <div className="recs">
        {list.slice(0, 5).map((r) => (
          <article key={r.id} className="rec">
            <div className="rec-head">
              <span className="avatar sm">{r.from[0]}</span>
              <span><b>{r.from}</b> <span className="badge b-organic">Frequent runner · {r.runs} routes</span>{r.sample && <span className="badge b-sample">Sample</span>}</span>
            </div>
            <p className="rec-route"><b>{trail(r.trailId)?.name ?? r.trailName}</b>{r.destId ? <> → {dest(r.destId)?.name ?? r.destName}</> : null} · {r.activity === 'ride' ? 'Ride' : 'Run'} · {fmtKm(r.distance)}</p>
            {r.note && <p className="rec-note">&ldquo;{r.note}&rdquo;</p>}
            <button type="button" className="btn small" onClick={() => onTry(r)}>Try this route</button>
          </article>
        ))}
      </div>
    </section>
  );
}

/** Interests for this run: starts from your profile, change them just for today. */
export function RunInterests({ value, profile, onChange }) {
  const custom = value != null;
  const cur = value ?? profile;
  return (
    <>
      <div className="chips">
        {INTERESTS.map((i) => (
          <button type="button" key={i.id} className={`chip ${cur.includes(i.id) ? 'on' : ''}`}
            onClick={() => onChange(cur.includes(i.id) ? cur.filter((x) => x !== i.id) : [...cur, i.id])}>{i.label}</button>
        ))}
      </div>
      <p className="muted small">
        {custom ? <>Changed for this run. <button type="button" className="linkish" onClick={() => onChange(null)}>Use my profile interests</button></>
          : profile.length ? 'From your profile. Tap to add or remove something just for this run.' : <>Pick what you’d like to pass or finish at. <a href="#/account">Save interests to your profile</a></>}
      </p>
    </>
  );
}

// ---------------- Route details

export function RouteActions({ route, session }) {
  const [favs, setFavs] = useFavs();
  const [history] = useStored('history', []);
  const [recs, setRecs] = useRecs();
  const [friends] = useStored('friends', []);
  const [threads, setThreads] = useStored('messages', {});
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState('');
  const [to, setTo] = useState('community');
  const [sent, setSent] = useState('');
  const key = favKey(route);
  const saved = favs.some((f) => f.key === key);
  const gate = canRecommend(history, route.trail.name);

  const toggle = () => morph(() => setFavs(saved ? favs.filter((f) => f.key !== key) : [favFrom(route), ...favs].slice(0, 20)), 'seg');

  const send = (e) => {
    e.preventDefault();
    const rec = newRec(route, { note, to, from: session?.name ?? 'You', runs: history.length });
    setRecs([rec, ...recs].slice(0, 50));
    if (to !== 'community') {
      const text = `I recommend ${rec.trailName}${rec.destName ? ` → ${rec.destName}` : ''} (${fmtKm(rec.distance)}).${rec.note ? ` ${rec.note}` : ''}`;
      setThreads({ ...threads, [to]: [...(threads[to] ?? []), { from: 'me', text, rec, at: rec.at }] });
    }
    setSent(to === 'community' ? 'Shared with runners in the city.' : `Sent to ${to}.`);
    setOpen(false);
    setNote('');
  };

  return (
    <section className="card route-actions">
      <div className="ra-row">
        <button type="button" className={`btn small ${saved ? 'primary' : ''}`} aria-pressed={saved} onClick={toggle}>{saved ? '♥ Saved to favourites' : '♡ Save to favourites'}</button>
        <button type="button" className="btn small" onClick={() => setOpen(!open)} disabled={!gate.ok}>Recommend this route</button>
      </div>
      {!gate.ok && (
        <p className="muted small">
          Frequent runners recommend routes. {gate.runs < RECOMMEND_AFTER ? `Complete ${RECOMMEND_AFTER - gate.runs} more route${RECOMMEND_AFTER - gate.runs === 1 ? '' : 's'}` : 'Run this trail once'}{gate.runs < RECOMMEND_AFTER && !gate.doneThis ? ', including this trail,' : ''} to unlock it.
        </p>
      )}
      {sent && <p className="ok-note small">{sent}</p>}
      {open && (
        <form className="rec-form" onSubmit={send}>
          <label className="field"><span className="field-label">Recommend to</span>
            <select value={to} onChange={(e) => setTo(e.target.value)}>
              <option value="community">Everyone in {route.prefs.city === 'singapore' ? 'Singapore' : 'Vancouver'} (Runner picks)</option>
              {friends.map((f) => <option key={f.name} value={f.name}>{f.name} (message)</option>)}
            </select>
          </label>
          <label className="field"><span className="field-label">Why you love it <span className="muted">· optional</span></span>
            <textarea rows="2" value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Go at sunset, and get the cookie at the finish" />
          </label>
          <button type="submit" className="btn small primary">Send recommendation</button>
        </form>
      )}
    </section>
  );
}

/** Reported conditions on and near this route, and a form to add one. */
export function RouteConditions({ route, city }) {
  const [list] = useConditions();
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState('construction');
  const [note, setNote] = useState('');
  const [km, setKm] = useState(+(route.distance / 2).toFixed(1));
  const [result, setResult] = useState(null);
  const onRoute = conditionsOnRoute(route, list, city.id);
  const elsewhere = activeConditions(list, city.id).filter((c) => c.trailId === route.trail.id && !onRoute.some((o) => o.id === c.id));

  const submit = async (e) => {
    e.preventDefault();
    const pos = pointAt(route.path, route.cum, km);
    setOpen(false);
    setNote('');
    setResult(await addReport(newCondition({ city: city.id, trailId: route.trail.id, kind, note: note || kindOf(kind).label, pos })));
  };

  return (
    <section className="card conditions">
      <h3>Route conditions</h3>
      {!onRoute.length && !elsewhere.length && <p className="muted small">No construction, closures or other issues reported on this route.</p>}
      {[...onRoute.map((c) => ({ ...c, here: true })), ...elsewhere].map((c) => {
        const k = kindOf(c.kind);
        // Your own reports you can clear; other runners' you can confirm. On-device ones allow both.
        const known = list.some((x) => x.id === c.id);
        return (
          <div key={c.id} className={`cond ${c.block ? 'block' : ''}`}>
            <span className="cond-icon" aria-hidden="true">{k.icon}</span>
            <div className="cond-body">
              <b>{k.label}{c.here && c.km != null ? ` at ${fmtKm(c.km)}` : ' elsewhere on this trail'}</b>
              <p className="small">{c.note}</p>
              <p className="muted small">Reported by {c.by} · {when(c.at)}{c.confirms ? ` · ${c.confirms} confirmed` : ''}{c.sample ? ' · sample' : ''}</p>
            </div>
            {known && c.mine !== true && !c.confirmed && <button type="button" className="btn small ghost" onClick={() => confirmReport(c.id)}>Still there</button>}
            {known && c.mine !== false && <button type="button" className="btn small ghost" onClick={() => clearReport(c.id)}>Cleared</button>}
          </div>
        );
      })}
      {onRoute.some((c) => c.block) && <p className="warn small">This route passes a reported closure or construction. We’ve ranked other routes higher; tap “Another route” to see them.</p>}
      <ReportNote result={result} />
      {open ? (
        <form className="cond-form" onSubmit={submit}>
          <div className="chips">
            {CONDITION_KINDS.map((k) => <button type="button" key={k.id} className={`chip ${kind === k.id ? 'on' : ''}`} onClick={() => setKind(k.id)}>{k.icon} {k.label}</button>)}
          </div>
          <label className="field"><span className="field-label">Where · {fmtKm(km)} into the route</span>
            <input type="range" min={0} max={+route.distance.toFixed(1)} step={0.1} value={km} onChange={(e) => setKm(Number(e.target.value))} />
          </label>
          <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="What’s going on? e.g. Path fenced off, detour via the road" maxLength={140} aria-label="Details" />
          <div className="ra-row"><button className="btn small primary" type="submit">Report</button><button type="button" className="btn small ghost" onClick={() => setOpen(false)}>Cancel</button></div>
        </form>
      ) : (
        <button className="btn ghost small" onClick={() => { setOpen(true); setResult(null); }}>Report a condition on this route</button>
      )}
    </section>
  );
}

/** Your own past rating of this trail or finish, if any. */
export function YourRating({ route }) {
  const [ratings] = useRatings();
  const r = ratings.find((x) => x.trailId === route.trail.id && (x.destId ?? null) === (route.dest?.id ?? null));
  if (!r) return null;
  return <p className="muted small your-rating"><span className="mine-stars" aria-hidden="true">{'★'.repeat(r.stars)}{'☆'.repeat(5 - r.stars)}</span> You rated this {r.stars}/5{r.tags?.length ? ` · ${r.tags.join(', ')}` : ''}. Your ratings shape what we suggest.</p>;
}

// ---------------- During and after a run

export function RateRoute({ route }) {
  const [stars, setStars] = useState(0);
  const [tags, setTags] = useState([]);
  const [done, setDone] = useState(false);
  const save = () => {
    addRating({ trailId: route.trail.id, trailName: route.trail.name, destId: route.dest?.id ?? null, stars, tags, at: new Date().toISOString() });
    setDone(true);
  };
  if (done) return <section className="card"><h3>Thanks for rating</h3><p className="muted small">{stars >= 4 ? 'We’ll suggest more routes like this one.' : stars <= 2 ? 'We’ll suggest routes like this less often.' : 'Noted. It helps us tune your suggestions.'} +5 pts</p></section>;
  return (
    <section className="card rate">
      <h3>Rate your route</h3>
      <p className="muted small">So we can recommend more of what you like.</p>
      <div className="star-pick" role="radiogroup" aria-label="Stars">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" role="radio" aria-checked={stars === n} aria-label={`${n} star${n > 1 ? 's' : ''}`} className={n <= stars ? 'on' : ''} onClick={() => setStars(n)}>★</button>
        ))}
      </div>
      <div className="chips">
        {RATING_TAGS.map((t) => <button type="button" key={t} className={`chip ${tags.includes(t) ? 'on' : ''}`} onClick={() => setTags(tags.includes(t) ? tags.filter((x) => x !== t) : [...tags, t])}>{t}</button>)}
      </div>
      <button type="button" className="btn small primary" disabled={!stars} onClick={save}>Save rating</button>
    </section>
  );
}

/** Quick report from wherever you are on the route. */
export function ReportHere({ route, progress, city }) {
  const [open, setOpen] = useState(false);
  const [result, setResult] = useState(null);
  const report = async (kind) => {
    const pos = pointAt(route.path, route.cum, progress);
    setOpen(false);
    setResult(await addReport(newCondition({ city: city.id, trailId: route.trail.id, kind, note: `${kindOf(kind).label} reported mid-route`, pos })));
  };
  return (
    <section className="card">
      <div className="guide-top"><h3>Something wrong here?</h3><button type="button" className="btn small ghost" onClick={() => setOpen(!open)}>{open ? 'Close' : 'Report'}</button></div>
      {open && <div className="chips">{CONDITION_KINDS.map((k) => <button type="button" key={k.id} className="chip" onClick={() => report(k.id)}>{k.icon} {k.label}</button>)}</div>}
      <ReportNote result={result} />
    </section>
  );
}

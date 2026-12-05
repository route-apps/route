import { useState } from 'react';
import { CONDITION_TYPES, conditionLabel, blocksPath } from '../conditions.js';
import { RATING_TAGS, useRouteRating, tasteFor } from '../routeRatings.js';
import { fmtKm } from '../geo.js';

/** Pick what kind of problem it is, add an optional note. */
export function ReportForm({ where, onSubmit, onCancel }) {
  const [type, setType] = useState('');
  const [note, setNote] = useState('');
  return (
    <form className="report-form" onSubmit={(e) => { e.preventDefault(); if (type) onSubmit({ type, note }); }}>
      <p className="small">What's the problem{where ? ` ${where}` : ''}?</p>
      <div className="chips">
        {CONDITION_TYPES.map((t) => (
          <button type="button" key={t.id} className={`chip ${type === t.id ? 'on' : ''}`} aria-pressed={type === t.id} onClick={() => setType(t.id)}>{t.label}</button>
        ))}
      </div>
      <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Details (optional), e.g. detour via Pacific St" maxLength={140} aria-label="Details" />
      <div className="actions">
        <button className="btn primary small" type="submit" disabled={!type}>Send report</button>
        <button className="btn ghost small" type="button" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}

/** Active reports for a route, newest spot first, each with a "Cleared" button. */
export function ConditionsList({ reports, onClear }) {
  if (!reports.length) return null;
  return (
    <ul className="conditions">
      {reports.map((r) => (
        <li key={r.id} className={blocksPath(r) ? 'blocking' : ''}>
          <div>
            <b>{conditionLabel(r.type)}</b>
            <span className="muted small"> · {r.km != null ? `at ${fmtKm(r.km)}` : 'whole trail'} · {new Date(r.at).toLocaleDateString()}</span>
            {r.note && <p className="small">&ldquo;{r.note}&rdquo;</p>}
          </div>
          {onClear && <button type="button" className="linkish small" onClick={() => onClear(r.id)}>Cleared now</button>}
        </li>
      ))}
    </ul>
  );
}

/** After a run or ride: stars plus what stood out. Feeds the planner's recommendations. */
export function RateRoute({ runId, route }) {
  const { mine, save } = useRouteRating(runId);
  const [stars, setStars] = useState(mine?.stars ?? 0);
  const [tags, setTags] = useState(mine?.tags ?? []);
  const [saved, setSaved] = useState(!!mine);
  const toggle = (id) => { setTags(tags.includes(id) ? tags.filter((x) => x !== id) : [...tags, id]); setSaved(false); };
  const pick = (n) => { setStars(n); setSaved(false); };

  return (
    <section className="card rate">
      <h3>Rate this route</h3>
      <p className="muted small">Your ratings shape what we recommend next: more routes like the ones you liked, fewer like the ones you didn't.</p>
      <span className="star-input" role="radiogroup" aria-label="Your rating">
        {[1, 2, 3, 4, 5].map((i) => (
          <button type="button" key={i} role="radio" aria-checked={stars === i} aria-label={`${i} star${i > 1 ? 's' : ''}`} className={stars >= i ? 'on' : ''} onClick={() => pick(i)}>★</button>
        ))}
      </span>
      <div className="chips">
        {RATING_TAGS.filter((t) => t.id !== 'destination' || route.dest).map((t) => (
          <button type="button" key={t.id} className={`chip ${tags.includes(t.id) ? 'on' : ''}`} aria-pressed={tags.includes(t.id)} onClick={() => toggle(t.id)}>{t.label}</button>
        ))}
      </div>
      <div className="actions">
        <button type="button" className="btn small" disabled={!stars || saved}
          onClick={() => { save({ trailId: route.trail.id, destId: route.dest?.id ?? null, stars, tags }); setSaved(true); }}>
          {saved ? 'Saved' : mine ? 'Update rating' : 'Save rating'}
        </button>
      </div>
    </section>
  );
}

/** One line for route details: how your past ratings affected this pick. */
export function TasteNote({ route, all }) {
  const t = tasteFor(all, route.trail.id, route.dest?.id);
  if (t.trail == null && t.dest == null) return null;
  const parts = [];
  if (t.trail != null) parts.push(`you rated ${route.trail.name} ${t.trail.toFixed(1)}★ (${t.trailCount} run${t.trailCount > 1 ? 's' : ''})`);
  if (t.dest != null) parts.push(`${route.dest.name} ${t.dest.toFixed(1)}★`);
  return <p className="muted small">From your ratings: {parts.join(', ')}.</p>;
}

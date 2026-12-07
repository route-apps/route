import { useRef, useState } from 'react';
import { fmtKm } from '../geo.js';
import { morph, nextName } from '../motion.js';
import { hoursText } from '../planner.js';
import { TYPE_LABELS } from '../data.js';

export function Seg({ value, onChange, options }) {
  const name = useRef(nextName('seg')).current;
  return (
    <div className="seg" role="radiogroup">
      {options.map((o) => (
        <button type="button" key={o.id} role="radio" aria-checked={value === o.id} className={value === o.id ? 'on' : ''}
          style={value === o.id ? { viewTransitionName: name } : undefined}
          onClick={() => value !== o.id && morph(() => onChange(o.id), 'seg')}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

const LABELS = {
  organic: { text: 'Organic pick', cls: 'b-organic' },
  route: { text: 'Sponsored stop', cls: 'b-sponsored' },
  destination: { text: 'Sponsored destination', cls: 'b-sponsored' },
};

export function Badge({ tier, sample, wished }) {
  const l = LABELS[tier];
  return (
    <span className="badges">
      <span className={`badge ${l.cls}`}>{l.text}</span>
      {wished && <span className="badge b-wish">On your wishlist</span>}
      {sample && <span className="badge b-sample" title="Made up for this demo">Sample partner</span>}
    </span>
  );
}

const PRICE_TITLE = { $: 'Under $20 per person', $$: '$20–39 per person', $$$: '$40–74 per person', $$$$: '$75+ per person' };

export function StopCard({ business: b, role, at, elig, isNew }) {
  const [open, setOpen] = useState(false);
  const amenities = [b.water && 'Water refill', b.washroom && 'Washroom', b.bike && 'Bike parking'].filter(Boolean);
  const type = TYPE_LABELS[b.type] ?? b.type;
  return (
    <div className="stop">
      <div className="stop-top">
        <div>
          <b>{b.name}</b>
          <p className="muted small">
            {role === 'stop' ? `At ${fmtKm(at)}` : role === 'destination' ? 'Finish' : 'Nearby'} · {type}{b.price ? <> · <span title={PRICE_TITLE[b.price]}>{b.price}</span></> : null}{b.rating ? <> · {b.rating}&#9733;</> : null} · {hoursText(b)}
          </p>
        </div>
        <span className="badges">{isNew && <span className="badge b-new">New to you</span>}{b.trending && <span className="badge b-trend" title="Social-media favourite, newer opening or photogenic stop">★ Trending</span>}<Badge tier={b.tier} sample={b.sample} wished={b.wished} /></span>
      </div>
      {b.offer && <p className="offer">{b.offer}</p>}
      <p className="small">{b.real ? b.about : b.perk}{amenities.length ? ` · ${amenities.join(' · ')}` : ''}</p>
      {b.hours && b.hoursNote && <p className="muted small">{b.hoursNote}</p>}
      {b.source && (b.wish
        ? <p className="source small"><a href={b.source} target="_blank" rel="noreferrer">Open your saved post</a></p>
        : <p className="source small">{b.via ? `${b.via} · ` : ''}<a href={b.source} target="_blank" rel="noreferrer">{b.via ? 'Map' : 'Source'}</a> · map data © OpenStreetMap</p>)}
      {elig && (
        <>
          <button className="linkish" onClick={() => setOpen(!open)}>{open ? 'Hide' : 'Why is this here?'}</button>
          {open && (
            <ul className="checks">
              {elig.checks.map((c) => (
                <li key={c.label} className={c.ok ? 'ok' : 'no'}>{c.ok ? '✓' : '✕'} {c.label}<span>{c.detail}</span></li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}

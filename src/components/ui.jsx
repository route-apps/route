import { useState } from 'react';
import { fmtKm } from '../geo.js';

export function Seg({ value, onChange, options }) {
  return (
    <div className="seg" role="radiogroup">
      {options.map((o) => (
        <button type="button" key={o.id} role="radio" aria-checked={value === o.id} className={value === o.id ? 'on' : ''} onClick={() => onChange(o.id)}>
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

export function Badge({ tier }) {
  const l = LABELS[tier];
  return <span className={`badge ${l.cls}`}>{l.text}</span>;
}

export function StopCard({ business: b, role, at, elig }) {
  const [open, setOpen] = useState(false);
  const amenities = [b.water && 'Water refill', b.washroom && 'Washroom', b.bike && 'Bike parking'].filter(Boolean);
  return (
    <div className="stop">
      <div className="stop-top">
        <div>
          <b>{b.name}</b>
          <p className="muted small">
            {role === 'stop' ? `At ${fmtKm(at)}` : 'Finish'} · {b.type} · {b.rating}&#9733; · open {b.open}:00&ndash;{b.close}:00
          </p>
        </div>
        <Badge tier={b.tier} />
      </div>
      {b.offer && <p className="offer">{b.offer}</p>}
      <p className="small">{b.perk}{amenities.length ? ` · ${amenities.join(' · ')}` : ''}</p>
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

import { useState } from 'react';
import { useWishlist, resolveShare, addToWishlist, removeFromWishlist, SOURCES } from '../wishlist.js';
import { nearestTrail, REACH_KM } from '../planner.js';
import { fmtKm } from '../geo.js';
import { morph } from '../motion.js';

/**
 * Save places from Instagram, TikTok or Google Maps and plan routes that end there.
 * Those apps don't share your saved posts with other apps, so people paste or share the link.
 */
export default function Wishlist({ city, onPlan }) {
  const [all] = useWishlist();
  const list = all.filter((w) => w.city === city.id);
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);

  const add = async (e) => {
    e.preventDefault();
    if (!text.trim() || busy) return;
    setBusy(true);
    setMsg(null);
    const r = await resolveShare(city, text);
    setBusy(false);
    if (r.error) return setMsg({ warn: r.error });
    const res = addToWishlist(r.item);
    if (res.duplicate) return setMsg({ warn: `${res.duplicate.name} is already on your wishlist.` });
    setText('');
    const near = nearestTrail(city.id, r.item.pos);
    setMsg({ ok: near.km <= REACH_KM ? `Saved ${r.item.name}. Routes can end there.` : `Saved ${r.item.name}. It's ${fmtKm(near.km)} from the nearest RŌUTE trail, so routes can't end there yet.` });
  };

  return (
    <section className="card wishlist">
      <button type="button" className="wish-head" aria-expanded={open} onClick={() => morph(() => setOpen(!open), 'panel')}>
        <span><b>Your wishlist</b><span className="muted small"> · {list.length ? `${list.length} place${list.length > 1 ? 's' : ''}` : 'places you saved on social media'}</span></span>
        <span aria-hidden="true">{open ? '−' : '+'}</span>
      </button>
      {open && (
        <>
          <p className="muted small">Saved a café on Instagram, TikTok or Google Maps? Paste the link here and we'll plan routes that end there. Those apps don't let other apps read your saves, so add the place's name if the link doesn't show it.</p>
          <form className="wish-add" onSubmit={add}>
            <input type="text" value={text} onChange={(e) => setText(e.target.value)} placeholder="Paste a link, or a link + place name" aria-label="Link or place name" maxLength={500} />
            <button type="submit" className="btn primary small" disabled={busy || !text.trim()}>{busy ? 'Finding…' : 'Save'}</button>
          </form>
          {msg && <p className={msg.warn ? 'warn small' : 'ok-note small'} role="status">{msg.warn ?? msg.ok}</p>}
          {list.length > 0 && (
            <ul className="wish-list">
              {list.map((w) => {
                const near = nearestTrail(city.id, w.pos);
                const reachable = near.km <= REACH_KM;
                return (
                  <li key={w.id}>
                    <div>
                      <b>{w.name}</b>
                      <p className="muted small">
                        From {SOURCES[w.source] ?? 'a link'}{w.url ? <> · <a href={w.url} target="_blank" rel="noreferrer">Open</a></> : null}
                        {' · '}{reachable ? `On ${near.trail.name}` : `${fmtKm(near.km)} from the nearest trail`}
                      </p>
                    </div>
                    <div className="wish-actions">
                      {reachable && <button type="button" className="btn small" onClick={() => onPlan(w)}>Route here</button>}
                      <button type="button" className="x" aria-label={`Remove ${w.name}`} onClick={() => removeFromWishlist(w.id)}>&times;</button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          <p className="muted small">Wishlist places are organic picks: saving one never changes what sponsors pay, and sponsored places stay labelled as sponsored. Place lookups use OpenStreetMap.</p>
        </>
      )}
    </section>
  );
}

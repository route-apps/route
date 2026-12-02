// Business account pages: information, subscription, billing, event hosting requests and promotions.
// Prototype: nothing is charged or sent. Changes are saved in this browser, and sample data is labelled.
import { useEffect, useState } from 'react';
import { businessCheckout, openBillingPortal, fetchInvoices, setupPayouts } from '../payments.js';
import { morph } from '../motion.js';
import { useStored } from '../store.js';
import { Badge } from './ui.jsx';
import { PLANS } from './Business.jsx';
import { TYPE_LABELS } from '../data.js';

function Shell({ eyebrow = 'Business', title, lede, children }) {
  return (
    <div className="page narrow">
      <header className="intro">
        <p className="eyebrow">{eyebrow}</p>
        <h1>{title}</h1>
        {lede && <p className="lede">{lede}</p>}
      </header>
      {children}
    </div>
  );
}

const money = (cur, n) => `${cur}${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const priceOf = (plan) => Number(String(plan.price).replace(/[^0-9.]/g, ''));
const planFor = (venue, sub) => PLANS.find((p) => p.id === (sub.plan ?? (venue.tier === 'organic' ? 'listing' : venue.tier))) ?? PLANS[0];

// ---------- Business information
export function BizInfoPage({ venue }) {
  const [info, setInfo] = useStored(`bizinfo:${venue.id}`, {});
  const v = {
    legalName: venue.name, address: '', phone: '', email: '', website: '', description: venue.perk ?? '',
    offer: venue.offer ?? '', open: venue.open, close: venue.close, capacity: venue.capacity, bike: venue.bike,
    water: venue.water, washroom: venue.washroom, ...info,
  };
  const [d, setD] = useState(v);
  const [saved, setSaved] = useState(false);
  const f = (k) => ({ value: d[k] ?? '', onChange: (e) => { setD({ ...d, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }); setSaved(false); } });

  return (
    <Shell title="Business information" lede="What runners and riders see when your venue appears on a route, and how we reach you.">
      <form className="set-form" onSubmit={(e) => { e.preventDefault(); setInfo(d); setSaved(true); }}>
        <section className="card">
          <div className="venue-head"><h3>{venue.name}</h3><Badge tier={venue.tier} sample={venue.sample} /></div>
          <p className="muted small">{TYPE_LABELS[venue.type] ?? venue.type}</p>
          <div className="grid2">
            <label className="field"><span className="field-label">Business name</span><input type="text" {...f('legalName')} maxLength={80} /></label>
            <label className="field"><span className="field-label">Street address</span><input type="text" {...f('address')} placeholder="123 Example St" maxLength={120} /></label>
            <label className="field"><span className="field-label">Contact email</span><input type="email" {...f('email')} placeholder="hello@yourcafe.com" /></label>
            <label className="field"><span className="field-label">Phone</span><input type="text" {...f('phone')} placeholder="(604) 555-0100" /></label>
            <label className="field"><span className="field-label">Website</span><input type="text" {...f('website')} placeholder="https://" /></label>
          </div>
        </section>
        <section className="card">
          <h3>Shown on routes</h3>
          <label className="field"><span className="field-label">Short description</span><input type="text" {...f('description')} maxLength={100} /></label>
          <label className="field"><span className="field-label">Offer for people who arrive</span><input type="text" {...f('offer')} placeholder="e.g. Free coffee after a completed route" maxLength={80} /></label>
          <div className="grid2">
            <label className="field"><span className="field-label">Opens (hour)</span><input type="number" min="0" max="23" {...f('open')} /></label>
            <label className="field"><span className="field-label">Closes (hour)</span><input type="number" min="1" max="26" {...f('close')} /></label>
            <label className="field"><span className="field-label">Seats for groups</span><input type="number" min="0" {...f('capacity')} /></label>
          </div>
          <div className="checks-row">
            <label className="toggle"><input type="checkbox" checked={!!d.bike} onChange={f('bike').onChange} /> Bike parking</label>
            <label className="toggle"><input type="checkbox" checked={!!d.water} onChange={f('water').onChange} /> Water refill</label>
            <label className="toggle"><input type="checkbox" checked={!!d.washroom} onChange={f('washroom').onChange} /> Washroom</label>
          </div>
          <p className="muted small">Sponsored places only appear on routes when they pass every quality check, including opening hours, seats and bike parking.</p>
        </section>
        <div className="actions"><button className="btn primary" type="submit">Save information</button>{saved && <span className="muted small">Saved on this device</span>}</div>
      </form>
    </Shell>
  );
}

// ---------- Payment notices (coming back from Stripe)
export function PayNote() {
  const [note, setNote] = useStored('payNote', null);
  if (!note) return null;
  return <p className={note.error ? 'warn' : 'ok-note'} role="status">{note.error ?? note.ok} <button type="button" className="linkish" onClick={() => setNote(null)}>Dismiss</button></p>;
}

// ---------- Subscription (businesses pay RŌUTE through Stripe Checkout)
export function SubscriptionPage({ venue, currency, city }) {
  const [sub, setSub] = useStored(`sub:${venue.id}`, {});
  const cur = planFor(venue, sub);
  const [pick, setPick] = useState(null);
  const [cancel, setCancel] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const live = Boolean(sub.subscription);
  const status = sub.status ?? (live ? 'active' : 'trial');
  const monthly = PLANS.filter((p) => /mo/.test(p.price));

  const go = async (fn) => { setBusy(true); setMsg(''); try { const r = await fn(); if (r?.unavailable) setMsg(r.unavailable); } catch (e) { setMsg(e.message); } setBusy(false); };

  return (
    <Shell title="Subscription" lede="Choose how you take part. Payments are handled securely by Stripe.">
      <PayNote />
      <section className="card">
        <div className="set-row"><div><b>Current plan</b><p className="muted small">{cur.body}</p></div><div className="set-control"><b>{cur.name}</b> <span className="muted">{cur.price.replace('$', currency)}</span></div></div>
        <div className="set-row"><div><b>Status</b></div><div className="set-control"><span className={`badge ${status === 'active' ? 'b-organic' : 'b-sample'}`}>{status === 'active' ? 'Active · billed by Stripe' : status === 'paused' ? 'Paused' : status === 'cancelling' ? 'Leaving the pilot' : 'Not billed yet (pilot)'}</span></div></div>
        {live && <div className="set-row"><div><b>Manage</b><p className="muted small">Change card, switch plan, cancel, or download invoices.</p></div><div className="set-control"><button type="button" className="btn small" disabled={busy} onClick={() => go(() => openBillingPortal(venue.id))}>Open billing portal</button></div></div>}
      </section>
      {msg && <p className="warn">{msg}</p>}

      <div className="section-head"><h2>{live ? 'Plans' : 'Start a plan'}</h2><span className="muted small">Monthly, cancel any time</span></div>
      <div className="plans">
        {monthly.map((p) => (
          <button type="button" key={p.id} className={`plan pick ${p.id === cur.id && live ? 'current' : ''} ${pick === p.id ? 'chosen' : ''}`} onClick={() => setPick(p.id)} disabled={p.id === cur.id && live}>
            <h3>{p.name}</h3>
            <p className="price">{p.price.replace('$', currency)}</p>
            <p className="small">{p.body}</p>
            {p.id === cur.id && live && <span className="badge b-organic">Current plan</span>}
          </button>
        ))}
      </div>
      {pick && (
        <div className="actions top-gap">
          {live
            ? <button type="button" className="btn primary" disabled={busy} onClick={() => go(() => openBillingPortal(venue.id))}>Switch plan in the billing portal</button>
            : <button type="button" className="btn primary" disabled={busy} onClick={() => go(() => businessCheckout(pick, city.id, venue.id, '#/subscription'))}>{busy ? 'Opening Stripe…' : `Subscribe to ${PLANS.find((p) => p.id === pick).name} with Stripe`}</button>}
          <button type="button" className="btn ghost" onClick={() => setPick(null)}>Cancel</button>
        </div>
      )}
      <p className="muted small top-gap">Sponsored event listings are paid per event from the Event hosting page. Pay-per-verified-visit billing starts with the backend.</p>

      {!live && (
        <section className="card top-gap">
          <h3>Pause or leave</h3>
          <p className="muted small">Once you're subscribed through Stripe, pausing and cancelling happen in the billing portal.</p>
          <div className="actions">
            {status !== 'paused' && <button type="button" className="btn" onClick={() => setSub({ ...sub, status: 'paused' })}>Pause placement</button>}
            {status === 'paused' && <button type="button" className="btn primary" onClick={() => setSub({ ...sub, status: 'trial' })}>Resume placement</button>}
            {!cancel && <button type="button" className="btn ghost" onClick={() => setCancel(true)}>Leave the pilot…</button>}
            {cancel && (
              <>
                <span className="warn inline">Your venue stops appearing as a partner.</span>
                <button type="button" className="btn primary" onClick={() => { setSub({ ...sub, status: 'cancelling' }); setCancel(false); }}>Yes, leave</button>
                <button type="button" className="btn ghost" onClick={() => setCancel(false)}>Stay</button>
              </>
            )}
          </div>
        </section>
      )}
    </Shell>
  );
}

// ---------- Billing and invoices
export function BillingPage({ venue, currency, city }) {
  const [sub] = useStored(`sub:${venue.id}`, {});
  const plan = planFor(venue, sub);
  const [openInv, setOpenInv] = useState(null);
  const [real, setReal] = useState(null);
  const [msg, setMsg] = useState('');
  const [payouts] = useStored(`payouts:biz:${venue.id}`, null);
  useEffect(() => { if (sub.customer) fetchInvoices(venue.id).then(setReal); }, [sub.customer]);

  const monthly = /mo/.test(plan.price) ? priceOf(plan) : 149;
  const taxRate = city.id === 'singapore' ? 0.09 : 0.05; // GST
  const sample = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - i);
    const subTotal = monthly; const tax = Math.round(subTotal * taxRate * 100) / 100;
    return { id: `RTE-${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}-${venue.id.slice(0, 4).toUpperCase()}`, date: d, plan: plan.name, sub: subTotal, tax, total: subTotal + tax, status: i === 0 ? 'Due' : 'Paid' };
  });
  const portal = async () => { const r = await openBillingPortal(venue.id).catch((e) => ({ unavailable: e.message })); if (r?.unavailable) setMsg(r.unavailable); };
  const payoutSetup = async () => { try { await setupPayouts(city.id, '#/billing', `biz:${venue.id}`); } catch (e) { setMsg(e.message); } };

  return (
    <Shell title="Billing" lede="Your payments to RŌUTE, past invoices, and payouts for paid events you host.">
      <PayNote />
      <section className="card">
        <div className="set-row"><div><b>Payment method</b><p className="muted small">Cards are stored by Stripe, never by RŌUTE.</p></div>
          <div className="set-control">{sub.customer ? <button type="button" className="btn small" onClick={portal}>Manage in Stripe</button> : <a className="btn small" href="#/subscription">Start a plan</a>}</div>
        </div>
        <div className="set-row"><div><b>Payouts for paid events</b><p className="muted small">When participants pay for an event you host, RŌUTE collects it and sends your share after the event, minus a 10% fee.</p></div>
          <div className="set-control">{payouts?.ready ? <span className="badge b-organic">Payouts on</span> : <button type="button" className="btn small" onClick={payoutSetup}>{payouts ? 'Finish payout setup' : 'Set up payouts'}</button>}</div>
        </div>
      </section>
      {msg && <p className="warn">{msg}</p>}

      <div className="section-head"><h2>Invoices</h2>{!real && <span className="badge b-sample">Sample invoices</span>}</div>
      {real ? (
        real.length ? (
          <div className="table-wrap">
            <table className="inv">
              <thead><tr><th>Invoice</th><th>Date</th><th>Description</th><th className="num">Total</th><th>Status</th><th /></tr></thead>
              <tbody>
                {real.map((v) => (
                  <tr key={v.id}>
                    <td>{v.id}</td><td>{new Date(v.date).toLocaleDateString()}</td><td>{v.description}</td>
                    <td className="num">{money(currency, v.total / 100)}</td>
                    <td><span className={`badge ${v.status === 'paid' ? 'b-organic' : 'b-sponsored'}`}>{v.status}</span></td>
                    <td>{v.pdf && <a className="linkish" href={v.pdf} target="_blank" rel="noreferrer">PDF</a>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <p className="muted">No invoices yet.</p>
      ) : (
        <>
          <div className="table-wrap">
            <table className="inv">
              <thead><tr><th>Invoice</th><th>Date</th><th>Plan</th><th className="num">Total</th><th>Status</th><th /></tr></thead>
              <tbody>
                {sample.map((v) => (
                  <tr key={v.id}>
                    <td>{v.id}</td>
                    <td>{v.date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}</td>
                    <td>{v.plan}</td>
                    <td className="num">{money(currency, v.total)}</td>
                    <td><span className={`badge ${v.status === 'Paid' ? 'b-organic' : 'b-sponsored'}`}>{v.status}</span></td>
                    <td><button type="button" className="linkish" onClick={() => setOpenInv(openInv === v.id ? null : v.id)}>{openInv === v.id ? 'Hide' : 'View'}</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {openInv && (() => {
            const v = sample.find((x) => x.id === openInv);
            return (
              <section className="card invoice top-gap">
                <div className="inv-head"><div><b>RŌUTE</b><p className="muted small">Invoice {v.id}</p></div><div className="num"><p className="small">{v.date.toLocaleDateString()}</p><span className="badge b-sample">Sample</span></div></div>
                <p className="small">Billed to <b>{venue.name}</b></p>
                <table className="inv"><tbody>
                  <tr><td>{v.plan} · monthly</td><td className="num">{money(currency, v.sub)}</td></tr>
                  <tr><td>GST ({Math.round(taxRate * 100)}%)</td><td className="num">{money(currency, v.tax)}</td></tr>
                  <tr className="total"><td>Total</td><td className="num">{money(currency, v.total)}</td></tr>
                </tbody></table>
                <button type="button" className="btn small" onClick={() => window.print()}>Print</button>
              </section>
            );
          })()}
          <p className="muted small top-gap">These show what billing will look like. Once you subscribe through Stripe, your real invoices replace them.</p>
        </>
      )}
    </Shell>
  );
}

// ---------- Event hosting: presets, custom reach-out, and requests from clubs
const PRESETS = [
  { id: 'finish', name: 'Group run finish line', blurb: 'A run club or open group run ends at your door.', activity: 'run', distance: 8, spots: 30, recurring: 'weekly' },
  { id: 'ridestop', name: 'Ride café stop', blurb: 'A mid-ride coffee stop for a group ride.', activity: 'ride', distance: 25, spots: 20, recurring: 'weekly' },
  { id: 'beginner', name: 'Beginner 5K social', blurb: 'An easy, no-drop 5K with a social after.', activity: 'run', distance: 5, spots: 40, recurring: 'monthly' },
  { id: 'clubbase', name: 'Run club home base', blurb: 'A regular club meets and finishes at your venue.', activity: 'run', distance: 6, spots: 50, recurring: 'weekly' },
  { id: 'brunch', name: 'Post-run brunch or tasting', blurb: 'Food or drinks for finishers, included in the ticket.', activity: 'run', distance: 7, spots: 24, recurring: 'one-off', fee: 15 },
  { id: 'clinic', name: 'Workshop or clinic', blurb: 'Gear fitting, a nutrition talk, or a mobility session.', activity: 'run', distance: 3, spots: 20, recurring: 'one-off', fee: 10 },
  { id: 'charity', name: 'Charity fun run', blurb: 'A short fun run raising money for a local cause.', activity: 'run', distance: 5, spots: 100, recurring: 'one-off', fee: 20 },
  { id: 'launch', name: 'Product launch run', blurb: 'Show off a new product to runners or riders.', activity: 'run', distance: 5, spots: 40, recurring: 'one-off' },
];

function sampleRequests(city) {
  const when = (days, h) => { const d = new Date(); d.setDate(d.getDate() + days); d.setHours(h, 0, 0, 0); return d.toISOString(); };
  const c = city.clubs;
  return [
    { id: 'r1', club: c[0]?.name, kind: 'Finish a group run here', date: when(6, 8), people: 24, note: 'Saturday 10K finishing at your door. Could you hold a long table for about 30 minutes?' },
    { id: 'r2', club: c[1]?.name, kind: 'Host a ride meet-up', date: when(9, 9), people: 16, note: 'Coffee stop halfway through our Sunday ride. Bike parking matters most.' },
    { id: 'r3', club: c[2]?.name, kind: 'Co-host a beginner social', date: when(13, 18), people: 30, note: 'Monthly beginner 5K with a social after. Happy to feature your offer.' },
  ].filter((r) => r.club);
}

const SUPPORT = import.meta.env.VITE_SUPPORT_EMAIL;

export function EventRequestsPage({ venue, city }) {
  const [answers, setAnswers] = useStored(`requests:${venue.id}`, {});
  const [mine, setMine] = useStored(`hosted:${venue.id}`, []);
  const [niche, setNiche] = useStored(`niche:${venue.id}`, []);
  const [, tick] = useStored('hostedTick', 0);
  const [payouts] = useStored(`payouts:biz:${venue.id}`, null);
  const [preset, setPreset] = useState(null);
  const blank = { title: '', date: '', activity: 'run', trail: city.trails[0].id, distance: 5, spots: 20, price: 0, recurring: 'one-off', notes: '' };
  const [d, setD] = useState(blank);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const [ask, setAsk] = useState({ idea: '', size: '', when: '', contact: '' });
  const reqs = sampleRequests(city);
  const answer = (id, a) => setAnswers({ ...answers, [id]: a });
  const set = (k) => (e) => setD({ ...d, [k]: e.target.type === 'number' ? Number(e.target.value) : e.target.value });

  const choose = (p) => morph(() => { setPreset(p.id); setD({ ...blank, title: p.name, activity: p.activity, distance: p.distance, spots: p.spots, price: p.fee ?? 0, recurring: p.recurring }); setErr(''); }, 'panel');

  const submit = async (e) => {
    e.preventDefault();
    if (!d.title.trim()) return setErr('Give the event a name.');
    if (!d.date || new Date(d.date) < new Date()) return setErr('Pick a date and time in the future.');
    if (!(d.price >= 0 && d.price <= 500)) return setErr('Participant fee must be between 0 and 500.');
    const id = `h${Date.now()}`;
    const ev = { ...d, id, title: d.title.trim(), preset: PRESETS.find((p) => p.id === preset)?.name, status: 'Awaiting listing fee' };
    setMine([ev, ...mine]);
    setErr('');
    setPreset(null);
    setD(blank);
    const r = await businessCheckout('event', city.id, venue.id, '#/events', { listingId: id }).catch((x) => ({ unavailable: x.message }));
    if (r?.unavailable) {
      setMine((cur) => cur.map((h) => (h.id === id ? { ...h, status: 'Listed (fee charged once payments go live)' } : h)));
      tick(Date.now());
      setMsg(`${r.unavailable} Your event is listed in Social now; the listing fee will be charged once payments are switched on.`);
    }
  };

  const sendNiche = (e) => {
    e.preventDefault();
    if (!ask.idea.trim()) return;
    setNiche([{ ...ask, id: `n${Date.now()}`, at: new Date().toISOString() }, ...niche]);
    if (SUPPORT) location.href = `mailto:${SUPPORT}?subject=${encodeURIComponent(`Custom event idea from ${venue.name}`)}&body=${encodeURIComponent(`${ask.idea}\n\nGroup size: ${ask.size}\nTiming: ${ask.when}\nContact: ${ask.contact}`)}`;
    setAsk({ idea: '', size: '', when: '', contact: '' });
  };

  return (
    <Shell title="Event hosting" lede="Host a ready-made event, reach out about something more unusual, and answer clubs that want to visit.">
      <PayNote />
      {msg && <p className="ok-note">{msg} <button type="button" className="linkish" onClick={() => setMsg('')}>Dismiss</button></p>}

      <div className="section-head first"><h2>What you can host</h2><span className="muted small">Listing fee {PLANS.find((p) => p.id === 'event').price.replace('$', city.currency)} per event</span></div>
      <div className="presets">
        {PRESETS.map((p) => (
          <button type="button" key={p.id} className={`preset ${preset === p.id ? 'on' : ''}`} onClick={() => choose(p)} style={preset === p.id ? { viewTransitionName: 'preset-pick' } : undefined}>
            <b>{p.name}</b>
            <span className="small muted">{p.blurb}</span>
            <span className="tags"><span>{p.activity === 'ride' ? 'Ride' : 'Run'} · {p.distance} km</span><span>{p.recurring}</span>{p.fee ? <span>Suggested fee {city.currency}{p.fee}</span> : <span>Free to join</span>}</span>
          </button>
        ))}
      </div>

      {preset && (
        <section className="card top-gap">
          <h3>Set up: {PRESETS.find((p) => p.id === preset).name}</h3>
          <form className="set-form" onSubmit={submit}>
            <div className="grid2">
              <label className="field"><span className="field-label">Event name</span><input type="text" value={d.title} onChange={set('title')} maxLength={60} /></label>
              <label className="field"><span className="field-label">Date and time</span><input type="datetime-local" value={d.date} onChange={set('date')} /></label>
              <label className="field"><span className="field-label">Trail</span><select value={d.trail} onChange={set('trail')}>{city.trails.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select></label>
              <label className="field"><span className="field-label">Distance (km)</span><input type="number" min="1" max="60" step="0.5" value={d.distance} onChange={set('distance')} /></label>
              <label className="field"><span className="field-label">Spots</span><input type="number" min="4" max="500" value={d.spots} onChange={set('spots')} /></label>
              <label className="field"><span className="field-label">Repeats</span><select value={d.recurring} onChange={set('recurring')}><option>one-off</option><option>weekly</option><option>monthly</option></select></label>
              <label className="field"><span className="field-label">Participant fee ({city.currency}, 0 = free)</span><input type="number" min="0" max="500" step="1" value={d.price} onChange={set('price')} /></label>
            </div>
            <label className="field"><span className="field-label">Notes for participants</span><input type="text" value={d.notes} onChange={set('notes')} maxLength={140} placeholder="What's included, where to meet" /></label>
            {d.price > 0 && !payouts?.ready && <p className="muted small">Participants pay RŌUTE when they register. To receive your share after the event (minus a 10% fee), <a href="#/billing">set up payouts</a>.</p>}
            {err && <p className="warn">{err}</p>}
            <div className="actions"><button type="submit" className="btn primary">Pay listing fee and publish</button><button type="button" className="btn ghost" onClick={() => setPreset(null)}>Cancel</button></div>
          </form>
        </section>
      )}

      {mine.length > 0 && (
        <section className="card top-gap">
          <h3>Your events</h3>
          <ul className="plain-list">
            {mine.map((m) => (
              <li key={m.id}><b>{m.title}</b> · {new Date(m.date).toLocaleString()} · {m.spots} spots · {m.price > 0 ? `${city.currency}${m.price} entry` : 'free entry'} · <span className="muted">{m.status}</span>{' '}
                <button type="button" className="linkish" onClick={() => { setMine(mine.filter((x) => x.id !== m.id)); tick(Date.now()); }}>Withdraw</button></li>
            ))}
          </ul>
        </section>
      )}

      <section className="card top-gap">
        <h3>Something more niche?</h3>
        <p className="muted small">Trail clean-ups, night runs, races, brand collaborations, anything that doesn't fit above. Tell us about it and we'll help set it up.</p>
        <form className="set-form" onSubmit={sendNiche}>
          <label className="field"><span className="field-label">Your idea</span><textarea rows="3" value={ask.idea} onChange={(e) => setAsk({ ...ask, idea: e.target.value })} maxLength={800} placeholder="e.g. A full-moon trail run finishing with a bonfire and hot cider" /></label>
          <div className="grid2">
            <label className="field"><span className="field-label">Expected group size</span><input type="text" value={ask.size} onChange={(e) => setAsk({ ...ask, size: e.target.value })} maxLength={40} /></label>
            <label className="field"><span className="field-label">When</span><input type="text" value={ask.when} onChange={(e) => setAsk({ ...ask, when: e.target.value })} maxLength={60} placeholder="Dates or flexible" /></label>
            <label className="field"><span className="field-label">Best way to reach you</span><input type="text" value={ask.contact} onChange={(e) => setAsk({ ...ask, contact: e.target.value })} maxLength={80} /></label>
          </div>
          <div className="actions"><button type="submit" className="btn primary" disabled={!ask.idea.trim()}>Send to the RŌUTE team</button>{!SUPPORT && <span className="muted small">Saved here for now; it reaches the team once a support inbox is connected.</span>}</div>
        </form>
        {niche.length > 0 && <ul className="plain-list top-gap">{niche.map((n) => <li key={n.id}>{n.idea.slice(0, 90)}{n.idea.length > 90 ? '…' : ''} · <span className="muted">sent {new Date(n.at).toLocaleDateString()}</span></li>)}</ul>}
      </section>

      <div className="section-head"><h2>Requests from clubs</h2><span className="badge b-sample">Sample requests</span></div>
      <div className="req-list">
        {reqs.map((r) => (
          <article key={r.id} className="card req">
            <div className="req-top">
              <div><b>{r.club}</b><p className="muted small">{r.kind} · {new Date(r.date).toLocaleString(undefined, { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })} · about {r.people} people</p></div>
              {answers[r.id] && <span className={`badge ${answers[r.id] === 'accepted' ? 'b-organic' : 'b-sample'}`}>{answers[r.id] === 'accepted' ? 'Accepted' : answers[r.id] === 'declined' ? 'Declined' : 'New time proposed'}</span>}
            </div>
            <p className="small">{r.note}</p>
            {r.people > (venue.capacity ?? 0) && <p className="warn">That's more people than your {venue.capacity} seats. Consider standing room or a second time slot.</p>}
            {!answers[r.id] ? (
              <div className="actions">
                <button type="button" className="btn primary small" onClick={() => answer(r.id, 'accepted')}>Accept</button>
                <button type="button" className="btn small" onClick={() => answer(r.id, 'proposed')}>Propose another time</button>
                <button type="button" className="btn ghost small" onClick={() => answer(r.id, 'declined')}>Decline</button>
              </div>
            ) : <button type="button" className="linkish" onClick={() => answer(r.id, null)}>Change answer</button>}
          </article>
        ))}
      </div>
    </Shell>
  );
}

// ---------- Promotions and affiliates
export function PromotionsPage({ venue, city }) {
  const [promos, setPromos] = useStored(`promos:${venue.id}`, []);
  const [collabs, setCollabs] = useStored(`collabs:${venue.id}`, {});
  const [draft, setDraft] = useState({ name: '', offer: '', ends: '' });
  const [copied, setCopied] = useState('');
  const code = (venue.id.replace(/^sg-/, '').slice(0, 6) + (venue.id.length * 7)).toUpperCase();
  const link = `${location.origin}/?ref=${code}`;
  const copy = async (text, id) => { try { await navigator.clipboard.writeText(text); setCopied(id); setTimeout(() => setCopied(''), 1500); } catch { setCopied('fail'); } };
  const offers = [
    { id: 'c1', who: city.clubs[0]?.name ?? 'A local run club', what: 'Feature your offer in their weekly newsletter to members, in exchange for a members-only discount.' },
    { id: 'c2', who: 'A local cycling creator', what: 'A ride video ending at your venue, with your affiliate link in the description.' },
  ];

  return (
    <Shell title="Promotions & affiliates" lede="Share your own link, run time-limited promotions, and team up with clubs and creators.">
      <section className="card">
        <h3>Your affiliate link</h3>
        <p className="muted small">People who sign up through this link see your venue first when it fits their route. Ranking is never affected.</p>
        <div className="copy-row">
          <input type="text" readOnly value={link} aria-label="Affiliate link" />
          <button type="button" className="btn small" onClick={() => copy(link, 'link')}>{copied === 'link' ? 'Copied' : 'Copy link'}</button>
        </div>
        <div className="copy-row">
          <input type="text" readOnly value={code} aria-label="Promo code" />
          <button type="button" className="btn small" onClick={() => copy(code, 'code')}>{copied === 'code' ? 'Copied' : 'Copy code'}</button>
        </div>
        {copied === 'fail' && <p className="warn">Couldn't copy. Select the text and copy it yourself.</p>}
        <p className="muted small">Link tracking starts when the backend is live, so there are no click or sign-up numbers yet.</p>
      </section>

      <section className="card">
        <h3>Promotions</h3>
        <form className="set-form" onSubmit={(e) => { e.preventDefault(); if (!draft.name.trim() || !draft.offer.trim()) return; setPromos([{ ...draft, id: `p${Date.now()}`, name: draft.name.trim(), offer: draft.offer.trim(), live: true }, ...promos]); setDraft({ name: '', offer: '', ends: '' }); }}>
          <div className="grid2">
            <label className="field"><span className="field-label">Promotion name</span><input type="text" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder="e.g. Rainy-day warm-up" maxLength={50} /></label>
            <label className="field"><span className="field-label">Offer</span><input type="text" value={draft.offer} onChange={(e) => setDraft({ ...draft, offer: e.target.value })} placeholder="e.g. Free hot chocolate after a run" maxLength={80} /></label>
            <label className="field"><span className="field-label">Ends</span><input type="date" value={draft.ends} onChange={(e) => setDraft({ ...draft, ends: e.target.value })} /></label>
          </div>
          <div className="actions"><button type="submit" className="btn primary">Create promotion</button></div>
        </form>
        {promos.length > 0 && (
          <ul className="plain-list top-gap">
            {promos.map((p) => (
              <li key={p.id}><b>{p.name}</b>: {p.offer}{p.ends ? ` · until ${new Date(p.ends).toLocaleDateString()}` : ''} · <span className={p.live ? 'ok-inline' : 'muted'}>{p.live ? 'Live' : 'Paused'}</span>{' '}
                <button type="button" className="linkish" onClick={() => setPromos(promos.map((x) => (x.id === p.id ? { ...x, live: !x.live } : x)))}>{p.live ? 'Pause' : 'Resume'}</button>{' '}
                <button type="button" className="linkish" onClick={() => setPromos(promos.filter((x) => x.id !== p.id))}>Delete</button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="section-head"><h2>Collaboration requests</h2><span className="badge b-sample">Sample requests</span></div>
      <div className="req-list">
        {offers.map((o) => (
          <article key={o.id} className="card req">
            <div className="req-top"><b>{o.who}</b>{collabs[o.id] && <span className={`badge ${collabs[o.id] === 'yes' ? 'b-organic' : 'b-sample'}`}>{collabs[o.id] === 'yes' ? 'Interested' : 'Not now'}</span>}</div>
            <p className="small">{o.what}</p>
            {!collabs[o.id]
              ? <div className="actions"><button type="button" className="btn primary small" onClick={() => setCollabs({ ...collabs, [o.id]: 'yes' })}>I'm interested</button><button type="button" className="btn ghost small" onClick={() => setCollabs({ ...collabs, [o.id]: 'no' })}>Not now</button></div>
              : <button type="button" className="linkish" onClick={() => setCollabs({ ...collabs, [o.id]: null })}>Change answer</button>}
          </article>
        ))}
      </div>
    </Shell>
  );
}

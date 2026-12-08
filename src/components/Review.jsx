import { useEffect, useState } from 'react';
import { TYPE_LABELS, getCity } from '../data.js';
import { fmtH } from '../planner.js';
import { STATUS, autoChecks, decide, useApplications, submitApplication, fetchAllApplications, decideOnServer } from '../applications.js';
import { hasBackend } from '../backend.js';
import { PinMap, nearestRoute } from './BizApply.jsx';
import { morph } from '../motion.js';
import { PLANS } from './Business.jsx';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const FILTERS = [['pending', 'To review'], ['info', 'Waiting on business'], ['approved', 'Approved'], ['rejected', 'Not approved'], ['all', 'All']];

// Made-up applications so the review flow can be tried. Clearly labelled as samples.
const SAMPLE_APPS = [
  {
    sample: true, name: 'Sample: Seaside Sourdough Co.', type: 'bakery', city: 'vancouver', address: '2100 Cornwall Ave', website: 'seasidesourdough.example',
    phone: '+1 604 555 0142', description: 'Made-up bakery for testing reviews. Sourdough, cinnamon buns and a water refill station by the door.', price: '',
    pos: [49.27262, -123.15295], hours: [[[8, 16]], [], [[7, 17]], [[7, 17]], [[7, 17]], [[7, 17]], [[8, 16]]],
    capacity: 18, bike: true, washroom: true, water: true, plan: 'route',
    contact: { name: 'Sample Owner', role: 'Owner', email: 'owner@seasidesourdough.example', phone: '+1 604 555 0143' }, proof: { method: 'domain', licence: '', file: null },
  },
  {
    sample: true, name: 'Sample: Blanca Street Bikes & Brew', type: 'cafe', city: 'vancouver', address: '4400 West 10th Ave', website: '',
    phone: '', description: 'Made-up café and bike shop for testing reviews.', price: '',
    pos: null, hours: [[], [[7, 18]], [[7, 18]], [[7, 18]], [[7, 18]], [[7, 18]], [[8, 18]]],
    capacity: 10, bike: true, washroom: false, water: true, plan: 'listing',
    contact: { name: 'Sample Manager', role: 'Manager', email: 'manager@gmail.example', phone: '+1 604 555 0177' }, proof: { method: 'licence', licence: '', file: null },
  },
];

/** Applications from Supabase, for staff. Same shape as the on-device list. */
function useServerApplications() {
  const [apps, setApps] = useState([]);
  const [state, setState] = useState('loading'); // loading | ready | error
  const load = () => fetchAllApplications().then((a) => { setApps(a); setState('ready'); }).catch(() => setState('error'));
  useEffect(() => { load(); }, []);
  return { apps, state, reload: load, replace: (a) => setApps((list) => list.map((x) => (x.id === a.id ? a : x))) };
}

export default function Review() {
  return hasBackend ? <ServerReview /> : <LocalReview />;
}

function ServerReview() {
  const { apps, state, reload, replace } = useServerApplications();
  // Decisions go to the server; the returned row replaces the one on screen.
  const onDecide = async (app, status, note, pos) => replace(await decideOnServer(app, status, note, pos));
  return <ReviewPage apps={apps} onDecide={onDecide} state={state} onReload={reload} />;
}

function LocalReview() {
  const [apps, setApps] = useApplications();
  const onDecide = async (app, status, note, pos) => setApps(decide(apps, app.id, status, note, pos));
  const loadSamples = () => setApps(SAMPLE_APPS.reduce((list, a) => submitApplication(list, a), apps));
  return <ReviewPage apps={apps} onDecide={onDecide} onSamples={loadSamples} state="ready" />;
}

function ReviewPage({ apps, onDecide, onSamples, onReload, state }) {
  const [filter, setFilter] = useState('pending');
  const [openId, setOpenId] = useState(null);
  const shown = apps.filter((a) => filter === 'all' || a.status === filter);
  const count = (s) => apps.filter((a) => a.status === s).length;
  const open = apps.find((a) => a.id === openId);

  return (
    <div className="page review">
      <header className="intro">
        <p className="eyebrow">RŌUTE staff</p>
        <h1>Business applications</h1>
        <p className="lede">Check each venue is real, that the applicant can act for it, and that its pin and hours are right. Approved venues go on the map straight away.</p>
      </header>
      <div className="chips">
        {FILTERS.map(([id, label]) => <button key={id} type="button" className={`chip ${filter === id ? 'on' : ''}`} onClick={() => setFilter(id)}>{label}{id !== 'all' ? ` · ${count(id)}` : ` · ${apps.length}`}</button>)}
      </div>

      <div className="review-grid">
        <section className="review-list">
          {state === 'loading' && <div className="card"><p className="muted">Loading applications…</p></div>}
          {state === 'error' && <div className="card"><p className="warn">Couldn’t load applications.</p><button type="button" className="btn small" onClick={onReload}>Try again</button></div>}
          {state === 'ready' && !shown.length && (
            <div className="card">
              <p className="muted">Nothing here.</p>
              {!apps.length && onSamples && <button type="button" className="btn small" onClick={onSamples}>Load sample applications</button>}
            </div>
          )}
          {shown.map((a) => (
            <button key={a.id} type="button" className={`app-row ${a.id === openId ? 'on' : ''}`} onClick={() => morph(() => setOpenId(a.id), 'seg')}>
              <span className="app-row-top"><b>{a.name}</b><span className={`status ${STATUS[a.status].cls}`}>{STATUS[a.status].label}</span></span>
              <span className="muted small">{TYPE_LABELS[a.type] ?? a.type} · {getCity(a.city).name} · {new Date(a.submittedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</span>
            </button>
          ))}
        </section>
        <section className="review-detail">{open ? <Detail key={`${open.id}-${open.status}`} app={open} onDecide={onDecide} /> : <p className="muted card">Choose an application to review.</p>}</section>
      </div>
    </div>
  );
}

function Detail({ app, onDecide }) {
  const [pos, setPos] = useState(app.pos);
  const [note, setNote] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const send = async (status, text) => {
    setBusy(true);
    setErr('');
    try { await onDecide(app, status, text, pos); setNote(''); } catch (e) { setErr(e.message); }
    setBusy(false);
  };
  const checks = autoChecks({ ...app, pos });
  const near = pos ? nearestRoute(app.city, pos) : null;
  const act = (status) => {
    if (status === 'approved' && !pos) return setErr('Place the venue on the map before approving.');
    if (status !== 'approved' && !note.trim()) return setErr(status === 'info' ? 'Say what the business needs to send.' : 'Give a reason so the business knows what to fix.');
    send(status, note.trim());
  };

  return (
    <div className="card">
      <div className="app-row-top"><h3>{app.name}</h3><span className={`status ${STATUS[app.status].cls}`}>{STATUS[app.status].label}</span></div>
      <p className="muted small">{TYPE_LABELS[app.type] ?? app.type}{app.price ? ` · ${app.price}` : ''} · {app.address}, {getCity(app.city).name}{app.website ? <> · <a href={/^https?:/.test(app.website) ? app.website : `https://${app.website}`} target="_blank" rel="noreferrer">{app.website}</a></> : null}</p>
      <p>{app.description}</p>

      <h4>Checks</h4>
      <ul className="checks">{checks.map((c) => <li key={c.label} className={c.ok ? 'ok' : 'no'}>{c.ok ? '✓' : '✕'} {c.label}<span>{c.detail}</span></li>)}</ul>
      <p className="muted small">Automatic checks help, but always confirm by phone, the website or the licence registry before approving.</p>

      <h4>Location</h4>
      <PinMap cityId={app.city} pos={pos} onPick={app.status === 'approved' ? null : setPos} />
      {near && <p className="muted small">{Math.round(near.d * 1000)} m from {near.name}{near.d > 0.45 ? ', too far to be suggested on routes for now' : ''}. {app.status !== 'approved' && 'Tap the map to move the pin.'}</p>}

      <div className="grid2 review-facts">
        <div>
          <h4>Hours</h4>
          <ul className="hours-list">{app.hours.map((s, i) => <li key={i}><b>{DAYS[i]}</b> {s.length ? s.map(([o, c]) => `${fmtH(o)}–${fmtH(c)}`).join(', ') : 'Closed'}</li>)}</ul>
        </div>
        <div>
          <h4>Facilities</h4>
          <p className="small">{app.capacity != null ? `${app.capacity} seats` : 'Seats not given'} · {[app.bike && 'Bike parking', app.washroom && 'Washroom', app.water && 'Water refills'].filter(Boolean).join(' · ') || 'No extras'}</p>
          <h4>Contact</h4>
          <p className="small">{app.contact.name} ({app.contact.role})<br />{app.contact.email}<br />{app.contact.phone}</p>
          <p className="small muted">Interested in: {PLANS.find((p) => p.id === app.plan)?.name ?? app.plan}</p>
        </div>
      </div>

      <h4>History</h4>
      <ol className="timeline">{app.history.map((h, i) => <li key={i}><span className="muted small">{new Date(h.at).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</span> {h.what}</li>)}</ol>

      {app.status !== 'approved' ? (
        <div className="decide">
          <label className="field"><span className="field-label">Note to the business <span className="muted">· needed to ask for info or decline</span></span>
            <textarea rows="2" value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Please upload a utility bill showing the business address." />
          </label>
          {err && <p className="warn">{err}</p>}
          <div className="ra-row">
            <button type="button" className="btn primary" disabled={busy} onClick={() => act('approved')}>Approve and publish</button>
            <button type="button" className="btn" disabled={busy} onClick={() => act('info')}>Ask for more info</button>
            <button type="button" className="btn ghost" disabled={busy} onClick={() => act('rejected')}>Decline</button>
          </div>
        </div>
      ) : (
        <div className="decide">
          <p className="ok-note small">Live on the map{app.venueId ? ` as “${app.name}”` : ''}. The business can sign in with {app.contact.email}.</p>
          {err && <p className="warn">{err}</p>}
          <button type="button" className="btn ghost small" disabled={busy} onClick={() => send('info', note.trim() || 'Listing paused for review')}>Take off the map</button>
        </div>
      )}
    </div>
  );
}

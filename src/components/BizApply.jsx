import { useState } from 'react';
import { MapContainer, TileLayer, Marker, Polyline, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import { CITY_LIST, TYPE_LABELS, getCity } from '../data.js';
import { trailGeometries } from '../planner.js';
import { nearestOnPath, cumulative } from '../geo.js';
import { morph } from '../motion.js';
import { PROOF, STATUS, submitApplication, useApplications, sendMyApplication } from '../applications.js';
import { hasBackend, signUp } from '../backend.js';
import { PLANS } from './Business.jsx';
import { PHONE } from '../account.js';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const STEPS = ['Your venue', 'Location & hours', 'Facilities', 'Contact & proof'];
const CARTO_KEY = import.meta.env.VITE_CARTO_KEY;
const TILES = `https://basemaps.cartocdn.com/rastertiles/light_all/{z}/{x}/{y}{r}.png${CARTO_KEY ? `?key=${CARTO_KEY}` : ''}`;
const PIN = L.divIcon({ className: '', html: '<div class="pin pin-finish">★</div>', iconSize: [30, 30], iconAnchor: [15, 15] });

const toTime = (h) => `${String(Math.floor(h % 24)).padStart(2, '0')}:${String(Math.round((h % 1) * 60)).padStart(2, '0')}`;
const fromTime = (t) => { const [h, m] = t.split(':').map(Number); return h + m / 60; };

/** How far a point is from the nearest RŌUTE trail (km), and which one. */
export function nearestRoute(cityId, pos) {
  let best = { d: Infinity, name: '' };
  const city = getCity(cityId);
  for (const g of trailGeometries(cityId)) {
    const n = nearestOnPath(g.pts, cumulative(g.pts), pos);
    if (n.d < best.d) best = { d: n.d, name: city.trails.find((t) => t.id === g.id)?.name ?? g.id };
  }
  return best;
}

function Picker({ onPick }) {
  useMapEvents({ click: (e) => onPick([+e.latlng.lat.toFixed(6), +e.latlng.lng.toFixed(6)]) });
  return null;
}

/** A small map to place or check a venue's pin, with the city's routes drawn in. */
export function PinMap({ cityId, pos, onPick }) {
  const city = getCity(cityId);
  return (
    <div className="pin-map">
      <MapContainer key={`${cityId}-${pos ? 'p' : 'c'}`} center={pos ?? city.center} zoom={pos ? 17 : city.zoom} className="map" zoomControl attributionControl>
        <TileLayer url={TILES} attribution="&copy; OpenStreetMap contributors &copy; CARTO" maxZoom={20} detectRetina />
        {trailGeometries(cityId).map((g) => <Polyline key={g.id} positions={g.pts} pathOptions={{ color: '#527a77', weight: 3, opacity: 0.5 }} />)}
        {pos && <Marker position={pos} icon={PIN} />}
        {onPick && <Picker onPick={onPick} />}
      </MapContainer>
    </div>
  );
}

const blankHours = () => DAYS.map(() => ({ open: true, from: '08:00', to: '17:00' }));

/**
 * The business application. With the backend set up, applying also creates the applicant's
 * RŌUTE account (or uses the one they signed in with), and the application goes to staff in Supabase.
 */
export default function BizApply({ onBack, existing, account = null, onAccount = () => {} }) {
  const [apps, setApps] = useApplications();
  const [step, setStep] = useState(0);
  const [error, setError] = useState('');
  const [finding, setFinding] = useState(false);
  const [done, setDone] = useState(null);
  const [busy, setBusy] = useState(false);
  const [pw, setPw] = useState({ password: '', confirm: '' });
  const needsPassword = hasBackend && !account && !existing;
  const [d, setD] = useState(() => existing ? {
    ...existing, hoursForm: existing.hours.map((s) => (s.length ? { open: true, from: toTime(s[0][0]), to: toTime(s[0][1]) } : { open: false, from: '08:00', to: '17:00' })), terms: false,
  } : {
    name: '', type: 'cafe', city: CITY_LIST[0].id, address: '', website: '', phone: '', description: '', price: '',
    pos: null, hoursForm: blankHours(), capacity: '', bike: false, washroom: false, water: false, plan: 'listing',
    contact: { name: account?.name ?? '', role: 'Owner', email: account?.email ?? '', phone: '' }, proof: { method: 'domain', licence: '', file: null }, terms: false,
  });
  const set = (patch) => { setD({ ...d, ...patch }); setError(''); };
  const setC = (patch) => set({ contact: { ...d.contact, ...patch } });
  const setP = (patch) => set({ proof: { ...d.proof, ...patch } });
  const setDay = (i, patch) => set({ hoursForm: d.hoursForm.map((x, j) => (j === i ? { ...x, ...patch } : x)) });
  const city = getCity(d.city);
  const types = [...new Set([...city.destTypes, 'activity'])];
  const near = d.pos ? nearestRoute(d.city, d.pos) : null;

  const find = async () => {
    if (!d.address.trim()) return setError('Add the street address first.');
    setFinding(true);
    try {
      const q = new URLSearchParams({ format: 'jsonv2', limit: '1', q: `${d.address}, ${city.name}`, countrycodes: d.city === 'singapore' ? 'sg' : 'ca' });
      const j = await (await fetch(`https://nominatim.openstreetmap.org/search?${q}`)).json();
      if (j[0]) set({ pos: [+(+j[0].lat).toFixed(6), +(+j[0].lon).toFixed(6)] });
      else setError('We couldn’t find that address. Tap the map where your door is instead.');
    } catch {
      setError('Address search isn’t available right now. Tap the map where your door is instead.');
    }
    setFinding(false);
  };

  const check = (i) => {
    if (i === 0) {
      if (!d.name.trim()) return 'Add your venue’s name.';
      if (!d.address.trim()) return 'Add the street address.';
      if (d.phone.trim() && !PHONE.test(d.phone.trim())) return 'Check the venue phone number.';
      if (d.description.trim().length < 20) return 'Describe your venue in a sentence or two (20+ characters).';
    }
    if (i === 1) {
      if (!d.pos) return 'Place your venue on the map: use “Find address” or tap the map.';
      if (!d.hoursForm.some((x) => x.open)) return 'Add at least one day you’re open.';
      if (d.hoursForm.some((x) => x.open && x.from === x.to)) return 'Opening and closing times can’t be the same.';
    }
    if (i === 2 && d.capacity !== '' && !(Number(d.capacity) >= 0)) return 'Seats should be a number.';
    if (i === 3) {
      if (!d.contact.name.trim()) return 'Add the contact person’s name.';
      if (!EMAIL.test(d.contact.email.trim())) return 'Add a valid contact email.';
      if (!PHONE.test(d.contact.phone.trim())) return 'Add a contact phone number so we can reach you.';
      if (d.proof.method === 'domain' && !d.website.trim()) return 'Add your website on step 1, or choose another kind of proof.';
      if (d.proof.method === 'licence' && d.proof.licence.trim().length < 5) return 'Add your business licence number.';
      if (d.proof.method === 'document' && !d.proof.file) return 'Choose a document to upload.';
      if (needsPassword) {
        if (pw.password.length < 8 || !/[A-Za-z]/.test(pw.password) || !/[0-9]/.test(pw.password)) return 'Choose a password of at least 8 characters with a letter and a number.';
        if (pw.password !== pw.confirm) return 'The passwords don’t match.';
      }
      if (!d.terms) return 'Please confirm you can act for this business and agree to the partner terms.';
      if (!hasBackend && !existing && apps.some((a) => a.contact.email === d.contact.email.trim().toLowerCase())) return 'There’s already an application for this email. Sign in with it to see its status.';
    }
    return '';
  };

  const next = async (e) => {
    e.preventDefault();
    if (busy) return;
    const err = check(step);
    if (err) return setError(err);
    if (step < STEPS.length - 1) return morph(() => { setStep(step + 1); setError(''); }, 'panel');
    const { hoursForm, terms, ...rest } = d;
    // Hours past midnight (e.g. 17:00–01:00) run into the next day.
    const hours = hoursForm.map((x) => { if (!x.open) return []; const o = fromTime(x.from); let c = fromTime(x.to); if (c <= o) c += 24; return [[o, c]]; });
    const app = { ...rest, hours, name: d.name.trim(), capacity: d.capacity === '' ? null : Number(d.capacity), contact: { ...d.contact, email: d.contact.email.trim().toLowerCase() } };
    if (hasBackend) {
      setBusy(true);
      try {
        if (!account && !existing) {
          const r = await signUp({ role: 'user', email: app.contact.email, name: app.contact.name.trim(), city: app.city }, pw.password);
          if (r.confirm) throw new Error(`We sent a link to ${app.contact.email}. Open it, then sign in on the Business tab to finish your application.`);
          onAccount(r.session);
        }
        const saved = await sendMyApplication(app, existing?.id);
        setBusy(false);
        return morph(() => setDone(saved), 'panel');
      } catch (err) {
        setBusy(false);
        return setError(err.message);
      }
    }
    const list = submitApplication(apps, app);
    setApps(list);
    morph(() => setDone(list.find((a) => a.contact.email === app.contact.email)), 'panel');
  };

  if (done) return <ApplicationStatus app={done} onBack={onBack} />;

  return (
    <form className="entry-card signup apply" onSubmit={next} noValidate>
      <button type="button" className="back" onClick={step ? () => morph(() => { setStep(step - 1); setError(''); }, 'panel') : onBack}>&larr; {step ? 'Back' : 'Back to sign in'}</button>
      <h2>{existing ? 'Update your application' : 'List your business'}</h2>
      <p className="muted small">Tell us about your venue. Our team checks every application, usually within 2 business days, before it goes on the map.</p>
      <ol className="steps" aria-label="Progress">
        {STEPS.map((s, i) => <li key={s} className={i === step ? 'on' : i < step ? 'done' : ''} aria-current={i === step ? 'step' : undefined}><span>{i + 1}</span>{s}</li>)}
      </ol>
      {existing?.note && <p className="warn">Reviewer note: {existing.note}</p>}

      {step === 0 && (
        <>
          <label className="field"><span className="field-label">Venue name</span><input value={d.name} maxLength={80} onChange={(e) => set({ name: e.target.value })} /></label>
          <div className="grid2">
            <label className="field"><span className="field-label">Type</span>
              <select value={d.type} onChange={(e) => set({ type: e.target.value })}>{types.map((t) => <option key={t} value={t}>{TYPE_LABELS[t] ?? t}</option>)}</select>
            </label>
            <label className="field"><span className="field-label">City</span>
              <select value={d.city} onChange={(e) => set({ city: e.target.value, pos: null })}>{CITY_LIST.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
            </label>
          </div>
          <label className="field"><span className="field-label">Street address</span><input autoComplete="street-address" value={d.address} onChange={(e) => set({ address: e.target.value, pos: null })} placeholder="e.g. 2198 West 4th Avenue" /></label>
          <div className="grid2">
            <label className="field"><span className="field-label">Website <span className="muted">· optional</span></span><input value={d.website} onChange={(e) => set({ website: e.target.value })} placeholder="yourcafe.com" /></label>
            <label className="field"><span className="field-label">Venue phone <span className="muted">· optional</span></span><input type="tel" value={d.phone} onChange={(e) => set({ phone: e.target.value })} /></label>
          </div>
          <label className="field"><span className="field-label">What should runners know?</span>
            <textarea rows="3" maxLength={240} value={d.description} onChange={(e) => set({ description: e.target.value })} placeholder="e.g. Neighbourhood bakery known for sourdough; big patio and a water refill station." />
          </label>
          {['restaurant', 'bar'].includes(d.type) && (
            <div className="field"><span className="field-label">Typical spend per person <span className="muted">· optional</span></span>
              <div className="seg">{['$', '$$', '$$$', '$$$$'].map((p) => <button key={p} type="button" className={d.price === p ? 'on' : ''} aria-pressed={d.price === p} onClick={() => set({ price: d.price === p ? '' : p })}>{p}</button>)}</div>
              <p className="muted small field-hint">$ under $20 · $$ $20–39 · $$$ $40–74 · $$$$ $75+</p>
            </div>
          )}
        </>
      )}

      {step === 1 && (
        <>
          <div className="field">
            <span className="field-label">Where’s your door?</span>
            <div className="ra-row"><button type="button" className="btn small" onClick={find} disabled={finding}>{finding ? 'Searching…' : 'Find address on the map'}</button><span className="muted small">or tap the map to place the pin</span></div>
            <PinMap cityId={d.city} pos={d.pos} onPick={(pos) => set({ pos })} />
            {near && <p className={`small ${near.d > 0.45 ? 'warn' : 'ok-note'}`}>{near.d <= 0.45 ? `${Math.round(near.d * 1000)} m from the ${near.name} route, close enough to be suggested on routes.` : `${(near.d).toFixed(1)} km from the nearest route (${near.name}). You can still be listed, but you’ll only show on routes once one passes within 450 m.`}</p>}
          </div>
          <fieldset className="field-group">
            <legend className="field-label">Regular opening hours</legend>
            {d.hoursForm.map((x, i) => (
              <div key={DAYS[i]} className="hours-row">
                <label className="toggle"><input type="checkbox" checked={x.open} onChange={(e) => setDay(i, { open: e.target.checked })} /> {DAYS[i]}</label>
                {x.open ? (
                  <span className="hours-times">
                    <input type="time" aria-label={`${DAYS[i]} opens`} value={x.from} onChange={(e) => setDay(i, { from: e.target.value })} />
                    <span>to</span>
                    <input type="time" aria-label={`${DAYS[i]} closes`} value={x.to} onChange={(e) => setDay(i, { to: e.target.value })} />
                  </span>
                ) : <span className="muted small">Closed</span>}
              </div>
            ))}
            <button type="button" className="linkish" onClick={() => set({ hoursForm: d.hoursForm.map((x) => ({ ...x, from: d.hoursForm[1].from, to: d.hoursForm[1].to })) })}>Copy Monday’s times to every day</button>
          </fieldset>
        </>
      )}

      {step === 2 && (
        <>
          <label className="field"><span className="field-label">Seats <span className="muted">· for group runs and rides</span></span><input type="number" min="0" inputMode="numeric" value={d.capacity} onChange={(e) => set({ capacity: e.target.value })} /></label>
          <fieldset className="field-group">
            <legend className="field-label">For runners and riders</legend>
            <label className="toggle"><input type="checkbox" checked={d.bike} onChange={(e) => set({ bike: e.target.checked })} /> Bike parking</label>
            <label className="toggle"><input type="checkbox" checked={d.washroom} onChange={(e) => set({ washroom: e.target.checked })} /> Washroom customers can use</label>
            <label className="toggle"><input type="checkbox" checked={d.water} onChange={(e) => set({ water: e.target.checked })} /> Free water refills</label>
          </fieldset>
          <div className="field"><span className="field-label">Which plan interests you? <span className="muted">· you choose later</span></span>
            <div className="choice-list">{PLANS.map((p) => <button key={p.id} type="button" className={`choice ${d.plan === p.id ? 'on' : ''}`} aria-pressed={d.plan === p.id} onClick={() => set({ plan: p.id })}><b>{p.name} · {p.price}</b><span>{p.body}</span></button>)}</div>
          </div>
        </>
      )}

      {step === 3 && (
        <>
          <div className="grid2">
            <label className="field"><span className="field-label">Contact name</span><input autoComplete="name" value={d.contact.name} onChange={(e) => setC({ name: e.target.value })} /></label>
            <label className="field"><span className="field-label">Your role</span>
              <select value={d.contact.role} onChange={(e) => setC({ role: e.target.value })}>{['Owner', 'Manager', 'Marketing', 'Staff'].map((r) => <option key={r}>{r}</option>)}</select>
            </label>
            <label className="field"><span className="field-label">Work email</span><input type="email" autoComplete="email" value={d.contact.email} disabled={!!existing || !!account} onChange={(e) => setC({ email: e.target.value })} /></label>
            <label className="field"><span className="field-label">Phone</span><input type="tel" autoComplete="tel" value={d.contact.phone} onChange={(e) => setC({ phone: e.target.value })} /></label>
          </div>
          {needsPassword && (
            <>
              <p className="muted small">This also creates your RŌUTE business login, with the work email above.</p>
              <div className="grid2">
                <label className="field"><span className="field-label">Password</span><input type="password" autoComplete="new-password" value={pw.password} onChange={(e) => { setPw({ ...pw, password: e.target.value }); setError(''); }} placeholder="8+ characters" /></label>
                <label className="field"><span className="field-label">Confirm password</span><input type="password" autoComplete="new-password" value={pw.confirm} onChange={(e) => { setPw({ ...pw, confirm: e.target.value }); setError(''); }} /></label>
              </div>
            </>
          )}
          {account && !existing && <p className="muted small">Applying as {account.email}. You’ll sign in with this account once you’re approved.</p>}
          <fieldset className="field-group">
            <legend className="field-label">How can we confirm you run this business?</legend>
            {PROOF.map((p) => (
              <label key={p.id} className="toggle"><input type="radio" name="proof" checked={d.proof.method === p.id} onChange={() => setP({ method: p.id })} /><span><b>{p.label}</b><br /><span className="muted small">{p.hint}</span></span></label>
            ))}
            {d.proof.method === 'licence' && <input aria-label="Business licence number" value={d.proof.licence} onChange={(e) => setP({ licence: e.target.value })} placeholder="Licence or UEN number" />}
            {d.proof.method === 'document' && (
              <label className="btn small file-btn">{d.proof.file ? `${d.proof.file.name} · change` : 'Choose a file'}
                <input type="file" accept="image/*,.pdf" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) setP({ file: { name: f.name, size: f.size } }); }} />
              </label>
            )}
            {d.proof.method === 'document' && <p className="muted small">For now only the file name is sent. We’ll email you if we need to see the document.</p>}
          </fieldset>
          <label className="toggle"><input type="checkbox" checked={d.terms} onChange={(e) => set({ terms: e.target.checked })} /> I can act for this business, and I agree to the partner terms. RŌUTE may contact me to verify these details.</label>
        </>
      )}

      {error && <p className="warn" role="alert">{error}</p>}
      <button type="submit" className="btn primary big" disabled={busy}>{step < STEPS.length - 1 ? 'Continue' : busy ? 'Sending…' : existing ? 'Resubmit application' : 'Submit application'}</button>
    </form>
  );
}

/** What an applicant sees after applying, or when they sign in before approval. */
export function ApplicationStatus({ app, onBack, onEdit }) {
  const st = STATUS[app.status];
  return (
    <div className="entry-card signup">
      <button type="button" className="back" onClick={onBack}>&larr; Back to sign in</button>
      <p className="eyebrow">Business application</p>
      <h2>{app.name}</h2>
      <span className={`status ${st.cls}`}>{st.label}</span>
      {app.status === 'pending' && <p>Thanks! Our team will check your details and proof, usually within 2 business days. We’ll email {app.contact.email} when it’s done.</p>}
      {app.status === 'info' && <p>Our reviewer needs a little more from you: <b>{app.note}</b></p>}
      {app.status === 'rejected' && <p>We couldn’t approve this application{app.note ? `: ${app.note}` : '.'} You can update it and resubmit.</p>}
      <ol className="timeline">{app.history.map((h, i) => <li key={i}><span className="muted small">{new Date(h.at).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</span> {h.what}</li>)}</ol>
      {(app.status === 'info' || app.status === 'rejected') && onEdit && <button type="button" className="btn primary" onClick={onEdit}>Update and resubmit</button>}
      {!hasBackend && <p className="muted small entry-note">Prototype: applications and reviews are kept on this device.</p>}
    </div>
  );
}

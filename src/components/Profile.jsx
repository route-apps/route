import { useState } from 'react';
import { useStored } from '../store.js';

/** Defaults for everything people can change in Settings. */
export const DEFAULT_SETTINGS = {
  units: 'km',
  audioGuide: true,
  surroundings: false,
  voiceRate: 1,
  duckTo: 25, // music volume (%) while the guide talks
  music: 'none', // none | spotify | apple
  weeklyReport: true,
  redeemAlerts: true,
};

export const useSettings = () => {
  const [s, set] = useStored('settings', DEFAULT_SETTINGS);
  const merged = { ...DEFAULT_SETTINGS, ...s };
  return [merged, (patch) => set({ ...merged, ...patch })];
};

/** Items shown in the account menu for each kind of account. */
export const MENU = {
  user: [
    { id: 'account', label: 'Account info' },
    { id: 'settings', label: 'Settings' },
    { id: 'connections', label: 'Connected apps' },
    { id: 'help', label: 'Help & support' },
    { id: 'privacy', label: 'Privacy & data' },
  ],
  coach: [
    { id: 'coaching', label: 'Coaching dashboard' },
    { id: 'coachprofile', label: 'Public coach profile' },
    { sep: true },
    { id: 'account', label: 'Account info' },
    { id: 'settings', label: 'Settings' },
    { id: 'connections', label: 'Connected apps' },
    { id: 'help', label: 'Help & support' },
    { id: 'privacy', label: 'Privacy & data' },
  ],
  business: [
    { id: 'business', label: 'Dashboard' },
    { id: 'bizinfo', label: 'Business information' },
    { id: 'events', label: 'Event hosting requests' },
    { id: 'promotions', label: 'Promotions & affiliates' },
    { sep: true },
    { id: 'subscription', label: 'Subscription' },
    { id: 'billing', label: 'Billing & invoices' },
    { id: 'settings', label: 'Settings' },
    { id: 'help', label: 'Help & support' },
  ],
};
export const PROFILE_PAGES = ['coachprofile', 'account', 'settings', 'connections', 'help', 'privacy', 'bizinfo', 'subscription', 'billing', 'events', 'promotions'];

const SUPPORT = import.meta.env.VITE_SUPPORT_EMAIL;

function Shell({ eyebrow, title, lede, children }) {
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

function Row({ label, hint, children }) {
  return (
    <div className="set-row">
      <div><b>{label}</b>{hint && <p className="muted small">{hint}</p>}</div>
      <div className="set-control">{children}</div>
    </div>
  );
}

const Toggle = ({ on, onChange, label }) => (
  <button type="button" role="switch" aria-checked={on} aria-label={label} className={`switch ${on ? 'on' : ''}`} onClick={() => onChange(!on)}><i /></button>
);

export function AccountPage({ session, onUpdate, venue }) {
  const [name, setName] = useState(session.name);
  const [saved, setSaved] = useState(false);
  const since = new Date(session.since ?? Date.now()).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
  return (
    <Shell eyebrow="Account" title="Account info">
      <section className="card">
        <form className="set-form" onSubmit={(e) => { e.preventDefault(); if (name.trim()) { onUpdate({ name: name.trim() }); setSaved(true); } }}>
          <label className="field"><span className="field-label">Display name</span>
            <input type="text" value={name} onChange={(e) => { setName(e.target.value); setSaved(false); }} maxLength={60} />
          </label>
          <label className="field"><span className="field-label">Email</span>
            <input type="email" value={session.email} readOnly aria-readonly="true" />
          </label>
          <div className="set-meta">
            <span><span className="muted">Account type</span> {session.role === 'business' ? 'Business' : 'Runner or rider'}</span>
            {venue && <span><span className="muted">Venue</span> {venue.name}</span>}
            <span><span className="muted">Member since</span> {since}</span>
          </div>
          <div className="actions"><button className="btn primary" type="submit">Save changes</button>{saved && <span className="muted small">Saved</span>}</div>
        </form>
      </section>
      <p className="muted small">Changing your email or password needs real accounts, which arrive with the backend. In this prototype your account lives on this device only.</p>
    </Shell>
  );
}

export function SettingsPage({ session }) {
  const [s, set] = useSettings();
  const [prefs, setPrefs] = useStored('prefs', {});
  const biz = session.role === 'business';
  return (
    <Shell eyebrow="Account" title="Settings">
      {!biz && (
        <>
          <section className="card">
            <h3>Units and routes</h3>
            <Row label="Distance units">
              <div className="seg small-seg">
                {['km', 'mi'].map((u) => <button key={u} type="button" className={s.units === u ? 'on' : ''} onClick={() => set({ units: u })}>{u === 'km' ? 'Kilometres' : 'Miles'}</button>)}
              </div>
            </Row>
            <Row label="Where routes start" hint="You can also change this on Discover each time.">
              <select value={prefs.start ?? 'anywhere'} onChange={(e) => setPrefs({ ...prefs, start: e.target.value })}>
                <option value="anywhere">Anywhere in the city</option>
                <option value="here">From where I am</option>
                <option value="within">Within a set distance of me</option>
              </select>
            </Row>
          </section>
          <section className="card">
            <h3>Audio guide</h3>
            <Row label="Spoken directions" hint="Turns, checkpoints and your progress, read out as you go."><Toggle label="Spoken directions" on={s.audioGuide} onChange={(v) => set({ audioGuide: v })} /></Row>
            <Row label="Tell me about my surroundings" hint="Short notes about landmarks and places you pass. Off by default."><Toggle label="Surroundings" on={s.surroundings} onChange={(v) => set({ surroundings: v })} /></Row>
            <Row label="Speaking speed">
              <input type="range" min="0.8" max="1.3" step="0.05" value={s.voiceRate} onChange={(e) => set({ voiceRate: Number(e.target.value) })} aria-label="Speaking speed" />
            </Row>
            <Row label="Music volume while the guide talks" hint="Lowered, then restored when each sentence ends.">
              <input type="range" min="0" max="60" step="5" value={s.duckTo} onChange={(e) => set({ duckTo: Number(e.target.value) })} aria-label="Music volume while talking" /> <span className="small">{s.duckTo}%</span>
            </Row>
          </section>
        </>
      )}
      {biz && (
        <section className="card">
          <h3>Notifications</h3>
          <Row label="Weekly visit report" hint="A summary of verified visits and redemptions every Monday."><Toggle label="Weekly report" on={s.weeklyReport} onChange={(v) => set({ weeklyReport: v })} /></Row>
          <Row label="Redemption alerts" hint="A notice each time someone redeems your offer."><Toggle label="Redemption alerts" on={s.redeemAlerts} onChange={(v) => set({ redeemAlerts: v })} /></Row>
          <p className="muted small">Emails start once the backend is live. Your choices are saved now.</p>
        </section>
      )}
      {biz && (
        <section className="card">
          <h3>Account</h3>
          <Row label="Account info" hint="Your name, email and sign-in."><a className="btn small" href="#/account">Open</a></Row>
          <Row label="Privacy & data" hint="What's stored and how to clear it."><a className="btn small" href="#/privacy">Open</a></Row>
        </section>
      )}
    </Shell>
  );
}

const FAQ = {
  user: [
    ['How are routes picked?', 'By fit only: distance, scenery, difficulty, steepness and how far the stop is from the path. Sponsored places never move a route up the list, and they are always labelled.'],
    ['Where do the places on the map come from?', 'Landmarks, viewpoints, galleries, cafés, restaurants and bars named by official tourism and park sources, placed with OpenStreetMap coordinates. Places marked "Sample partner" are made up for the demo.'],
    ['How does the audio guide work with my music?', 'Connect Spotify or Apple Music in Connected apps. When the guide speaks, your music is turned down (or paused if your device won\'t allow volume control) and comes back when the sentence ends.'],
    ['Why can\'t I connect Garmin, Apple Health or Google Fit?', 'Garmin has paused new developer access, Google Fit\'s API is shutting down, and Apple Health only works inside a native iPhone app. Strava works today.'],
    ['Is my location shared?', 'No. Your location is used on this device to start routes near you and to follow your progress. It is not sent anywhere.'],
  ],
  business: [
    ['What counts as a verified visit?', 'Someone who completes at least 80% of a route and finishes at your door. Full arrival checks arrive with the backend.'],
    ['Can I pay to rank higher?', 'No. Sponsorship decides whether you can appear as a labelled sponsored stop, never where a route ranks.'],
    ['How do I change my offer?', 'Edit it under Business information. Changes show on new routes straight away.'],
    ['How are peak times calculated?', 'From the arrival times of people routed to you. In this prototype the numbers are sample data.'],
  ],
};

export function HelpPage({ session }) {
  const items = FAQ[session.role] ?? FAQ.user;
  return (
    <Shell eyebrow="Support" title="Help & support">
      <section className="card faq">
        {items.map(([q, a]) => (
          <details key={q}><summary>{q}</summary><p>{a}</p></details>
        ))}
      </section>
      <section className="card">
        <h3>Still stuck?</h3>
        {SUPPORT
          ? <p>Email <a href={`mailto:${SUPPORT}`}>{SUPPORT}</a> and we will get back to you.</p>
          : <p className="muted">A support inbox hasn't been set up yet. Add <code>VITE_SUPPORT_EMAIL</code> to show one here.</p>}
      </section>
    </Shell>
  );
}

export function PrivacyPage({ onClearData }) {
  const [confirm, setConfirm] = useState(false);
  return (
    <Shell eyebrow="Account" title="Privacy & data" lede="Everything this prototype knows about you is stored in this browser.">
      <section className="card">
        <ul className="plain-list">
          <li><b>Location</b> is used on this device to plan and follow routes. It is never uploaded.</li>
          <li><b>Activity history</b>, goals and clubs are saved in this browser.</li>
          <li><b>Connected apps</b> (Strava, Spotify, Apple Music) keep their sign-in tokens in this browser. Disconnect them any time in Connected apps.</li>
          <li><b>Passwords</b> are never stored.</li>
        </ul>
      </section>
      <section className="card">
        <h3>Clear my data</h3>
        <p className="muted small">Removes your history, settings, connected apps and sign-in from this browser.</p>
        {!confirm
          ? <button type="button" className="btn" onClick={() => setConfirm(true)}>Clear my data…</button>
          : (
            <div className="actions">
              <span className="warn inline">This can't be undone.</span>
              <button type="button" className="btn primary" onClick={onClearData}>Yes, clear everything</button>
              <button type="button" className="btn ghost" onClick={() => setConfirm(false)}>Cancel</button>
            </div>
          )}
      </section>
    </Shell>
  );
}

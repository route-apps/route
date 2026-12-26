import { useState } from 'react';
import { useStored } from '../store.js';
import { INTERESTS } from '../community.js';
import { GENDERS, MIN_AGE, PHONE, FREQUENCIES, EXPERIENCE } from '../account.js';
export { MIN_AGE };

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
    { id: 'account', label: 'Your profile' },
    { id: 'settings', label: 'Settings' },
    { id: 'connections', label: 'Connected apps' },
    { id: 'help', label: 'Help & support' },
    { id: 'privacy', label: 'Privacy & data' },
  ],
  coach: [
    { id: 'coaching', label: 'Coaching dashboard' },
    { id: 'coachprofile', label: 'Public coach profile' },
    { sep: true },
    { id: 'account', label: 'Your profile' },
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
  admin: [
    { id: 'review', label: 'Business applications' },
    { sep: true },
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



/** Crop an image to a centred square and shrink it to 256 px, so it's small enough to keep on the device. */
async function squarePhoto(file) {
  if (!file.type.startsWith('image/')) throw new Error('Choose an image file.');
  if (file.size > 15 * 1024 * 1024) throw new Error('That image is over 15 MB.');
  const bmp = await createImageBitmap(file);
  const side = Math.min(bmp.width, bmp.height);
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  c.getContext('2d').drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, 256, 256);
  return c.toDataURL('image/jpeg', 0.85);
}

/** The person's photo, or their initial when there's no photo. */
export function Avatar({ session, size = 36, className = '' }) {
  return session.photo
    ? <img className={`avatar-img ${className}`} src={session.photo} alt="" width={size} height={size} style={{ width: size, height: size }} />
    : <span className={`avatar-initial ${className}`} style={{ width: size, height: size, fontSize: size * 0.42 }} aria-hidden="true">{(session.name || '?')[0]}</span>;
}

export const genderText = (p) => (p.gender === 'Prefer to self-describe' ? p.genderSelf : p.gender === 'Prefer not to say' ? '' : p.gender) || '';

export function AccountPage({ session, onUpdate, venue }) {
  const [d, setD] = useState({
    name: session.name, bio: session.bio ?? '', age: session.age ?? '', gender: session.gender ?? '', genderSelf: session.genderSelf ?? '',
    showAge: session.showAge ?? false, showGender: session.showGender ?? false, photo: session.photo ?? null, interests: session.interests ?? [],
    phone: session.phone ?? '', emergencyName: session.emergency?.name ?? '', emergencyPhone: session.emergency?.phone ?? '',
    frequency: session.running?.frequency ?? '', experience: session.running?.experience ?? '',
  });
  const [saved, setSaved] = useState(false);
  const [err, setErr] = useState('');
  const set = (patch) => { setD({ ...d, ...patch }); setSaved(false); };
  const since = new Date(session.since ?? Date.now()).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
  const biz = session.role === 'business';
  const roleLabel = biz ? 'Business' : session.role === 'coach' ? 'Coach' : 'Runner or rider';

  const pickPhoto = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    try { set({ photo: await squarePhoto(f) }); setErr(''); } catch (x) { setErr(x.message || 'Couldn\'t read that image.'); }
  };

  const save = (e) => {
    e.preventDefault();
    if (!d.name.trim()) return setErr('Add a display name.');
    const age = d.age === '' ? null : Number(d.age);
    if (age != null && !(Number.isInteger(age) && age >= MIN_AGE && age <= 110)) return setErr(`Age must be a whole number from ${MIN_AGE} to 110.`);
    if (d.gender === 'Prefer to self-describe' && !d.genderSelf.trim()) return setErr('Describe your gender, or pick another option.');
    if (d.phone.trim() && !PHONE.test(d.phone.trim())) return setErr('Check the phone number, or leave it blank.');
    if ((d.emergencyName.trim() || d.emergencyPhone.trim()) && !(d.emergencyName.trim() && PHONE.test(d.emergencyPhone.trim()))) return setErr('Add both a name and a valid phone number for your emergency contact, or leave both blank.');
    setErr('');
    const { emergencyName, emergencyPhone, frequency, experience, ...rest } = d;
    onUpdate({ ...rest, phone: d.phone.trim() || null,
      emergency: emergencyName.trim() ? { name: emergencyName.trim(), phone: emergencyPhone.trim() } : null,
      running: { ...(session.running ?? {}), frequency, experience }, name: d.name.trim(), bio: d.bio.trim().slice(0, 160), age, genderSelf: d.genderSelf.trim().slice(0, 30) });
    setSaved(true);
  };

  const preview = { ...session, ...d, age: d.age === '' ? null : Number(d.age) };
  const facts = [preview.showAge && preview.age ? `${preview.age}` : null, preview.showGender ? genderText(preview) : null].filter(Boolean);

  return (
    <Shell eyebrow="Account" title={biz ? 'Account info' : 'Your profile'}>
      <form className="set-form" onSubmit={save} noValidate>
        <section className="card">
          <div className="photo-row">
            <Avatar session={preview} size={88} className="big" />
            <div className="photo-actions">
              <label className="btn small">
                {d.photo ? 'Change photo' : 'Add a photo'}
                <input type="file" accept="image/*" onChange={pickPhoto} hidden />
              </label>
              {d.photo && <button type="button" className="btn small ghost" onClick={() => set({ photo: null })}>Remove</button>}
              <p className="muted small">Square crop, kept on this device. Use a photo of you, not of someone else.</p>
            </div>
          </div>
          <div className="grid2">
            <label className="field"><span className="field-label">Display name</span>
              <input type="text" value={d.name} onChange={(e) => set({ name: e.target.value })} maxLength={60} />
            </label>
            <label className="field"><span className="field-label">Email</span>
              <input type="email" value={session.email} readOnly aria-readonly="true" />
            </label>
          </div>
          {!biz && (
            <label className="field"><span className="field-label">About you <span className="muted">· {160 - d.bio.length} left</span></span>
              <textarea rows="2" value={d.bio} onChange={(e) => set({ bio: e.target.value.slice(0, 160) })} placeholder="e.g. Sunrise runner, slow 10Ks, always up for a coffee finish" />
            </label>
          )}
        </section>

        {!biz && (
          <section className="card">
            <h3>Age and gender</h3>
            <p className="muted small">Optional. Helps match you with groups you'll feel comfortable in. You choose whether others see them.</p>
            <div className="grid2">
              <label className="field"><span className="field-label">Age</span>
                <input type="number" inputMode="numeric" min={MIN_AGE} max="110" value={d.age} onChange={(e) => set({ age: e.target.value })} placeholder="—" />
              </label>
              <label className="field"><span className="field-label">Gender</span>
                <select value={d.gender} onChange={(e) => set({ gender: e.target.value })}>
                  <option value="">Choose…</option>
                  {GENDERS.map((g) => <option key={g}>{g}</option>)}
                </select>
              </label>
              {d.gender === 'Prefer to self-describe' && (
                <label className="field"><span className="field-label">Your gender</span>
                  <input type="text" value={d.genderSelf} onChange={(e) => set({ genderSelf: e.target.value })} maxLength={30} />
                </label>
              )}
            </div>
            <label className="toggle"><input type="checkbox" checked={d.showAge} onChange={(e) => set({ showAge: e.target.checked })} /> Show my age on my profile</label>
            <label className="toggle"><input type="checkbox" checked={d.showGender} onChange={(e) => set({ showGender: e.target.checked })} /> Show my gender on my profile</label>
            <p className="muted small">RŌUTE is for people aged {MIN_AGE} and over.</p>
          </section>
        )}

        {!biz && (
          <section className="card">
            <h3>Contact and safety</h3>
            <div className="grid2">
              <label className="field"><span className="field-label">Phone <span className="muted">· optional</span></span><input type="tel" value={d.phone} onChange={(e) => set({ phone: e.target.value })} /></label>
            </div>
            <p className="muted small">Emergency contact, used only for safety check-ins during a run.</p>
            <div className="grid2">
              <label className="field"><span className="field-label">Emergency contact name</span><input value={d.emergencyName} maxLength={60} onChange={(e) => set({ emergencyName: e.target.value })} /></label>
              <label className="field"><span className="field-label">Their phone</span><input type="tel" value={d.emergencyPhone} onChange={(e) => set({ emergencyPhone: e.target.value })} /></label>
            </div>
          </section>
        )}

        {!biz && (
          <section className="card">
            <h3>Your running</h3>
            <div className="grid2">
              <label className="field"><span className="field-label">How often</span>
                <select value={d.frequency} onChange={(e) => set({ frequency: e.target.value })}><option value="">Choose…</option>{FREQUENCIES.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}</select>
              </label>
              <label className="field"><span className="field-label">Experience</span>
                <select value={d.experience} onChange={(e) => set({ experience: e.target.value })}><option value="">Choose…</option>{EXPERIENCE.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}</select>
              </label>
            </div>
          </section>
        )}

        {!biz && (
          <section className="card">
            <h3>Interests</h3>
            <p className="muted small">What you like to pass or finish at. Routes lean toward these; you can still change them for a single run on Discover.</p>
            <div className="chips">
              {INTERESTS.map((i) => (
                <button type="button" key={i.id} aria-pressed={d.interests.includes(i.id)} className={`chip ${d.interests.includes(i.id) ? 'on' : ''}`}
                  onClick={() => set({ interests: d.interests.includes(i.id) ? d.interests.filter((x) => x !== i.id) : [...d.interests, i.id] })}>{i.label}</button>
              ))}
            </div>
          </section>
        )}

        {!biz && (
          <section className="card profile-preview" aria-label="How others see you">
            <p className="eyebrow">How others see you</p>
            <div className="person">
              <Avatar session={preview} size={48} />
              <div className="person-body"><b>{preview.name || 'Your name'}</b><span className="muted small">{[roleLabel, ...facts].join(' · ')}</span>{preview.bio && <span className="small">{preview.bio}</span>}</div>
            </div>
          </section>
        )}

        <section className="card">
          <div className="set-meta">
            <span><span className="muted">Account type</span> {roleLabel}</span>
            {venue && <span><span className="muted">Venue</span> {venue.name}</span>}
            <span><span className="muted">Member since</span> {since}</span>
          </div>
        </section>
        {err && <p className="warn">{err}</p>}
        <div className="actions"><button className="btn primary" type="submit">Save profile</button>{saved && <span className="muted small">Saved</span>}</div>
      </form>
      <p className="muted small">Changing your email or password needs real accounts, which arrive with the backend. In this prototype your profile lives on this device only.</p>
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
    ['How are routes picked?', 'By fit only: distance, scenery, difficulty (distance, climbing and surface together) and how far the stop is from the path. Sponsored places never move a route up the list, and they are always labelled.'],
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
    <Shell eyebrow="Account" title="Privacy & data" lede="What’s kept in your RŌUTE account, and what stays in this browser.">
      <section className="card">
        <ul className="plain-list">
          <li><b>Location</b> is used on this device to plan and follow routes. Your GPS track is never uploaded.</li>
          <li><b>Runs and route ratings</b> are saved to your account when you're signed in: the trail, where you finished, time, distance and your rating. Only you can see them.</li>
          <li><b>Condition reports</b> are shared with signed-in runners: what you reported, your note, the spot on the route and when. Your name isn't shown.</li>
          <li><b>Goals, favourites and clubs</b> are saved in this browser.</li>
          <li><b>Connected apps</b> (Strava, Spotify, Apple Music) keep their sign-in tokens in this browser. Disconnect them any time in Connected apps.</li>
          <li><b>Passwords</b> are never stored.</li>
        </ul>
      </section>
      <section className="card">
        <h3>Clear my data</h3>
        <p className="muted small">Removes your history, settings, connected apps and sign-in from this browser. Runs, ratings and reports saved to your account stay there; you can delete your runs with Clear on the You page.</p>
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

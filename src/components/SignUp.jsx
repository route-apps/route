import { useState } from 'react';
import { CITY_LIST } from '../data.js';
import { morph } from '../motion.js';
import { write } from '../store.js';
import { INTERESTS } from '../community.js';
import { PACES, BANDS } from '../difficulty.js';
import { GENDERS, MIN_AGE, FREQUENCIES, EXPERIENCE, GOALS, TIMES, DISTANCES } from '../account.js';
import { hasBackend, signUp } from '../backend.js';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE = /^\+?[0-9 ()-]{7,20}$/;

const STEPS = ['Account', 'About you', 'Your running', 'Interests & safety'];

const ageFrom = (dob) => {
  const d = new Date(`${dob}T00:00:00`);
  if (Number.isNaN(+d)) return null;
  const now = new Date();
  let a = now.getFullYear() - d.getFullYear();
  if (now < new Date(now.getFullYear(), d.getMonth(), d.getDate())) a--;
  return a;
};
const coachIdFrom = (email) => email.split('@')[0].toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 30) || 'coach';

/**
 * New account, in four short steps. With the backend set up the account is created in Supabase;
 * without it (local development) the account lives on this device and the password isn't stored.
 */
export default function SignUp({ onCreate, onBack }) {
  const [step, setStep] = useState(0);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [sentTo, setSentTo] = useState('');
  const [d, setD] = useState({
    role: 'user', name: '', email: '', password: '', confirm: '', phone: '', city: CITY_LIST[0].id,
    dob: '', gender: '', genderSelf: '', showAge: false, showGender: false,
    activity: 'run', frequency: '', distance: 'moderate', pace: 'steady', experience: '', goals: [], times: [],
    interests: [], emergencyName: '', emergencyPhone: '', emailUpdates: true, smsReminders: false, terms: false,
  });
  const set = (patch) => { setD({ ...d, ...patch }); setError(''); };
  const toggle = (k, v) => set({ [k]: d[k].includes(v) ? d[k].filter((x) => x !== v) : [...d[k], v] });

  const check = (i) => {
    if (i === 0) {
      if (!d.name.trim()) return 'Add your name.';
      if (!EMAIL.test(d.email.trim())) return 'Enter a valid email address.';
      if (d.password.length < 8) return 'Use a password of at least 8 characters.';
      if (!/[A-Za-z]/.test(d.password) || !/[0-9]/.test(d.password)) return 'Use at least one letter and one number in your password.';
      if (d.password !== d.confirm) return 'The passwords don’t match.';
      if (d.phone.trim() && !PHONE.test(d.phone.trim())) return 'Check the phone number, or leave it blank.';
    }
    if (i === 1) {
      if (!d.dob) return 'Add your date of birth.';
      const age = ageFrom(d.dob);
      if (age == null || age > 110 || age < 0) return 'Check your date of birth.';
      if (age < MIN_AGE) return `RŌUTE is for people aged ${MIN_AGE} and over.`;
      if (!d.gender) return 'Choose an option for gender (you can pick “Prefer not to say”).';
      if (d.gender === 'Prefer to self-describe' && !d.genderSelf.trim()) return 'Describe your gender, or pick another option.';
    }
    if (i === 2) {
      if (!d.frequency) return `Tell us how often you ${d.activity === 'ride' ? 'ride' : 'run'}.`;
      if (!d.experience) return 'Choose your experience level.';
    }
    if (i === 3) {
      if ((d.emergencyName.trim() || d.emergencyPhone.trim()) && !(d.emergencyName.trim() && PHONE.test(d.emergencyPhone.trim()))) return 'Add both a name and a valid phone number for your emergency contact, or leave both blank.';
      if (!d.terms) return 'Please agree to the terms and privacy policy to continue.';
    }
    return '';
  };

  const next = (e) => {
    e.preventDefault();
    const err = check(step);
    if (err) return setError(err);
    if (step < STEPS.length - 1) return morph(() => { setStep(step + 1); setError(''); }, 'panel');
    finish();
  };

  const finish = async () => {
    const email = d.email.trim().toLowerCase();
    const act = d.activity === 'ride' ? 'ride' : 'run';
    const band = BANDS[act][['easy', 'moderate', 'hard'].indexOf(d.distance)];
    const account = {
      role: d.role, email, name: d.name.trim(), phone: d.phone.trim() || null, city: d.city,
      dob: d.dob, age: ageFrom(d.dob), gender: d.gender, genderSelf: d.genderSelf.trim(), showAge: d.showAge, showGender: d.showGender,
      interests: d.interests,
      running: { activity: d.activity, frequency: d.frequency, distance: d.distance, pace: d.pace, experience: d.experience, goals: d.goals, times: d.times },
      emergency: d.emergencyName.trim() ? { name: d.emergencyName.trim(), phone: d.emergencyPhone.trim() } : null,
      contactPrefs: { email: d.emailUpdates, sms: d.smsReminders && !!d.phone.trim() },
      ...(d.role === 'coach' && !hasBackend ? { coachId: coachIdFrom(email) } : {}),
      newAccount: true,
    };
    let session = account;
    if (hasBackend) {
      setBusy(true);
      try {
        const r = await signUp(account, d.password);
        if (r.confirm) { setBusy(false); return setSentTo(email); }
        session = { ...r.session, newAccount: true };
      } catch (err) {
        setBusy(false);
        return setError(err.message);
      }
    }
    // Start the planner with what they told us.
    write('prefs', { activity: act, difficulty: d.distance, distance: (band[0] + band[1]) / 2, pace: act === 'run' ? d.pace : 'steady', runInterests: null });
    write('city', d.city);
    onCreate(session);
  };

  const verb = d.activity === 'ride' ? 'ride' : 'run';

  if (sentTo) {
    return (
      <div className="entry-card signup">
        <h2>Check your email</h2>
        <p>We sent a link to <b>{sentTo}</b>. Open it on this device to finish creating your account, then you’re in.</p>
        <p className="muted small">No email after a few minutes? Check your spam folder.</p>
        <button type="button" className="btn" onClick={onBack}>&larr; Back to sign in</button>
      </div>
    );
  }

  return (
    <form className="entry-card signup" onSubmit={next} noValidate>
      <button type="button" className="back" onClick={step ? () => morph(() => { setStep(step - 1); setError(''); }, 'panel') : onBack}>&larr; {step ? 'Back' : 'Back to sign in'}</button>
      <h2>Create your account</h2>
      <ol className="steps" aria-label="Progress">
        {STEPS.map((s, i) => <li key={s} className={i === step ? 'on' : i < step ? 'done' : ''} aria-current={i === step ? 'step' : undefined}><span>{i + 1}</span>{s}</li>)}
      </ol>

      {step === 0 && (
        <>
          <div className="seg entry-roles" role="radiogroup" aria-label="Account type">
            {[['user', 'Runner or rider'], ['coach', 'Coach']].map(([id, label]) => (
              <button key={id} type="button" role="radio" aria-checked={d.role === id} className={d.role === id ? 'on' : ''} onClick={() => set({ role: id })}>{label}</button>
            ))}
          </div>
          <p className="muted small">{d.role === 'coach' ? 'Coaches get verified before running paid classes. You can still plan your own routes.' : 'Plan routes, join group outings and track your progress.'} Businesses join through our partner team.</p>
          <label className="field"><span className="field-label">Full name</span><input autoComplete="name" value={d.name} maxLength={60} onChange={(e) => set({ name: e.target.value })} /></label>
          <label className="field"><span className="field-label">Email</span><input type="email" autoComplete="email" value={d.email} onChange={(e) => set({ email: e.target.value })} placeholder="you@example.com" /></label>
          <div className="grid2">
            <label className="field"><span className="field-label">Password</span><input type="password" autoComplete="new-password" value={d.password} onChange={(e) => set({ password: e.target.value })} placeholder="8+ characters" /></label>
            <label className="field"><span className="field-label">Confirm password</span><input type="password" autoComplete="new-password" value={d.confirm} onChange={(e) => set({ confirm: e.target.value })} /></label>
          </div>
          <label className="field"><span className="field-label">Phone <span className="muted">· optional</span></span><input type="tel" autoComplete="tel" value={d.phone} onChange={(e) => set({ phone: e.target.value })} placeholder="+1 604 555 0123" /></label>
          <label className="field"><span className="field-label">Home city</span>
            <select value={d.city} onChange={(e) => set({ city: e.target.value })}>{CITY_LIST.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
          </label>
        </>
      )}

      {step === 1 && (
        <>
          <label className="field"><span className="field-label">Date of birth</span><input type="date" autoComplete="bday" value={d.dob} max={new Date().toISOString().slice(0, 10)} onChange={(e) => set({ dob: e.target.value })} /></label>
          <label className="field"><span className="field-label">Gender</span>
            <select value={d.gender} onChange={(e) => set({ gender: e.target.value })}>
              <option value="">Choose…</option>
              {GENDERS.map((g) => <option key={g}>{g}</option>)}
            </select>
          </label>
          {d.gender === 'Prefer to self-describe' && (
            <label className="field"><span className="field-label">Your gender</span><input value={d.genderSelf} maxLength={30} onChange={(e) => set({ genderSelf: e.target.value })} /></label>
          )}
          <p className="muted small">Used to match you with groups you’ll feel comfortable in. Only shown to others if you choose.</p>
          <label className="toggle"><input type="checkbox" checked={d.showAge} onChange={(e) => set({ showAge: e.target.checked })} /> Show my age on my profile</label>
          <label className="toggle"><input type="checkbox" checked={d.showGender} onChange={(e) => set({ showGender: e.target.checked })} /> Show my gender on my profile</label>
        </>
      )}

      {step === 2 && (
        <>
          <div className="field"><span className="field-label">I mostly</span>
            <div className="seg">{[['run', 'Run'], ['ride', 'Ride'], ['both', 'Both']].map(([id, l]) => <button key={id} type="button" className={d.activity === id ? 'on' : ''} aria-pressed={d.activity === id} onClick={() => set({ activity: id })}>{l}</button>)}</div>
          </div>
          <div className="field"><span className="field-label">How often do you {verb}?</span>
            <div className="choice-list">{FREQUENCIES.map((f) => <button key={f.id} type="button" className={`choice ${d.frequency === f.id ? 'on' : ''}`} aria-pressed={d.frequency === f.id} onClick={() => set({ frequency: f.id })}><b>{f.label}</b>{f.hint && <span>{f.hint}</span>}</button>)}</div>
          </div>
          <div className="field"><span className="field-label">Usual distance{d.activity === 'ride' ? ' (on foot)' : ''}</span>
            <div className="seg">{DISTANCES.map((x) => <button key={x.id} type="button" className={d.distance === x.id ? 'on' : ''} aria-pressed={d.distance === x.id} onClick={() => set({ distance: x.id })}>{x.label}</button>)}</div>
          </div>
          {d.activity !== 'ride' && (
            <div className="field"><span className="field-label">Usual pace</span>
              <div className="seg">{PACES.run.map((p) => <button key={p.id} type="button" className={d.pace === p.id ? 'on' : ''} aria-pressed={d.pace === p.id} onClick={() => set({ pace: p.id })}>{p.label}</button>)}</div>
              <p className="muted small field-hint">{{ runwalk: '8–12 min/km with walk breaks', relaxed: 'About 7:30 per km', steady: 'About 6:30 per km', quick: 'About 5:30 per km' }[d.pace]}</p>
            </div>
          )}
          <div className="field"><span className="field-label">Experience</span>
            <div className="seg">{EXPERIENCE.map((x) => <button key={x.id} type="button" className={d.experience === x.id ? 'on' : ''} aria-pressed={d.experience === x.id} onClick={() => set({ experience: x.id })}>{x.label}</button>)}</div>
          </div>
          <div className="field"><span className="field-label">What are you after? <span className="muted">· pick any</span></span>
            <div className="chips">{GOALS.map((g) => <button key={g} type="button" className={`chip ${d.goals.includes(g) ? 'on' : ''}`} aria-pressed={d.goals.includes(g)} onClick={() => toggle('goals', g)}>{g}</button>)}</div>
          </div>
          <div className="field"><span className="field-label">When do you usually go?</span>
            <div className="chips">{TIMES.map((t) => <button key={t} type="button" className={`chip ${d.times.includes(t) ? 'on' : ''}`} aria-pressed={d.times.includes(t)} onClick={() => toggle('times', t)}>{t}</button>)}</div>
          </div>
        </>
      )}

      {step === 3 && (
        <>
          <div className="field"><span className="field-label">Interests <span className="muted">· routes lean toward these</span></span>
            <div className="chips">{INTERESTS.map((i) => <button key={i.id} type="button" className={`chip ${d.interests.includes(i.id) ? 'on' : ''}`} aria-pressed={d.interests.includes(i.id)} onClick={() => toggle('interests', i.id)}>{i.label}</button>)}</div>
          </div>
          <fieldset className="field-group">
            <legend className="field-label">Emergency contact <span className="muted">· optional</span></legend>
            <p className="muted small">Saved to your profile only. RŌUTE doesn't contact them or send alerts yet.</p>
            <div className="grid2">
              <label className="field"><span className="field-label">Name</span><input value={d.emergencyName} maxLength={60} onChange={(e) => set({ emergencyName: e.target.value })} /></label>
              <label className="field"><span className="field-label">Phone</span><input type="tel" value={d.emergencyPhone} onChange={(e) => set({ emergencyPhone: e.target.value })} /></label>
            </div>
          </fieldset>
          <fieldset className="field-group">
            <legend className="field-label">How we contact you</legend>
            <label className="toggle"><input type="checkbox" checked={d.emailUpdates} onChange={(e) => set({ emailUpdates: e.target.checked })} /> Email me about new routes and events</label>
            <label className="toggle"><input type="checkbox" checked={d.smsReminders} disabled={!d.phone.trim()} onChange={(e) => set({ smsReminders: e.target.checked })} /> Text me event reminders{!d.phone.trim() ? ' (add a phone number first)' : ''}</label>
          </fieldset>
          <label className="toggle"><input type="checkbox" checked={d.terms} onChange={(e) => set({ terms: e.target.checked })} /> I agree to the terms and the <a href="#/privacy" onClick={(e) => e.preventDefault()}>privacy policy</a>, and I’m {MIN_AGE} or older.</label>
        </>
      )}

      {error && <p className="warn" role="alert">{error}</p>}
      <button type="submit" className="btn primary big" disabled={busy}>{step < STEPS.length - 1 ? 'Continue' : busy ? 'Creating your account…' : 'Create account'}</button>
      {!hasBackend && <p className="muted small entry-note">Prototype: accounts are kept on this device and your password isn’t stored.</p>}
    </form>
  );
}

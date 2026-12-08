import { lazy, Suspense, useState } from 'react';
import { CITY_LIST } from '../data.js';
import { morph } from '../motion.js';
// Sign-up and the business application (with its map) load only when opened.
const SignUp = lazy(() => import('./SignUp.jsx'));
const BizApply = lazy(() => import('./BizApply.jsx'));
const ApplicationStatus = lazy(() => import('./BizApply.jsx').then((m) => ({ default: m.ApplicationStatus })));
import { appForEmail, fetchMyApplication } from '../applications.js';
import { hasBackend, signIn, signOut } from '../backend.js';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** A display name from an email address: "maya.chen@x.com" → "Maya Chen". */
const coachIdFrom = (email) => email.split('@')[0].toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 30) || 'coach';
const nameFrom = (email) =>
  email.split('@')[0].split(/[._-]+/).filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1)).join(' ') || 'Member';

export function Mark({ size = 32 }) {
  return (
    <svg className="mark" viewBox="0 0 32 32" width={size} height={size} aria-hidden="true">
      <rect width="32" height="32" rx="8" />
      <path d="M8.5 23.5c9.5 0 5.5-15 15-15" />
      <circle cx="8.5" cy="23.5" r="3" />
      <circle cx="23.5" cy="8.5" r="3" />
    </svg>
  );
}

/**
 * Entry page with two sign-in options. Prototype only: there is no server, so any valid
 * email and a password of 6+ characters signs in on this device. The password is never stored.
 */
export default function Entry({ onSignIn }) {
  const [role, setRole] = useState('user');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [venue, setVenue] = useState('');
  const [error, setError] = useState('');
  const [mode, setMode] = useState('signin'); // signin | signup | apply | status | staff
  const [app, setApp] = useState(null);
  const [busy, setBusy] = useState(false);
  const [account, setAccount] = useState(null); // a signed-in account applying for a business
  const go = (m) => morph(() => { setMode(m); setError(''); }, 'panel');
  // Back to sign-in from an application: a signed-in applicant isn't a business yet, so sign out.
  const leave = () => { if (account) { signOut().catch(() => {}); setAccount(null); } setApp(null); go('signin'); };

  const pick = (r) => r !== role && morph(() => { setRole(r); setError(''); }, 'seg');

  const submit = (e) => {
    e.preventDefault();
    const mail = email.trim().toLowerCase();
    if (!EMAIL.test(mail)) return setError('Enter a valid email address.');
    if (password.length < 6) return setError('Password must be at least 6 characters.');
    // Real accounts once the backend is set up. On the Business tab, an account that isn't an
    // approved business sees its application, or can start one.
    if (hasBackend) {
      setBusy(true);
      signIn(mail, password)
        .then(async (s) => {
          if (role !== 'business' || s.role === 'business' || s.role === 'admin') return onSignIn(s);
          const a = await fetchMyApplication();
          setBusy(false);
          setAccount(s);
          if (a) { setApp(a); go('status'); } else { setApp(null); go('apply'); }
        })
        .catch((err) => { setError(err.message); setBusy(false); });
      return;
    }
    if (role === 'business') {
      // A venue that applied: approved ones sign in, others see where their application is.
      const a = appForEmail(mail);
      if (a?.status === 'approved') return onSignIn({ role, email: mail, name: a.contact.name, city: a.city, businessId: a.venueId });
      if (a) { setApp(a); return go('status'); }
    }
    if (role === 'business' && !venue) return setError('Choose a sample venue, or list your business to apply.');
    if (role === 'business') {
      const [city, businessId] = venue.split('/');
      onSignIn({ role, email: mail, name: nameFrom(mail), city, businessId });
    } else if (role === 'coach') {
      onSignIn({ role, email: mail, name: nameFrom(mail), coachId: coachIdFrom(mail) });
    } else {
      onSignIn({ role, email: mail, name: nameFrom(mail) });
    }
  };

  const demo = () => {
    if (role === 'business') {
      const city = CITY_LIST[0];
      onSignIn({ role, email: 'demo@business.route', name: 'Demo Partner', city: city.id, businessId: city.businesses.find((b) => b.sample).id });
    } else if (role === 'coach') {
      onSignIn({ role, email: 'coach@route.app', name: 'Demo Coach', coachId: 'demo-coach' });
    } else {
      onSignIn({ role, email: 'demo@route.app', name: 'Demo Runner' });
    }
  };

  return (
    <main className="entry">
      <section className="entry-brand">
        <div className="entry-logo"><Mark size={40} /><span>RŌUTE</span></div>
        <div className="entry-copy">
          <h1>The city feels different this way.</h1>
          <p className="serif">A little further. A little closer.</p>
          <p className="entry-goal">Running and cycling routes that end somewhere worth arriving. Piloting in Vancouver and Singapore.</p>
        </div>
        <svg className="entry-line" viewBox="0 0 400 120" aria-hidden="true">
          <path d="M10 110c120 0 140-90 260-90 60 0 90 0 120-10" />
          <circle cx="10" cy="110" r="6" />
          <circle cx="390" cy="10" r="6" />
        </svg>
      </section>

      <section className="entry-panel">
        <Suspense fallback={<div className="entry-card muted">Loading…</div>}>
        {mode === 'signup' ? <SignUp onCreate={onSignIn} onBack={() => go('signin')} />
          : mode === 'apply' ? <BizApply key={app?.id ?? 'new'} existing={app} account={account} onAccount={setAccount} onBack={leave} />
          : mode === 'status' && app ? <ApplicationStatus app={app} onBack={leave} onEdit={() => go('apply')} />
          : mode === 'staff' && hasBackend ? <StaffSignIn onSignIn={onSignIn} onBack={() => go('signin')} />
          : mode === 'staff' ? (
            <div className="entry-card">
              <button type="button" className="back" onClick={() => go('signin')}>&larr; Back to sign in</button>
              <h2>RŌUTE staff</h2>
              <p className="muted">Review business applications and approve venues for the map.</p>
              <button type="button" className="btn primary big" onClick={() => onSignIn({ role: 'admin', email: 'staff@route.app', name: 'RŌUTE Staff' })}>Open the review console</button>
              <p className="muted small entry-note">Prototype: there’s no staff login yet, so anyone can open this. A real version needs staff-only sign-in on a server.</p>
            </div>
          ) : (
        <form className="entry-card" onSubmit={submit} noValidate>
          <h2>Sign in</h2>
          <div className="seg entry-roles" role="tablist" aria-label="Account type">
            <button type="button" role="tab" aria-selected={role === 'user'} className={role === 'user' ? 'on' : ''} style={role === 'user' ? { viewTransitionName: 'role-pill' } : undefined} onClick={() => pick('user')}>Runner or rider</button>
            <button type="button" role="tab" aria-selected={role === 'coach'} className={role === 'coach' ? 'on' : ''} style={role === 'coach' ? { viewTransitionName: 'role-pill' } : undefined} onClick={() => pick('coach')}>Coach or PT</button>
            <button type="button" role="tab" aria-selected={role === 'business'} className={role === 'business' ? 'on' : ''} style={role === 'business' ? { viewTransitionName: 'role-pill' } : undefined} onClick={() => pick('business')}>Business</button>
          </div>
          <p className="muted small entry-for">
            {role === 'user'
              ? 'Plan routes, join group outings and track your progress.'
              : role === 'coach'
                ? 'For running and cycling coaches, personal trainers and run club coaches. Get verified, run paid classes and build your reviews. You can still plan your own routes.'
                : 'See verified visits, offers redeemed and peak times for your venue.'}
          </p>

          <label className="field">
            <span className="field-label">{role === 'business' ? 'Work email' : 'Email'}</span>
            <input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder={role === 'business' ? 'you@yourcafe.com' : 'you@example.com'} />
          </label>
          <label className="field">
            <span className="field-label">Password</span>
            <input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 6 characters" />
          </label>
          {role === 'business' && !hasBackend && (
            <label className="field">
              <span className="field-label">Sample venue <span className="muted">· demo only</span></span>
              <select value={venue} onChange={(e) => setVenue(e.target.value)}>
                <option value="">Choose a sample venue</option>
                {CITY_LIST.map((c) => (
                  <optgroup key={c.id} label={c.name}>
                    {c.businesses.filter((b) => b.sample).map((b) => <option key={b.id} value={`${c.id}/${b.id}`}>{b.name} (sample)</option>)}
                  </optgroup>
                ))}
              </select>
            </label>
          )}

          {error && <p className="warn" role="alert">{error}</p>}

          <button type="submit" className="btn primary big" disabled={busy}>{busy ? 'Signing in…' : role === 'business' ? 'Sign in to the dashboard' : role === 'coach' ? 'Sign in as a coach' : 'Sign in'}</button>
          {role !== 'business' ? (
            <p className="entry-new">New to RŌUTE? <button type="button" className="btn" onClick={() => morph(() => { setMode('signup'); setError(''); }, 'panel')}>Create a new account</button></p>
          ) : (
            <p className="entry-new">Not on RŌUTE yet? <button type="button" className="btn" onClick={() => { setApp(null); go('apply'); }}>List your business</button><span className="muted small">Already applied? Sign in with the email you applied with to see your status.</span></p>
          )}
          <button type="button" className="btn ghost" onClick={demo}>{role === 'business' ? 'Try the demo business' : role === 'coach' ? 'Try the demo coach' : 'Try the demo account'}</button>
          <p className="muted small entry-note">{hasBackend
            ? 'Demo accounts stay on this device and aren’t saved anywhere.'
            : 'Prototype: there are no real accounts yet. Any email and a 6+ character password signs you in on this device.'} <button type="button" className="linkish" onClick={() => go('staff')}>RŌUTE staff</button></p>
        </form>
        )}
        </Suspense>
      </section>
    </main>
  );
}

/** Staff sign-in: a real account whose profile has the staff role (set by hand in Supabase). */
function StaffSignIn({ onSignIn, onBack }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    const mail = email.trim().toLowerCase();
    if (!EMAIL.test(mail)) return setError('Enter a valid email address.');
    if (!password) return setError('Enter your password.');
    setBusy(true);
    setError('');
    try {
      const s = await signIn(mail, password);
      if (s.role !== 'admin') {
        await signOut();
        throw new Error('This account isn’t RŌUTE staff.');
      }
      onSignIn(s);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };
  return (
    <form className="entry-card" onSubmit={submit} noValidate>
      <button type="button" className="back" onClick={onBack}>&larr; Back to sign in</button>
      <h2>RŌUTE staff</h2>
      <p className="muted">Review business applications and approve venues for the map.</p>
      <label className="field"><span className="field-label">Staff email</span><input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
      <label className="field"><span className="field-label">Password</span><input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} /></label>
      {error && <p className="warn" role="alert">{error}</p>}
      <button type="submit" className="btn primary big" disabled={busy}>{busy ? 'Signing in…' : 'Sign in to the review console'}</button>
    </form>
  );
}

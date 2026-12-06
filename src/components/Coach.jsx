// Coach accounts: onboarding (profile → credentials → payouts), a dashboard for classes and reviews,
// and the public coach profile people see before booking.
import { useState } from 'react';
import { useStored, read } from '../store.js';
import { setupPayouts } from '../payments.js';
import { allEvents, repeatLabel } from '../events.js';
import { Stars, ReviewsBlock } from './Reviews.jsx';
import { useReviews } from '../reviews.js';
import { morph } from '../motion.js';

// The kinds of professional who can run classes. Each brings the certifications that fit it.
export const PRO_KINDS = {
  coach: 'Running or cycling coach',
  pt: 'Personal trainer',
  club: 'Run club coach',
};

const COACH_CERTS = [
  'Athletics Canada / NCCP Run Coach',
  'Cycling Canada coach (NCCP)',
  'Singapore Athletics coaching certificate',
  'Singapore Cycling Federation coach',
  'World Athletics Coaching Education (CECS)',
  'RRCA Certified Running Coach',
  'UESCA Running or Cycling Coach',
  'USA Track & Field (USATF) Level 1+',
];

const CERTS = {
  coach: [...COACH_CERTS, 'Other recognised certification'],
  pt: [
    'ACE Certified Personal Trainer',
    'NASM Certified Personal Trainer',
    'ACSM Certified Personal Trainer',
    'NSCA Certified Personal Trainer (NSCA-CPT)',
    'canfitpro Personal Training Specialist',
    'BCRPA Personal Trainer',
    'Other recognised certification',
  ],
  club: [
    'RRCA Run Club Leader or Coach',
    'Athletics Canada / NCCP Run Leader',
    'Singapore Athletics coaching certificate',
    ...COACH_CERTS.filter((c) => !c.startsWith('Athletics Canada') && !c.startsWith('Singapore Athletics') && !c.startsWith('RRCA')),
    'Other recognised certification',
  ],
};

export const TRAINS_AT = { outdoors: 'Outdoors on RŌUTE trails', gym: 'In a gym or studio', both: 'Outdoors and in a gym' };

const blankProfile = (session) => ({
  name: session.name, bio: '', specialties: '', activity: 'run', years: 1, status: 'draft', kind: 'coach', club: '', trainsAt: 'outdoors',
  application: { cert: CERTS.coach[0], certId: '', certYear: '', firstAid: false, firstAidExpiry: '', insurance: false, conduct: false, proof: '' },
});

/** How a professional is described: "Running coach", "Personal trainer", "Run club coach · Kopi Run Club". */
export function proLabel(p) {
  const kind = p.kind ?? 'coach';
  if (kind === 'pt') return 'Personal trainer';
  if (kind === 'club') return `Run club coach${p.club ? ` · ${p.club}` : ''}`;
  return `${p.activity === 'ride' ? 'Cycling' : p.activity === 'both' ? 'Running & cycling' : 'Running'} coach`;
}

/** Sample coaches in a city plus your own verified profile, for the Social directory. */
export function allPros(city) {
  const list = (city.coaches ?? []).map((c) => ({ ...c, verified: true }));
  for (const k of Object.keys(localStorage)) {
    if (!k.startsWith('detour:coachProfile:')) continue;
    const id = k.slice('detour:coachProfile:'.length);
    const p = read(`coachProfile:${id}`, null);
    if (p?.status !== 'verified' || list.some((c) => c.id === id)) continue;
    list.push({ id, name: p.name, kind: p.kind ?? 'coach', activity: p.activity, club: p.club, bio: p.bio, specialties: String(p.specialties || '').split(',').map((x) => x.trim()).filter(Boolean), verified: true });
  }
  return list;
}

export function useCoachProfile(session) {
  const [p, setP] = useStored(`coachProfile:${session.coachId}`, null);
  const profile = { ...blankProfile(session), ...(p ?? {}) };
  return [profile, (patch) => setP({ ...profile, ...patch })];
}

const STATUS = {
  draft: ['Not submitted', 'b-sample'],
  pending: ['In review', 'b-sponsored'],
  verified: ['✓ Verified coach', 'b-verified'],
};

export function CoachingPage({ session, city }) {
  const [profile, update] = useCoachProfile(session);
  const [payouts] = useStored('payouts:coach', null);
  const [myEvents] = useStored('myEvents', []);
  const [step, setStep] = useState(profile.status === 'draft' ? (profile.bio ? 2 : 1) : 0);
  const [msg, setMsg] = useState('');
  const { avg, count } = useReviews(`coach:${session.coachId}`);
  const mine = myEvents.filter((e) => e.coachId === session.coachId);
  const app = profile.application;
  const setApp = (k, v) => update({ application: { ...app, [k]: v } });
  const done = { profile: Boolean(profile.bio && profile.specialties), creds: profile.status !== 'draft', payouts: Boolean(payouts?.ready) };

  const submitCreds = (e) => {
    e.preventDefault();
    if (!app.certId.trim()) return setMsg('Add your certification or licence number.');
    if (!app.firstAid) return setMsg('Coaches need a current first aid or CPR certificate.');
    if (!app.insurance || !app.conduct) return setMsg('Confirm insurance and the coach code of conduct.');
    setMsg('');
    update({ status: 'pending', submittedAt: new Date().toISOString() });
    morph(() => setStep(3), 'panel');
  };

  return (
    <div className="page narrow">
      <header className="intro">
        <p className="eyebrow">Coach account</p>
        <h1>{profile.status === 'verified' ? `Welcome back, ${profile.name.split(' ')[0]}.` : 'Set up your coaching profile.'}</h1>
        <p className="lede">Verified coaches, personal trainers and run club coaches can run paid classes. RŌUTE collects payments and sends your share after each class, minus a 10% fee.</p>
      </header>

      <section className="card">
        <div className="coach-status">
          <div><b>{profile.name}</b><p className="muted small">{proLabel(profile)}{profile.years ? ` · ${profile.years} yr${profile.years > 1 ? 's' : ''}` : ''}</p></div>
          <span className={`badge ${STATUS[profile.status][1]}`}>{STATUS[profile.status][0]}</span>
        </div>
        <ol className="steps">
          {[['profile', 'Your profile', 1], ['creds', 'Credentials & verification', 2], ['payouts', 'Payouts', 3]].map(([k, label, n]) => (
            <li key={k} className={`${done[k] ? 'done' : ''} ${step === n ? 'on' : ''}`}>
              <button type="button" onClick={() => morph(() => setStep(step === n ? 0 : n), 'panel')}><span className="step-n">{done[k] ? '✓' : n}</span>{label}</button>
            </li>
          ))}
        </ol>
        {profile.status === 'pending' && (
          <div className="pending-note">
            <p className="small">Your credentials are with the RŌUTE team. Reviews usually take a couple of days.</p>
            <button type="button" className="btn ghost small" onClick={() => update({ status: 'verified', verifiedAt: new Date().toISOString() })}>Approve myself (prototype only)</button>
          </div>
        )}
      </section>

      {step === 1 && (
        <section className="card">
          <h3>Your profile</h3>
          <form className="set-form" onSubmit={(e) => { e.preventDefault(); morph(() => setStep(2), 'panel'); }}>
            <div className="grid2">
              <label className="field"><span className="field-label">You are a</span>
                <select value={profile.kind} onChange={(e) => update({ kind: e.target.value, application: { ...app, cert: CERTS[e.target.value][0] } })}>
                  {Object.entries(PRO_KINDS).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
                </select>
              </label>
              {profile.kind === 'pt' && (
                <label className="field"><span className="field-label">Where you train people</span>
                  <select value={profile.trainsAt} onChange={(e) => update({ trainsAt: e.target.value })}>
                    {Object.entries(TRAINS_AT).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
                  </select>
                </label>
              )}
              {profile.kind === 'club' && (
                <label className="field"><span className="field-label">Your club</span>
                  <input type="text" list="club-names" value={profile.club} onChange={(e) => update({ club: e.target.value })} maxLength={50} placeholder="Club name" />
                  <datalist id="club-names">{(city.clubs ?? []).map((c) => <option key={c.id} value={c.name} />)}</datalist>
                </label>
              )}
              <label className="field"><span className="field-label">Name shown to people</span><input type="text" value={profile.name} onChange={(e) => update({ name: e.target.value })} maxLength={40} /></label>
              <label className="field"><span className="field-label">You coach</span><select value={profile.activity} onChange={(e) => update({ activity: e.target.value })}><option value="run">Running</option><option value="ride">Cycling</option><option value="both">Running and cycling</option></select></label>
              <label className="field"><span className="field-label">Years coaching</span><input type="number" min="0" max="60" value={profile.years} onChange={(e) => update({ years: Number(e.target.value) })} /></label>
              <label className="field"><span className="field-label">Specialties (comma separated)</span><input type="text" value={profile.specialties} onChange={(e) => update({ specialties: e.target.value })} placeholder={profile.kind === 'pt' ? 'Strength for runners, mobility, injury comeback' : 'Beginners, hills, 10K'} maxLength={100} /></label>
            </div>
            <label className="field"><span className="field-label">About you</span><textarea rows="3" value={profile.bio} onChange={(e) => update({ bio: e.target.value })} maxLength={400} placeholder="How you coach and who you help" /></label>
            <div className="actions"><button className="btn primary" type="submit" disabled={!profile.bio.trim()}>Next: credentials</button></div>
          </form>
        </section>
      )}

      {step === 2 && (
        <section className="card">
          <h3>Credentials & verification</h3>
          {profile.status !== 'draft' ? <p className="small">Submitted {new Date(profile.submittedAt).toLocaleDateString()} · {app.cert}</p> : (
            <form className="set-form" onSubmit={submitCreds}>
              <div className="grid2">
                <label className="field"><span className="field-label">{profile.kind === 'pt' ? 'Personal training certification' : 'Coaching certification'}</span><select value={app.cert} onChange={(e) => setApp('cert', e.target.value)}>{CERTS[profile.kind].map((c) => <option key={c}>{c}</option>)}</select></label>
                <label className="field"><span className="field-label">Certificate or licence number</span><input type="text" value={app.certId} onChange={(e) => setApp('certId', e.target.value)} maxLength={40} /></label>
                <label className="field"><span className="field-label">Year certified</span><input type="number" min="1970" max={new Date().getFullYear()} value={app.certYear} onChange={(e) => setApp('certYear', e.target.value)} /></label>
                <label className="field"><span className="field-label">Proof (photo or PDF)</span><input type="file" accept="image/*,.pdf" onChange={(e) => setApp('proof', e.target.files?.[0]?.name ?? '')} /></label>
              </div>
              <label className="toggle"><input type="checkbox" checked={app.firstAid} onChange={(e) => setApp('firstAid', e.target.checked)} /> I hold a current first aid or CPR certificate</label>
              {app.firstAid && <label className="field short"><span className="field-label">First aid expires</span><input type="date" value={app.firstAidExpiry} onChange={(e) => setApp('firstAidExpiry', e.target.value)} /></label>}
              <label className="toggle"><input type="checkbox" checked={app.insurance} onChange={(e) => setApp('insurance', e.target.checked)} /> I have liability insurance that covers the classes I run</label>
              <label className="toggle"><input type="checkbox" checked={app.conduct} onChange={(e) => setApp('conduct', e.target.checked)} /> I agree to the RŌUTE coach code of conduct and safeguarding policy</label>
              {msg && <p className="warn">{msg}</p>}
              <p className="muted small">Your proof stays on this device in the prototype. Once accounts are live, documents upload securely for the review team.</p>
              <div className="actions"><button className="btn primary" type="submit">Submit for verification</button></div>
            </form>
          )}
        </section>
      )}

      {step === 3 && (
        <section className="card">
          <h3>Payouts</h3>
          <p className="small">People pay RŌUTE when they book. After each class, RŌUTE sends your share to your bank through Stripe, minus a 10% fee.</p>
          {payouts?.ready ? <p className="ok-note">Payouts are on.</p> : (
            <button type="button" className="btn primary" onClick={async () => { try { await setupPayouts(city.id, '#/coaching', 'coach'); } catch (e) { setMsg(e.message); } }}>{payouts ? 'Finish payout setup' : 'Set up payouts with Stripe'}</button>
          )}
          {msg && step === 3 && <p className="warn">{msg}</p>}
        </section>
      )}

      <div className="section-head"><h2>Your classes</h2><a className="btn small primary" href="#/social">{profile.status === 'verified' ? '+ New class in Social' : 'See classes in Social'}</a></div>
      {mine.length ? (
        <div className="history">
          {mine.map((e) => (
            <div key={e.id} className="h-item">
              <div><b>{e.title}</b><p className="muted small">{repeatLabel({ ...e }) ?? new Date(e.start).toLocaleString()} · {city.currency}{e.price} · {e.spots} spots</p></div>
            </div>
          ))}
        </div>
      ) : <p className="muted">{profile.status === 'verified' ? 'No classes yet. Create one from the Social tab.' : 'Classes unlock once you\'re verified.'}</p>}

      <div className="section-head"><h2>Your rating</h2><a className="small" href={`#/coachprofile/${session.coachId}`}>View public profile</a></div>
      <section className="card"><Stars value={avg} count={count} size="md" />{!count && <p className="muted small">Reviews from people who join your classes appear here.</p>}</section>
    </div>
  );
}

export function CoachProfilePage({ id, city, session }) {
  const [regs] = useStored('registrations', {});
  const local = read(`coachProfile:${id}`, null);
  const sampleCoach = (city.coaches ?? []).find((c) => c.id === id);
  const coach = sampleCoach ?? (local ? {
    id, name: local.name, bio: local.bio, activity: local.activity, years: local.years, kind: local.kind ?? 'coach', club: local.club, trainsAt: local.trainsAt,
    specialties: String(local.specialties || '').split(',').map((x) => x.trim()).filter(Boolean),
    certs: local.status === 'verified' ? [local.application.cert, local.application.firstAid ? 'First aid / CPR' : null].filter(Boolean) : [],
    verified: local.status === 'verified',
  } : null);
  if (!coach) return <div className="page narrow"><h1>Coach not found</h1><p className="muted">This coach may be in another city. <a href="#/social">Back to Social</a></p></div>;
  const verified = sampleCoach ? true : coach.verified;
  const classes = allEvents(city).filter((e) => e.coachId === id);
  const booked = Object.keys(regs).some((k) => classes.some((c) => k === c.id || k.startsWith(`${c.id}@`)));

  return (
    <div className="page narrow">
      <header className="intro coach-head">
        {session?.coachId === id && session.photo
          ? <img className="coach-avatar" src={session.photo} alt="" />
          : <span className="coach-avatar" aria-hidden="true">{coach.name.replace(/^Coach /, '')[0]}</span>}
        <div>
          <p className="eyebrow">{proLabel(coach)}</p>
          <h1>{coach.name}</h1>
          <p className="badges left">{verified ? <span className="badge b-verified">✓ Verified {coach.kind === 'pt' ? 'trainer' : 'coach'}</span> : <span className="badge b-sample">Not yet verified</span>}{sampleCoach && <span className="badge b-sample">Sample profile</span>}</p>
        </div>
      </header>
      <section className="card">
        {coach.bio && <p>{coach.bio}</p>}
        <div className="set-meta top-gap">
          {coach.kind === 'pt' && coach.trainsAt && <span><span className="muted">Trains</span> {TRAINS_AT[coach.trainsAt]}</span>}
          {coach.years != null && <span><span className="muted">Experience</span> {coach.years} year{coach.years === 1 ? '' : 's'}</span>}
          {coach.specialties?.length > 0 && <span><span className="muted">Specialties</span> {coach.specialties.join(', ')}</span>}
        </div>
        {coach.certs?.length > 0 && <ul className="plain-list top-gap">{coach.certs.map((c) => <li key={c}>{c}</li>)}</ul>}
      </section>

      <div className="section-head"><h2>Classes</h2></div>
      {classes.length ? (
        <div className="history">
          {classes.map((e) => (
            <div key={e.id} className="h-item">
              <div><b>{e.title}</b><p className="muted small">{repeatLabel(e) ? `${repeatLabel(e)} · next ` : ''}{new Date(e.start).toLocaleString(undefined, { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })} · {e.level}</p></div>
              <div className="h-stats"><span>{city.currency}{e.price}</span><a className="btn small primary" href="#/social">Book</a></div>
            </div>
          ))}
        </div>
      ) : <p className="muted">No upcoming classes.</p>}

      <div className="section-head"><h2>Reviews</h2></div>
      <section className="card">
        <ReviewsBlock target={`coach:${id}`} sample={Boolean(sampleCoach)} canReview={booked && session?.coachId !== id} reviewer={session?.name}
          why={session?.coachId === id ? 'This is your profile. Reviews come from people who join your classes.' : 'Book one of this coach\'s classes to leave a review.'} />
      </section>
    </div>
  );
}

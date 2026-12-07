import { useMemo, useState } from 'react';
import { useStored, read } from '../store.js';
import { Seg } from './ui.jsx';
import { allEvents, KIND_LABEL, repeatLabel, registeredForSeries, reviewTargetFor } from '../events.js';
import { ratingOf } from '../reviews.js';
import { Stars, ReviewsBlock } from './Reviews.jsx';
import { payForEvent, setRegistration } from '../payments.js';
import { morph } from '../motion.js';
import { allPros, proLabel } from './Coach.jsx';

const when = (iso) => new Date(iso).toLocaleString(undefined, { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
const money = (cur, n) => `${cur}${Number.isInteger(n) ? n : n.toFixed(2)}`;

export default function Community({ city, onPlanEvent, onPlanRec, session }) {
  const [section, setSection] = useState('events');
  const [threadWith, setThreadWith] = useState(null);
  const openThread = (name) => morph(() => { setThreadWith(name); setSection('messages'); }, 'panel');

  return (
    <div className="page">
      <header className="intro">
        <p className="eyebrow">Social runs &amp; rides</p>
        <h1>Find your people, then find breakfast.</h1>
        <p className="lede">Sponsored outings, club runs, classes with verified coaches, and events you create with friends.</p>
      </header>
      <div className="social-tabs">
        <Seg value={section} onChange={setSection} options={[{ id: 'events', label: 'Events' }, { id: 'friends', label: 'Friends' }, { id: 'messages', label: 'Messages' }, { id: 'clubs', label: 'Clubs' }, { id: 'pros', label: 'Coaches' }]} />
      </div>
      {section === 'events' && <Events city={city} onPlanEvent={onPlanEvent} session={session} />}
      {section === 'friends' && <Friends city={city} onMessage={openThread} />}
      {section === 'messages' && <Messages withName={threadWith} setWith={setThreadWith} me={session?.name} onPlanRec={onPlanRec} />}
      {section === 'clubs' && <Clubs city={city} />}
      {section === 'pros' && <Pros city={city} />}
    </div>
  );
}

// ---------------- Coaches, personal trainers and run club coaches
function Pros({ city }) {
  const [kind, setKind] = useState('all');
  const [allReviews] = useStored('reviews', {});
  const pros = allPros(city);
  const shown = pros.filter((p) => kind === 'all' || (p.kind ?? 'coach') === kind);
  return (
    <>
      <div className="filters">
        <Seg value={kind} onChange={setKind} options={[{ id: 'all', label: 'All' }, { id: 'coach', label: 'Coaches' }, { id: 'pt', label: 'Personal trainers' }, { id: 'club', label: 'Run club coaches' }]} />
      </div>
      <div className="pro-grid">
        {shown.map((p) => {
          const r = ratingOf(allReviews, `coach:${p.id}`, p.sample);
          return (
            <a key={p.id} className="pro-card" href={`#/coachprofile/${p.id}`}>
              <b>{p.name}</b>
              <p className="muted small">{proLabel(p)}{p.sample ? ' · sample' : ''}</p>
              {p.specialties?.length > 0 && <p className="small">{p.specialties.join(' · ')}</p>}
              {r?.count > 0 && <Stars value={r.avg} count={r.count} />}
            </a>
          );
        })}
        {!shown.length && <p className="muted">No one here yet. Coaches and trainers appear once they're verified.</p>}
      </div>
      <p className="muted small top-gap">Personal trainers and run club coaches go through the same checks as coaches: a recognised certification, current first aid, and insurance.</p>
    </>
  );
}

// ---------------- Events
function Events({ city, onPlanEvent, session }) {
  const [activity, setActivity] = useState('all');
  const [level, setLevel] = useState('all');
  const [price, setPrice] = useState('all');
  const [kind, setKind] = useState('all');
  const [regs] = useStored('registrations', {});
  const [legacyJoined] = useStored('joined', []);
  const [myEvents] = useStored('myEvents', []);
  const [note, setNote] = useStored('payNote', null);
  const [creating, setCreating] = useState(false);
  const [hostedTick] = useStored('hostedTick', 0);

  const events = useMemo(() => allEvents(city), [city.id, myEvents, hostedTick]);
  const shown = events.filter((e) =>
    (activity === 'all' || e.activity === activity)
    && (level === 'all' || e.level === level || e.level === 'All levels')
    && (price === 'all' || (price === 'free' ? !e.price : e.price > 0))
    && (kind === 'all' || e.kind === kind));
  const statusOf = (e) => regs[e.occurrenceId]?.status ?? (legacyJoined.includes(e.id) ? 'going' : null);
  const [allReviews] = useStored('reviews', {});

  return (
    <>
      {note && <p className={note.error ? 'warn' : 'ok-note'} role="status">{note.error ?? note.ok} <button type="button" className="linkish" onClick={() => setNote(null)}>Dismiss</button></p>}
      <div className="filters">
        <Seg value={price} onChange={setPrice} options={[{ id: 'all', label: 'All' }, { id: 'free', label: 'Free' }, { id: 'paid', label: 'Paid' }]} />
        <Seg value={activity} onChange={setActivity} options={[{ id: 'all', label: 'Runs & rides' }, { id: 'run', label: 'Runs' }, { id: 'ride', label: 'Rides' }]} />
        <select value={kind} onChange={(e) => setKind(e.target.value)} aria-label="Event type">
          <option value="all">All types</option>
          <option value="sponsored">Sponsored</option>
          <option value="club">Run & ride clubs</option>
          <option value="community">Community</option>
          <option value="instructional">Coached classes</option>
        </select>
        <select value={level} onChange={(e) => setLevel(e.target.value)} aria-label="Experience level">
          <option value="all">Any level</option>
          <option>Beginner</option>
          <option>Intermediate</option>
          <option>Advanced</option>
        </select>
        <button type="button" className="btn primary small" onClick={() => morph(() => setCreating(!creating), 'panel')}>{creating ? 'Cancel' : '+ Create event'}</button>
      </div>
      {creating && <CreateEvent city={city} session={session} onDone={() => morph(() => setCreating(false), 'panel')} />}

      <div className="grid">
        {shown.map((e) => {
          const target = reviewTargetFor(e);
          return <EventCard key={e.id} e={e} city={city} status={statusOf(e)} onPlanEvent={onPlanEvent} session={session}
            rating={target ? ratingOf(allReviews, target, e.sample) : null} target={target} canReview={registeredForSeries(regs, e.seriesId ?? e.id)} />;
        })}
        {!shown.length && <p className="muted">No events match. Try another filter.</p>}
      </div>
    </>
  );
}

function EventCard({ e, city, status, onPlanEvent, session, rating, target, canReview }) {
  const end = city.businesses.find((b) => b.id === e.end);
  const trail = city.trails.find((t) => t.id === e.trail);
  const [paying, setPaying] = useState(false);
  const [fallback, setFallback] = useState('');
  const [err, setErr] = useState('');
  const [showReviews, setShowReviews] = useState(false);
  const going = (e.going ?? 0) + (status ? 1 : 0);
  const repeat = repeatLabel(e);
  const full = going >= e.spots && !status;
  const paid = e.price > 0;

  const register = async () => {
    setErr('');
    if (!paid) return setRegistration(e.occurrenceId, status ? null : 'going');
    setPaying(true);
    try {
      const r = await payForEvent({ ...e, id: e.occurrenceId }, city.id);
      if (r.fallback) setFallback(r.fallback);
    } catch (x) { setErr(x.message); }
    setPaying(false);
  };

  return (
    <article className={`event kind-${e.kind}`}>
      <div className="event-badges">
        <span className={`badge ${e.kind === 'sponsored' ? 'b-sponsored' : 'b-organic'}`}>{KIND_LABEL[e.kind]}</span>
        <span className={`badge ${paid ? 'b-price' : 'b-free'}`}>{paid ? money(city.currency, e.price) : 'Free'}</span>
        {e.hostVerified && <span className="badge b-verified" title="Coach credentials checked">✓ Verified coach</span>}
        {e.sample && <span className="badge b-sample">Sample</span>}
        {e.mine && <span className="badge b-sample">Yours</span>}
      </div>
      <p className="when">{repeat ? `${repeat} · next ${when(e.start)}` : when(e.start)}</p>
      <h3>{e.title}</h3>
      <p className="muted small">{e.coachId ? <a href={`#/coachprofile/${e.coachId}`}>{e.host}</a> : e.host}{trail ? ` · ${trail.area.split(' · ')[0]}` : ''}</p>
      {target && (
        <button type="button" className="rating-link" onClick={() => morph(() => setShowReviews(!showReviews), 'panel')} aria-expanded={showReviews}>
          {rating ? <Stars value={rating.avg} count={rating.count} /> : <span className="muted small">No ratings yet</span>}
          <span className="small">{showReviews ? 'Hide reviews' : e.seriesId ? 'Series reviews' : 'Coach reviews'}</span>
        </button>
      )}
      {showReviews && target && (
        <ReviewsBlock target={target} sample={e.sample} canReview={canReview} reviewer={session?.name}
          why={e.seriesId ? 'Join a date in this series to rate it.' : 'Join one of this coach\'s classes to review them.'} />
      )}
      <div className="tags">
        <span>{e.activity === 'ride' ? 'Ride' : 'Run'} · {e.distance} km</span>
        {e.pace && <span>{e.pace}</span>}
        <span>{e.level}</span>
      </div>
      {e.description && <p className="small">{e.description}</p>}
      {end && <p className="small">Ends at <b>{end.name}</b></p>}
      {end?.offer && e.kind === 'sponsored' && <p className="offer small">{end.offer}</p>}
      {fallback && !status && (
        <div className="pay-fallback">
          <p className="small">{fallback} You can hold a spot now and pay the host at the start.</p>
          <div className="actions">
            <button type="button" className="btn small primary" onClick={() => { setRegistration(e.occurrenceId, 'reserved'); setFallback(''); }}>Reserve, pay at the event</button>
            <button type="button" className="btn small ghost" onClick={() => { setRegistration(e.occurrenceId, 'paid', { simulated: true }); setFallback(''); }}>Simulate payment (prototype)</button>
          </div>
        </div>
      )}
      {err && <p className="warn">{err}</p>}
      <div className="event-foot">
        <span className="muted small">{going}/{e.spots} going</span>
        <div>
          {trail && <button className="btn ghost small" onClick={() => onPlanEvent(e)}>View route</button>}
          {status ? (
            <button className="btn small" onClick={() => (status === 'going' || status === 'reserved') && setRegistration(e.occurrenceId, null)} title={status === 'paid' ? 'Paid registrations are refunded by the host' : 'Cancel'}>
              {status === 'paid' ? 'Paid ✓' : status === 'reserved' ? 'Reserved ✓' : 'Going ✓'}
            </button>
          ) : (
            <button className="btn small primary" disabled={full || paying} onClick={register}>
              {full ? 'Full' : paying ? 'Opening checkout…' : paid ? `Register · ${money(city.currency, e.price)}` : 'Join'}
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

function CreateEvent({ city, onDone, session }) {
  const [myEvents, setMyEvents] = useStored('myEvents', []);
  const isCoach = session?.role === 'coach';
  const [coach] = useStored(`coachProfile:${session?.coachId}`, { status: 'draft' });
  const verified = isCoach && coach.status === 'verified';
  const [d, setD] = useState({ title: '', kind: verified ? 'instructional' : 'community', activity: 'run', trail: city.trails[0].id, distance: 5, date: '', spots: 12, level: 'All levels', pace: '', end: '', price: 0, description: '', recurring: 'one-off' });
  const [err, setErr] = useState('');
  const set = (k) => (e) => setD({ ...d, [k]: e.target.type === 'number' ? Number(e.target.value) : e.target.value });

  const submit = (e) => {
    e.preventDefault();
    if (!d.title.trim()) return setErr('Give your event a name.');
    if (!d.date || new Date(d.date) < new Date()) return setErr('Pick a date and time in the future.');
    if (d.kind === 'instructional' && !verified) return setErr('Only verified coaches can run paid classes.');
    if (d.kind === 'instructional' && !(d.price >= 1)) return setErr('Set a price of at least 1 for a class.');
    const coachPay = read('payouts:coach', null);
    const inst = d.kind === 'instructional';
    setMyEvents([{
      ...d, id: `u${Date.now()}`, city: city.id, title: d.title.trim(), start: new Date(d.date).toISOString(),
      price: inst ? d.price : 0, host: inst ? coach.name || session.name : session?.name ?? 'You', coachId: inst ? session.coachId : undefined,
      hostVerified: inst, end: d.end || null, payoutAccount: inst && coachPay?.ready ? coachPay.account : undefined,
    }, ...myEvents]);
    onDone();
  };

  return (
    <form className="card create-event" onSubmit={submit}>
      <h3>Create an event</h3>
      <div className="seg kinds">
        <button type="button" className={d.kind === 'community' ? 'on' : ''} onClick={() => setD({ ...d, kind: 'community', price: 0 })}>Community · free</button>
        <button type="button" className={d.kind === 'instructional' ? 'on' : ''} onClick={() => setD({ ...d, kind: 'instructional', price: d.price || 15 })}>Coached class · paid</button>
      </div>
      {d.kind === 'instructional' && !verified && (
        <p className="warn">{isCoach ? <>Paid classes unlock once your coach profile is verified. <a href="#/coaching">Finish verification</a>.</> : 'Paid classes are run by verified coaches. Sign up with a coach account to apply.'}</p>
      )}
      <div className="grid2">
        <label className="field"><span className="field-label">Name</span><input type="text" value={d.title} onChange={set('title')} placeholder="e.g. Friday sunrise 5K" maxLength={60} /></label>
        <label className="field"><span className="field-label">Date and time</span><input type="datetime-local" value={d.date} onChange={set('date')} /></label>
        <label className="field"><span className="field-label">Activity</span><select value={d.activity} onChange={set('activity')}><option value="run">Run</option><option value="ride">Ride</option></select></label>
        <label className="field"><span className="field-label">Trail</span><select value={d.trail} onChange={set('trail')}>{city.trails.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select></label>
        <label className="field"><span className="field-label">Distance (km)</span><input type="number" min="1" max="60" step="0.5" value={d.distance} onChange={set('distance')} /></label>
        <label className="field"><span className="field-label">Spots</span><input type="number" min="2" max="200" value={d.spots} onChange={set('spots')} /></label>
        <label className="field"><span className="field-label">Repeats</span><select value={d.recurring} onChange={set('recurring')}><option>one-off</option><option>weekly</option><option>monthly</option></select></label>
        <label className="field"><span className="field-label">Level</span><select value={d.level} onChange={set('level')}><option>All levels</option><option>Beginner</option><option>Intermediate</option><option>Advanced</option></select></label>
        <label className="field"><span className="field-label">Finish at (optional)</span><select value={d.end} onChange={set('end')}><option value="">No set finish</option>{city.businesses.filter((b) => b.real).map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></label>
        {d.kind === 'instructional' && <label className="field"><span className="field-label">Price per person ({city.currency})</span><input type="number" min="1" max="500" step="1" value={d.price} onChange={set('price')} disabled={!verified} /></label>}
      </div>
      <label className="field"><span className="field-label">What to expect</span><input type="text" value={d.description} onChange={set('description')} maxLength={140} placeholder="Pace, meeting point, what to bring" /></label>
      {err && <p className="warn">{err}</p>}
      <div className="actions">
        <button type="submit" className="btn primary">Publish event</button>
        {d.kind === 'instructional' && verified && !read('payouts:coach', null)?.ready && <span className="muted small">Set up payouts on your <a href="#/coaching">coaching page</a> to receive payments.</span>}
      </div>
    </form>
  );
}

// ---------------- Friends
function Friends({ city, onMessage }) {
  const [friends, setFriends] = useStored('friends', []);
  const [q, setQ] = useState('');
  const [copied, setCopied] = useState(false);
  const names = new Set(friends.map((f) => f.name));
  const people = city.members.filter((m) => !names.has(m.name) && m.name.toLowerCase().includes(q.trim().toLowerCase()));
  const invite = `${location.origin}/?invite=${encodeURIComponent(read('session', {}).email ?? 'friend')}`;

  const share = async () => {
    if (navigator.share) { try { await navigator.share({ title: 'Run with me on RŌUTE', url: invite }); return; } catch { /* cancelled */ } }
    try { await navigator.clipboard.writeText(invite); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { /* ignore */ }
  };

  return (
    <>
      <section className="card">
        <div className="friends-head"><h3>Your friends</h3><button type="button" className="btn small" onClick={share}>{copied ? 'Link copied' : 'Invite a friend'}</button></div>
        {!friends.length && <p className="muted small">No friends yet. Add people you run with below, or send an invite link.</p>}
        <div className="people">
          {friends.map((f) => (
            <div key={f.name} className="person">
              <span className="avatar sm">{f.name[0]}</span>
              <div className="person-body"><b>{f.name}</b><span className="muted small">{f.pace ? `${Math.floor(f.pace)}:${String(Math.round((f.pace % 1) * 60)).padStart(2, '0')}/km` : ''}{f.sample ? ' · sample' : ''}</span></div>
              <button type="button" className="btn small primary" onClick={() => onMessage(f.name)}>Message</button>
              <button type="button" className="btn small ghost" onClick={() => setFriends(friends.filter((x) => x.name !== f.name))} aria-label={`Remove ${f.name}`}>Remove</button>
            </div>
          ))}
        </div>
      </section>
      <section className="card">
        <h3>People running near you</h3>
        <p className="muted small">Sample members for this demo, added instantly. With real accounts, they'd accept your request first.</p>
        <input type="text" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name" aria-label="Search people" />
        <div className="people">
          {people.map((m) => (
            <div key={m.name} className="person">
              <span className="avatar sm">{m.name[0]}</span>
              <div className="person-body"><b>{m.name}</b><span className="muted small">Usually {Math.floor(m.pace)}:{String(Math.round((m.pace % 1) * 60)).padStart(2, '0')}/km</span></div>
              <button type="button" className="btn small" onClick={() => morph(() => setFriends([...friends, { name: m.name, pace: m.pace, sample: true, since: new Date().toISOString() }]), 'seg')}>Add friend</button>
            </div>
          ))}
          {!people.length && <p className="muted small">No one matches.</p>}
        </div>
      </section>
    </>
  );
}

// ---------------- Messages
function Messages({ withName, setWith, me, onPlanRec }) {
  const [friends] = useStored('friends', []);
  const [threads, setThreads] = useStored('messages', {});
  const [text, setText] = useState('');
  const active = withName && friends.some((f) => f.name === withName) ? withName : null;
  const msgs = active ? threads[active] ?? [] : [];

  const send = (e) => {
    e.preventDefault();
    const t = text.trim();
    if (!t || !active) return;
    setThreads({ ...threads, [active]: [...msgs, { from: 'me', text: t.slice(0, 1000), at: new Date().toISOString() }] });
    setText('');
  };

  if (!friends.length) return <section className="card"><p className="muted">Add a friend first, then you can message them here.</p></section>;

  return (
    <div className="chat">
      <aside className="chat-list" aria-label="Conversations">
        {friends.map((f) => {
          const last = (threads[f.name] ?? []).at(-1);
          return (
            <button type="button" key={f.name} className={`chat-item ${active === f.name ? 'on' : ''}`} onClick={() => morph(() => setWith(f.name), 'seg')}>
              <span className="avatar sm">{f.name[0]}</span>
              <span className="chat-meta"><b>{f.name}</b><span className="muted small">{last ? last.text : 'Say hi'}</span></span>
            </button>
          );
        })}
      </aside>
      <section className="chat-thread card">
        {!active ? <p className="muted">Choose a friend to message.</p> : (
          <>
            <div className="chat-head"><b>{active}</b><span className="muted small">Messages are saved on this device. Delivery starts when accounts go live.</span></div>
            <div className="chat-body">
              {!msgs.length && <p className="muted small">No messages yet. Suggest a run!</p>}
              {msgs.map((m, i) => (
                <div key={i} className={`bubble ${m.from === 'me' ? 'me' : ''}`}>
                  <p>{m.text}</p>
                  {m.rec && onPlanRec && <button type="button" className="btn small" onClick={() => onPlanRec(m.rec)}>Open route</button>}
                  <span>{m.from === 'me' ? me ?? 'You' : active} · {new Date(m.at).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}</span>
                </div>
              ))}
            </div>
            <form className="chat-send" onSubmit={send}>
              <input type="text" value={text} onChange={(e) => setText(e.target.value)} placeholder={`Message ${active}`} aria-label="Message" maxLength={1000} />
              <button type="submit" className="btn primary small" disabled={!text.trim()}>Send</button>
            </form>
          </>
        )}
      </section>
    </div>
  );
}

// ---------------- Clubs
function Clubs({ city }) {
  const [myClubs, setMyClubs] = useStored('clubs', []);
  const [memberOf, setMemberOf] = useStored('memberOf', []);
  const [creating, setCreating] = useState(false);
  const [draft, setDraft] = useState({ name: '', activity: 'run', privacy: 'public', pace: '' });
  const clubs = [...myClubs.filter((c) => !c.city || c.city === city.id), ...city.clubs];
  const toggle = (id) => setMemberOf(memberOf.includes(id) ? memberOf.filter((x) => x !== id) : [...memberOf, id]);

  const createClub = (e) => {
    e.preventDefault();
    if (!draft.name.trim()) return;
    const club = { ...draft, name: draft.name.trim(), id: `c${Date.now()}`, city: city.id, members: 1, blurb: 'Your new club.', mine: true, pace: draft.pace || 'Any pace' };
    setMyClubs([club, ...myClubs]);
    setMemberOf([...memberOf, club.id]);
    setDraft({ name: '', activity: 'run', privacy: 'public', pace: '' });
    setCreating(false);
  };

  return (
    <>
      <div className="section-head first">
        <h2>Clubs</h2>
        <button className="btn small" onClick={() => morph(() => setCreating(!creating), 'panel')}>{creating ? 'Cancel' : '+ Create a club'}</button>
      </div>
      {creating && (
        <form className="card club-form" onSubmit={createClub}>
          <input placeholder="Club name" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} maxLength={40} autoFocus />
          <input placeholder="Typical pace (e.g. 5:30/km)" value={draft.pace} onChange={(e) => setDraft({ ...draft, pace: e.target.value })} maxLength={20} />
          <Seg value={draft.activity} onChange={(v) => setDraft({ ...draft, activity: v })} options={[{ id: 'run', label: 'Running' }, { id: 'ride', label: 'Cycling' }]} />
          <Seg value={draft.privacy} onChange={(v) => setDraft({ ...draft, privacy: v })} options={[{ id: 'public', label: 'Public' }, { id: 'private', label: 'Private' }]} />
          <button className="btn primary" type="submit">Create club</button>
        </form>
      )}
      <div className="grid">
        {clubs.map((c) => (
          <article key={c.id} className="club">
            <div className="club-mark">{c.name.split(' ').map((w) => w[0]).slice(0, 2).join('')}</div>
            <div className="club-body">
              <h3>{c.name}</h3>
              <p className="muted small">{c.activity === 'ride' ? 'Cycling' : 'Running'} · {c.privacy} · {c.members + (memberOf.includes(c.id) && !c.mine ? 1 : 0)} members · {c.pace}</p>
              <p className="small">{c.blurb}</p>
            </div>
            <button className={`btn small ${memberOf.includes(c.id) ? '' : 'primary'}`} onClick={() => toggle(c.id)} disabled={c.mine}>
              {c.mine ? 'Owner' : memberOf.includes(c.id) ? 'Member ✓' : c.privacy === 'private' ? 'Request' : 'Join'}
            </button>
          </article>
        ))}
      </div>
    </>
  );
}

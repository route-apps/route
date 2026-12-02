import { useState } from 'react';
import { useStored } from '../store.js';
import { Seg } from './ui.jsx';

const when = (iso) => new Date(iso).toLocaleString(undefined, { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

export default function Community({ city, onPlanEvent }) {
  const biz = (id) => city.businesses.find((b) => b.id === id);
  const trail = (id) => city.trails.find((t) => t.id === id);
  const [activity, setActivity] = useState('all');
  const [level, setLevel] = useState('all');
  const [joined, setJoined] = useStored('joined', []);
  const [myClubs, setMyClubs] = useStored('clubs', []);
  const [memberOf, setMemberOf] = useStored('memberOf', []);
  const [creating, setCreating] = useState(false);
  const [draft, setDraft] = useState({ name: '', activity: 'run', privacy: 'public', pace: '' });

  const events = city.events.filter((e) => (activity === 'all' || e.activity === activity) && (level === 'all' || e.level === level || e.level === 'All levels'))
    .sort((a, b) => new Date(a.start) - new Date(b.start));
  // Clubs you created belong to the city you created them in (older ones show everywhere).
  const clubs = [...myClubs.filter((c) => !c.city || c.city === city.id), ...city.clubs];
  const clubName = (id) => clubs.find((c) => c.id === id)?.name ?? 'Community';

  const toggle = (list, setList, id) => setList(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);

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
    <div className="page">
      <header className="intro">
        <p className="eyebrow">Social runs &amp; rides</p>
        <h1>Find your people, then find breakfast.</h1>
        <p className="lede">Group outings matched by pace and experience, most ending somewhere local.</p>
      </header>

      <div className="filters">
        <Seg value={activity} onChange={setActivity} options={[{ id: 'all', label: 'All' }, { id: 'run', label: 'Runs' }, { id: 'ride', label: 'Rides' }]} />
        <select value={level} onChange={(e) => setLevel(e.target.value)} aria-label="Experience level">
          <option value="all">Any level</option>
          <option>Beginner</option>
          <option>Intermediate</option>
          <option>Advanced</option>
        </select>
      </div>

      <div className="grid">
        {events.map((e) => {
          const end = biz(e.end);
          const going = e.going + (joined.includes(e.id) ? 1 : 0);
          return (
            <article key={e.id} className="event">
              <p className="when">{when(e.start)}</p>
              <h3>{e.title}</h3>
              <p className="muted small">{clubName(e.club)} · {trail(e.trail).area.split(' · ')[0]}</p>
              <div className="tags">
                <span>{e.activity === 'ride' ? 'Ride' : 'Run'} · {e.distance} km</span>
                <span>{e.pace}</span>
                <span>{e.level}</span>
              </div>
              <p className="small">Ends at <b>{end.name}</b>{e.sponsored && <span className="badge b-sponsored">Sponsored</span>}</p>
              {end.offer && <p className="offer small">{end.offer}</p>}
              <div className="event-foot">
                <span className="muted small">{going}/{e.spots} going</span>
                <div>
                  <button className="btn ghost small" onClick={() => onPlanEvent(e)}>View route</button>
                  <button className={`btn small ${joined.includes(e.id) ? '' : 'primary'}`} onClick={() => toggle(joined, setJoined, e.id)}>
                    {joined.includes(e.id) ? 'Going ✓' : 'Join'}
                  </button>
                </div>
              </div>
            </article>
          );
        })}
        {!events.length && <p className="muted">No outings match. Try another filter.</p>}
      </div>

      <div className="section-head">
        <h2>Clubs</h2>
        <button className="btn small" onClick={() => setCreating(!creating)}>{creating ? 'Cancel' : '+ Create a club'}</button>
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
            <button className={`btn small ${memberOf.includes(c.id) ? '' : 'primary'}`} onClick={() => toggle(memberOf, setMemberOf, c.id)} disabled={c.mine}>
              {c.mine ? 'Owner' : memberOf.includes(c.id) ? 'Member ✓' : c.privacy === 'private' ? 'Request' : 'Join'}
            </button>
          </article>
        ))}
      </div>
    </div>
  );
}

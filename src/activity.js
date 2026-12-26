// Runs, route ratings and condition reports for signed-in people, in Supabase
// (see supabase/migrations/0003_activity.sql). Screens keep reading the on-device copies ("history",
// "routeRatings", "conditions"); this file saves changes to the server and refreshes those copies.
//
// Anything not yet on the server waits in an outbox per account, so a run finished without signal,
// or before the database is ready, is sent later. Demo accounts and builds without a backend stay
// on this device, as before.
import { read, write } from './store.js';
import { client, hasBackend } from './backend.js';

const LISTS = ['history', 'routeRatings', 'conditions'];
const KEEP = 500; // newest runs and ratings kept on the device for signed-in people

const me = () => read('session', null)?.uid ?? null;
const online = () => hasBackend && !!me();
const newest = (a, b) => new Date(b.at) - new Date(a.at);

const runRow = (r) => ({
  id: r.id, at: r.at, city: r.city, activity: r.activity, trail_id: r.trailId ?? null, dest_id: r.destId ?? null,
  distance_km: r.distance, minutes: r.minutes, verified: !!r.verified, demo: !!r.demo,
  data: { trail: r.trail, dest: r.dest, gain: r.gain, kcal: r.kcal, mode: r.mode },
});
const runFrom = (r) => ({
  ...r.data, id: r.id, at: r.at, city: r.city, activity: r.activity, trailId: r.trail_id, destId: r.dest_id,
  distance: Number(r.distance_km), minutes: Number(r.minutes), verified: r.verified, demo: r.demo,
});
const ratingRow = (r) => ({ id: r.id, at: r.at, trail_id: r.trailId, dest_id: r.destId ?? null, stars: r.stars, data: { trailName: r.trailName, tags: r.tags } });
const ratingFrom = (r) => ({ ...r.data, id: r.id, at: r.at, trailId: r.trail_id, destId: r.dest_id, stars: r.stars });
const reportRow = (c) => ({ id: c.id, at: c.at, city: c.city, trail_id: c.trailId, kind: c.kind, note: c.note, lat: c.pos[0], lng: c.pos[1] });
const reportFrom = (c) => ({
  id: c.id, at: c.at, city: c.city, trailId: c.trail_id, kind: c.kind, note: c.note, pos: [c.lat, c.lng],
  clearedAt: c.cleared_at ?? undefined, mine: c.mine, by: c.mine ? 'You' : 'another runner', confirms: Number(c.confirms), confirmed: c.confirmed,
});

// ---- Outbox

const insert = (table, onConflict, row) => (sb, item) => sb.from(table).upsert(row(item), { onConflict, ignoreDuplicates: true });
// In sending order: a report has to exist before it can be cleared.
const SEND = {
  runs: insert('runs', 'owner,id', runRow),
  ratings: insert('route_ratings', 'owner,id', ratingRow),
  reports: insert('condition_reports', 'id', reportRow),
  confirms: insert('condition_confirms', 'condition_id,owner', (x) => ({ condition_id: x.id })),
  clears: (sb, x) => sb.from('condition_reports').update({ cleared_at: x.at }).eq('id', x.id),
};

const boxKey = (uid) => `outbox:${uid}`;
const waiting = (uid, kind) => read(boxKey(uid), {})[kind] ?? [];
const setWaiting = (uid, kind, list) => write(boxKey(uid), { ...read(boxKey(uid), {}), [kind]: list });
const enqueue = (uid, kind, item) => setWaiting(uid, kind, [...waiting(uid, kind).filter((x) => x.id !== item.id), item]);

// The database looked at it and said no (a broken rule, or too many reports today): trying again won't help.
const refused = (e) => /^(22|23)|^42501$|^P0001$/.test(e?.code ?? '');
// The migration hasn't been run on this database yet.
const notReady = (e) => ['PGRST205', 'PGRST202', '42P01'].includes(e?.code);

/** Send everything that's waiting. Resolves to the ids the database refused. */
async function flush(sb, uid) {
  const no = new Set();
  for (const kind of Object.keys(SEND)) {
    for (const item of waiting(uid, kind)) {
      const { error } = await SEND[kind](sb, item);
      if (error && !refused(error)) return no; // offline or not ready: keep it, and the rest, for later
      if (error) { console.warn(`Not saved (${kind})`, error); no.add(item.id); }
      setWaiting(uid, kind, waiting(uid, kind).filter((x) => x.id !== item.id));
    }
  }
  return no;
}

// One server job at a time, so a refresh can't overwrite a change that's still being sent.
let last = Promise.resolve();
function inTurn(job) {
  const p = last.then(job);
  last = p.catch(() => {});
  return p;
}

/** The Supabase client, if this person is still the one signed in. */
async function clientFor(uid) {
  const sb = await client();
  const { data } = await sb.auth.getSession();
  return data.session?.user.id === uid && me() === uid ? sb : null;
}

/** Queue a change and try to send it now. Resolves to 'sent', 'waiting' or 'refused'. */
function send(kind, item) {
  const uid = me();
  enqueue(uid, kind, item);
  return inTurn(async () => {
    const sb = await clientFor(uid);
    if (!sb) return 'waiting';
    const no = await flush(sb, uid);
    return no.has(item.id) ? 'refused' : waiting(uid, kind).some((x) => x.id === item.id) ? 'waiting' : 'sent';
  }).catch(() => 'waiting');
}

// ---- What the screens call

// Entries carry who made them (null for demo accounts), so they never end up in someone else's account.
const stamp = (x) => ({ ...x, uid: me() });

export function addRun(run) {
  const r = stamp(run);
  write('history', [r, ...read('history', [])].slice(0, online() ? KEEP : 50));
  return online() ? send('runs', r) : Promise.resolve('device');
}

export function addRating(rating) {
  const r = stamp({ id: crypto.randomUUID(), ...rating });
  write('routeRatings', [r, ...read('routeRatings', [])].slice(0, online() ? KEEP : 200));
  return online() ? send('ratings', r) : Promise.resolve('device');
}

const patchReport = (id, patch) => write('conditions', read('conditions', []).map((c) => (c.id === id ? { ...c, ...patch(c) } : c)));

export async function addReport(report) {
  const c = stamp(online() ? { ...report, mine: true } : report);
  write('conditions', [c, ...read('conditions', [])].slice(0, online() ? KEEP : 100));
  if (!online()) return 'device';
  const result = await send('reports', c);
  if (result === 'refused') write('conditions', read('conditions', []).filter((x) => x.id !== c.id));
  return result;
}

export function confirmReport(id) {
  patchReport(id, (c) => ({ confirms: (c.confirms ?? 0) + 1, confirmed: true }));
  return online() ? send('confirms', { id }) : Promise.resolve('device');
}

export function clearReport(id) {
  const at = new Date().toISOString();
  patchReport(id, () => ({ clearedAt: at }));
  return online() ? send('clears', { id, at }) : Promise.resolve('device');
}

/** Delete every run, from the account too. Throws if the server copy couldn't be deleted. */
export async function clearRuns() {
  const uid = me();
  if (hasBackend && uid) {
    await inTurn(async () => {
      const sb = await clientFor(uid);
      const { error } = sb ? await sb.from('runs').delete().eq('owner', uid) : { error: { message: 'signed out' } };
      if (error && !notReady(error)) throw Object.assign(new Error('Couldn’t clear your history. Check your connection and try again.'), { cause: error });
      setWaiting(uid, 'runs', []);
    });
  }
  write('history', []);
}

// ---- Keeping the on-device copies up to date

// Runs and ratings from before this existed have no `uid` at all. The ones made since the account
// was created move into it. Old condition reports don't: they were never shared, and sending them
// now would publish them without asking.
const legacyOf = (list, since) => list.filter((x) => x.uid === undefined && new Date(x.at) >= new Date(since));

async function refresh(uid) {
  const sb = await clientFor(uid);
  if (!sb) return;
  const since = read('session', null)?.since;
  const firstTime = !read('activityOwner', null);
  if (firstTime && since) {
    legacyOf(read('history', []), since).forEach((r) => enqueue(uid, 'runs', r));
    legacyOf(read('routeRatings', []), since).forEach((r) => enqueue(uid, 'ratings', { id: r.at, ...r }));
  }
  await flush(sb, uid);
  const [runs, ratings, reports] = await Promise.all([
    sb.from('runs').select('id, at, city, activity, trail_id, dest_id, distance_km, minutes, verified, demo, data').order('at', { ascending: false }).limit(KEEP),
    sb.from('route_ratings').select('id, at, trail_id, dest_id, stars, data').order('at', { ascending: false }).limit(KEEP),
    sb.rpc('route_conditions'),
  ]);
  const error = runs.error ?? ratings.error ?? reports.error;
  if (error) { if (!notReady(error)) console.warn('Activity not refreshed', error); return; }
  if (me() !== uid) return;

  // First refresh for an account on this device: put what was here aside until they sign out.
  if (firstTime) {
    const mine = new Set(since ? [...legacyOf(read('history', []), since), ...legacyOf(read('routeRatings', []), since)].map((x) => x.at) : []);
    write('deviceActivity', Object.fromEntries(LISTS.map((k) => [k, read(k, []).filter((x) => !x.uid && (k === 'conditions' || !mine.has(x.at)))])));
  }
  const merge = (rows, pending) => {
    const have = new Set(rows.map((r) => r.id));
    return [...pending.filter((p) => !have.has(p.id)), ...rows].sort(newest);
  };
  // Changes made while that was loading are still waiting; keep showing them.
  const cleared = new Map(waiting(uid, 'clears').map((x) => [x.id, x.at]));
  const confirmed = new Set(waiting(uid, 'confirms').map((x) => x.id));
  write('activityOwner', uid);
  write('history', merge(runs.data.map(runFrom), waiting(uid, 'runs')));
  write('routeRatings', merge(ratings.data.map(ratingFrom), waiting(uid, 'ratings')));
  write('conditions', merge(reports.data.map(reportFrom), waiting(uid, 'reports')).map((c) => ({
    ...c,
    ...(cleared.has(c.id) ? { clearedAt: cleared.get(c.id) } : {}),
    ...(confirmed.has(c.id) && !c.confirmed ? { confirmed: true, confirms: (c.confirms ?? 0) + 1 } : {}),
  })));
}

/** Signed out: take the account's activity off this device and bring back what was here before. */
function release() {
  const before = read('deviceActivity', {});
  LISTS.forEach((k) => write(k, before[k] ?? []));
  write('deviceActivity', null);
  write('activityOwner', null);
}

/** Keep activity in step with the server while someone is signed in. Returns a stop function. */
export function followActivity(uid) {
  const owner = read('activityOwner', null);
  if (owner && owner !== uid) release();
  if (!uid || !hasBackend) return () => {};
  let at = 0;
  const go = () => { at = Date.now(); inTurn(() => refresh(uid)).catch((e) => console.warn('Activity not refreshed', e)); };
  // Coming back to the app picks up what other runners reported meanwhile.
  const onShow = () => { if (document.visibilityState === 'visible' && Date.now() - at > 60000) go(); };
  go();
  document.addEventListener('visibilitychange', onShow);
  window.addEventListener('online', go);
  return () => { document.removeEventListener('visibilitychange', onShow); window.removeEventListener('online', go); };
}

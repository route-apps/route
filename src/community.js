// Runner-made layers on top of the planner: favourites, ratings, route condition reports,
// recommendations, interests and challenges. For signed-in people, runs, ratings and condition reports
// are saved to their account (see activity.js); everything else lives on this device.
import { read, useStored } from './store.js';
import { nearestOnPath } from './geo.js';

const DAY = 86400000;
const ago = (days) => new Date(Date.now() - days * DAY).toISOString();
const uid = () => Math.random().toString(36).slice(2, 10);

// ---------------- Interests

export const INTERESTS = [
  { id: 'coffee', label: 'Coffee', types: ['cafe'] },
  { id: 'icecream', label: 'Ice cream', types: ['icecream'] },
  { id: 'food', label: 'Food', types: ['restaurant', 'bakery', 'hawker', 'market'] },
  { id: 'pubs', label: 'Pubs and bars', types: ['bar'] },
  { id: 'museums', label: 'Museums and art', types: ['gallery'], scenery: ['culture'] },
  { id: 'history', label: 'History and landmarks', types: ['landmark'], scenery: ['culture'] },
  { id: 'gardens', label: 'Parks and gardens', types: ['park'], scenery: ['gardens', 'park'] },
  { id: 'beaches', label: 'Beaches', types: ['viewpoint'], scenery: ['beach', 'waterfront'] },
  { id: 'views', label: 'Viewpoints', types: ['viewpoint'], scenery: ['mountain views'] },
  { id: 'forest', label: 'Forest trails', scenery: ['forest'] },
  { id: 'hills', label: 'Hill training', scenery: ['hills'] },
  { id: 'campus', label: 'Campus life', scenery: ['campus'] },
];

/** Place types and scenery a set of interests points to. */
export function interestTargets(ids = []) {
  const picked = INTERESTS.filter((i) => ids.includes(i.id));
  return { types: [...new Set(picked.flatMap((i) => i.types ?? []))], scenery: [...new Set(picked.flatMap((i) => i.scenery ?? []))] };
}

// ---------------- Favourites

export const favKey = (r) => `${r.trail.id}:${r.dest?.id ?? 'free'}`;

export function favFrom(route) {
  const p = route.prefs;
  return {
    key: favKey(route), trailId: route.trail.id, trailName: route.trail.name, destId: route.dest?.id ?? null, destName: route.dest?.name ?? null,
    city: p.city, activity: p.activity, distance: +route.distance.toFixed(1), difficulty: p.difficulty, savedAt: new Date().toISOString(),
  };
}

export const useFavs = () => useStored('favs', []);

// ---------------- Ratings ("rate your route so we recommend more")

export const RATING_TAGS = ['Great views', 'Good surface', 'Quiet', 'Great finish', 'Too busy', 'Too hilly', 'Hard to follow'];

export const useRatings = () => useStored('routeRatings', []);

/** Average stars per trail and per place, from your own ratings. Fed into the planner. */
export function tasteFrom(ratings) {
  const avg = (key) => {
    const m = {};
    for (const r of ratings) if (r[key]) (m[r[key]] ??= []).push(r.stars);
    return Object.fromEntries(Object.entries(m).map(([k, v]) => [k, v.reduce((a, b) => a + b, 0) / v.length]));
  };
  return { trails: avg('trailId'), places: avg('destId') };
}

// ---------------- Route conditions

export const CONDITION_KINDS = [
  { id: 'construction', label: 'Construction', icon: '🚧', block: true, days: 30 },
  { id: 'closure', label: 'Path closed', icon: '⛔', block: true, days: 14 },
  { id: 'flooding', label: 'Flooding or mud', icon: '💧', days: 5 },
  { id: 'debris', label: 'Fallen tree or debris', icon: '🌲', days: 7 },
  { id: 'lighting', label: 'Lights out', icon: '🌑', days: 14 },
  { id: 'crowded', label: 'Very crowded', icon: '👥', days: 1 },
  { id: 'other', label: 'Something else', icon: '⚠️', days: 7 },
];
export const kindOf = (id) => CONDITION_KINDS.find((k) => k.id === id) ?? CONDITION_KINDS.at(-1);

// Clearly labelled sample reports, so the feature has something to show in the demo.
const SAMPLE_CONDITIONS = {
  vancouver: [
    { id: 's-van-1', sample: true, city: 'vancouver', trailId: 'spanishclimb', kind: 'construction', note: 'Sample report: shoulder narrowed by road works near the top of the hill.', pos: [49.27142, -123.25048], at: ago(3), by: 'Grace', confirms: 4 },
    { id: 's-van-2', sample: true, city: 'vancouver', trailId: 'pacificspirit', kind: 'flooding', note: 'Sample report: deep puddles on the trail after the rain.', pos: [49.25614, -123.22574], at: ago(1), by: 'Dev', confirms: 2 },
  ],
  singapore: [
    { id: 's-sg-1', sample: true, city: 'singapore', trailId: 'eastcoast', kind: 'crowded', note: 'Sample report: very busy with cyclists on weekend mornings.', pos: [1.30515, 103.93068], at: ago(0.3), by: 'Aiko', confirms: 1 },
  ],
};

/** Reports that still matter: not cleared and younger than their kind's lifetime. */
export function activeConditions(list, cityId) {
  const legacy = Object.keys(localStorage).filter((k) => k.startsWith('detour:reports:')).flatMap((k) =>
    read(k.slice('detour:'.length), []).map((r, i) => ({ id: `legacy-${k}-${i}`, city: cityId, trailId: k.split(':')[2], kind: 'other', note: r.note, at: r.at, by: 'You' })));
  return [...(SAMPLE_CONDITIONS[cityId] ?? []), ...list, ...legacy]
    .filter((c) => c.city === cityId && !c.clearedAt && Date.now() - new Date(c.at) < kindOf(c.kind).days * DAY)
    .map((c) => ({ ...c, block: !!kindOf(c.kind).block }));
}

export const useConditions = () => useStored('conditions', []);

/** Active reports that sit on a planned route (within 150 m of it), with how far in they are. */
export function conditionsOnRoute(route, list, cityId) {
  return activeConditions(list, cityId).filter((c) => c.trailId === route.trail.id && c.pos)
    .map((c) => ({ ...c, near: nearestOnPath(route.path, route.cum, c.pos) })).filter((c) => c.near.d < 0.15)
    .map(({ near, ...c }) => ({ ...c, km: near.s }));
}

export function newCondition({ city, trailId, kind, note, pos, by }) {
  return { id: crypto.randomUUID(), city, trailId, kind, note: note.trim().slice(0, 140), pos, at: new Date().toISOString(), by: by ?? 'You', confirms: 0 };
}

// ---------------- Recommendations from runners

const SAMPLE_RECS = {
  vancouver: [
    { from: 'Hiro', runs: 48, trailId: 'ubccampus', destId: 'rainorshine', activity: 'run', distance: 4.2, difficulty: 'easy', note: 'Museums, the rose garden and the totem poles, then ice cream. My favourite recovery run.' },
    { from: 'Grace', runs: 31, trailId: 'seaside', destId: 'spanishbanks', activity: 'run', distance: 7.2, difficulty: 'moderate', note: 'Go an hour before sunset. Flat the whole way, and the light on the water is unreal.' },
    { from: 'Dev', runs: 22, trailId: 'pacificspirit', destId: null, activity: 'run', distance: 9, difficulty: 'moderate', note: 'Softer than pavement and quiet even on weekends. Bring a light in winter.' },
    { from: 'Luca', runs: 17, trailId: 'spanishclimb', destId: 'rosegarden', activity: 'run', distance: 3.5, difficulty: 'hard', note: 'Hill repeats with the best view on campus at the top.' },
  ],
  singapore: [
    { from: 'Aiko', runs: 40, trailId: 'southernridges', destId: 'faberpeak', activity: 'run', distance: 5, difficulty: 'hard', note: 'Up through the canopy walks to the top of Mount Faber. Start early to beat the heat.' },
    { from: 'Farid', runs: 26, trailId: 'eastcoast', destId: 'eclagoon', activity: 'ride', distance: 12, difficulty: 'easy', note: 'Easy sea-breeze ride that ends with satay.' },
  ],
};

export const useRecs = () => useStored('recs', []);

export function allRecs(list, cityId) {
  const samples = (SAMPLE_RECS[cityId] ?? []).map((r, i) => ({ ...r, id: `s-${cityId}-${i}`, city: cityId, to: 'community', sample: true, at: ago(i * 2 + 1) }));
  return [...list.filter((r) => r.city === cityId && r.to === 'community'), ...samples];
}

/** Frequent runners can recommend routes: 3+ completed routes, including this trail at least once. */
export const RECOMMEND_AFTER = 3;
export function canRecommend(history, trailName) {
  return { ok: history.length >= RECOMMEND_AFTER && history.some((h) => h.trail === trailName), runs: history.length, doneThis: history.some((h) => h.trail === trailName) };
}

export function newRec(route, { note, to, from, runs }) {
  return { ...favFrom(route), id: uid(), from, runs, note: note.trim().slice(0, 200), to, at: new Date().toISOString() };
}

/** Planner preferences for a favourite or a recommendation. */
export function prefsFor(item, base) {
  return { ...base, city: item.city, activity: item.activity, distance: item.distance, difficulty: null, trailId: item.trailId, destId: item.destId, destType: 'any', mode: item.destId ? 'destination' : 'explore', scenery: [] };
}

// ---------------- Challenges and points

const startOfWeek = () => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d; };

/** Points, badges, weekly challenges and a discovery streak, all worked out from what you've done. */
export function progressFor({ history, ratings, conditions, recs, city }) {
  const chrono = [...history].sort((a, b) => new Date(a.at) - new Date(b.at));
  const seenTrails = new Set();
  const seenPlaces = new Set();
  let points = 0;
  const firsts = [];
  for (const h of chrono) {
    points += 10;
    const newTrail = !seenTrails.has(h.trail);
    const newPlace = h.destId && !seenPlaces.has(h.destId);
    if (newTrail) points += 25;
    if (newPlace) points += 15;
    if (newTrail || newPlace) firsts.push(h);
    seenTrails.add(h.trail);
    if (h.destId) seenPlaces.add(h.destId);
  }
  // Shared reports include other runners'; only your own earn points.
  const mine = conditions.filter((c) => !c.sample && c.mine !== false);
  const myRecs = recs.filter((r) => !r.sample);
  points += ratings.length * 5 + mine.length * 10 + myRecs.length * 20;

  // Discovery streak: weeks in a row (ending this week or last) with a new trail or place.
  const wk = (d) => Math.floor((new Date(d) - new Date(2024, 0, 1)) / (7 * DAY));
  const weeks = new Set(firsts.map((h) => wk(h.at)));
  let streak = 0;
  for (let w = wk(Date.now()) - (weeks.has(wk(Date.now())) ? 0 : 1); weeks.has(w); w--) streak++;

  const since = startOfWeek();
  const week = chrono.filter((h) => new Date(h.at) >= since);
  const before = chrono.filter((h) => new Date(h.at) < since);
  const knownTrails = new Set(before.map((h) => h.trail));
  const knownPlaces = new Set(before.map((h) => h.destId).filter(Boolean));
  const types = (t) => new Set(history.map((h) => city.businesses.find((b) => b.id === h.destId)).filter((b) => b?.type === t).map((b) => b.id)).size;
  const cityTrails = city.trails.map((t) => t.name);
  const ranTrails = cityTrails.filter((n) => seenTrails.has(n)).length;
  const untried = city.trails.filter((t) => !seenTrails.has(t.name));

  const weekly = [
    { id: 'w-trail', title: 'Run a trail you haven’t tried', pts: 50, have: week.filter((h) => !knownTrails.has(h.trail)).length, need: 1, suggest: untried[0] },
    { id: 'w-place', title: 'Finish somewhere new', pts: 30, have: new Set(week.filter((h) => h.destId && !knownPlaces.has(h.destId)).map((h) => h.destId)).size, need: 1 },
    { id: 'w-mix', title: 'Run 3 different trails this week', pts: 60, have: new Set(week.map((h) => h.trail)).size, need: 3 },
  ];
  const badges = [
    { id: 'explorer', title: `${city.name} explorer`, hint: 'Run every trail in the city', have: ranTrails, need: cityTrails.length },
    { id: 'museums', title: 'Museum hopper', hint: 'Finish at 3 different museums or galleries', have: types('gallery'), need: 3 },
    { id: 'scoops', title: 'Scoop squad', hint: 'Finish at 2 ice cream shops', have: types('icecream'), need: 2, only: city.destTypes.includes('icecream') },
    { id: 'gardens', title: 'Green thumb', hint: 'Finish at 3 parks or gardens', have: types('park'), need: 3, only: city.destTypes.includes('park') },
    { id: 'critic', title: 'Route critic', hint: 'Rate 5 routes', have: ratings.length, need: 5 },
    { id: 'scout', title: 'Trail scout', hint: 'Report a route condition', have: mine.length, need: 1 },
    { id: 'tastemaker', title: 'Tastemaker', hint: 'Recommend a route to others', have: myRecs.length, need: 1 },
  ].filter((b) => b.only !== false).map((b) => ({ ...b, done: b.have >= b.need }));
  return { points, streak, weekly: weekly.map((c) => ({ ...c, done: c.have >= c.need })), badges, untried };
}

/** Everything the planner needs from the runner's own data. */
export function plannerContext(cityId) {
  const session = read('session', {}) ?? {};
  const history = read('history', []);
  return {
    taste: tasteFrom(read('routeRatings', [])),
    conditions: activeConditions(read('conditions', []), cityId),
    seen: { trails: [...new Set(history.map((h) => h.trail))], places: [...new Set(history.map((h) => h.destId).filter(Boolean))] },
    profileInterests: session.interests ?? [],
  };
}

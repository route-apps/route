import { getCity } from './data.js';
import { densify, cumulative, nearestOnPath, slicePath, pointAt, hav } from './geo.js';
import { segmentProfile } from './elevation.js';
import SNAPPED from './snapped.json' with { type: 'json' };
import { interestTargets } from './community.js';
import { classify, levelIndex, paceFor, timeRange } from './difficulty.js';
import { withWishlist } from './wishlist.js';

// Real path geometry (snapped with scripts/snap-trails.mjs); falls back to the hand-drawn waypoints.
function geometry(t, join) {
  if (SNAPPED[t.id]) return SNAPPED[t.id];
  if (join[t.id]) return join[t.id].flatMap((id, i) => (SNAPPED[id] ?? []).slice(i ? 1 : 0));
  return t.pts;
}


// Densify once per city; also build reversed versions so a trail can be run either way.
const trackCache = new Map();
function tracksFor(city) {
  if (trackCache.has(city.id)) return trackCache.get(city.id);
  const tracks = city.trails.flatMap((t) => {
    const geo = geometry(t, city.join);
    const fwd = densify(geo.length > 1 ? geo : t.pts);
    // Clue distances were written against the hand-drawn line; rescale to the real path.
    const scale = cumulative(fwd).at(-1) / cumulative(t.pts).at(-1);
    t = { ...t, clues: t.clues.map((c) => ({ ...c, km: +(c.km * scale).toFixed(2) })) };
    const rev = [...fwd].reverse();
    return [
      { trail: t, pts: fwd, cum: cumulative(fwd), reversed: false },
      { trail: t, pts: rev, cum: cumulative(rev), reversed: true },
    ];
  });
  trackCache.set(city.id, tracks);
  return tracks;
}

/** Forward geometry of every trail in a city, for fetching elevation. */
export const trailGeometries = (cityId) => tracksFor(getCity(cityId)).filter((t) => !t.reversed).map((t) => ({ id: t.trail.id, pts: t.pts }));

/** How far a point is from the nearest trail in a city (km), and which trail. */
export function nearestTrail(cityId, pos) {
  let best = { km: Infinity, trail: null };
  for (const tr of tracksFor(getCity(cityId))) {
    if (tr.reversed) continue;
    const near = nearestOnPath(tr.pts, tr.cum, pos);
    if (near.d < best.km) best = { km: near.d, trail: tr.trail };
  }
  return best;
}

/** How far off a trail a destination may be (km). */
export const REACH_KM = 0.45;

/** The stretch of a path between distances a and b (km). */
function subPath(pts, cum, a, b) {
  const out = [pointAt(pts, cum, a)];
  for (let i = 0; i < pts.length; i++) if (cum[i] > a && cum[i] < b) out.push(pts[i]);
  out.push(pointAt(pts, cum, b));
  return out;
}

const TYPE_WORD = { cafe: 'café', bakery: 'bakery', restaurant: 'restaurant', bar: 'bar', market: 'market', hawker: 'hawker centre', gallery: 'gallery or museum', viewpoint: 'viewpoint', landmark: 'landmark', icecream: 'ice cream', park: 'park or garden', activity: 'activity' };


// How far from you a route may start, for each start choice (km).
export const startRadius = (prefs) => (prefs.start === 'here' ? 0.6 : prefs.start === 'within' ? prefs.startWithinKm ?? 3 : Infinity);

const nowDay = () => new Date().getDay();
// Opening hours: either a weekly table (`hours`: 7 days from Sunday, each a list of [open, close] spans,
// empty when closed) or one daily span (`open`/`close`, with `closedDays`). Hours past 24 run after midnight.
const spansOn = (b, day) => (b.hours ? b.hours[day] ?? [] : (b.closedDays ?? []).includes(day) ? [] : [[b.open, b.close]]);
const unknownHours = (b) => !b.hours && b.open == null;
export const openOn = (b, hour, day = nowDay()) => unknownHours(b) || spansOn(b, day).some(([o, c]) => hour >= o && hour < c);
const hoursText = (b, day = nowDay()) => {
  if (b.wish) return 'Hours not checked: look before you go';
  if (unknownHours(b)) return b.hoursNote ?? (b.type === 'hawker' ? 'Hours vary by stall' : 'Hours vary: check before you go');
  const spans = spansOn(b, day);
  if (!spans.length) return b.hours ? 'Closed today' : `Closed ${DAYS[day]}`;
  const t = spans.map(([o, c]) => `${fmtH(o)}–${fmtH(c)}`).join(', ');
  return b.hours ? `Open today ${t}` : `Open ${t}${b.closedDays?.length ? `, closed ${b.closedDays.map((d) => DAYS[d]).join(', ')}` : ''}`;
};
/** When a place first opens today (hour), or null if unknown or closed. */
export const opensToday = (b, day = nowDay()) => (unknownHours(b) ? null : spansOn(b, day)[0]?.[0] ?? null);
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const fmtH = (h) => { const hh = Math.floor(h % 24); const mm = Math.round((h % 1) * 60); return `${hh}:${String(mm).padStart(2, '0')}`; };
export { hoursText };

export const SPONSOR_RULES = [
  'Within 450 m of the route',
  'Open when you arrive',
  'Rated 4.3 or higher',
  'Bike parking for rides',
  'Room for your whole group',
];

/** Check a business against the quality bar. Sponsored places must pass every rule. */
export function eligibility(b, { activity, groupSize, arriveHour, offRouteKm }) {
  const checks = [
    { label: 'Close to the route', ok: offRouteKm <= 0.45, detail: `${Math.round(offRouteKm * 1000)} m off route` },
    { label: 'Open when you arrive', ok: openOn(b, arriveHour), detail: hoursText(b) },
  ];
  // Real places are organic picks: we only check what we know about them.
  if (!b.real) {
    checks.push(
      { label: 'Strong ratings', ok: b.rating >= 4.3, detail: `${b.rating} ★` },
      { label: activity === 'ride' ? 'Bike parking' : 'Runner friendly', ok: activity === 'ride' ? b.bike : true, detail: b.bike ? 'Bike parking on site' : 'No bike parking' },
      { label: 'Fits your group', ok: b.capacity >= groupSize, detail: `Seats ${b.capacity}` },
    );
  }
  return { ok: checks.every((c) => c.ok), checks };
}

/** Minutes per km for your chosen pace (the middle of a range, e.g. for run/walk). */
export const speedFor = (prefs) => paceFor(prefs).mid;

/**
 * Pick the best route. Ranking uses only fit (distance, scenery, difficulty, detour).
 * Sponsorship never improves a route's score; it only matters for labelling.
 */
/**
 * Pick the best route. Ranking uses only fit (distance, scenery, difficulty, detour).
 * Sponsorship never improves a route's score; it only matters for labelling.
 * `origin` ([lat, lng]) lets a route start where you are, or within a set distance of you.
 */
/**
 * `ctx` carries the runner's own signals: ratings (taste), reported route conditions, the trails and places
 * they've already done (seen), and interests. They nudge the ranking; a blocking report (construction, closure)
 * pushes a route well down the list.
 */
export function planRoute(prefs, seed = 0, origin = null, ctx = {}) {
  // Places you saved to your wishlist join the city's places as organic destinations.
  const city = withWishlist(getCity(prefs.city));
  const { activity, distance, difficulty, scenery, destType, groupSize, startHour } = prefs;
  const pace = speedFor(prefs);
  // Difficulty is a target level; routes above it are pushed well down, below it a little.
  const wantLevel = difficulty ? levelIndex(difficulty) : null;
  const wantDest = prefs.mode !== 'explore';
  const radius = origin ? startRadius(prefs) : Infinity;
  const candidates = [];
  const taste = ctx.taste ?? { trails: {}, places: {} };
  const seen = ctx.seen ?? { trails: [], places: [] };
  const want = interestTargets(prefs.interests ?? ctx.profileInterests ?? []);
  const remix = prefs.remix ?? null;

  for (const tr of tracksFor(city)) {
    if (prefs.trailId && tr.trail.id !== prefs.trailId) continue;
    const total = tr.cum[tr.cum.length - 1];
    // Where on this trail the route begins: its start, or the point nearest to you.
    let s0 = 0;
    let toStart = origin ? hav(origin, tr.pts[0]) : null;
    if (origin && radius !== Infinity) {
      const near = nearestOnPath(tr.pts, tr.cum, origin, total - 1);
      if (near.d > radius) continue;
      s0 = near.s;
      toStart = near.d;
    }
    const sceneryHits = scenery.filter((x) => tr.trail.scenery.includes(x)).length
      + want.scenery.filter((x) => !scenery.includes(x) && tr.trail.scenery.includes(x)).length * 0.5;
    // Reported conditions on this trail, placed along it.
    const conds = (ctx.conditions ?? []).filter((c) => c.trailId === tr.trail.id && c.pos)
      .map((c) => ({ c, near: nearestOnPath(tr.pts, tr.cum, c.pos) })).filter((x) => x.near.d < 0.15);
    const condPen = (a, b) => conds.reduce((n, x) => n + (x.near.s >= a - 0.1 && x.near.s <= b + 0.1 ? (x.c.block ? 5 : 0.7) : 0), 0);
    // Your ratings of this trail, and whether you asked for somewhere new.
    const trailTaste = taste.trails[tr.trail.id] != null ? -(taste.trails[tr.trail.id] - 3) * 0.6 : 0;
    const novelty = prefs.preferNew && seen.trails.includes(tr.trail.name) ? 1.5 : 0;
    const personal = (a, b) => condPen(a, b) + trailTaste + novelty;

    // Score a candidate stretch [s0, s1] on difficulty (distance, climbing, surface), using real heights when we have them.
    const terrain = (s1, len = s1 - s0) => {
      const prof = segmentProfile(tr.trail.id, total, s0, s1, tr.reversed);
      const gain = prof ? prof.gain : len * tr.trail.gainPerKm;
      const lvl = classify({ distance: len, gain, profile: prof, trail: tr.trail, activity }).level;
      let pen = -sceneryHits * 0.6;
      if (wantLevel != null) pen += lvl > wantLevel ? 6 * (lvl - wantLevel) : (wantLevel - lvl) * 2;
      return { pen, prof };
    };

    if (!wantDest) {
      const s1 = Math.min(s0 + distance, total);
      const err = Math.abs(s1 - s0 - distance) / distance;
      const t = terrain(s1);
      candidates.push({ tr, s0, s: s1, len: s1 - s0, dest: null, offKm: 0, toStart, score: t.pen + err * 6 + (toStart ?? 0) * 0.3 + personal(s0, s1) });
      continue;
    }

    for (const b of city.businesses) {
      if (prefs.destId ? b.id !== prefs.destId : destType === 'wishlist' ? !b.wished : destType !== 'any' && destType !== 'none' && b.type !== destType) continue;
      if (b.trails && !b.trails.includes(tr.trail.id)) continue; // e.g. a beach at the bottom of a cliff
      if (remix && b.id === remix.excludeDestId) continue;
      const near = nearestOnPath(tr.pts, tr.cum, b.pos);
      if (near.d > 0.45 || near.s < s0 + 0.8) continue;
      const len = near.s - s0 + near.d;
      const arriveHour = startHour + (len * pace) / 60;
      const elig = eligibility(b, { activity, groupSize, arriveHour, offRouteKm: near.d });
      // Organic places only need to be open and reachable; sponsored ones must pass everything.
      const okay = b.tier === 'organic' ? elig.checks[1].ok && elig.checks[0].ok : elig.ok;
      if (!okay) continue;
      const err = Math.abs(len - distance) / distance;
      const t = terrain(near.s, len);
      const ratingBonus = b.rating ? (b.rating - 4) * 0.4 : 0;
      // Personal nudges: places you rated, places that match your interests, and something new for a remix.
      const placeTaste = taste.places[b.id] != null ? -(taste.places[b.id] - 3) * 0.5 : 0;
      const interest = destType === 'any' && want.types.includes(b.type) ? -0.6 : 0;
      const fresh = (remix || prefs.preferNew) && seen.places.includes(b.id) ? 2 : 0;
      const unsure = !b.wish && unknownHours(b) ? 0.4 : 0; // can't confirm it's open: prefer places with known hours
      // A place you saved yourself is a mild plus, the same whether it's organic or sponsored.
      const wishBonus = b.wished ? 0.8 : 0;
      candidates.push({ tr, s0, s: near.s, len, dest: b, offKm: near.d, elig, toStart, score: t.pen + err * 6 + near.d * 2 - ratingBonus + (toStart ?? 0) * 0.3 + personal(s0, near.s) + placeTaste + interest + fresh + unsure - wishBonus });
    }
  }

  if (!candidates.length) return null;
  // Distance is a promise, not a preference: only offer routes within 25% (or 0.8 km) of what was asked.
  // If nothing fits, show the closest one and say so, rather than quietly doubling someone's run.
  const tol = Math.max(distance * 0.25, 0.8);
  const fits = candidates.filter((c) => Math.abs(c.len - distance) <= tol);
  let pool = fits;
  let distanceNote = null;
  if (!fits.length) {
    const gap = (c) => Math.abs(c.len - distance);
    const best = Math.min(...candidates.map(gap));
    pool = candidates.filter((c) => gap(c) <= best + 0.5);
    const what = wantDest && destType !== 'any' ? `${TYPE_WORD[destType] ?? 'place'} ` : '';
    distanceNote = `No ${what}route here is close to ${distance} km, so this is the closest match.`;
  }
  pool.sort((a, b) => a.score - b.score);
  const pick = pool[seed % Math.min(pool.length, 4)];
  const r = buildRoute(pick, { ...prefs, city: city.id }, pace, pool.length, city, origin);
  if (r) {
    r.distanceNote = distanceNote;
    r.remix = remix?.from ?? null;
    // Reports that sit on this exact route, with where they are.
    r.conditions = (ctx.conditions ?? []).filter((c) => c.trailId === r.trail.id && c.pos)
      .map((c) => ({ ...c, km: nearestOnPath(r.path, r.cum, c.pos) })).filter((c) => c.km.d < 0.15).map((c) => ({ ...c, km: c.km.s }));
    r.trailReports = (ctx.conditions ?? []).filter((c) => c.trailId === r.trail.id);
    for (const st of r.stops) st.isNew = !!ctx.seen && !seen.places.includes(st.business.id);
    r.destIsNew = !!(ctx.seen && r.dest && !seen.places.includes(r.dest.id));
  }
  return r;
}

function buildRoute(c, prefs, pace, considered, city, origin) {
  const { tr, s, dest, s0 = 0 } = c;
  let path = s0 > 0 ? subPath(tr.pts, tr.cum, s0, s) : slicePath(tr.pts, tr.cum, s);
  if (dest) path = [...path, ...densify([path[path.length - 1], dest.pos]).slice(1)];
  const cum = cumulative(path);
  const distance = cum[cum.length - 1];

  // Stops along the way (not the destination), at least 600 m in and 600 m before the end.
  const stops = [];
  for (const b of city.businesses) {
    if (dest && b.id === dest.id) continue;
    if (b.trails && !b.trails.includes(tr.trail.id)) continue;
    const near = nearestOnPath(path, cum, b.pos);
    if (near.d > 0.3 || near.s < 0.6 || near.s > distance - 0.6) continue;
    const arriveHour = prefs.startHour + (near.s * pace) / 60;
    const elig = eligibility(b, { activity: prefs.activity, groupSize: prefs.groupSize, arriveHour, offRouteKm: near.d });
    if (b.tier !== 'organic' && !elig.ok) continue;
    if (b.tier === 'organic' && !elig.checks[1].ok) continue;
    stops.push({ business: b, at: near.s, offKm: near.d, elig });
  }
  stops.sort((a, b) => a.at - b.at);
  if (stops.length > 4) stops.splice(0, stops.length, ...[0, 1, 2, 3].map((k) => stops[Math.round((k * (stops.length - 1)) / 3)]));

  const total = tr.cum[tr.cum.length - 1];
  const profile = segmentProfile(tr.trail.id, total, s0, s, tr.reversed);
  const gain = profile ? profile.gain : Math.round(distance * tr.trail.gainPerKm);
  const minutes = distance * pace;
  const level = classify({ distance, gain, profile, trail: tr.trail, activity: prefs.activity });
  const time = timeRange({ distance, gain, terrain: tr.trail.terrain }, paceFor(prefs));
  const kcalPerKm = prefs.activity === 'ride' ? 28 : 62;

  const clues = tr.trail.clues
    .map((cl) => ({ ...cl, km: (tr.reversed ? Math.max(0.3, tr.cum[tr.cum.length - 1] - cl.km) : cl.km) - s0 }))
    .filter((cl) => cl.km > 0.2 && cl.km < distance - 0.2)
    .sort((a, b) => a.km - b.km);

  let group = null;
  if (prefs.mode === 'social') {
    const target = prefs.activity === 'ride' ? null : pace;
    const pool = [...city.members].sort((a, b) => Math.abs(a.pace - (target ?? 6)) - Math.abs(b.pace - (target ?? 6)));
    group = pool.slice(0, Math.max(2, prefs.groupSize - 1));
  }

  return {
    id: `${tr.trail.id}-${tr.reversed ? 'r' : 'f'}-${dest?.id ?? 'free'}-${Math.round(s0 * 10)}-${Math.round(distance * 10)}`,
    profile,
    origin,
    toStart: c.toStart,
    trail: tr.trail,
    reversed: tr.reversed,
    path,
    cum,
    distance,
    minutes,
    time,
    level,
    paceLabel: paceFor(prefs).label,
    gainEstimated: !profile,
    pace,
    gain,
    kcal: Math.round(distance * kcalPerKm),
    dest,
    destElig: c.elig,
    stops,
    clues,
    group,
    considered,
    wishPick: Boolean(dest?.wished),
    prefs,
    endPoint: path[path.length - 1],
    crowFlyKm: hav(path[0], path[path.length - 1]),
  };
}

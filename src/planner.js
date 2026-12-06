import { getCity } from './data.js';
import { densify, cumulative, nearestOnPath, slicePath, pointAt, hav } from './geo.js';
import { segmentProfile } from './elevation.js';
import SNAPPED from './snapped.json' with { type: 'json' };
import { read } from './store.js';
import { activeReports, blocksPath, placeOnPath } from './conditions.js';
import { tastePenalty } from './routeRatings.js';
import { withWishlist } from './wishlist.js';

// Real path geometry (snapped with scripts/snap-trails.mjs); falls back to the hand-drawn waypoints.
function geometry(t, join) {
  if (SNAPPED[t.id]) return SNAPPED[t.id];
  if (join[t.id]) return join[t.id].flatMap((id, i) => (SNAPPED[id] ?? []).slice(i ? 1 : 0));
  return t.pts;
}

const DIFF_GAIN = { easy: 4, moderate: 9, hard: 16 };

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

// Steepest grade allowed (percent) for each steepness choice.
export const STEEPNESS = { flat: 4, rolling: 8, any: Infinity };

// How far from you a route may start, for each start choice (km).
export const startRadius = (prefs) => (prefs.start === 'here' ? 0.6 : prefs.start === 'within' ? prefs.startWithinKm ?? 3 : Infinity);

const nowDay = () => new Date().getDay();
const openOn = (b, hour, day = nowDay()) =>
  b.open == null || (!(b.closedDays ?? []).includes(day) && hour >= b.open && hour < b.close);
const hoursText = (b) => (b.wish ? 'Hours not checked: look before you go' : b.open == null ? 'Hours vary by stall' : `Open ${fmtH(b.open)}–${fmtH(b.close)}${b.closedDays?.length ? `, closed ${b.closedDays.map((d) => DAYS[d]).join(', ')}` : ''}`);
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

export function speedFor(activity, difficulty) {
  // minutes per km
  if (activity === 'ride') return { easy: 60 / 16, moderate: 60 / 20, hard: 60 / 25 }[difficulty];
  return { easy: 6.6, moderate: 6.0, hard: 5.3 }[difficulty];
}

/**
 * Pick the best route. Ranking uses fit (distance, scenery, difficulty, steepness, detour), your own
 * route ratings, and community reports of construction or closures on the way.
 * Sponsorship never improves a route's score; it only matters for labelling.
 * `origin` ([lat, lng]) lets a route start where you are, or within a set distance of you.
 */
export function planRoute(prefs, seed = 0, origin = null) {
  // Places you saved to your wishlist join the city's places as organic destinations.
  const city = withWishlist(getCity(prefs.city));
  const { activity, distance, difficulty, scenery, destType, groupSize, startHour } = prefs;
  const pace = speedFor(activity, difficulty);
  const wantDest = prefs.mode !== 'explore';
  const maxGrade = STEEPNESS[prefs.steepness ?? 'any'] ?? Infinity;
  const radius = origin ? startRadius(prefs) : Infinity;
  const candidates = [];
  const ratings = read('routeRatings', {});
  const blockingByTrail = new Map();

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
    const sceneryHits = scenery.filter((x) => tr.trail.scenery.includes(x)).length;
    if (!blockingByTrail.has(tr.trail.id)) blockingByTrail.set(tr.trail.id, activeReports(tr.trail.id).filter(blocksPath));
    const blocking = blockingByTrail.get(tr.trail.id);
    // Construction or a closure on this stretch: strongly avoid, but still offer it if nothing else fits.
    const blockedOn = (s1) => blocking.filter((r) => !r.pos || placeOnPath(r, tr.pts, tr.cum, s0, s1) != null).length;

    // Score a candidate stretch [s0, s1] on difficulty and steepness, using real heights when we have them.
    const terrain = (s1) => {
      const prof = segmentProfile(tr.trail.id, total, s0, s1, tr.reversed);
      const gainPerKm = prof ? prof.gain / Math.max(0.5, s1 - s0) : tr.trail.gainPerKm;
      const steep = prof ? Math.abs(prof.maxGrade) : null;
      let pen = Math.abs(gainPerKm - DIFF_GAIN[difficulty]) / 8 - sceneryHits * 0.6;
      if (steep != null && steep > maxGrade) pen += 3 + (steep - maxGrade) * 0.6; // strongly avoid, but don't hide everything
      return { pen, prof };
    };

    if (!wantDest) {
      const s1 = Math.min(s0 + distance, total);
      const err = Math.abs(s1 - s0 - distance) / distance;
      const t = terrain(s1);
      const taste = tastePenalty(tr.trail.id, null, ratings);
      candidates.push({ tr, s0, s: s1, dest: null, offKm: 0, toStart, taste, score: t.pen + err * 6 + (toStart ?? 0) * 0.3 + taste + blockedOn(s1) * 4 });
      continue;
    }

    for (const b of city.businesses) {
      if (prefs.destId ? b.id !== prefs.destId : destType === 'wishlist' ? !b.wished : destType !== 'any' && destType !== 'none' && b.type !== destType) continue;
      const near = nearestOnPath(tr.pts, tr.cum, b.pos);
      if (near.d > 0.45 || near.s < s0 + 0.8) continue;
      const len = near.s - s0 + near.d;
      const arriveHour = startHour + (len * pace) / 60;
      const elig = eligibility(b, { activity, groupSize, arriveHour, offRouteKm: near.d });
      // Organic places only need to be open and reachable; sponsored ones must pass everything.
      const okay = b.tier === 'organic' ? elig.checks[1].ok && elig.checks[0].ok : elig.ok;
      if (!okay) continue;
      const err = Math.abs(len - distance) / distance;
      const t = terrain(near.s);
      const ratingBonus = b.rating ? (b.rating - 4) * 0.4 : 0;
      const taste = tastePenalty(tr.trail.id, b.id, ratings);
      // A place you saved yourself is a mild plus, the same whether it's organic or sponsored.
      const wishBonus = b.wished ? 0.8 : 0;
      candidates.push({ tr, s0, s: near.s, dest: b, offKm: near.d, elig, toStart, taste, score: t.pen + err * 6 + near.d * 2 - ratingBonus - wishBonus + (toStart ?? 0) * 0.3 + taste + blockedOn(near.s) * 4 });
    }
  }

  if (!candidates.length) return null;
  candidates.sort((a, b) => a.score - b.score);
  const pick = candidates[seed % Math.min(candidates.length, 4)];
  return buildRoute(pick, { ...prefs, city: city.id }, pace, candidates.length, city, origin);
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
    pace,
    gain,
    kcal: Math.round(distance * kcalPerKm),
    dest,
    destElig: c.elig,
    stops,
    clues,
    group,
    considered,
    tasteBoosted: (c.taste ?? 0) < 0,
    wishPick: Boolean(dest?.wished),
    prefs,
    endPoint: path[path.length - 1],
    crowFlyKm: hav(path[0], path[path.length - 1]),
  };
}

import { getCity } from './data.js';
import { densify, cumulative, nearestOnPath, slicePath, hav } from './geo.js';
import SNAPPED from './snapped.json' with { type: 'json' };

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
    { label: 'Open when you arrive', ok: arriveHour >= b.open && arriveHour < b.close, detail: `Open ${b.open}:00–${b.close}:00` },
    { label: 'Strong ratings', ok: b.rating >= 4.3, detail: `${b.rating} ★` },
    { label: activity === 'ride' ? 'Bike parking' : 'Runner friendly', ok: activity === 'ride' ? b.bike : true, detail: b.bike ? 'Bike parking on site' : 'No bike parking' },
    { label: 'Fits your group', ok: b.capacity >= groupSize, detail: `Seats ${b.capacity}` },
  ];
  return { ok: checks.every((c) => c.ok), checks };
}

export function speedFor(activity, difficulty) {
  // minutes per km
  if (activity === 'ride') return { easy: 60 / 16, moderate: 60 / 20, hard: 60 / 25 }[difficulty];
  return { easy: 6.6, moderate: 6.0, hard: 5.3 }[difficulty];
}

/**
 * Pick the best route. Ranking uses only fit (distance, scenery, difficulty, detour).
 * Sponsorship never improves a route's score; it only matters for labelling.
 */
export function planRoute(prefs, seed = 0) {
  const city = getCity(prefs.city);
  const { activity, distance, difficulty, scenery, destType, groupSize, startHour } = prefs;
  const pace = speedFor(activity, difficulty);
  const wantDest = prefs.mode !== 'explore';
  const candidates = [];

  for (const tr of tracksFor(city)) {
    if (prefs.trailId && tr.trail.id !== prefs.trailId) continue;
    const total = tr.cum[tr.cum.length - 1];
    const sceneryHits = scenery.filter((s) => tr.trail.scenery.includes(s)).length;
    const diffPenalty = Math.abs(tr.trail.gainPerKm - DIFF_GAIN[difficulty]) / 8;
    const base = diffPenalty - sceneryHits * 0.6;

    if (!wantDest) {
      const s = Math.min(distance, total);
      const err = Math.abs(s - distance) / distance;
      candidates.push({ tr, s, dest: null, offKm: 0, score: base + err * 6 });
      continue;
    }

    for (const b of city.businesses) {
      if (prefs.destId ? b.id !== prefs.destId : destType !== 'any' && destType !== 'none' && b.type !== destType) continue;
      const near = nearestOnPath(tr.pts, tr.cum, b.pos);
      if (near.d > 0.45 || near.s < 0.8) continue;
      const len = near.s + near.d;
      const arriveHour = startHour + (len * pace) / 60;
      const elig = eligibility(b, { activity, groupSize, arriveHour, offRouteKm: near.d });
      // Organic places only need to be open and reachable; sponsored ones must pass everything.
      const okay = b.tier === 'organic' ? elig.checks[1].ok && elig.checks[0].ok : elig.ok;
      if (!okay) continue;
      const err = Math.abs(len - distance) / distance;
      candidates.push({ tr, s: near.s, dest: b, offKm: near.d, elig, score: base + err * 6 + near.d * 2 - (b.rating - 4) * 0.4 });
    }
  }

  if (!candidates.length) return null;
  candidates.sort((a, b) => a.score - b.score);
  const pick = candidates[seed % Math.min(candidates.length, 4)];
  return buildRoute(pick, { ...prefs, city: city.id }, pace, candidates.length, city);
}

function buildRoute(c, prefs, pace, considered, city) {
  const { tr, s, dest } = c;
  let path = slicePath(tr.pts, tr.cum, s);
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

  const gain = Math.round(distance * tr.trail.gainPerKm);
  const minutes = distance * pace;
  const kcalPerKm = prefs.activity === 'ride' ? 28 : 62;

  const clues = tr.trail.clues
    .map((cl) => ({ ...cl, km: tr.reversed ? Math.max(0.3, tr.cum[tr.cum.length - 1] - cl.km) : cl.km }))
    .filter((cl) => cl.km < distance - 0.2)
    .sort((a, b) => a.km - b.km);

  let group = null;
  if (prefs.mode === 'social') {
    const target = prefs.activity === 'ride' ? null : pace;
    const pool = [...city.members].sort((a, b) => Math.abs(a.pace - (target ?? 6)) - Math.abs(b.pace - (target ?? 6)));
    group = pool.slice(0, Math.max(2, prefs.groupSize - 1));
  }

  return {
    id: `${tr.trail.id}-${tr.reversed ? 'r' : 'f'}-${dest?.id ?? 'free'}-${Math.round(distance * 10)}`,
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
    prefs,
    endPoint: path[path.length - 1],
    crowFlyKm: hav(path[0], path[path.length - 1]),
  };
}

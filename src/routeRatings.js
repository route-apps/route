// "Rate your route": after a run or ride you rate the route and say what you liked.
// Saved on this device as `routeRatings` ({ [run id]: { trailId, destId, stars, tags, at } }).
// The planner uses them to favour trails and places you rated well and to rank down ones you didn't.
import { read, useStored } from './store.js';

export const RATING_TAGS = [
  { id: 'scenery', label: 'Great scenery', good: true },
  { id: 'quiet', label: 'Quiet', good: true },
  { id: 'surface', label: 'Good surface', good: true },
  { id: 'destination', label: 'Loved the finish', good: true },
  { id: 'busy', label: 'Too busy' },
  { id: 'hilly', label: 'Too hilly' },
  { id: 'confusing', label: 'Hard to follow' },
];

const avg = (xs) => (xs.length ? xs.reduce((n, x) => n + x, 0) / xs.length : null);

/** Your average rating for a trail and for a destination, with how many ratings it's based on. */
export function tasteFor(all, trailId, destId) {
  const list = Object.values(all);
  const t = list.filter((r) => r.trailId === trailId).map((r) => r.stars);
  const d = destId ? list.filter((r) => r.destId === destId).map((r) => r.stars) : [];
  return { trail: avg(t), trailCount: t.length, dest: avg(d), destCount: d.length };
}

/**
 * Score adjustment for the planner (lower is better). A 5★ trail moves up about as much as
 * a good scenery match; a 1★ trail moves down further. Sponsorship plays no part.
 */
export function tastePenalty(trailId, destId, all = read('routeRatings', {})) {
  const t = tasteFor(all, trailId, destId);
  let pen = 0;
  if (t.trail != null) pen -= (t.trail - 3) * 0.5;
  if (t.dest != null) pen -= (t.dest - 3) * 0.35;
  return pen;
}

export function useRouteRating(runId) {
  const [all, setAll] = useStored('routeRatings', {});
  const save = (r) => setAll((prev) => ({ ...prev, [runId]: { ...r, at: new Date().toISOString() } }));
  return { mine: all[runId] ?? null, all, save };
}

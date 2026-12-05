// Community reports of route conditions: construction, closures, flooding and so on.
// Saved per trail (`reports:<trail id>`) on this device in the prototype. A report has an optional
// spot ([lat, lng]); reports without one apply to the whole trail. Reports expire on their own,
// and anyone can mark one cleared.
import { read, useStored } from './store.js';
import { nearestOnPath } from './geo.js';

export const CONDITION_TYPES = [
  { id: 'construction', label: 'Construction', days: 14, blocks: true },
  { id: 'closure', label: 'Path closed', days: 7, blocks: true },
  { id: 'flooding', label: 'Flooding', days: 3 },
  { id: 'surface', label: 'Damaged or slippery', days: 7 },
  { id: 'lighting', label: 'Poor lighting', days: 14 },
  { id: 'crowded', label: 'Very crowded', days: 1 },
  { id: 'other', label: 'Other', days: 3 },
];
const TYPE = Object.fromEntries(CONDITION_TYPES.map((t) => [t.id, t]));
export const conditionLabel = (type) => (TYPE[type] ?? TYPE.other).label;
export const blocksPath = (r) => !!TYPE[r.type]?.blocks;

const DAY = 86400000;
// Older reports were plain notes with no type or expiry.
const normalise = (r) => ({ type: 'other', ...r, id: r.id ?? r.at });
export const isActive = (r, now = Date.now()) =>
  !r.clearedAt && now - new Date(r.at).getTime() < (TYPE[r.type] ?? TYPE.other).days * DAY;

export function activeReports(trailId) {
  return read(`reports:${trailId}`, []).map(normalise).filter((r) => isActive(r));
}

/** Where a spot report sits on a path (km along it), or null if it is off this path. */
export function placeOnPath(r, pts, cum, minS = 0, maxS = Infinity) {
  if (!r.pos) return null;
  const near = nearestOnPath(pts, cum, r.pos, maxS);
  return near.d <= 0.06 && near.s >= minS ? near.s : null;
}

/** Active reports that affect a route: trail-wide ones, plus spots on this route's stretch. */
export function reportsOnRoute(route) {
  return activeReports(route.trail.id)
    .map((r) => ({ ...r, km: r.pos ? placeOnPath(r, route.path, route.cum) : null }))
    .filter((r) => !r.pos || r.km != null)
    .sort((a, b) => (a.km ?? -1) - (b.km ?? -1));
}

export function useReports(trailId) {
  const [all, setAll] = useStored(`reports:${trailId}`, []);
  const list = all.map(normalise);
  const add = ({ type, note = '', pos = null }) =>
    setAll((prev) => [{ id: `r${Date.now().toString(36)}`, type, note: note.trim().slice(0, 140), pos, at: new Date().toISOString() }, ...prev].slice(0, 30));
  const clear = (id) => setAll((prev) => prev.map(normalise).map((r) => (r.id === id ? { ...r, clearedAt: new Date().toISOString() } : r)));
  return { active: list.filter((r) => isActive(r)), add, clear };
}

const R = 6371;
const rad = (d) => (d * Math.PI) / 180;

export function hav(a, b) {
  const dLat = rad(b[0] - a[0]);
  const dLng = rad(b[1] - a[1]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

/** Add points so no segment is longer than stepKm. */
export function densify(pts, stepKm = 0.04) {
  const out = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    const n = Math.max(1, Math.ceil(hav(a, b) / stepKm));
    for (let k = 1; k <= n; k++) out.push(lerp(a, b, k / n));
  }
  return out;
}

export function cumulative(pts) {
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + hav(pts[i - 1], pts[i]));
  return cum;
}

/** Point at distance s along the path. */
export function pointAt(pts, cum, s) {
  if (s <= 0) return pts[0];
  const total = cum[cum.length - 1];
  if (s >= total) return pts[pts.length - 1];
  let i = 1;
  while (cum[i] < s) i++;
  const t = (s - cum[i - 1]) / (cum[i] - cum[i - 1] || 1);
  return lerp(pts[i - 1], pts[i], t);
}

/** The path from the start up to distance s. */
export function slicePath(pts, cum, s) {
  const out = [];
  for (let i = 0; i < pts.length && cum[i] < s; i++) out.push(pts[i]);
  out.push(pointAt(pts, cum, s));
  return out;
}

/** Nearest vertex on a (densified) path: off-route distance d and distance-along s. */
export function nearestOnPath(pts, cum, p, maxS = Infinity) {
  let best = { d: Infinity, s: 0, i: 0 };
  for (let i = 0; i < pts.length && cum[i] <= maxS; i++) {
    const d = hav(pts[i], p);
    if (d < best.d) best = { d, s: cum[i], i };
  }
  return best;
}

export const fmtKm = (km) => (km < 1 ? `${Math.round(km * 1000)} m` : `${km.toFixed(1)} km`);

export function fmtDuration(min) {
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  return h ? `${h} h ${String(m).padStart(2, '0')} min` : `${m} min`;
}

export function fmtPace(minPerKm) {
  const m = Math.floor(minPerKm);
  const s = Math.round((minPerKm - m) * 60);
  return `${m}:${String(s).padStart(2, '0')}/km`;
}

// Real terrain heights for each trail, from the Open-Meteo Elevation API
// (Copernicus DEM GLO-90, about 90 m resolution). One request of up to 100 points per trail,
// cached in this browser so it is only fetched once.
import { useEffect, useState } from 'react';
import { cumulative, pointAt } from './geo.js';

const API = 'https://api.open-meteo.com/v1/elevation';
const KEY = 'detour:elev:v1:';
const mem = new Map(); // trailId → { cum: km[], ele: m[] }
const listeners = new Set();

export const ELEVATION_CREDIT = 'Elevation: Copernicus DEM GLO-90 via Open-Meteo';

function cached(id) {
  if (mem.has(id)) return mem.get(id);
  try {
    const v = JSON.parse(localStorage.getItem(KEY + id) || 'null');
    if (v?.cum?.length) { mem.set(id, v); return v; }
  } catch { /* storage unavailable */ }
  return null;
}

/** Fetch heights for every trail that doesn't have them yet. Safe to call repeatedly. */
export async function loadElevation(tracks) {
  const todo = tracks.filter((t) => !cached(t.id));
  for (const t of todo) {
    const cum = cumulative(t.pts);
    const total = cum.at(-1);
    const n = Math.min(100, Math.max(12, Math.round(total / 0.08)));
    const at = Array.from({ length: n }, (_, i) => (total * i) / (n - 1));
    const pts = at.map((s) => pointAt(t.pts, cum, s));
    const q = new URLSearchParams({
      latitude: pts.map((p) => p[0].toFixed(5)).join(','),
      longitude: pts.map((p) => p[1].toFixed(5)).join(','),
    });
    try {
      const r = await fetch(`${API}?${q}`);
      if (!r.ok) continue;
      const { elevation } = await r.json();
      if (!Array.isArray(elevation) || elevation.length !== n) continue;
      const v = { cum: at.map((x) => +x.toFixed(3)), ele: elevation.map((e) => Math.round(e * 10) / 10) };
      mem.set(t.id, v);
      try { localStorage.setItem(KEY + t.id, JSON.stringify(v)); } catch { /* ignore */ }
    } catch { /* offline: planner falls back to its estimate */ }
  }
  if (todo.length) listeners.forEach((fn) => fn());
}

/** Re-render when new elevation data arrives. Returns how many trails have heights. */
export function useElevationVersion() {
  const [v, setV] = useState(0);
  useEffect(() => { const fn = () => setV((x) => x + 1); listeners.add(fn); return () => listeners.delete(fn); }, []);
  return v;
}

function heightAt(prof, s) {
  const { cum, ele } = prof;
  if (s <= 0) return ele[0];
  if (s >= cum.at(-1)) return ele.at(-1);
  let i = 1;
  while (cum[i] < s) i++;
  const t = (s - cum[i - 1]) / (cum[i] - cum[i - 1] || 1);
  return ele[i - 1] + (ele[i] - ele[i - 1]) * t;
}

/**
 * Elevation profile for the stretch [from, to] km of a trail, in the direction travelled.
 * Returns null when heights haven't loaded. Grades are measured over 200 m so single
 * noisy samples of the 90 m model don't produce false spikes.
 */
export function segmentProfile(trailId, trackTotal, from, to, reversed) {
  const prof = cached(trailId);
  if (!prof) return null;
  const len = Math.max(0.01, to - from);
  const step = 0.05;
  const n = Math.max(2, Math.round(len / step) + 1);
  const pts = [];
  for (let i = 0; i < n; i++) {
    const s = from + (len * i) / (n - 1);
    const fwd = reversed ? trackTotal - s : s;
    pts.push({ km: s - from, ele: heightAt(prof, (fwd / trackTotal) * prof.cum.at(-1)) });
  }
  let gain = 0;
  let loss = 0;
  for (let i = 1; i < pts.length; i++) {
    const d = pts[i].ele - pts[i - 1].ele;
    if (d > 0) gain += d; else loss -= d;
  }
  const win = Math.max(1, Math.round(0.2 / (len / (n - 1))));
  let maxGrade = 0;
  for (let i = win; i < pts.length; i++) {
    const g = ((pts[i].ele - pts[i - win].ele) / ((pts[i].km - pts[i - win].km) * 1000)) * 100;
    if (Math.abs(g) > Math.abs(maxGrade)) maxGrade = g;
  }
  const eles = pts.map((p) => p.ele);
  return {
    points: pts,
    gain: Math.round(gain),
    loss: Math.round(loss),
    maxGrade: Math.round(maxGrade * 10) / 10,
    low: Math.round(Math.min(...eles)),
    high: Math.round(Math.max(...eles)),
  };
}

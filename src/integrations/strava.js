// Strava: OAuth via our server functions (the client secret never reaches the browser),
// then the athlete's activity feed for km and pace on the You page.
import { read, write } from '../store.js';
import { beginRoundTrip, redirectUri } from './oauth.js';

export const STRAVA_CLIENT_ID = import.meta.env.VITE_STRAVA_CLIENT_ID || '';
export const stravaReady = () => Boolean(STRAVA_CLIENT_ID);

export function connectStrava() {
  const state = beginRoundTrip('strava');
  const q = new URLSearchParams({
    client_id: STRAVA_CLIENT_ID,
    redirect_uri: redirectUri(),
    response_type: 'code',
    approval_prompt: 'auto',
    scope: 'read,activity:read',
    state,
  });
  location.assign(`https://www.strava.com/oauth/authorize?${q}`);
}

async function post(path, body) {
  const r = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || `Request failed (${r.status})`);
  return j;
}

export async function finishStrava(code, scope) {
  if (!scope?.includes('activity:read')) throw new Error('RŌUTE needs permission to read your activities. Please allow it and try again.');
  const t = await post('/api/strava/token', { code });
  write('strava', { ...t, connectedAt: Date.now() });
  return t;
}

async function token() {
  const t = read('strava', null);
  if (!t) return null;
  if (t.expires_at * 1000 - Date.now() > 60_000) return t.access_token;
  const fresh = await post('/api/strava/refresh', { refresh_token: t.refresh_token });
  write('strava', { ...t, ...fresh });
  return fresh.access_token;
}

/** Activities from the last `days` days, newest first. */
export async function fetchStravaActivities(days = 120) {
  const access = await token();
  if (!access) throw new Error('Strava is not connected.');
  const after = Math.floor(Date.now() / 1000) - days * 86400;
  const out = [];
  for (let page = 1; page <= 3; page++) {
    const r = await fetch(`/api/strava/activities?after=${after}&page=${page}`, { headers: { Authorization: `Bearer ${access}` } });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || `Strava request failed (${r.status})`);
    out.push(...j);
    if (j.length < 100) break;
  }
  return out.map(normalise).filter(Boolean).sort((a, b) => b.at.localeCompare(a.at));
}

export const disconnectStrava = () => { write('strava', null); write('feed', null); };

const RUN = new Set(['Run', 'TrailRun', 'VirtualRun']);
const RIDE = new Set(['Ride', 'GravelRide', 'MountainBikeRide', 'EBikeRide', 'EMountainBikeRide', 'VirtualRide']);

/** Strava activity → the shape the You page uses (km, minutes). Other sports are skipped. */
export function normalise(a) {
  const activity = RUN.has(a.type) ? 'run' : RIDE.has(a.type) ? 'ride' : null;
  if (!activity || !a.distance) return null;
  return {
    id: `strava-${a.id}`, source: 'strava', name: a.name, activity, at: a.start,
    distance: a.distance / 1000, minutes: a.moving_time / 60, gain: a.elevation_gain ?? 0,
  };
}

/**
 * A clearly labelled sample feed for when Strava isn't set up yet, so the You page can be tried.
 * Deterministic, so the numbers don't jump between visits.
 */
export function sampleFeed() {
  let s = 42;
  const r = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
  const out = [];
  for (let d = 1; d <= 60; d++) {
    if (r() < 0.55) continue;
    const ride = r() < 0.3;
    const km = ride ? 18 + r() * 30 : 4 + r() * 9;
    const pace = ride ? 60 / (19 + r() * 7) : 5.2 + r() * 1.3; // min per km
    const at = new Date(Date.now() - d * 86400000 - r() * 36e6).toISOString();
    out.push({ id: `sample-${d}`, source: 'sample', name: ride ? 'Sample ride' : 'Sample run', activity: ride ? 'ride' : 'run', at, distance: km, minutes: km * pace, gain: Math.round(km * (3 + r() * 10)) });
  }
  return out;
}

/** Totals and paces for a list of activities (km and minutes). */
export function summarise(list) {
  const runs = list.filter((a) => a.activity === 'run');
  const rides = list.filter((a) => a.activity === 'ride');
  const sum = (xs, k) => xs.reduce((n, a) => n + a[k], 0);
  const avgPace = runs.length ? sum(runs, 'minutes') / sum(runs, 'distance') : null; // min/km over all runs
  const avgSpeed = rides.length ? sum(rides, 'distance') / (sum(rides, 'minutes') / 60) : null; // km/h
  const best = runs.filter((a) => a.distance >= 1).reduce((m, a) => (!m || a.minutes / a.distance < m.minutes / m.distance ? a : m), null);
  const longest = list.reduce((m, a) => (!m || a.distance > m.distance ? a : m), null);
  return { count: list.length, km: sum(list, 'distance'), runKm: sum(runs, 'distance'), rideKm: sum(rides, 'distance'), avgPace, avgSpeed, best, longest };
}

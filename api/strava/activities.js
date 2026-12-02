import { STRAVA, send } from './_util.js';

// GET ?after=<unix>&page=<n> with "Authorization: Bearer <access token>".
// Proxies the athlete's activity list and trims it to the fields the app uses.
export default async function handler(req, res) {
  if (req.method !== 'GET') return send(res, 405, { error: 'GET only' });
  const auth = req.headers.authorization || '';
  if (!/^Bearer \S+$/.test(auth)) return send(res, 401, { error: 'Missing token' });
  const url = new URL(req.url, 'http://x');
  const qs = new URLSearchParams({ per_page: '100', page: String(Math.max(1, Number(url.searchParams.get('page')) || 1)) });
  const after = Number(url.searchParams.get('after'));
  if (after > 0) qs.set('after', String(Math.floor(after)));
  const r = await fetch(`${STRAVA}/api/v3/athlete/activities?${qs}`, { headers: { Authorization: auth } });
  const body = await r.json().catch(() => []);
  if (!r.ok) return send(res, r.status, { error: body.message || 'Strava request failed' });
  return send(res, 200, body.map((a) => ({
    id: a.id,
    name: a.name,
    type: a.sport_type || a.type,
    start: a.start_date,
    distance: a.distance, // metres
    moving_time: a.moving_time, // seconds
    elevation_gain: a.total_elevation_gain,
  })));
}

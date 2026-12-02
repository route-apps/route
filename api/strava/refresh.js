import { STRAVA, creds, readJson, send, tokenFields } from './_util.js';

// POST { refresh_token } → a fresh access token (Strava access tokens last 6 hours).
export default async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'POST only' });
  const c = creds();
  if (!c) return send(res, 503, { error: 'Strava is not configured on the server.' });
  const { refresh_token } = await readJson(req);
  if (!refresh_token) return send(res, 400, { error: 'Missing refresh_token' });
  const r = await fetch(`${STRAVA}/oauth/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ client_id: c.id, client_secret: c.secret, refresh_token, grant_type: 'refresh_token' }),
  });
  const body = await r.json().catch(() => ({}));
  if (!r.ok) return send(res, r.status, { error: body.message || 'Could not refresh the Strava sign-in' });
  return send(res, 200, tokenFields(body));
}

import { STRAVA, creds, readJson, send, tokenFields } from './_util.js';

// POST { code } → exchanges a Strava authorization code for tokens.
export default async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'POST only' });
  const c = creds();
  if (!c) return send(res, 503, { error: 'Strava is not configured on the server (STRAVA_CLIENT_ID / STRAVA_CLIENT_SECRET).' });
  const { code } = await readJson(req);
  if (!code || typeof code !== 'string') return send(res, 400, { error: 'Missing code' });
  const r = await fetch(`${STRAVA}/oauth/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ client_id: c.id, client_secret: c.secret, code, grant_type: 'authorization_code' }),
  });
  const body = await r.json().catch(() => ({}));
  if (!r.ok) return send(res, r.status, { error: body.message || 'Strava rejected the sign-in', detail: body.errors });
  return send(res, 200, tokenFields(body));
}

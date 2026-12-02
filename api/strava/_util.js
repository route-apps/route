// Shared helpers for the Strava server functions. The client secret stays on the server.
export const STRAVA = 'https://www.strava.com';

export function creds() {
  const id = process.env.STRAVA_CLIENT_ID || process.env.VITE_STRAVA_CLIENT_ID;
  const secret = process.env.STRAVA_CLIENT_SECRET;
  return id && secret ? { id, secret } : null;
}

export async function readJson(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  const chunks = [];
  for await (const c of req) chunks.push(c);
  try { return JSON.parse(Buffer.concat(chunks).toString() || '{}'); } catch { return {}; }
}

export function send(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

/** Only pass back what the app needs from a token response. */
export const tokenFields = (t) => ({
  access_token: t.access_token,
  refresh_token: t.refresh_token,
  expires_at: t.expires_at,
  athlete: t.athlete ? { id: t.athlete.id, firstname: t.athlete.firstname, lastname: t.athlete.lastname } : undefined,
});

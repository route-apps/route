import { createPrivateKey, sign } from 'node:crypto';

// GET → a short-lived Apple Music developer token (ES256 JWT) for MusicKit on the web.
// Needs APPLE_TEAM_ID, APPLE_MUSIC_KEY_ID and APPLE_MUSIC_PRIVATE_KEY (the .p8 file's contents).
const b64url = (b) => Buffer.from(b).toString('base64').replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');

export default function handler(req, res) {
  const team = process.env.APPLE_TEAM_ID;
  const kid = process.env.APPLE_MUSIC_KEY_ID;
  const pem = (process.env.APPLE_MUSIC_PRIVATE_KEY || '').replace(/\\n/g, '\n');
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  if (!team || !kid || !pem) {
    res.statusCode = 503;
    return res.end(JSON.stringify({ error: 'Apple Music is not configured on the server.' }));
  }
  const now = Math.floor(Date.now() / 1000);
  const head = b64url(JSON.stringify({ alg: 'ES256', kid }));
  const body = b64url(JSON.stringify({ iss: team, iat: now, exp: now + 12 * 3600 }));
  const sig = sign('sha256', Buffer.from(`${head}.${body}`), { key: createPrivateKey(pem), dsaEncoding: 'ieee-p1363' });
  res.end(JSON.stringify({ token: `${head}.${body}.${b64url(sig)}`, expires: now + 12 * 3600 }));
}

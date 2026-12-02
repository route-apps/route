// Spotify via Authorization Code + PKCE (no client secret needed in the browser).
// Controls whatever Spotify device is playing (phone, desktop, speaker): lowers its volume
// while the guide talks, or pauses it if that device won't allow remote volume, then restores it.
import { read, write } from '../store.js';
import { beginRoundTrip, randomString, redirectUri } from './oauth.js';

export const SPOTIFY_CLIENT_ID = import.meta.env.VITE_SPOTIFY_CLIENT_ID || '';
export const spotifyReady = () => Boolean(SPOTIFY_CLIENT_ID);
const SCOPES = 'user-read-playback-state user-modify-playback-state user-read-currently-playing';
const ACCOUNTS = 'https://accounts.spotify.com';
const API = 'https://api.spotify.com/v1';

const b64url = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');

export async function connectSpotify() {
  const verifier = randomString(48);
  const challenge = b64url(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)));
  const state = beginRoundTrip('spotify', { verifier });
  const q = new URLSearchParams({
    response_type: 'code', client_id: SPOTIFY_CLIENT_ID, scope: SCOPES, redirect_uri: redirectUri(),
    state, code_challenge_method: 'S256', code_challenge: challenge,
  });
  location.assign(`${ACCOUNTS}/authorize?${q}`);
}

async function tokenRequest(params) {
  const r = await fetch(`${ACCOUNTS}/api/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: SPOTIFY_CLIENT_ID, ...params }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error_description || 'Spotify sign-in failed');
  return { access_token: j.access_token, refresh_token: j.refresh_token, expires_at: Date.now() + j.expires_in * 1000 };
}

export async function finishSpotify(code, pending) {
  const t = await tokenRequest({ grant_type: 'authorization_code', code, redirect_uri: redirectUri(), code_verifier: pending.verifier });
  write('spotify', { ...t, connectedAt: Date.now() });
}

export const disconnectSpotify = () => write('spotify', null);
export const spotifyConnected = () => Boolean(read('spotify', null));

async function token() {
  const t = read('spotify', null);
  if (!t) return null;
  if (t.expires_at - Date.now() > 60_000) return t.access_token;
  const fresh = await tokenRequest({ grant_type: 'refresh_token', refresh_token: t.refresh_token });
  write('spotify', { ...t, ...fresh, refresh_token: fresh.refresh_token || t.refresh_token });
  return fresh.access_token;
}

async function api(path, { method = 'GET', query } = {}) {
  const access = await token();
  if (!access) return { ok: false, status: 401 };
  const r = await fetch(`${API}${path}${query ? `?${new URLSearchParams(query)}` : ''}`, { method, headers: { Authorization: `Bearer ${access}` } });
  const text = await r.text();
  let body = null;
  try { body = text ? JSON.parse(text) : null; } catch { /* empty */ }
  return { ok: r.ok, status: r.status, body };
}

/** What's playing now, or null. */
export async function spotifyNow() {
  const r = await api('/me/player');
  if (!r.ok || !r.body) return null;
  const { is_playing, device, item } = r.body;
  return {
    playing: is_playing,
    device: device?.name,
    volume: device?.volume_percent,
    canSetVolume: device?.supports_volume !== false,
    track: item ? `${item.name} · ${item.artists?.map((a) => a.name).join(', ')}` : null,
  };
}

export const spotifyPlay = () => api('/me/player/play', { method: 'PUT' });
export const spotifyPause = () => api('/me/player/pause', { method: 'PUT' });
export const spotifyNext = () => api('/me/player/next', { method: 'POST' });

let ducked = null; // { volume } or { paused: true }

/** Lower the music for the guide. Falls back to pausing when the device refuses volume control. */
export async function spotifyDuck(to) {
  if (ducked) return;
  const now = await spotifyNow().catch(() => null);
  if (!now?.playing) return;
  if (now.canSetVolume && now.volume != null) {
    const r = await api('/me/player/volume', { method: 'PUT', query: { volume_percent: String(Math.min(now.volume, to)) } });
    if (r.ok) { ducked = { volume: now.volume }; return; }
  }
  const p = await spotifyPause();
  if (p.ok) ducked = { paused: true };
}

/** Put the music back the way it was. */
export async function spotifyRestore() {
  const d = ducked;
  ducked = null;
  if (!d) return;
  if (d.paused) await spotifyPlay();
  else await api('/me/player/volume', { method: 'PUT', query: { volume_percent: String(d.volume) } });
}

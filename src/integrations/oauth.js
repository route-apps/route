// Small helpers shared by the OAuth sign-ins (Strava, Spotify).
import { read, write } from '../store.js';

export const redirectUri = () => `${location.origin}/`;

export function randomString(n = 32) {
  const a = new Uint8Array(n);
  crypto.getRandomValues(a);
  return Array.from(a, (b) => b.toString(16).padStart(2, '0')).join('').slice(0, n * 2);
}

/** Remember which service a sign-in round trip belongs to, and come back to this page afterwards. */
export function beginRoundTrip(service, extra = {}) {
  const state = `${service}.${randomString(16)}`;
  write('oauth', { state, service, back: location.hash || '#/connections', ...extra });
  return state;
}

/** If the page was opened by an OAuth redirect, return { service, code, error, pending } and clean the URL. */
export function takeRedirect() {
  const q = new URLSearchParams(location.search);
  if (!q.has('state')) return null;
  const pending = read('oauth', null);
  const state = q.get('state');
  history.replaceState(null, '', `${location.pathname}${pending?.back ?? '#/connections'}`);
  write('oauth', null);
  if (!pending || pending.state !== state) return { service: state.split('.')[0], error: 'The sign-in did not match. Please try again.' };
  return { service: pending.service, code: q.get('code'), error: q.get('error'), scope: q.get('scope'), pending };
}

// Handle a sign-in redirect as soon as the app loads, before any screen reads the address,
// so you land back on the page you started from.
let initial = typeof location !== 'undefined' ? takeRedirect() : null;
/** The redirect this page load came from, once (then null). */
export function consumeInitialRedirect() { const r = initial; initial = null; return r; }

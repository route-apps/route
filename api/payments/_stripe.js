// Minimal Stripe REST helper (no SDK): form-encoded requests with the secret key, server side only.
export const stripeKey = () => process.env.STRIPE_SECRET_KEY || '';

function encode(obj, prefix = '', out = []) {
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined || v === null) continue;
    const key = prefix ? `${prefix}[${k}]` : k;
    if (typeof v === 'object') encode(v, key, out);
    else out.push(`${encodeURIComponent(key)}=${encodeURIComponent(String(v))}`);
  }
  return out.join('&');
}

// Pinned so a change to the account's default API version can't change these responses under us.
const API_VERSION = '2025-03-31.basil';

/**
 * `idempotencyKey`: pass one for any POST that moves money or must not happen twice.
 * Stripe returns the first result for a repeated key instead of acting again (e.g. a retried payout).
 */
export async function stripe(path, { method = 'GET', body, idempotencyKey } = {}) {
  const r = await fetch(`https://api.stripe.com/v1${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${stripeKey()}`,
      'Stripe-Version': API_VERSION,
      ...(body ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {}),
      ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}),
    },
    body: body ? encode(body) : undefined,
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.error?.message || 'Stripe request failed'), { status: r.status });
  return j;
}

// Stripe's v2 APIs (used for connected accounts) take and return JSON and need a newer version.
const API_VERSION_V2 = '2026-11-18.endive';
export async function stripeV2(path, { method = 'GET', body } = {}) {
  const r = await fetch(`https://api.stripe.com/v2${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${stripeKey()}`,
      'Stripe-Version': API_VERSION_V2,
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.error?.message || 'Stripe request failed'), { status: r.status });
  return j;
}

export function send(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

export async function readJson(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  const chunks = [];
  for await (const c of req) chunks.push(c);
  try { return JSON.parse(Buffer.concat(chunks).toString() || '{}'); } catch { return {}; }
}

/** The site's own origin, for return URLs. Only this deployment's host is trusted. */
export const originOf = (req) => `${req.headers['x-forwarded-proto'] || 'https'}://${req.headers['x-forwarded-host'] || req.headers.host}`;

export const CURRENCIES = { cad: 'CA', sgd: 'SG' };
// RŌUTE's cut of paid event registrations, kept before paying the host (default 10%).
export const platformFee = () => Math.min(0.5, Math.max(0, Number(process.env.PLATFORM_FEE_PERCENT ?? 10) / 100));

/** Business plans, priced on the server so the browser can't change them. Amounts in cents. */
export const BUSINESS_PRICES = {
  listing: { name: 'RŌUTE Local listing', amount: 4900, recurring: true },
  route: { name: 'RŌUTE Route stop', amount: 14900, recurring: true },
  destination: { name: 'RŌUTE Featured destination', amount: 29900, recurring: true },
  event: { name: 'RŌUTE Sponsored event listing', amount: 25000, recurring: false },
};

/** Admin-only endpoints check this shared secret (ADMIN_TOKEN) in the Authorization header. */
export const isAdmin = (req) => Boolean(process.env.ADMIN_TOKEN) && req.headers.authorization === `Bearer ${process.env.ADMIN_TOKEN}`;

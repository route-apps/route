// Paid registration (Stripe Checkout) and host payouts (Stripe Connect), via our server functions.
// If payments aren't configured, the server answers 503 and the app offers to reserve a spot instead.
import { read, write } from './store.js';

const CURRENCY = { vancouver: 'cad', singapore: 'sgd' };
export const currencyFor = (cityId) => CURRENCY[cityId] ?? 'cad';
export const countryFor = (cityId) => (cityId === 'singapore' ? 'SG' : 'CA');

export function setRegistration(eventId, status, extra = {}) {
  const all = read('registrations', {});
  if (status) all[eventId] = { status, at: new Date().toISOString(), ...extra };
  else delete all[eventId];
  write('registrations', all);
}

/** Start Stripe Checkout for an event. Resolves { fallback: reason } when payments aren't available. */
export async function payForEvent(ev, cityId, quantity = 1) {
  const r = await fetch('/api/payments/checkout', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    // RŌUTE collects the payment; the host is recorded so their share (minus our fee) can be sent after the event.
    body: JSON.stringify({ eventId: ev.id, title: ev.title, amount: Math.round(ev.price * 100), currency: currencyFor(cityId), quantity, host: ev.host, hostAccount: ev.payoutAccount || undefined }),
  }).catch(() => null);
  const j = r ? await r.json().catch(() => ({})) : {};
  if (!r || r.status === 503 || r.status === 404) return { fallback: j.error || 'Payments aren\'t set up on this site yet.' };
  if (!r.ok || !j.url) throw new Error(j.error || 'Could not start checkout.');
  write('pendingCheckout', { eventId: ev.id, at: Date.now() });
  location.assign(j.url);
  return { redirecting: true };
}

/** Set up (or continue) payouts so a coach ('coach') or a business ('biz:<venue id>') can be paid. */
export const payoutsKey = (owner) => `payouts:${owner}`;
export async function setupPayouts(cityId, back, owner) {
  const acct = read(payoutsKey(owner), null);
  const r = await fetch('/api/payments/connect', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ account: acct?.account, country: countryFor(cityId), email: read('session', {}).email, back }),
  }).catch(() => null);
  const j = r ? await r.json().catch(() => ({})) : {};
  if (!r || !r.ok || !j.url) throw new Error(j.error || 'Payouts aren\'t set up on this site yet.');
  write(payoutsKey(owner), { account: j.account, ready: false });
  write('payoutsPending', owner);
  location.assign(j.url);
}

export async function refreshPayouts(owner) {
  const acct = read(payoutsKey(owner), null);
  if (!acct?.account) return null;
  const r = await fetch(`/api/payments/connect?account=${acct.account}`).catch(() => null);
  const j = r ? await r.json().catch(() => ({})) : {};
  if (r?.ok) write(payoutsKey(owner), { ...acct, ready: j.ready });
  return j;
}

// ---- Businesses paying RŌUTE: monthly plans and one-off event listing fees.
async function postJson(path, body) {
  const r = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).catch(() => null);
  const j = r ? await r.json().catch(() => ({})) : {};
  if (!r || r.status === 503 || r.status === 404) return { unavailable: j.error || 'Payments aren\'t set up on this site yet.' };
  if (!r.ok) throw new Error(j.error || 'Request failed');
  return j;
}

/** Start (or change to) a monthly plan, or pay an event listing fee ('event'). */
export async function businessCheckout(product, cityId, venueId, back, extra = {}) {
  const sub = read(`sub:${venueId}`, {});
  const j = await postJson('/api/payments/business', { product, currency: currencyFor(cityId), venueId, back, customer: sub.customer || undefined, email: read('session', {}).email });
  if (j.unavailable) return j;
  write('pendingBusiness', { product, venueId, ...extra });
  location.assign(j.url);
  return { redirecting: true };
}

/** Stripe's billing portal: invoices, card, change or cancel plan. */
export async function openBillingPortal(venueId) {
  const sub = read(`sub:${venueId}`, {});
  const j = await postJson('/api/payments/portal', { customer: sub.customer, back: '#/billing' });
  if (j.unavailable) return j;
  location.assign(j.url);
  return { redirecting: true };
}

export async function fetchInvoices(venueId) {
  const sub = read(`sub:${venueId}`, {});
  if (!sub.customer) return null;
  const r = await fetch(`/api/payments/invoices?customer=${sub.customer}`).catch(() => null);
  if (!r || !r.ok) return null;
  return r.json();
}

// Coming back from Stripe: confirm the payment with the server before marking the spot paid.
async function handleReturn() {
  const q = new URLSearchParams(location.search);
  const kind = q.get('checkout') || q.get('payouts');
  if (!kind) return;
  history.replaceState(null, '', `${location.pathname}${location.hash}`);
  const note = (s) => write('payNote', { ...s, at: Date.now() });
  if (q.get('checkout') === 'cancelled') { write('pendingCheckout', null); return note({ error: 'Payment cancelled. You have not been charged.' }); }
  if (q.get('checkout') === 'success') {
    const id = q.get('session_id') || '';
    const r = await fetch(`/api/payments/session?id=${encodeURIComponent(id)}`).catch(() => null);
    const j = r ? await r.json().catch(() => ({})) : {};
    write('pendingCheckout', null);
    if (r?.ok && j.paid && j.kind === 'event' && j.eventId) {
      setRegistration(j.eventId, 'paid', { session: id, amount: j.amount, currency: j.currency });
      return note({ ok: 'Payment received. You\'re registered.' });
    }
    if (r?.ok && j.paid && j.kind === 'subscription' && j.venueId) {
      const cur = read(`sub:${j.venueId}`, {});
      write(`sub:${j.venueId}`, { ...cur, plan: j.product, status: 'active', pending: null, customer: j.customer, subscription: j.subscription, since: Date.now() });
      write('pendingBusiness', null);
      return note({ ok: 'Subscription started. Your invoices will appear under Billing.' });
    }
    if (r?.ok && j.paid && j.kind === 'listing' && j.venueId) {
      const pend = read('pendingBusiness', {});
      if (pend.listingId) write(`hosted:${j.venueId}`, read(`hosted:${j.venueId}`, []).map((h) => (h.id === pend.listingId ? { ...h, status: 'Listed', paid: true } : h)));
      if (j.customer) write(`sub:${j.venueId}`, { ...read(`sub:${j.venueId}`, {}), customer: j.customer });
      write('pendingBusiness', null);
      write('hostedTick', Date.now());
      return note({ ok: 'Listing fee paid. Your event is now listed in Social.' });
    }
    return note({ error: 'We couldn\'t confirm that payment. If you were charged, contact support.' });
  }
  if (q.get('payouts')) {
    const owner = read('payoutsPending', 'coach');
    write('payoutsPending', null);
    const j = await refreshPayouts(owner);
    return note(j?.ready ? { ok: 'Payouts are set up. You can now be paid for events.' } : { error: 'Payout setup isn\'t finished yet. Continue it any time.' });
  }
}
if (typeof location !== 'undefined') handleReturn();

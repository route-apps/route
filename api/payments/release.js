import { stripe, stripeV2, stripeKey, send, readJson, isAdmin, platformFee } from './_stripe.js';

// Stripe remembers the result of a keyed request for 24 hours, failures included. So check the host can
// receive transfers *before* sending one: otherwise a payout tried before they finished Stripe setup would
// keep failing for a day after they did.
async function canReceive(account, cache) {
  if (!cache.has(account)) {
    const a = await stripeV2(`/core/accounts/${account}?include=configuration.recipient`).catch(() => null);
    cache.set(account, a?.configuration?.recipient?.capabilities?.stripe_balance?.stripe_transfers?.status === 'active');
  }
  return cache.get(account);
}

// ADMIN ONLY (Authorization: Bearer <ADMIN_TOKEN>). Pays a host for an event after it has happened.
// POST { eventId, destination? } → finds every successful registration payment for the event, and for each
// one not yet paid out, transfers (amount − platform fee) to the host's connected Stripe account.
// Each transfer is tied to its original charge (source_transaction), so it only moves money RŌUTE received,
// and is marked on the payment so it can't be paid twice.
export default async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'POST only' });
  if (!stripeKey()) return send(res, 503, { error: 'Payments are not set up on this site yet.' });
  if (!isAdmin(req)) return send(res, 401, { error: 'Admin only' });
  const { eventId, destination } = await readJson(req);
  if (!eventId || !/^[\w@.-]{1,80}$/.test(eventId)) return send(res, 400, { error: 'Missing event' }); // ids like c-v1@2026-12-06 (one date of a series)
  if (destination && !/^acct_[A-Za-z0-9]+$/.test(destination)) return send(res, 400, { error: 'Bad destination' });
  const fee = platformFee();
  try {
    const found = await stripe(`/payment_intents/search?query=${encodeURIComponent(`metadata['eventId']:'${eventId}' AND status:'succeeded'`)}&limit=100`);
    const results = [];
    const ready = new Map();
    for (const pi of found.data) {
      try {
        if (pi.metadata?.paidOut) { results.push({ payment: pi.id, skipped: 'already paid out' }); continue; }
        const to = destination || pi.metadata?.hostAccount;
        if (!to) { results.push({ payment: pi.id, skipped: 'host has no payout account' }); continue; }
        if (!(await canReceive(to, ready))) { results.push({ payment: pi.id, skipped: 'host has not finished Stripe payout setup' }); continue; }
        const refunded = pi.latest_charge ? (await stripe(`/charges/${pi.latest_charge}`)).amount_refunded : 0;
        const net = pi.amount_received - refunded;
        const amount = Math.floor(net * (1 - fee));
        if (amount <= 0) { results.push({ payment: pi.id, skipped: 'nothing to pay' }); continue; }
        const t = await stripe('/transfers', {
          method: 'POST',
          body: { amount, currency: pi.currency, destination: to, source_transaction: pi.latest_charge, transfer_group: `event_${eventId}`, metadata: { eventId, payment: pi.id } },
          // One payout per payment, ever: if the request is retried, or two releases run at once before
          // `paidOut` is saved, Stripe returns the same transfer instead of paying the host twice.
          idempotencyKey: `payout_${pi.id}`,
        });
        await stripe(`/payment_intents/${pi.id}`, { method: 'POST', body: { metadata: { paidOut: t.id } } });
        results.push({ payment: pi.id, transfer: t.id, amount, fee: net - amount });
      } catch (e) {
        // One payment failing shouldn't stop the others; run the release again once it's sorted.
        results.push({ payment: pi.id, failed: e.message });
      }
    }
    return send(res, 200, { eventId, feePercent: fee * 100, results });
  } catch (e) {
    return send(res, e.status || 502, { error: e.message });
  }
}

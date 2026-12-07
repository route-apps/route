import { stripe, stripeKey, send, readJson, originOf, CURRENCIES } from './_stripe.js';

// Paid event registration. POST { eventId, title, amount (cents), currency, quantity, host?, hostAccount? } → { url }.
// RŌUTE collects the whole payment on its own Stripe account. The host's share is sent later with
// /api/payments/release (after the event), minus the platform fee. The payment is tagged with a
// transfer_group per event so the transfers can be matched to it.
// NOTE: events live in the browser in this prototype, so the server can't look the price up itself;
// it bounds the amount. Once events are stored server-side, look the price up by eventId instead.
export default async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'POST only' });
  if (!stripeKey()) return send(res, 503, { error: 'Payments are not set up on this site yet.' });
  const { eventId, title, amount, currency, quantity = 1, host, hostAccount } = await readJson(req);
  const amt = Math.round(Number(amount));
  const qty = Math.min(10, Math.max(1, Math.round(Number(quantity) || 1)));
  if (!eventId || typeof eventId !== 'string' || eventId.length > 80) return send(res, 400, { error: 'Missing event' });
  if (!CURRENCIES[currency]) return send(res, 400, { error: 'Unsupported currency' });
  if (!(amt >= 100 && amt <= 50000)) return send(res, 400, { error: 'Price must be between 1 and 500' });
  if (hostAccount && !/^acct_[A-Za-z0-9]+$/.test(hostAccount)) return send(res, 400, { error: 'Bad payout account' });
  const origin = originOf(req);
  const metadata = { kind: 'event', eventId, host: String(host || '').slice(0, 80), hostAccount: hostAccount || '' };
  try {
    const session = await stripe('/checkout/sessions', {
      method: 'POST',
      body: {
        mode: 'payment',
        line_items: { 0: { quantity: qty, price_data: { currency, unit_amount: amt, product_data: { name: String(title || 'RŌUTE event').slice(0, 120) } } } },
        success_url: `${origin}/?checkout=success&session_id={CHECKOUT_SESSION_ID}#/social`,
        cancel_url: `${origin}/?checkout=cancelled#/social`,
        metadata,
        payment_intent_data: { metadata, transfer_group: `event_${eventId}` },
        // Managed Payments (on by default for new accounts) refuses Connect transfer groups; hosts are paid
        // by transfer after the event, so these sessions opt out of it.
        managed_payments: { enabled: false },
      },
    });
    return send(res, 200, { url: session.url, id: session.id });
  } catch (e) {
    return send(res, e.status || 502, { error: e.message });
  }
}

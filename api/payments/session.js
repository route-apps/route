import { stripe, stripeKey, send } from './_stripe.js';

// GET ?id=cs_... → what was paid for, confirmed with Stripe (never trusted from the browser).
export default async function handler(req, res) {
  if (!stripeKey()) return send(res, 503, { error: 'Payments are not set up on this site yet.' });
  const id = new URL(req.url, 'http://x').searchParams.get('id') || '';
  if (!/^cs_[A-Za-z0-9_]+$/.test(id)) return send(res, 400, { error: 'Bad session id' });
  try {
    const s = await stripe(`/checkout/sessions/${id}`);
    const paid = s.payment_status === 'paid' || (s.mode === 'subscription' && s.status === 'complete');
    return send(res, 200, {
      paid, mode: s.mode, kind: s.metadata?.kind, eventId: s.metadata?.eventId, product: s.metadata?.product, venueId: s.metadata?.venueId,
      amount: s.amount_total, currency: s.currency, customer: s.customer || null, subscription: s.subscription || null,
    });
  } catch (e) {
    return send(res, e.status || 502, { error: e.message });
  }
}

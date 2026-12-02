import { stripe, stripeKey, send, readJson, originOf } from './_stripe.js';

// POST { customer, back } → { url } to Stripe's customer portal, where a business sees past invoices,
// updates its card, and changes or cancels its subscription.
export default async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'POST only' });
  if (!stripeKey()) return send(res, 503, { error: 'Payments are not set up on this site yet.' });
  const { customer, back = '#/billing' } = await readJson(req);
  if (!/^cus_[A-Za-z0-9]+$/.test(customer || '')) return send(res, 400, { error: 'No billing account yet. Start a subscription first.' });
  const safeBack = /^#\/[a-z]+$/.test(back) ? back : '#/billing';
  try {
    const p = await stripe('/billing_portal/sessions', { method: 'POST', body: { customer, return_url: `${originOf(req)}/${safeBack}` } });
    return send(res, 200, { url: p.url });
  } catch (e) {
    return send(res, e.status || 502, { error: e.message });
  }
}

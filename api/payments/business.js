import { stripe, stripeKey, send, readJson, originOf, CURRENCIES, BUSINESS_PRICES } from './_stripe.js';

// Businesses paying RŌUTE. POST { product: 'listing' | 'route' | 'destination' | 'event', currency, venueId, email?, back }
// → { url } for Stripe Checkout: a monthly subscription for plans, a one-off payment for an event listing.
// Prices come from the server's own table, never from the browser.
export default async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'POST only' });
  if (!stripeKey()) return send(res, 503, { error: 'Payments are not set up on this site yet.' });
  const { product, currency, venueId, email, back = '#/subscription', customer } = await readJson(req);
  const p = BUSINESS_PRICES[product];
  if (!p) return send(res, 400, { error: 'Unknown plan' });
  if (!CURRENCIES[currency]) return send(res, 400, { error: 'Unsupported currency' });
  if (!venueId || typeof venueId !== 'string' || venueId.length > 60) return send(res, 400, { error: 'Missing venue' });
  if (customer && !/^cus_[A-Za-z0-9]+$/.test(customer)) return send(res, 400, { error: 'Bad customer' });
  const safeBack = /^#\/[a-z]+$/.test(back) ? back : '#/subscription';
  const origin = originOf(req);
  const metadata = { kind: p.recurring ? 'subscription' : 'listing', product, venueId };
  const price_data = { currency, unit_amount: p.amount, product_data: { name: p.name }, ...(p.recurring ? { recurring: { interval: 'month' } } : {}) };
  try {
    const session = await stripe('/checkout/sessions', {
      method: 'POST',
      body: {
        mode: p.recurring ? 'subscription' : 'payment',
        line_items: { 0: { quantity: 1, price_data } },
        ...(customer ? { customer } : email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? { customer_email: email } : {}),
        ...(p.recurring ? { subscription_data: { metadata } } : { invoice_creation: { enabled: true }, payment_intent_data: { metadata } }),
        success_url: `${origin}/?checkout=success&session_id={CHECKOUT_SESSION_ID}${safeBack}`,
        cancel_url: `${origin}/?checkout=cancelled${safeBack}`,
        metadata,
      },
    });
    return send(res, 200, { url: session.url, id: session.id });
  } catch (e) {
    return send(res, e.status || 502, { error: e.message });
  }
}

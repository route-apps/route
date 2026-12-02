import { stripe, stripeKey, send } from './_stripe.js';

// GET ?customer=cus_... → the business's recent invoices from Stripe.
export default async function handler(req, res) {
  if (!stripeKey()) return send(res, 503, { error: 'Payments are not set up on this site yet.' });
  const customer = new URL(req.url, 'http://x').searchParams.get('customer') || '';
  if (!/^cus_[A-Za-z0-9]+$/.test(customer)) return send(res, 400, { error: 'Bad customer' });
  try {
    const list = await stripe(`/invoices?customer=${customer}&limit=24`);
    return send(res, 200, list.data.map((i) => ({
      id: i.number || i.id, date: i.created * 1000, total: i.total, currency: i.currency, status: i.status,
      description: i.lines?.data?.[0]?.description ?? '', pdf: i.invoice_pdf, url: i.hosted_invoice_url,
    })));
  } catch (e) {
    return send(res, e.status || 502, { error: e.message });
  }
}

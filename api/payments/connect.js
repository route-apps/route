import { stripeV2, stripeKey, send, readJson, originOf, CURRENCIES } from './_stripe.js';

// Payouts for coaches and businesses via Stripe Connect. RŌUTE collects payments and later transfers
// each host's share (see release.js); this just sets up where that money goes.
// POST { account?, country: 'CA' | 'SG', email, back } → { account, url } to Stripe's onboarding.
// GET ?account=acct_... → { ready } once the host can receive transfers.
//
// Uses Accounts v2: Stripe no longer lets this platform create v1 ("type: express") accounts.
// Express Dashboard so hosts can see their payouts. Stripe covers losses on the host account
// (this platform isn't approved to), which needs the merchant configuration alongside recipient.
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const transfersStatus = (a) => a?.configuration?.recipient?.capabilities?.stripe_balance?.stripe_transfers?.status;

export default async function handler(req, res) {
  if (!stripeKey()) return send(res, 503, { error: 'Payouts are not set up on this site yet.' });
  try {
    if (req.method === 'GET') {
      const account = new URL(req.url, 'http://x').searchParams.get('account') || '';
      if (!/^acct_[A-Za-z0-9]+$/.test(account)) return send(res, 400, { error: 'Bad account' });
      const a = await stripeV2(`/core/accounts/${account}?include=configuration.recipient&include=requirements`);
      const status = transfersStatus(a) || 'pending';
      return send(res, 200, { ready: status === 'active', status, details: !(a.requirements?.entries || []).length });
    }
    if (req.method !== 'POST') return send(res, 405, { error: 'GET or POST' });
    const { account, email, country = process.env.PLATFORM_COUNTRY || 'SG', back = '#/settings' } = await readJson(req);
    if (!Object.values(CURRENCIES).includes(country)) return send(res, 400, { error: 'Unsupported country' });
    const safeBack = /^#\/[a-z]+$/.test(back) ? back : '#/settings';
    let id = account;
    if (!id) {
      if (!EMAIL.test(String(email || ''))) return send(res, 400, { error: 'Sign in with an email address before setting up payouts.' });
      id = (await stripeV2('/core/accounts', {
        method: 'POST',
        body: {
          contact_email: String(email).slice(0, 200),
          dashboard: 'express',
          identity: { country: country.toLowerCase() },
          defaults: { responsibilities: { fees_collector: 'application', losses_collector: 'stripe' } },
          configuration: {
            merchant: { capabilities: { card_payments: { requested: true } } },
            recipient: { capabilities: { stripe_balance: { stripe_transfers: { requested: true } } } },
          },
        },
      })).id;
    }
    else if (!/^acct_[A-Za-z0-9]+$/.test(id)) return send(res, 400, { error: 'Bad account' });
    const origin = originOf(req);
    const link = await stripeV2('/core/account_links', {
      method: 'POST',
      body: {
        account: id,
        use_case: {
          type: 'account_onboarding',
          account_onboarding: {
            refresh_url: `${origin}/?payouts=retry${safeBack}`,
            return_url: `${origin}/?payouts=done${safeBack}`,
          },
        },
      },
    });
    return send(res, 200, { account: id, url: link.url });
  } catch (e) {
    return send(res, e.status || 502, { error: e.message });
  }
}

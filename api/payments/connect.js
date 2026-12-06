import { stripe, stripeKey, send, readJson, originOf, CURRENCIES } from './_stripe.js';

// Payouts for coaches and businesses via Stripe Connect (Express accounts). RŌUTE collects payments
// and later transfers each host's share (see release.js); this just sets up where that money goes.
// POST { account?, country: 'CA' | 'SG', back } → { account, url } to Stripe's onboarding.
// GET ?account=acct_... → { ready } once the host can receive payments.
export default async function handler(req, res) {
  if (!stripeKey()) return send(res, 503, { error: 'Payouts are not set up on this site yet.' });
  try {
    if (req.method === 'GET') {
      const account = new URL(req.url, 'http://x').searchParams.get('account') || '';
      if (!/^acct_[A-Za-z0-9]+$/.test(account)) return send(res, 400, { error: 'Bad account' });
      const a = await stripe(`/accounts/${account}`);
      return send(res, 200, { ready: Boolean(a.payouts_enabled && a.capabilities?.transfers === 'active'), details: Boolean(a.details_submitted) });
    }
    if (req.method !== 'POST') return send(res, 405, { error: 'GET or POST' });
    const { account, country = process.env.PLATFORM_COUNTRY || 'SG', back = '#/settings' } = await readJson(req);
    if (!Object.values(CURRENCIES).includes(country)) return send(res, 400, { error: 'Unsupported country' });
    const safeBack = /^#\/[a-z]+$/.test(back) ? back : '#/settings';
    let id = account;
    // Hosts only receive transfers from RŌUTE, so they need the transfers capability. A host in another
    // country than the platform signs Stripe's recipient agreement (needed for cross-border transfers).
    const platformCountry = process.env.PLATFORM_COUNTRY || 'SG';
    if (!id) {
      id = (await stripe('/accounts', {
        method: 'POST',
        body: {
          type: 'express', country, capabilities: { transfers: { requested: true } },
          ...(country !== platformCountry ? { tos_acceptance: { service_agreement: 'recipient' } } : {}),
        },
      })).id;
    }
    else if (!/^acct_[A-Za-z0-9]+$/.test(id)) return send(res, 400, { error: 'Bad account' });
    const origin = originOf(req);
    const link = await stripe('/account_links', {
      method: 'POST',
      body: { account: id, type: 'account_onboarding', refresh_url: `${origin}/?payouts=retry${safeBack}`, return_url: `${origin}/?payouts=done${safeBack}` },
    });
    return send(res, 200, { account: id, url: link.url });
  } catch (e) {
    return send(res, e.status || 502, { error: e.message });
  }
}

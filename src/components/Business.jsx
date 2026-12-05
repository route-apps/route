import { useStored } from '../store.js';
import { Badge } from './ui.jsx';
import { SPONSOR_RULES } from '../planner.js';

// Deterministic sample numbers per business so the dashboard is stable between visits.
function rng(seed) {
  let s = [...seed].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}

function metrics(b, localVisits, events) {
  const r = rng(b.id);
  const routed = Math.round(2400 + r() * 3600);
  const selected = Math.round(routed * (0.12 + r() * 0.1));
  const visits = Math.round(selected * (0.55 + r() * 0.2)) + localVisits;
  const redeemed = Math.round(visits * (b.offer ? 0.6 + r() * 0.2 : 0));
  const repeat = Math.round(visits * (0.18 + r() * 0.15));
  const attendance = events.reduce((n, e) => n + e.going, 0);
  const spend = ({ cafe: 9, hawker: 7, bakery: 11, restaurant: 26, bar: 22, market: 18 }[b.type] ?? 12);
  const hours = Array.from({ length: 15 }, (_, i) => {
    const h = i + 6;
    const peak = Math.exp(-((h - 9.5) ** 2) / 3) * 1 + Math.exp(-((h - 17.5) ** 2) / 4) * 0.6;
    return { h, v: h >= b.open && h < b.close ? peak * (0.8 + r() * 0.4) : 0 };
  });
  const weeks = Array.from({ length: 8 }, (_, i) => Math.round((visits / 8) * (0.6 + i * 0.07 + r() * 0.2)));
  return { routed, selected, visits, redeemed, repeat, attendance, events, spend, revenue: visits * spend, hours, weeks };
}

export const PLANS = [
  { id: 'listing', name: 'Local listing', price: '$49/mo', body: 'Appear as an organic pick when you fit a route. Basic dashboard.' },
  { id: 'route', name: 'Route stop', price: '$149/mo', body: 'Sponsored stop on suitable routes, plus an in-app offer.' },
  { id: 'destination', name: 'Featured destination', price: '$299/mo', body: 'Endpoint for group runs and rides, with reserved seating and offers.' },
  { id: 'event', name: 'Sponsored event', price: '$250/event', body: 'Your name on a weekly run, ride or neighbourhood challenge.' },
  { id: 'ppv', name: 'Pay per verified visit', price: '$2.50/visit', body: 'Only pay when someone completes a route and arrives.' },
];

const n = (x) => x.toLocaleString();

export default function Business({ city, businessId }) {
  // Signed-in partners only ever see their own venue.
  const id = city.businesses.some((x) => x.id === businessId) ? businessId : city.businesses.find((x) => x.sample).id;
  const cur = city.currency;
  // Only verified GPS finishes count. (The old `visits` counter also counted failed and demo runs,
  // so it is left behind rather than carried over.) Demo playback is tallied separately.
  const [visits] = useStored('gpsVisits', {});
  const [demoVisits] = useStored('demoVisits', {});
  const demo = demoVisits[id] ?? 0;
  const b = city.businesses.find((x) => x.id === id);
  const m = metrics(b, visits[id] ?? 0, city.events.filter((e) => e.end === b.id));
  const plan = b.tier === 'organic' ? 'listing' : b.tier;
  const maxH = Math.max(...m.hours.map((x) => x.v), 0.01);
  const maxW = Math.max(...m.weeks, 1);
  const funnel = [
    ['Routed past you', m.routed],
    ['Chose you as destination', m.selected],
    ['Verified visits', m.visits],
    ['Offers redeemed', m.redeemed],
  ];

  return (
    <div className="page">
      <header className="intro">
        <p className="eyebrow">For local businesses</p>
        <h1>Measurable visits, not impressions.</h1>
        <p className="lede">We turn running and cycling routes into customer journeys you can count. Pay for people who actually arrive.</p>
      </header>

      <div className="biz-pick">
        <h2 className="biz-name">{b.name}</h2>
        <Badge tier={b.tier} sample={b.sample} />
        <span className="muted small">Last 30 days · sample data{visits[id] ? ` + ${visits[id]} verified GPS visit${visits[id] > 1 ? 's' : ''} from your runs` : ''}</span>
      </div>
      {demo > 0 && (
        <p className="muted small demo-note">
          {demo} demo run{demo > 1 ? 's' : ''} ended here. Demo playback isn't counted as a visit, isn't billed, and doesn't appear in the numbers below.
        </p>
      )}

      <div className="kpis">
        <Kpi k="Verified visits" v={n(m.visits)} sub={`${Math.round((m.visits / m.routed) * 100)}% of people routed past`} />
        <Kpi k="Est. customer spend" v={`${cur}${n(m.revenue)}`} sub={`~${cur}${m.spend} per visit`} />
        <Kpi k="Repeat visitors" v={n(m.repeat)} sub={`${Math.round((m.repeat / Math.max(1, m.visits)) * 100)}% came back`} />
        <Kpi k="Group attendance" v={n(m.attendance)} sub={`${m.events.length} event${m.events.length === 1 ? '' : 's'} ending here`} />
      </div>

      <div className="dash">
        <section className="card">
          <h3>Visit funnel</h3>
          <div className="funnel">
            {funnel.map(([k, v]) => (
              <div key={k} className="f-row">
                <span>{k}</span>
                <div className="f-bar"><i style={{ width: `${Math.max(2, (v / m.routed) * 100)}%` }} /></div>
                <b>{n(v)}</b>
              </div>
            ))}
          </div>
        </section>

        <section className="card">
          <h3>Peak arrival times</h3>
          <div className="hours">
            {m.hours.map(({ h, v }) => (
              <div key={h} className="h-col" title={`${h}:00`}>
                <i style={{ height: `${(v / maxH) * 100}%` }} className={v === maxH ? 'peak' : ''} />
                <span>{h % 3 === 0 ? (h > 12 ? `${h - 12}p` : `${h}${h === 12 ? 'p' : 'a'}`) : ''}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="card">
          <h3>Verified visits by week</h3>
          <div className="weeks">
            {m.weeks.map((v, i) => (
              <div key={i} className="w-col"><b>{v}</b><i style={{ height: `${(v / maxW) * 100}%` }} /><span>W{i + 1}</span></div>
            ))}
          </div>
        </section>

        <section className="card">
          <h3>Quality bar</h3>
          <p className="muted small">Sponsored places only appear when every check passes for that specific route, time and group.</p>
          <ul className="checks static">
            {SPONSOR_RULES.map((r) => <li key={r} className="ok">{'✓'} {r}</li>)}
          </ul>
          <p className="small">Users always see the label: <Badge tier="organic" /> <Badge tier="route" /> <Badge tier="destination" /></p>
        </section>
      </div>

      <div className="section-head"><h2>Ways to take part</h2><a className="small" href="#/subscription">Manage subscription</a></div>
      <div className="plans">
        {PLANS.map((p) => (
          <article key={p.id} className={`plan ${plan === p.id ? 'current' : ''}`}>
            <h3>{p.name}</h3>
            <p className="price">{p.price.replace('$', cur)}</p>
            <p className="small">{p.body}</p>
            {plan === p.id && <span className="badge b-organic">Current plan</span>}
          </article>
        ))}
      </div>
    </div>
  );
}

function Kpi({ k, v, sub }) {
  return (
    <div className="kpi"><span>{k}</span><b>{v}</b><small>{sub}</small></div>
  );
}

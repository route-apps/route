// Business applications: a venue applies, RŌUTE staff review it, and an approved venue
// joins the map with a dashboard login. Prototype: stored on this device; a real version
// needs a server so staff and applicants see the same queue.
import { read, write, useStored } from './store.js';

export const useApplications = () => useStored('bizApplications', []);
export const approvedVenues = (cityId) => read('approvedVenues', []).filter((v) => v.city === cityId);

const uid = () => Math.random().toString(36).slice(2, 10);
const slug = (s) => s.toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/[\s_]+/g, '-').slice(0, 32);

export const STATUS = {
  pending: { label: 'Under review', cls: 'st-pending' },
  info: { label: 'More info needed', cls: 'st-info' },
  approved: { label: 'Approved', cls: 'st-approved' },
  rejected: { label: 'Not approved', cls: 'st-rejected' },
};

export const PROOF = [
  { id: 'domain', label: 'My email is at the business’s website domain', hint: 'e.g. you@yourcafe.com for yourcafe.com' },
  { id: 'licence', label: 'Business licence number', hint: 'City of Vancouver business licence, or Singapore UEN' },
  { id: 'document', label: 'Upload a document', hint: 'A utility bill, lease or licence showing the business name and address' },
];

const domainOf = (s) => { try { return new URL(/^https?:/.test(s) ? s : `https://${s}`).hostname.replace(/^www\./, ''); } catch { return ''; } };

/** Automatic checks shown to reviewers. They help a reviewer; they don't replace one. */
export function autoChecks(a) {
  const site = domainOf(a.website);
  const mailDomain = a.contact.email.split('@')[1] ?? '';
  return [
    { label: 'Email matches website', ok: !!site && (mailDomain === site || mailDomain.endsWith(`.${site}`)), detail: site ? `${mailDomain} vs ${site}` : 'No website given' },
    { label: 'Proof provided', ok: a.proof.method === 'domain' ? !!site : a.proof.method === 'licence' ? a.proof.licence.trim().length >= 5 : !!a.proof.file, detail: a.proof.method === 'licence' ? a.proof.licence : a.proof.method === 'document' ? a.proof.file?.name ?? 'No file' : 'Email domain' },
    { label: 'Placed on the map', ok: !!a.pos, detail: a.pos ? `${a.pos[0].toFixed(5)}, ${a.pos[1].toFixed(5)}` : 'Not placed yet' },
    { label: 'Opening hours given', ok: a.hours.some((d) => d.length), detail: `${a.hours.filter((d) => d.length).length} days open` },
  ];
}

export function submitApplication(list, a) {
  const existing = list.find((x) => x.id === a.id);
  const app = { ...a, id: a.id ?? uid(), status: 'pending', submittedAt: new Date().toISOString(), history: [...(existing?.history ?? []), { at: new Date().toISOString(), what: existing ? 'Resubmitted' : 'Submitted' }] };
  return existing ? list.map((x) => (x.id === app.id ? app : x)) : [app, ...list];
}

export const appForEmail = (email) => read('bizApplications', []).find((a) => a.contact.email === email.trim().toLowerCase());

/** Staff decision. Approving creates the venue on the map. */
export function decide(list, id, status, note = '', pos = null) {
  const at = new Date().toISOString();
  const next = list.map((a) => (a.id === id ? { ...a, status, note, pos: pos ?? a.pos, decidedAt: at, history: [...a.history, { at, what: STATUS[status].label + (note ? `: ${note}` : '') }] } : a));
  if (status === 'approved') {
    const a = next.find((x) => x.id === id);
    const venues = read('approvedVenues', []).filter((v) => v.appId !== id);
    const venueId = a.venueId ?? `${slug(a.name)}-${id.slice(0, 4)}`;
    venues.push({
      id: venueId, appId: id, city: a.city, name: a.name, type: a.type, pos: a.pos, hours: a.hours,
      tier: 'organic', real: true, partner: true, about: a.description, source: a.website ? (/^https?:/.test(a.website) ? a.website : `https://${a.website}`) : undefined,
      via: 'Verified RŌUTE partner', capacity: a.capacity, bike: a.bike, washroom: a.washroom, water: a.water, price: a.price || undefined,
    });
    write('approvedVenues', venues);
    return next.map((x) => (x.id === id ? { ...x, venueId } : x));
  }
  if (status !== 'approved') write('approvedVenues', read('approvedVenues', []).filter((v) => v.appId !== id));
  return next;
}

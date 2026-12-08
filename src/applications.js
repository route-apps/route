// Business applications: a venue applies, RŌUTE staff review it, and an approved venue
// joins the map with a dashboard login. With the backend set up, applications and venues live in
// Supabase (see supabase/migrations/0002_applications.sql); without it they stay on this device.
import { read, write, useStored } from './store.js';
import { client, hasBackend } from './backend.js';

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

/** The venue that goes on the map when an application is approved. */
function venueFrom(a, id) {
  return {
    id: a.venueId ?? `${slug(a.name)}-${id.replace(/-/g, '').slice(0, 4)}`, appId: id, city: a.city, name: a.name, type: a.type, pos: a.pos, hours: a.hours,
    tier: 'organic', real: true, partner: true, about: a.description, source: a.website ? (/^https?:/.test(a.website) ? a.website : `https://${a.website}`) : undefined,
    via: 'Verified RŌUTE partner', capacity: a.capacity, bike: a.bike, washroom: a.washroom, water: a.water, price: a.price || undefined,
  };
}

/** Staff decision. Approving creates the venue on the map. */
export function decide(list, id, status, note = '', pos = null) {
  const at = new Date().toISOString();
  const next = list.map((a) => (a.id === id ? { ...a, status, note, pos: pos ?? a.pos, decidedAt: at, history: [...a.history, { at, what: STATUS[status].label + (note ? `: ${note}` : '') }] } : a));
  if (status === 'approved') {
    const a = next.find((x) => x.id === id);
    const venues = read('approvedVenues', []).filter((v) => v.appId !== id);
    const venue = venueFrom(a, id);
    const venueId = venue.id;
    venues.push(venue);
    write('approvedVenues', venues);
    return next.map((x) => (x.id === id ? { ...x, venueId } : x));
  }
  if (status !== 'approved') write('approvedVenues', read('approvedVenues', []).filter((v) => v.appId !== id));
  return next;
}

// ---- Server versions (Supabase) ----

const FIELDS = 'id, status, data, note, venue_id, history, submitted_at, decided_at';
const fromRow = (r) => ({ ...r.data, id: r.id, status: r.status, note: r.note ?? '', venueId: r.venue_id ?? undefined, history: r.history ?? [], submittedAt: r.submitted_at, decidedAt: r.decided_at ?? undefined });
// What the applicant fills in; status, notes and history are the server's.
const SERVER_ONLY = ['id', 'status', 'note', 'venueId', 'history', 'submittedAt', 'decidedAt', 'sample'];
const formOf = (a) => Object.fromEntries(Object.entries(a).filter(([k]) => !SERVER_ONLY.includes(k)));
const fail = (error, what) => { throw Object.assign(new Error(/row-level|permission/i.test(error.message) ? `You can’t ${what} right now.` : `Couldn’t ${what}. Try again in a moment.`), { cause: error }); };

/** The signed-in person's own application, or null. */
export async function fetchMyApplication() {
  const sb = await client();
  const { data: u } = await sb.auth.getUser();
  if (!u.user) return null;
  const { data, error } = await sb.from('applications').select(FIELDS).eq('owner', u.user.id).maybeSingle();
  if (error) fail(error, 'load your application');
  return data ? fromRow(data) : null;
}

/** Send a new application, or resubmit one that staff sent back. */
export async function sendMyApplication(app, existingId) {
  const sb = await client();
  const q = existingId
    ? sb.from('applications').update({ data: formOf(app), status: 'pending' }).eq('id', existingId)
    : sb.from('applications').insert({ data: formOf(app) });
  const { data, error } = await q.select(FIELDS).single();
  if (error) {
    if (error.code === '23505') throw new Error('This account already has an application. Sign in on the Business tab to see it.');
    fail(error, existingId ? 'resubmit your application' : 'send your application');
  }
  return fromRow(data);
}

/** Every application, newest first (staff only). */
export async function fetchAllApplications() {
  const sb = await client();
  const { data, error } = await sb.from('applications').select(FIELDS).order('submitted_at', { ascending: false });
  if (error) fail(error, 'load applications');
  return data.map(fromRow);
}

/** Staff decision on the server. Approving publishes the venue for everyone. */
export async function decideOnServer(app, status, note = '', pos = null) {
  const sb = await client();
  const venue = status === 'approved' ? JSON.parse(JSON.stringify(venueFrom({ ...app, pos: pos ?? app.pos }, app.id))) : null;
  const { data, error } = await sb.rpc('decide_application', { p_id: app.id, p_status: status, p_note: note, p_pos: pos ?? null, p_venue: venue });
  if (error) fail(error, 'save that decision');
  await syncVenues();
  return fromRow(data);
}

/** Copy the approved venues from the server into this device, where the map reads them. */
export async function syncVenues() {
  if (!hasBackend) return;
  const sb = await client();
  const { data, error } = await sb.from('venues').select('id, app_id, city, data');
  if (error) return;
  write('approvedVenues', data.map((v) => ({ ...v.data, id: v.id, appId: v.app_id, city: v.city })));
}

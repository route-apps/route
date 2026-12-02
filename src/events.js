// Every event shown in Social, from all sources, in one shape:
// { id, title, kind, activity, trail, distance, start, pace, level, host, hostVerified, end, spots, going,
//   price (0 = free), sponsored, sample, description, mine }
// kind: 'sponsored' (businesses), 'club' (clubs), 'community' (people), 'instructional' (verified coaches)
import { read } from './store.js';

export function allEvents(city) {
  const clubs = [...read('clubs', []).filter((c) => !c.city || c.city === city.id), ...city.clubs];
  const clubName = (id) => clubs.find((c) => c.id === id)?.name ?? 'Community';
  const base = city.events.map((e) => ({
    ...e,
    kind: e.kind ?? (e.sponsored ? 'sponsored' : 'club'),
    host: e.host ?? (e.kind === 'instructional' ? 'Coach' : clubName(e.club)),
    price: e.price ?? 0,
    sample: true,
  }));
  // Events businesses listed from their hosting page (stored on this device in the prototype).
  const hosted = city.businesses.flatMap((b) => read(`hosted:${b.id}`, []).filter((h) => h.status !== 'withdrawn').map((h) => ({
    id: h.id, title: h.title, kind: 'sponsored', sponsored: true, activity: h.activity, trail: h.trail, distance: h.distance,
    start: h.date, pace: h.pace || 'All paces', level: h.level || 'All levels', host: b.name, end: b.id, spots: h.spots, going: 0, recurring: h.recurring,
    price: Number(h.price) || 0, description: [h.preset && h.preset !== h.title ? h.preset : null, h.notes].filter(Boolean).join(' · '), payoutAccount: read(`payouts:biz:${b.id}`, null)?.ready ? read(`payouts:biz:${b.id}`, null).account : undefined,
  })));
  const mine = read('myEvents', []).filter((e) => e.city === city.id).map((e) => ({ ...e, going: 0, mine: true }));
  return [...base, ...hosted, ...mine].map(nextOccurrence).sort((a, b) => new Date(a.start) - new Date(b.start));
}

/**
 * Repeating events are a series: the card shows the next date, and each date is joined separately
 * (registration id `<series id>@<yyyy-mm-dd>`). Ratings belong to the whole series.
 */
export function nextOccurrence(e) {
  const rec = e.recurring && e.recurring !== 'one-off' ? e.recurring : null;
  if (!rec) return { ...e, occurrenceId: e.id, seriesId: null };
  const d = new Date(e.start);
  const now = Date.now() - 60 * 60 * 1000; // still "next" until an hour after it starts
  let guard = 0;
  while (d.getTime() < now && guard++ < 400) {
    if (rec === 'weekly') d.setDate(d.getDate() + 7); else d.setMonth(d.getMonth() + 1);
  }
  const start = d.toISOString();
  return { ...e, start, seriesId: e.id, occurrenceId: `${e.id}@${start.slice(0, 10)}` };
}

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const repeatLabel = (e) => (e.recurring === 'weekly' ? `Every ${DAYS[new Date(e.start).getDay()]}` : e.recurring === 'monthly' ? 'Monthly' : null);

/** Has this person signed up for any date of a series, or any event by a coach? */
export const registeredForSeries = (regs, seriesId) => Object.keys(regs).some((k) => k === seriesId || k.startsWith(`${seriesId}@`));
export const reviewTargetFor = (e) => (e.seriesId ? `series:${e.seriesId}` : e.coachId ? `coach:${e.coachId}` : null);

export const KIND_LABEL = { sponsored: 'Sponsored', club: 'Club', community: 'Community', instructional: 'Instructional' };

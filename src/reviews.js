// Star ratings and reviews for coaches and for repeating event series.
// Targets: `coach:<id>` and `series:<event id>`. Reviews you write are saved on this device in the
// prototype; the made-up ones that come with sample coaches and events are labelled as samples.
import { useStored } from './store.js';

const NAMES = ['Aiko', 'Ben', 'Chloé', 'Dev', 'Elena', 'Farid', 'Grace', 'Hiro', 'Isla', 'Jonah', 'Kemi', 'Luca'];
const LINES = {
  5: ['Clear coaching and a great group. I\'ll be back.', 'Exactly the push I needed.', 'Well organised, started on time, great finish.'],
  4: ['Really good session, slightly crowded at the start.', 'Good pace groups. Would love a longer cool-down.'],
  3: ['Fine, but the meeting point was hard to find.'],
};

// Deterministic sample reviews so sample coaches and series have a believable history.
function sampleFor(target) {
  let s = [...target].reduce((a, c) => (a * 33 + c.charCodeAt(0)) >>> 0, 11);
  const r = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
  const n = 4 + Math.floor(r() * 9);
  return Array.from({ length: n }, (_, i) => {
    const stars = r() < 0.6 ? 5 : r() < 0.85 ? 4 : 3;
    const pool = LINES[stars];
    return { by: NAMES[Math.floor(r() * NAMES.length)], stars, text: pool[Math.floor(r() * pool.length)], at: new Date(Date.now() - (i + 1) * 6 * 86400000).toISOString(), sample: true };
  });
}

export function useReviews(target, { sample = false } = {}) {
  const [all, setAll] = useStored('reviews', {});
  const mine = all[target] ?? [];
  const list = [...mine, ...(sample ? sampleFor(target) : [])].sort((a, b) => b.at.localeCompare(a.at));
  const avg = list.length ? list.reduce((n, x) => n + x.stars, 0) / list.length : null;
  const add = (review) => setAll({ ...all, [target]: [{ ...review, at: new Date().toISOString() }, ...mine.filter((x) => x.by !== review.by)] });
  const remove = (by) => setAll({ ...all, [target]: mine.filter((x) => x.by !== by) });
  return { list, avg, count: list.length, mineBy: (by) => mine.find((x) => x.by === by), add, remove };
}

/** Summary used on cards without loading the full list. */
export function ratingOf(allReviews, target, sample) {
  const list = [...(allReviews[target] ?? []), ...(sample ? sampleFor(target) : [])];
  return list.length ? { avg: list.reduce((n, x) => n + x.stars, 0) / list.length, count: list.length } : null;
}

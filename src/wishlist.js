// Wishlist: places you saved on Instagram, TikTok or Google Maps, used as route destinations.
// Those apps don't let other apps read your saved posts, so you share or paste the link here.
// We read what the link itself says (place pages and map links name the place or its
// coordinates), match it to a place we know, and otherwise look the name up on OpenStreetMap.
// Wishlist places are always organic: they never change what sponsors pay or how sponsored
// places rank. Saving a sponsored partner yourself still shows it as sponsored.
import { read, write, useStored } from './store.js';
import { hav } from './geo.js';

const KEY = 'wishlist';

export const SOURCES = {
  instagram: 'Instagram',
  tiktok: 'TikTok',
  maps: 'Google Maps',
  other: 'a link',
  typed: 'you',
};

const URL_RE = /https?:\/\/[^\s<>"']+/i;

const words = (s) => decodeURIComponent(s).replace(/[+_-]+/g, ' ').replace(/\s+/g, ' ').trim();

/** What a pasted link or share text tells us: where it's from, a place name and/or coordinates. */
export function parseShare(input) {
  const text = String(input ?? '').trim();
  const m = text.match(URL_RE);
  const url = m ? m[0].replace(/[),.]+$/, '') : null;
  // Whatever surrounds the link (share captions) can still name the place.
  const rest = (url ? text.replace(m[0], ' ') : text).replace(/\s+/g, ' ').trim();
  if (!url) return { source: 'typed', url: null, name: rest || null, pos: null };

  let u;
  try { u = new URL(url); } catch { return { source: 'other', url, name: rest || null, pos: null }; }
  const host = u.hostname.replace(/^www\./, '');
  let source = 'other';
  let name = null;
  let pos = null;

  if (/(^|\.)instagram\.com$/.test(host)) {
    source = 'instagram';
    // instagram.com/explore/locations/<id>/<place-slug>/
    const loc = u.pathname.match(/\/explore\/locations\/\d+\/([^/]+)/);
    if (loc) name = words(loc[1]);
  } else if (/(^|\.)tiktok\.com$/.test(host)) {
    source = 'tiktok';
    // tiktok.com/place/<Place-Name>-<id>
    const pl = u.pathname.match(/\/place\/(.+?)(?:-\d+)?\/?$/);
    if (pl) name = words(pl[1]);
  } else if (/google\.[a-z.]+$/.test(host) && (u.pathname.startsWith('/maps') || host.startsWith('maps.')) || host === 'maps.app.goo.gl' || host === 'goo.gl') {
    source = 'maps';
    const place = u.pathname.match(/\/place\/([^/]+)/);
    if (place) name = words(place[1]);
    // Exact pin (!3d lat !4d lng) beats the map's view centre (@lat,lng).
    const pin = url.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/);
    const at = url.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
    const q = (u.searchParams.get('q') ?? u.searchParams.get('query') ?? '').match(/^\s*(-?\d+\.\d+)\s*,\s*(-?\d+\.\d+)\s*$/);
    const ll = pin ?? q ?? at;
    if (ll) pos = [Number(ll[1]), Number(ll[2])];
    if (!name && !pos) {
      const qText = u.searchParams.get('q') ?? u.searchParams.get('query');
      if (qText) name = qText.trim();
    }
  }
  return { source, url, name: name || rest || null, pos };
}

const norm = (s) => s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
const STOP = new Set(['the', 'and', 'cafe', 'coffee', 'co', 'of', 'at', 'a', 'sg', 'singapore', 'vancouver', 'bc', 'yvr']);

/** The known place a name most likely refers to (or null). Prefers places near `pos`. */
export function matchPlace(city, name, pos = null) {
  if (pos) {
    const close = city.businesses.map((b) => ({ b, d: hav(b.pos, pos) })).filter((x) => x.d < 0.08).sort((a, b) => a.d - b.d)[0];
    if (close) return close.b;
  }
  if (!name) return null;
  const q = norm(name);
  const qWords = q.split(' ').filter((w) => w.length > 1 && !STOP.has(w));
  // Exact name beats a name inside the other (longest wins, so "Prospect Point Cafe" isn't
  // taken for "Prospect Point"), which beats most words in common.
  let best = null;
  for (const b of city.businesses) {
    const n = norm(b.name);
    let score = 0;
    if (n === q) score = 3;
    else if (q.length > 4 && (n.includes(q) || q.includes(n))) score = 2 + Math.min(n.length, q.length) / Math.max(n.length, q.length);
    else {
      const bWords = n.split(' ').filter((w) => w.length > 1 && !STOP.has(w));
      const hits = bWords.filter((w) => qWords.includes(w)).length;
      if (bWords.length && hits / bWords.length >= 0.6) score = hits / bWords.length;
    }
    if (score && (!best || score > best.score)) best = { b, score };
  }
  return best?.b ?? null;
}

/** Look a place name up on OpenStreetMap, limited to the area around the city. */
export async function geocode(city, name) {
  const [lat, lng] = city.center;
  const d = 0.35;
  const params = new URLSearchParams({
    format: 'jsonv2', limit: '1', bounded: '1', 'accept-language': 'en', q: name,
    viewbox: `${lng - d},${lat + d},${lng + d},${lat - d}`,
  });
  const res = await fetch(`https://nominatim.openstreetmap.org/search?${params}`);
  if (!res.ok) throw new Error('lookup failed');
  const [hit] = await res.json();
  if (!hit) return null;
  return { pos: [Number(hit.lat), Number(hit.lon)], name: hit.name || hit.display_name.split(',')[0], osmType: hit.type };
}

/**
 * Turn pasted text into a wishlist item for a city. Resolves to { item } or { error }.
 * `lookup` is injectable for tests.
 */
export async function resolveShare(city, input, lookup = geocode) {
  const share = parseShare(input);
  if (!share.name && !share.pos) {
    return { error: share.source === 'instagram' || share.source === 'tiktok'
      ? `${SOURCES[share.source]} doesn't let other apps read a post. Add the place's name after the link.`
      : share.source === 'maps' ? 'That map link is shortened, so we can\'t see the place. Add its name after the link.'
        : 'Paste a link or type a place name.' };
  }
  if (share.pos && hav(share.pos, city.center) > 45) return { error: `That place isn't in ${city.name}. Switch city to save it there.` };

  const known = matchPlace(city, share.name, share.pos);
  let pos = known?.pos ?? share.pos;
  let name = known?.name ?? share.name;
  if (!pos) {
    let hit = null;
    try { hit = await lookup(city, share.name); } catch { return { error: 'Couldn\'t look that place up right now. Try again, or paste a Google Maps link.' }; }
    if (!hit) return { error: `Couldn't find "${share.name}" in ${city.name}. Try its full name, or paste a Google Maps link.` };
    pos = hit.pos;
    name = share.name.length <= 3 ? hit.name : share.name;
  }
  return {
    item: {
      id: `wish-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
      city: city.id, name: name.slice(0, 80), pos: pos.map((n) => +n.toFixed(6)),
      placeId: known?.id ?? null, source: share.source, url: share.url, addedAt: new Date().toISOString(),
    },
  };
}

export const readWishlist = () => read(KEY, []);
export const useWishlist = () => useStored(KEY, []);

export function addToWishlist(item) {
  const list = readWishlist();
  // The same place saved twice (same known place, or within 40 m) is kept once.
  const dup = list.find((w) => w.city === item.city && ((item.placeId && w.placeId === item.placeId) || hav(w.pos, item.pos) < 0.04));
  if (dup) return { duplicate: dup };
  write(KEY, [item, ...list]);
  return { added: item };
}

export const removeFromWishlist = (id) => write(KEY, readWishlist().filter((w) => w.id !== id));

/**
 * The city with wishlist places merged into its businesses. Known places are flagged `wished`;
 * new ones become organic "saved" places with unknown hours.
 */
export function withWishlist(city, list = readWishlist()) {
  const mine = list.filter((w) => w.city === city.id);
  if (!mine.length) return city;
  const wishedIds = new Set(mine.map((w) => w.placeId).filter(Boolean));
  const businesses = city.businesses.map((b) => (wishedIds.has(b.id) ? { ...b, wished: true } : b));
  for (const w of mine) {
    if (w.placeId && city.businesses.some((b) => b.id === w.placeId)) continue;
    businesses.push({
      id: w.id, name: w.name, type: 'saved', pos: w.pos, tier: 'organic', real: true, wished: true, wish: true,
      open: null, about: `Saved from ${SOURCES[w.source] ?? 'a link'}.`, source: w.url ?? null,
    });
  }
  return { ...city, businesses };
}

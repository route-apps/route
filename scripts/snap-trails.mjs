// One-off: snap hand-placed trail waypoints to real paths using the public BRouter service.
// Usage: node scripts/snap-trails.mjs <city>   (e.g. vancouver, singapore)
// Merges that city's trails into src/snapped.json. DROP lists waypoints (by index) that sit in
// water or force detours; trails a city builds by joining others (city.join) are skipped.
import { readFileSync, writeFileSync } from 'node:fs';
import { CITIES } from '../src/data.js';
import { cumulative } from '../src/geo.js';

const DROP = {
  seawall: [3, 4, 6, 12, 13, 18],
  falsecreek: [6, 7, 14, 15],
  kits: [7],
  littlemountain: [7, 8, 14],
  spirit: [3, 4, 10, 13, 14],
};

const city = CITIES[process.argv[2]];
if (!city) throw new Error(`Usage: node scripts/snap-trails.mjs <${Object.keys(CITIES).join('|')}>`);

const file = new URL('../src/snapped.json', import.meta.url);
const out = JSON.parse(readFileSync(file, 'utf8'));
for (const t of city.trails) {
  if (city.join[t.id]) continue;
  const pts = t.pts.filter((_, i) => !(DROP[t.id] ?? []).includes(i));
  const coords = [];
  let snapped = 0;
  for (let i = 1; i < pts.length; i++) {
    const [a, b] = [pts[i - 1], pts[i]];
    const url = `https://brouter.de/brouter?lonlats=${a[1]},${a[0]}|${b[1]},${b[0]}&profile=hiking-mountain&alternativeidx=0&format=geojson`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`${t.id} leg ${i}: ${await res.text()}`);
    const gj = await res.json();
    snapped += gj.features[0].properties['track-length'] / 1000;
    const leg = gj.features[0].geometry.coordinates.map(([lo, la]) => [+la.toFixed(5), +lo.toFixed(5)]);
    coords.push(...(coords.length ? leg.slice(1) : leg));
  }
  const straight = cumulative(t.pts).at(-1);
  out[t.id] = coords;
  console.log(t.id, 'drawn', straight.toFixed(1), 'km  snapped', snapped.toFixed(1), 'km  ratio', (snapped / straight).toFixed(2));
}
writeFileSync(file, JSON.stringify(out));

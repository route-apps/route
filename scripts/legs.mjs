import { TRAILS } from '../src/data.js';
import { hav } from '../src/geo.js';
const id = process.argv[2];
const t = TRAILS.find((x) => x.id === id);
for (let i = 1; i < t.pts.length; i++) {
  const a = t.pts[i-1], b = t.pts[i];
  const url = `https://brouter.de/brouter?lonlats=${a[1]},${a[0]}|${b[1]},${b[0]}&profile=hiking-mountain&alternativeidx=0&format=geojson`;
  const gj = await (await fetch(url)).json();
  const len = gj.features[0].properties['track-length'] / 1000;
  const crow = hav(a, b);
  console.log(i, JSON.stringify(b), crow.toFixed(2), len.toFixed(2), len / crow > 2 ? '<<< BAD' : '');
}

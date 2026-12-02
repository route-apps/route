// Builds the audio guide's script for a route: turns, stops, clues, distance splits,
// halfway and finish, plus opt-in notes about real places you pass.
import { hav } from './geo.js';

const rad = (d) => (d * Math.PI) / 180;
function bearing(a, b) {
  const y = Math.sin(rad(b[1] - a[1])) * Math.cos(rad(b[0]));
  const x = Math.cos(rad(a[0])) * Math.sin(rad(b[0])) - Math.sin(rad(a[0])) * Math.cos(rad(b[0])) * Math.cos(rad(b[1] - a[1]));
  return (Math.atan2(y, x) * 180) / Math.PI;
}
const turnBy = (a, b) => ((b - a + 540) % 360) - 180; // + right, − left

const metres = (km) => (km >= 1 ? `${(Math.round(km * 10) / 10).toString()} kilometres` : `${Math.round((km * 1000) / 10) * 10} metres`);

/** Turn points: where the heading changes by 40°+ over ~80 m, at least 150 m apart. */
export function findTurns(path, cum) {
  const turns = [];
  const look = 0.08;
  const idxAt = (s) => { let i = 0; while (i < cum.length - 1 && cum[i] < s) i++; return i; };
  for (let s = look; s < cum.at(-1) - look; s += 0.02) {
    const i = idxAt(s);
    const a = path[idxAt(s - look)];
    const b = path[i];
    const c = path[idxAt(s + look)];
    if (hav(a, b) < 0.03 || hav(b, c) < 0.03) continue;
    const d = turnBy(bearing(a, b), bearing(b, c));
    if (Math.abs(d) < 40) continue;
    if (turns.length && s - turns.at(-1).km < 0.15) {
      if (Math.abs(d) > Math.abs(turns.at(-1).deg)) turns[turns.length - 1] = { km: s, deg: d };
      continue;
    }
    turns.push({ km: s, deg: d });
  }
  return turns;
}

const turnWords = (deg) => {
  const side = deg > 0 ? 'right' : 'left';
  const a = Math.abs(deg);
  return a > 115 ? `make a sharp ${side}` : a > 65 ? `turn ${side}` : `bear ${side}`;
};

/**
 * Every cue for a route, sorted by the distance (km) at which to say it.
 * kind: turn | stop | clue | split | halfway | finish | surroundings | start
 */
export function buildCues(route, { surroundings = false, places = [], activity = 'run' } = {}) {
  const cues = [];
  const total = route.distance;
  const verb = activity === 'ride' ? 'ride' : 'run';
  const dest = route.dest && route.prefs.mode !== 'surprise' ? route.dest.name : null;
  cues.push({ km: 0, kind: 'start', text: `Starting your ${metres(total)} ${verb}${dest ? ` to ${dest}` : ''}. I'll call out turns and checkpoints.` });

  for (const t of findTurns(route.path, route.cum)) {
    const lead = Math.min(0.1, t.km);
    cues.push({ km: t.km - lead, kind: 'turn', urgent: true, text: `In ${metres(lead)}, ${turnWords(t.deg)}.` });
  }
  for (const st of route.stops) {
    cues.push({ km: Math.max(0, st.at - 0.15), kind: 'stop', text: `${st.business.name} is coming up in about 150 metres${st.business.water ? ', with water' : ''}.` });
  }
  for (const c of route.clues) cues.push({ km: c.km, kind: 'clue', text: c.text });
  for (let k = 1; k < total - 0.3; k++) cues.push({ km: k, kind: 'split', split: k });
  if (total >= 3) cues.push({ km: total / 2, kind: 'halfway', text: 'Halfway there.' });
  cues.push({ km: Math.max(0, total - 0.2), kind: 'finish', text: dest ? `${dest} is 200 metres ahead. Nearly there.` : 'Two hundred metres to go.' });

  if (surroundings) {
    const near = new Set(route.stops.map((s) => s.business.id).concat(route.dest ? [route.dest.id] : []));
    for (const p of places) {
      if (!p.real || !p.about || near.has(p.id)) continue;
      let best = { d: Infinity, s: 0 };
      for (let i = 0; i < route.path.length; i += 2) {
        const d = hav(route.path[i], p.pos);
        if (d < best.d) best = { d, s: route.cum[i] };
      }
      if (best.d <= 0.2 && best.s > 0.1 && best.s < total - 0.1) cues.push({ km: Math.max(0, best.s - 0.05), kind: 'surroundings', text: p.about });
    }
  }
  return cues.sort((a, b) => a.km - b.km);
}

/** The sentence for a distance split, using live time and pace. */
export function splitLine(k, minutes, activity) {
  const mm = Math.floor(minutes);
  const ss = Math.round((minutes - mm) * 60);
  const pace = minutes / k;
  const pm = Math.floor(pace);
  const ps = Math.round((pace - pm) * 60);
  return activity === 'ride'
    ? `${k} kilometre${k > 1 ? 's' : ''}. ${Math.round((k / minutes) * 60)} kilometres an hour average.`
    : `${k} kilometre${k > 1 ? 's' : ''} in ${mm} minutes${ss ? ` ${ss}` : ''}. Average pace ${pm} ${String(ps).padStart(2, '0')} per kilometre.`;
}

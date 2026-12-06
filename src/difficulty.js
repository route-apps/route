// Difficulty = distance, climbing and surface together. Distance suggests a starting level;
// climbing and surface can only push it up. Time is shown separately because it depends on your pace.

export const LEVELS = [
  { id: 'easy', label: 'Easy' },
  { id: 'moderate', label: 'Medium' }, // id kept as 'moderate' so saved preferences still work
  { id: 'hard', label: 'Hard' },
];
export const levelLabel = (i) => LEVELS[i]?.label ?? '';
export const levelIndex = (id) => Math.max(0, LEVELS.findIndex((l) => l.id === id));

// Distance bands (km). Runs follow the launch defaults; rides are scaled up.
export const BANDS = {
  run: [[2, 4], [4, 8], [8, 15]],
  ride: [[5, 10], [10, 20], [20, 30]],
};
const bandText = (activity, i) => {
  const [a, b] = BANDS[activity][i];
  return i === 0 ? `${a}–${b} km` : i === 2 ? `over ${a} km` : `over ${a}–${b} km`;
};
export const distanceLevel = (activity, km) => (km <= BANDS[activity][0][1] ? 0 : km <= BANDS[activity][1][1] ? 1 : 2);

// Climbing per km (m/km): easy under 10, medium 10–25, hard over 25 or a sustained steep climb.
export const CLIMB = [10, 25];
export const STEEP = { grade: 8, km: 0.4 }; // 8% or more held for 400 m counts as a sustained steep climb

export const SURFACES = {
  smooth: { level: 0, label: 'Smooth', text: 'pavement, seawall, track or smooth packed gravel' },
  trail: { level: 1, label: 'Packed trail', text: 'packed gravel or maintained trails with occasional roots' },
  rough: { level: 2, label: 'Rough', text: 'stairs, loose gravel, or frequent roots and rocks' },
};

export const LEVEL_SUMMARY = {
  run: [
    'Easy: 2–4 km, under 10 m of climb per km, smooth surfaces.',
    'Medium: 4–8 km, 10–25 m of climb per km, or packed trails with some roots.',
    'Hard: 8 km or more, over 25 m of climb per km or a sustained steep climb, or stairs and rough ground.',
  ],
  ride: [
    'Easy: 5–10 km, under 10 m of climb per km, smooth surfaces.',
    'Medium: 10–20 km, 10–25 m of climb per km, or packed trails.',
    'Hard: 20 km or more, over 25 m of climb per km or a sustained steep climb, or rough ground.',
  ],
};

// Pace choices. Run paces are minutes per km; ride choices are km/h.
export const PACES = {
  run: [
    { id: 'runwalk', label: 'Run/walk', lo: 8, hi: 12 },
    { id: 'relaxed', label: 'Relaxed', lo: 7.5 },
    { id: 'steady', label: 'Steady', lo: 6.5 },
    { id: 'quick', label: 'Quick', lo: 5.5 },
  ],
  ride: [
    { id: 'gentle', label: 'Gentle', kmh: 14 },
    { id: 'steady', label: 'Steady', kmh: 18 },
    { id: 'brisk', label: 'Brisk', kmh: 22 },
    { id: 'fast', label: 'Fast', kmh: 26 },
  ],
};

const fmtP = (m) => `${Math.floor(m)}:${String(Math.round((m % 1) * 60)).padStart(2, '0')}`;

/** Your pace as { lo, hi, mid } minutes per km, plus a label. `mine` is your average pace from history, if known. */
export function paceFor(prefs) {
  const act = prefs.activity === 'ride' ? 'ride' : 'run';
  if (prefs.pace === 'mine' && prefs.myPace) {
    const m = prefs.myPace;
    return { lo: m, hi: m, mid: m, label: act === 'ride' ? `your ${Math.round(60 / m)} km/h` : `your ${fmtP(m)}/km pace` };
  }
  const opts = PACES[act];
  const p = opts.find((o) => o.id === prefs.pace) ?? opts[act === 'ride' ? 1 : 2];
  if (act === 'ride') { const m = 60 / p.kmh; return { lo: m, hi: m, mid: m, label: `${p.kmh} km/h` }; }
  const hi = p.hi ?? p.lo;
  return { lo: p.lo, hi, mid: (p.lo + hi) / 2, label: p.hi ? `a run/walk pace of ${fmtP(p.lo)}–${fmtP(p.hi)}/km` : `${fmtP(p.lo)}/km` };
}

/** The steepest climb held for at least 400 m, from an elevation profile. */
export function sustainedClimb(profile) {
  if (!profile?.points?.length) return null;
  const pts = profile.points;
  let best = null;
  for (let i = 0, j = 0; i < pts.length; i++) {
    while (j < pts.length && pts[j].km - pts[i].km < STEEP.km) j++;
    if (j >= pts.length) break;
    const rise = pts[j].ele - pts[i].ele;
    const grade = (rise / ((pts[j].km - pts[i].km) * 1000)) * 100;
    if (!best || grade > best.grade) best = { grade: Math.round(grade * 10) / 10, at: pts[i].km, rise: Math.round(rise) };
  }
  return best && best.grade > 0 ? best : null;
}

/**
 * Work out a route's level and say why.
 * { distance (km), gain (m), profile (or null), trail, activity }
 */
export function classify({ distance, gain, profile, trail, activity = 'run' }) {
  const act = activity === 'ride' ? 'ride' : 'run';
  const perKm = gain / Math.max(0.5, distance);
  const dLevel = distanceLevel(act, distance);
  const steep = profile ? sustainedClimb(profile) : trail.steep ?? null;
  const isSteep = !!steep && steep.grade >= STEEP.grade;
  const cLevel = isSteep ? 2 : perKm < CLIMB[0] ? 0 : perKm <= CLIMB[1] ? 1 : 2;
  const surface = SURFACES[trail.terrain ?? 'smooth'];
  const level = Math.max(dLevel, cLevel, surface.level);

  const km = `${distance.toFixed(1)} km`;
  const climbText = isSteep
    ? `a sustained ${Math.round(steep.grade)}% climb${steep.rise ? ` (${steep.rise} m up)` : ''}`
    : `${Math.round(perKm)} m of climb per km`;
  const reasons = [
    { factor: 'Distance', level: dLevel, text: `${km} is in the ${levelLabel(dLevel).toLowerCase()} range (${bandText(act, dLevel)})` },
    { factor: 'Climbing', level: cLevel, text: isSteep ? `${climbText} makes it hard` : `${climbText} is ${levelLabel(cLevel).toLowerCase()} (${cLevel === 0 ? 'under 10' : cLevel === 1 ? '10–25' : 'over 25'} m/km)` },
    { factor: 'Surface', level: surface.level, text: `${surface.label}: ${surface.text} (${levelLabel(surface.level).toLowerCase()})` },
  ];
  // One short sentence: what put it at this level, and what didn't.
  const phrase = {
    Distance: `it’s ${km} (${levelLabel(dLevel).toLowerCase()} is ${bandText(act, dLevel)})`,
    Climbing: isSteep ? `it has ${climbText}` : `it climbs ${Math.round(perKm)} m per km (${levelLabel(cLevel).toLowerCase()} is ${cLevel === 1 ? '10–25' : 'over 25'})`,
    Surface: surface.level === 2 ? `it has ${surface.text}` : `it’s on ${surface.text}`,
  };
  let why;
  if (level === 0) why = `Easy because it’s short (${km}), close to flat (${Math.round(perKm)} m of climb per km) and on smooth ground.`;
  else {
    const drivers = reasons.filter((r) => r.level === level).map((r) => phrase[r.factor]);
    const easier = reasons.filter((r) => r.level < level).map((r) => r.factor.toLowerCase());
    why = `${levelLabel(level)} because ${drivers.join(' and ')}.${easier.length ? ` The ${easier.join(' and ')} ${easier.length > 1 ? 'are' : 'is'} easier than that.` : ''}`;
  }
  return { level, label: levelLabel(level), id: LEVELS[level].id, perKm: Math.round(perKm), steep: isSteep ? steep : null, surface, reasons, why };
}

/** Estimated time range (minutes): wider for hilly or uneven routes and for run/walk. */
export function timeRange({ distance, gain, terrain = 'smooth' }, pace) {
  const perKm = gain / Math.max(0.5, distance);
  const uneven = terrain !== 'smooth' || perKm >= CLIMB[0];
  const slack = { smooth: 0, trail: 0.05, rough: 0.15 }[terrain] ?? 0;
  const lo = distance * pace.lo + (uneven ? gain * 0.033 : 0);
  const hi = distance * pace.hi * (1 + slack) + (uneven ? gain * 0.06 : 0);
  return { lo, hi: Math.max(lo, hi), range: hi - lo >= 2 };
}

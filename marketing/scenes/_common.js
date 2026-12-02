/* ---------- shared scene helpers (marketing/scenes/_common.js), spliced into a copy of the reel ---------- */
// Everything above this point is the reel's own engine: canvas, easing (prog, glide, inOut, settle, spring), font(), background().
// Safe zones for Reels, TikTok and Shorts: keep words out of the top 250 px and the bottom 400 px.
const SAFE_TOP = 250, SAFE_BOTTOM = H - 400, SIDE = 80;

// Layout problems seen while rendering (a line too wide, text in a safe zone); read by check.mjs
const TEXT_WARN = new Set(); window.DT_TEXT_WARN = TEXT_WARN;

// 0..1 visibility of an element shown from a to b, fading in and out over f seconds
function vis(t, a, b, f = 0.35) { return Math.max(0, Math.min(prog(t, a, a + f), 1 - prog(t, b - f, b))); }

// Warn when a baseline at y with this font size pokes into a safe zone
function guardSafe(text, y, size) {
  if (y - size * 0.8 < SAFE_TOP || y + size * 0.25 > SAFE_BOTTOM) TEXT_WARN.add(`in a safe zone: "${text}"`);
}
// Warn when text is wider than the space it has
function guardWidth(text, x, maxRight = W - 48) {
  if (x + ctx.measureText(text).width > maxRight + 1) TEXT_WARN.add(`too wide: "${text}"`);
}

// Largest size (up to max) at which every string fits maxW, for a stable type size across a shuffle
function fitSize(strings, maxW, max, weight = 800) {
  font(weight, 100); const widest = Math.max(...strings.map(s => ctx.measureText(s).width));
  return Math.min(max, Math.floor(100 * maxW / widest));
}

// A line of display text that glides up as it fades in, left aligned at x on baseline y
function lineIn(text, t, a, b, x, y, size, opt = {}) {
  const v = vis(t, a, b, opt.fade ?? 0.45); if (v <= 0) return;
  const e = glide(prog(t, a, a + (opt.rise ?? 0.7)));
  ctx.save(); ctx.globalAlpha *= v; font(opt.weight ?? 800, size); ctx.fillStyle = opt.color ?? INK;
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  guardWidth(text, x); guardSafe(text, y, size);
  ctx.fillText(text, x, y + (1 - e) * size * 0.28);
  ctx.restore();
}

// Slot roll: words[i] arrives at starts[i], pushing the previous one up and out of a clipped window.
// The last word lands with a small overshoot. Returns the word now showing and its width.
function slotRoll(t, words, starts, x, y, size, opt = {}) {
  let i = -1; for (let k = 0; k < starts.length; k++) if (t >= starts[k]) i = k;
  if (i < 0) return null;
  const last = words.length - 1, lh = size * 1.25;
  const d = i === last ? 0.5 : Math.min((starts[i + 1] - starts[i]) * 0.85, 0.32);
  const raw = prog(t, starts[i], starts[i] + d), p = i === last ? settle(raw) : glide(raw);
  font(opt.weight ?? 800, size); ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = opt.color ?? INK;
  ctx.save();
  ctx.beginPath(); ctx.rect(0, y - size * 0.84, W, size * 1.08); ctx.clip();
  if (i > 0 && raw < 1) { ctx.globalAlpha = Math.pow(1 - raw, 3); ctx.fillText(words[i - 1], x, y - lh * p); }
  ctx.globalAlpha = lerp(0.25, 1, Math.min(1, raw * 1.4));
  ctx.fillText(words[i], x, y + lh * (1 - p));
  ctx.restore();
  guardWidth(words[i], x); guardSafe(words[i], y, size);
  const w = ctx.measureText(words[i]).width, prevW = i > 0 ? ctx.measureText(words[i - 1]).width : w;
  return { word: words[i], w, prevW, p: inOut(raw), index: i }; // p: eased roll progress, slow at first, for things that follow the word
}

// Underline that draws from left to right under a word
function underline(t, a, x, y, w, size, color = INK) {
  const p = inOut(prog(t, a, a + 0.7)); if (p <= 0) return;
  ctx.fillStyle = color; ctx.fillRect(x, y + size * 0.14, w * p, Math.max(4, size * 0.065));
}

// Small centred sign-off (wordmark or handle)
function signOff(text, t, a, b, y, size = 44, color = DIM) {
  const v = vis(t, a, b); if (v <= 0) return;
  ctx.save(); ctx.globalAlpha *= v; font(700, size); ctx.fillStyle = color; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  guardSafe(text, y, size); ctx.fillText(text, W / 2, y + (1 - glide(prog(t, a, a + 0.6))) * 16);
  ctx.restore();
}

function endFade(t, f = 0.6) { return 1 - inOut(prog(t, DUR - f, DUR)); }

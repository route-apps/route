/* ---------- "Take a detour" slogan (marketing/scenes/off-route-slogan.js) ---------- */
// @meta {"title":"Detour: the best things are off route","dur":9}
// Black ground, white type. "Take a detour," / [word] / "are off route." The middle line shuffles like a
// departure board, slowing down until it lands on TEXT.final, which gets an underline. Then the sign-off.
// All words come from TEXT (off-route-slogan.text.json); this file only holds timing and motion.
const WORDS = [...TEXT.shuffle, TEXT.final];
const X0 = SIDE, MAXW = W - SIDE * 2;
const T_LEAD = 0.4, T_TAIL = 1.0, T_SHUFFLE = 1.5;

// Each word's start time: quick flips at first, then slower, like a board settling on its answer
const STARTS = (() => {
  const n = WORDS.length, s = []; let tt = T_SHUFFLE;
  for (let i = 0; i < n; i++) { s.push(tt); tt += 0.11 + Math.pow(i / Math.max(1, n - 1), 3) * 0.55; }
  return s;
})();
const T_LAND = STARTS[STARTS.length - 1], T_LINE = T_LAND + 0.35, T_SIGN = T_LAND + 1.1;

let SIZE = null; // one type size for all three lines, so the shuffle never jumps in size
function layout() {
  if (SIZE == null) {
    SIZE = fitSize([TEXT.lead, TEXT.tail, ...WORDS], MAXW, 132);
    if (SIZE < 88) TEXT_WARN.add(`a word is long, type shrinks to ${SIZE}px: use a shorter word`);
  }
  const lh = SIZE * 1.12, y1 = H / 2 - lh * 0.75;   // three baselines, centred a little above the middle
  return { size: SIZE, y: [y1, y1 + lh, y1 + lh * 2] };
}

function render(t) {
  background();
  const L = layout(), f = endFade(t);
  ctx.save(); ctx.globalAlpha = f;
  lineIn(TEXT.lead, t, T_LEAD, DUR + 1, X0, L.y[0], L.size);
  // The first word waits in place before the shuffle starts
  const slot = slotRoll(t, WORDS, [T_TAIL + 0.1, ...STARTS.slice(1)], X0, L.y[1], L.size);
  lineIn(TEXT.tail, t, T_TAIL, DUR + 1, X0, L.y[2], L.size);
  if (slot && slot.index === WORDS.length - 1) underline(t, T_LINE, X0, L.y[1], slot.w, L.size);
  signOff(TEXT.sign, t, T_SIGN, DUR + 1, SAFE_BOTTOM - 40);
  ctx.restore();
}

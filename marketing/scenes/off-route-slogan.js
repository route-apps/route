/* ---------- "Take a detour" slogan (marketing/scenes/off-route-slogan.js) ---------- */
// @meta {"title":"Detour: the best things are off route","dur":9}
// Black ground, white type, one line: "Take a detour, [word] are off route." The word shuffles like a
// departure board, slowing down until it lands on TEXT.final, which gets an underline. "are off route."
// slides to follow each word. Then the sign-off.
// All words come from TEXT (off-route-slogan.text.json); this file only holds timing and motion.
const WORDS = [...TEXT.shuffle, TEXT.final];
const EDGE = 56, MAXW = W - EDGE * 2;   // one line needs the full width, so a narrower side margin than usual
const T_LEAD = 0.4, T_TAIL = 1.0, T_SHUFFLE = 1.5;

// Each word's start time: quick flips at first, then slower, like a board settling on its answer
const STARTS = (() => {
  const n = WORDS.length, s = []; let tt = T_SHUFFLE;
  for (let i = 0; i < n; i++) { s.push(tt); tt += 0.11 + Math.pow(i / Math.max(1, n - 1), 3) * 0.55; }
  return s;
})();
const T_LAND = STARTS[STARTS.length - 1], T_LINE = T_LAND + 0.35, T_SIGN = T_LAND + 1.1;
const sentence = w => `${TEXT.lead} ${w} ${TEXT.tail}`;

// One type size and one left edge for the whole shuffle: the longest sentence fits, the final one sits centred
let L = null;
function layout() {
  if (L) return L;
  const size = fitSize(WORDS.map(sentence), MAXW, 96);
  if (size < 48) TEXT_WARN.add(`the line is long, type shrinks to ${size}px: use shorter shuffle words`);
  font(800, size);
  const space = ctx.measureText(' ').width, leadW = ctx.measureText(TEXT.lead).width;
  const widest = Math.max(...WORDS.map(w => ctx.measureText(sentence(w)).width));
  const finalW = ctx.measureText(sentence(TEXT.final)).width;
  const x0 = Math.max(EDGE, Math.min((W - finalW) / 2, W - EDGE - widest));
  L = { size, x0, xWord: x0 + leadW + space, space, y: H / 2 + size * 0.35 };
  return L;
}

function render(t) {
  background();
  const L = layout(), f = endFade(t);
  ctx.save(); ctx.globalAlpha = f;
  lineIn(TEXT.lead, t, T_LEAD, DUR + 1, L.x0, L.y, L.size);
  // The first word waits in place before the shuffle starts
  const slot = slotRoll(t, WORDS, [T_TAIL + 0.1, ...STARTS.slice(1)], L.xWord, L.y, L.size);
  font(800, L.size);
  const firstW = ctx.measureText(WORDS[0]).width;
  // The tail slides to follow the word: it jumps clear of a longer word at once and glides in after a shorter one
  const wordW = slot ? Math.max(slot.w, lerp(slot.prevW, slot.w, slot.p)) : firstW;
  lineIn(TEXT.tail, t, T_TAIL, DUR + 1, L.xWord + wordW + L.space, L.y, L.size);
  if (slot && slot.index === WORDS.length - 1) underline(t, T_LINE, L.xWord, L.y, slot.w, L.size);
  signOff(TEXT.sign, t, T_SIGN, DUR + 1, SAFE_BOTTOM - 40);
  ctx.restore();
}

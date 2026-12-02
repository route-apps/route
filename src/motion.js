// Smooth, morphing screen changes using the browser's View Transitions API.
// Elements that share a `view-transition-name` on both sides of a change (the active tab pill,
// a segmented control's selected pill, the main call-to-action, the page title) morph between
// their old and new size and position; everything else cross-fades. Browsers without the API,
// and anyone who prefers reduced motion, get an instant change.
import { flushSync } from 'react-dom';

const reduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

export function morph(update, kind = 'swap') {
  if (!document.startViewTransition || reduced()) { update(); return; }
  document.documentElement.dataset.vt = kind;
  const t = document.startViewTransition(() => flushSync(update));
  // A newer change can interrupt this one; that's expected, so don't report it as an error.
  t.ready.catch(() => {});
  t.updateCallbackDone.catch(() => {});
  t.finished.catch(() => {}).finally(() => { delete document.documentElement.dataset.vt; });
}

// Give each segmented control its own morph name so its selected pill slides between options.
let seq = 0;
export const nextName = (prefix) => `${prefix}-${++seq}`;

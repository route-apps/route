// The audio guide's voice. Every line is queued; before speaking, the connected music
// (Spotify or Apple Music) is turned down, and when the last queued line ends it comes back,
// the way running apps duck your music for voice cues.
import { read } from './store.js';
import { spotifyDuck, spotifyRestore, spotifyConnected } from './integrations/spotify.js';
import { appleDuck, appleRestore, appleConnected } from './integrations/applemusic.js';

const queue = [];
let speaking = false;
let restoreTimer = null;
const listeners = new Set();

export const canSpeak = () => typeof window !== 'undefined' && 'speechSynthesis' in window;
export const onSpeech = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
const emit = (text) => listeners.forEach((fn) => fn(text));

function settings() {
  return { duckTo: 25, voiceRate: 1, music: 'none', ...read('settings', {}) };
}

async function duck() {
  const { duckTo, music } = settings();
  clearTimeout(restoreTimer);
  try {
    if (music === 'spotify' && spotifyConnected()) await spotifyDuck(duckTo);
    if (music === 'apple' && appleConnected()) await appleDuck(duckTo);
  } catch { /* music control is best effort; the guide still speaks */ }
}

function restoreSoon() {
  // A short gap so back-to-back lines don't make the music pump up and down.
  clearTimeout(restoreTimer);
  restoreTimer = setTimeout(async () => {
    try { await spotifyRestore(); await appleRestore(); } catch { /* ignore */ }
  }, 600);
}

function pickVoice(lang) {
  const voices = window.speechSynthesis.getVoices();
  return voices.find((v) => v.lang === lang && /natural|enhanced|premium|google/i.test(v.name))
    ?? voices.find((v) => v.lang === lang) ?? voices.find((v) => v.lang?.startsWith('en')) ?? null;
}

async function next() {
  if (speaking || !queue.length) return;
  speaking = true;
  const { text, lang } = queue.shift();
  await duck();
  const u = new SpeechSynthesisUtterance(text);
  u.rate = settings().voiceRate;
  u.lang = lang;
  const v = pickVoice(lang);
  if (v) u.voice = v;
  let finished = false;
  const done = () => { if (finished) return; finished = true; clearTimeout(guard); speaking = false; if (queue.length) next(); else restoreSoon(); };
  // Some speech engines never fire "end"; don't leave the music turned down if that happens.
  const guard = setTimeout(done, 2500 + (text.length / 12) * 1000 / (u.rate || 1));
  u.onend = done;
  u.onerror = done;
  emit(text);
  window.speechSynthesis.speak(u);
}

/** Say a line. `urgent` lines (turns) jump the queue. */
export function say(text, { urgent = false, lang = 'en-CA' } = {}) {
  if (!canSpeak() || !text) return;
  const item = { text, lang };
  if (urgent) queue.unshift(item); else queue.push(item);
  next();
}

export function stopSpeaking() {
  queue.length = 0;
  if (canSpeak()) window.speechSynthesis.cancel();
  speaking = false;
  restoreSoon();
}

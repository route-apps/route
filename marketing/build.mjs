// Builds videos/<name>.html from the reel kit, scenes/<name>.js and scenes/<name>.text.json.
// Usage: node build.mjs <name> [<name> ...]
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';

const START = '/* ---------- frame ---------- */';
const END = '/* ---------- playback ---------- */';
const VOICE = '../.claude/skills/detour-video-voice/SKILL.md';

// Rules from the detour-video-voice skill: the caption word limit and the "Words we never use" list
export function voiceRules() {
  const md = existsSync(VOICE) ? readFileSync(VOICE, 'utf8') : '';
  const max = Number((md.match(/Max words per line:\s*(\d+)/) || [])[1] || 7);
  const sec = (md.split(/^## 6\./m)[1] || '').split(/^## /m)[0];
  const never = [...sec.matchAll(/^- (.+?) → (.+)$/gm)].map(m => ({ word: m[1].trim(), instead: m[2].trim() }));
  return { max, never };
}
// Every string in the text file with its path, e.g. ["shuffle.3", "free coffees"]
function strings(obj, path = '') {
  if (typeof obj === 'string') return [[path, obj]];
  if (Array.isArray(obj)) return obj.flatMap((v, i) => strings(v, `${path}.${i}`));
  if (obj && typeof obj === 'object') return Object.entries(obj).flatMap(([k, v]) => strings(v, path ? `${path}.${k}` : k));
  return [];
}
export function checkWords(text) {
  const { max, never } = voiceRules(), out = [];
  for (const [path, s] of strings(text)) {
    const words = s.replace(/["“”]/g, '').split(/\s+/).filter(w => /[\p{L}\p{N}]/u.test(w));
    if (words.length > max) out.push(`${path}: ${words.length} words (max ${max}): "${s}"`);
    for (const { word, instead } of never) {
      const re = new RegExp(`(^|[^\\p{L}])${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^\\p{L}]|$)`, 'iu');
      if (re.test(s)) out.push(`${path}: avoid "${word}" (${instead}): "${s}"`);
    }
  }
  return out;
}

export function build(name) {
  const kit = readFileSync('kit/reel.html', 'utf8');
  const common = readFileSync('scenes/_common.js', 'utf8');
  const scene = readFileSync(`scenes/${name}.js`, 'utf8');
  const textFile = `scenes/${name}.text.json`;
  const text = existsSync(textFile) ? JSON.parse(readFileSync(textFile, 'utf8')) : {};
  const warnings = checkWords(text);
  for (const w of warnings) console.warn('WORDS  ' + w);
  const meta = JSON.parse(scene.match(/\/\/ @meta (\{.*\})/)[1]); // e.g. // @meta {"title":"...","dur":9}
  const i = kit.indexOf(START), j = kit.indexOf(END);
  if (i < 0 || j < 0) throw new Error('reel markers not found');
  const textJs = `/* words from ${textFile} (edit there, not here) */\nconst TEXT = ${JSON.stringify(text, null, 2)};\n`;
  let html = kit.slice(0, i) + textJs + common + '\n' + scene + '\n' + kit.slice(j);
  html = html
    .replace(/FPS = 60, DUR = [\d.]+,/, `FPS = 60, DUR = ${meta.dur},`)
    .replace(/<title>[^<]*<\/title>/, `<title>${meta.title}</title>`)
    .replace(/max="\d+"/, `max="${Math.round(meta.dur * 60) - 1}"`)
    .replace(/aria-label="Detour motion graphic"/, `aria-label="${meta.title}"`);
  mkdirSync('videos', { recursive: true });
  writeFileSync(`videos/${name}.html`, html);
  build.warnings = warnings;
  return `videos/${name}.html`;
}

if ((process.argv[1] || '').endsWith('build.mjs')) {
  for (const n of process.argv.slice(2)) console.log('built', build(n));
}

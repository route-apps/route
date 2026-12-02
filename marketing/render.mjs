// Frame-exact MP4 export: builds videos/<name>.html, renders every frame with render(f / 60) in headless Chromium,
// and pipes the PNGs into ffmpeg. Usage: node render.mjs <name> [--from s] [--to s]
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { existsSync, readdirSync, mkdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { resolve, join } from 'node:path';
import { build } from './build.mjs';

function findFfmpeg() {
  if (process.env.FFMPEG) return process.env.FFMPEG;
  const base = join(process.env.LOCALAPPDATA || '', 'Microsoft', 'WinGet', 'Packages'); // Windows winget install
  if (existsSync(base)) {
    for (const d of readdirSync(base).filter(d => d.startsWith('Gyan.FFmpeg'))) {
      const root = join(base, d);
      for (const sub of readdirSync(root)) { const exe = join(root, sub, 'bin', 'ffmpeg.exe'); if (existsSync(exe)) return exe; }
    }
  }
  return 'ffmpeg';
}

const name = process.argv[2];
if (!name) { console.error('usage: node render.mjs <name>'); process.exit(1); }
const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? Number(process.argv[i + 1]) : null; };
const file = build(name);
mkdirSync('out', { recursive: true });

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
await page.goto(pathToFileURL(resolve(file)).href);
await page.waitForFunction(() => window.DT && document.fonts.status === 'loaded');
await page.evaluate(() => document.fonts.ready);
const { FPS, DUR } = await page.evaluate(() => ({ FPS: window.DT.FPS, DUR: window.DT.DUR }));
await page.evaluate(() => window.DT.stop());

const f0 = Math.round((arg('--from') ?? 0) * FPS), f1 = Math.round((arg('--to') ?? DUR) * FPS);
const out = `out/${name}.mp4`;
const ff = spawn(findFfmpeg(), ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-i', '-',
  '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out], { stdio: ['pipe', 'inherit', 'inherit'] });
const done = new Promise((ok, fail) => ff.on('close', c => c === 0 ? ok() : fail(new Error('ffmpeg exited ' + c))));

const t0 = Date.now();
for (let f = f0; f < f1; f++) {
  const url = await page.evaluate(tt => { window.DT.frame(tt); return window.DT.png(); }, f / FPS);
  const buf = Buffer.from(url.slice(url.indexOf(',') + 1), 'base64');
  if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
  if ((f - f0) % (FPS * 5) === 0) console.log(`frame ${f}/${f1} (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
}
ff.stdin.end();
await done;
await browser.close();
console.log(`wrote ${out}: ${f1 - f0} frames in ${((Date.now() - t0) / 1000).toFixed(0)} s`);

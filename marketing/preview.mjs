// Contact sheet of chosen moments, for checking a scene before export.
// Usage: node preview.mjs <name> <t1> <t2> ...   -> previews/<name>.png (4 frames per row, each 270x480)
import { chromium } from 'playwright';
import { writeFileSync, mkdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { build } from './build.mjs';

const [name, ...ts] = process.argv.slice(2);
const file = build(name);
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
await page.goto(pathToFileURL(resolve(file)).href);
await page.waitForFunction(() => window.DT && document.fonts.status === 'loaded');
await page.evaluate(() => window.DT.stop());
const url = await page.evaluate(times => {
  const cw = 270, ch = 480, cols = 4, rows = Math.ceil(times.length / cols);
  const sheet = document.createElement('canvas'); sheet.width = cw * cols; sheet.height = (ch + 28) * rows;
  const s = sheet.getContext('2d'); s.fillStyle = '#222'; s.fillRect(0, 0, sheet.width, sheet.height);
  times.forEach((t, i) => {
    window.DT.frame(t);
    const x = (i % cols) * cw, y = Math.floor(i / cols) * (ch + 28);
    s.drawImage(document.getElementById('c'), x, y, cw, ch);
    s.fillStyle = '#fff'; s.font = '600 18px sans-serif'; s.fillText(t.toFixed(2) + ' s', x + 8, y + ch + 20);
  });
  return sheet.toDataURL('image/png');
}, ts.map(Number));
mkdirSync('previews', { recursive: true });
writeFileSync(`previews/${name}.png`, Buffer.from(url.split(',')[1], 'base64'));
await browser.close();
console.log(`wrote previews/${name}.png`);

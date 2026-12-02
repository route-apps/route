// Word and layout check for a video's text, using the rules in the detour-video-voice skill.
// Usage: node check.mjs <name> [<name> ...]   (exit code 1 when anything needs fixing)
import { chromium } from 'playwright';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { build } from './build.mjs';

let problems = 0;
const browser = await chromium.launch();
for (const name of process.argv.slice(2)) {
  console.log(`\n== ${name}`);
  const file = build(name); // prints WORDS warnings: word limit and words to avoid
  problems += build.warnings.length;
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
  await page.goto(pathToFileURL(resolve(file)).href);
  await page.waitForFunction(() => window.DT && document.fonts.status === 'loaded');
  // Render every 0.05 s without encoding, so every word in a shuffle is drawn at least once
  const layout = await page.evaluate(() => {
    window.DT.stop(); window.DT_TEXT_WARN.clear();
    for (let t = 0; t < window.DT.DUR; t += 0.05) window.DT.frame(t);
    return [...window.DT_TEXT_WARN];
  });
  for (const w of layout) console.warn('LAYOUT ' + w);
  problems += layout.length;
  if (!build.warnings.length && !layout.length) console.log('all words and layout OK');
  await page.close();
}
await browser.close();
process.exit(problems ? 1 : 0);

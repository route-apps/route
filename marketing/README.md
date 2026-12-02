# Detour marketing videos

Code-driven video kit for Detour reels. Each video is a small scene file plus a words file, rendered frame by frame to MP4.

## Change the words

Edit `scenes/<video>.text.json`. For the slogan reel that is `scenes/off-route-slogan.text.json`:

- `lead`: the first line ("Take a detour,")
- `shuffle`: the words that flash past in the middle line
- `final`: the word it lands on ("the best things")
- `tail`: the last line ("are off route.")
- `sign`: the sign-off at the bottom

Tone and banned words: `.claude/skills/detour-video-voice/SKILL.md` (edit it to change the voice for every video).

## Run it

```bash
cd marketing
npm install
npx playwright install chromium   # first time only
node check.mjs off-route-slogan    # word and layout check
node build.mjs off-route-slogan    # videos/off-route-slogan.html, open it in a browser to watch
node preview.mjs off-route-slogan 0.5 1.5 3 6   # previews/off-route-slogan.png
node render.mjs off-route-slogan   # out/off-route-slogan.mp4 (needs ffmpeg)
```

## Make a new video

1. Copy `scenes/off-route-slogan.js` and its `.text.json` to a new name.
2. Change the `// @meta` line (title and duration in seconds) and the timing.
3. Run `node check.mjs <name>`, then preview and render.

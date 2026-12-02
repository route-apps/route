# Detour marketing videos

- Every video starts from `kit/reel.html`. It holds the canvas (1080x1920, 60 fps), easing (`prog`, `glide`, `inOut`, `settle`, `spring`), type (`font()`) and the playback bar.
- All words in a video live in `scenes/<name>.text.json` (injected as `TEXT`); scene files hold timing and motion only. Tone and word rules: the `detour-video-voice` skill (`../.claude/skills/detour-video-voice/SKILL.md`). After any word change run `node check.mjs <name>` and fix every warning.
- A video is a scene file in `scenes/<name>.js` (plus `scenes/_common.js`). Its first lines carry `// @meta {"title":"...","dur":<seconds>}`. `node build.mjs <name>` splices it into a copy of the kit as `videos/<name>.html`, replacing the kit's `render(t)`.
- Shared helpers in `_common.js`: `lineIn` (a line that glides in), `slotRoll` (the shuffling word), `underline`, `signOff`, `fitSize`, `vis`, `endFade`. Add new helpers there when two videos need them.
- Nothing in the top 250 px or the bottom 400 px. Black ground, white type.
- Keep `render(t)` pure (the frame depends only on `t`) so export is frame-exact.
- Export: `node render.mjs <name>` writes `out/<name>.mp4` (needs ffmpeg on PATH, or set `FFMPEG`). Contact sheet: `node preview.mjs <name> 0.5 2 4 6` writes `previews/<name>.png`.

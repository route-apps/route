---
name: route-video-voice
description: Tone, language and word rules for every RŌUTE video (slogan reels, feature explainers, partner pitches for cafés and restaurants, social posts). Use whenever writing, rewriting or reviewing words that appear in a RŌUTE video. The team edits this file to change the voice; the video word check reads the "Words we never use" list and the word limit from it.
---

# RŌUTE video voice

Read this before writing or changing any words in a video. The words live in `marketing/scenes/<video>.text.json`, never in the scene code. After changing them, run the check (see the end of this file).

The sections marked **Edit me** are the team's to change. Keep their format: the word check reads them.

## 1. What RŌUTE is

A social discovery app for runners and cyclists. It builds routes that pass and end at local cafés, restaurants and spots, with offers along the way. Strava answers "How did I perform?". RŌUTE answers "Where should I go, who can I go with, and what can I find on the way?"

Core line: **Take a detour, the best things are off route.**

## 2. Who we talk to

| Video type | Viewer | Voice |
|---|---|---|
| Slogan reel | People scrolling | Confident and playful; one idea; works muted |
| Feature explainer | Runners and cyclists | A friend who knows the good spots; practical and upbeat |
| Partner pitch | Café, restaurant and shop owners | Clear and businesslike; real visits, not ads |
| In-app animation | Users mid-route | A few words at most; the map does the talking |

## 3. Tone (Edit me)

- Curious, warm, a little cheeky. Talk like a friend who always knows a better way.
- Discovery first, fitness second. Pace and distance support the story; they never lead it.
- Celebrate showing up and exploring, never speed or punishment.
- Food and perks are rewards you earned by moving, not guilt.
- Honest about offers: if something is sponsored, say so.

## 4. Line rules (Edit me)

Max words per line: 7

- One idea per line. Sentence case. No emoji.
- Shuffle words (the changing word in "the ___ are off route") are plural or "the + noun", 1 to 3 words, so the sentence still reads.
- Numbers as digits: 7 km, 3 stops, 10% off.
- At most one exclamation mark per line.
- Spelling: British (kilometre, neighbourhood, favourite, colour).

## 5. Words we use (Edit me)

- RŌUTE (always with the bar over the O), route, off route, stop, perk, offer, discover, explore, run, ride, crew, local, hidden gem, the good stuff.
- Modes as written in the app: Explore, Surprise Me, Social Run, Destination Route, Solo Mode, Club Mode.

## 6. Words we never use (Edit me)

One word or phrase per line, then what to say instead. The check flags any of these in a video's words.

- cheap → "savings", "deals"
- ads → "offers", "perks"
- advert → "offer"
- grind → "run", "ride"
- crush → leave it out
- burn → leave it out
- punish → leave it out
- no pain → leave it out
- guaranteed → leave it out
- calories → leave it out
- Strava → leave it out (no competitor names in videos)
- workout → "run", "ride"

## 7. Look (Edit me)

- Black ground, white type. No other colours unless a video brief asks for them.
- Type: Archivo, semi-expanded, 800 for display lines.
- 1080x1920, 60 fps. Nothing in the top 250 px or the bottom 400 px (app UI covers those zones).

## How to apply

1. Write or edit the words in `marketing/scenes/<video>.text.json` only.
2. Run the word and layout check: `cd marketing` then `node check.mjs <video>`. It reports lines over the word limit, words from section 6, and text that is too wide or sits in a safe zone.
3. Fix every warning, then preview (`node preview.mjs <video> <seconds...>`) and export (`node render.mjs <video>`).

# RŌUTE

**The city feels different this way.** A social discovery app that plans running and cycling routes connecting people with local places and businesses. Prototype for pilots in Vancouver and Singapore; switch city from the header.

The Vancouver pilot focuses on **UBC campus east to the Burrard Bridge**: 9 real trails (traced on OpenStreetMap with BRouter) and about 60 real museums, gardens, landmarks, viewpoints, beaches, cafés, ice cream shops, bakeries, restaurants and pubs, each with a source link.

Difficulty combines distance (runs: easy 2–4 km, medium over 4–8 km, hard over 8 km), climbing per km (under 10 / 10–25 / over 25 m/km, or a sustained 8%+ climb over 400 m) and surface (smooth / packed trail / rough). Distance sets the starting level and climbing or surface can only raise it; each route explains its level. Time is shown separately at the pace you pick (run/walk, relaxed, steady, quick, or your own average).

Accounts: runners, riders and coaches create an account in four steps (contact details, date of birth and gender, running frequency, distance, pace and goals, interests and an emergency contact). Businesses apply with their venue details, map pin, opening hours, facilities and proof they run it; RŌUTE staff review applications in a console ("RŌUTE staff" link on the sign-in page) and approved venues go straight on the map with a dashboard login. In the prototype all of this is stored on the device.

Runner features: favourite routes and a **Remix** (same trail, somewhere new in the middle and at the end); **Recommended by runners** (frequent runners, 3+ completed routes, can share a route with everyone or a friend); **Rate your route** after a run, which nudges future picks; **Route conditions** (construction, closures, flooding…) shown on the map, with routes steered around blocking reports; profile **interests** plus per-run interests; and **Challenges** with points, badges and a discovery streak on the You page. For signed-in people, runs, ratings and condition reports are saved in Supabase (`src/activity.js`, `supabase/migrations/0003_activity.sql`): runs and ratings are private, and reports are shared with other signed-in runners without the reporter's name. Anything recorded offline is sent later. Favourites, recommendations and demo accounts stay on the device, and sample recommendations and condition reports are labelled as samples.

- **Discover**: plan a route by activity, distance, difficulty, scenery and destination. Modes: Destination, Surprise me (hidden destination with clues), Social (pace-matched group) and Solo explore.
- **Run / ride**: simulated playback or real GPS, clues and stops as you go, arrival verification and a QR reward.
- **Social**: group outings filtered by activity and level, plus public and private clubs.
- **Business**: dashboard of routed-past, chosen, verified visits, redemptions, peak arrival times and plans.
- **You**: weekly goal, history, personal bests and tracker connections.

Sponsored places never improve a route's ranking. They appear only if they pass the same quality checks (distance, opening hours, rating, bike parking, group capacity), and they are always labelled.

Places on the map are real cafés, restaurants, bars, galleries, viewpoints and landmarks along each trail, chosen from official tourism, park and guide sources (each links its source) and placed with OpenStreetMap coordinates (`src/cities/places.js`). They are organic picks with no offers. Sponsored partners are made up and labelled "Sample partner"; business dashboard numbers are sample data.

Each city lives in `src/cities/<city>.js` (trails, partner businesses, clubs, events, members) and is registered in `src/data.js`. To add a city, copy one of those files, add it to `CITIES`, then snap its trails.

```
npm install
npm run dev
```

## What's connected

| Feature | Service | Needs |
| --- | --- | --- |
| Map | CARTO Positron tiles, © OpenStreetMap contributors | `VITE_CARTO_KEY` (free). Without it CARTO adds a watermark. |
| Elevation and steepness | Open-Meteo Elevation API (Copernicus DEM GLO-90) | Nothing. Cached per trail in the browser. Open-Meteo's free tier is for non-commercial use. |
| Your location | Browser geolocation | Permission prompt. Kept on the device. |
| Activity feed (You page) | Strava, via `api/strava/*` Vercel functions | `VITE_STRAVA_CLIENT_ID`, `STRAVA_CLIENT_SECRET`. New Strava apps start with 1 connected athlete until Strava reviews them. |
| Music + guide ducking | Spotify Web API (PKCE) | `VITE_SPOTIFY_CLIENT_ID`. Spotify Premium; development-mode apps allow 5 users. Phones that block remote volume are paused instead. |
| Music + guide ducking | Apple Music (MusicKit on the web), via `api/apple-music/token` | `APPLE_TEAM_ID`, `APPLE_MUSIC_KEY_ID`, `APPLE_MUSIC_PRIVATE_KEY`. Music plays inside the app. |
| Audio guide voice | Browser speech synthesis | Nothing. |

| Payments | Stripe Checkout, Billing portal and Connect, via `api/payments/*` | `STRIPE_SECRET_KEY`, `ADMIN_TOKEN`. Without it, paid events can be reserved (pay at the event) and businesses stay on the free pilot. |

Garmin Connect (new API access paused), Apple Health (no web API) and Google Fit (API shuts down end of 2026) are shown as coming soon.

See `.env.example` for every setting. Sign-in is still a prototype: there is no account backend, so business dashboards are not protected yet.

## Payments

RŌUTE collects every payment on its own Stripe account.

- **Businesses pay RŌUTE**: monthly plans (`/api/payments/business`, Stripe Checkout subscription) and a one-off fee per sponsored event listing. Prices are set on the server (`api/payments/_stripe.js`). Invoices, card changes and cancellations go through Stripe's billing portal.
- **Participants pay for events** (coach classes, sponsored events with a fee) at registration (`/api/payments/checkout`). The money stays with RŌUTE.
- **Hosts are paid after the event**: an admin calls `POST /api/payments/release` with `Authorization: Bearer $ADMIN_TOKEN` and `{ "eventId": "<event or series date id>" }`. Each successful registration payment is transferred to the host's connected Stripe account minus `PLATFORM_FEE_PERCENT` (refunds deducted), tied to the original charge, and marked so it can't be paid twice.
- **Hosts set up payouts** with Stripe Connect Express from the coaching dashboard or Billing page (`/api/payments/connect`). Hosts in a different country from the platform account sign Stripe's recipient agreement; check Stripe's cross-border transfer rules for Canada ↔ Singapore before launch.

Known gap: events are stored in the browser in this prototype, so the checkout endpoint can only bound the price, not look it up. Move events to a database and price them server-side before taking real money. Coach verification also needs a real review step; the "Approve myself" button is for the prototype only.

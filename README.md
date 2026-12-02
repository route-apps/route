# RŌUTE

**The city feels different this way.** A social discovery app that plans running and cycling routes connecting people with local places and businesses. Prototype for pilots in Vancouver and Singapore; switch city from the header.

- **Discover**: plan a route by activity, distance, difficulty, scenery and destination. Modes: Destination, Surprise me (hidden destination with clues), Social (pace-matched group) and Solo explore.
- **Run / ride**: simulated playback or real GPS, clues and stops as you go, arrival verification and a QR reward.
- **Social**: group outings filtered by activity and level, plus public and private clubs.
- **Business**: dashboard of routed-past, chosen, verified visits, redemptions, peak arrival times and plans.
- **You**: weekly goal, history, personal bests and tracker connections.

Sponsored places never improve a route's ranking. They appear only if they pass the same quality checks (distance, opening hours, rating, bike parking, group capacity), and they are always labelled.

All businesses and numbers are sample data. Trails follow real paths, snapped with `node scripts/snap-trails.mjs <city>` (BRouter). Map tiles are from OpenStreetMap.

Each city lives in `src/cities/<city>.js` (trails, partner businesses, clubs, events, members) and is registered in `src/data.js`. To add a city, copy one of those files, add it to `CITIES`, then snap its trails.

```
npm install
npm run dev
```

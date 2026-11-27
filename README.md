# WattWise 3D — House Wiring & Solar Simulator

A 3D training game (three.js) where you play a solar electrician. You wire houses, set up solar and batteries, earn money and buy better tools.

## Build
```
npm install
node build.mjs            # -> dist/WattWise3D.html (single self-contained file)
```
Open `dist/WattWise3D.html` in a browser.

## Windows app
The `electron/` folder wraps the HTML. Steps:
```
cp dist/WattWise3D.html electron/
npx @electron/packager ./electron "WattWise 3D" --platform=win32 --arch=x64 --out=pkg --electron-version=33.2.1
```

## Tests
```
node tests/test.mjs       # simulation logic smoke test (levels 1, 4, 6, 7, 10)
node tests/t6.mjs         # level 10 balance: daily grid kWh for 4/7/8 panels
node tests/jobs.mjs       # every procedural job type: no crash, not pre-solved, solvable
node tests/review_fixes.mjs  # regression tests for the first Codex review
python3 tests/browser_smoke.py   # needs playwright + Chrome; screenshots + console errors
```

## Code map
- `src/sim.js` — electrical model: union-find nets, DC strings (max-flow + potentials), inverter checks, AC sources/loads, design checks (wire size vs breaker, switch on neutral, grounding), current per wire (removal method), flow direction.
- `src/engine.js` — game state, time stepping, power flow (solar → battery → grid), trips, shorts, damage, wire heating, loose connections.
- `src/levels.js` — 10 jobs (easy → expert) + sandbox, device positions (CAT), goal checks.
- `src/career.js` — money, tool shop, wire prices, ranks, tool requirements.
- `src/env.js` — the house, yard, carport, furniture, collision boxes.
- `src/world.js` — device 3D models and labels.
- `src/walk.js` — first-person mode: movement, collisions, ladders, tools in hand.
- `src/fx.js` — sparks, smoke, fire, explosions, WebAudio sounds.
- `src/jobs.js` — procedural jobs (trip, dead circuit, add outlet, solar, backup, fix-it, storm, big project), license exams, seeded RNG, daily challenge seed.
- `src/meta.js` — menu tabs: job board, daily challenge + local leaderboard, My House (saved), business/idle income, achievements, quiz, cosmetics.
- `src/extras.js` — data: quiz bank, achievements, clients, tiers, reviews, business, cosmetics.
- `src/main.js` — UI, picking, wiring, info panels, shop, HUD, win/fail/inspector, disasters, main loop.
- `src/index.html` — layout + CSS (the bundle is inlined at `/*BUNDLE*/`).

Training game only. Real electrical work must follow the Philippine Electrical Code (PEC) and be done by a licensed electrician.

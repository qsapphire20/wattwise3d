# Instructions for a code-review agent (Codex etc.)

Goal: find and fix bugs in this game. Keep the game playable as a single HTML file.

1. `npm install`, then `node build.mjs` must succeed.
2. Run `node tests/test.mjs`, `node tests/t6.mjs`, `node tests/jobs.mjs` and `node tests/review_fixes.mjs`. They must keep passing.
3. Things to check carefully:
   - `src/sim.js`: electrical correctness (shorts, backfeed, PV string voltage/current, battery bank, breaker protection detection, wire sizing).
   - `src/engine.js`: power flow and battery SOC, trips/overload timers, wire heat and melting, event handling.
   - `src/main.js`: UI state bugs (goal latching, money/refunds on undo/cut/gauge change, info panel refresh, pointer lock in walk mode, mode/tool gating).
   - `src/walk.js`: collisions, ladder states, roof climbing.
   - `src/jobs.js` / `src/meta.js`: job generation, money math (pay, tips, streaks, daily replays), My House save/load, achievements, quiz answers.
   - Performance: `computeCurrents` rebuilds nets once per wire every 0.2s; keep it fast with ~80 wires (Sandbox).
4. The page runs inside a sandboxed iframe too: no alert/confirm/prompt, localStorage must be wrapped in try/catch, and pointer lock may fail (there is a drag-to-look fallback).
5. Report each bug with file, line, what goes wrong, and the fix.

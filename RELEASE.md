# How to publish an update

1. Make your changes in `src/`.
2. In `src/changelog.js`: raise `VERSION` (e.g. 3.1.0 → 3.2.0) and add a new entry at the top of `CHANGES`.
3. Run the tests: `node tests/test.mjs && node tests/jobs.mjs && node tests/review_fixes.mjs`
4. Build: `node build.mjs` (this writes `site/index.html` and `site/version.json`).
5. Copy the site to the repo root: `cp site/index.html site/version.json .`
6. Commit and push to `main`.

GitHub Pages serves `index.html` and `version.json` from the repo root at
https://qsapphire20.github.io/wattwise3d/
Every installed copy of the game checks `version.json` when it opens and downloads the new `index.html`.
The "What's New" window shows the new changelog entry once.

You only need to rebuild the .exe if `electron/main.js` changes.

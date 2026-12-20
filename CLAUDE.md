# LifeLog: notes for Claude

This repository is the owner's personal tracker (nutrition, habits, workouts, climbing, finger training).
The owner asks for changes in chat; Claude edits this repo and pushes to `main`. GitHub Pages
redeploys automatically, and the app shows "Update ready" to everyone using it.

## How it fits together
- Static app, no build step: `index.html`, `css/app.css`, `js/**` (ES modules), `vendor/preact-htm.js` (Preact + htm).
- `js/core/store.js`: every piece of data is a record `{id, type, date, data, createdAt, updatedAt, deleted}` in IndexedDB (one database per account: `lifelog_<userId>`). See `SCHEMA.md`.
- `js/core/sync.js` + `js/core/auth.js`: username/password accounts and sync with the Apps Script server (`apps-script/Code.gs`). The server URL is in `js/config.js`.
- `js/domain.js`: nutrition math, habit rules (auto protein / workout / finger ticks), suggestions, projections.
- `js/ui/*.js`: one file per tab (today, workout, stats, edit), plus login, charts and shared components.
- `sw.js`: offline cache.

## Every change, every time
1. Make the change. Keep the native iOS style: system font, iOS dark palette (`#000` background, `#1C1C1E` cards, accent `#30D158`), `Page` (large title that collapses into the nav bar), `Segmented`, `Toggle`, `Sheet` (swipe to close), `ContextMenu` (long press), spring animations, and `haptic()` on meaningful taps. Shared pieces live in `js/ui/common.js`.
2. If you add a new file that the app loads, add it to `FILES` in `sw.js`.
3. Bump the version in **both** `js/config.js` (`APP_VERSION`) and `sw.js` (`VERSION = 'lifelog-<same version>'`). Without the `sw.js` bump, phones keep the old version.
4. Never rename record types or fields that already hold data. Add new fields instead, and handle old records that lack them. Update `SCHEMA.md` when you add types or fields.
5. Test before pushing: serve the folder (`python3 -m http.server`), load it in headless Chrome at 402×874, sign in against a mock or the real server, and check the browser console for errors.
6. Commit with a clear message and push to `main`. Tell the owner what changed and that the app will show "Update ready".

## Server changes (`apps-script/Code.gs`)
Claude cannot deploy Apps Script. If `Code.gs` must change, keep it backward compatible, push it, then tell the owner:
open the sheet › Extensions › Apps Script › paste the new `Code.gs` (keep their `INVITE_CODE` line) › Save ›
Deploy › Manage deployments › pencil › Version: New version › Deploy. The URL stays the same.

## Things to keep
- Page enter animations must use `animation-fill-mode: backwards`, never `both`/`forwards`: a lingering transform traps the fixed nav bar and sheets inside the page.
- Stats strength index: `js/domain.js` (`strengthIndex`, `REGIONS`, `SPLITS`). Each exercise has optional `region` and `group` (split); without them they are guessed from the name.
- Food lookup asks USDA (key in `js/config.js`) and Open Food Facts together.
- Day boundary is 3 am local (`js/core/day.js`).
- Weights are in pounds; dumbbell exercises log the weight of one dumbbell.
- Typed-but-uncommitted inputs inside screens that re-render every second (timers) must use `defaultValue` with a `key`, not `value`, or the text gets wiped.
- `js/config.js` holds the owner's server URL; don't remove it.
- The owner's personal routine (`seedExample` in `js/seed.js`) is offered only to usernames in `OWNER_USERNAMES` (`js/config.js`). Every other account starts empty. Never offer it to anyone else.
- Workout tab: one card open at a time (accordion). Exercise badges use the body-part colours in `D.REGIONS`.
- Exercises typed in from the Workout tab get `custom: true, needsReview: true` and the day's split as `group`. When the owner pastes his exercise list (from the `exercise` tab of his sheet, rows with `needsReview` TRUE), research each one and add it to `CATALOG` in `js/muscles.js` with primary and secondary muscles (keys from `MUSCLES`), set the right `region`, and clear `needsReview` on that record via a migration in `seed.js` (`migrate()`).
- Muscle detail is opt-in: only on "Muscles worked" buttons and Stats › Strength › Individual muscles. Don't put it on the main screens.
- Meals (`meal` records) are combos of saved foods; their totals are worked out from the current presets.

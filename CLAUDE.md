# LifeLog: notes for Claude

This repository is the owner's personal tracker (nutrition, habits, workouts, climbing, finger training).
The owner asks for changes in chat; Claude edits this repo and pushes to `main`. GitHub Pages
redeploys automatically, and the app shows "Update ready" to everyone using it.

## Which chat are you? (the owner uses three)
- **Build chat**: new features, UI, fixes, refactors. This file is your guide.
- **Update chat** ("update", new foods/exercises/habits/supplements): follow `docs/UPDATE.md`. Data-only edits
  (`js/foodfacts.js`, `js/muscles.js`, `js/changes.js`, `js/supplements.js`); no UI work.
- **Study chat** (questions about his results): follow `docs/STUDY.md`. Reads data, changes no app code, and
  keeps its findings in the chat only (this repo is public: nothing personal goes in it).
All three share this repo, the sheet, `DATA.md`, `SCHEMA.md` and `CHANGELOG.md`. Add a line to `CHANGELOG.md`
with every pushed version so the other chats know what changed.

## Fast path
- `node dev/validate.mjs`: static checks in seconds (nutrient/muscle keys, sw.js FILES, versions, change list).
- `dev/bump.sh` (patch) / `dev/bump.sh minor`: bumps `js/config.js` AND `sw.js` together.
- `dev/up.sh --fresh`: serves a test copy on :8765 (accounts `t<digits>` count as the owner) + mock server on :8766.
- `dev/check.sh`: validate + core browser tests (`dev/check.sh all`, or name tests: `dev/check.sh flow v34`).
  Tests live in `dev/tests/`; copy one as a template for a new feature (they pin the clock with `sunclock.py`/`satclock.py`).
- Owner data changes (new habit, rename/move an exercise, stop a habit) go in `js/changes.js`, not new migration code.

## How it fits together
- Static app, no build step: `index.html`, `css/app.css`, `js/**` (ES modules), `vendor/preact-htm.js` (Preact + htm).
- `js/core/store.js`: every piece of data is a record `{id, type, date, data, createdAt, updatedAt, deleted}` in IndexedDB (one database per account: `lifelog_<userId>`). See `SCHEMA.md`.
- `js/core/sync.js` + `js/core/auth.js`: username/password accounts and sync with the Apps Script server (`apps-script/Code.gs`). The server URL is in `js/config.js`.
- `js/domain.js`: nutrition math, habit rules (auto protein / workout / finger ticks), suggestions, projections.
- `js/ui/*.js`: one file per tab (today, workout, stats, edit), plus login, charts and shared components.
- `sw.js`: offline cache.

## Every change, every time
1. Make the change. Keep the native iOS, health-dashboard style in BOTH themes. Colours come only from the CSS variables at the top of `css/app.css` (`--bg`, `--card`, `--card2`, `--text`, `--muted`, `--faint`, `--green`/`--blue`/… and their `-text` partners); never hard-code a neutral colour, and check new screens in light and dark (Edit › Account › Appearance, or `color_scheme` in Playwright). Big numbers use the rounded font (`.rnd`, `.hc-val`, `.headline .v`). Building blocks in `js/ui/common.js`: `Page` (large title that collapses into the nav bar), `HC` (summary card: coloured label, big number, small chart), `Headline` (detail-page header), `Segmented`, `Toggle`, `Sheet` (swipe to close), `ContextMenu` (long press), `Ring`, spring animations, `haptic()` (every button already gets a light tap; call `haptic('success' | 'warn' | 'medium')` where the moment deserves more). Charts take hex colours and pass them through `tc()` for light mode.
2. If you add a new file that the app loads, add it to `FILES` in `sw.js`.
3. Bump the version with `dev/bump.sh` (it changes **both** `js/config.js` and `sw.js`; without the `sw.js` bump, phones keep the old version).
4. Never rename record types or fields that already hold data. Add new fields instead, and handle old records that lack them. Update `SCHEMA.md` when you add types or fields.
5. Test before pushing: `dev/check.sh` (plus a new test in `dev/tests/` for new features: headless Chrome at 402×874 against the mock server, console must be clean).
6. Add a line to `CHANGELOG.md`, commit with a clear message and push to `main`. Confirm the live version (`https://ryanwhiteman.github.io/lifelog/js/config.js` in the cloud browser; the shell can't reach github.io). Tell the owner what changed and that the app will show "Update ready".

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
- Food entry asks only for calories and protein (home-screen quick add, or the New food form). Saved foods with few nutrients have `needsReview` TRUE in the sheet's `food` tab. When the owner pastes that list (usually together with the exercise list), research each food's full nutrients (USDA FoodData Central or the label: carbs, fat, fiber, sugars, saturated fat, cholesterol, minerals and vitamins in `NUTRIENTS`) and add it to `FOOD_FACTS` in `js/foodfacts.js` as described at the top of that file. Do not write to food records; `effectiveN()` merges the facts and every past day picks them up through `logNutrients()`.
- Nutrition stats drill down: Nutrition (calories) › Protein / Carbs / Fat › their parts (fiber, sugars, saturated fat…) and Vitamins / Minerals › one nutrient. Keep the top level to the obvious numbers; detail goes one level down.
- The home screen (Today) order is: week strip, day summary, food (quick add first), habits, then steps, weight and training.
- Habits never tick themselves (since 3.1). Don't add automatic ticks back unless the owner asks; a hint next to the habit is fine.
- Calories and protein can be a range when the owner is unsure: `n` keeps the midpoint, `nMin`/`nMax` the ends, `estimate: true`. Charts show the range as grey (`DayChart` `lo`/`hi` and `trendLo`/`trendHi`). Any new chart of calories or protein must show it too.
- Foods carry `brand` and `notes`: use them when researching a food's exact label.
- `daily:<date>` records are a generated one-row-per-day summary for analysis (`dailySummary()`); add new fields there when a new kind of data arrives and bump `DAILY_V`. Read `DATA.md` before analysing data or adding an integration; keep it current.
- Every record that an integration writes gets `source`, `externalId`, `importedAt` (see DATA.md).
- Tallies (`counter` + `tally`) are generic counters on Today (default Beers and Liquor, both `group: 'drinks'`). New things to count need no code, just a counter.
- Habits have `startOn`/`endedOn`; never delete or plainly archive one the owner "switches out": stop it (endedOn) so past days keep it and later days don't. Only when he asks to remove a habit entirely, use a `deleteHabit` change (it wipes its history). `category: 'misc'` habits get the Misc stats page.
- Routines: the owner's gym plan is `PPL Routine A`, his finger protocol `Block Lift Routine A`. When he changes programs, create a new routine record (B, C…) and make it active; don't edit the old one.
- Runs are optional add-ons (typed time/distance/incline, no timer); stretch has a timer and notes. Finishing a workout stops all timers (`stopAllTimers`).
- Nutrition targets come from `targetFor()` (profile: man, 20, 5'10"). Stats default range is 1W. The app blocks zoom; keep inputs at 16px or more.
- Everything is timestamped by `store.put()` (`loggedAt`, `loggedAtMs`, `editedAt`); never bypass it. New counted things keep per-tap `times` (`D.tapTimes`); new kinds of entries should be added to `dayEvents()` so they appear in the log book (Today › Log book).
- Research pass ("do the research"): the full procedure and the sheet link are in `DATA.md` › Research passes. Facts go in `js/foodfacts.js` / `js/muscles.js`; the migration clears `needsReview` by itself.
- Supplements: the `Vitamins` habit has `supplements: true`; ticking it adds the stack in `js/supplements.js` to that day's totals (`dayTotals`, stats, top sources, daily row). His stack (from label photos, 2026-12-20) is in js/supplements.js; for new bottles, read each label and add the items (amount per daily dose, `NUTRIENTS` keys). When his stack changes, add a new stack with a `from` date; never edit an old one.
- Foods log by servings or grams (`logBy`, remembered per food); show amounts in the unit they were logged in.

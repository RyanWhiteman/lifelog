# LifeLog data guide (for analysis and integrations)

Written for whoever works on this data next, person or model. `SCHEMA.md` is the field list; this
file is how to use it.

## Where to read
Each account has its own Google spreadsheet, `LifeLog data - <username>`, with one tab per record
type. Skip rows where `deleted` is 1. `_json` is the exact record; the other columns are readable
copies (one level of nesting flattened, e.g. `n.protein`, `nMin.calories`).

Start with the **`daily`** tab: one row per day with calories, protein (and their estimate ranges),
macros, weight, steps, habits done, workout length, sets, volume, climbing and runs. It needs no
joins. Go to the detailed tabs only for what it doesn't hold:

| Question | Tab | Notes |
|---|---|---|
| What exactly was eaten | `foodlog` | `name`, `brand`, `notes`, `n.*`, `nMin.*`/`nMax.*`, `source` |
| Saved foods and what needs research | `food` | `needsReview` TRUE = only calories and protein known |
| Strength over time | `set` + `exercise` | done sets only; `weight` is one dumbbell for dumbbell moves, added weight for weighted body-weight moves |
| Habit by habit | `habitlog` + `habit` | ticks by hand; days before `manualFrom` were automatic (see SCHEMA) |
| Climbing detail | `climb`, `climbsession` | V-grade, sent, location |
| Finger training | `fingerset` | per hand, per grip |
| Cigarettes, drinks, other counts | `tally` + `counter` | also as `tally_<name>` columns in `daily`; days before the first count are blank, not zero |

## Rules that keep analysis honest
- **Times:** every entry has `loggedAt` (local time). For meals that's when it was eaten (editable); taps on tallies and habits keep each time in `timesLocal`; sets have `doneAt`. `dayEvents(date)` in `js/domain.js` builds the day's timeline the same way the log book shows it.
- **Day boundary is 3 am local.** A 1 am snack belongs to the day before.
- **Estimates:** `calories`/`protein` are midpoints when the user gave a range. Use `caloriesLow`/`caloriesHigh`
  (daily) or `nMin`/`nMax` (foodlog) to show uncertainty; don't present midpoints as exact.
- **Coverage:** quick adds have only calories and protein. Carbs, fat, vitamins and minerals come from
  saved foods, so they undercount days with many quick adds (`quickAdds` in `daily`). Say so.
- **Researched nutrients** in `js/foodfacts.js` are applied by the app, not written to the sheet's
  `foodlog` rows. The `daily` row includes them (it is rebuilt when a day changes); for an exact
  per-food breakdown use the app's `logNutrients()` or apply `FOOD_FACTS` yourself.
- **Empty is not zero.** No weight row = not weighed. No `steps` = not logged.
- **Strength:** compare an exercise with itself (estimated 1RM, Epley: `w × (1 + reps/30)`; add body
  weight for `weighted_bw`). The app's strength index sets each exercise's start of range to 100.

## Research passes (done by Claude in this repo, when the owner asks)
The owner's sheet: https://docs.google.com/spreadsheets/d/1_U71GY_ijYJU2xowaSR7cVgTeia8WWT4wfr9D_ZS6QA
(shared as "anyone with the link can view"). Read a tab without any connector with WebFetch on
`https://docs.google.com/spreadsheets/d/1_U71GY_ijYJU2xowaSR7cVgTeia8WWT4wfr9D_ZS6QA/gviz/tq?tqx=out:csv&sheet=food`
(and `sheet=exercise`). The sheet is written by the app; never write to it directly.

When the owner says "do the research pass" (or similar), with no other detail:
1. **Foods:** rows in `food` with `needsReview` TRUE. Use `name` + `brand` + `notes` to find the exact
   product label or restaurant nutrition page; fall back to USDA FoodData Central. **Confirm the match**
   with the owner's own `n.calories`, `n.protein` and `per` (grams; `gramsUnknown` TRUE means one serving
   of unknown weight). If nothing matches exactly, use the closest product (or USDA generic) and say so. **Never leave a gap:** when a value isn't published, make a best calculated estimate (from similar products, or from the calories left after the known macros) and list those keys in `estimated: [...]` on the entry. The owner asked for estimates over blanks (2026-12-21).
   Add the values to `FOOD_FACTS` in `js/foodfacts.js` (format at the top of that file) with `matchedAs`
   and `source`. Don't include nutrients that vary by brand when the brand is unknown.
   Every logged day picks them up, and the migration in `seed.js` clears `needsReview` automatically
   (it sets `researchedAs`, `researchSource`, `researchedOn` on the food).
2. **Exercises:** rows in `exercise` with `needsReview` TRUE. Add primary/secondary muscles to
   `CATALOG` in `js/muscles.js` (keyed by lower-case name); the same migration clears `needsReview`
   and sets `region`. Make sure `regionOf()` in `domain.js` guesses the right region from the name.
3. Bump the version, test (`tests/v342.py` is a template), push, and report each match with its source
   and anything uncertain.

## Adding an integration (Apple Health steps, Google Calendar tasks, …)
Write ordinary records; the app and the sheet need no changes to show them.
- Use the predictable id for one-per-day values so re-imports overwrite: `steps:<date>`, `w:<date>`.
- Set `source` to the integration's name, `externalId` to the other system's id, `importedAt` to the
  time in ms. Never overwrite a record whose `source` is `manual` unless the user asked.
- New kinds of data get a new record type (e.g. `task` with `title`, `due`, `done`, `source`,
  `externalId`); add it to `SCHEMA.md`, and a field to `dailySummary()` if it belongs in the day row
  (bump `DAILY_V` so old rows are rebuilt).
- Paths in: the Apps Script `sync` action (see SCHEMA.md "Reading or writing from another app or
  agent"), or a small importer in the app that calls `store.put()`. An iPhone Shortcut can POST steps
  from Apple Health to the Apps Script URL with a signed-in token.

## Calories burned per day (planned)
The owner will ask for each day's expected energy output. What's already collected for it:
- `profile` setting (sex, age, height, activity level) and `weight` per day: resting needs via the
  2023 DRI energy equations (`eer()` in `js/domain.js` uses the "active" equation as a starting point).
- `steps` per day, `run` (time, distance, incline), `stretch` minutes, `session` (`durationMs`,
  start/finish), done `set`s with weight × reps (volume), `climbsession` minutes and `climb`s,
  finger hangs. Each has a timestamp.
- To check estimates against reality: average calories eaten vs the 7-day trend in weight over the
  same weeks (about 3,500 kcal per lb).
Keep the estimate's assumptions in the output, and treat it as an estimate with a range.

## Training cycles
Every session, set and finger hang from 3.4 on carries `routine` (e.g. `PPL Routine A`,
`Block Lift Routine A`). Earlier ones are untagged but fall inside the routine's `startedOn`.
Compare routines by strength index change per week, volume per muscle group, and adherence
(planned vs done sessions).

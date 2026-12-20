# LifeLog data schema

This describes how LifeLog stores data, so future apps (calendar, agents, other trackers) can read and write the same data.

## The record

Everything is a **record**:

| field | meaning |
|---|---|
| `id` | unique id. Some types use predictable ids (see below) so the same thing is never stored twice. |
| `type` | what kind of record it is (one tab in the Google Sheet per type) |
| `date` | the logical day `YYYY-MM-DD` it belongs to, or empty for definitions. **A day runs 3:00 am to 3:00 am local time.** |
| `data` | the fields listed below |
| `createdAt`, `updatedAt` | milliseconds since 1970. When two copies disagree, the higher `updatedAt` wins. |
| `deleted` | `1` if removed (kept so deletions sync) |

## Where it lives
- **On each device**: IndexedDB database `lifelog_<userId>` (works offline).
- **On the server**: the Apps Script keeps accounts in its own sheet (`_users`, `_sessions`; passwords only as salted hashes) and gives every account its own spreadsheet, `LifeLog data - <username>`, in the owner's Google Drive. The server only ever returns the signed-in account's records.

In each account's spreadsheet there is one tab per type, with columns `id | date | updatedAt | deleted | syncedAt | _json | …readable columns`.
`_json` is the exact record. The readable columns repeat the data fields, with one level of nesting flattened (`n.calories`, `n.protein`, …).

### Reading or writing from another app or agent
- **Read**: open the account's spreadsheet (for example with the Google Sheets connector) and use the readable columns, skipping rows where `deleted` is 1.
- **Write**: POST to the Apps Script URL with `Content-Type: text/plain`. Sign in first:
  `{"action":"login","username":"…","password":"…"}` returns `{"token": …}`. Then:
```json
{ "action": "sync", "token": "<token>", "since": -1,
  "records": [{ "id": "...", "type": "foodlog", "date": "2026-12-19", "updatedAt": 1797800000000, "deleted": 0, "data": { ... } }] }
```
Use `"since": 0` to read everything back (or the last `serverTime` to read only changes). The phone picks changes up on its next sync.

## Types

### Nutrition
- **food** (definition): a preset. `name`, `per` (grams the label values are for), `n` (nutrients for `per` grams), optional `unitName` + `unitGrams` (e.g. egg = 50 g), `photoId`.
  Added in 3.0: the quick form only asks for calories and protein. `gramsUnknown` (true = the values are for one serving of unknown weight; then `per` and `unitGrams` are a placeholder 100 and `unitName` is `serving`), `needsReview` (true while the food has fewer than 10 nutrients; these rows are the list to research), `addedOn`. Researched nutrients live in `js/foodfacts.js` (keyed by lower-case name) and are merged in by `effectiveN()`; values typed by the user win.
- **meal** (definition, added 2.2.0): a combo of saved foods. `name`, `items` (`[{foodId, name, grams}]`, the whole recipe), `servings` (how many servings the recipe makes, default 1), `ingredients` (readable text, e.g. `Rice (200 g), Chicken (150 g)`, so the sheet shows it), `n` and `grams` (totals for the whole recipe when saved; the app recalculates from the current food presets when logging), optional `photoId`.
- **foodlog** (dated): something eaten. `foodId` (or null for a one-off), `name`, `grams`, `n` (nutrients for the amount eaten, frozen at the time so editing a preset never changes history). A logged meal also has `mealId`, `servings`, `items` (ingredients with the grams actually eaten) and `ingredients` (readable text); its `foodId` is null.
  Added in 3.0: `portion` (multiples of the food's label amount, used to add nutrients learned later), `gramsUnknown` + `servings` for serving-based foods (`grams` is 0), and `quick: true` for a home-screen quick add (name `Quick add`, only calories and protein, `grams` 0). Day totals = frozen `n` plus any nutrient missing from `n` that the saved food now has (`logNutrients()`), so past days gain vitamins when a food is researched.
- **photo**: `b64` (small JPEG data URL, under ~30 KB).

Nutrient keys (`n.*`): `calories` (kcal), `protein`, `carbs`, `fat`, `fiber`, `sugar`, `addedSugar`, `satFat`, `transFat` (g), `cholesterol`, `sodium`, `potassium`, `calcium`, `iron`, `magnesium`, `vitaminC` (mg), `vitaminD` (mcg).
Added in 3.0: `monoFat`, `polyFat` (g), `zinc`, `phosphorus`, `vitaminE`, `thiamin`, `riboflavin`, `niacin`, `vitaminB6` (mg), `selenium`, `vitaminA` (RAE), `vitaminK`, `folate` (DFE), `vitaminB12` (mcg). Units, drill-down group and FDA Daily Values are in `NUTRIENTS` (`js/domain.js`).

### Body
- **weight** (dated), id `w:<date>`: `lb`.

### Habits
- **habit** (definition): `name`, `icon`, `color`, `kind` (`single` | `count` | `auto`), `target` (times per day for `count`), `auto` (`protein` | `workout` for `kind: auto`), `autoFinger` (true = finger training on climbing days ticks one), `days` (weekdays it appears, 0 = Sunday), `order`, `archived`.
- **habitlog** (dated), id `hl:<habitId>:<date>`: `habitId`, `count` (manual ticks that day). Automatic ticks are worked out, not stored: protein from `foodlog` vs the protein goal, workout from `session`/`set`/`run`, finger from `fingerset`.

### Training
- **exercise** (definition): `name`, `region` (`chest` | `back` | `shoulders` | `arms` | `legs` | `core`, for strength stats), `group` (split: `push` | `pull` | `legs`), `kind` (`weight` | `dumbbell` (weight of one dumbbell) | `weighted_bw` (added weight; body weight counted in strength estimates) | `bodyweight`), `sets`, `repMin`, `repMax`, `increment` (lb). Optional: `custom` (true = typed in from the Workout tab), `needsReview` (true = individual muscles not researched yet; listed in the sheet's `exercise` tab for that), `addedOn` (date), `muscles` (`{primary:[keys], secondary:[keys], note}` using keys from `js/muscles.js`; overrides the built-in catalog), `regionFix` (internal: one-time Face Pulls → back fix applied).
  Body part for charts: `region` if set, else recognised from the name, else the body part of the day it was added on (push → chest, pull → back, legs → legs).
- **set** (dated), id `set:<date>:<exerciseId>:<index>`: `exerciseId`, `idx` (0-based), `weight` (lb; added weight for body-weight moves), `reps`, `done`.
- **session** (dated), id `ses:<date>`: workout timer. `startedAt`, `finishedAt`, `durationMs`, `plan`, `extra` (exercise ids added for that day only).
- **run** (dated), id `run:<date>`: `durationSec`, `distance` (miles), `incline` (%), plus its own timer fields `startedAt`, `accMs`.
- **climbsession** (dated), id `cs:<date>`: climbing timer, `durationMs`.
- **climb** (dated): `grade` (V-scale number), `sent`, `note`, `locationId`.
- **location** (definition): a board or gym. `name`, `kind` (`board` | `gym`).
- **fingerset** (dated), id `fs:<date>:<grip>:<hand>:<index>`: `grip`, `hand` (`L`/`R`), `idx`, `weight` (lb), `seconds`, `done`.
- **fingerday** (dated), id `ff:<date>`: `feel` (`solid` | `off`), feeler checks.

### Settings (type `setting`, id `setting:<key>`, `data.value`)
`schedule` (weekday 0–6 → `{name, exercises:[ids], climb, finger, run}`), `proteinGoal` (7 numbers, Sunday first), `runsPerWeek` (`[min, max]`), `grips`, `fingerSetsPerGrip`, `usdaKey`, `startDate`, `seeded`.

## Derived numbers (domain.js)
- Strength index: each exercise's best estimated 1-rep max (body weight included for body-weight moves) divided by its own level at the start of the chosen range, × 100; muscle groups, splits and overall average their exercises.
- Estimated 1-rep max: Epley, `weight × (1 + reps/30)`; for `weighted_bw` the logged body weight is added before and subtracted after.
- Suggestion: if every set last time hit `repMax`, add `increment` and drop to `repMin`; otherwise same weight, one more rep.
- Projection: a straight-line trend through the last 12 sessions, slowed by 25%, eight weeks ahead.
- V-points: sum of the grades of sent climbs in a session.
- Maintenance calories: average intake minus (7-day-average weight change × 3500 ÷ days).
- Individual muscles (Stats › Strength › Individual muscles, only when opened): done sets per week for each muscle in `js/muscles.js`; a set counts 1 for an exercise's primary muscles and 0.5 for its secondary ones.

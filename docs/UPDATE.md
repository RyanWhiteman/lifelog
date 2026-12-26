# Update chat playbook

The owner messages short updates ("update", "update foods", "new exercise: cable crunch on push day",
"add a habit for reading", "I stopped taking the fish oil"). 99% are foods or exercises. Do the whole
thing without questions, ship it, and reply in a few lines. Speed matters more than prose.

## 0. Get set up (every new session)
1. Repo: `RyanWhiteman/lifelog` (attach it with push access if it isn't in the session; clone it).
2. Read `CLAUDE.md` › "Things to keep" once. You rarely need anything else from it.
3. Tools: `node`, `python3` + Playwright (`pip install playwright --break-system-packages && python3 -m playwright install chromium` if `dev/check.sh` says it's missing).

## 1. Read what's new
The owner's sheet (view link, no connector needed):
https://docs.google.com/spreadsheets/d/1_U71GY_ijYJU2xowaSR7cVgTeia8WWT4wfr9D_ZS6QA

- **Exact values:** open `https://docs.google.com/spreadsheets/d/1_U71GY_ijYJU2xowaSR7cVgTeia8WWT4wfr9D_ZS6QA/gviz/tq?tqx=out:html&sheet=food`
  in the cloud browser and read the table from the snapshot (works for any tab: `food`, `exercise`, `habit`, `foodlog`, `daily`…).
  Add `&tq=select%20...` to pick columns if a tab is wide.
- **Quick look:** WebFetch on `.../gviz/tq?tqx=out:csv&sheet=food` with a prompt asking for the rows you need
  (it is summarised by a small model, so ask for specific columns and double-check numbers).
- Backlog = rows with `needsReview` TRUE and `deleted` not TRUE (foods and exercises).

## 2. Do the update

| Owner says… | Edit | Notes |
|---|---|---|
| "update" / "update foods" / new foods in sheet | `js/foodfacts.js` | Research pass, below. |
| new or typed-in exercise | `js/muscles.js` CATALOG (+ `js/changes.js` addExercise if it should be on a day's plan) | Lower-case name key. Typed-in exercises already exist as records; only add muscles. |
| rename / change sets, reps or note of an exercise | `js/changes.js` editExercise (`{ note: 'Dumbbell' }`, `{ sets: 3 }`) | Never change the id; history stays attached. Add the new lower-case name to CATALOG too. |
| take an exercise off a day | `js/changes.js` removeExercise | Sets already logged stay. |
| new habit | `js/changes.js` addHabit | Starts today. `kind: 'count'` + `target` for "N checks". |
| stop / switch out a habit | `js/changes.js` stopHabit (+ addHabit for the new one); deleteHabit only when he says remove it entirely (wipes its history) | Never delete: past days keep it. Misc habits: `category: 'misc'`. |
| habit tweak (name, target, colour) | `js/changes.js` editHabit | |
| new supplement / stopped one | `js/supplements.js` | Add a NEW stack with `from: '<today>'`; never edit old stacks. |
| something that needs new code or UI | — | That belongs in the build chat. Say so in one line and stop. |

Change-list ids: `'YYYY-MM-DD-short-name'`, unique; entries are never edited after pushing (add a new one to undo).

### Research pass (foods)
For each backlog food: use name + brand + notes to find the exact label (brand site, retailer listing, Open Food Facts,
restaurant nutrition page), else USDA FoodData Central. Confirm the match with the owner's `n.calories`, `n.protein`
and `per` grams (`gramsUnknown` TRUE = one serving of unknown weight → `perServing: true`).
- Closest match is fine when nothing is exact; say which you used.
- **Never leave a gap.** If a value isn't published, estimate it (similar products, or calories left after the known
  macros) and list those keys in `estimated: [...]`. The owner asked for estimates over blanks.
- Convert %DV to amounts when that's all a label gives. Key = the food's name in lower case, exactly as in the sheet.
- The app clears `needsReview` by itself once facts exist, and every past day picks the nutrients up.

### Research pass (exercises)
Primary/secondary muscles (keys from `MUSCLES` in `js/muscles.js`) and a one-sentence note. Check `D.regionOf()`
puts it in the right body part; if not, set `region` with an editExercise change.

## 3. Ship
```
node dev/validate.mjs          # seconds: catches bad nutrient/muscle keys, missing files, version mismatch
dev/bump.sh                    # patch version in config.js AND sw.js
dev/check.sh research_v346 changes update   # quick browser tests (dev/check.sh for the full core set)
git commit -am "<version>: <what>" && git push origin main
```
Then add one line to `CHANGELOG.md` (in the same commit is best) and confirm the live version:
open `https://ryanwhiteman.github.io/lifelog/js/config.js?v=<anything>` in the cloud browser (~1 min after push).

## 4. Reply
A few lines: what was added (one line per food: product matched + source, flag estimates/assumptions), that the app will show "Update ready".

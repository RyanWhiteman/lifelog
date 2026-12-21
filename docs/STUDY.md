# Study chat playbook

The owner asks questions about his own data in one long-running chat, ("what's my TDEE", "am I losing muscle", "what should I change")
and the study progresses over weeks. This chat **reads data and reasons; it does not change the app.**
App changes go to the build chat, food/exercise/habit updates to the update chat.

## Every session
1. **Nothing personal goes into the repo** (it is public). Findings, conclusions and his numbers live in this chat's
   history only. Don't write files about him, don't commit, unless he explicitly asks.
2. Read `DATA.md` for what every tab and field means, and `CHANGELOG.md` for what the app tracks now.
3. Pull the data you need (below), compute in code (never estimate figures in prose), answer.
4. Keep the chat's running picture current: when a number moves (TDEE, rate of loss, a lift's trend), say what it
   was, what it is now and why.

## Getting the data
Sheet: https://docs.google.com/spreadsheets/d/1_U71GY_ijYJU2xowaSR7cVgTeia8WWT4wfr9D_ZS6QA (view link).

- **Exact rows (preferred):** in the cloud browser open
  `https://docs.google.com/spreadsheets/d/1_U71GY_ijYJU2xowaSR7cVgTeia8WWT4wfr9D_ZS6QA/gviz/tq?tqx=out:html&sheet=<tab>`
  and read the table from the snapshot. Narrow wide tabs with `&tq=select%20B,C,...` (column letters as in the sheet)
  and rows with `where`, e.g. `&tq=select%20*%20where%20B%20%3E%3D%20'2026-12-20'`. Copy the rows into a CSV in the
  workspace, then analyse with Python.
- If the Google Sheets connector is connected (it needed re-authorising as of 2026-12-21), `get_values` is the fastest exact route.
- WebFetch on `.../gviz/tq?tqx=out:csv&sheet=<tab>` returns a **summary** by a small model: fine for a quick look,
  never for numbers you'll compute with.
- Ignore rows with `deleted` TRUE. Days before the owner's `startDate` setting were cleared on purpose.

Most useful tabs: `daily` (one row per day: calories, protein, carbs, fat, weightLb, steps, habits, workout volume,
exercises, drinks, supplements), `weight`, `foodlog`, `set` (every set: exercise, weight, reps, doneAt, variant, routine),
`session`, `hang` (finger training), `climb`, `run`, `stretch`, `tally`, `habitlog`.

## Methods (keep consistent across sessions)
- **TDEE from data** (needs ≥10 logged days and ≥8 weigh-ins): smooth weight with a 7-day EMA (or linear fit),
  TDEE = mean intake − (Δtrend lb × 3500 / days). Report a range. Before that, use the formula estimate in the log.
- **Formula TDEE:** Mifflin-St Jeor BMR + ~10% TEF + NEAT from steps (~0.04 kcal/step at his weight) + session costs
  (lifting ~250–400 kcal per 80 min, bouldering ~500 per 1.5 h).
- **Weight:** daily scale swings 1–3 lb; never conclude from fewer than 7 days. Low-carb days drop water/glycogen.
- **Strength:** per exercise, estimated 1RM (Epley: w × (1 + reps/30)) on top sets per session; compare like with like
  (same variant, same routine). Plateau = no e1RM gain over 3+ sessions.
- **Recomposition check:** weight trend vs. strength trend vs. waist (if he starts logging it).
- Separate days with estimate ranges (`caloriesLow/High`) and say how much they widen the answer.
- Say what's measured vs. assumed, give confidence, and name the data that would settle it.

## Tone
He's 20, lifts (PPL Routine A), climbs and does finger training (Block Lift Routine A). Direct, specific numbers,
short. Not medical advice: flag anything that looks like a health issue (supplement upper limits, very low intake
for long stretches) plainly and suggest a professional where it matters.

// One-time changes to the OWNER's data (habits, exercises, routine). The update chat adds an entry
// here instead of writing migration code. On every app start, migrate() (js/seed.js) applies each
// entry once, in order, on the owner's account only, and remembers its id in the setting
// `changesApplied`. Entries are never edited or removed once pushed: to undo, add a new entry.
//
// Ids: 'YYYY-MM-DD-short-name' (unique). Dates are local days (3 am boundary).
//
// Types (fields in brackets are optional):
//   addHabit      { habit: { id, name, kind: 'single'|'count', [target], [icon], [color], [days], [category: 'misc'], [supplements: true] } }
//                 Starts today (startOn); days defaults to every day; target 1 for single.
//   editHabit     { habitId, set: { ...fields } }               e.g. rename, change target, colour
//   stopHabit     { habitId, [on] }                              history kept; gone from `on` (default today) onward
//   deleteHabit   { habitId }                                    removes the habit AND its history (only when asked to remove it entirely)
//   addExercise   { exercise: { id, name, kind, group, [sets], [repMin], [repMax], [increment], [variants] },
//                   [toDays: 'Push Day'] }                       kind: weight | dumbbell | bodyweight | weighted_bw
//                 Also add its muscles to CATALOG in js/muscles.js (same lower-case name).
//   editExercise  { exerciseId, set: { ...fields } }            e.g. { name: 'New name' }, { note: 'Dumbbell' }, { sets: 3 } — id stays, history stays
//   removeExercise{ exerciseId, [fromDays: 'Push Day'] }         takes it off the plan (all days, or one day name); sets kept
//   setSetting    { key, value }                                 e.g. proteinGoal, schedule tweaks
//
// Icons: see ICONS in js/ui/common.js (pill, sparkle, water, teeth, finger, home, heart, leaf, protein, workout…).
// Colours: COLORS in js/ui/common.js (#32ADE6 cyan, #FF9500 orange, #BF5AF2 purple, #34C759 green, #FF2D55 pink, #FF3B30 red, #5856D6 indigo, #FFCC00 yellow).
export const CHANGES = [
  { id: '2026-12-22-rows-dumbbell-note', type: 'editExercise', exerciseId: 'ex_rows', set: { note: 'Dumbbell' } },
  { id: '2026-12-22-face-pulls-dumbbell-note', type: 'editExercise', exerciseId: 'ex_face-pulls', set: { note: 'Dumbbell' } },
  { id: '2026-12-22-pull-ups-3-sets', type: 'editExercise', exerciseId: 'ex_weighted-pull-ups', set: { sets: 3 } },
  { id: '2026-12-25-remove-misc-nicotine', type: 'deleteHabit', habitId: 'habit_misc-no-nicotine' },
  { id: '2026-12-25-remove-misc-weed', type: 'deleteHabit', habitId: 'habit_misc-no-weed-before-9' },
  // Example (kept as documentation, already applied by hand-written migrations in 3.4.4):
  // { id: '2026-12-20-creatine', type: 'addHabit', habit: { id: 'habit_creatine', name: 'Creatine', kind: 'single', icon: 'pill', color: '#BF5AF2' } },
];

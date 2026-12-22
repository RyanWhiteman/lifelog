// First-run data: the habits, schedule and exercises you gave me. Everything here can be
// changed in the Edit tab; this only runs once on a brand-new device with an empty sheet.
import * as store from './core/store.js';
import * as day from './core/day.js';
import * as D from './domain.js';
import * as auth from './core/auth.js';
import { isOwner } from './config.js';
import { factsFor } from './foodfacts.js';
import { musclesFor } from './muscles.js';
import { CHANGES } from './changes.js';

const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];
// Fixed ids, so two devices that both start fresh end up with the same records, not duplicates.
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const HABITS = [
  { name: 'Protein', kind: 'auto', auto: 'protein', manualFrom: '2000-01-01', icon: 'protein', color: '#0F766E' },
  { name: 'Workout', kind: 'auto', auto: 'workout', manualFrom: '2000-01-01', icon: 'workout', color: '#C2410C' },
  { name: 'Water (1 gallon+)', kind: 'count', target: 3, icon: 'water', color: '#1565C0' },
  { name: 'Teeth', kind: 'count', target: 2, icon: 'teeth', color: '#7B1FA2' },
  { name: 'Finger training', kind: 'count', target: 2, icon: 'finger', color: '#AD1457', category: 'misc' },
  { name: 'Clean room', kind: 'single', icon: 'home', color: '#2E7D32' },
];

const EXERCISES = {
  push: [
    ['Flat Dumbbell Press', 'dumbbell', 3, 6, 10, 5],
    ['Seated Shoulder Press', 'dumbbell', 3, 6, 10, 5],
    ['Dips', 'weighted_bw', 3, 6, 10, 5],
    ['Flys', 'weight', 3, 10, 15, 5],
    ['Delt Raises', 'dumbbell', 3, 10, 15, 2.5],
    ['Tricep Pushdowns', 'weight', 3, 10, 15, 5],
    ['Weighted Decline Sit Ups', 'weight', 3, 10, 15, 5],
  ],
  pull: [
    ['Weighted Pull Ups', 'weighted_bw', 4, 4, 6, 2.5],
    ['Face Pulls', 'weight', 3, 12, 15, 5],
    ['Rows', 'weight', 3, 8, 12, 5],
    ['Incline Curls', 'dumbbell', 3, 8, 12, 2.5],
    ['Toe to Bars', 'bodyweight', 3, 8, 15, 1],
  ],
  legs: [
    ['Leg Press', 'weight', 3, 8, 12, 10],
    ['RDL', 'weight', 3, 6, 10, 10],
    ['Leg Curl', 'weight', 3, 8, 12, 5],
    ['Leg Extension', 'weight', 3, 8, 12, 5],
    ['Seated Calf Raises', 'weight', 3, 10, 15, 5],
  ],
};

// A brand-new account has nothing in it yet; the welcome screen lets each person choose.
export function needsSetup() {
  return !store.setting('seeded', false) && !store.all('habit').length && !store.all('exercise').length;
}

// Start empty: just the basics, everything else is added in the Edit tab.
export async function seedEmpty() {
  const rest = { name: 'Rest Day', exercises: [], run: false, climb: false, finger: false };
  await store.setSetting('schedule', { 0: rest, 1: rest, 2: rest, 3: rest, 4: rest, 5: rest, 6: rest });
  await store.setSetting('proteinGoal', [150, 150, 150, 150, 150, 150, 150]);
  await store.setSetting('fingerSetsPerGrip', 3);
  await store.setSetting('grips', ['Half crimp', 'Open hand']);
  await store.setSetting('runsPerWeek', [2, 3]);
  await store.setSetting('startDate', day.today());
  await store.setSetting('seeded', true);
}

// The owner's personal routine: push/pull/legs, climbing, finger training and these habits.
// Only offered to the owner's account (OWNER_USERNAMES in config.js); everyone else starts empty.
export function canUseOwnerRoutine() {
  return isOwner(auth.current()?.username);
}

export async function seedExample() {
  if (!canUseOwnerRoutine()) return false;

  let order = 0;
  for (const h of HABITS) {
    await store.put('habit', { ...h, target: h.target || 1, days: ALL_DAYS, order: order++ }, { id: `habit_${slug(h.name)}` });
  }

  const ids = { push: [], pull: [], legs: [] };
  for (const group of Object.keys(EXERCISES)) {
    for (const [name, kind, sets, repMin, repMax, increment] of EXERCISES[group]) {
      const r = await store.put('exercise', { name, kind, sets, repMin, repMax, increment, group, region: D.regionOf({ name, group }) }, { id: `ex_${slug(name)}` });
      ids[group].push(r.id);
    }
  }

  const push = { name: 'Push Day', exercises: ids.push, run: false, climb: false, finger: false };
  const pull = { name: 'Pull Day', exercises: ids.pull, run: false, climb: true, finger: true };
  const legs = { name: 'Leg Day', exercises: ids.legs, run: false, climb: false, finger: false };
  const rest = { name: 'Rest Day', exercises: [], run: false, climb: false, finger: false };
  await store.setSetting('schedule', {
    0: push, 1: legs, 2: pull, 3: push, 4: legs, 5: rest, 6: pull,
  });
  await store.setSetting('proteinGoal', [150, 150, 150, 150, 150, 150, 150]);
  await store.setSetting('fingerSetsPerGrip', 3);
  await store.setSetting('grips', ['Half crimp', 'Open hand']);
  await store.setSetting('runsPerWeek', [2, 3]);
  if (!store.setting('startDate', null)) await store.setSetting('startDate', day.today());
  await store.setSetting('seeded', true);
  await migrate();
  return true;
}

const BEERS = { name: 'Beers', icon: 'beer', iconAuto: false, color: '#FF9F0A', limit: null, order: 0, group: 'drinks' };
const LIQUOR = { name: 'Liquor', icon: 'drink', iconAuto: false, color: '#BF5AF2', limit: null, order: 1, group: 'drinks' };
async function addDrinkCounters() {
  if (!store.get('counter_beers')) await store.put('counter', BEERS, { id: 'counter_beers' });
  if (!store.get('counter_liquor')) await store.put('counter', LIQUOR, { id: 'counter_liquor' });
}
const ALL = [0, 1, 2, 3, 4, 5, 6];
// True on the owner's account: his routine's exercises are there.
const hasOwnerRoutine = () => Boolean(store.get('ex_weighted-pull-ups') && !store.get('ex_weighted-pull-ups').deleted);

function scheduleText(sched) {
  return [0, 1, 2, 3, 4, 5, 6].map((wd) => {
    const p = sched[wd] || {};
    const names = (p.exercises || []).map((id) => store.data(id)?.name).filter(Boolean);
    const extra = [p.climb && 'climbing', p.finger && 'finger training'].filter(Boolean);
    return `${day.DAY_SHORT[wd]}: ${p.name || 'Rest Day'}${names.length || extra.length ? ` (${[...extra, ...names].join(', ')})` : ''}`;
  }).join(' | ');
}

// One-off fixes to records that already hold data. Safe to run on every start.
export async function migrate() {
  // 2.2.0: Face Pulls count as back (pull day), not shoulders. Applied once per record.
  for (const r of store.all('exercise')) {
    if (/face ?pull/i.test(r.data.name || '') && r.data.region === 'shoulders' && !r.data.regionFix) {
      await store.put('exercise', { region: 'back', regionFix: 1 }, { id: r.id });
    }
  }
  // 3.1.0: no habit ticks itself any more. From today they are ticked by hand; earlier days keep
  // the automatic ticks they had, so history and streaks stay as they were.
  for (const r of store.all('habit')) {
    if ((r.data.kind === 'auto' || r.data.autoFinger) && !r.data.manualFrom) {
      await store.put('habit', { manualFrom: day.today() }, { id: r.id });
    }
  }
  // 3.2.0: things to tally on the home screen. Added once; deleting them later is respected.
  if (!store.setting('countersSeeded', false)) {
    if (!store.all('counter').length) {
      await addDrinkCounters();
    }
    await store.setSetting('countersSeeded', true);
  }
  // 3.4.0: tallies are Beers and Liquor (counted per day); Cigarettes and the combined Drinks go.
  if (!store.setting('tallies34', false)) {
    for (const id of ['counter_cigarettes', 'counter_drinks']) {
      if (!store.get(id)) continue;
      for (const t of store.all('tally').filter((t) => t.data.counterId === id)) await store.remove(t.id);
      await store.remove(id);
    }
    if (store.setting('countersSeeded', false)) await addDrinkCounters();
    await store.setSetting('tallies34', true);
  }
  // 3.4.0: runs are no longer part of any day's plan; add one from the Workout tab when you run.
  const sched = store.setting('schedule', null);
  if (sched && Object.values(sched).some((p) => p?.run)) {
    await store.setSetting('schedule', Object.fromEntries(Object.entries(sched).map(([k, p]) => [k, { ...p, run: false }])));
  }
  if (hasOwnerRoutine()) {
    // the current plans, saved and named so whole training cycles can be analysed
    const s2 = store.setting('schedule', {});
    if (!store.get('routine_ppl-a')) {
      const first = store.all('session').map((r) => r.date).sort()[0] || day.today();
      await store.put('routine', { name: 'PPL Routine A', kind: 'gym', startedOn: first, schedule: s2, scheduleText: scheduleText(s2), notes: 'Push / pull / legs, 6 days a week, Friday rest. Climbing and finger training on pull days.' }, { id: 'routine_ppl-a' });
      await store.setSetting('activeRoutine', 'routine_ppl-a');
    }
    if (!store.get('routine_block-a')) {
      const grips = store.setting('grips', ['Half crimp', 'Open hand']);
      const per = store.setting('fingerSetsPerGrip', 3);
      const first = store.all('fingerset').map((r) => r.date).sort()[0] || day.today();
      await store.put('routine', { name: 'Block Lift Routine A', kind: 'finger', startedOn: first, grips, setsPerGrip: per, protocol: `Block lift, 20 mm edge, one hand at a time, ${per} sets per hand for each grip (${grips.join(', ')}), 10 s hangs, after climbing on pull days` }, { id: 'routine_block-a' });
      await store.setSetting('activeFingerRoutine', 'routine_block-a');
    }
    // rope or straight bar on pushdowns
    const tp = store.get('ex_tricep-pushdowns');
    if (tp && !tp.deleted && !tp.data.variants) await store.put('exercise', { variants: ['Rope', 'Straight bar'] }, { id: tp.id });
    // personal targets: 20-year-old man, 5'10"
    if (!store.setting('profile', null)) await store.setSetting('profile', { sex: 'male', age: 20, heightIn: 70, activity: 'active' });
    // misc habits: the finger one (and anything named misc) plus two new one-tap ones from today
    if (!store.setting('misc34', false)) {
      for (const h of store.all('habit')) {
        if ((h.id === 'habit_finger-training' || /misc/i.test(h.data.name || '')) && h.data.category !== 'misc') await store.put('habit', { category: 'misc' }, { id: h.id });
      }
      let order = Math.max(0, ...store.all('habit').map((h) => Number(h.data.order) || 0)) + 1;
      const today = day.today();
      for (const [id, name, icon, color] of [['habit_misc-no-nicotine', 'Misc (no nicotine)', 'heart', '#FF375F'], ['habit_misc-no-weed-before-9', 'Misc (no weed before 9:00)', 'leaf', '#30C759']]) {
        if (!store.get(id)) await store.put('habit', { name, kind: 'single', target: 1, icon, iconAuto: false, color, days: ALL, order: order++, category: 'misc', startOn: today, manualFrom: today }, { id });
      }
      await store.setSetting('misc34', true);
    }
  }
  // 3.4.3: Skin care (twice a day) and Vitamins (ticking it adds js/supplements.js to nutrition)
  if (hasOwnerRoutine() && !store.setting('habits343', false)) {
    let order = Math.max(0, ...store.all('habit').map((h) => Number(h.data.order) || 0)) + 1;
    const today = day.today();
    if (!store.get('habit_skin-care')) await store.put('habit', { name: 'Skin care', kind: 'count', target: 2, icon: 'sparkle', iconAuto: false, color: '#32ADE6', days: ALL_DAYS, order: order++, startOn: today, manualFrom: today }, { id: 'habit_skin-care' });
    if (!store.get('habit_vitamins')) await store.put('habit', { name: 'Vitamins', kind: 'single', target: 1, icon: 'pill', iconAuto: false, color: '#FF9500', days: ALL_DAYS, order: order++, startOn: today, manualFrom: today, supplements: true }, { id: 'habit_vitamins' });
    await store.setSetting('habits343', true);
  }
  // 3.4.4: Creatine, a one-tap daily habit
  if (hasOwnerRoutine() && !store.setting('habits344', false)) {
    const order = Math.max(0, ...store.all('habit').map((h) => Number(h.data.order) || 0)) + 1;
    const today = day.today();
    if (!store.get('habit_creatine')) await store.put('habit', { name: 'Creatine', kind: 'single', target: 1, icon: 'pill', iconAuto: false, color: '#BF5AF2', days: ALL_DAYS, order, startOn: today, manualFrom: today }, { id: 'habit_creatine' });
    await store.setSetting('habits344', true);
  }
  // 3.4.2: rename decline sit ups (same record, so history stays)
  const ds = store.get('ex_weighted-decline-sit-ups');
  if (ds && !ds.deleted && ds.data.name === 'Weighted Decline Sit Ups') await store.put('exercise', { name: 'Weighted Twisting Decline Sit Ups' }, { id: ds.id });
  // Research passes: a food with researched facts (js/foodfacts.js) or an exercise with researched
  // muscles (js/muscles.js) comes off the needsReview list in the sheet.
  for (const r of store.all('food')) {
    const facts = factsFor(r.data.name);
    if (facts && r.data.needsReview !== false) await store.put('food', { needsReview: false, researchedAs: facts.matchedAs || '', researchSource: facts.source || '', researchedOn: day.today() }, { id: r.id });
  }
  for (const r of store.all('exercise')) {
    if (r.data.needsReview && musclesFor(r.data)) await store.put('exercise', { needsReview: false, region: D.regionOf({ ...r.data, region: null }) }, { id: r.id });
  }
  // 3.4.1: the owner asked to delete everything before Dec 20, 2026 (yesterday's workout and the
  // habits it marked missed). Fixed date, runs once; deleted rows stay in the sheet marked deleted.
  if (hasOwnerRoutine() && day.today() >= '2026-12-20' && !store.setting('cleared20261220', false)) {
    await D.clearBefore('2026-12-20');
    await store.setSetting('cleared20261220', true);
  }
  // 3.7.0: measurements got left/right thighs; copy a single `thigh` into both (kept for history).
  for (const r of store.all('measure')) {
    if (Number(r.data.thigh) > 0 && !(Number(r.data.thighL) > 0) && !(Number(r.data.thighR) > 0)) await store.put('measure', { thighL: Number(r.data.thigh), thighR: Number(r.data.thigh) }, { id: r.id });
  }
  // js/changes.js: declarative one-time changes from the update chat (owner only).
  if (hasOwnerRoutine()) await applyChanges();
  // 3.1.0: one summary row per day for the sheet's `daily` tab (rebuilt when DAILY_V changes).
  if (store.setting('dailyV', 0) !== D.DAILY_V) {
    const dates = [...new Set(store.everything().filter((r) => r.date && r.type !== 'daily' && !r.deleted).map((r) => r.date))];
    await D.refreshDaily(dates);
    await store.setSetting('dailyV', D.DAILY_V);
  }
}

// Applies each entry of CHANGES (js/changes.js) once, in order; ids are remembered in `changesApplied`.
// An entry that fails is skipped (and retried on the next start) so one bad entry can't block the rest.
export async function applyChanges(list = CHANGES) {
  const done = new Set(store.setting('changesApplied', []));
  const today = day.today();
  const schedule = () => ({ ...store.setting('schedule', {}) });
  for (const c of list) {
    if (!c || !c.id || done.has(c.id)) continue;
    try {
      if (c.type === 'addHabit') {
        const h = c.habit; const id = h.id || `habit_${slug(h.name)}`;
        if (!store.get(id) || store.get(id).deleted) {
          const order = Math.max(0, ...store.all('habit').map((r) => Number(r.data.order) || 0)) + 1;
          const { id: _x, ...data } = h;
          await store.put('habit', { kind: 'single', target: 1, days: ALL_DAYS, iconAuto: !h.icon, order, startOn: today, manualFrom: today, ...data }, { id });
        }
      } else if (c.type === 'editHabit') {
        if (store.get(c.habitId)) await store.put('habit', c.set, { id: c.habitId });
      } else if (c.type === 'stopHabit') {
        if (store.get(c.habitId)) await store.put('habit', { endedOn: c.on || today, archived: true }, { id: c.habitId });
      } else if (c.type === 'addExercise') {
        const e = c.exercise; const id = e.id || `ex_${slug(e.name)}`;
        if (!store.get(id) || store.get(id).deleted) {
          const { id: _x, ...data } = e;
          await store.put('exercise', { sets: 3, repMin: 8, repMax: 12, increment: 5, ...data, region: data.region || D.regionOf({ name: e.name, group: e.group }) }, { id });
        }
        if (c.toDays) {
          const s = schedule();
          for (const k of Object.keys(s)) if (s[k] && s[k].name === c.toDays && !(s[k].exercises || []).includes(id)) s[k] = { ...s[k], exercises: [...(s[k].exercises || []), id] };
          await store.setSetting('schedule', s);
        }
      } else if (c.type === 'editExercise') {
        if (store.get(c.exerciseId)) await store.put('exercise', c.set, { id: c.exerciseId });
      } else if (c.type === 'removeExercise') {
        const s = schedule();
        for (const k of Object.keys(s)) if (s[k] && (!c.fromDays || s[k].name === c.fromDays)) s[k] = { ...s[k], exercises: (s[k].exercises || []).filter((x) => x !== c.exerciseId) };
        await store.setSetting('schedule', s);
      } else if (c.type === 'setSetting') {
        await store.setSetting(c.key, c.value);
      } else {
        console.warn('Unknown change type', c);
        continue;
      }
      done.add(c.id);
      await store.setSetting('changesApplied', [...done]);
    } catch (err) {
      console.warn('Change failed, will retry next start:', c.id, err);
    }
  }
}

// First-run data: the habits, schedule and exercises you gave me. Everything here can be
// changed in the Edit tab; this only runs once on a brand-new device with an empty sheet.
import * as store from './core/store.js';
import * as day from './core/day.js';
import * as D from './domain.js';
import * as auth from './core/auth.js';
import { isOwner } from './config.js';

const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];
// Fixed ids, so two devices that both start fresh end up with the same records, not duplicates.
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const HABITS = [
  { name: 'Protein', kind: 'auto', auto: 'protein', manualFrom: '2000-01-01', icon: 'protein', color: '#0F766E' },
  { name: 'Workout', kind: 'auto', auto: 'workout', manualFrom: '2000-01-01', icon: 'workout', color: '#C2410C' },
  { name: 'Water (1 gallon+)', kind: 'count', target: 3, icon: 'water', color: '#1565C0' },
  { name: 'Teeth', kind: 'count', target: 2, icon: 'teeth', color: '#7B1FA2' },
  { name: 'Finger training', kind: 'count', target: 2, icon: 'finger', color: '#AD1457' },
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

  const push = { name: 'Push Day', exercises: ids.push, run: true, climb: false, finger: false };
  const pull = { name: 'Pull Day', exercises: ids.pull, run: false, climb: true, finger: true };
  const legs = { name: 'Leg Day', exercises: ids.legs, run: false, climb: false, finger: false };
  const rest = { name: 'Rest Day', exercises: [], run: true, climb: false, finger: false };
  await store.setSetting('schedule', {
    0: push, 1: legs, 2: pull, 3: push, 4: legs, 5: rest, 6: pull,
  });
  await store.setSetting('proteinGoal', [150, 150, 150, 150, 150, 150, 150]);
  await store.setSetting('fingerSetsPerGrip', 3);
  await store.setSetting('grips', ['Half crimp', 'Open hand']);
  await store.setSetting('runsPerWeek', [2, 3]);
  if (!store.setting('startDate', null)) await store.setSetting('startDate', day.today());
  await store.setSetting('seeded', true);
  return true;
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
      await store.put('counter', { name: 'Cigarettes', icon: 'cigarette', iconAuto: false, color: '#8E8E93', limit: null, order: 0 }, { id: 'counter_cigarettes' });
      await store.put('counter', { name: 'Drinks', icon: 'drink', iconAuto: false, color: '#BF5AF2', limit: null, order: 1 }, { id: 'counter_drinks' });
    }
    await store.setSetting('countersSeeded', true);
  }
  // 3.1.0: one summary row per day for the sheet's `daily` tab (rebuilt when DAILY_V changes).
  if (store.setting('dailyV', 0) !== D.DAILY_V) {
    const dates = [...new Set(store.everything().filter((r) => r.date && r.type !== 'daily' && !r.deleted).map((r) => r.date))];
    await D.refreshDaily(dates);
    await store.setSetting('dailyV', D.DAILY_V);
  }
}

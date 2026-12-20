// Domain logic: nutrition math, habit rules, training recommendations and stats helpers.
// Pure functions over the store, so the UI (and future apps) can reuse them.
import * as store from './core/store.js';
import * as day from './core/day.js';
import { USDA_KEY } from './config.js';

// ======================= Nutrition =======================
export const NUTRIENTS = [
  { key: 'calories', label: 'Calories', unit: 'kcal', usda: [1008, 2047, 2048] },
  { key: 'protein', label: 'Protein', unit: 'g', usda: [1003] },
  { key: 'carbs', label: 'Carbs', unit: 'g', usda: [1005] },
  { key: 'fat', label: 'Fat', unit: 'g', usda: [1004] },
  { key: 'fiber', label: 'Fiber', unit: 'g', usda: [1079] },
  { key: 'sugar', label: 'Sugar', unit: 'g', usda: [2000, 1063] },
  { key: 'addedSugar', label: 'Added sugar', unit: 'g', usda: [1235] },
  { key: 'satFat', label: 'Saturated fat', unit: 'g', usda: [1258] },
  { key: 'transFat', label: 'Trans fat', unit: 'g', usda: [1257] },
  { key: 'cholesterol', label: 'Cholesterol', unit: 'mg', usda: [1253] },
  { key: 'sodium', label: 'Sodium', unit: 'mg', usda: [1093] },
  { key: 'potassium', label: 'Potassium', unit: 'mg', usda: [1092] },
  { key: 'calcium', label: 'Calcium', unit: 'mg', usda: [1087] },
  { key: 'iron', label: 'Iron', unit: 'mg', usda: [1089] },
  { key: 'magnesium', label: 'Magnesium', unit: 'mg', usda: [1090] },
  { key: 'vitaminC', label: 'Vitamin C', unit: 'mg', usda: [1162] },
  { key: 'vitaminD', label: 'Vitamin D', unit: 'mcg', usda: [1114] },
];

// A food preset stores the label as written: nutrients for `per` grams (any amount).
export function nutrientsFor(food, grams) {
  const per = Number(food.per) || 100;
  const f = grams / per;
  const out = {};
  for (const n of NUTRIENTS) {
    const v = Number(food.n?.[n.key]);
    if (Number.isFinite(v)) out[n.key] = round(v * f, n.unit === 'kcal' ? 0 : 1);
  }
  return out;
}

export function round(v, dp = 1) {
  const m = 10 ** dp;
  return Math.round(v * m) / m;
}

export function dayTotals(date) {
  const t = {};
  for (const r of store.onDate('foodlog', date)) {
    for (const [k, v] of Object.entries(r.data.n || {})) t[k] = (t[k] || 0) + Number(v || 0);
  }
  return t;
}

export function proteinGoal(date) {
  const goals = store.setting('proteinGoal', [150, 150, 150, 150, 150, 150, 150]);
  return Number(goals[day.weekday(date)]) || 0;
}

export function recentFoods(limit = 4) {
  const seen = new Map();
  const logs = store.all('foodlog').sort((a, b) => b.updatedAt - a.updatedAt);
  for (const l of logs) {
    const id = l.data.foodId || l.data.mealId;
    if (id && !seen.has(id) && store.get(id)) seen.set(id, store.get(id));
    if (seen.size >= limit) break;
  }
  return [...seen.values()];
}

export function searchFoods(q) {
  const s = q.trim().toLowerCase();
  const foods = store.all('food');
  if (!s) return foods.sort((a, b) => a.data.name.localeCompare(b.data.name));
  const words = s.split(/\s+/);
  return foods
    .filter((f) => words.every((w) => f.data.name.toLowerCase().includes(w)))
    .sort((a, b) => a.data.name.toLowerCase().indexOf(s) - b.data.name.toLowerCase().indexOf(s));
}

// Food lookup: USDA FoodData Central (plain foods) plus Open Food Facts (branded products).
// Both are asked at once; whichever answers is used, USDA results first.
async function usdaOnly(query) {
  const key = store.setting('usdaKey', '') || USDA_KEY || 'DEMO_KEY';
  const base = `https://api.nal.usda.gov/fdc/v1/foods/search?api_key=${encodeURIComponent(key)}`;
  let res = await fetch(`${base}&pageSize=10&query=${encodeURIComponent(query)}`).catch(() => null);
  if (res && res.status === 400) {
    res = await fetch(base, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ query, pageSize: 10 }) }).catch(() => null);
  }
  if (!res || !res.ok) throw new Error(res ? `USDA ${res.status}` : 'USDA unreachable');
  const json = await res.json();
  return (json.foods || []).map((f) => {
    const n = {};
    for (const def of NUTRIENTS) {
      for (const id of def.usda) {
        const hit = (f.foodNutrients || []).find((x) => x.nutrientId === id);
        if (hit && n[def.key] == null) n[def.key] = round(Number(hit.value) || 0, def.unit === 'kcal' ? 0 : 2);
      }
    }
    const brand = f.brandName || f.brandOwner || '';
    return { name: titleCase(f.description), brand, per: 100, n, source: 'USDA' };
  });
}

// Open Food Facts reports per 100 g, minerals in grams.
const OFF_MAP = [
  ['calories', 'energy-kcal_100g', 1], ['protein', 'proteins_100g', 1], ['carbs', 'carbohydrates_100g', 1], ['fat', 'fat_100g', 1],
  ['fiber', 'fiber_100g', 1], ['sugar', 'sugars_100g', 1], ['addedSugar', 'added-sugars_100g', 1], ['satFat', 'saturated-fat_100g', 1],
  ['transFat', 'trans-fat_100g', 1], ['cholesterol', 'cholesterol_100g', 1000], ['sodium', 'sodium_100g', 1000],
  ['potassium', 'potassium_100g', 1000], ['calcium', 'calcium_100g', 1000], ['iron', 'iron_100g', 1000],
  ['magnesium', 'magnesium_100g', 1000], ['vitaminC', 'vitamin-c_100g', 1000], ['vitaminD', 'vitamin-d_100g', 1e6],
];
async function offOnly(query) {
  const url = `https://search.openfoodfacts.org/search?q=${encodeURIComponent(query)}&page_size=12&fields=product_name,brands,nutriments`;
  const res = await fetch(url).catch(() => null);
  if (!res || !res.ok) throw new Error('Open Food Facts unreachable');
  const json = await res.json();
  return (json.hits || [])
    .filter((h) => h.product_name && h.nutriments && h.nutriments['energy-kcal_100g'] != null)
    .map((h) => {
      const n = {};
      for (const [k, src, mult] of OFF_MAP) {
        const v = Number(h.nutriments[src]);
        if (Number.isFinite(v)) n[k] = round(v * mult, k === 'calories' ? 0 : 2);
      }
      const brand = (Array.isArray(h.brands) ? h.brands[0] : h.brands || '').replace(/^[a-z]{2}:/, '').replace(/-/g, ' ');
      return { name: h.product_name, brand: titleCase(brand), per: 100, n, source: 'Open Food Facts' };
    });
}

export async function usdaSearch(query) {
  const [u, o] = await Promise.allSettled([usdaOnly(query), offOnly(query)]);
  const items = [...(u.status === 'fulfilled' ? u.value : []), ...(o.status === 'fulfilled' ? o.value : [])];
  if (!items.length) {
    if (!navigator.onLine) throw new Error('You are offline. Food lookup needs a connection.');
    if (u.status === 'rejected' && o.status === 'rejected') throw new Error('The food databases did not answer. Try again in a bit, or enter the label manually.');
  }
  return items;
}

function titleCase(s = '') {
  return s.toLowerCase().replace(/(^|[\s,(])([a-z])/g, (m, a, b) => a + b.toUpperCase());
}

// ======================= Schedule & training =======================
export function scheduleFor(date) {
  const sched = store.setting('schedule', {});
  const d = sched[day.weekday(date)] || { name: 'Rest Day', exercises: [] };
  return { ...d, exercises: (d.exercises || []).filter((id) => store.get(id)) };
}

export function isRestDay(plan) {
  return !plan.exercises.length && !plan.climb;
}

export function setsFor(date, exId) {
  return store
    .onDate('set', date)
    .filter((r) => r.data.exerciseId === exId)
    .sort((a, b) => a.data.idx - b.data.idx);
}

export function setId(date, exId, idx) {
  return `set:${date}:${exId}:${idx}`;
}

export function lastSession(exId, beforeDate) {
  const done = store.all('set').filter((r) => r.data.exerciseId === exId && r.data.done && r.date < beforeDate);
  if (!done.length) return null;
  const last = done.reduce((m, r) => (r.date > m ? r.date : m), '');
  return { date: last, sets: done.filter((r) => r.date === last).sort((a, b) => a.data.idx - b.data.idx).map((r) => r.data) };
}

export function bodyWeightOn(date) {
  const ws = store.all('weight').filter((r) => r.date <= date).sort((a, b) => (a.date < b.date ? 1 : -1));
  return ws.length ? Number(ws[0].data.lb) : null;
}

export function e1rm(weight, reps) {
  if (!reps) return 0;
  return weight * (1 + Math.min(reps, 15) / 30); // Epley
}

// Best estimated 1RM for an exercise on a date. For weighted body-weight moves the body weight
// is included in the math and then subtracted, so the number reads as "added weight".
export function sessionE1rm(ex, sets, date) {
  const bw = ex.kind === 'weighted_bw' ? bodyWeightOn(date) || 0 : 0;
  let best = 0;
  for (const s of sets) {
    if (!s.done) continue;
    const reps = Number(s.reps) || 0;
    const load = ex.kind === 'bodyweight' ? reps : (Number(s.weight) || 0) + bw;
    const v = ex.kind === 'bodyweight' ? reps : e1rm(load, reps);
    if (v > best) best = v;
  }
  return ex.kind === 'weighted_bw' ? best - bw : best;
}

export function history(exId) {
  const ex = store.data(exId);
  if (!ex) return [];
  const byDate = new Map();
  for (const r of store.all('set')) {
    if (r.data.exerciseId !== exId || !r.data.done) continue;
    if (!byDate.has(r.date)) byDate.set(r.date, []);
    byDate.get(r.date).push(r.data);
  }
  return [...byDate.entries()]
    .sort((a, b) => (a[0] < b[0] ? -1 : 1))
    .map(([date, sets]) => ({ date, sets: sets.sort((a, b) => a.idx - b.idx), e1rm: sessionE1rm(ex, sets, date) }));
}

// Suggest today's target from your own last session (double progression).
export function recommend(ex, last) {
  if (!last || !last.sets.length) return null;
  const sets = last.sets.filter((s) => s.done);
  if (!sets.length) return null;
  const weights = sets.map((s) => Number(s.weight) || 0);
  const reps = sets.map((s) => Number(s.reps) || 0);
  const top = Math.max(...weights);
  const minReps = Math.min(...reps);
  const repMax = Number(ex.repMax) || 12;
  const repMin = Number(ex.repMin) || 6;
  const inc = Number(ex.increment) || 5;
  if (ex.kind === 'bodyweight') {
    return { weight: 0, reps: Math.min(minReps + 1, Math.max(repMax, minReps + 1)), sets: sets.length };
  }
  if (minReps >= repMax) return { weight: top + inc, reps: repMin, sets: sets.length, up: true };
  return { weight: top, reps: Math.min(minReps + 1, repMax), sets: sets.length };
}

// Linear trend of your recent sessions, damped, projected forward `weeks`.
export function projection(points, weeks = 8) {
  const pts = points.slice(-12);
  if (pts.length < 3) return null;
  const xs = pts.map((p) => day.daysBetween(pts[0].date, p.date));
  const ys = pts.map((p) => p.value);
  const n = xs.length;
  const mx = xs.reduce((a, b) => a + b, 0) / n;
  const my = ys.reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let den = 0;
  for (let i = 0; i < n; i++) {
    num += (xs[i] - mx) * (ys[i] - my);
    den += (xs[i] - mx) ** 2;
  }
  if (!den) return null;
  const slope = Math.max(0, num / den) * 0.75; // progress slows as you get stronger
  const lastX = xs[n - 1];
  const fit = my + (num / den) * (lastX - mx);
  const startVal = Math.max(fit, ys[n - 1] * 0.98);
  const endDate = day.addDays(pts[n - 1].date, weeks * 7);
  return { fromDate: pts[n - 1].date, from: startVal, toDate: endDate, to: startVal + slope * weeks * 7, perWeek: slope * 7 };
}

// ======================= Climbing =======================
export function climbMetrics(climbs) {
  const sent = climbs.filter((c) => c.sent);
  const grades = sent.map((c) => Number(c.grade) || 0);
  return {
    peak: grades.length ? Math.max(...grades) : null,
    vpoints: grades.reduce((a, b) => a + b, 0),
    sends: sent.length,
    total: climbs.length,
  };
}

// ======================= Finger training =======================
export const fingerSetId = (date, grip, hand, idx) => `fs:${date}:${grip}:${hand}:${idx}`;

export function fingerSets(date) {
  return store.onDate('fingerset', date).map((r) => r.data);
}

export function lastFinger(grip, beforeDate) {
  const sets = store.all('fingerset').filter((r) => r.data.grip === grip && r.data.done && r.date < beforeDate);
  if (!sets.length) return null;
  const last = sets.reduce((m, r) => (r.date > m ? r.date : m), '');
  const s = sets.filter((r) => r.date === last).map((r) => r.data);
  const feel = store.data(`ff:${last}`)?.feel || null;
  return { date: last, weight: Math.max(...s.map((x) => Number(x.weight) || 0)), sets: s, feel };
}

export function fingerSuggestion(grip, date) {
  const last = lastFinger(grip, date);
  if (!last) return null;
  const step = 2.5; // about 1 kg
  return last.feel === 'solid' ? last.weight + step : last.weight;
}

// ======================= Habits =======================
export function habitsFor(date) {
  // Days before you started using the app don't count as missed.
  const start = store.setting('startDate', null);
  if (start && date < start) return [];
  const wd = day.weekday(date);
  return store
    .all('habit')
    .filter((h) => (h.data.days || [0, 1, 2, 3, 4, 5, 6]).includes(wd) && !h.data.archived)
    .sort((a, b) => (a.data.order ?? 0) - (b.data.order ?? 0));
}

export const habitLogId = (habitId, date) => `hl:${habitId}:${date}`;

export function workoutProgress(date) {
  const plan = scheduleFor(date);
  const session = store.data(`ses:${date}`);
  const run = store.data(`run:${date}`);
  if (isRestDay(plan) && !exercisesForDay(date).length) {
    if (!plan.run) return { rest: true, done: true, progress: 1, label: 'Rest day' };
    const ran = Boolean(run && (run.durationSec || run.distance));
    return { rest: true, done: ran, progress: ran ? 1 : 0, label: ran ? 'Run logged' : 'Run planned' };
  }
  const parts = exercisesForDay(date);
  let doneCount = parts.filter((id) => setsFor(date, id).some((s) => s.data.done)).length;
  let total = parts.length;
  if (plan.climb) {
    total += 1;
    if (store.onDate('climb', date).length || store.data(`cs:${date}`)?.durationMs) doneCount += 1;
  }
  const finished = Boolean(session?.finishedAt);
  return {
    rest: false,
    done: finished || (total > 0 && doneCount >= total),
    progress: total ? doneCount / total : 0,
    label: finished ? 'Finished' : `${doneCount} of ${total}`,
  };
}

export function fingerAutoDone(date) {
  const plan = scheduleFor(date);
  return Boolean(plan.finger) && fingerSets(date).some((s) => s.done);
}

export function habitStatus(habit, date) {
  const h = habit.data;
  const target = Math.max(1, Number(h.target) || 1);
  const manual = Number(store.data(habitLogId(habit.id, date))?.count) || 0;
  if (h.kind === 'auto' && h.auto === 'protein') {
    const goal = proteinGoal(date);
    const p = dayTotals(date).protein || 0;
    return { kind: 'auto', done: goal > 0 && p >= goal, progress: goal ? Math.min(1, p / goal) : 0, label: `${Math.round(p)} / ${goal} g`, title: `${h.name} ${goal} g` };
  }
  if (h.kind === 'auto' && h.auto === 'workout') {
    const w = workoutProgress(date);
    const plan = scheduleFor(date);
    return { kind: 'auto', done: w.done, progress: w.progress, label: w.label, title: `${h.name} · ${plan.name.replace(/ Day$/, '')}` };
  }
  const auto = h.autoFinger && fingerAutoDone(date) ? 1 : 0;
  const count = Math.min(target, manual + auto);
  return { kind: h.kind === 'single' ? 'single' : 'count', count, manual, auto, target, done: count >= target, progress: count / target, autoAvailable: Boolean(h.autoFinger && scheduleFor(date).finger), title: h.name };
}

export async function bumpHabit(habit, date, delta) {
  const st = habitStatus(habit, date);
  const maxManual = st.target - st.auto;
  const next = Math.max(0, Math.min(maxManual, (st.manual || 0) + delta));
  await store.put('habitlog', { habitId: habit.id, count: next }, { id: habitLogId(habit.id, date), date });
}

// ======================= Series helpers for charts =======================
export function rangeStart(range, endDate) {
  const map = { '1M': 30, '3M': 91, '6M': 182, '1Y': 365 };
  if (range === 'All') {
    const dates = store.everything().map((r) => r.date).filter(Boolean).sort();
    return dates[0] || day.addDays(endDate, -30);
  }
  return day.addDays(endDate, -(map[range] || 91) + 1);
}

export function movingAverage(points, window = 7) {
  return points.map((p, i) => {
    const from = day.addDays(p.date, -(window - 1));
    const win = points.filter((q) => q.date >= from && q.date <= p.date);
    return { date: p.date, value: win.reduce((a, b) => a + b.value, 0) / win.length };
  });
}

// Maintenance estimate: average intake minus the energy implied by the weight trend change.
export function maintenance(from, to) {
  const weights = store.between('weight', from, to).map((r) => ({ date: r.date, value: Number(r.data.lb) })).sort((a, b) => (a.date < b.date ? -1 : 1));
  const days = [];
  for (let d = from; d <= to; d = day.addDays(d, 1)) {
    const t = dayTotals(d);
    if (t.calories) days.push(t.calories);
  }
  if (weights.length < 8 || days.length < 10) return null;
  const avg = movingAverage(weights, 7);
  const span = day.daysBetween(avg[0].date, avg[avg.length - 1].date);
  if (span < 10) return null;
  const change = avg[avg.length - 1].value - avg[6 < avg.length ? 6 : 0].value;
  const intake = days.reduce((a, b) => a + b, 0) / days.length;
  return Math.round(intake - (change * 3500) / span);
}

export function streak(habit, endDate) {
  let cur = 0;
  let d = endDate;
  // Today counts only if already done.
  if (!habitStatus(habit, d).done) d = day.addDays(d, -1);
  while (true) {
    const wd = day.weekday(d);
    const active = (habit.data.days || []).includes(wd);
    if (active) {
      if (habitStatus(habit, d).done) cur++;
      else break;
    }
    d = day.addDays(d, -1);
    if (cur > 2000 || d < '2020-01-01') break;
  }
  return cur;
}

// ======================= Strength index =======================
// Each exercise is measured against its own starting point (= 100), so very different lifts
// (leg press vs curls) can be averaged into one trend for a muscle group, a split or overall.
export const REGIONS = [
  { key: 'chest', label: 'Chest', color: '#FF9F0A' },
  { key: 'back', label: 'Back', color: '#0A84FF' },
  { key: 'shoulders', label: 'Shoulders', color: '#BF5AF2' },
  { key: 'arms', label: 'Arms', color: '#FF375F' },
  { key: 'legs', label: 'Legs', color: '#30D158' },
  { key: 'core', label: 'Core', color: '#FFD60A' },
];
export const SPLITS = [
  { key: 'push', label: 'Push', color: '#FF9F0A' },
  { key: 'pull', label: 'Pull', color: '#0A84FF' },
  { key: 'legs', label: 'Legs', color: '#30D158' },
];
export const UPPER = ['chest', 'back', 'shoulders', 'arms'];

export function guessRegion(name = '') {
  const s = name.toLowerCase();
  if (/leg|squat|lunge|rdl|deadlift|calf|calves|hip thrust|glute|hamstring|quad|step ?up/.test(s)) return 'legs';
  if (/sit ?up|crunch|\bab(s|\b)|core|plank|toe.?to|knee raise|leg raise|hollow|russian twist/.test(s)) return 'core';
  if (/face ?pull|rear ?delt|reverse fl/.test(s)) return 'back';
  if (/shoulder|delt|lateral|raise|overhead|ohp|military|arnold|shrug/.test(s)) return 'shoulders';
  if (/pull.?up|chin.?up|\brows?\b|row$|\blats?\b|lat ?pull|pull.?down|\bback\b|deadlift/.test(s)) return 'back';
  if (/\bcurls?\b|tricep|bicep|pushdown|push.?down|skull|kickback|hammer/.test(s)) return 'arms';
  if (/press|bench|fly|flye|dip|push.?up|chest|pec/.test(s)) return 'chest';
  return null; // unknown: falls back to the day's general body part
}

// Body part used by the charts: set by you, else recognised from the name, else the general
// body part of the day it was added on (push = chest, pull = back, legs = legs).
const SPLIT_REGION = { push: 'chest', pull: 'back', legs: 'legs' };
export function regionOf(ex) {
  return ex.region || guessRegion(ex.name) || SPLIT_REGION[ex.group] || 'core';
}

export function splitKeyOfPlan(plan) {
  const n = (plan?.name || '').toLowerCase();
  return n.includes('push') ? 'push' : n.includes('pull') ? 'pull' : n.includes('leg') ? 'legs' : null;
}

// Exercises shown on a day: the weekday plan plus any added just for that day.
export function exercisesForDay(date) {
  const plan = scheduleFor(date);
  const extra = (store.data(`ses:${date}`)?.extra || []).filter((id) => store.get(id));
  return [...new Set([...plan.exercises, ...extra])];
}

// ======================= Meals (food combos) =======================
export function mealTotals(items) {
  const n = {};
  let grams = 0;
  for (const it of items) {
    const food = it.foodId ? store.data(it.foodId) : null;
    const g = Number(it.grams) || 0;
    grams += g;
    const part = food ? nutrientsFor(food, g) : it.n || {};
    for (const [k, v] of Object.entries(part)) n[k] = round((n[k] || 0) + Number(v || 0), k === 'calories' ? 0 : 1);
  }
  return { n, grams };
}

export function ingredientsText(items) {
  return items.map((it) => `${it.name} (${Number(it.grams) || 0} g)`).join(', ');
}

export function searchMeals(q) {
  const s = q.trim().toLowerCase();
  const meals = store.all('meal');
  if (!s) return meals.sort((a, b) => a.data.name.localeCompare(b.data.name));
  return meals.filter((m) => m.data.name.toLowerCase().includes(s) || (m.data.ingredients || '').toLowerCase().includes(s));
}

export function splitOf(ex, exId) {
  if (ex.group && SPLITS.some((s) => s.key === ex.group)) return ex.group;
  const sched = store.setting('schedule', {});
  for (const d of Object.values(sched)) {
    if ((d.exercises || []).includes(exId)) {
      const n = (d.name || '').toLowerCase();
      if (n.includes('push')) return 'push';
      if (n.includes('pull')) return 'pull';
      if (n.includes('leg')) return 'legs';
    }
  }
  const r = regionOf(ex);
  return r === 'back' ? 'pull' : r === 'legs' ? 'legs' : 'push';
}

// Strength for one session: best estimated 1RM including body weight for body-weight moves.
export function sessionStrength(ex, sets, date) {
  const bw = ex.kind === 'weighted_bw' ? bodyWeightOn(date) || 170 : 0;
  let best = 0;
  for (const s of sets) {
    if (!s.done) continue;
    const reps = Number(s.reps) || 0;
    const v = ex.kind === 'bodyweight' ? reps : e1rm((Number(s.weight) || 0) + bw, reps);
    if (v > best) best = v;
  }
  return best;
}

let seriesCache = { key: '', map: new Map() };
export function strengthSeries(exId) {
  // cached per data version: cheap to call many times while rendering
  const ver = store.version();
  if (seriesCache.key !== ver) seriesCache = { key: ver, map: new Map() };
  if (seriesCache.map.has(exId)) return seriesCache.map.get(exId);
  const ex = store.data(exId);
  const byDate = new Map();
  for (const r of store.all('set')) {
    if (r.data.exerciseId !== exId || !r.data.done) continue;
    if (!byDate.has(r.date)) byDate.set(r.date, []);
    byDate.get(r.date).push(r.data);
  }
  const out = ex ? [...byDate.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([date, sets]) => ({ date, value: sessionStrength(ex, sets, date) })).filter((p) => p.value > 0) : [];
  seriesCache.map.set(exId, out);
  return out;
}

// Index for a set of exercises over a date range. Baseline = each exercise's level at the range start.
export function strengthIndex(exIds, from, to) {
  const span = day.daysBetween(from, to);
  const step = span <= 35 ? 1 : span <= 200 ? 7 : 14;
  const per = exIds.map((id) => {
    const s = strengthSeries(id).filter((p) => p.date <= to);
    if (!s.length) return null;
    const before = s.filter((p) => p.date <= from);
    // baseline: best of the last two sessions at/before the start, else the first two in range
    const basePts = before.length ? before.slice(-2) : s.slice(0, 2);
    const base = Math.max(...basePts.map((p) => p.value));
    return base > 0 ? { id, s, base, start: before.length ? from : s[0].date } : null;
  }).filter(Boolean);
  if (!per.length) return { points: [], change: null, exercises: [] };
  const points = [];
  for (let t = from; t <= to; t = day.addDays(t, step)) points.push(t);
  if (points[points.length - 1] !== to) points.push(to);
  const series = [];
  for (const t of points) {
    const vals = [];
    for (const e of per) {
      if (t < e.start) continue;
      const upto = e.s.filter((p) => p.date <= t);
      if (!upto.length) continue;
      // smooth a little: best of the last two sessions
      const recent = upto.slice(-2).map((p) => p.value);
      vals.push((Math.max(...recent) / e.base) * 100);
    }
    if (vals.length) series.push({ date: t, value: vals.reduce((a, b) => a + b, 0) / vals.length });
  }
  const last = series[series.length - 1];
  const exercises = per.map((e) => {
    const upto = e.s.filter((p) => p.date <= to);
    const cur = Math.max(...upto.slice(-2).map((p) => p.value));
    return { id: e.id, change: (cur / e.base - 1) * 100, current: cur, sessions: e.s.filter((p) => p.date >= from).length };
  });
  return { points: series, change: last ? last.value - 100 : null, exercises };
}

export function exercisesIn(filter) {
  // only exercises you actually have
  return store.all('exercise').filter((e) => filter(e.data, e.id));
}

export function personalBest(exId) {
  const ex = store.data(exId);
  const h = history(exId);
  if (!ex || !h.length) return null;
  let best = h[0];
  for (const x of h) if (x.e1rm > best.e1rm) best = x;
  let heavy = null;
  for (const x of h) for (const s of x.sets) if (!heavy || (Number(s.weight) || 0) > heavy.weight) heavy = { weight: Number(s.weight) || 0, reps: s.reps, date: x.date };
  return { e1rm: best.e1rm, date: best.date, heavy, sessions: h.length };
}

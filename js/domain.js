// Domain logic: nutrition math, habit rules, training recommendations and stats helpers.
// Pure functions over the store, so the UI (and future apps) can reuse them.
import * as store from './core/store.js';
import { supplementStack } from './supplements.js';
import * as day from './core/day.js';
import { USDA_KEY } from './config.js';
import { factsFor } from './foodfacts.js';

// ======================= Nutrition =======================
// group: where the nutrient sits in the drill-down (macro › carbs/fat parts › minerals, vitamins).
// dv: FDA Daily Value for adults (a target, or a ceiling when limit is true).
export const NUTRIENTS = [
  { key: 'calories', label: 'Calories', unit: 'kcal', usda: [1008, 2047, 2048], group: 'macro', color: '#FF375F' },
  { key: 'protein', label: 'Protein', unit: 'g', usda: [1003], group: 'macro', color: '#FF9F0A' },
  { key: 'carbs', label: 'Carbs', unit: 'g', usda: [1005], group: 'macro', color: '#0A84FF' },
  { key: 'fat', label: 'Fat', unit: 'g', usda: [1004], group: 'macro', color: '#BF5AF2' },
  { key: 'fiber', label: 'Fiber', unit: 'g', usda: [1079], group: 'carbs', dv: 28 },
  { key: 'sugar', label: 'Sugar', unit: 'g', usda: [2000, 1063], group: 'carbs' },
  { key: 'addedSugar', label: 'Added sugar', unit: 'g', usda: [1235], group: 'carbs', dv: 50, limit: true },
  { key: 'satFat', label: 'Saturated fat', unit: 'g', usda: [1258], group: 'fat', dv: 20, limit: true },
  { key: 'transFat', label: 'Trans fat', unit: 'g', usda: [1257], group: 'fat' },
  { key: 'cholesterol', label: 'Cholesterol', unit: 'mg', usda: [1253], group: 'fat', dv: 300, limit: true },
  { key: 'sodium', label: 'Sodium', unit: 'mg', usda: [1093], group: 'mineral', dv: 2300, limit: true },
  { key: 'potassium', label: 'Potassium', unit: 'mg', usda: [1092], group: 'mineral', dv: 4700 },
  { key: 'calcium', label: 'Calcium', unit: 'mg', usda: [1087], group: 'mineral', dv: 1300 },
  { key: 'iron', label: 'Iron', unit: 'mg', usda: [1089], group: 'mineral', dv: 18 },
  { key: 'magnesium', label: 'Magnesium', unit: 'mg', usda: [1090], group: 'mineral', dv: 420 },
  { key: 'vitaminC', label: 'Vitamin C', unit: 'mg', usda: [1162], group: 'vitamin', dv: 90 },
  { key: 'vitaminD', label: 'Vitamin D', unit: 'mcg', usda: [1114], group: 'vitamin', dv: 20 },
  // added in 3.0
  { key: 'monoFat', label: 'Monounsaturated fat', unit: 'g', usda: [1292], group: 'fat' },
  { key: 'polyFat', label: 'Polyunsaturated fat', unit: 'g', usda: [1293], group: 'fat' },
  { key: 'zinc', label: 'Zinc', unit: 'mg', usda: [1095], group: 'mineral', dv: 11 },
  { key: 'phosphorus', label: 'Phosphorus', unit: 'mg', usda: [1091], group: 'mineral', dv: 1250 },
  { key: 'selenium', label: 'Selenium', unit: 'mcg', usda: [1103], group: 'mineral', dv: 55 },
  { key: 'vitaminA', label: 'Vitamin A', unit: 'mcg', usda: [1106], group: 'vitamin', dv: 900 },
  { key: 'vitaminE', label: 'Vitamin E', unit: 'mg', usda: [1109], group: 'vitamin', dv: 15 },
  { key: 'vitaminK', label: 'Vitamin K', unit: 'mcg', usda: [1185], group: 'vitamin', dv: 120 },
  { key: 'thiamin', label: 'Thiamin (B1)', unit: 'mg', usda: [1165], group: 'vitamin', dv: 1.2 },
  { key: 'riboflavin', label: 'Riboflavin (B2)', unit: 'mg', usda: [1166], group: 'vitamin', dv: 1.3 },
  { key: 'niacin', label: 'Niacin (B3)', unit: 'mg', usda: [1167], group: 'vitamin', dv: 16 },
  { key: 'vitaminB6', label: 'Vitamin B6', unit: 'mg', usda: [1175], group: 'vitamin', dv: 1.7 },
  { key: 'folate', label: 'Folate', unit: 'mcg', usda: [1190, 1177], group: 'vitamin', dv: 400 },
  { key: 'vitaminB12', label: 'Vitamin B12', unit: 'mcg', usda: [1178], group: 'vitamin', dv: 2.4 },
];
export const nutrient = (key) => NUTRIENTS.find((n) => n.key === key);
export const nutrientsIn = (group) => NUTRIENTS.filter((n) => n.group === group);
const dpOf = (def) => (def.unit === 'kcal' ? 0 : def.dv && def.dv < 5 ? 2 : 1);

// Everything known about a food: what you typed wins; researched facts (js/foodfacts.js) fill
// the rest, scaled to the amount your label is for.
export function effectiveN(food) {
  const own = food?.n || {};
  const facts = factsFor(food?.name);
  if (!facts) return own;
  // facts are either for `per` grams, or (perServing) for one serving that weighs servingGrams
  const factsGrams = facts.perServing ? Number(facts.servingGrams) || null : Number(facts.per) || 100;
  let scale = null;
  if (food.gramsUnknown) scale = facts.perServing ? 1 : facts.servingGrams ? Number(facts.servingGrams) / factsGrams : null;
  else if (factsGrams) scale = (Number(food.per) || 100) / factsGrams;
  if (scale == null) return own;
  const out = {};
  for (const [k, v] of Object.entries(facts.n || {})) if (Number.isFinite(Number(v))) out[k] = Number(v) * scale;
  for (const [k, v] of Object.entries(own)) if (v !== '' && Number.isFinite(Number(v))) out[k] = Number(v);
  return out;
}

// True while a saved food still only has the basics (waiting for research).
export function foodNeedsResearch(food) {
  return Object.keys(effectiveN(food)).length < 10;
}

// A food preset stores the label as written: nutrients for `per` grams (any amount).
export function nutrientsFor(food, grams) {
  const per = Number(food.per) || 100;
  const f = grams / per;
  const src = effectiveN(food);
  const out = {};
  for (const n of NUTRIENTS) {
    const v = Number(src[n.key]);
    if (src[n.key] != null && src[n.key] !== '' && Number.isFinite(v)) out[n.key] = round(v * f, dpOf(n));
  }
  return out;
}

export function round(v, dp = 1) {
  const m = 10 ** dp;
  return Math.round(v * m) / m;
}

// Nutrients of one food-log entry. Calories, protein and whatever was known when you logged it
// stay frozen; nutrients learned later (research, or you filling in the preset) are added from
// the saved food, so past days gain vitamins without re-logging anything.
export function logNutrients(l) {
  const n = { ...(l.n || {}) };
  const add = (food, portion) => {
    if (!food || !(portion > 0)) return;
    const e = effectiveN(food);
    for (const def of NUTRIENTS) {
      if (def.key in (l.n || {})) continue;
      const v = Number(e[def.key]);
      if (e[def.key] != null && Number.isFinite(v)) n[def.key] = (n[def.key] || 0) + v * portion;
    }
  };
  if (l.items?.length) {
    for (const it of l.items) {
      const food = it.foodId ? store.data(it.foodId) : null;
      if (food) add(food, (Number(it.grams) || 0) / (Number(food.per) || 100));
    }
  } else if (l.foodId) {
    const food = store.data(l.foodId);
    if (food) add(food, l.portion != null ? Number(l.portion) : (Number(l.grams) || 0) / (Number(food.per) || 100));
  }
  return n;
}

// ---------- Estimates ----------
// When you're unsure you can give a low and a high number. `n` keeps the midpoint (so every total
// still works), and `nMin` / `nMax` keep the two ends for the nutrients that had a range.
export const RANGE_KEYS = ['calories', 'protein'];
const toNum = (v) => Number(String(v ?? '').replace(',', '.'));
export function estimate(a, b) {
  const x = toNum(a);
  const y = toNum(b);
  if (!(x > 0) && !(y > 0)) return null;
  if (x > 0 && y > 0 && x !== y) {
    const lo = Math.min(x, y);
    const hi = Math.max(x, y);
    return { v: (lo + hi) / 2, lo, hi };
  }
  return { v: x > 0 ? x : y };
}
// Range of a saved food scaled to an amount: {} or { nMin, nMax, estimate: true }.
export function rangeFor(food, grams) {
  if (!food?.nMin && !food?.nMax) return {};
  const f = grams / (Number(food.per) || 100);
  const scale = (o) => Object.fromEntries(Object.entries(o || {}).map(([k, v]) => [k, round(Number(v) * f, k === 'calories' ? 0 : 1)]));
  return { nMin: scale(food.nMin), nMax: scale(food.nMax), estimate: true };
}
// [low, high] of one log entry for a nutrient (the same number twice when it was exact).
export function logRange(l, key, n = logNutrients(l)) {
  const v = Number(n[key]) || 0;
  return [l.nMin?.[key] != null ? Number(l.nMin[key]) : v, l.nMax?.[key] != null ? Number(l.nMax[key]) : v];
}
let rangeCache = { ver: -1, map: new Map() };
export function dayRange(date) {
  const ver = store.version();
  if (rangeCache.ver !== ver) rangeCache = { ver, map: new Map() };
  const hit = rangeCache.map.get(date);
  if (hit) return hit;
  const out = {};
  for (const k of RANGE_KEYS) out[k] = { lo: 0, hi: 0, est: false };
  for (const r of store.onDate('foodlog', date)) {
    const n = logNutrients(r.data);
    for (const k of RANGE_KEYS) {
      const [lo, hi] = logRange(r.data, k, n);
      out[k].lo += lo;
      out[k].hi += hi;
      if (hi > lo) out[k].est = true;
    }
  }
  const sup = supplementNutrients(date);
  for (const k of RANGE_KEYS) if (sup[k]) { out[k].lo += sup[k]; out[k].hi += sup[k]; }
  rangeCache.map.set(date, out);
  return out;
}

// Supplements: a habit with `supplements: true` (the Vitamins habit) adds the stack in
// js/supplements.js to the day's nutrition once it is ticked done.
export function supplementsTaken(date) {
  return store.all('habit').some((h) => h.data.supplements && !h.deleted && habitStatus(h, date).done);
}
export function supplementItems(date) {
  return supplementsTaken(date) ? supplementStack(date) : [];
}
export function supplementNutrients(date) {
  const t = {};
  for (const it of supplementItems(date)) for (const [k, v] of Object.entries(it.n || {})) t[k] = (t[k] || 0) + (Number(v) || 0);
  return t;
}

let totalsCache = { ver: -1, map: new Map() };
export function dayTotals(date) {
  const ver = store.version();
  if (totalsCache.ver !== ver) totalsCache = { ver, map: new Map() };
  const hit = totalsCache.map.get(date);
  if (hit) return hit;
  const t = {};
  for (const r of store.onDate('foodlog', date)) {
    for (const [k, v] of Object.entries(logNutrients(r.data))) t[k] = (t[k] || 0) + Number(v || 0);
  }
  for (const [k, v] of Object.entries(supplementNutrients(date))) t[k] = (t[k] || 0) + v;
  totalsCache.map.set(date, t);
  return t;
}

// One value per logged day for a nutrient, plus how much of what you ate has data for it.
export function nutrientDays(key, from, to) {
  const out = [];
  for (let d = from; d <= to; d = day.addDays(d, 1)) {
    const logs = store.onDate('foodlog', d);
    if (!logs.length && !supplementItems(d).length) continue;
    const t = dayTotals(d);
    const p = { date: d, value: round(t[key] || 0, 2) };
    if (RANGE_KEYS.includes(key)) {
      const r = dayRange(d)[key];
      p.lo = round(r.lo, 1);
      p.hi = round(r.hi, 1);
    }
    out.push(p);
  }
  return out;
}

// Each tap on a counter keeps its time: `times` (ms) and `timesLocal` ("08:14, 09:30") for the sheet.
// Adding one appends the time; taking one away removes the latest.
export function tapTimes(prev, next) {
  let times = [...(prev?.times || [])];
  const before = Number(prev?.count) || 0;
  if (next > before) for (let i = before; i < next; i++) times.push(Date.now());
  else times = times.slice(0, Math.max(0, times.length - (before - next)));
  const pad = (n) => String(n).padStart(2, '0');
  return { times, timesLocal: times.map((t) => { const x = new Date(t); return `${pad(x.getHours())}:${pad(x.getMinutes())}`; }).join(', ') };
}

// ======================= Tallies (cigarettes, drinks, anything you count) =======================
// `counter` = what you count (name, icon, color, optional daily limit, order, archived);
// `tally` (id `tally:<counterId>:<date>`) = how many that day.
export const tallyId = (counterId, date) => `tally:${counterId}:${date}`;
export const tallyCounters = () => store.all('counter').filter((c) => !c.data.archived).sort((a, b) => (a.data.order ?? 0) - (b.data.order ?? 0));
export const tallyOn = (counterId, date) => Number(store.data(tallyId(counterId, date))?.count) || 0;
export function tallyWeek(counterId, date) {
  let n = 0;
  for (let i = 0; i < 7; i++) n += tallyOn(counterId, day.addDays(date, -i));
  return n;
}
export function tallyDays(counterId, from, to) {
  const out = [];
  for (let d = from; d <= to; d = day.addDays(d, 1)) out.push({ date: d, value: tallyOn(counterId, d) });
  return out;
}
// Days before you started counting something aren't zeros.
export function tallyStart(counterId) {
  const c = store.get(counterId);
  const first = store.all('tally').filter((t) => t.data.counterId === counterId).map((t) => t.date).sort()[0];
  const made = c?.createdAt ? day.today(new Date(c.createdAt)) : null;
  return [first, made].filter(Boolean).sort()[0] || null;
}

// ======================= Routines =======================
// A routine is a named, saved version of a training plan ("PPL Routine A", "Block Lift Routine A").
// Sessions, sets and finger hangs are tagged with the active routine's name so a whole training
// cycle can be analysed later. Settings: activeRoutine (gym), activeFingerRoutine.
export const activeRoutine = (kind = 'gym') => {
  const id = store.setting(kind === 'finger' ? 'activeFingerRoutine' : 'activeRoutine', null);
  const r = id ? store.get(id) : null;
  return r && !r.deleted ? { id, ...r.data } : null;
};
export const routineTag = (kind = 'gym') => {
  const r = activeRoutine(kind);
  return r ? { routineId: r.id, routine: r.name } : {};
};

// ======================= Personal nutrition targets =======================
// Recommended intakes for men 19–30 from the National Academies DRI tables (RDA, or AI where no
// RDA exists). Profile (setting `profile`): { sex, age, heightIn, activity }.
const DRI_MALE_19_30 = {
  fiber: 38, vitaminA: 900, vitaminC: 90, vitaminD: 15, vitaminE: 15, vitaminK: 120, thiamin: 1.2, riboflavin: 1.3,
  niacin: 16, vitaminB6: 1.3, folate: 400, vitaminB12: 2.4, calcium: 1000, phosphorus: 700, magnesium: 400, iron: 8,
  zinc: 11, selenium: 55, potassium: 3400,
};
// 2023 DRI energy equations, men 19+ (age y, height cm, weight kg), by activity level.
const EER_MALE = {
  inactive: [753.07, 6.5, 14.1], low: [581.47, 8.3, 14.94], active: [1004.82, 6.52, 15.91], very: [-517.88, 15.61, 19.11],
};
export const ACTIVITY = { inactive: 'Inactive', low: 'Low active', active: 'Active', very: 'Very active' };
export const profile = () => store.setting('profile', null);
export function eer(date = day.today()) {
  const p = profile();
  if (!p || p.sex !== 'male' || !p.age || !p.heightIn) return null;
  const lb = bodyWeightOn(date);
  if (!lb) return null;
  const [k, h, w] = EER_MALE[p.activity || 'active'];
  return Math.round(k - 10.83 * p.age + h * p.heightIn * 2.54 + w * lb * 0.4536);
}
// { value, lo?, hi?, label, note } or null. Calories/carbs/fat use your energy need; protein uses
// your goal; vitamins and minerals use the DRI for your age and sex; anything else the FDA DV.
export function targetFor(key, date = day.today()) {
  const p = profile();
  const def = nutrient(key);
  const forYou = p && p.sex === 'male' && p.age >= 19 && p.age <= 30;
  const e = eer(date);
  if (key === 'calories') return e ? { value: e, label: 'Estimated need', note: `${ACTIVITY[p.activity || 'active']}, ${p.age} y, ${Math.floor(p.heightIn / 12)}′${p.heightIn % 12}″, ${Math.round(bodyWeightOn(date))} lb` } : null;
  if (key === 'protein') {
    const lb = bodyWeightOn(date);
    return { value: proteinGoal(date), label: 'Your goal', note: lb ? `Minimum for health: ${Math.round(lb * 0.4536 * 0.8)} g (0.8 g per kg)` : null };
  }
  if (key === 'carbs' && e) return { value: Math.round((e * 0.55) / 4), lo: Math.round((e * 0.45) / 4), hi: Math.round((e * 0.65) / 4), label: 'Recommended', note: '45–65% of calories (at least 130 g)' };
  if (key === 'fat' && e) return { value: Math.round((e * 0.275) / 9), lo: Math.round((e * 0.2) / 9), hi: Math.round((e * 0.35) / 9), label: 'Recommended', note: '20–35% of calories' };
  if (key === 'sodium') return { value: 2300, label: 'Upper limit', note: 'Adequate intake 1,500 mg', limit: true };
  if (forYou && DRI_MALE_19_30[key] != null) return { value: DRI_MALE_19_30[key], label: 'Recommended for you', note: `Men ${p.age >= 19 && p.age <= 30 ? '19–30' : ''}` };
  if (def?.dv) return { value: def.dv, label: def.limit ? 'Daily limit' : 'Daily value', limit: def.limit };
  return null;
}

// ======================= Clear history =======================
// Deletes every dated entry before `cutoff` (definitions like habits, foods and exercises stay).
export async function clearBefore(cutoff) {
  const recs = store.everything().filter((r) => r.date && r.date < cutoff && r.type !== 'setting');
  for (const r of recs) await store.remove(r.id);
  await store.setSetting('startDate', cutoff);
  return recs.length;
}

// ======================= Steps =======================
export const stepsOn = (date) => Number(store.data(`steps:${date}`)?.count) || 0;
export const stepGoal = () => Number(store.setting('stepGoal', 10000)) || 0;
export function stepDays(from, to) {
  return store.between('steps', from, to).filter((r) => Number(r.data.count) > 0).map((r) => ({ date: r.date, value: Number(r.data.count) })).sort((a, b) => (a.date < b.date ? -1 : 1));
}

export function nutrientCoverage(key, from, to) {
  let known = 0;
  let total = 0;
  for (const r of store.between('foodlog', from, to)) {
    const n = logNutrients(r.data);
    const kcal = Number(n.calories) || 0;
    total += kcal;
    if (key in n) known += kcal;
  }
  return total ? known / total : null;
}

export function topSources(key, from, to, limit = 6) {
  const m = new Map();
  for (const r of store.between('foodlog', from, to)) {
    const l = r.data;
    const parts = [];
    if (l.items?.length && !(key in (l.n || {}))) {
      for (const it of l.items) {
        const food = it.foodId ? store.data(it.foodId) : null;
        const v = food ? Number(effectiveN(food)[key]) * ((Number(it.grams) || 0) / (Number(food.per) || 100)) : NaN;
        if (Number.isFinite(v)) parts.push([it.name, v]);
      }
    } else {
      const v = Number(logNutrients(l)[key]);
      if (Number.isFinite(v)) parts.push([l.name || 'Quick add', v]);
    }
    for (const [name, v] of parts) m.set(name, (m.get(name) || 0) + v);
  }
  for (let dd = from; dd <= to; dd = day.addDays(dd, 1)) {
    for (const it of supplementItems(dd)) {
      const v = Number(it.n?.[key]);
      if (Number.isFinite(v)) m.set(it.name, (m.get(it.name) || 0) + v);
    }
  }
  return [...m.entries()].filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, limit).map(([name, value]) => ({ name, value }));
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
  ['monoFat', 'monounsaturated-fat_100g', 1], ['polyFat', 'polyunsaturated-fat_100g', 1], ['zinc', 'zinc_100g', 1000],
  ['phosphorus', 'phosphorus_100g', 1000], ['selenium', 'selenium_100g', 1e6], ['vitaminA', 'vitamin-a_100g', 1e6],
  ['vitaminE', 'vitamin-e_100g', 1000], ['vitaminK', 'vitamin-k_100g', 1e6], ['thiamin', 'vitamin-b1_100g', 1000],
  ['riboflavin', 'vitamin-b2_100g', 1000], ['niacin', 'vitamin-pp_100g', 1000], ['vitaminB6', 'vitamin-b6_100g', 1000],
  ['folate', 'vitamin-b9_100g', 1e6], ['vitaminB12', 'vitamin-b12_100g', 1e6],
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

// With a variant (e.g. Rope vs Straight bar), only sessions done that way count; sets saved before
// variants existed match any.
export function lastSession(exId, beforeDate, variant = null) {
  const done = store.all('set').filter((r) => r.data.exerciseId === exId && r.data.done && r.date < beforeDate && (!variant || !r.data.variant || r.data.variant === variant));
  if (!done.length) return null;
  const last = done.reduce((m, r) => (r.date > m ? r.date : m), '');
  return { date: last, sets: done.filter((r) => r.date === last).sort((a, b) => a.data.idx - b.data.idx).map((r) => r.data) };
}

export function lastVariant(exId, beforeDate) {
  const r = store.all('set').filter((s) => s.data.exerciseId === exId && s.data.done && s.data.variant && s.date < beforeDate).sort((a, b) => (a.date < b.date ? 1 : -1))[0];
  return r?.data.variant || null;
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
  // older sessions marked "felt solid" go up; otherwise go up once every hold of the last session was done
  if (last.feel === 'solid') return last.weight + step;
  if (last.feel === 'off') return last.weight;
  const per = Number(store.setting('fingerSetsPerGrip', 3)) || 3;
  return last.sets.filter((x) => Number(x.weight) >= last.weight).length >= per * 2 ? last.weight + step : last.weight;
}

// ======================= Habits =======================
export function habitsFor(date) {
  // Days before you started using the app don't count as missed.
  const start = store.setting('startDate', null);
  if (start && date < start) return [];
  const wd = day.weekday(date);
  return store
    .all('habit')
    .filter((h) => (h.data.days || [0, 1, 2, 3, 4, 5, 6]).includes(wd) && habitActiveOn(h, date))
    .sort((a, b) => (a.data.order ?? 0) - (b.data.order ?? 0));
}

// A habit counts from `startOn` (if set) until the day before `endedOn` (if set), so stopping
// one habit or starting a new one never changes the completion of other days. Old habits that
// were simply archived (no endedOn) are hidden everywhere, as before.
export function habitActiveOn(h, date) {
  const x = h.data;
  if (x.startOn && date < x.startOn) return false;
  if (x.endedOn) return date < x.endedOn;
  return !x.archived;
}
export const isMisc = (h) => h.data.category === 'misc';
export const miscHabits = () => store.all('habit').filter(isMisc).sort((a, b) => (a.data.startOn || '') < (b.data.startOn || '') ? -1 : 1);

// Misc completion per day: done / active misc habits that day (only days with at least one).
export function miscDays(from, to, ids = null) {
  const out = [];
  for (let d = from; d <= to; d = day.addDays(d, 1)) {
    const hs = habitsFor(d).filter((h) => isMisc(h) && (!ids || ids.includes(h.id)));
    if (!hs.length || d > day.today()) continue;
    const done = hs.filter((h) => habitStatus(h, d).done).length;
    out.push({ date: d, value: Math.round((done / hs.length) * 100), done, total: hs.length });
  }
  return out;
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

// A habit with `manualFrom` set is ticked by hand from that date on. Days before it keep the
// automatic ticks they had (protein goal reached, workout finished, finger training logged), so
// history and streaks don't change. All habits have been manual since 3.1.
export function habitStatus(habit, date) {
  const h = habit.data;
  const target = Math.max(1, Number(h.target) || 1);
  const manual = Number(store.data(habitLogId(habit.id, date))?.count) || 0;
  const byHand = Boolean(h.manualFrom) && date >= h.manualFrom;
  if (h.kind === 'auto' && !byHand) {
    if (h.auto === 'protein') {
      const goal = proteinGoal(date);
      const p = dayTotals(date).protein || 0;
      return { kind: 'auto', done: goal > 0 && p >= goal, progress: goal ? Math.min(1, p / goal) : 0, label: `${Math.round(p)} / ${goal} g`, title: `${h.name} ${goal} g` };
    }
    const w = workoutProgress(date);
    const plan = scheduleFor(date);
    return { kind: 'auto', done: w.done, progress: w.progress, label: w.label, title: `${h.name} · ${plan.name.replace(/ Day$/, '')}` };
  }
  const auto = h.autoFinger && !byHand && fingerAutoDone(date) ? 1 : 0;
  const count = Math.min(target, manual + auto);
  // a hint (never a tick) for habits tied to a number you can see elsewhere
  let hint = null;
  if (h.kind === 'auto' && h.auto === 'protein') hint = `${Math.round(dayTotals(date).protein || 0)} / ${proteinGoal(date)} g so far`;
  if (h.kind === 'auto' && h.auto === 'workout') hint = scheduleFor(date).name;
  if (h.supplements) {
    const n = supplementStack(date).length;
    hint = n ? `Adds ${n} supplement${n === 1 ? '' : 's'} to nutrition` : 'Adds to nutrition once your list is in';
  }
  return { kind: h.kind === 'count' ? 'count' : 'single', count, manual, auto, target, done: count >= target, progress: count / target, autoAvailable: Boolean(h.autoFinger && !byHand && scheduleFor(date).finger), title: h.name, hint };
}

export async function bumpHabit(habit, date, delta) {
  const st = habitStatus(habit, date);
  const maxManual = st.target - st.auto;
  const next = Math.max(0, Math.min(maxManual, (st.manual || 0) + delta));
  const id = habitLogId(habit.id, date);
  await store.put('habitlog', { habitId: habit.id, count: next, ...tapTimes(store.data(id), next) }, { id, date });
}

// ======================= Series helpers for charts =======================
export function rangeStart(range, endDate) {
  const map = { '1W': 7, '1M': 30, '3M': 91, '6M': 182, '1Y': 365 };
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
  if (/leg|squat|lunge|rdl|deadlift|calf|calves|hip thrust|glute|hamstring|quad|step ?up|jump/.test(s)) return 'legs';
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
  const lo = {};
  const hi = {};
  const est = new Set();
  let grams = 0;
  for (const it of items) {
    const food = it.foodId ? store.data(it.foodId) : null;
    const g = Number(it.grams) || 0;
    grams += g;
    const part = food ? nutrientsFor(food, g) : it.n || {};
    for (const [k, v] of Object.entries(part)) n[k] = round((n[k] || 0) + Number(v || 0), k === 'calories' ? 0 : 2);
    const r = food ? rangeFor(food, g) : {};
    for (const k of RANGE_KEYS) {
      const v = Number(part[k]) || 0;
      lo[k] = (lo[k] || 0) + (r.nMin?.[k] ?? v);
      hi[k] = (hi[k] || 0) + (r.nMax?.[k] ?? v);
      if (r.nMin?.[k] != null || r.nMax?.[k] != null) est.add(k);
    }
  }
  // range: only for nutrients where some ingredient was an estimate
  const range = est.size ? { nMin: Object.fromEntries([...est].map((k) => [k, round(lo[k], 1)])), nMax: Object.fromEntries([...est].map((k) => [k, round(hi[k], 1)])), estimate: true } : {};
  return { n, grams, range };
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

// ======================= One row per day (for analysis and future integrations) =======================
// A `daily` record (id `daily:<date>`) is a plain summary of everything logged that day, so the
// `daily` tab of the sheet can be read on its own: no joins, no app logic. It is rebuilt from the
// detailed records whenever that day changes; never edit it by hand, and never treat it as the
// source of truth. Bump DAILY_V when fields are added so old rows get rebuilt.
export const DAILY_V = 7;

// Body measurements, stored in INCHES (the unit switch only changes display/input), one `measure` record per
// day: id `m:<date>`, data { waist, neck, chest, armL, armR, thighL, thighR }. Records from 3.6.0 have a single
// `thigh`; it is kept and read as both thighs (measureValue).
export const MEASURES = [
  { key: 'waist', label: 'Waist', hint: 'At the navel, relaxed' },
  { key: 'neck', label: 'Neck', hint: 'Just below the Adam\'s apple' },
  { key: 'chest', label: 'Chest', hint: 'Across the nipples, arms down, after a normal breath out' },
  { key: 'armL', label: 'Left arm', hint: 'Biceps, flexed' },
  { key: 'armR', label: 'Right arm', hint: 'Biceps, flexed' },
  { key: 'thighL', label: 'Left thigh', hint: 'Quads, widest point, standing' },
  { key: 'thighR', label: 'Right thigh', hint: 'Quads, widest point, standing' },
];
export const CM_PER_IN = 2.54;
export const measureUnit = () => (store.setting('measureUnit', 'in') === 'cm' ? 'cm' : 'in');
export function measureValue(data, key) {
  if (!data) return null;
  const v = Number(data[key]);
  if (v > 0) return v;
  if ((key === 'thighL' || key === 'thighR') && Number(data.thigh) > 0) return Number(data.thigh);
  return null;
}

// Body fat from the latest waist + neck on or before `date`. Three published tape equations (men):
// - US Navy / DoD 2-site (Hodgdon & Beckett): 86.010·log10(waist − neck) − 70.041·log10(height) + 36.76; SEE ≈ 3.5%.
// - US Army 2023 one-site (DXA-validated, 1,904 soldiers): −26.97 − 0.12·weight(lb) + 1.99·waist(in). Needs a weigh-in.
// - Relative Fat Mass (Woolcott & Bergman 2018): 64 − 20·height/waist.
// The headline is the mean of Navy and Army (Navy alone without a weight); the range spans all three, at least ±2.5.
// More tape sites don't add much accuracy (the Army study found 3-site ≈ 1-site); calipers or DXA would.
export function bodyFat(date) {
  const p = profile() || {};
  if (p.sex && p.sex !== 'male') return null; // the women's equations need hip; not collected yet
  const heightIn = Number(p.heightIn) || 70;
  const rows = store.all('measure').filter((r) => r.date <= date && measureValue(r.data, 'waist') && measureValue(r.data, 'neck'))
    .sort((a, b) => (a.date < b.date ? 1 : -1));
  if (!rows.length) return null;
  const r = rows[0];
  const waist = measureValue(r.data, 'waist');
  const neck = measureValue(r.data, 'neck');
  if (waist - neck <= 0) return null;
  const lb = bodyWeightOn(r.date) || null;
  const navy = 86.010 * Math.log10(waist - neck) - 70.041 * Math.log10(heightIn) + 36.76;
  const army = lb ? -26.97 - 0.12 * lb + 1.99 * waist : null;
  const rfm = 64 - 20 * (heightIn / waist);
  const pct = Math.max(2, army != null ? (navy + army) / 2 : navy);
  const all = [navy, rfm, ...(army != null ? [army] : [])];
  const lo = Math.max(2, Math.min(...all, pct - 2.5));
  const hi = Math.max(...all, pct + 2.5);
  return {
    date: r.date, waist, neck, heightIn,
    navy: round1(navy), army: army != null ? round1(army) : null, rfm: round1(rfm), pct: round1(pct), lo: round1(lo), hi: round1(hi),
    fatLb: lb ? round1((lb * pct) / 100) : null, leanLb: lb ? round1(lb * (1 - pct / 100)) : null, weightLb: lb,
  };
}
const round1 = (v) => Math.round(v * 10) / 10;

export function measureHistory(date) {
  const rows = store.all('measure').filter((r) => r.date <= date).sort((a, b) => (a.date < b.date ? -1 : 1));
  const out = {};
  for (const m of MEASURES) {
    const vals = rows.filter((r) => measureValue(r.data, m.key)).map((r) => ({ date: r.date, v: measureValue(r.data, m.key) }));
    out[m.key] = { first: vals[0] || null, last: vals[vals.length - 1] || null, values: vals };
  }
  return out;
}
export function dailySummary(date) {
  const t = dayTotals(date);
  const rg = dayRange(date);
  const logs = store.onDate('foodlog', date);
  const habits = habitsFor(date);
  const plan = scheduleFor(date);
  const ses = store.data(`ses:${date}`);
  const sets = store.onDate('set', date).filter((s) => s.data.done);
  const climbs = store.onDate('climb', date);
  const sent = climbs.filter((c) => c.data.sent && c.data.grade != null).map((c) => Number(c.data.grade));
  const run = store.data(`run:${date}`);
  const r1 = (v) => (v == null ? null : round(Number(v), 1));
  const out = {
    v: DAILY_V,
    weekday: day.DAY_SHORT[day.weekday(date)],
    calories: logs.length ? Math.round(t.calories || 0) : null,
    caloriesLow: rg.calories.est ? Math.round(rg.calories.lo) : null,
    caloriesHigh: rg.calories.est ? Math.round(rg.calories.hi) : null,
    protein: logs.length ? r1(t.protein || 0) : null,
    proteinLow: rg.protein.est ? r1(rg.protein.lo) : null,
    proteinHigh: rg.protein.est ? r1(rg.protein.hi) : null,
    proteinGoal: proteinGoal(date),
    carbs: t.carbs != null ? r1(t.carbs) : null,
    fat: t.fat != null ? r1(t.fat) : null,
    fiber: t.fiber != null ? r1(t.fiber) : null,
    foodEntries: logs.length,
    quickAdds: logs.filter((l) => l.data.quick).length,
    weightLb: store.data(`w:${date}`) ? Number(store.data(`w:${date}`).lb) : null,
    ...Object.fromEntries(MEASURES.map((m) => [`${m.key}In`, measureValue(store.data(`m:${date}`), m.key)])),
    thighIn: (() => { const m = store.data(`m:${date}`); const l = measureValue(m, 'thighL'); const r = measureValue(m, 'thighR'); return l && r ? (l + r) / 2 : l || r || null; })(),
    ...(() => { const bf = store.data(`m:${date}`) ? bodyFat(date) : null; return bf && bf.date === date ? { bodyFatPct: bf.pct, bodyFatNavy: bf.navy, bodyFatArmy: bf.army, bodyFatRFM: bf.rfm, fatMassLb: bf.fatLb, leanMassLb: bf.leanLb } : { bodyFatPct: null, bodyFatNavy: null, bodyFatArmy: null, bodyFatRFM: null, fatMassLb: null, leanMassLb: null }; })(),
    steps: stepsOn(date) || null,
    habitsDone: habits.filter((h) => habitStatus(h, date).done).length,
    habitsTotal: habits.length,
    habitsMissed: habits.filter((h) => !habitStatus(h, date).done).map((h) => h.data.name).join(', '),
    plan: plan.name,
    workoutMinutes: ses?.durationMs ? Math.round(ses.durationMs / 60000) : null,
    setsDone: sets.length,
    volumeLb: Math.round(sets.reduce((a, s) => a + (Number(s.data.weight) || 0) * (Number(s.data.reps) || 0), 0)),
    exercises: [...new Set(sets.map((s) => store.data(s.data.exerciseId)?.name).filter(Boolean))].join(', '),
    climbs: climbs.length,
    climbSends: sent.length,
    climbPeakV: sent.length ? Math.max(...sent) : null,
    climbMinutes: store.data(`cs:${date}`)?.durationMs ? Math.round(store.data(`cs:${date}`).durationMs / 60000) : null,
    fingerHolds: fingerSets(date).filter((s) => s.done).length,
    runMiles: run?.distance ? Number(run.distance) : null,
    runMinutes: run?.durationSec ? r1(run.durationSec / 60) : null,
    runIncline: run?.incline != null && run?.incline !== '' ? Number(run.incline) : null,
    stretchMinutes: store.data(`stretch:${date}`)?.durationMs ? r1(store.data(`stretch:${date}`).durationMs / 60000) : null,
    routine: ses?.routine || (sets[0]?.data.routine ?? null),
    fingerRoutine: fingerSets(date).find((s) => s.routine)?.routine || null,
    miscDone: habits.filter((h) => isMisc(h) && habitStatus(h, date).done).length,
    supplementsTaken: supplementsTaken(date),
    supplements: supplementItems(date).map((it) => it.name).join(', '),
    miscTotal: habits.filter(isMisc).length,
  };
  // one column per counted thing, e.g. tally_cigarettes, tally_drinks
  for (const c of store.all('counter')) {
    const slug = String(c.data.name || c.id).toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
    const v = store.data(tallyId(c.id, date));
    out[`tally_${slug}`] = v ? Number(v.count) || 0 : null;
  }
  return out;
}

// Rebuild the daily rows for these dates (or for every date that has unsent changes).
export async function refreshDaily(dates) {
  const list = dates || [...new Set(store.dirtyRecords().filter((r) => r.date && r.type !== 'daily').map((r) => r.date))];
  let n = 0;
  const start = store.setting('startDate', null);
  for (const date of list) {
    try {
      // cleared or before you started: no summary row
      if (start && date < start) {
        if (store.get(`daily:${date}`) && !store.get(`daily:${date}`).deleted) await store.remove(`daily:${date}`);
        continue;
      }
      const next = dailySummary(date);
      const prev = store.data(`daily:${date}`);
      if (JSON.stringify(prev) !== JSON.stringify(next)) {
        await store.put('daily', next, { id: `daily:${date}`, date, merge: false });
        n++;
      }
    } catch (e) {
      console.warn('daily summary failed for', date, e);
    }
  }
  return n;
}

// ======================= Log book: everything logged on a day, in time order =======================
// One entry per thing you did, with its time (ms). Older entries without stamps fall back to when
// the record was created. Used by the log book on Today; handy for analysis too.
export const whenOf = (r) => Number(r.data?.loggedAtMs) || r.createdAt || 0;
export function dayEvents(date) {
  const ev = [];
  const add = (ms, kind, title, detail, extra = {}) => ms && ev.push({ ms: Number(ms), kind, title, detail, ...extra });
  for (const r of store.onDate('foodlog', date)) {
    const l = r.data;
    const kcal = l.nMin?.calories != null ? `${Math.round(l.nMin.calories)}–${Math.round(l.nMax.calories)}` : Math.round(Number(l.n?.calories) || 0);
    const pro = l.nMin?.protein != null ? `${round(l.nMin.protein, 1)}–${round(l.nMax.protein, 1)}` : round(Number(l.n?.protein) || 0, 1);
    add(whenOf(r), 'food', l.name || 'Food', `${kcal} kcal · ${pro} g protein${l.brand ? ` · ${l.brand}` : ''}`, { id: r.id });
  }
  for (const r of store.onDate('tally', date)) {
    const c = store.data(r.data.counterId);
    const times = r.data.times?.length ? r.data.times : Number(r.data.count) ? [whenOf(r)] : [];
    times.forEach((t, i) => add(t, 'tally', c?.name || 'Tally', r.data.times?.length ? `${i + 1} of ${r.data.count} today` : `${r.data.count} today`, { counterId: r.data.counterId, color: c?.color, icon: c?.icon }));
  }
  for (const r of store.onDate('habitlog', date)) {
    const h = store.data(r.data.habitId);
    if (!h || !Number(r.data.count)) continue;
    const times = r.data.times?.length ? r.data.times : [whenOf(r)];
    const target = Math.max(1, Number(h.target) || 1);
    times.forEach((t, i) => add(t, 'habit', h.name, target > 1 ? `Ticked ${i + 1} of ${target}` : 'Ticked', { color: h.color, icon: h.icon }));
  }
  const w = store.get(`w:${date}`);
  if (w && !w.deleted) add(whenOf(w), 'weight', 'Weight', `${w.data.lb} lb`);
  const ms = store.get(`m:${date}`);
  if (ms && !ms.deleted) {
    const parts = MEASURES.filter((m) => measureValue(ms.data, m.key)).map((m) => `${m.label} ${measureValue(ms.data, m.key)}"`);
    const bf = bodyFat(date);
    if (bf && bf.date === date) parts.push(`body fat ≈${bf.pct}%`);
    if (parts.length) add(whenOf(ms), 'weight', 'Measurements', parts.join(' · '));
  }
  const st = store.get(`steps:${date}`);
  if (st && !st.deleted) add(whenOf(st), 'steps', 'Steps', `${Number(st.data.count).toLocaleString('en-US')} steps`);
  const ses = store.data(`ses:${date}`);
  if (ses?.startedAt) add(ses.startedAt, 'workout', 'Workout started', ses.plan || scheduleFor(date).name);
  if (ses?.finishedAt) add(ses.finishedAt, 'workout', 'Workout finished', ses.durationMs ? `${Math.round(ses.durationMs / 60000)} min` : '');
  for (const r of store.onDate('set', date)) {
    if (!r.data.done) continue;
    const ex = store.data(r.data.exerciseId);
    const wt = Number(r.data.weight) || 0;
    const pre = ex?.kind === 'weighted_bw' || ex?.kind === 'bodyweight' ? '+' : '';
    add(r.data.doneAt || r.updatedAt, 'set', ex?.name || 'Set', `Set ${Number(r.data.idx) + 1} · ${ex?.kind === 'bodyweight' && !wt ? '' : `${pre}${wt} lb × `}${r.data.reps} reps`);
  }
  for (const r of store.onDate('climb', date)) add(whenOf(r), 'climb', `V${r.data.grade ?? '?'} ${r.data.sent ? 'sent' : 'attempt'}`, [store.data(r.data.locationId)?.name, r.data.note].filter(Boolean).join(' · '));
  const holds = store.onDate('fingerset', date).filter((r) => r.data.done);
  for (const r of holds) add(r.data.doneAt || r.updatedAt, 'finger', 'Finger hang', `${r.data.grip} · ${r.data.hand === 'L' ? 'left' : 'right'} · ${r.data.weight ?? 0} lb`);
  const run = store.data(`run:${date}`);
  if (run && (run.durationSec || run.distance)) add(Number(store.get(`run:${date}`).data.loggedAtMs) || store.get(`run:${date}`).updatedAt, 'run', 'Run', [run.distance && `${run.distance} mi`, run.durationSec && `${Math.round(run.durationSec / 60)} min`, run.incline != null && `${run.incline}% incline`].filter(Boolean).join(' · '));
  const str = store.get(`stretch:${date}`);
  if (str && !str.deleted && (str.data.durationMs || str.data.notes)) add(whenOf(str), 'stretch', 'Stretch', [str.data.durationMs && `${Math.round(str.data.durationMs / 60000)} min`, str.data.notes].filter(Boolean).join(' · '));
  return ev.sort((a, b) => a.ms - b.ms);
}

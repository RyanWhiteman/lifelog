import { html, useState, useMemo, useRef, useEffect } from '../../vendor/preact-htm.js';
import * as store from '../core/store.js';
import * as day from '../core/day.js';
import * as D from '../domain.js';
import { Icon, Sheet, toast, num, fmtW, compressImage, Page, haptic, AnimatedNumber, Ring, useLongPress, ContextMenu, habitColor, Toggle, HC, Segmented } from './common.js';
import { Spark, MiniBars } from './charts.js';

// ======================= Shared: week strip (sliding selection) =======================
export function WeekStrip({ date, setDate }) {
  const t = day.today();
  const days = day.weekOf(date);
  const sel = days.indexOf(date);
  return html`<div class="week" role="group" aria-label="Pick a day">
    <span class="week-ind" aria-hidden="true" style=${`transform:translateX(calc(${sel} * (100% + 6px)))`}></span>
    ${days.map((d) => {
      const future = d > t;
      let dot = 'transparent';
      if (!future) {
        const hs = D.habitsFor(d);
        if (hs.length) {
          const done = hs.filter((h) => D.habitStatus(h, d).done).length;
          dot = done === hs.length ? '#30D158' : done > 0 ? '#FFD60A' : d < t ? '#FF453A' : 'var(--faint)';
        }
      }
      return html`<button class=${(d === date ? 'sel ' : '') + (future ? 'future' : '')} disabled=${future} onClick=${() => { if (d !== date) { haptic('select'); setDate(d); } }} aria-pressed=${d === date} aria-label=${day.DAY_NAMES[day.weekday(d)] + ' ' + day.pretty(d)}>
        <span class="dn">${day.DAY_SHORT[day.weekday(d)]}</span>
        <span class="dd">${day.parse(d).getDate()}</span>
        <span class="dot" style=${`background:${dot}`}></span>
      </button>`;
    })}
  </div>`;
}

// Navigation-bar controls to move between weeks and jump back to today.
export function DateNav({ date, setDate }) {
  const t = day.today();
  const go = (d) => { haptic('select'); setDate(d); };
  return html`
    ${date !== t && html`<button class="glass-btn text" onClick=${() => go(t)}>Today</button>`}
    <button class="glass-btn" aria-label="Previous week" onClick=${() => go(day.addDays(date, -7))}><${Icon} name="left" size=${18} width=${2.4} /></button>
    <button class="glass-btn" aria-label="Next week" disabled=${date >= t} style=${date >= t ? 'opacity:.35' : ''} onClick=${() => go(day.addDays(date, 7) > t ? t : day.addDays(date, 7))}><${Icon} name="right" size=${18} width=${2.4} /></button>`;
}

export function dayTitle(date) {
  const t = day.today();
  if (date === t) return 'Today';
  if (date === day.addDays(t, -1)) return 'Yesterday';
  return day.DAY_NAMES[day.weekday(date)];
}

export function daySub(date) {
  const d = day.parse(date);
  return `${day.DAY_NAMES[d.getDay()]}, ${day.MONTHS[d.getMonth()]} ${d.getDate()}`;
}

// ======================= Food helpers =======================
export function Thumb({ food, lg }) {
  const photo = food?.photoId ? store.data(food.photoId)?.b64 : null;
  if (photo) return html`<img class=${'thumb' + (lg ? ' lg' : '')} src=${photo} alt="" />`;
  return html`<span class=${'thumb' + (lg ? ' lg' : '')} aria-hidden="true">${(food?.name || '?').slice(0, 1).toUpperCase()}</span>`;
}

// How a food is usually logged: by servings or by grams. Remembered per food (`logBy`); foods
// whose label is one serving (or a piece, cup, …) default to servings.
export const servingName = (f, n = 1) => {
  const u = f?.unitName && f.unitName !== 'serving' ? f.unitName : 'serving';
  return n === 1 ? u : `${u}s`;
};
export const canServe = (f) => Boolean(f?.gramsUnknown || (f?.unitName && Number(f?.unitGrams) > 0));
export const canWeigh = (f) => Boolean(f && !f.gramsUnknown);
export function logsByServing(f) {
  if (!canServe(f)) return false;
  if (!canWeigh(f)) return true;
  return f.logBy ? f.logBy === 'serving' : true;
}

export function perLabel(f) {
  const kcal = f.nMin?.calories != null ? `${rangeText(f.nMin.calories, f.nMax.calories)}` : num(Number(f.n?.calories) || 0);
  const pro = f.nMin?.protein != null ? `${rangeText(f.nMin.protein, f.nMax.protein, 1)}` : num(f.n?.protein, 1);
  const per = f.gramsUnknown ? `a ${servingName(f)}` : logsByServing(f) ? `a ${servingName(f)} (${fmtW(f.unitGrams)} g)` : `per ${fmtW(f.per || 100)} g`;
  // the numbers are stored for `per` grams; show them for one serving when that's how it's logged
  if (!f.gramsUnknown && logsByServing(f) && Number(f.unitGrams) !== Number(f.per || 100)) {
    const r = Number(f.unitGrams) / (Number(f.per) || 100);
    return `${f.brand ? f.brand + ' · ' : ''}${num((Number(f.n?.calories) || 0) * r)} kcal · ${num((Number(f.n?.protein) || 0) * r, 1)} g protein ${per}`;
  }
  return `${f.brand ? f.brand + ' · ' : ''}${kcal} kcal · ${pro} g protein ${per}`;
}

// Calories and protein: one number each, or a low and a high number when you're not sure.
// cal / pro are { a, b } strings (b is only used in range mode).
function EstFields({ cal, setCal, pro, setPro, est, prefix = '', onKey }) {
  const one = (label, unit, color, v, set) => html`<label class="qa-field" style=${`--qa:${color}`}><input inputmode="decimal" value=${v.a} onInput=${(e) => set({ ...v, a: e.target.value })} onKeyDown=${onKey} placeholder="0" aria-label=${prefix + label} /><span>${unit}</span></label>`;
  if (!est) return html`${one(prefix ? 'calories' : 'Calories', 'kcal', 'var(--pink)', cal, setCal)}${one(prefix ? 'protein' : 'Protein', 'g protein', 'var(--orange)', pro, setPro)}`;
  const two = (label, unit, color, v, set) => html`<div class="est-row" style=${`--qa:${color}`}>
    <span class="est-lbl" style=${`color:${color}`}>${label}</span>
    <label class="qa-field"><input inputmode="decimal" value=${v.a} onInput=${(e) => set({ ...v, a: e.target.value })} onKeyDown=${onKey} placeholder="low" aria-label=${`${label} low`} /></label>
    <span class="muted small">to</span>
    <label class="qa-field"><input inputmode="decimal" value=${v.b} onInput=${(e) => set({ ...v, b: e.target.value })} onKeyDown=${onKey} placeholder="high" aria-label=${`${label} high`} /><span>${unit}</span></label>
  </div>`;
  return html`${two('Calories', 'kcal', 'var(--pink)', cal, setCal)}${two('Protein', 'g', 'var(--orange)', pro, setPro)}`;
}

// Turn the two fields into nutrients: n (midpoint) plus nMin / nMax for anything given as a range.
function readEst(cal, pro, est) {
  const c = D.estimate(cal.a, est ? cal.b : '');
  const p = D.estimate(pro.a, est ? pro.b : '');
  const n = {};
  const nMin = {};
  const nMax = {};
  if (c) n.calories = Math.round(c.v);
  if (p) n.protein = D.round(p.v, 1);
  if (c?.lo != null) { nMin.calories = Math.round(c.lo); nMax.calories = Math.round(c.hi); }
  if (p?.lo != null) { nMin.protein = D.round(p.lo, 1); nMax.protein = D.round(p.hi, 1); }
  const ranged = Object.keys(nMin).length > 0;
  return { n, ranged, extra: ranged ? { nMin, nMax, estimate: true } : {} };
}
const rangeText = (lo, hi, dp = 0) => `${num(lo, dp)}–${num(hi, dp)}`;

// ======================= Food form: just calories and protein; the rest is optional =======================
export function FoodForm({ initial = {}, onSave, onCancel, allowTransient, saveLabel = 'Save food' }) {
  const [f, setF] = useState({ ...initial, n: { ...(initial.n || {}) }, per: initial.gramsUnknown ? '' : initial.per ?? '' });
  const [more, setMore] = useState(false);
  const [photo, setPhoto] = useState(initial.photoId ? store.data(initial.photoId)?.b64 : initial.photoB64 || null);
  const [asPreset, setAsPreset] = useState(true);
  const pair = (k) => (initial.nMin?.[k] != null && initial.nMax?.[k] != null ? { a: String(initial.nMin[k]), b: String(initial.nMax[k]) } : { a: initial.n?.[k] != null ? String(initial.n[k]) : '', b: '' });
  const [cal, setCal] = useState(pair('calories'));
  const [pro, setPro] = useState(pair('protein'));
  const [est, setEst] = useState(Boolean(initial.nMin && Object.keys(initial.nMin).length));
  const fileRef = useRef();
  const setN = (k, v) => setF({ ...f, n: { ...f.n, [k]: v === '' ? '' : Number(String(v).replace(',', '.')) } });
  const extra = D.NUTRIENTS.slice(2);
  const amountKnown = Number(String(f.per).replace(',', '.')) > 0;
  const [logBy, setLogBy] = useState(initial.logBy || 'serving');
  const filled = extra.filter((n) => f.n[n.key] !== undefined && f.n[n.key] !== '').length;

  async function pick(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setPhoto(await compressImage(file));
    } catch {
      toast('Could not read that photo');
    }
  }

  function submit() {
    const saving = allowTransient ? asPreset : true;
    const name = (f.name || '').trim().replace(/\s+/g, ' ');
    const head = readEst(cal, pro, est);
    const n = { ...Object.fromEntries(Object.entries(f.n).filter(([k, v]) => k !== 'calories' && k !== 'protein' && v !== '' && Number.isFinite(Number(v)))), ...head.n };
    if (saving && !name) { haptic('warn'); return toast('Give the food a name'); }
    if (n.calories == null && n.protein == null) { haptic('warn'); return toast('Enter calories or protein'); }
    const grams = Number(String(f.per).replace(',', '.')) > 0 ? Number(String(f.per).replace(',', '.')) : null;
    const { nMin, nMax, estimate, ...base } = f;
    const clean = { ...base, ...head.extra, name: name || 'Quick add', brand: (f.brand || '').trim(), notes: (f.notes || '').trim(), n, per: grams || 100, gramsUnknown: !grams };
    const ownUnit = f.unitName && f.unitName !== 'serving' && Number(f.unitGrams) > 0 && grams;
    if (!ownUnit) {
      clean.unitName = 'serving';
      clean.unitGrams = grams || 100;
    }
    clean.logBy = grams ? logBy : 'serving';
    onSave(clean, { photo, asPreset: saving });
  }

  return html`<div class="stack" style="gap:14px">
    <div class="row">
      <button class="thumb lg" style="border:0;padding:0;overflow:hidden" aria-label="Add a photo" onClick=${() => fileRef.current.click()}>
        ${photo ? html`<img src=${photo} alt="" style="width:100%;height:100%;object-fit:cover" />` : html`<${Icon} name="camera" size=${22} />`}
      </button>
      <input ref=${fileRef} type="file" accept="image/*" class="hidden" onChange=${pick} />
      <label class="field grow"><span>Name</span><input class="input" value=${f.name || ''} onInput=${(e) => setF({ ...f, name: e.target.value })} placeholder="e.g. Chicken breast, grilled" /></label>
    </div>
    <div class=${est ? 'stack' : 'grid2'} style="gap:8px"><${EstFields} cal=${cal} setCal=${setCal} pro=${pro} setPro=${setPro} est=${est} /></div>
    <button class="link-btn" style="align-self:flex-start;padding:0;margin-top:-6px" onClick=${() => { haptic('select'); setEst(!est); }}>${est ? 'I know the exact numbers' : 'Not sure? Enter a range'}</button>
    <label class="field"><span>Brand or restaurant (optional)</span><input class="input" value=${f.brand || ''} onInput=${(e) => setF({ ...f, brand: e.target.value })} placeholder="e.g. Chipotle, Kirkland, homemade" aria-label="Brand or restaurant" /></label>
    <label class="field"><span>Portion or notes (optional)</span><input class="input" value=${f.notes || ''} onInput=${(e) => setF({ ...f, notes: e.target.value })} placeholder="e.g. large bowl, double chicken, no rice" aria-label="Portion or notes" /></label>
    <label class="field"><span>Weight of that amount (optional)</span>
      <div class="row" style="gap:8px"><input class="input" inputmode="decimal" value=${f.per} onInput=${(e) => setF({ ...f, per: e.target.value })} placeholder="1 serving" aria-label="Weight in grams" /><span class="muted" style="font-weight:600">g</span></div>
    </label>
    ${amountKnown && html`<div class="between"><span class="small" style="font-weight:600">Usually log it by</span><div style="width:190px"><${Segmented} label="Usually log it by" value=${logBy} onChange=${setLogBy} options=${[{ value: 'serving', label: 'Servings' }, { value: 'grams', label: 'Grams' }]} /></div></div>`}
    <p class="small muted" style="margin-top:-6px">${amountKnown ? 'You can switch between servings and grams each time you add it.' : 'Leave the weight empty to log it by servings.'} Carbs, fats, vitamins and minerals are researched later from the name, brand and notes; nothing else to type.</p>
    <button class="link-btn" style="align-self:flex-start;padding-left:0" onClick=${() => { haptic('select'); setMore(!more); }}>${more ? 'Hide other nutrients' : `Other nutrients${filled ? ` · ${filled} filled` : ' (optional)'}`}</button>
    ${more && html`<div class="grid2 anim-fade">${extra.map((n) => html`<label class="field"><span>${n.label} (${n.unit})</span><input class="input" inputmode="decimal" value=${f.n[n.key] ?? ''} onInput=${(e) => setN(n.key, e.target.value)} /></label>`)}</div>`}
    ${allowTransient && html`<div class="between"><span style="font-weight:600">Save to my foods</span><${Toggle} on=${asPreset} label="Save to my foods" onChange=${setAsPreset} /></div>`}
    <div class="row">
      ${onCancel && html`<button class="btn ghost" style="flex:1" onClick=${onCancel}>Back</button>`}
      <button class="btn" style="flex:2" onClick=${submit}>${saveLabel}</button>
    </div>
  </div>`;
}

export async function saveFood(clean, photo, existingId) {
  let photoId = clean.photoId;
  if (photo && (!photoId || store.data(photoId)?.b64 !== photo)) {
    const p = await store.put('photo', { b64: photo }, { id: photoId || undefined });
    photoId = p.id;
  }
  if (!photo && photoId) photoId = null;
  const { photoB64, source, ...rest } = clean;
  const data = { ...rest, photoId };
  // listed in the sheet (food tab) until its full nutrients are known
  data.needsReview = Object.keys(data.n || {}).length < 10;
  if (!existingId) data.addedOn = day.today();
  const rec = await store.put('food', data, { id: existingId, merge: false });
  return rec;
}

// ======================= Meals (combos) =======================
export function MealThumb({ meal }) {
  const photo = meal?.photoId ? store.data(meal.photoId)?.b64 : null;
  if (photo) return html`<img class="thumb" src=${photo} alt="" />`;
  return html`<span class="thumb" aria-hidden="true" style="background:color-mix(in srgb, var(--orange) 20%, transparent);color:#FF9F0A"><${Icon} name="food" size=${18} stroke="#FF9F0A" /></span>`;
}

function MacroTiles({ n, bg = 'var(--card)' }) {
  const g = (v) => (v == null ? '—' : `${num(v, 1)}g`);
  return html`<div class="grid4">
    <div class="mini" style=${`align-items:center;background:${bg}`}><span class="v" style="color:var(--pink)">${num(n.calories)}</span><span class="k">kcal</span></div>
    <div class="mini" style=${`align-items:center;background:${bg}`}><span class="v" style="color:var(--orange)">${g(n.protein)}</span><span class="k">protein</span></div>
    <div class="mini" style=${`align-items:center;background:${bg}`}><span class="v" style="color:var(--blue)">${g(n.carbs)}</span><span class="k">carbs</span></div>
    <div class="mini" style=${`align-items:center;background:${bg}`}><span class="v" style="color:var(--purple)">${g(n.fat)}</span><span class="k">fat</span></div>
  </div>`;
}

const scaleN = (n, r) => Object.fromEntries(Object.entries(n || {}).map(([k, v]) => [k, D.round(Number(v || 0) * r, k === 'calories' ? 0 : 1)]));

// Build a meal from saved foods: name + ingredients (grams each); totals are worked out.
export function MealForm({ initial = {}, onSave, onCancel, saveLabel = 'Save meal' }) {
  const [name, setName] = useState(initial.name || '');
  const [items, setItems] = useState((initial.items || []).map((it) => ({ ...it })));
  const [servings, setServings] = useState(Number(initial.servings) || 1);
  const [q, setQ] = useState('');
  const [newFood, setNewFood] = useState(null);
  const found = q.trim() ? D.searchFoods(q).slice(0, 6) : [];
  const { n, grams } = D.mealTotals(items);
  const per = scaleN(n, 1 / servings);

  function addFood(rec) {
    haptic('light');
    const f = rec.data;
    setItems([...items, { foodId: rec.id, name: f.name, grams: Number(f.unitGrams) || Number(f.per) || 100 }]);
    setQ('');
  }
  const setGrams = (i, v) => setItems(items.map((it, j) => (j === i ? { ...it, grams: v.replace(',', '.') } : it)));
  const drop = (i) => { haptic('select'); setItems(items.filter((_, j) => j !== i)); };

  function submit() {
    if (!name.trim()) { haptic('warn'); return toast('Give the meal a name'); }
    const clean = items.filter((it) => Number(it.grams) > 0).map((it) => ({ foodId: it.foodId, name: it.name, grams: Number(it.grams) }));
    if (!clean.length) { haptic('warn'); return toast('Add at least one ingredient'); }
    const tot = D.mealTotals(clean);
    onSave({ name: name.trim().replace(/\s+/g, ' '), items: clean, servings, ingredients: D.ingredientsText(clean), n: tot.n, grams: D.round(tot.grams, 1), photoId: initial.photoId || null });
  }

  if (newFood) {
    return html`<div class="stack anim-fade" style="gap:10px">
      <span class="small muted">New food for this meal. It's saved to your foods too.</span>
      <${FoodForm} initial=${newFood} saveLabel="Save and add" onCancel=${() => setNewFood(null)} onSave=${async (clean, { photo }) => {
        const rec = await saveFood(clean, photo);
        setNewFood(null);
        addFood(rec);
      }} />
    </div>`;
  }

  return html`<div class="stack" style="gap:14px">
    <label class="field"><span>Meal name</span><input class="input" value=${name} onInput=${(e) => setName(e.target.value)} placeholder="e.g. Chicken rice bowl" aria-label="Meal name" /></label>
    <div class="stack" style="gap:6px">
      <span class="tiny-label">Ingredients</span>
      ${items.length > 0 && html`<div class="group" style="background:var(--card2)">${items.map((it, i) => {
        const f = it.foodId ? store.data(it.foodId) : null;
        const kcal = f ? D.nutrientsFor(f, Number(it.grams) || 0).calories : null;
        return html`<div class="group-row" style="gap:10px">
          <${Thumb} food=${f || { name: it.name }} />
          <span class="grow" style="min-width:0"><span style="display:block;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${it.name}</span><span class="small muted">${kcal != null ? `${num(kcal)} kcal` : 'Food deleted'}</span></span>
          <input class="num-input" style="width:72px" inputmode="decimal" value=${it.grams} onInput=${(e) => setGrams(i, e.target.value)} aria-label=${`${it.name} grams`} />
          <span class="small muted">g</span>
          <button class="icon-btn sm" style="background:transparent" aria-label=${'Remove ' + it.name} onClick=${() => drop(i)}><${Icon} name="x" size=${15} stroke="var(--faint)" /></button>
        </div>`;
      })}</div>`}
      <label class="search"><${Icon} name="plus" size=${18} stroke="var(--faint)" /><input value=${q} onInput=${(e) => setQ(e.target.value)} placeholder=${items.length ? 'Add another ingredient' : 'Add an ingredient from your foods'} aria-label="Find an ingredient" /></label>
      ${q.trim() && html`<div class="group anim-fade" style="background:var(--card2)">
        ${found.map((r) => html`<button class="group-row" onClick=${() => addFood(r)}><${Thumb} food=${r.data} /><span class="grow"><span style="display:block;font-weight:600">${r.data.name}</span><span class="small muted">${perLabel(r.data)}</span></span><${Icon} name="plus" size=${18} stroke="var(--link)" /></button>`)}
        <button class="group-row" onClick=${() => { haptic('light'); setNewFood({ name: q.trim() }); setQ(''); }}><span class="thumb" style="background:color-mix(in srgb, var(--blue) 20%, transparent);color:var(--blue-text)"><${Icon} name="plus" size=${18} /></span><span class="grow" style="font-weight:600;color:var(--blue-text)">New food “${q.trim()}”</span></button>
      </div>`}
    </div>
    <div class="between">
      <span><span style="font-weight:600">Makes</span> <span class="small muted">servings</span></span>
      <div class="row" style="gap:6px">
        <button class="icon-btn sm" aria-label="Fewer servings" disabled=${servings <= 1} onClick=${() => { haptic('select'); setServings(Math.max(1, servings - 1)); }}><${Icon} name="minus" size=${16} /></button>
        <span class="num" style="font-weight:700;min-width:24px;text-align:center">${servings}</span>
        <button class="icon-btn sm" aria-label="More servings" onClick=${() => { haptic('select'); setServings(servings + 1); }}><${Icon} name="plus" size=${16} /></button>
      </div>
    </div>
    ${items.length > 0 && html`<div class="stack" style="gap:8px">
      <span class="small muted">${servings > 1 ? `Per serving (whole meal ${num(n.calories)} kcal · ${num(n.protein, 1)} g protein · ${fmtW(D.round(grams, 0))} g)` : `Whole meal · ${fmtW(D.round(grams, 0))} g`}</span>
      <${MacroTiles} n=${per} bg="var(--card2)" />
    </div>`}
    <div class="row">
      ${onCancel && html`<button class="btn ghost" style="flex:1" onClick=${onCancel}>Back</button>`}
      <button class="btn" style="flex:2" onClick=${submit}>${saveLabel}</button>
    </div>
  </div>`;
}

export async function saveMeal(clean, existingId) {
  return store.put('meal', clean, { id: existingId, merge: false });
}

// ======================= Add food sheet =======================
export function AddFoodSheet({ date, start, onClose }) {
  // start: { food (record) } | { meal (record) } | { query } | { mode:'new' | 'mealnew' }
  const [mode, setMode] = useState(start.food ? 'amount' : start.meal ? 'meal' : start.mode || 'search');
  const [meal, setMeal] = useState(start.meal ? { id: start.meal.id, ...start.meal.data } : null);
  const [serv, setServ] = useState('1');
  const [query, setQuery] = useState(start.query || '');
  const [food, setFood] = useState(start.food ? { id: start.food.id, ...start.food.data } : null);
  const [amount, setAmount] = useState(start.food && logsByServing(start.food.data) ? '1' : '');
  const [useUnit, setUseUnit] = useState(Boolean(start.food && logsByServing(start.food.data)));
  const [weighing, setWeighing] = useState(false);
  const [usda, setUsda] = useState({ loading: false, items: [], error: '' });
  const [prefill, setPrefill] = useState(start.mode === 'new' && start.query ? { name: start.query } : null);
  const amountRef = useRef();
  const results = useMemo(() => D.searchFoods(query).slice(0, 30), [query, mode]);
  const mealResults = useMemo(() => D.searchMeals(query).slice(0, 12), [query, mode]);

  useEffect(() => {
    if ((mode === 'amount' || mode === 'meal') && amountRef.current) setTimeout(() => amountRef.current?.focus(), 60);
  }, [mode]);

  const byUnit = useUnit && Number(food?.unitGrams) > 0;
  const grams = byUnit ? Number(amount || 0) * Number(food.unitGrams) : Number(amount || 0);
  const n = food ? D.nutrientsFor(food, grams) : {};
  const totals = D.dayTotals(date);
  const goal = D.proteinGoal(date);
  const where = date === day.today() ? 'today' : day.pretty(date);

  function choose(rec) {
    setFood({ id: rec.id, ...rec.data });
    setAmount(logsByServing(rec.data) ? '1' : '');
    setUseUnit(logsByServing(rec.data));
    setWeighing(false);
    setMode('amount');
  }

  async function logFood(fd, g, bySrv = false) {
    const per = Number(fd.per) || 100;
    const entry = { foodId: fd.id || null, name: fd.name, grams: fd.gramsUnknown ? 0 : D.round(g, 1), portion: D.round(g / per, 3), n: D.nutrientsFor(fd, g), ...D.rangeFor(fd, g), source: fd.id ? 'saved food' : 'one-off' };
    if (fd.gramsUnknown) Object.assign(entry, { gramsUnknown: true, servings: D.round(g / per, 2), unit: 'serving' });
    else if (bySrv) Object.assign(entry, { servings: D.round(g / Number(fd.unitGrams), 2), unit: 'serving', unitName: servingName(fd) });
    else entry.unit = 'g';
    if (fd.brand) entry.brand = fd.brand;
    if (fd.notes) entry.notes = fd.notes;
    await store.put('foodlog', entry, { date });
  }

  async function add() {
    if (!(grams > 0)) {
      haptic('warn');
      return toast(byUnit ? 'Enter how many servings' : 'Enter how much you ate');
    }
    haptic('success');
    await logFood(food, grams, byUnit);
    // remember servings vs grams for next time
    const pref = byUnit ? 'serving' : 'grams';
    if (food.id && canServe(food) && canWeigh(food) && food.logBy !== pref) await store.put('food', { logBy: pref }, { id: food.id });
    toast(`Added ${food.name}`, 'check');
    onClose();
  }

  function chooseMeal(rec) {
    setMeal({ id: rec.id, ...rec.data });
    setServ('1');
    setMode('meal');
  }

  // a meal's totals come from your current presets, so fixing a preset fixes the meal too
  const mealCalc = meal ? D.mealTotals(meal.items || []) : null;
  const mealRatio = meal ? (Number(serv) || 0) / (Number(meal.servings) || 1) : 0;
  const mealN = mealCalc ? scaleN(mealCalc.n, mealRatio) : {};

  async function addMeal() {
    if (!(mealRatio > 0)) {
      haptic('warn');
      return toast('Enter how many servings');
    }
    haptic('success');
    const items = (meal.items || []).map((it) => ({ foodId: it.foodId, name: it.name, grams: D.round(Number(it.grams) * mealRatio, 1) }));
    const mr = mealCalc.range.nMin ? { nMin: scaleN(mealCalc.range.nMin, mealRatio), nMax: scaleN(mealCalc.range.nMax, mealRatio), estimate: true } : {};
    await store.put('foodlog', { mealId: meal.id, foodId: null, name: meal.name, servings: Number(serv), grams: D.round(mealCalc.grams * mealRatio, 1), n: mealN, ...mr, items, ingredients: D.ingredientsText(items), source: 'meal' }, { date });
    toast(`Added ${meal.name}`, 'check');
    onClose();
  }

  async function runUsda() {
    if (!query.trim()) return toast('Type a food to look up');
    haptic('light');
    setMode('usda');
    setUsda({ loading: true, items: [], error: '' });
    try {
      setUsda({ loading: false, items: await D.usdaSearch(query.trim()), error: '' });
    } catch (e) {
      setUsda({ loading: false, items: [], error: navigator.onLine ? e.message : 'You are offline. The food lookup needs a connection.' });
    }
  }

  const stepper = (get, set) => html`
    <button class="btn ghost" style="height:56px;width:56px;padding:0" aria-label="Half a serving less" onClick=${() => { haptic('select'); set(String(Math.max(0.5, (Number(get) || 1) - 0.5))); }}><${Icon} name="minus" size=${18} /></button>
    <button class="btn ghost" style="height:56px;width:56px;padding:0" aria-label="Half a serving more" onClick=${() => { haptic('select'); set(String((Number(get) || 0) + 0.5)); }}><${Icon} name="plus" size=${18} /></button>`;
  const after = (nn) => html`<span class="small muted">After adding: ${num((totals.calories || 0) + (nn.calories || 0))} kcal · ${num((totals.protein || 0) + (nn.protein || 0))} g protein${goal && (totals.protein || 0) < goal && (totals.protein || 0) + (nn.protein || 0) >= goal ? ' · protein goal hit' : ''}</span>`;

  let body;
  if (mode === 'search') {
    body = html`
      <label class="search">
        <${Icon} name="search" size=${18} stroke="var(--faint)" />
        <input autofocus value=${query} onInput=${(e) => setQuery(e.target.value)} placeholder="Search your foods and meals" aria-label="Search your foods" />
      </label>
      <button class="btn" onClick=${() => { haptic('light'); setPrefill({ name: query }); setMode('new'); }}><${Icon} name="plus" size=${18} width=${2.6} /> New food${query.trim() ? ` “${query.trim()}”` : ''}</button>
      ${mealResults.length > 0 && html`<div>
        <span class="tiny-label">Meals</span>
        ${mealResults.map((r) => html`<button class="list-row" onClick=${() => { haptic('light'); chooseMeal(r); }}><${MealThumb} meal=${r.data} /><span class="grow" style="min-width:0"><span style="display:block;font-weight:600">${r.data.name}</span><span class="small muted" style="display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${(r.data.items || []).length} ingredients · ${num(r.data.n?.calories / (r.data.servings || 1))} kcal${(r.data.servings || 1) > 1 ? ' a serving' : ''}</span></span><${Icon} name="right" size=${16} stroke="var(--faint)" /></button>`)}
      </div>`}
      <div>
        ${results.length > 0 && html`<span class="tiny-label">Foods</span>`}
        ${results.map((r) => html`<button class="list-row" onClick=${() => { haptic('light'); choose(r); }}><${Thumb} food=${r.data} /><span class="grow" style="min-width:0"><span style="display:block;font-weight:600">${r.data.name}</span><span class="small muted">${perLabel(r.data)}</span></span><${Icon} name="right" size=${16} stroke="var(--faint)" /></button>`)}
        ${!results.length && !mealResults.length && html`<p class="muted small" style="padding:8px 4px">${query ? 'No saved food matches. Add it as a new food.' : 'No saved foods yet. Add your first one above.'}</p>`}
      </div>
      <div class="stack" style="border-top:0.5px solid var(--sep);padding-top:14px">
        <button class="btn soft" onClick=${() => { haptic('light'); setMode('mealnew'); }}><${Icon} name="food" size=${16} stroke="var(--orange)" /> Build a meal from your foods</button>
        <button class="btn soft" onClick=${runUsda}><${Icon} name="search" size=${16} stroke="var(--link)" /> Look up ${query ? `“${query}”` : 'a food'} with full nutrients</button>
      </div>`;
  } else if (mode === 'usda') {
    body = html`
      <label class="search"><${Icon} name="search" size=${18} stroke="var(--faint)" /><input value=${query} onInput=${(e) => setQuery(e.target.value)} onKeyDown=${(e) => e.key === 'Enter' && runUsda()} aria-label="USDA search" /><button class="round-btn" aria-label="Search USDA" onClick=${runUsda}><${Icon} name="search" size=${16} /></button></label>
      ${usda.loading && html`<p class="muted">Searching food databases…</p>`}
      ${usda.error && html`<p style="color:var(--red-text)">${usda.error}</p>`}
      <div>${usda.items.map((it) => html`<button class="list-row" onClick=${() => { haptic('light'); setPrefill(it); setMode('new'); }}>
        <span class="grow"><span style="display:block;font-weight:600">${it.name}</span><span class="small muted">${it.brand ? it.brand + ' · ' : ''}${num(it.n.calories)} kcal · ${num(it.n.protein, 1)} g protein per 100 g · ${it.source}</span></span><${Icon} name="right" size=${16} stroke="var(--faint)" /></button>`)}</div>
      <button class="btn ghost" onClick=${() => setMode('search')}>Back to my foods</button>`;
  } else if (mode === 'new') {
    const looked = Boolean(prefill?.source);
    body = html`<${FoodForm} initial=${prefill || {}} allowTransient=${true} saveLabel=${looked ? 'Continue' : `Add to ${where}`} onCancel=${() => setMode('search')} onSave=${async (clean, { photo, asPreset }) => {
      if (asPreset) {
        const rec = await saveFood(clean, photo);
        if (looked) {
          toast('Saved to your foods', 'check');
          return choose(rec);
        }
        haptic('success');
        await logFood({ id: rec.id, ...rec.data }, rec.data.per, logsByServing(rec.data));
        toast(`Added ${rec.data.name} · saved to your foods`, 'check');
        return onClose();
      }
      if (looked) {
        setFood({ ...clean, id: null });
        setAmount('');
        setUseUnit(false);
        return setMode('amount');
      }
      haptic('success');
      await logFood({ ...clean, id: null }, clean.per, logsByServing(clean));
      toast(`Added ${clean.name}`, 'check');
      onClose();
    }} />`;
  } else if (mode === 'mealnew') {
    body = html`<${MealForm} initial=${{ name: '' }} saveLabel="Save meal" onCancel=${() => setMode('search')} onSave=${async (clean) => {
      haptic('success');
      const rec = await saveMeal(clean);
      toast('Meal saved', 'check');
      chooseMeal(rec);
    }} />`;
  } else if (mode === 'meal') {
    const base = Number(meal.servings) || 1;
    body = html`
      <div class="card" style="background:var(--card2);gap:14px">
        <div class="row"><${MealThumb} meal=${meal} /><div class="grow"><div style="font-weight:700;font-size:16px">${meal.name}</div><div class="small muted">Meal${base > 1 ? ` · makes ${base} servings` : ''}</div></div></div>
        <div class="stack" style="gap:4px">${(meal.items || []).map((it) => html`<div class="between small"><span style="color:var(--text2)">${it.name}</span><span class="muted num">${fmtW(D.round(Number(it.grams) * mealRatio, 0))} g</span></div>`)}</div>
        <div class="row">
          <label class="row grow" style="height:56px;padding:0 16px;border-radius:14px;background:var(--card)">
            <span class="small muted">Servings</span>
            <input ref=${amountRef} class="grow rnd" inputmode="decimal" value=${serv} onInput=${(e) => setServ(e.target.value.replace(',', '.'))} onKeyDown=${(e) => e.key === 'Enter' && addMeal()} placeholder="1" aria-label="Servings eaten" style="background:transparent;border:0;font-size:26px;font-weight:700;text-align:right;outline:none;width:100%" />
          </label>
          ${stepper(serv, setServ)}
        </div>
        <${MacroTiles} n=${mealN} />
        ${after(mealN)}
        <button class="btn block" onClick=${addMeal}>Add to ${where}</button>
      </div>
      <button class="btn ghost" onClick=${() => setMode('search')}>Choose something else</button>`;
  } else {
    const both = canServe(food) && canWeigh(food);
    const switchTo = (srv) => {
      if (srv === byUnit) return;
      haptic('select');
      const v = Number(amount) || 0;
      // keep the same amount when switching
      setAmount(v > 0 ? String(srv ? D.round(v / Number(food.unitGrams), 2) : D.round(v * Number(food.unitGrams), 0)) : srv ? '1' : '');
      setUseUnit(srv);
    };
    async function setWeight(w) {
      const g = Number(String(w).replace(',', '.'));
      if (!(g > 0)) return toast('Enter the weight of one serving');
      haptic('success');
      // the label values were for one serving, so one serving = g grams
      const upd = { per: g, unitGrams: g, unitName: food.unitName || 'serving', gramsUnknown: false };
      if (food.id) await store.put('food', upd, { id: food.id });
      setFood({ ...food, ...upd });
      setWeighing(false);
      toast('Serving weight saved', 'check');
    }
    body = html`
      <div class="card" style="background:var(--card2);gap:14px">
        <div class="row"><${Thumb} food=${food} /><div class="grow"><div style="font-weight:700;font-size:16px">${food.name}</div><div class="small muted">${perLabel(food)}</div></div></div>
        ${both && html`<${Segmented} label="Log by" value=${byUnit ? 'serving' : 'g'} onChange=${(v) => switchTo(v === 'serving')} options=${[{ value: 'serving', label: `${servingName(food, 2)[0].toUpperCase()}${servingName(food, 2).slice(1)}` }, { value: 'g', label: 'Grams' }]} />`}
        <div class="row">
          <label class="row grow" style="height:56px;padding:0 16px;border-radius:14px;background:var(--card)">
            <span class="small muted">${byUnit ? servingName(food, 2)[0].toUpperCase() + servingName(food, 2).slice(1) : 'Grams'}</span>
            <input ref=${amountRef} class="grow rnd" inputmode="decimal" value=${amount} onInput=${(e) => setAmount(e.target.value.replace(',', '.'))} onKeyDown=${(e) => e.key === 'Enter' && add()} placeholder="0" aria-label=${byUnit ? 'Servings eaten' : 'Amount eaten'} style="background:transparent;border:0;font-size:26px;font-weight:700;text-align:right;outline:none;width:100%" />
            <span style="font-weight:600;color:var(--muted)">${byUnit ? '' : 'g'}</span>
          </label>
          ${byUnit && stepper(amount, setAmount)}
        </div>
        ${byUnit && both && Number(amount) > 0 && html`<span class="small muted" style="margin-top:-6px">= ${fmtW(D.round(grams, 0))} g</span>`}
        ${!both && byUnit && !weighing && html`<button class="link-btn" style="align-self:flex-start;padding:0" onClick=${() => { haptic('light'); setWeighing(true); }}>Know what one serving weighs? Add it to also log in grams</button>`}
        ${weighing && html`<div class="row anim-fade" style="gap:8px"><input class="num-input" style="width:100px;height:44px" inputmode="decimal" autofocus placeholder="g" aria-label="Weight of one serving in grams" onKeyDown=${(e) => e.key === 'Enter' && setWeight(e.target.value)} onChange=${(e) => setWeight(e.target.value)} /><span class="small muted">grams in one serving</span></div>`}
        <${MacroTiles} n=${n} />
        ${after(n)}
        <button class="btn block" onClick=${add}>Add to ${where}</button>
      </div>
      <button class="btn ghost" onClick=${() => setMode('search')}>Choose a different food</button>`;
  }

  const title = { new: 'New food', usda: 'Food lookup', mealnew: 'New meal', meal: 'Add meal' }[mode] || 'Add food';
  return html`<${Sheet} title=${title} onClose=${onClose} tall=${mode !== 'amount' && mode !== 'meal'}>${body}</${Sheet}>`;
}

// ======================= Food log sheet (fix mistakes) =======================
const KIND_STYLE = {
  food: ['food', '#30D158'], weight: ['scale', '#5E5CE6'], steps: ['run', '#FF453A'], workout: ['workout', '#FF9F0A'],
  set: ['workout', '#FF9F0A'], climb: ['climb', '#BF5AF2'], finger: ['finger', '#E0A100'], run: ['run', '#0A84FF'],
};

// Change when something was eaten (e.g. logged later). Keeps the date; sets the clock time.
function TimeEdit({ rec, onDone }) {
  const t = new Date(D.whenOf(rec));
  const pad = (n) => String(n).padStart(2, '0');
  return html`<input type="time" class="num-input" style="width:104px;font-size:15px" autofocus defaultValue=${`${pad(t.getHours())}:${pad(t.getMinutes())}`} aria-label="Time eaten" onChange=${async (e) => {
    const [h, m] = e.target.value.split(':').map(Number);
    if (Number.isFinite(h) && Number.isFinite(m)) {
      const nt = new Date(t);
      nt.setHours(h, m, 0, 0);
      // after midnight but before 3 am belongs to the same LifeLog day, so it's the next calendar day
      if (h < day.RESET_HOUR && t.getHours() >= day.RESET_HOUR) nt.setDate(nt.getDate() + 1);
      if (h >= day.RESET_HOUR && t.getHours() < day.RESET_HOUR) nt.setDate(nt.getDate() - 1);
      haptic('success');
      await store.put('foodlog', { loggedAtMs: nt.getTime() }, { id: rec.id });
    }
    onDone();
  }} onBlur=${onDone} />`;
}

// Log book: everything logged on the day with its time (All), and the food entries to fix (Food).
function LogSheet({ date, onClose, start = 'food' }) {
  const [view, setView] = useState(start);
  const logs = store.onDate('foodlog', date).sort((a, b) => D.whenOf(a) - D.whenOf(b));
  const [edit, setEdit] = useState(null);
  const [editTime, setEditTime] = useState(null);
  const events = view === 'all' ? D.dayEvents(date) : [];
  const bySrv = (l) => Boolean(l.gramsUnknown || (l.unit === 'serving' && l.servings) || (l.mealId && l.servings));
  const amountOf = (l) => {
    if (l.quick || (!l.grams && !l.gramsUnknown)) return '';
    if (bySrv(l) && !l.mealId) {
      const s = l.servings || 1;
      const u = l.unitName ? (s === 1 ? l.unitName.replace(/s$/, '') : l.unitName.endsWith('s') ? l.unitName : `${l.unitName}s`) : s === 1 ? 'serving' : 'servings';
      return `${fmtW(s)} ${u}${l.grams ? ` (${fmtW(l.grams)} g)` : ''} · `;
    }
    return `${fmtW(l.grams)} g · `;
  };
  return html`<${Sheet} title=${`Log book · ${day.pretty(date)}`} onClose=${onClose} tall=${true}>
    <${Segmented} label="Log book view" value=${view} onChange=${setView} options=${[{ value: 'all', label: 'Everything' }, { value: 'food', label: `Food · ${logs.length}` }]} />
    ${view === 'all' && html`<div class="timeline">
      ${!events.length && html`<p class="muted">Nothing logged on this day yet.</p>`}
      ${events.map((e) => {
        const [icon, col] = e.kind === 'tally' || e.kind === 'habit' ? [e.icon || 'check', habitColor(e.color)] : KIND_STYLE[e.kind] || ['check', '#8E8E93'];
        return html`<div class="tl-row">
          <span class="tl-time num">${day.timeOf(e.ms)}</span>
          <span class="tl-dot" style=${`background:${col}`}><${Icon} name=${icon} size=${14} stroke="#fff" width=${2.3} /></span>
          <span class="grow" style="min-width:0"><span style="display:block;font-weight:600">${e.title}</span>${e.detail && html`<span class="small muted" style="display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${e.detail}</span>`}</span>
        </div>`;
      })}
    </div>`}
    ${view === 'food' && !logs.length && html`<p class="muted">No food logged on this day.</p>`}
    ${view === 'food' && html`<div>${logs.map((r) => {
      const l = r.data;
      const editable = l.gramsUnknown || l.grams > 0;
      const srv = bySrv(l) && !l.mealId;
      return html`<div class="list-row">
        ${editTime === r.id
          ? html`<${TimeEdit} rec=${r} onDone=${() => setEditTime(null)} />`
          : html`<button class="tl-time num" style="border:0;background:none;padding:0;color:var(--link)" aria-label=${`Change time of ${l.name}, ${day.timeOf(D.whenOf(r))}`} onClick=${() => { haptic('light'); setEditTime(r.id); }}>${day.timeOf(D.whenOf(r))}</button>`}
        <div class="grow" style="min-width:0"><div style="font-weight:600">${l.name}${l.mealId ? html`<span class="small muted" style="font-weight:500"> · meal${l.servings && l.servings !== 1 ? ` ×${fmtW(l.servings)}` : ''}</span>` : ''}</div><div class="small muted">${amountOf(l)}${l.nMin?.calories != null ? rangeText(l.nMin.calories, l.nMax.calories) : num(l.n?.calories)} kcal · ${l.nMin?.protein != null ? rangeText(l.nMin.protein, l.nMax.protein, 1) : num(l.n?.protein, 1)} g protein${l.estimate ? html` <span class="badge-soft">estimate</span>` : ''}</div>${(l.brand || l.notes) && html`<div class="small muted" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${[l.brand, l.notes].filter(Boolean).join(' · ')}</div>`}${l.ingredients && html`<div class="small muted" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${l.ingredients}</div>`}</div>
        ${edit === r.id
          ? html`<input class="num-input" style="width:80px" inputmode="decimal" autofocus defaultValue=${srv ? l.servings || 1 : l.grams} aria-label=${srv ? 'Servings' : 'Grams'} onChange=${async (e) => {
              const v = Number(e.target.value.replace(',', '.'));
              if (v > 0) {
                haptic('success');
                const ratio = srv ? v / (l.servings || 1) : v / (l.grams || 1);
                const sc = (o) => Object.fromEntries(Object.entries(o || {}).map(([k, x]) => [k, D.round(x * ratio, k === 'calories' ? 0 : 2)]));
                const n = sc(l.n);
                const rg = l.nMin ? { nMin: sc(l.nMin), nMax: sc(l.nMax) } : {};
                const extra = l.items ? (() => { const items = l.items.map((it) => ({ ...it, grams: D.round(Number(it.grams) * ratio, 1) })); return { items, ingredients: D.ingredientsText(items) }; })() : {};
                const amt = srv ? { servings: v, ...(l.grams ? { grams: D.round(l.grams * ratio, 1) } : {}) } : { grams: v, ...(l.servings ? { servings: D.round(l.servings * ratio, 2) } : {}) };
                await store.put('foodlog', { ...amt, n, ...rg, ...(l.portion != null ? { portion: D.round(l.portion * ratio, 3) } : {}), ...extra }, { id: r.id });
              }
              setEdit(null);
            }} />`
          : editable && html`<button class="icon-btn sm" aria-label=${'Change amount of ' + l.name} onClick=${() => { haptic('light'); setEdit(r.id); }}><${Icon} name="pen" size=${15} /></button>`}
        <button class="icon-btn sm" aria-label=${'Delete ' + l.name} onClick=${() => { haptic('warn'); store.remove(r.id); }}><${Icon} name="trash" size=${15} stroke="var(--red)" /></button>
      </div>`;
    })}</div>`}
    ${view === 'food' && logs.length > 0 && html`<p class="small faint">Tap a time to change when you ate it.</p>`}
  </${Sheet}>`;
}

// ======================= Home: day summary =======================
function DayHero({ date, habits, done }) {
  const t = D.dayTotals(date);
  const goal = D.proteinGoal(date);
  const rg = D.dayRange(date);
  const pLo = goal ? Math.min(1, rg.protein.lo / goal) : 0;
  const pHi = goal ? Math.min(1, rg.protein.hi / goal) : 0;
  const pPct = goal ? Math.min(1, (t.protein || 0) / goal) : 0;
  const all = habits.length > 0 && done === habits.length;
  return html`<section class="card day-hero">
    <${Ring} value=${habits.length ? done / habits.length : 0} size=${106} width=${12} color="var(--green)">
      ${all
        ? html`<${Icon} name="check" size=${38} width=${3} stroke="var(--green)" />`
        : html`<span class="rnd" style="font-size:30px;font-weight:700;line-height:1">${done}<span class="muted" style="font-size:17px;font-weight:600">/${habits.length}</span></span>`}
      <span class="muted" style="font-size:11px;font-weight:600;margin-top:2px">${all ? 'all done' : 'habits'}</span>
    </${Ring}>
    <div class="grow stack" style="gap:11px">
      <div>
        <span class="lbl" style="color:var(--pink)"><${Icon} name="flame" size=${14} width=${2.4} />Calories</span>
        <div class="val">${rg.calories.est && html`<small style="color:var(--faint)">≈ </small>`}<${AnimatedNumber} value=${Math.round(t.calories || 0)} /><small> kcal</small></div>
        ${rg.calories.est && html`<div class="small muted">between ${rangeText(rg.calories.lo, rg.calories.hi)}</div>`}
      </div>
      <div>
        <span class="lbl" style="color:var(--orange)"><${Icon} name="protein" size=${14} width=${2.4} />Protein</span>
        <div class="val">${rg.protein.est && html`<small style="color:var(--faint)">≈ </small>`}<${AnimatedNumber} value=${Math.round(t.protein || 0)} /><small> / ${goal} g</small></div>
        <div class="meter" style="margin-top:5px;display:flex" title=${rg.protein.est ? `between ${rangeText(rg.protein.lo, rg.protein.hi)} g` : ''}><i style=${`width:${(rg.protein.est ? pLo : pPct) * 100}%;background:${pLo >= 1 ? 'var(--green)' : 'var(--orange)'};border-radius:3px 0 0 3px`}></i>${rg.protein.est && html`<i style=${`width:${(pHi - pLo) * 100}%;background:var(--faint);border-radius:0 3px 3px 0`}></i>`}</div>
        ${rg.protein.est && html`<div class="small muted" style="margin-top:3px">between ${rangeText(rg.protein.lo, rg.protein.hi)} g</div>`}
      </div>
    </div>
  </section>`;
}

// ======================= Home: food (type calories and protein, tap Add) =======================
function FoodCard({ date }) {
  const [cal, setCal] = useState({ a: '', b: '' });
  const [pro, setPro] = useState({ a: '', b: '' });
  const [est, setEst] = useState(false);
  const [q, setQ] = useState('');
  const [sheet, setSheet] = useState(null);
  const [log, setLog] = useState(false);
  const results = q.trim() ? D.searchFoods(q).slice(0, 5) : [];
  const mealHits = q.trim() ? D.searchMeals(q).slice(0, 3) : [];
  const recents = D.recentFoods(4);
  const count = store.onDate('foodlog', date).length;
  const open = (s) => { haptic('light'); setSheet(s); setQ(''); };
  const openRec = (r) => open(r.type === 'meal' ? { meal: r } : { food: r });
  const head = readEst(cal, pro, est);
  const ready = head.n.calories > 0 || head.n.protein > 0;

  async function quick() {
    if (!ready) {
      haptic('warn');
      return toast('Type calories or protein first');
    }
    haptic('success');
    await store.put('foodlog', { foodId: null, name: 'Quick add', grams: 0, quick: true, n: head.n, ...head.extra, source: 'quick add' }, { date });
    const part = (k, unit, dp) => (head.extra.nMin?.[k] != null ? `${rangeText(head.extra.nMin[k], head.extra.nMax[k], dp)} ${unit}` : head.n[k] > 0 ? `${num(head.n[k], dp)} ${unit}` : null);
    toast(`Added ${[part('calories', 'kcal', 0), part('protein', 'g protein', 1)].filter(Boolean).join(' · ')}`, 'check');
    setCal({ a: '', b: '' });
    setPro({ a: '', b: '' });
    document.activeElement?.blur?.();
  }
  const onKey = (e) => e.key === 'Enter' && quick();

  return html`<section class="hc" style="gap:12px">
    <div class="hc-head" style="--hc:var(--green)"><${Icon} name="food" size=${16} width=${2.4} /><span>Food</span>
      ${count > 0 && html`<button class="when" style="border:0;background:none;padding:4px 0 4px 8px;color:var(--link);font-weight:500" onClick=${() => { haptic('light'); setLog(true); }} aria-label="Show food log">${count} logged<${Icon} name="right" size=${14} width=${2.4} /></button>`}
    </div>
    <div class=${est ? 'stack' : 'quick-add'} style="gap:8px">
      <${EstFields} cal=${cal} setCal=${setCal} pro=${pro} setPro=${setPro} est=${est} prefix="Quick add " onKey=${onKey} />
      <button class="qa-go" disabled=${!ready} onClick=${quick} aria-label="Add calories and protein">Add</button>
    </div>
    <button class="link-btn" style="align-self:flex-start;padding:0;margin:-4px 0 -2px;font-size:14px" onClick=${() => { haptic('select'); setEst(!est); }}>${est ? 'I know the exact numbers' : 'Not sure? Enter a range'}</button>
    <div style="position:relative">
      <label class="search">
        <${Icon} name="search" size=${18} stroke="var(--faint)" width=${2.2} />
        <input value=${q} onInput=${(e) => setQ(e.target.value)} onKeyDown=${(e) => { if (e.key === 'Enter' && (mealHits[0] || results[0])) openRec(mealHits[0] || results[0]); }} placeholder="Saved foods and meals" aria-label="Search your foods" />
        <button class="round-btn" aria-label="Add food" onClick=${() => open({ query: q, mode: q.trim() && !results.length && !mealHits.length ? 'new' : 'search' })}><${Icon} name="plus" size=${18} width=${2.6} /></button>
      </label>
      ${q.trim() && html`<div class="group anim-fade" style="margin-top:8px;background:var(--card2)">
        ${mealHits.map((r) => html`<button class="group-row" onClick=${() => openRec(r)}><${MealThumb} meal=${r.data} /><span class="grow" style="min-width:0"><span style="display:block;font-weight:600">${r.data.name}</span><span class="small muted">Meal · ${(r.data.items || []).length} ingredients</span></span></button>`)}
        ${results.map((r) => html`<button class="group-row" onClick=${() => open({ food: r })}><${Thumb} food=${r.data} /><span class="grow" style="min-width:0"><span style="display:block;font-weight:600">${r.data.name}</span><span class="small muted">${perLabel(r.data)}</span></span></button>`)}
        <button class="group-row" onClick=${() => open({ query: q, mode: 'new' })}><span class="thumb" style="background:color-mix(in srgb, var(--blue) 16%, transparent);color:var(--link)"><${Icon} name="plus" size=${18} /></span><span class="grow" style="font-weight:600;color:var(--link)">New food “${q.trim()}”</span></button>
      </div>`}
    </div>
    ${!q.trim() && recents.length > 0 && html`<div class="chips scroll">${recents.map((r) => html`<button class="chip" onClick=${() => openRec(r)}>${r.data.name}</button>`)}</div>`}
    ${sheet && html`<${AddFoodSheet} date=${date} start=${sheet} onClose=${() => setSheet(null)} />`}
    ${log && html`<${LogSheet} date=${date} onClose=${() => setLog(false)} />`}
  </section>`;
}

// ======================= Home: weight =======================
function WeightCard({ date }) {
  const rec = store.data(`w:${date}`);
  const [editing, setEditing] = useState(false);
  const [val, setVal] = useState('');
  const recent = store.all('weight').filter((r) => r.date <= date).sort((a, b) => (a.date < b.date ? -1 : 1)).slice(-21);
  const values = recent.map((r) => Number(r.data.lb));
  const latest = rec ? Number(rec.lb) : values[values.length - 1];
  const weekAgo = recent.filter((r) => r.date <= day.addDays(date, -7) && r.date > day.addDays(date, -14)).map((r) => Number(r.data.lb));
  const thisWeek = recent.filter((r) => r.date > day.addDays(date, -7)).map((r) => Number(r.data.lb));
  const avg = (a) => a.reduce((x, y) => x + y, 0) / a.length;
  const delta = weekAgo.length && thisWeek.length ? avg(thisWeek) - avg(weekAgo) : null;

  async function save() {
    const v = Number(String(val).replace(',', '.'));
    if (v > 50 && v < 700) {
      haptic('success');
      await store.put('weight', { lb: v }, { id: `w:${date}`, date });
      setEditing(false);
      toast('Weight saved', 'check');
    } else {
      haptic('warn');
      toast('Enter your weight in lb');
    }
  }

  return html`<section class="hc">
    <div class="hc-head" style="--hc:var(--indigo)"><${Icon} name="scale" size=${16} width=${2.4} /><span>Weight</span>
      <span class="when">${rec ? 'Logged' : latest ? 'Last logged' : ''}</span></div>
    <div class="hc-body" style="align-items:center">
      ${editing
        ? html`<div class="row grow" style="gap:8px"><input class="num-input" style="width:120px;height:46px;font-size:24px" inputmode="decimal" autofocus value=${val} onInput=${(e) => setVal(e.target.value)} onKeyDown=${(e) => e.key === 'Enter' && save()} aria-label="Weight in pounds" /><span class="muted" style="font-weight:600">lb</span></div>
            <div class="row" style="gap:6px"><button class="btn sm ghost" onClick=${() => setEditing(false)}>Cancel</button><button class="btn sm" onClick=${save}>Save</button></div>`
        : html`<div style="min-width:0"><div class="hc-val">${latest ? html`<${AnimatedNumber} value=${latest} dp=${1} />` : '—'}<small> lb</small></div>
            ${delta != null && html`<div class="hc-sub" style=${`color:${delta <= 0 ? 'var(--accent-fg)' : 'var(--orange-text)'};font-weight:600`}>${delta > 0 ? '+' : '−'}${Math.abs(delta).toFixed(1)} lb vs last week</div>`}</div>
            <${Spark} values=${values} width=${84} height=${36} color="#7D7AFF" />
            <button class="btn sm" style=${rec ? 'background:var(--card2);color:var(--text)' : ''} onClick=${() => { haptic('light'); setVal(rec ? rec.lb : ''); setEditing(true); }}>${rec ? 'Edit' : 'Log'}</button>`}
    </div>
    <${Measurements} date=${date} />
  </section>`;
}

// Hidden under the weigh-in: waist, neck, arms, thighs (stored in inches; shown in inches or cm) and a body fat estimate.
function Measurements({ date }) {
  const [open, setOpen] = useState(false);
  const [, force] = useState(0);
  const unit = D.measureUnit();
  const k = unit === 'cm' ? D.CM_PER_IN : 1;
  const rec = store.data(`m:${date}`) || {};
  const hist = D.measureHistory(date);
  const bf = D.bodyFat(date);
  const loggedToday = D.MEASURES.some((m) => D.measureValue(rec, m.key));
  const vals = useRef({});
  const show = (inches) => String(Math.round(inches * k * 100) / 100);
  async function setUnit(u) {
    if (u === unit) return;
    // keep anything typed but not saved, converted to the new unit
    const f = u === 'cm' ? D.CM_PER_IN : 1 / D.CM_PER_IN;
    for (const key of Object.keys(vals.current)) {
      const v = Number(String(vals.current[key]).replace(',', '.'));
      if (v > 0) vals.current[key] = String(Math.round(v * f * 100) / 100);
    }
    await store.setSetting('measureUnit', u);
    force((n) => n + 1);
  }
  async function save() {
    const data = {};
    let bad = false;
    for (const m of D.MEASURES) {
      const typed = vals.current[m.key];
      const saved = D.measureValue(rec, m.key);
      const raw = String(typed ?? (saved ? show(saved) : '')).replace(',', '.').trim();
      if (raw === '') { data[m.key] = null; continue; }
      const inches = Number(raw) / k;
      if (!(inches > 4 && inches < 80)) bad = true; else data[m.key] = Math.round(inches * 100) / 100;
    }
    if (bad) { haptic('warn'); toast(unit === 'cm' ? 'Enter centimetres, e.g. 82.5' : 'Enter inches, e.g. 32.5'); return; }
    if (!Object.values(data).some((v) => v)) { haptic('warn'); toast('Enter at least one measurement'); return; }
    if (rec.thigh) data.thigh = rec.thigh; // keep the 3.6.0 single-thigh value as it was
    haptic('success');
    await store.put('measure', data, { id: `m:${date}`, date });
    vals.current = {};
    toast('Measurements saved', 'check');
    setOpen(false);
  }
  const summary = bf ? `Body fat ≈ ${bf.pct}%` : loggedToday ? 'Logged today' : hist.waist.last ? `Waist ${show(hist.waist.last.v)} ${unit}` : 'Waist, neck, chest, arms, thighs';
  return html`<div class="measures">
    <button class="measures-toggle" aria-expanded=${open} onClick=${() => { haptic('select'); setOpen(!open); }}>
      <span>Measurements</span>
      <span class="muted small">${summary}</span>
      <${Icon} name=${open ? 'up' : 'down'} size=${16} width=${2.4} />
    </button>
    ${open && html`<div class="measures-body">
      <${Segmented} options=${[{ value: 'in', label: 'Inches' }, { value: 'cm', label: 'Centimetres' }]} value=${unit} onChange=${setUnit} />
      ${D.MEASURES.map((m) => {
        const h = hist[m.key];
        const change = h.first && h.last && h.last.date !== h.first.date ? h.last.v - h.first.v : null;
        const saved = D.measureValue(rec, m.key);
        const typed = vals.current[m.key];
        return html`<label class="measure-row">
          <span class="grow"><span style="font-weight:600">${m.label}</span><br /><span class="small muted">${h.last ? `Last ${show(h.last.v)} ${unit}${change != null ? ` · ${Math.abs(change) < 0.005 ? 'same as' : `${change > 0 ? '+' : '−'}${show(Math.abs(change))} since`} ${new Date(`${h.first.date}T12:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}` : ''}` : m.hint}</span></span>
          <input class="num-input" style="width:84px;height:40px;font-size:18px" inputmode="decimal" key=${`${date}-${m.key}-${unit}-${saved ?? ''}`} defaultValue=${typed ?? (saved ? show(saved) : '')} placeholder=${h.last ? show(h.last.v) : unit} onInput=${(e) => { vals.current[m.key] = e.target.value; }} aria-label=${`${m.label} in ${unit === 'cm' ? 'centimetres' : 'inches'}`} />
          <span class="muted small" style="width:22px">${unit}</span>
        </label>`;
      })}
      ${bf ? html`<div class="bf-card">
          <div class="row" style="justify-content:space-between;align-items:baseline"><span style="font-weight:600">Estimated body fat</span><span class="rnd" style="font-size:24px;font-weight:700">${bf.pct}%</span></div>
          <div class="small muted">Likely ${bf.lo}–${bf.hi}%${bf.fatLb ? ` · fat ${bf.fatLb} lb · lean ${bf.leanLb} lb` : ''}</div>
          <div class="small muted">Navy ${bf.navy}%${bf.army != null ? ` · Army ${bf.army}%` : ' · Army needs a weigh-in'} · Relative Fat Mass ${bf.rfm}% · from ${new Date(`${bf.date}T12:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}. Tape methods are within about ±3.5%; the trend matters more than one number.</div>
        </div>`
        : html`<div class="small muted">Add waist and neck to get a body fat estimate.</div>`}
      <div class="row" style="justify-content:flex-end;gap:6px;margin-top:4px"><button class="btn sm ghost" onClick=${() => setOpen(false)}>Cancel</button><button class="btn sm" onClick=${save}>Save</button></div>
    </div>`}
  </div>`;
}

// ======================= Home: tallies (drinks, anything counted) =======================
function TallyCard({ date, goEdit }) {
  const counters = D.tallyCounters();
  if (!counters.length) return null;
  async function bump(c, d) {
    const cur = D.tallyOn(c.id, date);
    const next = Math.max(0, cur + d);
    if (next === cur) return;
    haptic(d > 0 ? 'medium' : 'select');
    const id = D.tallyId(c.id, date);
    await store.put('tally', { counterId: c.id, count: next, ...D.tapTimes(store.data(id), next) }, { id, date });
  }
  return html`<section class="hc" style="gap:4px">
    <div class="hc-head" style="--hc:var(--muted)"><${Icon} name="plus" size=${16} width=${2.4} /><span>Tallies</span>
      ${goEdit && html`<button class="when" style="border:0;background:none;padding:4px 0 4px 8px;color:var(--link);font-weight:500" onClick=${goEdit}>Edit</button>`}</div>
    ${counters.map((c) => {
      const n = D.tallyOn(c.id, date);
      const col = habitColor(c.data.color);
      return html`<div class="tally-row" style=${`--hcol:${col}`}>
        <span class="hglyph" style="width:38px;height:38px"><${Icon} name=${c.data.icon || 'plus'} size=${19} stroke="#fff" width=${2.1} /></span>
        <div class="grow"><div style="font-weight:600;font-size:16px">${c.data.name}</div><div class="small muted">Today${c.data.limit ? ` · limit ${c.data.limit}` : ''}</div></div>
        <button class="hminus" style="width:36px;height:36px;border-radius:18px" disabled=${!n} aria-label=${`One less ${c.data.name}`} onClick=${() => bump(c, -1)}><${Icon} name="minus" size=${16} width=${3} /></button>
        <span class=${'tally-n rnd' + (c.data.limit && n > c.data.limit ? ' over' : '')} aria-live="polite">${n}</span>
        <button class="tally-plus" aria-label=${`Add one ${c.data.name}`} onClick=${() => bump(c, 1)}><${Icon} name="plus" size=${20} width=${3} stroke="#fff" /></button>
      </div>`;
    })}
  </section>`;
}

// ======================= Home: steps =======================
function StepsCard({ date }) {
  const rec = store.data(`steps:${date}`);
  const [editing, setEditing] = useState(false);
  const [val, setVal] = useState('');
  const goal = D.stepGoal();
  const count = Number(rec?.count) || 0;
  const week = Array.from({ length: 7 }, (_, i) => D.stepsOn(day.addDays(date, i - 6)));

  async function save() {
    const v = Math.round(Number(String(val).replace(/[,\s]/g, '')));
    if (v >= 0 && v < 200000 && String(val).trim() !== '') {
      haptic(goal && v >= goal && count < goal ? 'success' : 'medium');
      await store.put('steps', { count: v, source: 'manual' }, { id: `steps:${date}`, date });
      setEditing(false);
      toast(goal && v >= goal ? 'Step goal reached' : 'Steps saved', 'check');
    } else {
      haptic('warn');
      toast('Enter your step count');
    }
  }

  return html`<section class="hc">
    <div class="hc-head" style="--hc:var(--red)"><${Icon} name="run" size=${16} width=${2.4} /><span>Steps</span>
      <span class="when">${goal ? `Goal ${num(goal)}` : ''}</span></div>
    <div class="hc-body" style="align-items:center">
      ${editing
        ? html`<div class="row grow" style="gap:8px"><input class="num-input" style="width:130px;height:46px;font-size:24px" inputmode="numeric" autofocus value=${val} onInput=${(e) => setVal(e.target.value)} onKeyDown=${(e) => e.key === 'Enter' && save()} aria-label="Step count" /><span class="muted" style="font-weight:600">steps</span></div>
            <div class="row" style="gap:6px"><button class="btn sm ghost" onClick=${() => setEditing(false)}>Cancel</button><button class="btn sm" onClick=${save}>Save</button></div>`
        : html`<div style="min-width:0"><div class="hc-val">${rec ? html`<${AnimatedNumber} value=${count} />` : '—'}<small> steps</small></div>
            ${rec && goal > 0 && html`<div class="hc-sub" style=${count >= goal ? 'color:var(--accent-fg);font-weight:600' : ''}>${count >= goal ? 'Goal reached' : `${num(goal - count)} to go`}</div>`}</div>
            <${MiniBars} values=${week} color="#FF453A" width=${84} height=${36} />
            <button class="btn sm" style=${rec ? 'background:var(--card2);color:var(--text)' : ''} aria-label=${rec ? 'Edit steps' : 'Log steps'} onClick=${() => { haptic('light'); setVal(rec ? String(count) : ''); setEditing(true); }}>${rec ? 'Edit' : 'Log'}</button>`}
    </div>
  </section>`;
}

// ======================= Home: today's training =======================
function TrainingCard({ date, goWorkout }) {
  const plan = D.scheduleFor(date);
  const w = D.workoutProgress(date);
  const ses = store.data(`ses:${date}`);
  const mins = ses?.durationMs ? Math.round(ses.durationMs / 60000) : null;
  const sub = w.rest ? 'Recover well' : w.done ? `Done${mins ? ` · ${mins} min` : ''}` : ses?.startedAt ? `In progress · ${w.label}` : `${D.exercisesForDay(date).length} lifts${plan.climb ? ' · climbing' : ''}`;
  return html`<${HC} icon="workout" color="var(--orange)" title="Training" value=${plan.name} sub=${sub} onClick=${goWorkout}
    chart=${html`<${Ring} value=${w.progress} size=${44} width=${6} color="var(--orange)">${w.done && html`<${Icon} name="check" size=${18} width=${3} stroke="var(--orange)" />`}</${Ring}>`} />`;
}

// ======================= Habits =======================
function HabitRow({ habit, date, onMenu }) {
  const h = habit.data;
  const color = habitColor(h.color);
  const st = D.habitStatus(habit, date);
  const wasDone = useRef(st.done);
  const [flash, setFlash] = useState(false);
  useEffect(() => {
    if (st.done && !wasDone.current) {
      setFlash(true);
      const t = setTimeout(() => setFlash(false), 950);
      wasDone.current = st.done;
      return () => clearTimeout(t);
    }
    wasDone.current = st.done;
  }, [st.done]);
  const press = useLongPress((at) => onMenu(habit, st, at));
  const bump = (d) => {
    const willFinish = d > 0 && st.count + d >= st.target;
    haptic(willFinish ? 'success' : d > 0 ? 'medium' : 'select');
    D.bumpHabit(habit, date, d);
  };
  const ring = (inner) => html`<${Ring} value=${st.progress} size=${48} width=${5} color=${color}>${!st.done && inner}</${Ring}><span class="fill"><${Icon} name="check" size=${20} width=${3} stroke="#fff" /></span>`;

  let sub;
  let right;
  if (st.kind === 'auto') {
    sub = st.done ? 'Done' : html`<span class="badge-soft">Auto</span>${st.label}`;
    right = html`<span class=${'hring' + (st.done ? ' done' : '')} role="img" aria-label=${st.done ? 'Done automatically' : `Fills in by itself: ${st.label}`}>${ring(html`<${Icon} name="bolt" size=${15} width=${2.2} stroke="var(--faint)" />`)}</span>`;
  } else if (st.kind === 'single') {
    sub = st.done ? 'Done' : st.hint || 'To do';
    right = html`<button class=${'hring' + (st.done ? ' done' : '')} disabled=${st.done && st.manual === 0} aria-label=${st.done ? `Untick ${h.name}` : `Tick ${h.name}`} onClick=${() => bump(st.done ? -1 : 1)}>${ring(null)}</button>`;
  } else {
    sub = html`<span class="hsteps" aria-hidden="true">${Array.from({ length: st.target }, (_, i) => html`<i class=${i < st.auto ? 'auto' : i < st.count ? 'on' : ''}></i>`)}</span>${st.done ? 'Done' : `${st.count} of ${st.target}`}${st.autoAvailable && html`<span class="badge-soft">1 auto</span>`}`;
    right = html`
      ${st.manual > 0 && !st.done && html`<button class="hminus" aria-label=${`Remove one from ${h.name}`} onClick=${() => bump(-1)}><${Icon} name="minus" size=${14} width=${3} /></button>`}
      <button class=${'hring' + (st.done ? ' done' : '')} disabled=${st.done && st.manual === 0} aria-label=${st.done ? `Remove one from ${h.name}` : `Add one to ${h.name}`} onClick=${() => bump(st.done ? -1 : 1)}>${ring(html`<${Icon} name="plus" size=${18} width=${2.8} />`)}</button>`;
  }
  return html`<div class=${'hrow' + (st.done ? ' is-done' : '') + (flash ? ' flash' : '')} style=${`--hcol:${color}`} ...${press}>
    <span class="hglyph"><${Icon} name=${h.icon} size=${21} stroke="#fff" width=${2.1} /></span>
    <div class="grow"><div class="hname">${st.title}</div><div class="hsub">${sub}</div></div>
    ${right}
  </div>`;
}

// ======================= Today view =======================
export function TodayView({ date, setDate, syncState, goEditHabit, goWorkout, goAccount, goTallies, username }) {
  const habits = D.habitsFor(date);
  const [book, setBook] = useState(false);
  const nEvents = D.dayEvents(date).length;
  const done = habits.filter((h) => D.habitStatus(h, date).done).length;
  const [menu, setMenu] = useState(null);
  const status = syncState?.status || 'idle';
  const syncColor = { ok: 'var(--green)', syncing: 'var(--blue)', error: 'var(--red)', offline: 'var(--faint)', idle: 'var(--faint)' }[status] || 'var(--faint)';
  const avatar = html`<button class="avatar" title=${'Sync: ' + status} aria-label=${`Account. Sync status: ${status}`} onClick=${() => { haptic('light'); goAccount && goAccount(); }}>${(username || '?').slice(0, 1).toUpperCase()}<span class="sync-dot" style=${`background:${syncColor};${status === 'syncing' ? 'animation:fade 0.8s ease-in-out infinite alternate' : ''}`}></span></button>`;

  function openMenu(habit, st, at) {
    const items = [];
    if (st.kind !== 'auto') {
      items.push({ label: st.done ? 'Mark not done' : 'Mark done', icon: st.done ? 'undo' : 'check', onClick: () => D.bumpHabit(habit, date, st.done ? -(st.manual || 0) : st.target), disabled: st.done && !st.manual });
      if (st.kind === 'count') items.push({ label: 'Undo one', icon: 'minus', onClick: () => D.bumpHabit(habit, date, -1), disabled: !st.manual });
    }
    if (goEditHabit) items.push({ label: 'Edit habit', icon: 'pen', onClick: () => goEditHabit(habit.id) });
    if (!items.length) items.push({ label: 'Ticks itself automatically', icon: 'bolt', onClick: () => {}, disabled: true });
    setMenu({ at, title: habit.data.name, items });
  }

  return html`<${Page} title=${dayTitle(date)} sub=${daySub(date)} left=${avatar} right=${html`<${DateNav} date=${date} setDate=${setDate} />`}>
    <${WeekStrip} date=${date} setDate=${setDate} />
    <${DayHero} date=${date} habits=${habits} done=${done} />
    <${FoodCard} date=${date} />
    <div class="section-h"><h2>Habits</h2><span class="small muted num">${done} of ${habits.length} done</span></div>
    ${habits.length > 0
      ? html`<div class="habits">${habits.map((h) => html`<${HabitRow} key=${h.id} habit=${h} date=${date} onMenu=${openMenu} />`)}</div>`
      : html`<p class="muted center" style="padding:20px;text-align:center">No habits for this weekday. Add some in the Edit tab.</p>`}
    ${habits.length > 0 && html`<p class="small faint" style="text-align:center">Tap a ring to tick it · press and hold for more</p>`}
    <${TallyCard} date=${date} goEdit=${goTallies} />
    <div class="section-h"><h2>Body and training</h2></div>
    <${StepsCard} date=${date} />
    <${WeightCard} date=${date} />
    <${TrainingCard} date=${date} goWorkout=${goWorkout} />
    <button class="nav-row" onClick=${() => { haptic('light'); setBook(true); }}>
      <span class="ico-tile lg" style="background:var(--card2)"><${Icon} name="book" size=${20} stroke="var(--text)" /></span>
      <span class="grow"><span class="t" style="display:block">Log book</span><span class="small muted">${nEvents ? `${nEvents} entr${nEvents === 1 ? 'y' : 'ies'} with times` : 'Everything you log, with its time'}</span></span>
      <span class="chev"><${Icon} name="right" size=${15} /></span>
    </button>
    ${book && html`<${LogSheet} date=${date} start="all" onClose=${() => setBook(false)} />`}
    ${menu && html`<${ContextMenu} ...${menu} onClose=${() => setMenu(null)} />`}
  </${Page}>`;
}

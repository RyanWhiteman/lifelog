import { html, useState, useMemo, useRef, useEffect } from '../../vendor/preact-htm.js';
import * as store from '../core/store.js';
import * as day from '../core/day.js';
import * as D from '../domain.js';
import { Icon, Sheet, toast, num, fmtW, compressImage, Page, haptic, AnimatedNumber, Ring, useLongPress, ContextMenu, habitColor, Toggle } from './common.js';
import { Spark } from './charts.js';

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
          dot = done === hs.length ? '#30D158' : done > 0 ? '#FFD60A' : d < t ? '#FF453A' : 'rgba(235,235,245,0.25)';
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

function perLabel(f) {
  const kcal = Number(f.n?.calories) || 0;
  return `${num(kcal)} kcal per ${fmtW(f.per || 100)} g${f.unitName ? ` · 1 ${f.unitName} = ${fmtW(f.unitGrams)} g` : ''}`;
}

// ======================= Food form (new / edit preset) =======================
export function FoodForm({ initial = {}, onSave, onCancel, allowTransient, saveLabel = 'Save food' }) {
  const [f, setF] = useState({ per: 100, n: {}, ...initial, n: { ...(initial.n || {}) } });
  const [more, setMore] = useState(false);
  const [photo, setPhoto] = useState(initial.photoId ? store.data(initial.photoId)?.b64 : initial.photoB64 || null);
  const [asPreset, setAsPreset] = useState(true);
  const fileRef = useRef();
  const setN = (k, v) => setF({ ...f, n: { ...f.n, [k]: v === '' ? '' : Number(v) } });
  const main = D.NUTRIENTS.slice(0, 4);
  const extra = D.NUTRIENTS.slice(4);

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
    if (!f.name?.trim()) return toast('Give the food a name');
    if (!(Number(f.per) > 0)) return toast('Enter the amount the label is for');
    const clean = { ...f, name: f.name.trim(), per: Number(f.per), n: Object.fromEntries(Object.entries(f.n).filter(([, v]) => v !== '' && Number.isFinite(Number(v)))) };
    if (clean.unitName && !(Number(clean.unitGrams) > 0)) delete clean.unitName;
    onSave(clean, { photo, asPreset: allowTransient ? asPreset : true });
  }

  return html`<div class="stack" style="gap:14px">
    <div class="row">
      <button class="thumb lg" style="border:0;padding:0;overflow:hidden" aria-label="Add a photo" onClick=${() => fileRef.current.click()}>
        ${photo ? html`<img src=${photo} alt="" style="width:100%;height:100%;object-fit:cover" />` : html`<${Icon} name="camera" size=${22} />`}
      </button>
      <input ref=${fileRef} type="file" accept="image/*" class="hidden" onChange=${pick} />
      <label class="field grow"><span>Name</span><input class="input" value=${f.name || ''} onInput=${(e) => setF({ ...f, name: e.target.value })} placeholder="e.g. Chicken breast, grilled" /></label>
    </div>
    <div class="grid2">
      <label class="field"><span>Label values are for (g)</span><input class="input" inputmode="decimal" value=${f.per} onInput=${(e) => setF({ ...f, per: e.target.value })} /></label>
      <div class="field"><span>Unit (optional)</span><div class="row" style="gap:6px">
        <input class="input" style="padding:0 10px" placeholder="egg" value=${f.unitName || ''} onInput=${(e) => setF({ ...f, unitName: e.target.value })} aria-label="Unit name" />
        <input class="input" style="padding:0 10px;width:76px" inputmode="decimal" placeholder="g" value=${f.unitGrams || ''} onInput=${(e) => setF({ ...f, unitGrams: e.target.value })} aria-label="Grams per unit" />
      </div></div>
    </div>
    <div class="grid2">
      ${main.map((n) => html`<label class="field"><span>${n.label} (${n.unit})</span><input class="input" inputmode="decimal" value=${f.n[n.key] ?? ''} onInput=${(e) => setN(n.key, e.target.value)} /></label>`)}
    </div>
    <button class="btn ghost sm" onClick=${() => setMore(!more)}>${more ? 'Hide' : 'Show'} other nutrients (${extra.length})</button>
    ${more && html`<div class="grid2">${extra.map((n) => html`<label class="field"><span>${n.label} (${n.unit})</span><input class="input" inputmode="decimal" value=${f.n[n.key] ?? ''} onInput=${(e) => setN(n.key, e.target.value)} /></label>`)}</div>`}
    ${allowTransient && html`<div class="between"><span style="font-weight:600">Save as preset</span><${Toggle} on=${asPreset} label="Save as preset" onChange=${setAsPreset} /></div>`}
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
  const { photoB64, ...rest } = clean;
  const rec = await store.put('food', { ...rest, photoId }, { id: existingId, merge: false });
  return rec;
}

// ======================= Meals (combos) =======================
export function MealThumb({ meal }) {
  const photo = meal?.photoId ? store.data(meal.photoId)?.b64 : null;
  if (photo) return html`<img class="thumb" src=${photo} alt="" />`;
  return html`<span class="thumb" aria-hidden="true" style="background:rgba(255,159,10,0.2);color:#FF9F0A"><${Icon} name="food" size=${18} stroke="#FF9F0A" /></span>`;
}

function MacroTiles({ n, bg = 'var(--card)' }) {
  return html`<div class="grid4">
    <div class="mini" style=${`align-items:center;background:${bg}`}><span class="v" style="color:var(--accent)">${num(n.calories)}</span><span class="k">kcal</span></div>
    <div class="mini" style=${`align-items:center;background:${bg}`}><span class="v" style="color:var(--protein)">${num(n.protein, 1)}g</span><span class="k">protein</span></div>
    <div class="mini" style=${`align-items:center;background:${bg}`}><span class="v" style="color:var(--run)">${num(n.carbs, 1)}g</span><span class="k">carbs</span></div>
    <div class="mini" style=${`align-items:center;background:${bg}`}><span class="v" style="color:#FFC53D">${num(n.fat, 1)}g</span><span class="k">fat</span></div>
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
          <button class="icon-btn sm" style="background:transparent" aria-label=${'Remove ' + it.name} onClick=${() => drop(i)}><${Icon} name="x" size=${15} stroke="rgba(235,235,245,0.45)" /></button>
        </div>`;
      })}</div>`}
      <label class="search"><${Icon} name="plus" size=${18} stroke="rgba(235,235,245,0.5)" /><input value=${q} onInput=${(e) => setQ(e.target.value)} placeholder=${items.length ? 'Add another ingredient' : 'Add an ingredient from your foods'} aria-label="Find an ingredient" /></label>
      ${q.trim() && html`<div class="group anim-fade" style="background:var(--card2)">
        ${found.map((r) => html`<button class="group-row" onClick=${() => addFood(r)}><${Thumb} food=${r.data} /><span class="grow"><span style="display:block;font-weight:600">${r.data.name}</span><span class="small muted">${perLabel(r.data)}</span></span><${Icon} name="plus" size=${18} stroke="#4DA3FF" /></button>`)}
        <button class="group-row" onClick=${() => { haptic('light'); setNewFood({ name: q.trim() }); setQ(''); }}><span class="thumb" style="background:rgba(10,132,255,0.2);color:#7DBBFF"><${Icon} name="plus" size=${18} /></span><span class="grow" style="font-weight:600;color:#7DBBFF">New food “${q.trim()}”</span></button>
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
  const [amount, setAmount] = useState('');
  const [useUnit, setUseUnit] = useState(false);
  const [usda, setUsda] = useState({ loading: false, items: [], error: '' });
  const [prefill, setPrefill] = useState(null);
  const amountRef = useRef();
  const results = useMemo(() => D.searchFoods(query).slice(0, 30), [query, mode]);
  const mealResults = useMemo(() => D.searchMeals(query).slice(0, 12), [query, mode]);

  useEffect(() => {
    if ((mode === 'amount' || mode === 'meal') && amountRef.current) setTimeout(() => amountRef.current?.focus(), 60);
  }, [mode]);

  const grams = useUnit && food?.unitGrams ? Number(amount || 0) * Number(food.unitGrams) : Number(amount || 0);
  const n = food ? D.nutrientsFor(food, grams) : {};
  const totals = D.dayTotals(date);
  const goal = D.proteinGoal(date);

  function choose(rec) {
    setFood({ id: rec.id, ...rec.data });
    setAmount('');
    setUseUnit(false);
    setMode('amount');
  }

  async function add() {
    if (!(grams > 0)) {
      haptic('warn');
      return toast('Enter how much you ate');
    }
    haptic('success');
    await store.put('foodlog', { foodId: food.id || null, name: food.name, grams: D.round(grams, 1), n }, { date });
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
    await store.put('foodlog', { mealId: meal.id, foodId: null, name: meal.name, servings: Number(serv), grams: D.round(mealCalc.grams * mealRatio, 1), n: mealN, items, ingredients: D.ingredientsText(items) }, { date });
    toast(`Added ${meal.name}`, 'check');
    onClose();
  }

  async function runUsda() {
    if (!query.trim()) return toast('Type a food to look up');
    setMode('usda');
    setUsda({ loading: true, items: [], error: '' });
    try {
      setUsda({ loading: false, items: await D.usdaSearch(query.trim()), error: '' });
    } catch (e) {
      setUsda({ loading: false, items: [], error: navigator.onLine ? e.message : 'You are offline. The USDA lookup needs a connection.' });
    }
  }

  let body;
  if (mode === 'search') {
    body = html`
      <label class="search" style="border:1.5px solid var(--accent)">
        <${Icon} name="search" size=${18} stroke="#A1A1AA" />
        <input autofocus value=${query} onInput=${(e) => setQuery(e.target.value)} placeholder="Search your foods…" aria-label="Search your foods" />
      </label>
      ${mealResults.length > 0 && html`<div>
        <span class="tiny-label">Meals</span>
        ${mealResults.map((r) => html`<button class="list-row" onClick=${() => chooseMeal(r)}><${MealThumb} meal=${r.data} /><span class="grow" style="min-width:0"><span style="display:block;font-weight:700">${r.data.name}</span><span class="small muted" style="display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${(r.data.items || []).length} ingredients · ${num(r.data.n?.calories / (r.data.servings || 1))} kcal${(r.data.servings || 1) > 1 ? ' a serving' : ''}</span></span><${Icon} name="right" size=${16} stroke="rgba(235,235,245,0.4)" /></button>`)}
      </div>`}
      <div>
        ${mealResults.length > 0 && html`<span class="tiny-label">Foods</span>`}
        ${results.map((r) => html`<button class="list-row" onClick=${() => choose(r)}><${Thumb} food=${r.data} /><span class="grow"><span style="display:block;font-weight:700">${r.data.name}</span><span class="small muted">${perLabel(r.data)}</span></span><${Icon} name="right" size=${16} stroke="rgba(235,235,245,0.4)" /></button>`)}
        ${!results.length && !mealResults.length && html`<p class="muted small" style="padding:8px 4px">${query ? 'No saved food matches.' : 'No saved foods yet. Add your first one below.'}</p>`}
      </div>
      <div class="stack" style="border-top:1px solid var(--line);padding-top:14px">
        <button class="btn soft" style="color:#FF9F0A;background:rgba(255,159,10,0.14)" onClick=${() => { haptic('light'); setMode('mealnew'); }}><${Icon} name="food" size=${16} stroke="#FF9F0A" /> Build a meal from your foods</button>
        <span class="small muted">Not in your foods?</span>
        <button class="btn soft" onClick=${runUsda}><${Icon} name="search" size=${16} stroke="#4DA3FF" /> Look up ${query ? `"${query}"` : 'a food'} in food databases</button>
        <button class="btn dashed" onClick=${() => { setPrefill({ name: query }); setMode('new'); }}>+ Enter label manually</button>
      </div>`;
  } else if (mode === 'usda') {
    body = html`
      <label class="search"><${Icon} name="search" size=${18} stroke="#A1A1AA" /><input value=${query} onInput=${(e) => setQuery(e.target.value)} onKeyDown=${(e) => e.key === 'Enter' && runUsda()} aria-label="USDA search" /><button class="round-btn" aria-label="Search USDA" onClick=${runUsda}><${Icon} name="search" size=${16} /></button></label>
      ${usda.loading && html`<p class="muted">Searching food databases…</p>`}
      ${usda.error && html`<p style="color:#FCA5A5">${usda.error}</p>`}
      <div>${usda.items.map((it) => html`<button class="list-row" onClick=${() => { setPrefill(it); setMode('new'); }}>
        <span class="grow"><span style="display:block;font-weight:700">${it.name}</span><span class="small muted">${it.brand ? it.brand + ' · ' : ''}${num(it.n.calories)} kcal · ${num(it.n.protein, 1)} g protein per 100 g · ${it.source}</span></span><${Icon} name="right" size=${16} stroke="rgba(235,235,245,0.4)" /></button>`)}</div>
      <button class="btn ghost" onClick=${() => setMode('search')}>Back to my foods</button>`;
  } else if (mode === 'new') {
    body = html`<${FoodForm} initial=${prefill || {}} allowTransient=${true} saveLabel="Continue" onCancel=${() => setMode('search')} onSave=${async (clean, { photo, asPreset }) => {
      if (asPreset) {
        const rec = await saveFood(clean, photo);
        toast('Saved to your foods');
        choose(rec);
      } else {
        setFood({ ...clean, id: null });
        setAmount('');
        setMode('amount');
      }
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
            <input ref=${amountRef} class="grow" inputmode="decimal" value=${serv} onInput=${(e) => setServ(e.target.value.replace(',', '.'))} onKeyDown=${(e) => e.key === 'Enter' && addMeal()} placeholder="1" aria-label="Servings eaten" style="background:transparent;border:0;font-size:26px;font-weight:800;text-align:right;outline:none;width:100%" />
          </label>
          <button class="btn ghost" style="height:56px;width:56px;padding:0" aria-label="Half a serving less" onClick=${() => { haptic('select'); setServ(String(Math.max(0.5, (Number(serv) || 1) - 0.5))); }}><${Icon} name="minus" size=${18} /></button>
          <button class="btn ghost" style="height:56px;width:56px;padding:0" aria-label="Half a serving more" onClick=${() => { haptic('select'); setServ(String((Number(serv) || 0) + 0.5)); }}><${Icon} name="plus" size=${18} /></button>
        </div>
        <${MacroTiles} n=${mealN} />
        <span class="small muted">After adding: ${num((totals.calories || 0) + (mealN.calories || 0))} kcal · ${num((totals.protein || 0) + (mealN.protein || 0))} g protein${goal && (totals.protein || 0) < goal && (totals.protein || 0) + (mealN.protein || 0) >= goal ? ' · protein goal hit' : ''}</span>
        <button class="btn block" onClick=${addMeal}>Add to ${date === day.today() ? 'today' : day.pretty(date)}</button>
      </div>
      <button class="btn ghost" onClick=${() => setMode('search')}>Choose something else</button>`;
  } else {
    const unitMode = food?.unitName && Number(food.unitGrams) > 0;
    body = html`
      <div class="card" style="background:var(--card2);gap:14px">
        <div class="row"><${Thumb} food=${food} /><div class="grow"><div style="font-weight:700;font-size:16px">${food.name}</div><div class="small muted">${food.id ? 'Preset · ' : 'One-off · '}${perLabel(food)}</div></div></div>
        <div class="row">
          <label class="row grow" style="height:56px;padding:0 16px;border-radius:14px;background:var(--card)">
            <span class="small muted">Amount</span>
            <input ref=${amountRef} class="grow" inputmode="decimal" value=${amount} onInput=${(e) => setAmount(e.target.value.replace(',', '.'))} onKeyDown=${(e) => e.key === 'Enter' && add()} placeholder="0" aria-label="Amount eaten" style="background:transparent;border:0;font-size:26px;font-weight:800;text-align:right;outline:none;width:100%" />
            <span style="font-weight:700;color:var(--muted)">${useUnit ? food.unitName : 'g'}</span>
          </label>
          ${unitMode && html`<button class="btn ghost" style="height:56px;white-space:nowrap" onClick=${() => setUseUnit(!useUnit)}>${useUnit ? 'grams' : food.unitName + 's'}</button>`}
        </div>
        <${MacroTiles} n=${n} />
        <span class="small muted">After adding: ${num((totals.calories || 0) + (n.calories || 0))} kcal · ${num((totals.protein || 0) + (n.protein || 0))} g protein${goal && (totals.protein || 0) < goal && (totals.protein || 0) + (n.protein || 0) >= goal ? ' · protein goal hit' : ''}</span>
        <button class="btn block" onClick=${add}>Add to ${date === day.today() ? 'today' : day.pretty(date)}</button>
      </div>
      <button class="btn ghost" onClick=${() => setMode('search')}>Choose a different food</button>`;
  }

  const title = { new: 'New food', usda: 'Food lookup', mealnew: 'New meal', meal: 'Add meal' }[mode] || 'Add food';
  return html`<${Sheet} title=${title} onClose=${onClose} tall=${mode !== 'amount' && mode !== 'meal'}>${body}</${Sheet}>`;
}

// ======================= Food log sheet (fix mistakes) =======================
function LogSheet({ date, onClose }) {
  const logs = store.onDate('foodlog', date).sort((a, b) => a.createdAt - b.createdAt);
  const [edit, setEdit] = useState(null);
  return html`<${Sheet} title=${`Food log · ${day.pretty(date)}`} onClose=${onClose}>
    ${!logs.length && html`<p class="muted">Nothing logged on this day.</p>`}
    <div>${logs.map((l) => html`<div class="list-row">
      <div class="grow" style="min-width:0"><div style="font-weight:700">${l.data.name}${l.data.mealId ? html`<span class="small muted" style="font-weight:500"> · meal${l.data.servings && l.data.servings !== 1 ? ` ×${fmtW(l.data.servings)}` : ''}</span>` : ''}</div><div class="small muted">${fmtW(l.data.grams)} g · ${num(l.data.n?.calories)} kcal · ${num(l.data.n?.protein, 1)} g protein</div>${l.data.ingredients && html`<div class="small muted" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${l.data.ingredients}</div>`}</div>
      ${edit === l.id
        ? html`<input class="num-input" style="width:80px" inputmode="decimal" autofocus defaultValue=${l.data.grams} aria-label="Grams" onChange=${async (e) => {
            const g = Number(e.target.value);
            if (g > 0) {
              const food = l.data.foodId ? store.data(l.data.foodId) : null;
              const ratio = g / (l.data.grams || 1);
              const n = food ? D.nutrientsFor(food, g) : Object.fromEntries(Object.entries(l.data.n || {}).map(([k, v]) => [k, D.round(v * ratio, 1)]));
              const extra = l.data.items ? (() => { const items = l.data.items.map((it) => ({ ...it, grams: D.round(Number(it.grams) * ratio, 1) })); return { items, ingredients: D.ingredientsText(items), servings: l.data.servings ? D.round(l.data.servings * ratio, 2) : undefined }; })() : {};
              await store.put('foodlog', { grams: g, n, ...extra }, { id: l.id });
            }
            setEdit(null);
          }} />`
        : html`<button class="icon-btn sm" aria-label=${'Change amount of ' + l.data.name} onClick=${() => setEdit(l.id)}><${Icon} name="pen" size=${15} /></button>`}
      <button class="icon-btn sm" aria-label=${'Delete ' + l.data.name} onClick=${() => store.remove(l.id)}><${Icon} name="trash" size=${15} stroke="#FCA5A5" /></button>
    </div>`)}</div>
  </${Sheet}>`;
}

// ======================= Nutrition card =======================
function NutritionCard({ date }) {
  const [q, setQ] = useState('');
  const [sheet, setSheet] = useState(null);
  const [log, setLog] = useState(false);
  const t = D.dayTotals(date);
  const goal = D.proteinGoal(date);
  const results = q.trim() ? D.searchFoods(q).slice(0, 5) : [];
  const mealHits = q.trim() ? D.searchMeals(q).slice(0, 3) : [];
  const openRec = (r) => open(r.type === 'meal' ? { meal: r } : { food: r });
  const recents = D.recentFoods(3);
  const count = store.onDate('foodlog', date).length;
  const pPct = goal ? Math.min(1, (t.protein || 0) / goal) : 0;
  const open = (s) => { haptic('light'); setSheet(s); setQ(''); };
  return html`<section class="card pad20" style="gap:14px">
    <div class="grid2">
      <div class="stat-tile" style="background:rgba(48,209,88,0.12)">
        <span class="k" style="color:#7EE2A0">Calories</span>
        <span class="v num"><${AnimatedNumber} value=${Math.round(t.calories || 0)} /></span>
        <span class="small muted">kcal</span>
      </div>
      <div class="stat-tile" style="background:var(--protein-soft)">
        <span class="k" style="color:var(--protein-text)">Protein</span>
        <span class="v num"><${AnimatedNumber} value=${Math.round(t.protein || 0)} /><small> / ${goal} g</small></span>
        <div class="meter"><i style=${`width:${pPct * 100}%;background:${pPct >= 1 ? '#30D158' : '#FF9F0A'}`}></i></div>
      </div>
    </div>
    <div style="position:relative">
      <label class="search">
        <${Icon} name="search" size=${18} stroke="rgba(235,235,245,0.5)" width=${2.2} />
        <input value=${q} onInput=${(e) => setQ(e.target.value)} onKeyDown=${(e) => { if (e.key === 'Enter' && (mealHits[0] || results[0])) openRec(mealHits[0] || results[0]); }} placeholder="Search your foods" aria-label="Search your foods" />
        <button class="round-btn" aria-label="Add food" onClick=${() => open({ query: q })}><${Icon} name="plus" size=${18} width=${2.6} /></button>
      </label>
      ${q.trim() && html`<div class="group anim-fade" style="margin-top:8px;background:var(--card2)">
        ${mealHits.map((r) => html`<button class="group-row" onClick=${() => openRec(r)}><${MealThumb} meal=${r.data} /><span class="grow" style="min-width:0"><span style="display:block;font-weight:600">${r.data.name}</span><span class="small muted">Meal · ${(r.data.items || []).length} ingredients</span></span></button>`)}
        ${results.map((r) => html`<button class="group-row" onClick=${() => open({ food: r })}><${Thumb} food=${r.data} /><span class="grow"><span style="display:block;font-weight:600">${r.data.name}</span><span class="small muted">${perLabel(r.data)}</span></span></button>`)}
        <button class="group-row" onClick=${() => open({ query: q })}><span class="thumb" style="background:rgba(10,132,255,0.2);color:#7DBBFF"><${Icon} name="plus" size=${18} /></span><span class="grow" style="font-weight:600;color:#7DBBFF">${results.length ? 'Something else…' : `Add "${q}"`}</span></button>
      </div>`}
    </div>
    ${!q.trim() && (recents.length > 0 || count > 0) && html`<div class="between">
      <div class="chips">${recents.map((r) => html`<button class="chip" onClick=${() => openRec(r)}>${r.data.name}</button>`)}</div>
      ${count > 0 && html`<button class="chip" style="background:transparent;color:#7DBBFF" onClick=${() => { haptic('light'); setLog(true); }} aria-label="Show food log">${count} logged ›</button>`}
    </div>`}
    ${sheet && html`<${AddFoodSheet} date=${date} start=${sheet} onClose=${() => setSheet(null)} />`}
    ${log && html`<${LogSheet} date=${date} onClose=${() => setLog(false)} />`}
  </section>`;
}

// ======================= Weight card =======================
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

  return html`<section class="card" style="flex-direction:row;align-items:center;gap:14px;padding:16px 18px">
    <div class="stack grow" style="gap:3px">
      <span class="card-kicker"><${Icon} name="scale" size=${15} stroke="#64D2FF" width=${2.2} />Weight${!rec && latest ? ' · last logged' : ''}</span>
      ${editing
        ? html`<div class="row" style="gap:8px"><input class="num-input" style="width:110px;height:44px;font-size:24px" inputmode="decimal" autofocus value=${val} onInput=${(e) => setVal(e.target.value)} onKeyDown=${(e) => e.key === 'Enter' && save()} aria-label="Weight in pounds" /><span class="muted">lb</span></div>`
        : html`<div class="row" style="align-items:baseline;gap:5px"><span class="big-num num" style="font-size:30px">${latest ? html`<${AnimatedNumber} value=${latest} dp=${1} />` : '—'}</span><span class="muted">lb</span></div>`}
      ${delta != null && !editing && html`<span class="small" style=${`color:${delta <= 0 ? '#30D158' : '#FF9F0A'};font-weight:600`}>${delta > 0 ? '+' : '−'}${Math.abs(delta).toFixed(1)} lb vs last week</span>`}
    </div>
    ${!editing && html`<${Spark} values=${values} width=${92} height=${40} color="#64D2FF" />`}
    ${editing
      ? html`<div class="row" style="gap:6px"><button class="btn sm ghost" onClick=${() => setEditing(false)}>Cancel</button><button class="btn sm" onClick=${save}>Save</button></div>`
      : html`<button class="btn sm" style=${rec ? 'background:var(--card2);color:var(--text)' : ''} onClick=${() => { haptic('light'); setVal(rec ? rec.lb : ''); setEditing(true); }}>${rec ? 'Edit' : 'Log'}</button>`}
  </section>`;
}

// ======================= Habits =======================
function HabitCard({ habit, date, onMenu }) {
  const h = habit.data;
  const color = habitColor(h.color);
  const st = D.habitStatus(habit, date);
  const wasDone = useRef(st.done);
  const [shine, setShine] = useState(false);
  useEffect(() => {
    if (st.done && !wasDone.current) {
      setShine(true);
      const t = setTimeout(() => setShine(false), 950);
      wasDone.current = st.done;
      return () => clearTimeout(t);
    }
    wasDone.current = st.done;
  }, [st.done]);
  const press = useLongPress((at) => onMenu(habit, st, at));
  const bump = (d) => {
    const willFinish = d > 0 && st.count + d >= st.target;
    haptic(willFinish ? 'success' : d > 0 ? 'light' : 'select');
    D.bumpHabit(habit, date, d);
  };
  const btn = (name, label, onClick, cls = '', disabled = false) => html`<button class=${'hbtn ' + cls} aria-label=${label} disabled=${disabled} onClick=${onClick}>${name && html`<${Icon} name=${name} size=${cls.includes('minus') ? 14 : 18} width=${3} stroke=${cls.includes('done') ? color : 'currentColor'} />`}</button>`;

  let right;
  let detail = null;
  if (st.kind === 'auto') {
    right = st.done
      ? html`<span class="hbtn done" style="border:0" aria-label="Done automatically"><${Icon} name="check" size=${18} width=${3} stroke=${color} /></span>`
      : html`<span class="badge">Auto · ${st.label}</span>`;
    detail = html`<div class="bar"><i style=${`width:${Math.round(st.progress * 100)}%`}></i></div>`;
  } else if (st.kind === 'single') {
    right = st.done
      ? btn('check', `Untick ${h.name}`, () => bump(-1), 'done', st.manual === 0)
      : btn(null, `Tick ${h.name}`, () => bump(1));
  } else {
    detail = html`<div class="segs">${Array.from({ length: st.target }, (_, i) => html`<span class=${i < st.auto ? 'auto' : i < st.count ? 'on' : ''}></span>`)}</div>`;
    right = html`<div class="row" style="gap:8px">
      <span class="num" style="font-size:15px;font-weight:600">${st.count}/${st.target}</span>
      ${st.manual > 0 && !st.done && btn('minus', `Remove one from ${h.name}`, () => bump(-1), 'minus')}
      ${st.done
        ? btn('check', `Remove one from ${h.name}`, () => bump(-1), 'done', st.manual === 0)
        : btn('plus', `Add one to ${h.name}`, () => bump(1))}
    </div>`;
  }
  return html`<div class=${'habit' + (st.done ? ' is-done' : '') + (shine ? ' shine' : '')} style=${`background-color:${color}`} ...${press}>
    <span class="hicon"><${Icon} name=${h.icon} size=${22} stroke="#fff" /></span>
    <div class="grow"><div class="hname">${st.title}${st.autoAvailable && html`<span class="tag">1 auto</span>`}</div>${detail}</div>
    ${right}
  </div>`;
}

// ======================= Today view =======================
export function TodayView({ date, setDate, syncState, goEditHabit }) {
  const habits = D.habitsFor(date);
  const done = habits.filter((h) => D.habitStatus(h, date).done).length;
  const [menu, setMenu] = useState(null);
  const syncColor = { ok: '#30D158', syncing: '#0A84FF', error: '#FF453A', offline: 'rgba(235,235,245,0.4)', idle: 'rgba(235,235,245,0.4)' }[syncState?.status] || 'rgba(235,235,245,0.4)';
  const syncIcon = html`<span class="glass-btn" title=${'Sync: ' + (syncState?.status || 'idle')} aria-label=${'Sync status: ' + (syncState?.status || 'idle')} style="position:relative"><${Icon} name="cloud" size=${18} stroke=${syncColor} width=${2.2} />${syncState?.status === 'syncing' && html`<span style="position:absolute;right:7px;top:7px;width:7px;height:7px;border-radius:4px;background:#0A84FF;animation:fade 0.8s ease-in-out infinite alternate"></span>`}</span>`;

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

  return html`<${Page} title=${dayTitle(date)} sub=${daySub(date)} left=${syncIcon} right=${html`<${DateNav} date=${date} setDate=${setDate} />`}>
    <${WeekStrip} date=${date} setDate=${setDate} />
    <${NutritionCard} date=${date} />
    <${WeightCard} date=${date} />
    <div class="section-h">
      <h2>Habits</h2>
      <div class="row" style="gap:8px"><span class="small muted num">${done} of ${habits.length}</span><${Ring} value=${habits.length ? done / habits.length : 0} size=${26} width=${4} /></div>
    </div>
    <div class="stack" style="gap:10px">
      ${habits.map((h) => html`<${HabitCard} key=${h.id} habit=${h} date=${date} onMenu=${openMenu} />`)}
      ${!habits.length && html`<p class="muted center" style="padding:20px">No habits for this weekday. Add some in the Edit tab.</p>`}
    </div>
    ${habits.length > 0 && html`<p class="small faint center" style="text-align:center">Press and hold a habit for more options</p>`}
    ${menu && html`<${ContextMenu} ...${menu} onClose=${() => setMenu(null)} />`}
  </${Page}>`;
}

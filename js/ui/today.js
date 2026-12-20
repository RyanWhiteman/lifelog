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

// ======================= Add food sheet =======================
export function AddFoodSheet({ date, start, onClose }) {
  // start: { food (record) } | { query } | { mode:'new' }
  const [mode, setMode] = useState(start.food ? 'amount' : start.mode || 'search');
  const [query, setQuery] = useState(start.query || '');
  const [food, setFood] = useState(start.food ? { id: start.food.id, ...start.food.data } : null);
  const [amount, setAmount] = useState('');
  const [useUnit, setUseUnit] = useState(false);
  const [usda, setUsda] = useState({ loading: false, items: [], error: '' });
  const [prefill, setPrefill] = useState(null);
  const amountRef = useRef();
  const results = useMemo(() => D.searchFoods(query).slice(0, 30), [query, mode]);

  useEffect(() => {
    if (mode === 'amount' && amountRef.current) setTimeout(() => amountRef.current?.focus(), 60);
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
      <div>
        ${results.map((r) => html`<button class="list-row" onClick=${() => choose(r)}><${Thumb} food=${r.data} /><span class="grow"><span style="display:block;font-weight:700">${r.data.name}</span><span class="small muted">${perLabel(r.data)}</span></span><${Icon} name="right" size=${16} stroke="rgba(235,235,245,0.4)" /></button>`)}
        ${!results.length && html`<p class="muted small" style="padding:8px 4px">${query ? 'No saved food matches.' : 'No saved foods yet. Add your first one below.'}</p>`}
      </div>
      <div class="stack" style="border-top:1px solid var(--line);padding-top:14px">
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
        <div class="grid4">
          <div class="mini" style="align-items:center;background:var(--card)"><span class="v" style="color:var(--accent)">${num(n.calories)}</span><span class="k">kcal</span></div>
          <div class="mini" style="align-items:center;background:var(--card)"><span class="v" style="color:var(--protein)">${num(n.protein, 1)}g</span><span class="k">protein</span></div>
          <div class="mini" style="align-items:center;background:var(--card)"><span class="v" style="color:var(--run)">${num(n.carbs, 1)}g</span><span class="k">carbs</span></div>
          <div class="mini" style="align-items:center;background:var(--card)"><span class="v" style="color:#FFC53D">${num(n.fat, 1)}g</span><span class="k">fat</span></div>
        </div>
        <span class="small muted">After adding: ${num((totals.calories || 0) + (n.calories || 0))} kcal · ${num((totals.protein || 0) + (n.protein || 0))} g protein${goal && (totals.protein || 0) < goal && (totals.protein || 0) + (n.protein || 0) >= goal ? ' · protein goal hit' : ''}</span>
        <button class="btn block" onClick=${add}>Add to ${date === day.today() ? 'today' : day.pretty(date)}</button>
      </div>
      <button class="btn ghost" onClick=${() => setMode('search')}>Choose a different food</button>`;
  }

  return html`<${Sheet} title=${mode === 'new' ? 'New food' : mode === 'usda' ? 'Food lookup' : 'Add food'} onClose=${onClose} tall=${mode !== 'amount'}>${body}</${Sheet}>`;
}

// ======================= Food log sheet (fix mistakes) =======================
function LogSheet({ date, onClose }) {
  const logs = store.onDate('foodlog', date).sort((a, b) => a.createdAt - b.createdAt);
  const [edit, setEdit] = useState(null);
  return html`<${Sheet} title=${`Food log · ${day.pretty(date)}`} onClose=${onClose}>
    ${!logs.length && html`<p class="muted">Nothing logged on this day.</p>`}
    <div>${logs.map((l) => html`<div class="list-row">
      <div class="grow"><div style="font-weight:700">${l.data.name}</div><div class="small muted">${fmtW(l.data.grams)} g · ${num(l.data.n?.calories)} kcal · ${num(l.data.n?.protein, 1)} g protein</div></div>
      ${edit === l.id
        ? html`<input class="num-input" style="width:80px" inputmode="decimal" autofocus defaultValue=${l.data.grams} aria-label="Grams" onChange=${async (e) => {
            const g = Number(e.target.value);
            if (g > 0) {
              const food = l.data.foodId ? store.data(l.data.foodId) : null;
              const ratio = g / (l.data.grams || 1);
              const n = food ? D.nutrientsFor(food, g) : Object.fromEntries(Object.entries(l.data.n || {}).map(([k, v]) => [k, D.round(v * ratio, 1)]));
              await store.put('foodlog', { grams: g, n }, { id: l.id });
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
        <input value=${q} onInput=${(e) => setQ(e.target.value)} onKeyDown=${(e) => { if (e.key === 'Enter' && results[0]) open({ food: results[0] }); }} placeholder="Search your foods" aria-label="Search your foods" />
        <button class="round-btn" aria-label="Add food" onClick=${() => open({ query: q })}><${Icon} name="plus" size=${18} width=${2.6} /></button>
      </label>
      ${q.trim() && html`<div class="group anim-fade" style="margin-top:8px;background:var(--card2)">
        ${results.map((r) => html`<button class="group-row" onClick=${() => open({ food: r })}><${Thumb} food=${r.data} /><span class="grow"><span style="display:block;font-weight:600">${r.data.name}</span><span class="small muted">${perLabel(r.data)}</span></span></button>`)}
        <button class="group-row" onClick=${() => open({ query: q })}><span class="thumb" style="background:rgba(10,132,255,0.2);color:#7DBBFF"><${Icon} name="plus" size=${18} /></span><span class="grow" style="font-weight:600;color:#7DBBFF">${results.length ? 'Something else…' : `Add "${q}"`}</span></button>
      </div>`}
    </div>
    ${!q.trim() && (recents.length > 0 || count > 0) && html`<div class="between">
      <div class="chips">${recents.map((r) => html`<button class="chip" onClick=${() => open({ food: r })}>${r.data.name}</button>`)}</div>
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

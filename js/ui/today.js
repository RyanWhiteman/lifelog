import { html, useState, useMemo, useRef, useEffect } from '../../vendor/preact-htm.js';
import * as store from '../core/store.js';
import * as day from '../core/day.js';
import * as D from '../domain.js';
import { Icon, Sheet, toast, num, fmtW, compressImage } from './common.js';
import { Spark } from './charts.js';

// ======================= Shared: week strip =======================
export function WeekStrip({ date, setDate }) {
  const t = day.today();
  return html`<div class="week" role="group" aria-label="Pick a day">
    ${day.weekOf(date).map((d) => {
      const future = d > t;
      let dot = 'transparent';
      if (!future) {
        const hs = D.habitsFor(d);
        if (hs.length) {
          const done = hs.filter((h) => D.habitStatus(h, d).done).length;
          dot = done === hs.length ? '#34D399' : done > 0 ? '#FFC53D' : d < t ? '#F87171' : '#3A3A42';
        }
      }
      return html`<button class=${(d === date ? 'sel ' : '') + (future ? 'future' : '')} disabled=${future} onClick=${() => setDate(d)} aria-pressed=${d === date} aria-label=${day.DAY_NAMES[day.weekday(d)] + ' ' + day.pretty(d)}>
        <span class="dn">${day.DAY_SHORT[day.weekday(d)]}</span>
        <span class="dd">${day.parse(d).getDate()}</span>
        <span class="dot" style=${`background:${dot}`}></span>
      </button>`;
    })}
  </div>`;
}

export function DateHeader({ date, setDate, right }) {
  const t = day.today();
  const isToday = date === t;
  return html`<div class="head">
    <div>
      <div class="sub">${isToday ? day.DAY_NAMES[day.weekday(date)] : `${day.DAY_NAMES[day.weekday(date)]} · past day`}</div>
      <h1>${day.pretty(date)}</h1>
    </div>
    <div class="head-actions">
      ${right}
      ${!isToday && html`<button class="btn sm" onClick=${() => setDate(t)}>Today</button>`}
      <button class="icon-btn" aria-label="Previous week" onClick=${() => setDate(day.addDays(date, -7))}><${Icon} name="left" size=${18} /></button>
      <button class="icon-btn" aria-label="Next week" disabled=${day.addDays(date, 7) > t && date >= t} onClick=${() => setDate(day.addDays(date, 7) > t ? t : day.addDays(date, 7))}><${Icon} name="right" size=${18} /></button>
    </div>
  </div>`;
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
    ${allowTransient && html`<div class="between"><span style="font-weight:600">Save as preset</span><button class=${'toggle' + (asPreset ? ' on' : '')} role="switch" aria-checked=${asPreset} aria-label="Save as preset" onClick=${() => setAsPreset(!asPreset)}></button></div>`}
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
    if (!(grams > 0)) return toast('Enter how much you ate');
    await store.put('foodlog', { foodId: food.id || null, name: food.name, grams: D.round(grams, 1), n }, { date });
    toast(`Added ${food.name}`);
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
        ${results.map((r) => html`<button class="list-row" onClick=${() => choose(r)}><${Thumb} food=${r.data} /><span class="grow"><span style="display:block;font-weight:700">${r.data.name}</span><span class="small muted">${perLabel(r.data)}</span></span><${Icon} name="right" size=${16} stroke="#71717A" /></button>`)}
        ${!results.length && html`<p class="muted small" style="padding:8px 4px">${query ? 'No saved food matches.' : 'No saved foods yet. Add your first one below.'}</p>`}
      </div>
      <div class="stack" style="border-top:1px solid var(--line);padding-top:14px">
        <span class="small muted">Not in your foods?</span>
        <button class="btn soft" onClick=${runUsda}><${Icon} name="search" size=${16} stroke="#4DA3FF" /> Look up ${query ? `"${query}"` : 'a food'} in USDA database</button>
        <button class="btn dashed" onClick=${() => { setPrefill({ name: query }); setMode('new'); }}>+ Enter label manually</button>
      </div>`;
  } else if (mode === 'usda') {
    body = html`
      <label class="search"><${Icon} name="search" size=${18} stroke="#A1A1AA" /><input value=${query} onInput=${(e) => setQuery(e.target.value)} onKeyDown=${(e) => e.key === 'Enter' && runUsda()} aria-label="USDA search" /><button class="round-btn" aria-label="Search USDA" onClick=${runUsda}><${Icon} name="search" size=${16} /></button></label>
      ${usda.loading && html`<p class="muted">Searching USDA…</p>`}
      ${usda.error && html`<p style="color:#FCA5A5">${usda.error}</p>`}
      <div>${usda.items.map((it) => html`<button class="list-row" onClick=${() => { setPrefill(it); setMode('new'); }}>
        <span class="grow"><span style="display:block;font-weight:700">${it.name}</span><span class="small muted">${it.brand ? it.brand + ' · ' : ''}${num(it.n.calories)} kcal · ${num(it.n.protein, 1)} g protein per 100 g</span></span><${Icon} name="right" size=${16} stroke="#71717A" /></button>`)}</div>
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

  return html`<${Sheet} title=${mode === 'new' ? 'New food' : mode === 'usda' ? 'USDA lookup' : 'Add food'} onClose=${onClose} tall=${mode !== 'amount'}>${body}</${Sheet}>`;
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
  return html`<section class="card pad20" style="border-radius:28px;gap:16px">
    <div class="grid2">
      <div class="stat-tile" style="background:rgba(52,211,153,0.13)"><span class="k" style="color:#8EEBC6">Calories</span><span class="v">${num(t.calories)}</span><span class="small muted">kcal ${date === day.today() ? 'today' : 'this day'}</span></div>
      <div class="stat-tile" style="background:var(--protein-soft)"><span class="k" style="color:var(--protein-text)">Protein</span><span class="v">${num(t.protein)}<small> g</small></span><span class="small muted">Goal ${goal} g</span></div>
    </div>
    <div style="position:relative">
      <label class="search">
        <${Icon} name="search" size=${18} stroke="#A1A1AA" />
        <input value=${q} onInput=${(e) => setQ(e.target.value)} onKeyDown=${(e) => { if (e.key === 'Enter' && results[0]) { setSheet({ food: results[0] }); setQ(''); } }} placeholder="Search your foods…" aria-label="Search your foods" />
        <button class="round-btn" aria-label="Add food" onClick=${() => { setSheet({ query: q }); setQ(''); }}><${Icon} name="plus" size=${18} width=${2.5} /></button>
      </label>
      ${q.trim() && html`<div class="card" style="background:var(--card2);margin-top:8px;padding:6px 12px;gap:0">
        ${results.map((r) => html`<button class="list-row" onClick=${() => { setSheet({ food: r }); setQ(''); }}><${Thumb} food=${r.data} /><span class="grow"><span style="display:block;font-weight:700">${r.data.name}</span><span class="small muted">${perLabel(r.data)}</span></span></button>`)}
        <button class="list-row" onClick=${() => { setSheet({ query: q }); setQ(''); }}><span class="thumb" style="background:#1E2A3A;color:#9CCBFF"><${Icon} name="plus" size=${18} /></span><span class="grow" style="font-weight:600">${results.length ? 'Something else…' : `Add "${q}"`}</span></button>
      </div>`}
    </div>
    ${!q.trim() && html`<div class="between">
      <div class="chips">${recents.map((r) => html`<button class="chip" onClick=${() => setSheet({ food: r })}>${r.data.name}</button>`)}</div>
      ${count > 0 && html`<button class="chip" onClick=${() => setLog(true)} aria-label="Show food log">${count} logged</button>`}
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
      await store.put('weight', { lb: v }, { id: `w:${date}`, date });
      setEditing(false);
    } else toast('Enter your weight in lb');
  }

  return html`<section class="card" style="padding:18px 20px;flex-direction:row;align-items:center;justify-content:space-between">
    <div class="stack" style="gap:4px">
      <h2 class="muted" style="font-size:14px;font-weight:600">Weight${rec ? '' : latest ? ' · last logged' : ''}</h2>
      ${editing
        ? html`<div class="row"><input class="num-input" style="width:100px;height:44px;font-size:22px" inputmode="decimal" autofocus value=${val} onInput=${(e) => setVal(e.target.value)} onKeyDown=${(e) => e.key === 'Enter' && save()} aria-label="Weight in pounds" /><span class="muted">lb</span></div>`
        : html`<div class="row" style="align-items:baseline;gap:6px"><span style="font-size:30px;font-weight:800;letter-spacing:-0.5px">${latest ? fmtW(latest) : '—'}</span><span class="muted">lb</span></div>`}
      ${delta != null && !editing && html`<span class="small" style=${`color:${delta <= 0 ? '#34D399' : '#FFB08F'}`}>${delta > 0 ? '+' : '−'}${Math.abs(delta).toFixed(1)} lb vs last week</span>`}
    </div>
    ${!editing && html`<${Spark} values=${values} width=${100} height=${44} />`}
    ${editing
      ? html`<button class="btn sm" onClick=${save}>Save</button>`
      : html`<button class="btn soft sm" style="height:44px" onClick=${() => { setVal(rec ? rec.lb : ''); setEditing(true); }}>${rec ? 'Edit' : 'Log'}</button>`}
  </section>`;
}

// ======================= Habits =======================
function HabitCard({ habit, date }) {
  const h = habit.data;
  const st = D.habitStatus(habit, date);
  const dark = ['#F5B800', '#FFC53D'].includes(h.color);
  const fg = dark ? '#1A1A1A' : '#fff';
  const btn = (name, label, onClick, cls = '', disabled = false) => html`<button class=${'hbtn ' + cls} style=${dark ? 'border-color:#1A1A1A;color:#1A1A1A' : ''} aria-label=${label} disabled=${disabled} onClick=${onClick}>${name && html`<${Icon} name=${name} size=${cls.includes('minus') ? 14 : 18} width=${3} stroke=${cls.includes('done') ? h.color : 'currentColor'} />`}</button>`;

  let right;
  let detail = null;
  if (st.kind === 'auto') {
    right = html`<span class="badge">Auto · ${st.label}</span>`;
    detail = html`<div class="bar"><i style=${`width:${Math.round(st.progress * 100)}%`}></i></div>`;
  } else if (st.kind === 'single') {
    right = st.done
      ? btn('check', `Untick ${h.name}`, () => D.bumpHabit(habit, date, -1), 'done', st.manual === 0)
      : btn(null, `Tick ${h.name}`, () => D.bumpHabit(habit, date, 1));
  } else {
    detail = html`<div class="segs">${Array.from({ length: st.target }, (_, i) => html`<span class=${i < st.auto ? 'auto' : i < st.count ? 'on' : ''}></span>`)}</div>`;
    right = html`<div class="row" style="gap:8px">
      <span style="font-size:15px;font-weight:700">${st.count}/${st.target}</span>
      ${st.manual > 0 && !st.done && btn('minus', `Remove one from ${h.name}`, () => D.bumpHabit(habit, date, -1), 'minus')}
      ${st.done
        ? btn('check', `Remove one from ${h.name}`, () => D.bumpHabit(habit, date, -1), 'done', st.manual === 0)
        : btn('plus', `Add one to ${h.name}`, () => D.bumpHabit(habit, date, 1))}
    </div>`;
  }
  return html`<div class="habit" style=${`background:${h.color};color:${fg}`}>
    <span class="hicon" style=${dark ? 'background:rgba(0,0,0,0.12)' : ''}><${Icon} name=${h.icon} size=${22} stroke=${fg} /></span>
    <div class="grow"><div class="hname">${st.title}${st.autoAvailable && html`<span class="tag">1 auto</span>`}</div>${detail}</div>
    ${right}
  </div>`;
}

// ======================= Today view =======================
export function TodayView({ date, setDate, syncState }) {
  const habits = D.habitsFor(date);
  const done = habits.filter((h) => D.habitStatus(h, date).done).length;
  const dotColor = { ok: '#34D399', syncing: '#4DA3FF', error: '#F87171', offline: '#71717A', idle: '#71717A' }[syncState?.status] || '#71717A';
  return html`<div class="view">
    <${DateHeader} date=${date} setDate=${setDate} right=${html`<span class="sync-dot" title=${'Sync: ' + (syncState?.status || 'idle')} style=${`background:${dotColor}`}></span>`} />
    <${WeekStrip} date=${date} setDate=${setDate} />
    <${NutritionCard} date=${date} />
    <${WeightCard} date=${date} />
    <div class="section-h"><h2>${day.DAY_NAMES[day.weekday(date)]} habits</h2><span class="muted" style="font-size:14px">${done} of ${habits.length} done</span></div>
    <div class="stack" style="gap:10px">
      ${habits.map((h) => html`<${HabitCard} key=${h.id} habit=${h} date=${date} />`)}
      ${!habits.length && html`<p class="muted">No habits for this weekday. Add some in the Edit tab.</p>`}
    </div>
  </div>`;
}

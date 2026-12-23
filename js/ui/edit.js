import { html, useState } from '../../vendor/preact-htm.js';
import * as store from '../core/store.js';
import * as sync from '../core/sync.js';
import * as auth from '../core/auth.js';
import { APP_VERSION } from '../config.js';
import * as day from '../core/day.js';
import * as D from '../domain.js';
import { Icon, ICONS, COLORS, suggestIcon, toast, fmtW, num, Page, BackButton, Toggle, haptic, habitColor, hapticsOn, Segmented, Ring, themePref, setTheme } from './common.js';
import { FoodForm, saveFood, Thumb, MealForm, saveMeal, MealThumb } from './today.js';
import { musclesFor } from '../muscles.js';
import { MuscleList } from './workout.js';

const KIND_LABEL = { single: 'Single tick', count: 'Count', auto: 'Auto' };
const EX_KINDS = { weight: 'Weight × reps', dumbbell: 'Dumbbell (one hand)', weighted_bw: 'Body weight + added', bodyweight: 'Body weight (reps)' };

// Sub-pages use an inline iOS navigation bar: back button, centred title, optional action.
function Back({ onBack, title, right, backLabel = 'Edit' }) {
  return html`<header class="navbar compact">
    <div class="nav-left"><${BackButton} label=${backLabel} onClick=${onBack} /></div>
    <div class="nav-title" style="opacity:1;transform:none">${title}</div>
    <div class="nav-right">${right}</div>
  </header>`;
}

function habitType(h) {
  if (h.kind === 'count') return `Count · ${h.target}`;
  return 'Single';
}

// ======================= Habit editor =======================
function HabitEditor({ id, weekday, onBack }) {
  const existing = id ? store.data(id) : null;
  const [h, setH] = useState(existing ? { ...existing } : { name: '', kind: 'single', target: 2, icon: 'star', color: COLORS.find((c) => !store.all('habit').some((x) => x.data.color === c && !x.data.archived)) || COLORS[0], days: [weekday], iconAuto: true });
  const [pickIcon, setPickIcon] = useState(false);
  const set = (f) => setH({ ...h, ...f });
  function onName(v) {
    set({ name: v, ...(h.iconAuto !== false && !existing ? { icon: suggestIcon(v) } : {}) });
  }
  async function save() {
    if (!h.name.trim()) return toast('Name the habit');
    const order = existing?.order ?? Math.max(-1, ...store.all('habit').map((x) => x.data.order ?? 0)) + 1;
    const target = h.kind === 'count' ? Math.max(1, Number(h.target) || 2) : 1;
    // a new habit counts from today, so it never lowers earlier days' completion
    const startOn = existing ? h.startOn : day.today();
    await store.put('habit', { ...h, name: h.name.trim(), target, order, days: h.days.length ? h.days : [weekday], ...(startOn ? { startOn } : {}) }, { id: id || undefined, merge: false });
    toast('Saved');
    onBack();
  }
  // Stopping keeps every past day as it was; from today the habit is gone and no longer counts.
  async function del() {
    if (!confirm(`Stop "${h.name}" from today? Past days keep their check-ins, and it stops counting toward your completion from today.`)) return;
    haptic('warn');
    await store.put('habit', { endedOn: day.today(), archived: true }, { id });
    onBack();
  }
  return html`<div class="view anim-push" style="padding-top:calc(var(--safe-top) + 64px)">
    <${Back} onBack=${onBack} title=${existing ? 'Edit habit' : 'New habit'} />
    <section class="card">
      <div class="habits" style="box-shadow:none;background:var(--card2)"><div class="hrow" style=${`--hcol:${habitColor(h.color)}`}>
        <span class="hglyph"><${Icon} name=${h.icon} size=${21} stroke="#fff" width=${2.1} /></span>
        <div class="grow"><div class="hname">${h.name || 'Habit name'}</div><div class="hsub">${h.kind === 'count' ? `0 of ${h.target || 2}` : 'To do'}</div></div>
        <span class="hring"><${Ring} value=${0.66} size=${48} width=${5} color=${habitColor(h.color)} /></span>
      </div></div>
      <label class="field"><span>Name</span><input class="input" autofocus=${!existing} value=${h.name} onInput=${(e) => onName(e.target.value)} placeholder="e.g. Stretch 10 min" /></label>
      <div class="field"><span>Icon ${h.iconAuto !== false && !existing ? '(picked from the name)' : ''}</span>
        <button class="btn ghost sm" style="align-self:flex-start" onClick=${() => setPickIcon(!pickIcon)}>${pickIcon ? 'Done' : 'Choose icon'}</button>
        ${pickIcon && html`<div class="chips">${Object.keys(ICONS).filter((k) => !['check', 'plus', 'minus', 'x', 'search', 'right', 'down', 'up', 'left', 'grip', 'info', 'download', 'trash', 'camera', 'calendar', 'cloud', 'stats', 'today'].includes(k)).map((k) => html`<button class=${'icon-btn' + (h.icon === k ? '' : '')} style=${h.icon === k ? `background:${habitColor(h.color)};color:#fff` : ''} aria-label=${k} onClick=${() => { haptic('select'); set({ icon: k, iconAuto: false }); }}><${Icon} name=${k} size=${20} /></button>`)}</div>`}
      </div>
      <div class="field"><span>Colour</span><div class="chips">${COLORS.map((c) => html`<button aria-label=${'Colour ' + c} onClick=${() => { haptic('select'); set({ color: c }); }} style=${`width:36px;height:36px;border-radius:18px;border:0;box-shadow:${habitColor(h.color) === c ? `0 0 0 3px var(--card), 0 0 0 5.5px ${c}` : 'none'};background:${c}`}></button>`)}</div></div>
      <div class="field"><span>Type</span><div class="chips">
        ${['single', 'count'].map((k) => {
          // older "auto" habits are single ticks now; keeping their kind keeps their past auto ticks
          const on = h.kind === k || (k === 'single' && h.kind === 'auto');
          return html`<button class=${'chip' + (on ? ' on' : '')} onClick=${() => { haptic('select'); if (!on) set({ kind: k }); }}>${KIND_LABEL[k]}</button>`;
        })}
      </div></div>
      <div class="between"><span><span style="font-weight:600">Misc habit</span><br /><span class="small muted">Grouped with your other misc habits in Stats</span></span><${Toggle} on=${h.category === 'misc'} label="Misc habit" onChange=${(v) => set({ category: v ? 'misc' : null })} /></div>
      <div class="between"><span><span style="font-weight:600">Adds my supplements to nutrition</span><br /><span class="small muted">Ticking it adds your vitamin list to that day's nutrients</span></span><${Toggle} on=${Boolean(h.supplements)} label="Adds my supplements to nutrition" onChange=${(v) => set({ supplements: v || null })} /></div>
      ${h.kind === 'count' && html`<label class="field"><span>Times per day</span><input class="input" inputmode="numeric" value=${h.target} onInput=${(e) => set({ target: e.target.value })} /></label>
`}
      ${h.kind === 'auto' && html`<p class="small muted">You tick this yourself. ${h.auto === 'protein' ? "The row shows today's protein next to it as a reminder." : "The row shows today's plan next to it."}</p>`}
      <div class="field"><span>Days</span><div class="grid4" style="grid-template-columns:repeat(7,minmax(0,1fr));gap:5px">
        ${day.DAY_SHORT.map((d, i) => {
          const on = h.days.includes(i);
          return html`<button class=${'chip' + (on ? ' on' : '')} style="justify-content:center;padding:0" aria-pressed=${on} onClick=${() => set({ days: on ? h.days.filter((x) => x !== i) : [...h.days, i].sort() })}>${d[0]}</button>`;
        })}
      </div>
      <div class="row"><button class="btn ghost sm" onClick=${() => set({ days: [0, 1, 2, 3, 4, 5, 6] })}>Every day</button><button class="btn ghost sm" onClick=${() => set({ days: [1, 2, 3, 4, 5] })}>Weekdays</button></div></div>
      <button class="btn block" onClick=${save}>Save habit</button>
      ${existing && html`<button class="btn danger block" onClick=${del}>Stop this habit</button>`}
    </section>
  </div>`;
}

// ======================= Schedule editor =======================
function ScheduleEditor({ dow, onBack }) {
  const sched = store.setting('schedule', {});
  const [p, setP] = useState({ name: 'Rest Day', exercises: [], run: false, climb: false, finger: false, ...(sched[dow] || {}) });
  const exs = store.all('exercise').sort((a, b) => a.data.name.localeCompare(b.data.name));
  const set = (f) => setP({ ...p, ...f });
  const move = (i, d) => {
    const a = [...p.exercises];
    const j = i + d;
    if (j < 0 || j >= a.length) return;
    [a[i], a[j]] = [a[j], a[i]];
    set({ exercises: a });
  };
  async function save(copyTo = []) {
    const next = { ...sched, [dow]: p };
    for (const d of copyTo) next[d] = { ...p };
    await store.setSetting('schedule', next);
    toast('Schedule saved');
    onBack();
  }
  const toggleRow = (label, key, hint) => html`<div class="between"><div><div style="font-weight:600">${label}</div>${hint && html`<div class="small muted">${hint}</div>`}</div><${Toggle} on=${p[key]} label=${label} onChange=${(v) => set({ [key]: v })} /></div>`;
  return html`<div class="view anim-push" style="padding-top:calc(var(--safe-top) + 64px)">
    <${Back} onBack=${onBack} title=${day.DAY_NAMES[dow]} />
    <section class="card">
      <label class="field"><span>Name</span><input class="input" value=${p.name} onInput=${(e) => set({ name: e.target.value })} /></label>
      <div class="chips">${['Push Day', 'Pull Day', 'Leg Day', 'Rest Day'].map((n) => html`<button class="chip" onClick=${() => {
        const src = Object.values(sched).find((s) => s.name === n);
        set(src ? { ...src } : { name: n });
      }}>${n}</button>`)}</div>
      ${toggleRow('Climbing session', 'climb', 'Timer, climbs with notes, boards/gyms')}
      ${toggleRow('Finger training', 'finger', 'After climbing')}
    </section>
    <section class="card">
      <div class="card-title"><h2>Exercises (in order)</h2></div>
      ${p.exercises.map((id, i) => html`<div class="row" style="border-top:1px solid var(--line);padding-top:8px">
        <span class="grow" style="font-weight:600">${store.data(id)?.name || 'Deleted exercise'}</span>
        <button class="icon-btn sm" aria-label="Move up" onClick=${() => move(i, -1)}><${Icon} name="up" size=${15} /></button>
        <button class="icon-btn sm" aria-label="Move down" onClick=${() => move(i, 1)}><${Icon} name="down" size=${15} /></button>
        <button class="icon-btn sm" aria-label="Remove" onClick=${() => set({ exercises: p.exercises.filter((x) => x !== id) })}><${Icon} name="x" size=${15} /></button>
      </div>`)}
      <span class="tiny-label">Add from your exercises</span>
      <div class="chips">${exs.filter((e) => !p.exercises.includes(e.id)).map((e) => html`<button class="chip" onClick=${() => set({ exercises: [...p.exercises, e.id] })}>+ ${e.data.name}</button>`)}</div>
    </section>
    <button class="btn block" onClick=${() => save()}>Save ${day.DAY_NAMES[dow]}</button>
    <div class="stack"><span class="small muted">Also apply this plan to:</span><div class="chips">${day.DAY_SHORT.map((d, i) => i !== dow && html`<button class="chip" onClick=${() => save([i])}>${d}</button>`)}</div></div>
  </div>`;
}

// ======================= Exercises =======================
function ExerciseEditor({ id, onBack }) {
  const ex = id ? store.data(id) : null;
  const [e, setE] = useState(ex ? { ...ex } : { name: '', kind: 'weight', sets: 3, repMin: 8, repMax: 12, increment: 5 });
  const set = (f) => setE({ ...e, ...f });
  const [mus, setMus] = useState(false);
  async function save() {
    if (!e.name.trim()) return toast('Name the exercise');
    await store.put('exercise', { ...e, name: e.name.trim(), sets: Number(e.sets) || 3, repMin: Number(e.repMin) || 1, repMax: Number(e.repMax) || 1, increment: Number(e.increment) || 0 }, { id: id || undefined });
    toast('Saved');
    onBack();
  }
  return html`<div class="view anim-push" style="padding-top:calc(var(--safe-top) + 64px)">
    <${Back} onBack=${onBack} title=${ex ? 'Edit exercise' : 'New exercise'} />
    <section class="card">
      <label class="field"><span>Name</span><input class="input" value=${e.name} onInput=${(ev) => set({ name: ev.target.value })} /></label>
      <div class="field"><span>How it's logged</span><div class="chips">${Object.entries(EX_KINDS).map(([k, v]) => html`<button class=${'chip' + (e.kind === k ? ' on' : '')} onClick=${() => { haptic('select'); set({ kind: k }); }}>${v}</button>`)}</div></div>
      <div class="field"><span>Muscle group (for strength stats)</span><div class="chips">${D.REGIONS.map((r) => {
        const on = D.regionOf(e) === r.key;
        return html`<button class=${'chip' + (on ? ' on' : '')} onClick=${() => { haptic('select'); set({ region: r.key }); }}>${r.label}</button>`;
      })}</div></div>
      <div class="field"><span>Split</span><div class="chips">${D.SPLITS.map((s) => {
        const on = (e.group || '') === s.key;
        return html`<button class=${'chip' + (on ? ' on' : '')} onClick=${() => { haptic('select'); set({ group: s.key }); }}>${s.label}</button>`;
      })}</div></div>
      <div class="grid2">
        <label class="field"><span>Sets</span><input class="input" inputmode="numeric" value=${e.sets} onInput=${(ev) => set({ sets: ev.target.value })} /></label>
        <label class="field"><span>Weight step (lb)</span><input class="input" inputmode="decimal" value=${e.increment} onInput=${(ev) => set({ increment: ev.target.value })} /></label>
        <label class="field"><span>Rep range low</span><input class="input" inputmode="numeric" value=${e.repMin} onInput=${(ev) => set({ repMin: ev.target.value })} /></label>
        <label class="field"><span>Rep range high</span><input class="input" inputmode="numeric" value=${e.repMax} onInput=${(ev) => set({ repMax: ev.target.value })} /></label>
      </div>
      <p class="small muted">Suggestions: hit the top of the rep range on every set and the app suggests adding one weight step next time; otherwise it suggests one more rep at the same weight.</p>
      <label class="field"><span>Note (optional, shown next to the name)</span><input class="input" value=${e.note || ''} onInput=${(ev) => set({ note: ev.target.value })} placeholder="e.g. Dumbbell, cable 3" aria-label="Exercise note" /></label>
      <label class="field"><span>Variations (optional, comma separated)</span><input class="input" value=${(e.variants || []).join(', ')} onInput=${(ev) => set({ variants: ev.target.value.split(',').map((x) => x.trim()).filter(Boolean) })} placeholder="e.g. Rope, Straight bar" aria-label="Variations" /></label>
      ${e.variants?.length > 0 && html`<p class="small muted" style="margin-top:-6px">You pick one each session; last time and today's target follow the one you pick.</p>`}
      ${e.name.trim() && html`<button class="btn ghost sm" onClick=${() => { haptic('select'); setMus(!mus); }}>${mus ? 'Hide muscles worked' : 'Show muscles worked'}</button>`}
      ${mus && html`<${MuscleList} muscles=${musclesFor(e)} region=${D.REGIONS.find((r) => r.key === D.regionOf(e)) || D.REGIONS[0]} />`}
      <button class="btn block" onClick=${save}>Save exercise</button>
      ${ex && html`<button class="btn danger block" onClick=${async () => { if (confirm(`Delete ${e.name}? Logged sets stay in your history.`)) { await store.remove(id); onBack(); } }}>Delete exercise</button>`}
    </section>
  </div>`;
}

function ExerciseList({ go, onBack }) {
  const exs = store.all('exercise').sort((a, b) => a.data.name.localeCompare(b.data.name));
  return html`<div class="view anim-push" style="padding-top:calc(var(--safe-top) + 64px)">
    <${Back} onBack=${onBack} title="Exercises" right=${html`<button class="btn sm" onClick=${() => go({ page: 'exercise' })}>+ New</button>`} />
    <section class="card" style="gap:0">${exs.map((e) => html`<button class="list-row" onClick=${() => go({ page: 'exercise', id: e.id })}><span class="grow"><span style="display:block;font-weight:700">${e.data.name}</span><span class="small muted">${(D.REGIONS.find((r) => r.key === D.regionOf(e.data)) || {}).label} · ${EX_KINDS[e.data.kind]} · ${e.data.sets} × ${e.data.repMin}–${e.data.repMax}${e.data.custom ? ' · added by you' : ''}</span></span><${Icon} name="right" size=${16} stroke="var(--faint)" /></button>`)}</section>
  </div>`;
}

// ======================= Foods =======================
const FOOD_TAB = 'lifelog.foodTab';
function FoodList({ go, onBack }) {
  const [q, setQ] = useState('');
  const [tab, setTabState] = useState(localStorage.getItem(FOOD_TAB) || 'foods');
  const setTab = (v) => { setTabState(v); localStorage.setItem(FOOD_TAB, v); };
  const foods = D.searchFoods(q);
  const meals = D.searchMeals(q);
  return html`<div class="view anim-push" style="padding-top:calc(var(--safe-top) + 64px)">
    <${Back} onBack=${onBack} title="Foods & presets" right=${html`<button class="btn sm" onClick=${() => go({ page: tab === 'meals' ? 'meal' : 'food' })}>+ New</button>`} />
    <${Segmented} options=${[{ value: 'foods', label: `Foods · ${store.all('food').length}` }, { value: 'meals', label: `Meals · ${store.all('meal').length}` }]} value=${tab} onChange=${setTab} label="Foods or meals" />
    <label class="search"><${Icon} name="search" size=${18} stroke="var(--muted)" /><input value=${q} onInput=${(e) => setQ(e.target.value)} placeholder="Search" aria-label=${tab === 'meals' ? 'Search meals' : 'Search foods'} /></label>
    ${tab === 'meals'
      ? html`<section class="card" style="gap:0">
          ${meals.map((m) => html`<button class="list-row" onClick=${() => go({ page: 'meal', id: m.id })}><${MealThumb} meal=${m.data} /><span class="grow" style="min-width:0"><span style="display:block;font-weight:700">${m.data.name}</span><span class="small muted" style="display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${m.data.ingredients || ''}</span></span><${Icon} name="right" size=${16} stroke="var(--faint)" /></button>`)}
          ${!meals.length && html`<p class="muted small">No meals yet. A meal is a name plus ingredients from your foods; the totals are worked out for you. Make one with + New or from Add food on the Today tab.</p>`}
        </section>`
      : html`<section class="card" style="gap:0">
      ${foods.map((f) => html`<button class="list-row" onClick=${() => go({ page: 'food', id: f.id })}><${Thumb} food=${f.data} /><span class="grow"><span style="display:block;font-weight:700">${f.data.name}</span><span class="small muted">${num(f.data.n?.calories)} kcal · ${num(f.data.n?.protein, 1)} g protein ${f.data.gramsUnknown ? 'a serving' : `per ${fmtW(f.data.per)} g`}</span></span>${D.foodNeedsResearch(f.data) && html`<span class="badge-soft">Basics only</span>`}<${Icon} name="right" size=${16} stroke="var(--faint)" /></button>`)}
      ${!foods.length && html`<p class="muted small">No foods yet. Add them here or from the Today tab.</p>`}
    </section>
    ${foods.some((f) => D.foodNeedsResearch(f.data)) && html`<p class="group-foot">“Basics only” foods have calories and protein. They're listed in your sheet (food tab, needsReview) so their carbs, fats, vitamins and minerals can be researched and added in a later update.</p>`}`}
  </div>`;
}

function MealEditor({ id, onBack }) {
  const m = id ? store.data(id) : null;
  return html`<div class="view anim-push" style="padding-top:calc(var(--safe-top) + 64px)">
    <${Back} onBack=${onBack} title=${m ? 'Edit meal' : 'New meal'} />
    <section class="card">
      <${MealForm} initial=${m || {}} onSave=${async (clean) => { haptic('success'); await saveMeal(clean, id || undefined); toast('Saved', 'check'); onBack(); }} />
      ${m && html`<button class="btn danger block" onClick=${async () => { if (confirm(`Delete ${m.name}? Past logs keep their numbers and ingredients.`)) { await store.remove(id); onBack(); } }}>Delete meal</button>`}
    </section>
  </div>`;
}

function FoodEditor({ id, onBack }) {
  const f = id ? store.data(id) : null;
  return html`<div class="view anim-push" style="padding-top:calc(var(--safe-top) + 64px)">
    <${Back} onBack=${onBack} title=${f ? 'Edit food' : 'New food'} />
    <section class="card">
      <${FoodForm} initial=${f || {}} onSave=${async (clean, { photo }) => { await saveFood(clean, photo, id || undefined); toast('Saved'); onBack(); }} />
      ${f && html`<button class="btn danger block" onClick=${async () => { if (confirm(`Delete ${f.name}? Past logs keep their numbers.`)) { await store.remove(id); onBack(); } }}>Delete food</button>`}
    </section>
  </div>`;
}

// ======================= Boards & gyms =======================
function Locations({ onBack }) {
  const locs = store.all('location').sort((a, b) => a.data.name.localeCompare(b.data.name));
  const [name, setName] = useState('');
  const [kind, setKind] = useState('board');
  return html`<div class="view anim-push" style="padding-top:calc(var(--safe-top) + 64px)">
    <${Back} onBack=${onBack} title="Boards & gyms" />
    <section class="card">
      ${locs.map((l) => html`<div class="row" style="border-top:1px solid var(--line);padding-top:8px">
        <input class="input grow" key=${l.data.name} defaultValue=${l.data.name} aria-label="Name" onChange=${(e) => e.target.value.trim() && store.put('location', { name: e.target.value.trim() }, { id: l.id })} />
        <button class="chip" onClick=${() => store.put('location', { kind: l.data.kind === 'board' ? 'gym' : 'board' }, { id: l.id })}>${l.data.kind === 'board' ? 'System board' : 'Gym'}</button>
        <button class="icon-btn sm" aria-label=${'Delete ' + l.data.name} onClick=${() => confirm(`Delete ${l.data.name}?`) && store.remove(l.id)}><${Icon} name="trash" size=${15} stroke="var(--red-text)" /></button>
      </div>`)}
      ${!locs.length && html`<p class="small muted">None yet.</p>`}
      <span class="tiny-label">Add</span>
      <input class="input" placeholder="Name" value=${name} onInput=${(e) => setName(e.target.value)} />
      <div class="row"><div class="chips grow"><button class=${'chip' + (kind === 'board' ? ' on' : '')} onClick=${() => setKind('board')}>System board</button><button class=${'chip' + (kind === 'gym' ? ' on' : '')} onClick=${() => setKind('gym')}>Gym</button></div>
      <button class="btn sm" onClick=${async () => { if (name.trim()) { await store.put('location', { name: name.trim(), kind }); setName(''); } }}>Add</button></div>
    </section>
  </div>`;
}

// ======================= Routines =======================
function RoutinePage({ id, onBack }) {
  const r = store.data(id);
  if (!r) return null;
  const key = r.kind === 'finger' ? 'activeFingerRoutine' : 'activeRoutine';
  const active = store.setting(key, null) === id;
  const tagged = r.kind === 'finger' ? store.all('fingerset').filter((s) => s.data.routineId === id) : store.all('session').filter((s) => s.data.routineId === id);
  const days = new Set(tagged.map((s) => s.date)).size;
  const sched = r.schedule || {};
  return html`<div class="view anim-push" style="padding-top:calc(var(--safe-top) + 64px)">
    <${Back} onBack=${onBack} title=${r.name} />
    <section class="card">
      <div class="between"><span class="small muted">${r.kind === 'finger' ? 'Finger training' : 'Gym'} routine · since ${day.pretty(r.startedOn)}</span>${active && html`<span class="pill">Active</span>`}</div>
      ${r.notes && html`<p>${r.notes}</p>`}
      ${r.protocol && html`<p>${r.protocol}</p>`}
      <p class="small muted">${days} ${r.kind === 'finger' ? 'finger sessions' : 'workouts'} logged under this routine. Every set is tagged with its name in your sheet.</p>
    </section>
    ${r.kind !== 'finger' && html`<div class="group">${[0, 1, 2, 3, 4, 5, 6].map((wd) => {
      const p = sched[wd] || {};
      const names = (p.exercises || []).map((x) => store.data(x)?.name).filter(Boolean);
      return html`<div class="group-row plain" style="align-items:flex-start;flex-direction:column;gap:2px"><span class="t">${day.DAY_NAMES[wd]} · ${p.name || 'Rest Day'}</span>${(names.length > 0 || p.climb) && html`<span class="small muted">${[p.climb && 'Climbing', p.finger && 'Finger training', ...names].filter(Boolean).join(', ')}</span>`}</div>`;
    })}</div>`}
    ${!active && html`<button class="btn block" onClick=${async () => { haptic('success'); await store.setSetting(key, id); toast(`${r.name} is active`, 'check'); onBack(); }}>Make this the active routine</button>`}
    <p class="group-foot">This is a saved snapshot. Changing your weekly schedule doesn't change it; ask Claude to save a new routine (B, C…) when you switch programs.</p>
  </div>`;
}

// ======================= Tallies =======================
function TallyList({ go, onBack }) {
  const all = store.all('counter').sort((a, b) => (a.data.order ?? 0) - (b.data.order ?? 0));
  return html`<div class="view anim-push" style="padding-top:calc(var(--safe-top) + 64px)">
    <${Back} onBack=${onBack} title="Things you count" right=${html`<button class="btn sm" onClick=${() => go({ page: 'counter' })}>+ New</button>`} />
    <div class="group">${all.map((c) => html`<button class="group-row" onClick=${() => go({ page: 'counter', id: c.id })}>
      <span class="ico-tile" style=${`background:${habitColor(c.data.color)};width:32px;height:32px;border-radius:16px`}><${Icon} name=${c.data.icon || 'plus'} size=${17} stroke="#fff" /></span>
      <span class="grow"><span class="t" style="display:block">${c.data.name}</span><span class="small muted">${c.data.archived ? 'Hidden from Today' : c.data.limit ? `Limit ${c.data.limit} a day` : 'No limit'}</span></span>
      <span class="chev"><${Icon} name="right" size=${15} /></span>
    </button>`)}
    ${!all.length && html`<p class="muted small" style="padding:14px">Nothing yet. Add something to count with + New.</p>`}</div>
    <p class="group-foot">Each one gets + and − buttons on the Today tab and a chart in Stats. Hiding one keeps its history.</p>
  </div>`;
}

function CounterEditor({ id, onBack }) {
  const existing = id ? store.data(id) : null;
  const [c, setC] = useState({ name: '', icon: 'plus', iconAuto: true, color: COLORS[8], limit: '', ...(existing || {}) });
  const set = (f) => setC({ ...c, ...f });
  async function save() {
    if (!c.name.trim()) { haptic('warn'); return toast('Give it a name'); }
    haptic('success');
    const lim = Number(c.limit);
    const data = { ...c, name: c.name.trim(), limit: lim > 0 ? lim : null, order: c.order ?? store.all('counter').length };
    await store.put('counter', data, { id: id || undefined, merge: false });
    toast('Saved', 'check');
    onBack();
  }
  return html`<div class="view anim-push" style="padding-top:calc(var(--safe-top) + 64px)">
    <${Back} onBack=${onBack} title=${existing ? 'Edit tally' : 'New tally'} />
    <section class="card">
      <label class="field"><span>Name</span><input class="input" autofocus=${!existing} value=${c.name} onInput=${(e) => { const name = e.target.value; set(c.iconAuto !== false ? { name, icon: suggestIcon(name) || 'plus' } : { name }); }} placeholder="e.g. Cigarettes" /></label>
      <div class="field"><span>Icon</span><div class="chips">${['cigarette', 'drink', 'beer', 'coffee', 'pill', 'phone', 'food', 'plus', 'star', 'heart'].map((k) => html`<button class="chip" style=${c.icon === k ? `background:${habitColor(c.color)};color:#fff` : ''} aria-label=${k} onClick=${() => { haptic('select'); set({ icon: k, iconAuto: false }); }}><${Icon} name=${k} size=${18} /></button>`)}</div></div>
      <div class="field"><span>Colour</span><div class="chips">${COLORS.map((col) => html`<button aria-label=${'Colour ' + col} onClick=${() => { haptic('select'); set({ color: col }); }} style=${`width:36px;height:36px;border-radius:18px;border:0;box-shadow:${habitColor(c.color) === col ? `0 0 0 3px var(--card), 0 0 0 5.5px ${col}` : 'none'};background:${col}`}></button>`)}</div></div>
      <div class="between"><span><span style="font-weight:600">Counts as a drink</span><br /><span class="small muted">Added to the combined drinks chart in Stats</span></span><${Toggle} on=${c.group === 'drinks'} label="Counts as a drink" onChange=${(v) => set({ group: v ? 'drinks' : null })} /></div>
      <label class="field"><span>Daily limit (optional)</span><input class="input" inputmode="numeric" value=${c.limit ?? ''} onInput=${(e) => set({ limit: e.target.value })} placeholder="No limit" /></label>
      <p class="small muted">With a limit, the count turns red above it and Stats shows how many days stayed under.</p>
      ${existing && html`<div class="between"><span>Show on Today</span><${Toggle} on=${!c.archived} label="Show on Today" onChange=${(v) => set({ archived: !v })} /></div>`}
      <button class="btn block" onClick=${save}>Save</button>
      ${existing && html`<button class="btn danger block" onClick=${async () => { if (confirm(`Delete ${existing.name}? Its history is deleted too. To keep the history, turn off "Show on Today" instead.`)) { for (const t of store.all('tally').filter((t) => t.data.counterId === id)) await store.remove(t.id); await store.remove(id); onBack(); } }}>Delete</button>`}
    </section>
  </div>`;
}

// ======================= Goals =======================
function Goals({ onBack }) {
  const [g, setG] = useState(store.setting('proteinGoal', [150, 150, 150, 150, 150, 150, 150]).map(String));
  const [runs, setRuns] = useState(store.setting('runsPerWeek', [2, 3]).map(String));
  const [grips, setGrips] = useState(store.setting('grips', ['Half crimp', 'Open hand']).join(', '));
  const [perGrip, setPerGrip] = useState(String(store.setting('fingerSetsPerGrip', 3)));
  const [steps, setSteps] = useState(String(store.setting('stepGoal', 10000)));
  const p0 = store.setting('profile', null) || { sex: 'male', age: '', heightIn: '', activity: 'active' };
  const [prof, setProf] = useState({ ...p0, ft: p0.heightIn ? String(Math.floor(p0.heightIn / 12)) : '', inch: p0.heightIn ? String(p0.heightIn % 12) : '', age: String(p0.age || '') });
  async function save() {
    const hIn = (Number(prof.ft) || 0) * 12 + (Number(prof.inch) || 0);
    if (Number(prof.age) > 0 && hIn > 0) await store.setSetting('profile', { sex: prof.sex, age: Number(prof.age), heightIn: hIn, activity: prof.activity });
    await store.setSetting('stepGoal', Math.max(0, Math.round(Number(String(steps).replace(/[,\s]/g, '')) || 0)));
    await store.setSetting('proteinGoal', g.map((v) => Number(v) || 0));
    await store.setSetting('runsPerWeek', runs.map((v) => Number(v) || 0));
    await store.setSetting('grips', grips.split(',').map((s) => s.trim()).filter(Boolean));
    await store.setSetting('fingerSetsPerGrip', Math.max(1, Number(perGrip) || 3));
    toast('Goals saved');
    onBack();
  }
  return html`<div class="view anim-push" style="padding-top:calc(var(--safe-top) + 64px)">
    <${Back} onBack=${onBack} title="Goals" />
    <section class="card">
      <div class="card-title"><h2>Protein goal (g)</h2><button class="btn ghost sm" onClick=${() => setG(g.map(() => g[0]))}>Same every day</button></div>
      <div class="grid4" style="grid-template-columns:repeat(7,minmax(0,1fr));gap:5px">${day.DAY_SHORT.map((d, i) => html`<label class="field" style="gap:4px;align-items:center"><span>${d}</span><input class="num-input" inputmode="numeric" value=${g[i]} onInput=${(e) => { const n = [...g]; n[i] = e.target.value; setG(n); }} aria-label=${d + ' protein goal'} /></label>`)}</div>
    </section>
    <section class="card">
      <h2 style="font-size:17px;font-weight:700">About you</h2>
      <p class="small muted">Used for the recommended amounts in Stats › Nutrition. Weight comes from your latest weigh-in.</p>
      <div class="grid3">
        <label class="field"><span>Age</span><input class="input" inputmode="numeric" value=${prof.age} onInput=${(ev) => setProf({ ...prof, age: ev.target.value })} aria-label="Age" /></label>
        <label class="field"><span>Height ft</span><input class="input" inputmode="numeric" value=${prof.ft} onInput=${(ev) => setProf({ ...prof, ft: ev.target.value })} aria-label="Height feet" /></label>
        <label class="field"><span>in</span><input class="input" inputmode="numeric" value=${prof.inch} onInput=${(ev) => setProf({ ...prof, inch: ev.target.value })} aria-label="Height inches" /></label>
      </div>
      <${Segmented} label="Sex" value=${prof.sex} onChange=${(v) => setProf({ ...prof, sex: v })} options=${[{ value: 'male', label: 'Male' }, { value: 'female', label: 'Female' }]} />
      <div class="field"><span>Activity level</span><div class="chips">${Object.entries(D.ACTIVITY).map(([k, v]) => html`<button class=${'chip' + (prof.activity === k ? ' on' : '')} onClick=${() => { haptic('select'); setProf({ ...prof, activity: k }); }}>${v}</button>`)}</div></div>
      ${prof.sex !== 'male' && html`<p class="small muted">Personal vitamin and calorie targets are set up for men 19–30 for now; other profiles use the standard daily values.</p>`}
    </section>
    <section class="card">
      <h2 style="font-size:17px;font-weight:700">Daily steps</h2>
      <div class="row"><input class="num-input" style="width:120px" inputmode="numeric" value=${steps} onInput=${(e) => setSteps(e.target.value)} aria-label="Step goal" /><span class="muted">steps a day (0 for no goal)</span></div>
    </section>
    <section class="card">
      <h2 style="font-size:17px;font-weight:700">Runs per week</h2>
      <div class="row"><input class="num-input" style="width:70px" inputmode="numeric" value=${runs[0]} onInput=${(e) => setRuns([e.target.value, runs[1]])} aria-label="Minimum runs" /><span class="muted">to</span><input class="num-input" style="width:70px" inputmode="numeric" value=${runs[1]} onInput=${(e) => setRuns([runs[0], e.target.value])} aria-label="Maximum runs" /></div>
    </section>
    <section class="card">
      <h2 style="font-size:17px;font-weight:700">Finger training</h2>
      <label class="field"><span>Grips, every session (comma separated)</span><input class="input" value=${grips} onInput=${(e) => setGrips(e.target.value)} /></label>
      <label class="field"><span>Sets per hand, per grip</span><input class="input" inputmode="numeric" value=${perGrip} onInput=${(e) => setPerGrip(e.target.value)} /></label>
    </section>
    <button class="btn block" onClick=${save}>Save</button>
  </div>`;
}

// ======================= Account =======================
function Account({ onBack, onSignOut }) {
  const s = auth.current() || {};
  const [vib, setVib] = useState(hapticsOn());
  const [theme, setThemeState] = useState(themePref());
  const [pw, setPw] = useState({ cur: '', next: '', again: '' });
  const [busy, setBusy] = useState(false);
  async function change() {
    if (pw.next !== pw.again) return toast("The new passwords don't match");
    if (pw.next.length < 6) return toast('Use at least 6 characters');
    setBusy(true);
    try {
      await auth.changePassword(pw.cur, pw.next);
      setPw({ cur: '', next: '', again: '' });
      toast('Password changed. Other devices will ask you to sign in again.');
    } catch (e) {
      toast(e.message);
    } finally {
      setBusy(false);
    }
  }
  return html`<div class="view anim-push" style="padding-top:calc(var(--safe-top) + 64px)">
    <${Back} onBack=${onBack} title="Account" />
    <section class="card">
      <div class="between"><span class="muted">Signed in as</span><b>${s.username}</b></div>
      <div class="between"><span class="muted">App version</span><span>${APP_VERSION}</span></div>
    </section>
    <section class="card">
      <h2 style="font-size:17px;font-weight:700">Appearance</h2>
      <${Segmented} label="Appearance" value=${theme} onChange=${(v) => { setThemeState(v); setTheme(v); }} options=${[{ value: 'auto', label: 'Auto' }, { value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }]} />
      <p class="small muted">Auto follows your phone's light or dark setting.</p>
      <div class="between" style="border-top:0.5px solid var(--sep);padding-top:12px"><span><span style="font-weight:600">Vibrations</span><br /><span class="small muted">A tap you can feel on ticks, saves and switches</span></span><${Toggle} on=${vib} label="Vibrations" onChange=${(v) => { localStorage.setItem('lifelog.haptics', v ? 'on' : 'off'); setVib(v); if (v) haptic('success'); }} /></div>
    </section>
    <section class="card">
      <h2 style="font-size:17px;font-weight:700">Change password</h2>
      <input class="input" type="password" autocomplete="current-password" placeholder="Current password" value=${pw.cur} onInput=${(e) => setPw({ ...pw, cur: e.target.value })} aria-label="Current password" />
      <input class="input" type="password" autocomplete="new-password" placeholder="New password" value=${pw.next} onInput=${(e) => setPw({ ...pw, next: e.target.value })} aria-label="New password" />
      <input class="input" type="password" autocomplete="new-password" placeholder="New password again" value=${pw.again} onInput=${(e) => setPw({ ...pw, again: e.target.value })} aria-label="New password again" />
      <button class="btn" disabled=${busy || !pw.cur || !pw.next} onClick=${change}>${busy ? 'Changing…' : 'Change password'}</button>
    </section>
    <section class="card">
      <h2 style="font-size:17px;font-weight:700">Clear history</h2>
      <p class="small muted">Deletes every entry dated before today: food, habit check-ins, tallies, weight, steps, workouts, climbs and runs. Your habits, foods, meals, exercises, schedule and routines stay.</p>
      <button class="btn danger" onClick=${async () => {
        const n = store.everything().filter((r) => r.date && r.date < day.today() && r.type !== 'setting').length;
        if (!n) return toast('Nothing before today to clear');
        if (!confirm(`Delete ${n} entries dated before today (${day.pretty(day.today())})? This can't be undone.`)) return;
        haptic('warn');
        const done = await D.clearBefore(day.today());
        toast(`Cleared ${done} entries`, 'check');
      }}>Clear everything before today</button>
    </section>
    <section class="card">
      <h2 style="font-size:17px;font-weight:700">Sign out</h2>
      <p class="small muted">Your data stays in your account. ${sync.state.pending ? `${sync.state.pending} change${sync.state.pending > 1 ? 's have' : ' has'} not synced yet, so sign out once you're back online.` : ''}</p>
      <button class="btn ghost" onClick=${() => onSignOut(false)}>Sign out</button>
      <button class="btn danger" onClick=${() => confirm('Sign out and remove your data from this device? Everything already synced stays in your account.') && onSignOut(true)}>Sign out and erase this device's copy</button>
    </section>
  </div>`;
}

// ======================= Data & sync =======================
function DataPage({ onBack, syncState }) {
  const [usda, setUsda] = useState(store.setting('usdaKey', ''));
  function exportJson() {
    const blob = new Blob([JSON.stringify({ app: 'lifelog', version: 1, exportedAt: new Date().toISOString(), records: store.everything(true).map(({ dirty, ...r }) => r) }, null, 1)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `lifelog-${day.today()}.json`;
    a.click();
  }
  async function importJson(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const json = JSON.parse(await file.text());
      if (!Array.isArray(json.records)) throw new Error('Not a LifeLog export');
      if (!confirm(`Import ${json.records.length} records? Matching records are replaced.`)) return;
      await store.importAll(json.records);
      toast('Imported');
    } catch (err) {
      toast(err.message);
    }
  }
  const st = syncState || {};
  const label = { ok: 'Synced', syncing: 'Syncing…', error: 'Error', offline: 'Offline', idle: 'Waiting', signedout: 'Signed out' }[st.status] || 'Waiting';
  return html`<div class="view anim-push" style="padding-top:calc(var(--safe-top) + 64px)">
    <${Back} onBack=${onBack} title="Data & sync" />
    <section class="card">
      <div class="card-title"><h2>Sync</h2><span class="small" style=${`color:${st.status === 'ok' ? '#30D158' : st.status === 'error' ? 'var(--red-text)' : 'var(--muted)'}`}>${label}</span></div>
      ${st.error && html`<p class="small" style="color:var(--red-text)">${st.error}</p>`}
      <p class="small muted">Everything saves on this device first and works offline, then syncs to your account whenever you're online. ${st.pending ? `${st.pending} change${st.pending > 1 ? 's' : ''} waiting to sync.` : 'Nothing waiting.'}${st.lastSync ? ` Last synced ${new Date(st.lastSync).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}.` : ''}</p>
      <button class="btn soft" onClick=${() => sync.syncNow()}>Sync now</button>
    </section>
    <section class="card">
      <h2 style="font-size:17px;font-weight:700">USDA food lookup</h2>
      <p class="small muted">The shared demo key allows about 30 searches an hour and is often busy. Get a free personal key (1,000 an hour) at api.data.gov/signup. It arrives by email in a minute; paste it here.</p>
      <input class="input" value=${usda} onInput=${(e) => setUsda(e.target.value)} onChange=${() => store.setSetting('usdaKey', usda.trim())} placeholder="Optional API key" />
    </section>
    <section class="card">
      <h2 style="font-size:17px;font-weight:700">Backup</h2>
      <button class="btn ghost" onClick=${exportJson}><${Icon} name="download" size=${16} /> Export everything (JSON)</button>
      <label class="btn ghost">Import a backup<input type="file" accept="application/json,.json" class="hidden" onChange=${importJson} /></label>
      <p class="small muted">${store.everything().length} records on this device.</p>
    </section>
  </div>`;
}

// ======================= Edit home =======================
function Home({ go, syncState }) {
  const [wd, setWd] = useState(day.weekday(day.today()));
  const habits = store.all('habit').filter((h) => D.habitActiveOn(h, day.today()) && (h.data.days || []).includes(wd)).sort((a, b) => (a.data.order ?? 0) - (b.data.order ?? 0));
  const sched = store.setting('schedule', {});
  async function move(i, d) {
    const j = i + d;
    if (j < 0 || j >= habits.length) return;
    const a = habits[i];
    const b = habits[j];
    const oa = a.data.order ?? i;
    const ob = b.data.order ?? j;
    await store.put('habit', { order: ob === oa ? oa + d : ob }, { id: a.id });
    await store.put('habit', { order: oa }, { id: b.id });
  }
  const locs = store.all('location').map((l) => l.data.name);
  const navRow = (icon, bg, title, sub, page) => html`<button class="group-row" onClick=${() => go({ page })}><span class="ico-tile" style=${`background:${bg}`}><${Icon} name=${icon} size=${17} stroke="#fff" width=${2.2} /></span><span class="grow"><span class="t" style="display:block">${title}</span><span class="small muted">${sub}</span></span><span class="chev"><${Icon} name="right" size=${15} width=${2.4} /></span></button>`;
  const goals = store.setting('proteinGoal', [150]);
  const sameGoal = goals.every((x) => x === goals[0]);
  return html`<${Page} title="Edit" sub="Changes keep your history">
    <section class="card">
      <div class="card-title"><h2>Habits</h2><button class="btn sm" onClick=${() => { haptic('light'); go({ page: 'habit', weekday: wd }); }}>+ Add habit</button></div>
      <div class="week" style="gap:6px">
        <span class="week-ind" aria-hidden="true" style=${`transform:translateX(calc(${wd} * (100% + 6px)))`}></span>
        ${day.DAY_SHORT.map((d, i) => html`<button class=${i === wd ? 'sel' : ''} style="padding:9px 0" aria-pressed=${i === wd} onClick=${() => { if (i !== wd) { haptic('select'); setWd(i); } }}><span class="dd" style="font-size:15px">${d.slice(0, 2)}</span></button>`)}
      </div>
      <span class="small muted">${day.DAY_NAMES[wd]} · tap a habit to change its name, icon, colour, type or days</span>
      <div>${habits.map((h, i) => html`<div class="row" style="padding:8px 0;border-top:0.5px solid var(--sep)">
        <button class="row grow" style="background:none;border:0;padding:0;color:inherit;text-align:left" onClick=${() => go({ page: 'habit', id: h.id })}>
          <span class="ico-tile" style=${`background:${habitColor(h.data.color)}`}><${Icon} name=${h.data.icon} size=${17} stroke="#fff" /></span>
          <span class="grow" style="font-size:15px;font-weight:600">${h.data.name}</span>
          <span class="pill" style="background:var(--card2);color:var(--text2);font-size:12px;flex-shrink:0">${habitType(h.data)}</span>
        </button>
        <button class="icon-btn sm" aria-label="Move up" onClick=${() => { haptic('select'); move(i, -1); }}><${Icon} name="up" size=${14} /></button>
        <button class="icon-btn sm" aria-label="Move down" onClick=${() => { haptic('select'); move(i, 1); }}><${Icon} name="down" size=${14} /></button>
      </div>`)}</div>
      ${!habits.length && html`<p class="small muted">No habits on ${day.DAY_NAMES[wd]}.</p>`}
    </section>
    <div class="group-head">Weekly schedule</div>
    <div class="group">
      ${day.DAY_SHORT.map((d, i) => {
        const p = sched[i] || { name: 'Rest Day' };
        const extras = [p.climb && 'climb', p.finger && 'fingers'].filter(Boolean).join(' + ');
        return html`<button class="group-row plain" onClick=${() => go({ page: 'schedule', dow: i })}><span class="muted" style="width:38px;font-size:14px;font-weight:600">${d}</span><span class="grow" style="font-weight:500">${p.name}${extras ? html` <span class="muted small">· ${extras}</span>` : ''}</span><span class="chev"><${Icon} name="right" size=${15} width=${2.4} /></span></button>`;
      })}
    </div>
    ${store.all('routine').length > 0 && html`<div class="group-head">Routines</div>
    <div class="group">${store.all('routine').sort((a, b) => (a.data.kind < b.data.kind ? 1 : -1)).map((r) => {
      const active = store.setting(r.data.kind === 'finger' ? 'activeFingerRoutine' : 'activeRoutine', null) === r.id;
      return html`<button class="group-row" onClick=${() => go({ page: 'routine', id: r.id })}>
        <span class="ico-tile" style=${`background:${r.data.kind === 'finger' ? '#E0A100' : '#FF9F0A'}`}><${Icon} name=${r.data.kind === 'finger' ? 'finger' : 'workout'} size=${17} stroke="#fff" /></span>
        <span class="grow"><span class="t" style="display:block">${r.data.name}</span><span class="small muted">${r.data.kind === 'finger' ? 'Finger training' : 'Gym'} · since ${day.pretty(r.data.startedOn)}${active ? ' · active' : ''}</span></span>
        <span class="chev"><${Icon} name="right" size=${15} /></span>
      </button>`;
    })}</div>`}
    <div class="group-head">Tallies</div>
    <div class="group">
      ${navRow('plus', '#8E8E93', 'Things you count', store.all('counter').filter((x) => !x.data.archived).map((x) => x.data.name).join(' · ') || 'Beers, liquor, anything', 'tallies')}
    </div>
    <div class="group-head">Library</div>
    <div class="group">
      ${navRow('workout', '#30D158', 'Exercises', `${store.all('exercise').length} exercises · muscles, sets, rep ranges`, 'exercises')}
      ${navRow('food', '#FF9F0A', 'Foods & presets', `${store.all('food').length} foods · ${store.all('meal').length} meals`, 'foods')}
      ${navRow('climb', '#BF5AF2', 'Boards & gyms', locs.length ? locs.join(' · ') : 'Add the places you climb', 'locations')}
      ${navRow('target', '#0A84FF', 'Goals', `Protein ${sameGoal ? goals[0] + ' g every day' : 'varies by day'} · steps · runs · fingers`, 'goals')}
    </div>
    <div class="group-head">App</div>
    <div class="group">
      ${navRow('cloud', 'var(--muted)', 'Data & sync', syncState?.status === 'error' ? 'Sync error, tap to see' : 'Sync status · food lookup · backup', 'data')}
      ${navRow('person', '#FF375F', 'Account', `${auth.current()?.username || ''} · password · vibrations`, 'account')}
    </div>
  </${Page}>`;
}

export function EditView({ syncState, onSignOut, initial }) {
  const [stack, setStack] = useState(initial ? [{ page: 'home' }, initial] : [{ page: 'home' }]);
  const cur = stack[stack.length - 1];
  const go = (p) => {
    haptic('light');
    setStack([...stack, p]);
    window.scrollTo(0, 0);
  };
  const back = () => setStack(stack.length > 1 ? stack.slice(0, -1) : stack);
  switch (cur.page) {
    case 'habit': return html`<${HabitEditor} key=${cur.id || 'new'} id=${cur.id} weekday=${cur.weekday ?? day.weekday(day.today())} onBack=${back} />`;
    case 'schedule': return html`<${ScheduleEditor} key=${cur.dow} dow=${cur.dow} onBack=${back} />`;
    case 'exercises': return html`<${ExerciseList} go=${go} onBack=${back} />`;
    case 'exercise': return html`<${ExerciseEditor} key=${cur.id || 'new'} id=${cur.id} onBack=${back} />`;
    case 'foods': return html`<${FoodList} go=${go} onBack=${back} />`;
    case 'food': return html`<${FoodEditor} key=${cur.id || 'new'} id=${cur.id} onBack=${back} />`;
    case 'meal': return html`<${MealEditor} key=${cur.id || 'new'} id=${cur.id} onBack=${back} />`;
    case 'locations': return html`<${Locations} onBack=${back} />`;
    case 'goals': return html`<${Goals} onBack=${back} />`;
    case 'data': return html`<${DataPage} onBack=${back} syncState=${syncState} />`;
    case 'account': return html`<${Account} onBack=${back} onSignOut=${onSignOut} />`;
    case 'tallies': return html`<${TallyList} go=${go} onBack=${back} />`;
    case 'routine': return html`<${RoutinePage} id=${cur.id} onBack=${back} />`;
    case 'counter': return html`<${CounterEditor} key=${cur.id || 'new'} id=${cur.id} onBack=${back} />`;
    default: return html`<${Home} go=${go} syncState=${syncState} />`;
  }
}

import { html, useState, useEffect } from '../../vendor/preact-htm.js';
import * as store from '../core/store.js';
import * as day from '../core/day.js';
import * as D from '../domain.js';
import { Icon, Sheet, toast, useTick, fmtW, num, Page, haptic, Segmented, Ring, Toggle, alpha, tc } from './common.js';
import { musclesFor, MUSCLES } from '../muscles.js';
import { LineChart } from './charts.js';
import { WeekStrip, DateNav, daySub } from './today.js';

// ======================= Rest stopwatch (counts up, survives reloads) =======================
const REST_KEY = 'lifelog.rest';
export function startRest(label) {
  localStorage.setItem(REST_KEY, JSON.stringify({ start: Date.now(), label }));
  window.dispatchEvent(new Event('rest-change'));
}
function stopRest() {
  localStorage.removeItem(REST_KEY);
  window.dispatchEvent(new Event('rest-change'));
}
function readRest() {
  try {
    return JSON.parse(localStorage.getItem(REST_KEY));
  } catch {
    return null;
  }
}

export function RestBar() {
  const [rest, setRest] = useState(readRest());
  useEffect(() => {
    const on = () => setRest(readRest());
    window.addEventListener('rest-change', on);
    return () => window.removeEventListener('rest-change', on);
  }, []);
  useTick(Boolean(rest));
  if (!rest) return null;
  const ms = Date.now() - rest.start;
  if (ms > 30 * 60 * 1000) return null;
  return html`<div class="rest-bar" role="timer" aria-live="off">
    <${Icon} name="clock" size=${20} width=${2.2} />
    <div class="grow"><div style="font-size:12px;font-weight:700">Rest · ${rest.label}</div><div class="t">${day.clock(ms)}</div></div>
    <button class="btn sm" style="background:rgba(0,0,0,0.14);color:#04150A" onClick=${() => { haptic('light'); startRest(rest.label); }}>Reset</button>
    <button class="icon-btn sm" style="background:rgba(0,0,0,0.15);color:#0B0B0D" aria-label="Stop rest timer" onClick=${stopRest}><${Icon} name="x" size=${16} width=${2.5} /></button>
  </div>`;
}

// ======================= Generic stopwatch stored on a record =======================
function useWatch(id, date, type) {
  const rec = store.data(id) || {};
  const running = Boolean(rec.startedAt && !rec.stoppedAt);
  useTick(running);
  const elapsed = (rec.accMs || 0) + (running ? Date.now() - rec.startedAt : 0);
  const start = () => { haptic('medium'); return store.put(type, { startedAt: Date.now(), stoppedAt: null }, { id, date }); };
  const stop = () => haptic('medium') || store.put(type, { accMs: elapsed, startedAt: null, stoppedAt: Date.now(), durationMs: elapsed }, { id, date });
  return { rec, running, elapsed, start, stop };
}

// ======================= Exercises =======================
function lastSummary(ex, last) {
  if (!last) return 'No previous session';
  const s = last.sets;
  const w = s.map((x) => Number(x.weight) || 0);
  const r = s.map((x) => Number(x.reps) || 0);
  const same = w.every((v) => v === w[0]) && r.every((v) => v === r[0]);
  const pre = ex.kind === 'weighted_bw' || ex.kind === 'bodyweight' ? '+' : '';
  const body = ex.kind === 'bodyweight' && !w[0]
    ? same ? `${s.length} × ${r[0]}` : r.join(', ')
    : same ? `${s.length} × ${r[0]} @ ${pre}${fmtW(w[0])} lb` : s.map((x) => `${pre}${fmtW(x.weight)}×${x.reps}`).join(', ');
  return `Last (${day.pretty(last.date)}): ${body}`;
}

function recLabel(ex, rec) {
  if (!rec) return null;
  const pre = ex.kind === 'weighted_bw' || ex.kind === 'bodyweight' ? '+' : '';
  if (ex.kind === 'bodyweight' && !rec.weight) return `Today: ${rec.sets} × ${rec.reps}`;
  return `Today: ${pre}${fmtW(rec.weight)} × ${rec.reps}`;
}

function SetRow({ ex, exId, date, idx, set, prev, rec, variant }) {
  const isBw = ex.kind === 'bodyweight';
  const pre = ex.kind === 'weighted_bw' || isBw ? '+' : '';
  const phW = rec ? fmtW(rec.weight) : prev ? fmtW(prev.weight) : isBw ? '0' : '';
  const phR = rec ? String(rec.reps) : prev ? String(prev.reps) : '';
  const id = D.setId(date, exId, idx);
  // doneAt: when the set was ticked (kept until it's unticked)
  const save = (fields) => {
    const cur = store.data(id);
    const stamp = fields.done && !cur?.doneAt ? { doneAt: Date.now() } : fields.done === false ? { doneAt: null } : {};
    return store.put('set', { exerciseId: exId, idx, ...fields, ...stamp, ...(variant ? { variant } : {}), ...D.routineTag('gym') }, { id, date });
  };

  function onReps(e) {
    const reps = e.target.value;
    const cur = store.data(id) || set;
    const weight = cur?.weight ?? (isBw ? 0 : '');
    const ready = reps !== '' && (weight !== '' || isBw);
    save({ reps: reps === '' ? '' : Number(reps), weight: weight === '' ? '' : Number(weight), done: ready || Boolean(cur?.done) });
    if (ready && !cur?.done) {
      haptic('success');
      startRest(`${ex.name}, set ${idx + 1}`);
    }
  }
  function toggle() {
    const cur = store.data(id) || set;
    if (cur?.done) {
      haptic('select');
      return save({ done: false });
    }
    const weight = cur?.weight !== undefined && cur?.weight !== '' ? cur.weight : Number(phW) || 0;
    const reps = cur?.reps !== undefined && cur?.reps !== '' ? cur.reps : Number(phR) || 0;
    if (!reps) {
      haptic('warn');
      return toast('Enter your reps first');
    }
    haptic('success');
    save({ weight: Number(weight), reps: Number(reps), done: true });
    startRest(`${ex.name}, set ${idx + 1}`);
  }
  return html`<div class=${'set-grid set-row' + (set?.done ? ' done' : '')}>
    <span class="n">${idx + 1}</span>
    <span class="prev">${prev ? `${pre}${fmtW(prev.weight)} × ${prev.reps}` : '—'}</span>
    <input class="num-input" inputmode="decimal" placeholder=${phW} key=${'w' + (set?.weight ?? '')} defaultValue=${set?.weight ?? ''} aria-label=${`Set ${idx + 1} weight`} onChange=${(e) => save({ weight: e.target.value === '' ? '' : Number(e.target.value.replace(',', '.')) })} />
    <input class="num-input" inputmode="numeric" placeholder=${phR} key=${'r' + (set?.reps ?? '')} defaultValue=${set?.reps ?? ''} aria-label=${`Set ${idx + 1} reps`} onChange=${onReps} />
    <button class=${'check' + (set?.done ? ' on' : '')} aria-label=${`Set ${idx + 1} ${set?.done ? 'done, tap to undo' : 'mark done'}`} onClick=${toggle}>${set?.done && html`<${Icon} name="check" size=${18} width=${3} />`}</button>
  </div>`;
}

export function ProgressView({ exId, ex, fixedRange }) {
  const [rangeState, setRange] = useState('1W');
  const range = fixedRange || rangeState;
  const hist = D.history(exId);
  const t = day.today();
  const from = D.rangeStart(range, t);
  const pts = hist.map((h) => ({ date: h.date, value: D.round(h.e1rm, 1) }));
  const proj = D.projection(pts);
  const latest = pts[pts.length - 1];
  const inRange = pts.filter((p) => p.date >= from);
  const change = inRange.length > 1 ? latest.value - inRange[0].value : null;
  const isBw = ex.kind === 'bodyweight';
  const pre = ex.kind === 'weighted_bw' ? '+' : '';
  const unit = isBw ? 'reps' : 'lb';
  const to = proj ? proj.toDate : t;
  return html`<div class="stack" style="gap:12px">
    <div class="between" style="align-items:flex-end">
      <div><div class="small muted">${isBw ? 'Best set (reps)' : ex.kind === 'weighted_bw' ? 'Est. 1-rep max (added weight)' : 'Est. 1-rep max'}</div>
      <div class="big-num num" style="font-size:30px">${latest ? `${pre}${fmtW(D.round(latest.value, 1))}` : '—'} <span class="muted" style="font-size:14px;font-weight:600">${unit}</span></div></div>
      ${change != null && html`<span class="pill">${change >= 0 ? '+' : '−'}${fmtW(Math.abs(D.round(change, 1)))} ${unit} in ${range}</span>`}
    </div>
    ${!fixedRange && html`<${Segmented} options=${['1W', '1M', '3M', '6M', '1Y', 'All']} value=${range} onChange=${setRange} label="Time range" />`}
    <${LineChart} label=${`${ex.name} progress`} from=${from} to=${to} prefix=${pre} series=${[
      { points: pts, color: '#30D158', dots: true, area: true },
      ...(proj ? [{ points: [{ date: proj.fromDate, value: proj.from }, { date: proj.toDate, value: proj.to }], color: '#30D158', dash: '5 5', opacity: 0.75, width: 2 }] : []),
    ]} />
    ${proj && html`<span class="small muted">Projection: about ${pre}${fmtW(D.round(proj.to, 0))} ${unit} by ${day.pretty(proj.toDate)} at your recent pace (${pre}${fmtW(D.round(proj.perWeek, 1))} ${unit}/week).</span>`}
    ${ex.kind === 'weighted_bw' && html`<span class="small muted">Uses your logged body weight, so losing weight at the same added load still counts as progress.</span>`}
    <div>${hist.slice(-6).reverse().map((h) => html`<div class="between" style="padding:9px 0;border-top:0.5px solid var(--sep)"><span class="small muted" style="width:56px">${day.pretty(h.date)}</span><span class="grow" style="font-weight:600;font-size:14px">${lastSummary(ex, { date: h.date, sets: h.sets }).replace(/^Last \([^)]*\): /, '')}</span><span style="font-weight:700;color:var(--accent-text);font-size:13px">${pre}${fmtW(D.round(h.e1rm, 0))}</span></div>`)}</div>
    ${!hist.length && html`<p class="muted small">Log a few sessions and your trend shows up here.</p>`}
  </div>`;
}

export const hexA = alpha;

function shortSets(ex, sets) {
  if (!sets?.length) return '';
  const w = sets.map((x) => Number(x.weight) || 0);
  const r = sets.map((x) => Number(x.reps) || 0);
  const pre = ex.kind === 'weighted_bw' || ex.kind === 'bodyweight' ? '+' : '';
  const sameW = w.every((v) => v === w[0]);
  const sameR = r.every((v) => v === r[0]);
  const reps = sameR ? `${sets.length} × ${r[0]}` : r.join('/');
  if (ex.kind === 'bodyweight' && !w[0]) return reps;
  return `${reps} @ ${pre}${fmtW(sameW ? w[0] : Math.max(...w))} lb`;
}

function plannedSets(ex, exId, date, extra = 0) {
  const sets = D.setsFor(date, exId);
  const last = D.lastSession(exId, date);
  return Math.max(Number(ex.sets) || 3, last?.sets.length || 0, sets.length ? Math.max(...sets.map((s) => s.data.idx)) + 1 : 0) + extra;
}

function ExerciseCard({ exId, date, idx, open, onToggle, isExtra, onRemoveExtra }) {
  const ex = store.data(exId);
  const [tab, setTab] = useState('log');
  const [extra, setExtra] = useState(0);
  const [showMuscles, setShowMuscles] = useState(false);
  if (!ex) return null;
  const region = D.REGIONS.find((r) => r.key === D.regionOf(ex)) || D.REGIONS[0];
  const color = region.color;
  const sets = D.setsFor(date, exId);
  // variants (e.g. Rope / Straight bar): today's choice, else what you used last time
  const ses = store.data(`ses:${date}`) || {};
  const variant = ex.variants?.length ? ses.variants?.[exId] || sets.find((s) => s.data.variant)?.data.variant || D.lastVariant(exId, date) || ex.variants[0] : null;
  const pickVariant = (v) => { haptic('select'); store.put('session', { variants: { ...(ses.variants || {}), [exId]: v } }, { id: `ses:${date}`, date }); };
  const last = D.lastSession(exId, date, variant);
  const rec = D.recommend(ex, last);
  const doneCount = sets.filter((s) => s.data.done).length;
  const n = plannedSets(ex, exId, date, extra);
  const allDone = doneCount >= n && n > 0;
  const pre = ex.kind === 'weighted_bw' || ex.kind === 'bodyweight' ? '+' : '';
  const target = rec ? (ex.kind === 'bodyweight' && !rec.weight ? `${rec.sets} × ${rec.reps}` : `${rec.sets} × ${rec.reps} @ ${pre}${fmtW(rec.weight)} lb`) : null;
  const range = `${Number(ex.sets) || 3} × ${ex.repMin}${ex.repMax && ex.repMax !== ex.repMin ? `–${ex.repMax}` : ''}`;
  const sub = doneCount ? `${doneCount} of ${n} sets` : target ? `Target ${target}` : last ? `Last ${shortSets(ex, last.sets)}` : `First time · ${range}`;
  const muscles = musclesFor(ex);
  const colW = ex.kind === 'weighted_bw' || ex.kind === 'bodyweight' ? '+LB' : 'LB';

  return html`<section class=${'card act' + (open ? ' open' : '')} style=${`--act-c:${color}`}>
    <div class="act-top">
      <button class="act-head" onClick=${onToggle} aria-expanded=${open}>
        <span class="ex-badge" style=${allDone ? 'background:#30D158;color:#04150A' : `background:${hexA(color, 0.18)};color:${color}`}>${allDone ? html`<${Icon} name="check" size=${18} width=${3} />` : idx + 1}</span>
        <span class="grow" style="min-width:0">
          <span class="t">${ex.name}${ex.note && html`<span class="small muted" style="font-weight:500"> · ${ex.note}</span>`}${variant && html`<span class="small muted" style="font-weight:500"> · ${variant}</span>`}${isExtra && html`<span class="small muted" style="font-weight:500"> · today</span>`}</span>
          <span class="row" style="gap:8px;margin-top:3px"><span class="dots">${Array.from({ length: n }, (_, i) => html`<i class=${i < doneCount ? 'on' : ''} style=${i < doneCount ? `background:${color}` : ''}></i>`)}</span><span class="small muted" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${sub}</span></span>
        </span>
      </button>
      <button class="act-chev" aria-label=${open ? 'Collapse' : 'Expand'} onClick=${onToggle}><${Icon} name="down" size=${18} width=${2.4} /></button>
    </div>
    ${open && html`<div class="act-body">
      ${ex.variants?.length > 0 && html`<${Segmented} label=${`${ex.name} attachment`} value=${variant} onChange=${pickVariant} options=${ex.variants.map((v) => ({ value: v, label: v }))} />`}
      <div class="tt-grid">
        <div class="tt"><span class="k">Last time${last ? ` · ${day.pretty(last.date)}` : ''}</span><span class="v">${last ? shortSets(ex, last.sets) : html`<span class="muted" style="font-weight:500">First session</span>`}</span></div>
        <div class="tt" style=${`background:${hexA('#30D158', 0.13)}`}><span class="k" style="color:var(--green-text)">Today's target${rec?.up ? ' · weight up' : ''}</span><span class="v" style="color:var(--green-text)">${target || `${range} reps`}</span></div>
      </div>
      <${Segmented} options=${[{ value: 'log', label: 'Log sets' }, { value: 'progress', label: 'Progress' }]} value=${tab} onChange=${setTab} label="Exercise view" />
      ${tab === 'log'
        ? html`<div class="stack" style="gap:6px">
            <div class="set-grid head-row"><span style="text-align:center">SET</span><span>PREVIOUS</span><span style="text-align:center">${colW}</span><span style="text-align:center">REPS</span><span></span></div>
            ${Array.from({ length: n }, (_, i) => html`<${SetRow} key=${i} ex=${ex} exId=${exId} date=${date} idx=${i} set=${sets.find((s) => s.data.idx === i)?.data} prev=${last?.sets[i]} rec=${rec} variant=${variant} />`)}
            <div class="row" style="justify-content:center;gap:18px">
              <button class="link-btn" onClick=${() => { haptic('light'); setExtra(extra + 1); }}>+ Add set</button>
              ${extra > 0 && !sets.find((s) => s.data.idx === n - 1) && html`<button class="link-btn muted" onClick=${() => { haptic('select'); setExtra(extra - 1); }}>− Remove set</button>`}
            </div>
          </div>`
        : html`<${ProgressView} exId=${exId} ex=${ex} />`}
      <div class="row" style="justify-content:space-between;border-top:0.5px solid var(--sep);padding-top:8px">
        <button class="link-btn muted" onClick=${() => { haptic('select'); setShowMuscles(!showMuscles); }}>${showMuscles ? 'Hide muscles' : 'Muscles worked'}</button>
        ${isExtra && html`<button class="link-btn danger" onClick=${onRemoveExtra}>Remove from today</button>`}
      </div>
      ${showMuscles && html`<${MuscleList} muscles=${muscles} region=${region} />`}
    </div>`}
  </section>`;
}

export function MuscleList({ muscles, region }) {
  if (!muscles) return html`<p class="small muted anim-fade">Not researched yet. It counts toward ${region.label.toLowerCase()} in your charts until Claude adds its muscles.</p>`;
  const chip = (k, strong) => html`<span class="chip" style=${`height:30px;font-size:13px;${strong ? `background:${hexA(D.REGIONS.find((r) => r.key === MUSCLES[k]?.region)?.color || '#30D158', 0.22)};color:#fff;font-weight:600` : ''}`} title=${MUSCLES[k]?.detail}>${MUSCLES[k]?.label || k}</span>`;
  return html`<div class="stack anim-fade" style="gap:8px">
    <span class="tiny-label">Primary</span><div class="chips">${muscles.primary.map((k) => chip(k, true))}</div>
    ${muscles.secondary?.length > 0 && html`<span class="tiny-label">Also works</span><div class="chips">${muscles.secondary.map((k) => chip(k, false))}</div>`}
    ${muscles.note && html`<p class="small muted">${muscles.note}</p>`}
  </div>`;
}

// ======================= Add an exercise (today only or every week) =======================
function AddExerciseSheet({ date, onClose }) {
  const plan = D.scheduleFor(date);
  const split = D.splitKeyOfPlan(plan);
  const today = D.exercisesForDay(date);
  const [q, setQ] = useState('');
  const [always, setAlways] = useState(false);
  const [kind, setKind] = useState('weight');
  const s = q.trim().toLowerCase();
  const list = store.all('exercise').filter((e) => !today.includes(e.id) && (!s || e.data.name.toLowerCase().includes(s))).sort((a, b) => a.data.name.localeCompare(b.data.name));
  const exact = store.all('exercise').find((e) => e.data.name.toLowerCase() === s);
  const wd = day.weekday(date);

  async function add(id) {
    haptic('success');
    if (always) {
      const sched = store.setting('schedule', {});
      const p = sched[wd] || { name: plan.name, exercises: [] };
      await store.setSetting('schedule', { ...sched, [wd]: { ...p, exercises: [...(p.exercises || []), id] } });
    } else {
      const ses = store.data(`ses:${date}`) || {};
      await store.put('session', { extra: [...new Set([...(ses.extra || []), id])] }, { id: `ses:${date}`, date });
    }
    toast(always ? `Added to every ${day.DAY_NAMES[wd]}` : 'Added to today', 'check');
    onClose();
  }
  async function create() {
    const name = q.trim().replace(/\s+/g, ' ');
    if (!name) return;
    const rec = await store.put('exercise', {
      name, kind, sets: 3, repMin: kind === 'bodyweight' ? 8 : 8, repMax: kind === 'bodyweight' ? 15 : 12, increment: kind === 'dumbbell' ? 2.5 : 5,
      group: split, custom: true, needsReview: true, addedOn: date,
    });
    add(rec.id);
  }
  const KINDS = { weight: 'Weight × reps', dumbbell: 'Dumbbell', weighted_bw: 'Body weight + added', bodyweight: 'Body weight' };
  return html`<${Sheet} title="Add exercise" onClose=${onClose} tall=${true}>
    <label class="search"><${Icon} name="search" size=${18} stroke="var(--faint)" /><input autofocus value=${q} onInput=${(e) => setQ(e.target.value)} placeholder="Search or type a new exercise" aria-label="Exercise name" /></label>
    <div class="between"><span>Add to every ${day.DAY_NAMES[wd]}</span><${Toggle} on=${always} label=${`Add to every ${day.DAY_NAMES[wd]}`} onChange=${setAlways} /></div>
    ${s && !exact && html`<div class="card" style="background:var(--card2);gap:10px">
      <div style="font-weight:600">Create “${q.trim()}”</div>
      <div class="chips">${Object.entries(KINDS).map(([k, v]) => html`<button class=${'chip' + (kind === k ? ' on' : '')} onClick=${() => { haptic('select'); setKind(k); }}>${v}</button>`)}</div>
      <p class="small muted">Counts toward ${split ? `your ${split} day` : 'its best-matching body part'} in Stats. It's also added to the exercise list in your Google Sheet so its exact muscles can be researched later.</p>
      <button class="btn" onClick=${create}>Create and add</button>
    </div>`}
    <div class="group" style="background:var(--card2)">${list.map((e) => html`<button class="group-row" onClick=${() => add(e.id)}>
      <span class="ico-tile" style=${`background:${hexA((D.REGIONS.find((r) => r.key === D.regionOf(e.data)) || D.REGIONS[0]).color, 0.25)}`}><span style=${`width:9px;height:9px;border-radius:5px;background:${(D.REGIONS.find((r) => r.key === D.regionOf(e.data)) || D.REGIONS[0]).color}`}></span></span>
      <span class="grow"><span class="t" style="display:block">${e.data.name}</span><span class="small muted">${(D.REGIONS.find((r) => r.key === D.regionOf(e.data)) || {}).label}${e.data.custom ? ' · added by you' : ''}</span></span>
      <${Icon} name="plus" size=${18} stroke="var(--link)" />
    </button>`)}
    ${!list.length && !s && html`<p class="small muted" style="padding:12px">Every exercise is already on today's list.</p>`}</div>
  </${Sheet}>`;
}

// ======================= Climbing =======================
const LOC_KEY = 'lifelog.lastLocation';

function ClimbCard({ date, open, onToggle }) {
  const w = useWatch(`cs:${date}`, date, 'climbsession');
  const locs = store.all('location').sort((a, b) => a.data.name.localeCompare(b.data.name));
  const [locId, setLocId] = useState(localStorage.getItem(LOC_KEY) || '');
  const [adding, setAdding] = useState(false);
  const [newLoc, setNewLoc] = useState({ name: '', kind: 'board' });
  const [form, setForm] = useState(null);
  const climbs = store.onDate('climb', date).sort((a, b) => a.createdAt - b.createdAt);
  const m = D.climbMetrics(climbs.map((c) => c.data));
  const activeLoc = store.get(locId) ? locId : locs[0]?.id || '';
  const last = store.all('climbsession').filter((r) => r.date < date && r.data.durationMs).sort((a, b) => (a.date < b.date ? 1 : -1))[0];

  function pickLoc(id) {
    setLocId(id);
    localStorage.setItem(LOC_KEY, id);
  }
  async function saveLoc() {
    haptic('light');
    const name = newLoc.name.trim();
    if (!name) return toast('Type the board or gym name');
    const existing = locs.find((l) => l.data.name.toLowerCase() === name.toLowerCase());
    const r = existing || (await store.put('location', { name, kind: newLoc.kind }));
    pickLoc(r.id);
    setAdding(false);
    setNewLoc({ name: '', kind: 'board' });
  }
  async function saveClimb() {
    if (form.grade == null) return toast('Pick a grade');
    haptic('success');
    await store.put('climb', { grade: form.grade, sent: form.sent, note: form.note.trim(), locationId: activeLoc || null }, { date });
    if (!w.running && !w.rec.durationMs && !w.rec.accMs) w.start();
    setForm(null);
  }

  const summary = climbs.length ? `${climbs.length} climb${climbs.length > 1 ? 's' : ''}${m.peak != null ? ` · peak V${m.peak}` : ''}` : last ? `Last session ${day.clock(last.data.durationMs)}` : 'Timer and climbs';
  return html`<section class=${'card act' + (open ? ' open' : '')} style="--act-c:#BF5AF2">
    <div class="act-top">
      <button class="act-head" onClick=${onToggle} aria-expanded=${open}>
        <span class="ex-badge" style="background:color-mix(in srgb, var(--purple) 20%, transparent)"><${Icon} name="climb" size=${19} stroke="#BF5AF2" /></span>
        <span class="grow" style="min-width:0"><span class="t">Climbing</span><span class="small muted">${summary}</span></span>
      </button>
      <span class="num" style="font-size:16px;font-weight:700;color:var(--climb)">${day.clock(w.elapsed)}</span>
      <button class="btn sm" style="background:var(--climb);color:#fff;height:32px;padding:0 12px" onClick=${w.running ? w.stop : w.start}>${w.running ? 'Stop' : w.elapsed ? 'Resume' : 'Start'}</button>
      <button class="act-chev" aria-label=${open ? 'Collapse' : 'Expand'} onClick=${onToggle}><${Icon} name="down" size=${18} width=${2.4} /></button>
    </div>
    ${open && html`<div class="act-body">
    <div class="stack" style="gap:6px">
      <span class="tiny-label">Where (saved)</span>
      <div class="chips">
        ${locs.map((l) => html`<button class=${'chip' + (l.id === activeLoc ? ' on' : '')} style=${l.id === activeLoc ? 'background:var(--climb);border-color:var(--climb);color:#fff' : ''} onClick=${() => pickLoc(l.id)}>${l.data.name}</button>`)}
        ${!adding && html`<button class="chip" style="border-style:dashed;color:var(--muted)" onClick=${() => setAdding(true)}>+ Type a new one</button>`}
      </div>
      ${adding && html`<div class="stack" style="background:var(--card2);border-radius:14px;padding:10px">
        <input class="input" autofocus placeholder="Board or gym name" value=${newLoc.name} onInput=${(e) => setNewLoc({ ...newLoc, name: e.target.value })} onKeyDown=${(e) => e.key === 'Enter' && saveLoc()} aria-label="Board or gym name" />
        <div class="row"><div class="chips grow">
          <button class=${'chip' + (newLoc.kind === 'board' ? ' on' : '')} onClick=${() => setNewLoc({ ...newLoc, kind: 'board' })}>System board</button>
          <button class=${'chip' + (newLoc.kind === 'gym' ? ' on' : '')} onClick=${() => setNewLoc({ ...newLoc, kind: 'gym' })}>Gym</button>
        </div><button class="btn sm" onClick=${saveLoc}>Save</button></div>
      </div>`}
    </div>
    <div class="grid3">
      <div class="mini"><span class="k">Peak</span><span class="v" style="color:var(--climb-text)">${m.peak != null ? 'V' + m.peak : '—'}</span></div>
      <div class="mini"><span class="k">V-points</span><span class="v">${m.vpoints}</span></div>
      <div class="mini"><span class="k">Sends</span><span class="v">${m.sends} of ${m.total}</span></div>
    </div>
    <div class="stack">
      ${climbs.map((c) => {
        const loc = store.data(c.data.locationId);
        return html`<div class="climb-row">
          <span class=${'grade' + (c.data.sent ? '' : ' unsent')}>V${c.data.grade}</span>
          <div class="grow stack" style="gap:6px">
            ${c.data.note && html`<span style="font-size:13px;color:var(--text2)">${c.data.note}</span>`}
            <div class="row" style="gap:6px">
              <button class="tagc" style=${`border:0;background:${c.data.sent ? 'color-mix(in srgb, var(--green) 18%, transparent)' : 'var(--card2)'};color:${c.data.sent ? 'var(--green-text)' : 'var(--muted)'}`} onClick=${() => { haptic('select'); store.put('climb', { sent: !c.data.sent }, { id: c.id }); }} aria-label="Toggle sent">${c.data.sent ? 'Sent' : 'Not sent'}</button>
              ${loc && html`<span class="tagc" style=${loc.kind === 'board' ? 'background:color-mix(in srgb, var(--purple) 20%, transparent);color:var(--purple-text)' : 'background:color-mix(in srgb, var(--blue) 20%, transparent);color:var(--blue-text)'}>${loc.name}</span>`}
            </div>
          </div>
          <button class="icon-btn sm" style="background:transparent" aria-label="Delete climb" onClick=${() => { haptic('warn'); store.remove(c.id); }}><${Icon} name="trash" size=${15} stroke="var(--faint)" /></button>
        </div>`;
      })}
      ${form
        ? html`<div class="stack" style="background:var(--card2);border-radius:14px;padding:12px;gap:10px">
            <span class="tiny-label">Grade</span>
            <div class="chips">${Array.from({ length: 13 }, (_, g) => html`<button class=${'chip' + (form.grade === g ? ' on' : '')} style=${'min-width:46px;justify-content:center;' + (form.grade === g ? 'background:var(--climb);border-color:var(--climb);color:#fff' : '')} onClick=${() => { haptic('select'); setForm({ ...form, grade: g }); }}>V${g}</button>`)}</div>
            <div class="between"><span style="font-weight:600">Sent it</span><${Toggle} on=${form.sent} label="Sent" onChange=${(v) => setForm({ ...form, sent: v })} /></div>
            <input class="input" placeholder="Note (beta, what to work on…)" value=${form.note} onInput=${(e) => setForm({ ...form, note: e.target.value })} aria-label="Climb note" />
            <div class="small muted">At ${store.data(activeLoc)?.name || 'no place picked'}</div>
            <div class="row"><button class="btn ghost" style="flex:1" onClick=${() => setForm(null)}>Cancel</button><button class="btn" style="flex:2;background:var(--climb);color:#fff" onClick=${saveClimb}>Save climb</button></div>
          </div>`
        : html`<button class="btn dashed" onClick=${() => { haptic('light'); setForm({ grade: climbs.length ? climbs[climbs.length - 1].data.grade : null, sent: true, note: '' }); }}>+ Add climb with note</button>`}
    </div>
    </div>`}
  </section>`;
}

// ======================= Finger training =======================
function FingerInfo({ onClose }) {
  return html`<${Sheet} title="Finger training setup" onClose=${onClose}>
    <div class="stack" style="gap:12px;font-size:14px;line-height:1.5;color:var(--text2)">
      <p><b>When:</b> after climbing, 15–20 minutes.</p>
      <p><b>Setup:</b> 20 mm edge, one hand at a time. Arm straight, shoulder engaged, lift off the floor smoothly without yanking.</p>
      <p><b>Feelers:</b> two short pulls at about 60% and 80% of your working weight to check your fingers are ready.</p>
      <p><b>Working sets:</b> 3 holds of 10 seconds per hand for each grip (half crimp, then open hand). Alternate hands and rest about 2 minutes between sets.</p>
      <p><b>Load:</b> a weight you could hold about 3 seconds longer than 10 (7–8 out of 10 effort). Never close to failing.</p>
      <p><b>Progression:</b> when every set feels solid, tap "Felt solid" and the app suggests about 1 kg (2.5 lb) more next time. On an off day, keep the same weight or less.</p>
    </div>
  </${Sheet}>`;
}

function FingerCard({ date, open, onToggle }) {
  const grips = store.setting('grips', ['Half crimp', 'Open hand']);
  const perGrip = Number(store.setting('fingerSetsPerGrip', 3)) || 3;
  const [g, setG] = useState(0);
  const [info, setInfo] = useState(false);
  const grip = grips[g] || grips[0];
  const sets = D.fingerSets(date);
  const ff = store.data(`ff:${date}`) || {};
  const last = D.lastFinger(grip, date);
  const sugg = D.fingerSuggestion(grip, date);
  const typed = sets.filter((s) => s.grip === grip && s.weight !== '' && s.weight != null).map((s) => Number(s.weight));
  const working = typed.length ? Math.max(...typed) : sugg || 0;
  const feelers = ff[`feelers_${g}`] || {};

  async function saveCell(hand, idx, fields, startTimer) {
    const fid = D.fingerSetId(date, grip, hand, idx);
    const cur = store.data(fid);
    const stamp = fields.done && !cur?.doneAt ? { doneAt: Date.now() } : fields.done === false ? { doneAt: null } : {};
    await store.put('fingerset', { grip, hand, idx, seconds: 10, ...fields, ...stamp, ...D.routineTag('finger') }, { id: fid, date });
    if (startTimer) haptic('success');
    if (startTimer) startRest(`${grip}, ${hand === 'L' ? 'left' : 'right'} set ${idx + 1}`);
  }
  function cell(hand, idx) {
    const s = sets.find((x) => x.grip === grip && x.hand === hand && x.idx === idx);
    const ph = sugg ? fmtW(sugg) : '';
    return html`<div class="finger-cell">
      <input inputmode="decimal" placeholder=${ph} key=${'f' + (s?.weight ?? '')} defaultValue=${s?.weight ?? ''} aria-label=${`${grip} ${hand === 'L' ? 'left' : 'right'} set ${idx + 1} weight`} onChange=${(e) => saveCell(hand, idx, { weight: e.target.value === '' ? '' : Number(e.target.value.replace(',', '.')) })} />
      <span class="u">lb</span>
      <button class=${'check finger' + (s?.done ? ' on' : '')} style="width:30px;height:30px;border-radius:8px" aria-label=${s?.done ? 'Done, tap to undo' : 'Mark hold done'} onClick=${(e) => {
        const cur = store.data(D.fingerSetId(date, grip, hand, idx)) || s;
        // also pick up a number typed but not yet committed
        const typedNow = e.currentTarget.parentElement.querySelector('input').value;
        if (cur?.done) return saveCell(hand, idx, { done: false });
        const weight = typedNow !== '' ? Number(typedNow.replace(',', '.')) : cur?.weight !== undefined && cur?.weight !== '' ? cur.weight : sugg || 0;
        saveCell(hand, idx, { weight: Number(weight), done: true }, true);
      }}>${s?.done && html`<${Icon} name="check" size=${14} width=${3.5} />`}</button>
    </div>`;
  }
  const setFeeler = (k) => haptic('select') || store.put('fingerday', { [`feelers_${g}`]: { ...feelers, [k]: !feelers[k] } }, { id: `ff:${date}`, date });

  const holdsDone = sets.filter((s) => s.done).length;
  const holdsTotal = perGrip * 2 * grips.length;
  return html`<section class=${'card act' + (open ? ' open' : '')} style="--act-c:#FFD60A">
    <div class="act-top">
      <button class="act-head" onClick=${onToggle} aria-expanded=${open}>
        <span class="ex-badge" style=${holdsDone >= holdsTotal ? 'background:#30D158;color:#04150A' : 'background:color-mix(in srgb, var(--yellow) 18%, transparent)'}>${holdsDone >= holdsTotal ? html`<${Icon} name="check" size=${18} width=${3} />` : html`<${Icon} name="finger" size=${19} stroke="#FFD60A" />`}</span>
        <span class="grow" style="min-width:0"><span class="t">Finger training${D.activeRoutine('finger') ? html`<span class="small muted" style="font-weight:500"> · ${D.activeRoutine('finger').name}</span>` : ''}</span><span class="row" style="gap:8px;margin-top:3px"><span class="dots" style="gap:3px">${Array.from({ length: holdsTotal }, (_, i) => html`<i style=${'width:6px;height:6px;' + (i < holdsDone ? 'background:var(--yellow)' : '')}></i>`)}</span><span class="small muted" style="white-space:nowrap">${holdsDone}/${holdsTotal}${sugg != null ? ` · ${fmtW(sugg)} lb` : ''}</span></span></span>
      </button>
      <button class="icon-btn sm" aria-label="Setup notes" onClick=${() => { haptic('light'); setInfo(true); }}><${Icon} name="info" size=${17} /></button>
      <button class="act-chev" aria-label=${open ? 'Collapse' : 'Expand'} onClick=${onToggle}><${Icon} name="down" size=${18} width=${2.4} /></button>
    </div>
    ${open && html`<div class="act-body">
    <${Segmented} tone="finger" label="Grip" value=${g} onChange=${setG} options=${grips.map((name, i) => ({ value: i, label: `${name} · ${sets.filter((s) => s.grip === name && s.done).length}/${perGrip * 2}` }))} />
    <div class="row" style="gap:8px">
      <span class="tiny-label" style="width:64px">Feelers</span>
      ${[['f60', 0.6], ['f80', 0.8]].map(([k, p]) => html`<button class="tagc" style=${`height:30px;padding:0 10px;border-radius:15px;border:0;font-size:12px;background:${feelers[k] ? 'color-mix(in srgb, var(--yellow) 30%, transparent)' : 'color-mix(in srgb, var(--yellow) 10%, transparent)'};color:var(--yellow-text)`} onClick=${() => setFeeler(k)}>${Math.round(p * 100)}%${working ? ` · ${fmtW(Math.round(working * p * 2) / 2)} lb` : ''} ${feelers[k] ? '✓' : ''}</button>`)}
    </div>
    <div class="between">
      <span class="small muted">${last ? `Last: ${fmtW(last.weight)} lb` : 'No previous session for this grip'}</span>
      ${sugg != null && html`<span class="pill">Today: ${fmtW(sugg)} lb</span>`}
    </div>
    <div class="row" style="gap:8px;font-size:11px;font-weight:600;color:var(--faint);letter-spacing:.3px"><span style="width:18px"></span><span style="flex:1;text-align:center">LEFT</span><span style="flex:1;text-align:center">RIGHT</span></div>
    <div class="stack" style="gap:6px">
      ${Array.from({ length: perGrip }, (_, i) => html`<div class="row" style="gap:8px"><span style="width:18px;font-size:13px;font-weight:700;color:var(--muted);text-align:center">${i + 1}</span>${cell('L', i)}${cell('R', i)}</div>`)}
    </div>
    </div>`}
    ${info && html`<${FingerInfo} onClose=${() => setInfo(false)} />`}
  </section>`;
}

// ======================= Run (added when you run; typed in, no timer) =======================
// Duration accepts minutes ("32", "32.5") or mm:ss ("32:30").
function parseDur(v) {
  const s = String(v || '').trim();
  if (!s) return null;
  if (s.includes(':')) {
    const [m, sec] = s.split(':').map(Number);
    return Number.isFinite(m) ? Math.round(m * 60 + (Number(sec) || 0)) : null;
  }
  const m = Number(s.replace(',', '.'));
  return m > 0 ? Math.round(m * 60) : null;
}

function RunCard({ date, open, onToggle, onRemove }) {
  const r = store.data(`run:${date}`) || {};
  const lastRun = store.all('run').filter((x) => x.date < date && (x.data.durationSec || x.data.distance)).sort((a, b) => (a.date < b.date ? 1 : -1))[0];
  const save = (f) => store.put('run', f, { id: `run:${date}`, date });
  const pace = r.distance && r.durationSec ? r.durationSec / r.distance : null;
  const logged = Boolean(r.durationSec || r.distance);
  const summary = logged ? [r.durationSec && day.clock(r.durationSec * 1000), r.distance && `${r.distance} mi`, r.incline != null && r.incline !== '' && `${r.incline}%`].filter(Boolean).join(' · ') : lastRun ? `Last ${lastRun.data.distance || '—'} mi on ${day.pretty(lastRun.date)}` : 'Time, distance and incline';
  const field = 'background:transparent;border:0;font-family:var(--rounded);font-size:20px;font-weight:700;width:100%;outline:none;padding:0';
  return html`<section class=${'card act' + (open ? ' open' : '')} style="--act-c:#0A84FF">
    <div class="act-top">
      <button class="act-head" onClick=${onToggle} aria-expanded=${open}>
        <span class="ex-badge" style=${logged ? 'background:#30D158;color:#04150A' : 'background:color-mix(in srgb, var(--blue) 20%, transparent)'}>${logged ? html`<${Icon} name="check" size=${18} width=${3} />` : html`<${Icon} name="run" size=${19} stroke="#0A84FF" />`}</span>
        <span class="grow" style="min-width:0"><span class="t">Run</span><span class="small muted">${summary}</span></span>
      </button>
      <button class="act-chev" aria-label=${open ? 'Collapse' : 'Expand'} onClick=${onToggle}><${Icon} name="down" size=${18} width=${2.4} /></button>
    </div>
    ${open && html`<div class="act-body">
      <div class="grid3">
        <label class="mini"><span class="k">Time (min)</span><input style=${field} inputmode="decimal" placeholder="mm:ss" key=${'d' + (r.durationSec ?? '')} defaultValue=${r.durationSec ? day.clock(r.durationSec * 1000) : ''} aria-label="Run time" onChange=${(e) => save({ durationSec: parseDur(e.target.value) })} /></label>
        <label class="mini"><span class="k">Distance (mi)</span><input style=${field} inputmode="decimal" placeholder="0" key=${'m' + (r.distance ?? '')} defaultValue=${r.distance ?? ''} aria-label="Run distance" onChange=${(e) => save({ distance: e.target.value === '' ? null : Number(e.target.value.replace(',', '.')) })} /></label>
        <label class="mini"><span class="k">Incline (%)</span><input style=${field} inputmode="decimal" placeholder="0" key=${'i' + (r.incline ?? '')} defaultValue=${r.incline ?? ''} aria-label="Run incline" onChange=${(e) => save({ incline: e.target.value === '' ? null : Number(e.target.value.replace(',', '.')) })} /></label>
      </div>
      <div class="between"><span class="small muted">${pace ? `Pace ${day.clock(pace * 1000)} per mile` : 'Saved as you type'}</span>
        <button class="link-btn danger" onClick=${async () => { haptic('warn'); await store.remove(`run:${date}`); onRemove(); }}>Remove run</button></div>
    </div>`}
  </section>`;
}

// ======================= Stretch (timer + notes) =======================
function StretchCard({ date, open, onToggle, onRemove }) {
  const w = useWatch(`stretch:${date}`, date, 'stretch');
  const r = w.rec;
  const save = (f) => store.put('stretch', f, { id: `stretch:${date}`, date });
  const logged = Boolean(r.durationMs || r.notes);
  const summary = w.running ? 'Timer running' : logged ? [r.durationMs && `${Math.round(r.durationMs / 60000)} min`, r.notes].filter(Boolean).join(' · ') : 'Timer and notes';
  return html`<section class=${'card act' + (open ? ' open' : '')} style="--act-c:#64D2FF">
    <div class="act-top">
      <button class="act-head" onClick=${onToggle} aria-expanded=${open}>
        <span class="ex-badge" style=${logged && !w.running ? 'background:#30D158;color:#04150A' : 'background:color-mix(in srgb, var(--teal) 20%, transparent)'}>${logged && !w.running ? html`<${Icon} name="check" size=${18} width=${3} />` : html`<${Icon} name="stretch" size=${19} stroke="#64D2FF" />`}</span>
        <span class="grow" style="min-width:0"><span class="t">Stretch</span><span class="small muted">${summary}</span></span>
      </button>
      <span class="num rnd" style="font-size:16px;font-weight:700;color:var(--teal)">${day.clock(w.elapsed)}</span>
      <button class="btn sm" style="height:32px;padding:0 12px;background:var(--teal);color:#00202B" onClick=${w.running ? w.stop : w.start}>${w.running ? 'Stop' : w.elapsed ? 'Resume' : 'Start'}</button>
      <button class="act-chev" aria-label=${open ? 'Collapse' : 'Expand'} onClick=${onToggle}><${Icon} name="down" size=${18} width=${2.4} /></button>
    </div>
    ${open && html`<div class="act-body">
      <textarea class="input" rows="3" placeholder="What you stretched, how it felt" key=${'n' + (r.notes ? 1 : 0)} defaultValue=${r.notes || ''} aria-label="Stretch notes" onChange=${(e) => save({ notes: e.target.value.trim() })}></textarea>
      <div class="between"><span class="small muted">${w.elapsed ? `${day.clock(w.elapsed)} so far` : 'Start the timer when you begin'}</span>
        <button class="link-btn danger" onClick=${async () => { haptic('warn'); await store.remove(`stretch:${date}`); onRemove(); }}>Remove stretch</button></div>
    </div>`}
  </section>`;
}

// Finishing a workout stops everything that's still counting: rest, climbing and stretch timers.
async function stopAllTimers(date) {
  stopRest();
  for (const [id, type] of [[`cs:${date}`, 'climbsession'], [`stretch:${date}`, 'stretch']]) {
    const rec = store.data(id);
    if (rec?.startedAt && !rec.stoppedAt) {
      const elapsed = (rec.accMs || 0) + (Date.now() - rec.startedAt);
      await store.put(type, { accMs: elapsed, startedAt: null, stoppedAt: Date.now(), durationMs: elapsed }, { id, date });
    }
  }
}

const SPLIT_COLOR = { push: '#FF9F0A', pull: '#0A84FF', legs: '#30D158' };

export function WorkoutView({ date, setDate }) {
  const plan = D.scheduleFor(date);
  const session = store.data(`ses:${date}`) || {};
  const running = Boolean(session.startedAt && !session.finishedAt);
  useTick(running);
  const elapsed = session.startedAt ? (session.finishedAt || Date.now()) - session.startedAt : 0;
  const exIds = D.exercisesForDay(date);
  const extraIds = (session.extra || []).filter((id) => !plan.exercises.includes(id));
  const [openKey, setOpenKey] = useState(undefined);
  const [extraRun, setExtraRun] = useState(false);
  const [extraStretch, setExtraStretch] = useState(false);
  const [adding, setAdding] = useState(false);
  const rest = D.isRestDay(plan) && !exIds.length;
  const hasRun = Boolean(store.data(`run:${date}`));
  const showRun = hasRun || extraRun;
  const showStretch = Boolean(store.data(`stretch:${date}`)) || extraStretch;
  useEffect(() => { setOpenKey(undefined); setExtraRun(false); setExtraStretch(false); }, [date]);

  // default: open the first thing not done yet
  const grips = store.setting('grips', ['Half crimp', 'Open hand']);
  const holdsTotal = (Number(store.setting('fingerSetsPerGrip', 3)) || 3) * 2 * grips.length;
  const order = [
    ...(plan.climb ? [['climb', store.onDate('climb', date).length > 0]] : []),
    ...(plan.finger ? [['finger', D.fingerSets(date).filter((s) => s.done).length >= holdsTotal]] : []),
    ...exIds.map((id) => [id, D.setsFor(date, id).some((s) => s.data.done)]),
    ...(showRun ? [['run', Boolean(store.data(`run:${date}`)?.durationSec || store.data(`run:${date}`)?.distance)]] : []),
    ...(showStretch ? [['stretch', Boolean(store.data(`stretch:${date}`)?.durationMs)]] : []),
  ];
  const open = openKey === undefined ? order.find(([, done]) => !done)?.[0] ?? null : openKey;
  const toggle = (k) => () => { haptic('light'); setOpenKey(open === k ? null : k); };

  const split = D.splitKeyOfPlan(plan);
  const color = SPLIT_COLOR[split] || '#BF5AF2';
  let setsDone = 0;
  let setsPlanned = 0;
  let volume = 0;
  let exDone = 0;
  for (const id of exIds) {
    const ex = store.data(id);
    if (!ex) continue;
    const s = D.setsFor(date, id).filter((x) => x.data.done);
    setsDone += s.length;
    setsPlanned += plannedSets(ex, id, date);
    volume += s.reduce((a, x) => a + (Number(x.data.weight) || 0) * (Number(x.data.reps) || 0), 0);
    if (s.length) exDone++;
  }

  const startW = () => { haptic('medium'); store.put('session', { startedAt: Date.now(), finishedAt: null, plan: plan.name, ...D.routineTag('gym') }, { id: `ses:${date}`, date }); };
  const finishW = async () => { haptic('success'); await stopAllTimers(date); store.put('session', { finishedAt: Date.now(), durationMs: Date.now() - session.startedAt }, { id: `ses:${date}`, date }); toast('Workout saved', 'check'); };
  const reopen = () => { haptic('select'); store.put('session', { finishedAt: null }, { id: `ses:${date}`, date }); };
  const removeExtra = (id) => { haptic('warn'); store.put('session', { extra: extraIds.filter((x) => x !== id) }, { id: `ses:${date}`, date }); };

  return html`<${Page} title=${plan.name} sub=${daySub(date)} right=${html`<${DateNav} date=${date} setDate=${setDate} />`}>
    <${WeekStrip} date=${date} setDate=${setDate} />
    ${!rest && html`<section class="hero" style=${`--hero-tint:${hexA(color, 0.26)}`}>
      <div class="hc-head" style=${`--hc:${tc(color)}`}><${Icon} name="clock" size=${16} width=${2.4} /><span>${D.activeRoutine('gym')?.name || 'Session'}</span><span class="when">${session.finishedAt ? 'Finished' : running ? 'In progress' : 'Not started'}</span></div>
      <div class="row" style="gap:14px">
        <${Ring} value=${exIds.length ? exDone / exIds.length : 0} size=${62} width=${7} color=${color}><${Icon} name="workout" size=${22} stroke=${color} width=${2.2} /></${Ring}>
        <div class="grow">
          <div class="rnd num" style=${`font-size:36px;font-weight:700;letter-spacing:-0.4px;line-height:1.05;color:${session.startedAt ? 'var(--text)' : 'var(--faint)'}`}>${day.clock(elapsed)}</div>
          <div class="small muted">${session.finishedAt ? 'Nice work' : running ? 'Timer running' : 'Ready when you are'}</div>
        </div>
        ${!session.startedAt && html`<button class="btn sm" style="height:42px;border-radius:21px;padding:0 22px;font-size:16px" onClick=${startW}>Start</button>`}
        ${running && html`<button class="btn sm" style="height:42px;border-radius:21px;padding:0 18px;font-size:16px;background:color-mix(in srgb, var(--red) 20%, transparent);color:var(--red-text)" onClick=${finishW}>Finish</button>`}
        ${session.finishedAt && html`<button class="btn sm ghost" style="height:42px;border-radius:21px" onClick=${reopen}>Reopen</button>`}
      </div>
      <div class="grid3">
        <div class="hstat"><span class="k">Sets</span><span class="v">${setsDone}<span class="muted" style="font-weight:500">/${setsPlanned}</span></span></div>
        <div class="hstat"><span class="k">Volume</span><span class="v">${num(volume)}<span class="muted" style="font-weight:500;font-size:13px"> lb</span></span></div>
        <div class="hstat"><span class="k">Exercises</span><span class="v">${exDone}<span class="muted" style="font-weight:500">/${exIds.length}</span></span></div>
      </div>
    </section>`}
    ${(plan.climb || plan.finger) && html`<div class="sec-label"><span>Climbing</span></div>`}
    ${plan.climb && html`<${ClimbCard} date=${date} open=${open === 'climb'} onToggle=${toggle('climb')} />`}
    ${plan.finger && html`<${FingerCard} date=${date} open=${open === 'finger'} onToggle=${toggle('finger')} />`}
    ${exIds.length > 0 && html`<div class="sec-label"><span>Lifts</span><span style="text-transform:none;letter-spacing:0">${exDone} of ${exIds.length}</span></div>`}
    ${exIds.map((id, i) => html`<${ExerciseCard} key=${id + date} exId=${id} idx=${i} date=${date} open=${open === id} onToggle=${toggle(id)} isExtra=${extraIds.includes(id)} onRemoveExtra=${() => removeExtra(id)} />`)}
    <button class="btn dashed" onClick=${() => { haptic('light'); setAdding(true); }}><${Icon} name="plus" size=${18} /> Add exercise</button>
    ${(showRun || showStretch) && html`<div class="sec-label"><span>Cardio and mobility</span></div>`}
    ${showRun && html`<${RunCard} date=${date} open=${open === 'run'} onToggle=${toggle('run')} onRemove=${() => setExtraRun(false)} />`}
    ${showStretch && html`<${StretchCard} date=${date} open=${open === 'stretch'} onToggle=${toggle('stretch')} onRemove=${() => setExtraStretch(false)} />`}
    ${(!showRun || !showStretch) && html`<div class="grid2" style="gap:8px">
      ${!showRun && html`<button class="btn dashed" onClick=${() => { haptic('light'); setExtraRun(true); setOpenKey('run'); }}><${Icon} name="plus" size=${18} /> Run</button>`}
      ${!showStretch && html`<button class="btn dashed" onClick=${() => { haptic('light'); setExtraStretch(true); setOpenKey('stretch'); }}><${Icon} name="plus" size=${18} /> Stretch</button>`}
    </div>`}
    ${rest && html`<p class="muted" style="text-align:center">Rest day. Recover well.</p>`}
    ${adding && html`<${AddExerciseSheet} date=${date} onClose=${() => setAdding(false)} />`}
  </${Page}>`;
}

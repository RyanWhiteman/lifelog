import { html, useState, useEffect } from '../../vendor/preact-htm.js';
import * as store from '../core/store.js';
import * as day from '../core/day.js';
import * as D from '../domain.js';
import { Icon, Sheet, toast, useTick, fmtW, num, Page, haptic, Segmented } from './common.js';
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

function SetRow({ ex, exId, date, idx, set, prev, rec }) {
  const isBw = ex.kind === 'bodyweight';
  const pre = ex.kind === 'weighted_bw' || isBw ? '+' : '';
  const phW = rec ? fmtW(rec.weight) : prev ? fmtW(prev.weight) : isBw ? '0' : '';
  const phR = rec ? String(rec.reps) : prev ? String(prev.reps) : '';
  const id = D.setId(date, exId, idx);
  const save = (fields) => store.put('set', { exerciseId: exId, idx, ...fields }, { id, date });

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
  const [rangeState, setRange] = useState('3M');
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
    ${!fixedRange && html`<${Segmented} options=${['1M', '3M', '6M', '1Y', 'All']} value=${range} onChange=${setRange} label="Time range" />`}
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

function ExerciseCard({ exId, date, open, onToggle }) {
  const ex = store.data(exId);
  const [tab, setTab] = useState('log');
  const [extra, setExtra] = useState(0);
  if (!ex) return null;
  const sets = D.setsFor(date, exId);
  const last = D.lastSession(exId, date);
  const rec = D.recommend(ex, last);
  const doneCount = sets.filter((s) => s.data.done).length;
  const n = Math.max(Number(ex.sets) || 3, last?.sets.length || 0, sets.length ? Math.max(...sets.map((s) => s.data.idx)) + 1 : 0) + extra;

  if (!open) {
    return html`<button class=${'ex-collapsed' + (doneCount ? ' done' : '')} onClick=${onToggle} aria-expanded="false">
      <div class="grow"><div class="t">${ex.name}</div><div class="small muted">${doneCount ? `${doneCount} set${doneCount > 1 ? 's' : ''} logged` : lastSummary(ex, last).replace('Last ', 'Last ')}</div></div>
      ${rec && !doneCount && html`<span class="small" style="font-weight:700;color:var(--accent-text)">${recLabel(ex, rec)}</span>`}
      ${doneCount > 0 && html`<span class="pill">${doneCount}/${n} ✓</span>`}
      <${Icon} name="down" size=${16} stroke="rgba(235,235,245,0.4)" />
    </button>`;
  }
  const colW = ex.kind === 'weighted_bw' || ex.kind === 'bodyweight' ? '+LB' : 'LB';
  return html`<section class="card hl">
    <div class="between" style="align-items:flex-start">
      <button style="background:none;border:0;padding:0;text-align:left;color:inherit" onClick=${onToggle} aria-expanded="true">
        <h2 style="font-size:17px;font-weight:700">${ex.name}</h2>
        <div class="small muted">${lastSummary(ex, last)}</div>
      </button>
      ${rec ? html`<span class="pill">${recLabel(ex, rec)}</span>` : html`<button class="icon-btn sm" aria-label="Collapse" onClick=${onToggle}><${Icon} name="up" size=${16} /></button>`}
    </div>
    <${Segmented} options=${[{ value: 'log', label: 'Log sets' }, { value: 'progress', label: 'Progress' }]} value=${tab} onChange=${setTab} label="Exercise view" />
    ${tab === 'log'
      ? html`<div class="stack" style="gap:6px">
          <div class="set-grid head-row"><span>SET</span><span>LAST</span><span>${colW}</span><span>REPS</span><span></span></div>
          ${Array.from({ length: n }, (_, i) => html`<${SetRow} key=${i} ex=${ex} exId=${exId} date=${date} idx=${i} set=${sets.find((s) => s.data.idx === i)?.data} prev=${last?.sets[i]} rec=${rec} />`)}
          <div class="row" style="justify-content:center;gap:16px">
            <button class="btn ghost sm" style="border:0" onClick=${() => setExtra(extra + 1)}>+ Add set</button>
            ${extra > 0 && !sets.find((s) => s.data.idx === n - 1) && html`<button class="btn ghost sm" style="border:0;color:var(--muted)" onClick=${() => setExtra(extra - 1)}>− Remove set</button>`}
          </div>
        </div>`
      : html`<${ProgressView} exId=${exId} ex=${ex} />`}
  </section>`;
}

// ======================= Climbing =======================
const LOC_KEY = 'lifelog.lastLocation';

function ClimbCard({ date }) {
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

  return html`<section class="card">
    <div class="row">
      <span class="ico-tile" style="background:rgba(191,90,242,0.2);width:40px;height:40px;border-radius:12px"><${Icon} name="climb" size=${20} stroke="#BF5AF2" /></span>
      <div class="grow"><h2 style="font-size:17px;font-weight:700">Climbing</h2><div class="small muted">Session timer${last ? ` · last ${day.clock(last.data.durationMs)}` : ''}</div></div>
      <span style="font-size:18px;font-weight:800;color:var(--climb);font-variant-numeric:tabular-nums">${day.clock(w.elapsed)}</span>
      <button class="btn sm" style="background:var(--climb);color:#1A0B2A" onClick=${w.running ? w.stop : w.start}>${w.running ? 'Stop' : w.elapsed ? 'Resume' : 'Start'}</button>
    </div>
    <div class="stack" style="gap:6px">
      <span class="tiny-label">Where (saved)</span>
      <div class="chips">
        ${locs.map((l) => html`<button class=${'chip' + (l.id === activeLoc ? ' on' : '')} style=${l.id === activeLoc ? 'background:var(--climb);border-color:var(--climb);color:#1A0B2A' : ''} onClick=${() => pickLoc(l.id)}>${l.data.name}</button>`)}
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
              <button class="tagc" style=${`border:0;background:${c.data.sent ? 'rgba(52,211,153,0.16)' : '#2E2E35'};color:${c.data.sent ? '#8EEBC6' : '#A1A1AA'}`} onClick=${() => { haptic('select'); store.put('climb', { sent: !c.data.sent }, { id: c.id }); }} aria-label="Toggle sent">${c.data.sent ? 'Sent' : 'Not sent'}</button>
              ${loc && html`<span class="tagc" style=${loc.kind === 'board' ? 'background:rgba(192,132,252,0.18);color:#E9D5FF' : 'background:rgba(77,163,255,0.16);color:#9CCBFF'}>${loc.name}</span>`}
            </div>
          </div>
          <button class="icon-btn sm" style="background:transparent" aria-label="Delete climb" onClick=${() => { haptic('warn'); store.remove(c.id); }}><${Icon} name="trash" size=${15} stroke="rgba(235,235,245,0.4)" /></button>
        </div>`;
      })}
      ${form
        ? html`<div class="stack" style="background:var(--card2);border-radius:14px;padding:12px;gap:10px">
            <span class="tiny-label">Grade</span>
            <div class="chips">${Array.from({ length: 13 }, (_, g) => html`<button class=${'chip' + (form.grade === g ? ' on' : '')} style=${'min-width:46px;justify-content:center;' + (form.grade === g ? 'background:var(--climb);border-color:var(--climb);color:#1A0B2A' : '')} onClick=${() => setForm({ ...form, grade: g })}>V${g}</button>`)}</div>
            <div class="between"><span style="font-weight:600">Sent it</span><button class=${'toggle' + (form.sent ? ' on' : '')} role="switch" aria-checked=${form.sent} aria-label="Sent" onClick=${() => setForm({ ...form, sent: !form.sent })}></button></div>
            <input class="input" placeholder="Note (beta, what to work on…)" value=${form.note} onInput=${(e) => setForm({ ...form, note: e.target.value })} aria-label="Climb note" />
            <div class="small muted">At ${store.data(activeLoc)?.name || 'no place picked'}</div>
            <div class="row"><button class="btn ghost" style="flex:1" onClick=${() => setForm(null)}>Cancel</button><button class="btn" style="flex:2;background:var(--climb);color:#1A0B2A" onClick=${saveClimb}>Save climb</button></div>
          </div>`
        : html`<button class="btn dashed" onClick=${() => setForm({ grade: climbs.length ? climbs[climbs.length - 1].data.grade : null, sent: true, note: '' })}>+ Add climb with note</button>`}
    </div>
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

function FingerCard({ date }) {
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
    await store.put('fingerset', { grip, hand, idx, seconds: 10, ...fields }, { id: D.fingerSetId(date, grip, hand, idx), date });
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

  return html`<section class="card">
    <div class="row">
      <span class="ico-tile" style="background:rgba(255,214,10,0.18);width:40px;height:40px;border-radius:12px"><${Icon} name="finger" size=${20} stroke="#FFD60A" /></span>
      <div class="grow"><h2 style="font-size:17px;font-weight:700">Finger training</h2><div class="small muted">20 mm edge · one hand · after climbing</div></div>
      <button class="icon-btn sm" aria-label="Setup notes" onClick=${() => setInfo(true)}><${Icon} name="info" size=${18} /></button>
    </div>
    <${Segmented} tone="finger" label="Grip" value=${g} onChange=${setG} options=${grips.map((name, i) => ({ value: i, label: `${name} · ${sets.filter((s) => s.grip === name && s.done).length}/${perGrip * 2}` }))} />
    <div class="row" style="gap:8px">
      <span class="tiny-label" style="width:64px">Feelers</span>
      ${[['f60', 0.6], ['f80', 0.8]].map(([k, p]) => html`<button class="tagc" style=${`height:30px;padding:0 10px;border-radius:15px;border:0;font-size:12px;background:${feelers[k] ? 'rgba(251,191,36,0.28)' : 'rgba(251,191,36,0.1)'};color:#FDE68A`} onClick=${() => setFeeler(k)}>${Math.round(p * 100)}%${working ? ` · ${fmtW(Math.round(working * p * 2) / 2)} lb` : ''} ${feelers[k] ? '✓' : ''}</button>`)}
    </div>
    <div class="between">
      <span class="small muted">${last ? `Last: ${fmtW(last.weight)} lb${last.feel ? (last.feel === 'solid' ? ', felt solid' : ', felt off') : ''}` : 'No previous session for this grip'}</span>
      ${sugg != null && html`<span class="pill">Today: ${fmtW(sugg)} lb</span>`}
    </div>
    <div class="row" style="gap:8px;font-size:11px;font-weight:700;color:var(--faint)"><span style="width:18px"></span><span style="flex:1">LEFT</span><span style="flex:1">RIGHT</span></div>
    <div class="stack" style="gap:6px">
      ${Array.from({ length: perGrip }, (_, i) => html`<div class="row" style="gap:8px"><span style="width:18px;font-size:13px;font-weight:700;color:var(--muted);text-align:center">${i + 1}</span>${cell('L', i)}${cell('R', i)}</div>`)}
    </div>
    <div class="row">
      <button class=${'btn sm ' + (ff.feel === 'solid' ? '' : 'ghost')} style=${'flex:1;' + (ff.feel === 'solid' ? 'background:var(--finger);color:#1F1600' : '')} onClick=${() => haptic('select') || store.put('fingerday', { feel: ff.feel === 'solid' ? null : 'solid' }, { id: `ff:${date}`, date })}>Felt solid</button>
      <button class=${'btn sm ' + (ff.feel === 'off' ? 'soft' : 'ghost')} style="flex:1" onClick=${() => haptic('select') || store.put('fingerday', { feel: ff.feel === 'off' ? null : 'off' }, { id: `ff:${date}`, date })}>Felt off today</button>
    </div>
    ${info && html`<${FingerInfo} onClose=${() => setInfo(false)} />`}
  </section>`;
}

// ======================= Run =======================
function RunCard({ date, planned }) {
  const w = useWatch(`run:${date}`, date, 'run');
  const r = w.rec;
  const lastRun = store.all('run').filter((x) => x.date < date && (x.data.durationSec || x.data.distance)).sort((a, b) => (a.date < b.date ? 1 : -1))[0];
  const dur = r.durationSec ?? (w.elapsed ? Math.round(w.elapsed / 1000) : '');
  const save = (f) => store.put('run', f, { id: `run:${date}`, date });
  const pace = r.distance && dur ? dur / r.distance : null;
  const logged = Boolean(r.durationSec || r.distance);
  async function stop() {
    await w.stop();
    await save({ durationSec: Math.round(w.elapsed / 1000) });
  }
  return html`<section class="card">
    <div class="row">
      <span class="ico-tile" style="background:rgba(10,132,255,0.2);width:40px;height:40px;border-radius:12px"><${Icon} name="run" size=${20} stroke="#0A84FF" /></span>
      <div class="grow"><h2 style="font-size:17px;font-weight:700">Run${planned ? '' : ' (extra)'}</h2><div class="small muted">${lastRun ? `Last (${day.pretty(lastRun.date)}): ${lastRun.data.durationSec ? day.clock(lastRun.data.durationSec * 1000) : '—'} · ${lastRun.data.distance || '—'} mi · ${lastRun.data.incline ?? 0}%` : 'Its own timer, separate from the workout'}</div></div>
      <div class="stack" style="align-items:flex-end;gap:4px">
        <span style="font-size:18px;font-weight:800;color:var(--run);font-variant-numeric:tabular-nums">${day.clock(w.elapsed)}</span>
        <button class="btn sm" style="height:30px;background:var(--run);color:#08121F" onClick=${w.running ? stop : w.start}>${w.running ? 'Stop' : w.elapsed ? 'Resume' : 'Start'}</button>
      </div>
    </div>
    <div class="grid3">
      <label class="mini"><span class="k">DURATION</span><input style="background:transparent;border:0;font-size:20px;font-weight:800;width:100%;outline:none;padding:0" placeholder="mm:ss" key=${'d' + dur} defaultValue=${dur !== '' ? day.clock(dur * 1000) : ''} onChange=${(e) => save({ durationSec: day.parseClock(e.target.value) })} aria-label="Run duration" /></label>
      <label class="mini"><span class="k">DISTANCE (mi)</span><input inputmode="decimal" style="background:transparent;border:0;font-size:20px;font-weight:800;width:100%;outline:none;padding:0" placeholder="0" key=${'m' + (r.distance ?? '')} defaultValue=${r.distance ?? ''} onChange=${(e) => save({ distance: e.target.value === '' ? null : Number(e.target.value.replace(',', '.')) })} aria-label="Run distance in miles" /></label>
      <label class="mini"><span class="k">INCLINE (%)</span><input inputmode="decimal" style="background:transparent;border:0;font-size:20px;font-weight:800;width:100%;outline:none;padding:0" placeholder="0" key=${'i' + (r.incline ?? '')} defaultValue=${r.incline ?? ''} onChange=${(e) => save({ incline: e.target.value === '' ? null : Number(e.target.value.replace(',', '.')) })} aria-label="Incline percent" /></label>
    </div>
    <span class="small muted">${pace ? `Pace ${day.clock(pace * 1000)} / mi · ` : ''}${logged ? 'Saved' : 'Duration fills in when you stop the run timer'}</span>
  </section>`;
}

// ======================= Workout view =======================
export function WorkoutView({ date, setDate }) {
  const plan = D.scheduleFor(date);
  const session = store.data(`ses:${date}`) || {};
  const running = Boolean(session.startedAt && !session.finishedAt);
  useTick(running);
  const elapsed = session.startedAt ? (session.finishedAt || Date.now()) - session.startedAt : 0;
  const firstOpen = plan.exercises.find((id) => !D.setsFor(date, id).some((s) => s.data.done)) || null;
  const [openId, setOpenId] = useState(undefined);
  const [extraRun, setExtraRun] = useState(false);
  const open = openId === undefined ? firstOpen : openId;
  const rest = D.isRestDay(plan);
  const hasRun = Boolean(store.data(`run:${date}`));
  useEffect(() => setOpenId(undefined), [date]);

  const startW = () => { haptic('medium'); store.put('session', { startedAt: Date.now(), finishedAt: null, plan: plan.name }, { id: `ses:${date}`, date }); };
  const finishW = () => { haptic('success'); store.put('session', { finishedAt: Date.now(), durationMs: Date.now() - session.startedAt }, { id: `ses:${date}`, date }); toast('Workout saved', 'check'); };
  const reopen = () => { haptic('select'); store.put('session', { finishedAt: null }, { id: `ses:${date}`, date }); };
  const doneEx = plan.exercises.filter((id) => D.setsFor(date, id).some((s) => s.data.done)).length;

  return html`<${Page} title=${plan.name} sub=${daySub(date)} right=${html`<${DateNav} date=${date} setDate=${setDate} />`}>
    <${WeekStrip} date=${date} setDate=${setDate} />
    ${!rest && html`<section class="session-card">
      <div class="grow">
        <div class="timer-big num" style=${session.startedAt ? '' : 'color:var(--faint)'}>${day.clock(elapsed)}</div>
        <div class="small muted">${session.finishedAt ? 'Finished' : running ? 'Workout in progress' : 'Workout timer'} · ${doneEx}/${plan.exercises.length} exercises</div>
      </div>
      ${!session.startedAt && html`<button class="btn sm" style="height:40px;border-radius:20px;padding:0 20px" onClick=${startW}>Start</button>`}
      ${running && html`<button class="btn sm" style="height:40px;border-radius:20px;padding:0 18px;background:rgba(255,69,58,0.18);color:#FF8A80" onClick=${finishW}>Finish</button>`}
      ${session.finishedAt && html`<button class="btn sm ghost" style="height:40px;border-radius:20px" onClick=${reopen}>Reopen</button>`}
    </section>`}
    ${plan.climb && html`<${ClimbCard} date=${date} />`}
    ${plan.finger && html`<${FingerCard} date=${date} />`}
    ${plan.exercises.map((id) => html`<${ExerciseCard} key=${id + date} exId=${id} date=${date} open=${open === id} onToggle=${() => { haptic('light'); setOpenId(open === id ? null : id); }} />`)}
    ${(plan.run || hasRun || extraRun) && html`<${RunCard} date=${date} planned=${plan.run} />`}
    ${!plan.run && !hasRun && !extraRun && html`<button class="btn dashed" onClick=${() => setExtraRun(true)}>+ Add a run</button>`}
    ${rest && !plan.run && html`<p class="muted" style="text-align:center">Rest day. Recover well.</p>`}
  </${Page}>`;
}

import { html, useState } from '../../vendor/preact-htm.js';
import * as store from '../core/store.js';
import * as day from '../core/day.js';
import * as D from '../domain.js';
import { Icon, num, fmtW } from './common.js';
import { LineChart, BarChart, Spark, HeatGrid, HBars } from './charts.js';
import { ProgressView } from './workout.js';

const SECTIONS = ['Overview', 'Strength', 'Habits', 'Cardio', 'Climbing', 'Fingers'];
const RANGES = ['1M', '3M', '6M', '1Y', 'All'];

function dates(from, to) {
  const out = [];
  for (let d = from; d <= to; d = day.addDays(d, 1)) out.push(d);
  return out;
}

// Group daily values into weeks (or keep daily for short ranges)
function bucket(from, to, valueFor) {
  const ds = dates(from, to);
  const span = ds.length;
  const size = span <= 35 ? 1 : span <= 200 ? 7 : 30;
  const out = [];
  for (let i = 0; i < ds.length; i += size) {
    const chunk = ds.slice(i, i + size);
    const vals = chunk.map(valueFor).filter((v) => v != null);
    out.push({ date: chunk[0], value: vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null, n: vals.length });
  }
  return { size, buckets: out };
}

function Card({ title, right, children }) {
  return html`<section class="card"><div class="between"><h2 class="muted" style="font-size:14px;font-weight:600">${title}</h2>${right}</div>${children}</section>`;
}

// ======================= Overview =======================
function WeightCard({ from, to, range }) {
  const pts = store.between('weight', from, to).map((r) => ({ date: r.date, value: Number(r.data.lb) })).sort((a, b) => (a.date < b.date ? -1 : 1));
  const avg = D.movingAverage(pts, 7);
  const last = avg[avg.length - 1];
  const change = avg.length > 1 ? last.value - avg[0].value : null;
  const maint = D.maintenance(from, to);
  return html`<${Card} title="Weight · 7-day average" right=${change != null && html`<span class="pill" style=${change > 0 ? 'background:var(--protein-soft);color:var(--protein-text)' : ''}>${change > 0 ? '+' : '−'}${Math.abs(change).toFixed(1)} lb</span>`}>
    <div style="font-size:28px;font-weight:800">${last ? last.value.toFixed(1) : '—'} <span class="muted" style="font-size:14px;font-weight:600">lb</span></div>
    <${LineChart} label="Weight over time" from=${from} to=${to} series=${[{ points: pts, color: '#34D399', line: false, dots: true, r: 2, dotOpacity: 0.45 }, { points: avg, color: '#34D399' }]} />
    <div class="between" style="background:var(--card2);border-radius:14px;padding:10px 12px"><span class="small muted">Estimated maintenance</span><span style="font-weight:800">${maint ? `${num(maint)} kcal/day` : 'Needs ~2 weeks of weight + food'}</span></div>
  </${Card}>`;
}

function NutritionCard({ from, to }) {
  const [nutrient, setNutrient] = useState(null);
  const { buckets, size } = bucket(from, to, (d) => {
    const t = D.dayTotals(d);
    return t.calories ? t : null;
  });
  const days = dates(from, to).map((d) => ({ d, t: D.dayTotals(d) })).filter((x) => x.t.calories);
  const avgC = days.length ? days.reduce((a, b) => a + b.t.calories, 0) / days.length : 0;
  const avgP = days.length ? days.reduce((a, b) => a + (b.t.protein || 0), 0) / days.length : 0;
  const hit = days.filter((x) => (x.t.protein || 0) >= D.proteinGoal(x.d)).length;
  const calBars = buckets.map((b) => {
    const ds = dates(b.date, day.addDays(b.date, size - 1)).filter((d) => d <= to).map(D.dayTotals).filter((t) => t.calories);
    return { label: day.pretty(b.date), value: ds.length ? ds.reduce((a, t) => a + t.calories, 0) / ds.length : 0, p: ds.length ? ds.reduce((a, t) => a + (t.protein || 0), 0) / ds.length : null };
  });
  const goal = D.proteinGoal(to);
  const pMax = Math.max(goal * 1.15, ...calBars.map((b) => b.p || 0)) || 1;
  const nutAvg = (key) => (days.length ? days.reduce((a, b) => a + (b.t[key] || 0), 0) / days.length : 0);
  const sel = D.NUTRIENTS.find((n) => n.key === nutrient);
  return html`<${Card} title=${`Calories & protein · ${size === 1 ? 'daily' : size === 7 ? 'weekly' : 'monthly'} average`}>
    <div class="grid3">
      <div class="stack" style="gap:2px"><span class="small muted">Avg calories</span><span style="font-size:18px;font-weight:800;color:var(--accent-text)">${num(avgC)}</span></div>
      <div class="stack" style="gap:2px"><span class="small muted">Avg protein</span><span style="font-size:18px;font-weight:800;color:var(--protein-text)">${num(avgP)} g</span></div>
      <div class="stack" style="gap:2px"><span class="small muted">Goal days</span><span style="font-size:18px;font-weight:800">${hit} / ${days.length}</span></div>
    </div>
    <${BarChart} label="Calories bars with protein line" bars=${calBars.map((b) => ({ label: b.label, value: b.value }))} lineValues=${calBars.map((b) => b.p)} lineMax=${pMax} goal=${goal} xLabels=${[day.pretty(from), day.pretty(to)]} />
    <div class="legend"><span><i style="background:#2F6F5A"></i>Calories</span><span><i style="background:#FF7A45;height:3px"></i>Protein</span></div>
    <span class="tiny-label">Other nutrients · daily average</span>
    <div class="chips">${D.NUTRIENTS.slice(2).map((n) => html`<button class=${'chip' + (nutrient === n.key ? ' on' : '')} onClick=${() => setNutrient(nutrient === n.key ? null : n.key)}>${n.label} ${num(nutAvg(n.key), n.unit === 'g' ? 1 : 0)}${n.unit}</button>`)}</div>
    ${sel && html`<${LineChart} label=${sel.label + ' per day'} from=${from} to=${to} series=${[{ points: days.map((x) => ({ date: x.d, value: x.t[sel.key] || 0 })), color: '#FFC53D', dots: true, r: 2.5 }]} />`}
  </${Card}>`;
}

function strengthRows(from) {
  return store.all('exercise').map((e) => {
    const hist = D.history(e.id);
    if (!hist.length) return null;
    const pts = hist.map((h) => ({ date: h.date, value: h.e1rm }));
    const inRange = pts.filter((p) => p.date >= from);
    const latest = pts[pts.length - 1].value;
    const change = inRange.length > 1 ? latest - inRange[0].value : 0;
    return { id: e.id, ex: e.data, pts, latest, change, proj: D.projection(pts) };
  }).filter(Boolean).sort((a, b) => b.pts.length - a.pts.length);
}

function Overview({ from, to, range, goStrength }) {
  const rows = strengthRows(from).slice(0, 6);
  const sessions = store.between('session', from, to).filter((s) => s.data.durationMs);
  const avgDur = sessions.length ? sessions.reduce((a, s) => a + s.data.durationMs, 0) / sessions.length : 0;
  let done = 0;
  let total = 0;
  for (const d of dates(from, to)) {
    if (d > day.today()) break;
    for (const h of D.habitsFor(d)) {
      total++;
      if (D.habitStatus(h, d).done) done++;
    }
  }
  return html`
    <${WeightCard} from=${from} to=${to} range=${range} />
    <${NutritionCard} from=${from} to=${to} />
    <${Card} title="Strength · est. 1-rep max" right=${html`<span class="small muted">→ projection</span>`}>
      <div>${rows.map((r) => {
        const pre = r.ex.kind === 'weighted_bw' ? '+' : '';
        const unit = r.ex.kind === 'bodyweight' ? 'reps' : 'lb';
        return html`<button class="lift-row" onClick=${() => goStrength(r.id)}>
          <div class="grow"><div style="font-size:14px;font-weight:700">${r.ex.name}</div><div class="small muted">${pre}${fmtW(D.round(r.latest, 0))} ${unit} · <span style="color:var(--accent-text)">${r.change >= 0 ? '+' : '−'}${fmtW(Math.abs(D.round(r.change, 1)))}</span></div></div>
          <${Spark} values=${r.pts.slice(-10).map((p) => p.value)} />
          <span class="small muted" style="width:64px;text-align:right;font-weight:700">${r.proj ? `${day.MONTHS[day.parse(r.proj.toDate).getMonth()]}: ${pre}${fmtW(D.round(r.proj.to, 0))}` : ''}</span>
        </button>`;
      })}
      ${!rows.length && html`<p class="muted small">Log some sets to see your lifts here.</p>`}</div>
    </${Card}>
    <div class="grid2">
      <section class="card" style="gap:2px;padding:14px"><span class="small muted">Avg workout</span><span style="font-size:22px;font-weight:800">${avgDur ? `${Math.round(avgDur / 60000)} min` : '—'}</span><span class="small muted">${sessions.length} timed sessions</span></section>
      <section class="card" style="gap:2px;padding:14px"><span class="small muted">Habit completion</span><span style="font-size:22px;font-weight:800">${total ? Math.round((done / total) * 100) : 0}%</span><span class="small muted">${done} of ${total} checks</span></section>
    </div>`;
}

// ======================= Strength =======================
function Strength({ from, to, exId, setExId }) {
  const exs = store.all('exercise').sort((a, b) => (a.data.group || '').localeCompare(b.data.group || '') || a.data.name.localeCompare(b.data.name));
  const lastTrained = store.all('set').filter((x) => x.data.done).sort((a, b) => (a.date < b.date ? 1 : -1))[0]?.data.exerciseId;
  const cur = store.get(exId) ? exId : store.get(lastTrained) ? lastTrained : exs[0]?.id;
  // weekly volume (weight × reps) per training day type
  const sets = store.between('set', from, to).filter((s) => s.data.done);
  const { buckets, size } = bucket(from, to, () => 0);
  const vol = buckets.map((b) => {
    const end = day.addDays(b.date, size - 1);
    const v = sets.filter((s) => s.date >= b.date && s.date <= end).reduce((a, s) => a + (Number(s.data.weight) || 0) * (Number(s.data.reps) || 0), 0);
    return { label: day.pretty(b.date), value: v, color: '#2F6F5A' };
  });
  const durs = store.between('session', from, to).filter((s) => s.data.durationMs).map((s) => ({ date: s.date, value: Math.round(s.data.durationMs / 60000) }));
  return html`
    <div class="chips">${exs.map((e) => html`<button class=${'chip' + (e.id === cur ? ' on' : '')} onClick=${() => setExId(e.id)}>${e.data.name}</button>`)}</div>
    ${cur && html`<section class="card"><h2 style="font-size:17px;font-weight:700">${store.data(cur).name}</h2><${ProgressView} key=${cur} exId=${cur} ex=${store.data(cur)} /></section>`}
    <${Card} title=${`Volume · ${size === 1 ? 'per day' : size === 7 ? 'per week' : 'per month'} (lb × reps)`}><${BarChart} label="Training volume" bars=${vol} xLabels=${[day.pretty(from), day.pretty(to)]} /></${Card}>
    <${Card} title="Workout length (minutes)"><${LineChart} label="Workout length" from=${from} to=${to} series=${[{ points: durs, color: '#4DA3FF', dots: true }]} /></${Card}>`;
}

// ======================= Habits =======================
function Habits({ from, to }) {
  const t = day.today();
  const end = to > t ? t : to;
  const habits = store.all('habit').filter((h) => !h.data.archived).sort((a, b) => (a.data.order ?? 0) - (b.data.order ?? 0));
  const byWeekday = Array.from({ length: 7 }, () => ({ done: 0, total: 0 }));
  const cards = habits.map((h) => {
    const cells = new Map();
    let done = 0;
    let total = 0;
    for (const d of dates(from, end)) {
      if (!(h.data.days || []).includes(day.weekday(d))) continue;
      const st = D.habitStatus(h, d);
      cells.set(d, st.done ? 1 : st.progress || 0);
      total++;
      byWeekday[day.weekday(d)].total++;
      if (st.done) {
        done++;
        byWeekday[day.weekday(d)].done++;
      }
    }
    return { h, cells, pct: total ? Math.round((done / total) * 100) : 0, streak: D.streak(h, t) };
  });
  return html`
    <${Card} title="Most consistent weekday">
      <${BarChart} label="Completion by weekday" bars=${byWeekday.map((w, i) => ({ label: day.DAY_SHORT[i], value: w.total ? (w.done / w.total) * 100 : 0, color: '#2F6F5A' }))} valueFmt=${(v) => `${Math.round(v)}%`} height=${110} />
      <div class="grid4" style="grid-template-columns:repeat(7,minmax(0,1fr));text-align:center">${byWeekday.map((w, i) => html`<span class="small muted">${day.DAY_SHORT[i][0]}<br /><b style="color:var(--text)">${w.total ? Math.round((w.done / w.total) * 100) : 0}%</b></span>`)}</div>
    </${Card}>
    ${cards.map((c) => html`<section class="card">
      <div class="row">
        <span class="ico-tile" style=${`background:${c.h.data.color}`}><${Icon} name=${c.h.data.icon} size=${18} stroke="#fff" /></span>
        <div class="grow"><div style="font-weight:700">${c.h.data.name}</div><div class="small muted">${c.pct}% of days · streak ${c.streak}</div></div>
        <span style="font-size:20px;font-weight:800">${c.pct}%</span>
      </div>
      <${HeatGrid} from=${from} to=${end} cells=${c.cells} color=${c.h.data.color} />
    </section>`)}`;
}

// ======================= Cardio =======================
function Cardio({ from, to }) {
  const runs = store.between('run', from, to).filter((r) => r.data.durationSec || r.data.distance).sort((a, b) => (a.date < b.date ? -1 : 1));
  const dist = runs.filter((r) => r.data.distance).map((r) => ({ date: r.date, value: Number(r.data.distance) }));
  const pace = runs.filter((r) => r.data.distance && r.data.durationSec).map((r) => ({ date: r.date, value: r.data.durationSec / 60 / r.data.distance }));
  const inc = runs.filter((r) => r.data.incline != null).map((r) => ({ date: r.date, value: Number(r.data.incline) }));
  const weeks = [];
  for (let d = day.addDays(from, -day.weekday(from)); d <= to; d = day.addDays(d, 7)) {
    const end = day.addDays(d, 6);
    weeks.push({ label: day.pretty(d), value: runs.filter((r) => r.date >= d && r.date <= end).length });
  }
  const [lo, hi] = store.setting('runsPerWeek', [2, 3]);
  const totalMi = dist.reduce((a, b) => a + b.value, 0);
  return html`
    <div class="grid3">
      <div class="mini" style="background:var(--card)"><span class="k">Runs</span><span class="v">${runs.length}</span></div>
      <div class="mini" style="background:var(--card)"><span class="k">Miles</span><span class="v">${num(totalMi, 1)}</span></div>
      <div class="mini" style="background:var(--card)"><span class="k">Best pace</span><span class="v">${pace.length ? day.clock(Math.min(...pace.map((p) => p.value)) * 60000) : '—'}</span></div>
    </div>
    <${Card} title=${`Runs per week · goal ${lo}–${hi}`}><${BarChart} label="Runs per week" bars=${weeks.map((w) => ({ ...w, color: w.value >= lo ? '#2F6F5A' : '#3A3A42' }))} xLabels=${[day.pretty(from), day.pretty(to)]} height=${110} /></${Card}>
    <${Card} title="Distance (mi)"><${LineChart} label="Run distance" from=${from} to=${to} series=${[{ points: dist, color: '#4DA3FF', dots: true }]} /></${Card}>
    <${Card} title="Pace (min / mi, lower is faster)"><${LineChart} label="Run pace" from=${from} to=${to} series=${[{ points: pace, color: '#34D399', dots: true }]} /></${Card}>
    <${Card} title="Incline (%)"><${LineChart} label="Incline" from=${from} to=${to} series=${[{ points: inc, color: '#FFC53D', dots: true }]} /></${Card}>`;
}

// ======================= Climbing =======================
const HIDE_KEY = 'lifelog.climbHidden';
function Climbing({ from, to }) {
  const [hidden, setHidden] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(HIDE_KEY)) || [];
    } catch {
      return [];
    }
  });
  const locs = store.all('location').sort((a, b) => a.data.name.localeCompare(b.data.name));
  const toggle = (id) => {
    const next = hidden.includes(id) ? hidden.filter((x) => x !== id) : [...hidden, id];
    setHidden(next);
    localStorage.setItem(HIDE_KEY, JSON.stringify(next));
  };
  const climbs = store.between('climb', from, to).filter((c) => !hidden.includes(c.data.locationId || 'none'));
  const byDate = new Map();
  for (const c of climbs) {
    if (!byDate.has(c.date)) byDate.set(c.date, []);
    byDate.get(c.date).push(c.data);
  }
  const sessions = [...byDate.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([date, cs]) => ({ date, ...D.climbMetrics(cs) }));
  const all = D.climbMetrics(climbs.map((c) => c.data));
  const boardIds = new Set(locs.filter((l) => l.data.kind === 'board').map((l) => l.id));
  const maxG = Math.max(4, ...climbs.map((c) => Number(c.data.grade) || 0));
  const rows = [];
  for (let g = 0; g <= maxG; g++) {
    const sent = climbs.filter((c) => c.data.sent && Number(c.data.grade) === g);
    const b = sent.filter((c) => boardIds.has(c.data.locationId)).length;
    rows.push({ label: `V${g}`, parts: [b, sent.length - b] });
  }
  const durs = store.between('climbsession', from, to).filter((s) => s.data.durationMs).map((s) => ({ date: s.date, value: Math.round(s.data.durationMs / 60000) }));
  return html`
    <div class="stack" style="gap:6px">
      <span class="tiny-label">Count in totals · tap to toggle</span>
      <div class="chips">
        ${locs.map((l) => {
          const on = !hidden.includes(l.id);
          const board = l.data.kind === 'board';
          return html`<button class="chip" aria-pressed=${on} style=${on ? `border:0;background:${board ? 'rgba(192,132,252,0.22)' : 'rgba(77,163,255,0.2)'};color:${board ? '#E9D5FF' : '#9CCBFF'};font-weight:700` : 'color:#71717A;text-decoration:line-through'} onClick=${() => toggle(l.id)}>${on && html`<${Icon} name="check" size=${12} width=${3.5} />`}${l.data.name}</button>`;
        })}
        ${!locs.length && html`<span class="small muted">Boards and gyms you type in the Workout tab show up here.</span>`}
      </div>
    </div>
    <div class="grid3">
      <div class="mini" style="background:var(--card)"><span class="k">Hardest send</span><span class="v" style="color:var(--climb-text)">${all.peak != null ? 'V' + all.peak : '—'}</span></div>
      <div class="mini" style="background:var(--card)"><span class="k">Sessions</span><span class="v">${sessions.length}</span></div>
      <div class="mini" style="background:var(--card)"><span class="k">Total sends</span><span class="v">${all.sends}</span></div>
    </div>
    <${Card} title="Peak grade per session"><${LineChart} label="Peak grade per session" from=${from} to=${to} prefix="V" series=${[{ points: sessions.filter((s) => s.peak != null).map((s) => ({ date: s.date, value: s.peak })), color: '#C084FC', dots: true, r: 4 }]} /></${Card}>
    <${Card} title="V-points per session" right=${html`<span class="small muted">sum of sent grades</span>`}><${BarChart} label="V-points per session" bars=${sessions.map((s) => ({ label: day.pretty(s.date), value: s.vpoints, color: '#7C4DB0' }))} xLabels=${sessions.length ? [day.pretty(sessions[0].date), day.pretty(sessions[sessions.length - 1].date)] : null} /></${Card}>
    <${Card} title="Sends per grade"><${HBars} rows=${rows} colors=${['#C084FC', '#4DA3FF']} /><div class="legend"><span><i style="background:#C084FC"></i>System board</span><span><i style="background:#4DA3FF"></i>Gym</span></div></${Card}>
    <${Card} title="Session length (minutes)"><${LineChart} label="Climbing session length" from=${from} to=${to} series=${[{ points: durs, color: '#C084FC', dots: true }]} /></${Card}>`;
}

// ======================= Fingers =======================
function Fingers({ from, to }) {
  const grips = store.setting('grips', ['Half crimp', 'Open hand']);
  const colors = ['#FBBF24', '#F472B6', '#34D399', '#4DA3FF'];
  const series = grips.map((g, i) => {
    const byDate = new Map();
    for (const s of store.between('fingerset', from, to)) {
      if (s.data.grip !== g || !s.data.done) continue;
      byDate.set(s.date, Math.max(byDate.get(s.date) || 0, Number(s.data.weight) || 0));
    }
    return { points: [...byDate.entries()].map(([date, value]) => ({ date, value })), color: colors[i % colors.length], dots: true };
  });
  return html`<${Card} title="Working load per grip (lb)">
    <${LineChart} label="Finger training load" from=${from} to=${to} series=${series} />
    <div class="legend">${grips.map((g, i) => html`<span><i style=${`background:${colors[i % colors.length]}`}></i>${g}</span>`)}</div>
  </${Card}>`;
}

// ======================= Stats view =======================
export function StatsView() {
  const [section, setSection] = useState('Overview');
  const [range, setRange] = useState('3M');
  const [exId, setExId] = useState(null);
  const to = day.today();
  const from = D.rangeStart(range, to);
  return html`<div class="view">
    <div class="head"><h1>Stats</h1><span class="small muted">${day.pretty(from)} – ${day.pretty(to)}</span></div>
    <div class="chips scroll">${SECTIONS.map((s) => html`<button class=${'chip' + (s === section ? ' on' : '')} onClick=${() => setSection(s)}>${s}</button>`)}</div>
    <div class="seg" style="grid-template-columns:repeat(5,minmax(0,1fr))">${RANGES.map((r) => html`<button class=${r === range ? 'on' : ''} onClick=${() => setRange(r)}>${r}</button>`)}</div>
    ${section === 'Overview' && html`<${Overview} from=${from} to=${to} range=${range} goStrength=${(id) => { setExId(id); setSection('Strength'); }} />`}
    ${section === 'Strength' && html`<${Strength} from=${from} to=${to} exId=${exId} setExId=${setExId} />`}
    ${section === 'Habits' && html`<${Habits} from=${from} to=${to} />`}
    ${section === 'Cardio' && html`<${Cardio} from=${from} to=${to} />`}
    ${section === 'Climbing' && html`<${Climbing} from=${from} to=${to} />`}
    ${section === 'Fingers' && html`<${Fingers} from=${from} to=${to} />`}
  </div>`;
}

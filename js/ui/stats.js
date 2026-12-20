// Stats: a top-line overview where every card drills down (Strength › Pull › Back › an exercise).
import { html, useState } from '../../vendor/preact-htm.js';
import * as store from '../core/store.js';
import * as day from '../core/day.js';
import * as D from '../domain.js';
import { Icon, num, fmtW, Page, BackButton, Segmented, Ring, Delta, haptic, habitColor } from './common.js';
import { LineChart, BarChart, Spark, HeatGrid, HBars } from './charts.js';
import { ProgressView, MuscleList } from './workout.js';
import { musclesFor, MUSCLES } from '../muscles.js';

const RANGES = ['1M', '3M', '6M', '1Y', 'All'];
const GREEN = '#30D158';

function dates(from, to) {
  const out = [];
  for (let d = from; d <= to; d = day.addDays(d, 1)) out.push(d);
  return out;
}

function bucketSize(from, to) {
  const span = day.daysBetween(from, to) + 1;
  return span <= 35 ? 1 : span <= 200 ? 7 : 30;
}

const pct = (v, dp = 1) => (v == null ? '—' : `${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(dp).replace(/\.0$/, '')}%`);
const idsOf = (recs) => recs.map((r) => r.id);
const allIds = () => idsOf(store.all('exercise'));
const regionIds = (key) => idsOf(D.exercisesIn((e) => D.regionOf(e) === key));
const splitIds = (key) => idsOf(D.exercisesIn((e, id) => D.splitOf(e, id) === key));
const upperIds = () => idsOf(D.exercisesIn((e) => D.UPPER.includes(D.regionOf(e))));
const lowerIds = () => regionIds('legs');

// ---------- building blocks ----------
function Kicker({ icon, color, children, chev = true }) {
  return html`<div class="between"><span class="card-kicker" style=${`color:${color}`}><${Icon} name=${icon} size=${16} stroke=${color} width=${2.3} />${children}</span>${chev && html`<span class="chev"><${Icon} name="right" size=${16} width=${2.4} /></span>`}</div>`;
}

function Tile({ icon, color, title, value, unit, sub, spark, onClick }) {
  return html`<button class="card tap" style="gap:6px;padding:14px" onClick=${onClick}>
    <${Kicker} icon=${icon} color=${color}>${title}</${Kicker}>
    <div class="big-num num" style="font-size:26px;margin-top:4px">${value}${unit && html`<small> ${unit}</small>`}</div>
    <div class="small muted" style="min-height:17px">${sub}</div>
    ${spark && html`<div style="margin-top:2px">${spark}</div>`}
  </button>`;
}

function Card({ title, right, children }) {
  return html`<section class="card"><div class="between"><h2 class="muted" style="font-size:15px;font-weight:600">${title}</h2>${right}</div>${children}</section>`;
}

function GroupRow({ color, title, sub, right, onClick, icon }) {
  return html`<button class="group-row" onClick=${onClick}>
    ${icon ? html`<span class="ico-tile" style=${`background:${color}`}><${Icon} name=${icon} size=${16} stroke="#fff" width=${2.2} /></span>` : html`<span class="ico-tile" style=${`background:${color}22`}><span style=${`width:10px;height:10px;border-radius:5px;background:${color}`}></span></span>`}
    <span class="grow"><span class="t" style="display:block">${title}</span>${sub && html`<span class="small muted">${sub}</span>`}</span>
    ${right}
    <span class="chev"><${Icon} name="right" size=${15} width=${2.4} /></span>
  </button>`;
}

function indexSeriesChart({ idx, color = GREEN, from, to, proj, height = 150 }) {
  const series = [{ points: idx.points, color, area: true, endDot: true }];
  if (proj) series.push({ points: [{ date: proj.fromDate, value: proj.from }, { date: proj.toDate, value: proj.to }], color, dash: '5 5', width: 2, opacity: 0.75 });
  return html`<${LineChart} label="Strength index" from=${from} to=${proj ? proj.toDate : to} refLine=${100} series=${series} height=${height} empty="Log a few workouts to see your strength trend" />`;
}

// ======================= Home (top line) =======================
function StrengthHero({ from, to, push }) {
  const overall = D.strengthIndex(allIds(), from, to);
  const regions = D.REGIONS.map((r) => ({ ...r, idx: D.strengthIndex(regionIds(r.key), from, to) })).filter((r) => r.idx.points.length);
  return html`<section class="card" style="gap:10px">
    <button class="card tap" style="padding:0;background:transparent;gap:8px" onClick=${() => push({ page: 'strength' })}>
      <${Kicker} icon="trend" color=${GREEN}>Strength</${Kicker}>
      <div class="row" style="align-items:flex-end;justify-content:space-between">
        <div><div class="big-num num">${pct(overall.change)}</div><div class="small muted">Overall · baseline ${day.pretty(from)} = 100</div></div>
        <span class="small muted" style="text-align:right">${overall.exercises.length} lifts</span>
      </div>
      ${indexSeriesChart({ idx: overall, from, to, height: 120 })}
    </button>
    ${regions.length > 0 && html`<div class="region-grid">${regions.map((r) => html`<button class="region-pill" onClick=${() => push({ page: 'group', kind: 'region', key: r.key })}>
      <span class="k"><i style=${`background:${r.color}`}></i>${r.label}</span>
      <span class="v num" style=${`color:${r.idx.change >= 0 ? 'var(--text)' : '#FF8A80'}`}>${pct(r.idx.change, 0)}</span>
    </button>`)}</div>`}
  </section>`;
}

function Home({ from, to, push }) {
  const t = day.today();
  // body
  const w = store.between('weight', from, to).map((r) => ({ date: r.date, value: Number(r.data.lb) })).sort((a, b) => (a.date < b.date ? -1 : 1));
  const wAvg = D.movingAverage(w, 7);
  const wNow = wAvg[wAvg.length - 1]?.value;
  const wChange = wAvg.length > 1 ? wNow - wAvg[0].value : null;
  // nutrition
  const days = dates(from, to).map((d) => ({ d, t: D.dayTotals(d) })).filter((x) => x.t.calories);
  const avgC = days.length ? days.reduce((a, b) => a + b.t.calories, 0) / days.length : 0;
  const avgP = days.length ? days.reduce((a, b) => a + (b.t.protein || 0), 0) / days.length : 0;
  const hit = days.filter((x) => (x.t.protein || 0) >= D.proteinGoal(x.d)).length;
  // habits
  let hd = 0;
  let ht = 0;
  const per = new Map();
  for (const d of dates(from, to > t ? t : to)) {
    for (const h of D.habitsFor(d)) {
      const ok = D.habitStatus(h, d).done;
      ht++;
      if (ok) hd++;
      const p = per.get(h.id) || { h, d: 0, t: 0 };
      p.t++;
      if (ok) p.d++;
      per.set(h.id, p);
    }
  }
  const topHabits = [...per.values()].sort((a, b) => b.d / b.t - a.d / a.t).slice(0, 3);
  // training
  const sessions = store.between('session', from, to).filter((s) => s.data.durationMs);
  const weeks = Math.max(1, (day.daysBetween(from, to) + 1) / 7);
  const trainDays = new Set(store.between('set', from, to).filter((s) => s.data.done).map((s) => s.date)).size;
  const avgDur = sessions.length ? sessions.reduce((a, s) => a + s.data.durationMs, 0) / sessions.length / 60000 : 0;
  // climbing
  const climbs = store.between('climb', from, to);
  const cm = D.climbMetrics(climbs.map((c) => c.data));
  const vByDate = new Map();
  for (const c of climbs) if (c.data.sent) vByDate.set(c.date, (vByDate.get(c.date) || 0) + (Number(c.data.grade) || 0));
  const vSeries = [...vByDate.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map((x) => x[1]);
  // cardio
  const runs = store.between('run', from, to).filter((r) => r.data.durationSec || r.data.distance);
  const miles = runs.reduce((a, r) => a + (Number(r.data.distance) || 0), 0);
  // fingers
  const grips = store.setting('grips', ['Half crimp', 'Open hand']);
  const fs = store.between('fingerset', from, to).filter((s) => s.data.done && s.data.grip === grips[0]);
  const fByDate = new Map();
  for (const s of fs) fByDate.set(s.date, Math.max(fByDate.get(s.date) || 0, Number(s.data.weight) || 0));
  const fSeries = [...fByDate.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map((x) => x[1]);
  const fChange = fSeries.length > 1 ? fSeries[fSeries.length - 1] - fSeries[0] : null;

  return html`
    <${StrengthHero} from=${from} to=${to} push=${push} />
    <div class="grid2">
      <${Tile} icon="scale" color="#64D2FF" title="Body" value=${wNow ? wNow.toFixed(1) : '—'} unit="lb" sub=${wChange != null ? `${wChange > 0 ? '+' : '−'}${Math.abs(wChange).toFixed(1)} lb · 7-day avg` : 'Log your weight'} spark=${html`<${Spark} values=${wAvg.slice(-30).map((p) => p.value)} color="#64D2FF" width=${140} height=${28} />`} onClick=${() => push({ page: 'body' })} />
      <${Tile} icon="flame" color="#FF9F0A" title="Nutrition" value=${days.length ? num(avgC) : '—'} unit="kcal" sub=${days.length ? `${num(avgP)} g protein · ${Math.round((hit / days.length) * 100)}% goal days` : 'Log some food'} onClick=${() => push({ page: 'nutrition' })} />
    </div>
    <button class="card tap" onClick=${() => push({ page: 'habits' })}>
      <${Kicker} icon="check" color=${GREEN}>Habits</${Kicker}>
      <div class="row" style="gap:16px">
        <${Ring} value=${ht ? hd / ht : 0} size=${84} width=${10}><span class="num" style="font-size:20px;font-weight:700">${ht ? Math.round((hd / ht) * 100) : 0}%</span></${Ring}>
        <div class="stack grow" style="gap:9px">
          ${topHabits.map((p) => html`<div><div class="between small"><span style="font-weight:600">${p.h.data.name}</span><span class="muted num">${Math.round((p.d / p.t) * 100)}%</span></div><div class="meter" style="margin-top:4px"><i style=${`width:${(p.d / p.t) * 100}%;background:${habitColor(p.h.data.color)}`}></i></div></div>`)}
          ${!topHabits.length && html`<span class="small muted">No habit data yet</span>`}
        </div>
      </div>
    </button>
    <div class="grid2">
      <${Tile} icon="workout" color="#BF5AF2" title="Training" value=${(trainDays / weeks).toFixed(1)} unit="/ wk" sub=${avgDur ? `${Math.round(avgDur)} min average` : `${trainDays} training days`} onClick=${() => push({ page: 'training' })} />
      <${Tile} icon="climb" color="#BF5AF2" title="Climbing" value=${cm.peak != null ? `V${cm.peak}` : '—'} unit="best" sub=${`${vByDate.size} sessions · ${cm.sends} sends`} spark=${vSeries.length > 1 && html`<${Spark} values=${vSeries.slice(-20)} color="#BF5AF2" width=${140} height=${28} />`} onClick=${() => push({ page: 'climbing' })} />
      <${Tile} icon="run" color="#0A84FF" title="Cardio" value=${num(miles, 1)} unit="mi" sub=${`${runs.length} runs · ${(runs.length / weeks).toFixed(1)} / wk`} onClick=${() => push({ page: 'cardio' })} />
      <${Tile} icon="finger" color="#FFD60A" title="Fingers" value=${fSeries.length ? fmtW(fSeries[fSeries.length - 1]) : '—'} unit="lb" sub=${fChange != null ? `${fChange >= 0 ? '+' : '−'}${fmtW(Math.abs(fChange))} lb ${grips[0].toLowerCase()}` : 'No hangs logged'} spark=${fSeries.length > 1 && html`<${Spark} values=${fSeries.slice(-20)} color="#FFD60A" width=${140} height=${28} />`} onClick=${() => push({ page: 'fingers' })} />
    </div>`;
}

// ======================= Strength =======================
function Strength({ from, to, push }) {
  const [view, setView] = useState('muscle');
  const [hidden, setHidden] = useState([]);
  const groups = (view === 'muscle' ? D.REGIONS.map((r) => ({ ...r, kind: 'region', ids: regionIds(r.key) })) : D.SPLITS.map((s) => ({ ...s, kind: 'split', ids: splitIds(s.key) })))
    .map((g) => ({ ...g, idx: D.strengthIndex(g.ids, from, to) }))
    .filter((g) => g.ids.length);
  const upper = D.strengthIndex(upperIds(), from, to);
  const lower = D.strengthIndex(lowerIds(), from, to);
  const overall = D.strengthIndex(allIds(), from, to);
  const shown = groups.filter((g) => g.idx.points.length && !hidden.includes(g.key));
  const toggle = (k) => { haptic('select'); setHidden(hidden.includes(k) ? hidden.filter((x) => x !== k) : [...hidden, k]); };
  return html`
    <div class="grid3">
      ${[['Overall', overall, GREEN, null], ['Upper body', upper, '#0A84FF', 'upper'], ['Lower body', lower, '#30D158', 'lower']].map(([label, idx, color]) => html`<div class="mini" style="background:var(--card);padding:12px">
        <span class="k">${label}</span><span class="v num" style=${`font-size:20px;color:${idx.change == null ? 'var(--faint)' : idx.change >= 0 ? color : '#FF8A80'}`}>${pct(idx.change)}</span>
      </div>`)}
    </div>
    <${Segmented} options=${[{ value: 'muscle', label: 'Muscle groups' }, { value: 'split', label: 'Push / Pull / Legs' }]} value=${view} onChange=${(v) => { setView(v); setHidden([]); }} label="Group by" />
    <section class="card">
      <div class="between"><h2 class="muted" style="font-size:15px;font-weight:600">Strength index</h2><span class="small faint">start = 100</span></div>
      <${LineChart} label="Strength index by group" from=${from} to=${to} refLine=${100} series=${shown.map((g) => ({ points: g.idx.points, color: g.color, width: 2.2 }))} height=${170} empty="Log a few workouts to see trends" />
      <div class="chips">${groups.filter((g) => g.idx.points.length).map((g) => html`<button class=${'legend-btn' + (hidden.includes(g.key) ? ' off' : '')} aria-pressed=${!hidden.includes(g.key)} onClick=${() => toggle(g.key)}><i style=${`background:${g.color}`}></i>${g.label}</button>`)}</div>
    </section>
    <div class="group">
      ${groups.map((g) => html`<${GroupRow} color=${g.color} title=${g.label} sub=${`${g.ids.length} exercise${g.ids.length === 1 ? '' : 's'}`} onClick=${() => push({ page: 'group', kind: g.kind, key: g.key })}
        right=${html`<${Spark} values=${g.idx.points.slice(-16).map((p) => p.value)} color=${g.color} width=${64} height=${26} /><span style="width:58px;text-align:right"><${Delta} value=${g.idx.change} /></span>`} />`)}
    </div>
    <div class="group">
      <${GroupRow} icon="clock" color="#BF5AF2" title="Training load" sub="Volume, workout length, sessions" onClick=${() => push({ page: 'training' })} />
      <${GroupRow} icon="person" color="#FF375F" title="Individual muscles" sub="Weekly sets for each muscle" onClick=${() => push({ page: 'muscles' })} />
    </div>
    <p class="group-foot">Each exercise starts at 100 at the beginning of the range, using your best estimated 1-rep max (body weight included for pull-ups and dips). Groups average their exercises, so heavy and light lifts count equally.</p>`;
}

function GroupPage({ kind, gkey, from, to, push }) {
  const def = (kind === 'region' ? D.REGIONS : D.SPLITS).find((g) => g.key === gkey) || { label: gkey, color: GREEN };
  const ids = kind === 'region' ? regionIds(gkey) : splitIds(gkey);
  const idx = D.strengthIndex(ids, from, to);
  const proj = D.projection(idx.points.map((p) => ({ date: p.date, value: p.value })), 8);
  const exs = ids.map((id) => ({ id, ex: store.data(id), st: idx.exercises.find((e) => e.id === id) })).sort((a, b) => (b.st?.change ?? -999) - (a.st?.change ?? -999));
  // related groups: muscles inside a split, or splits that train a muscle
  const related = kind === 'split'
    ? D.REGIONS.filter((r) => ids.some((id) => D.regionOf(store.data(id)) === r.key)).map((r) => ({ ...r, kind: 'region', idx: D.strengthIndex(ids.filter((id) => D.regionOf(store.data(id)) === r.key), from, to) }))
    : D.SPLITS.filter((s) => ids.some((id) => D.splitOf(store.data(id), id) === s.key)).map((s) => ({ ...s, kind: 'split', idx: D.strengthIndex(splitIds(s.key), from, to) }));
  return html`
    <section class="card">
      <div class="row" style="align-items:flex-end;justify-content:space-between">
        <div><div class="big-num num" style=${`color:${def.color}`}>${pct(idx.change)}</div><div class="small muted">vs ${day.pretty(from)} · ${idx.exercises.length} of ${ids.length} exercises logged</div></div>
        ${proj && html`<div style="text-align:right"><div class="small muted">In 8 weeks</div><div class="num" style="font-weight:700;font-size:17px">${pct(proj.to - 100)}</div></div>`}
      </div>
      ${indexSeriesChart({ idx, color: def.color, from, to, proj })}
    </section>
    ${related.length > 0 && html`<div class="stack" style="gap:6px">
      <span class="tiny-label" style="padding-left:4px">${kind === 'split' ? 'Muscles worked' : 'Trained on'}</span>
      <div class="chips">${related.map((r) => html`<button class="chip" onClick=${() => push({ page: 'group', kind: r.kind, key: r.key })}><span style=${`width:8px;height:8px;border-radius:4px;background:${r.color}`}></span>${r.label} <span class="muted num">${pct(r.idx.change, 0)}</span></button>`)}</div>
    </div>`}
    <div class="stack" style="gap:6px">
      <span class="tiny-label" style="padding-left:4px">Exercises</span>
      <div class="group">${exs.map(({ id, ex, st }) => {
        const series = D.strengthSeries(id).filter((p) => p.date >= from && p.date <= to);
        const unit = ex.kind === 'bodyweight' ? 'reps' : 'lb';
        return html`<${GroupRow} color=${def.color} title=${ex.name} sub=${st ? `${fmtW(D.round(st.current, 0))} ${unit} max · ${st.sessions}×` : 'Not logged in this range'} onClick=${() => push({ page: 'exercise', id })}
          right=${html`<${Spark} values=${series.map((p) => p.value)} color=${def.color} width=${48} height=${24} /><span style="width:62px;text-align:right"><${Delta} value=${st?.change ?? null} dp=${0} /></span>`} />`;
      })}</div>
    </div>`;
}

function ExercisePage({ id, from, to, range, push }) {
  const ex = store.data(id);
  if (!ex) return html`<p class="muted">This exercise was deleted.</p>`;
  const region = D.REGIONS.find((r) => r.key === D.regionOf(ex));
  const split = D.SPLITS.find((s) => s.key === D.splitOf(ex, id));
  const pb = D.personalBest(id);
  const next = D.recommend(ex, D.lastSession(id, day.addDays(day.today(), 1)));
  const pre = ex.kind === 'weighted_bw' || ex.kind === 'bodyweight' ? '+' : '';
  return html`
    <div class="chips">
      ${region && html`<button class="chip" onClick=${() => push({ page: 'group', kind: 'region', key: region.key })}><span style=${`width:8px;height:8px;border-radius:4px;background:${region.color}`}></span>${region.label}</button>`}
      ${split && html`<button class="chip" onClick=${() => push({ page: 'group', kind: 'split', key: split.key })}><span style=${`width:8px;height:8px;border-radius:4px;background:${split.color}`}></span>${split.label} day</button>`}
    </div>
    ${pb && html`<div class="grid3">
      <div class="mini" style="background:var(--card);padding:12px"><span class="k">Best est. max</span><span class="v num">${ex.kind === 'bodyweight' ? `${fmtW(D.round(pb.e1rm, 0))}` : `${pre}${fmtW(D.round(pb.e1rm, 0))}`}</span><span class="small faint">${day.pretty(pb.date)}</span></div>
      <div class="mini" style="background:var(--card);padding:12px"><span class="k">Heaviest set</span><span class="v num">${pb.heavy ? `${pre}${fmtW(pb.heavy.weight)}×${pb.heavy.reps}` : '—'}</span><span class="small faint">${pb.heavy ? day.pretty(pb.heavy.date) : ''}</span></div>
      <div class="mini" style="background:var(--card);padding:12px"><span class="k">Sessions</span><span class="v num">${pb.sessions}</span><span class="small faint">all time</span></div>
    </div>`}
    ${next && html`<div class="banner" style="background:rgba(48,209,88,0.12);color:#A6F0BD"><${Icon} name="bolt" size=${18} stroke="#30D158" /><span>Next session: <b>${next.sets} × ${next.reps}${ex.kind === 'bodyweight' && !next.weight ? '' : ` @ ${pre}${fmtW(next.weight)} lb`}</b>${next.up ? ' (weight up)' : ''}</span></div>`}
    <section class="card"><${ProgressView} key=${id + range} exId=${id} ex=${ex} fixedRange=${range} /></section>
    <${MusclesToggle} ex=${ex} region=${region || D.REGIONS[0]} />`;
}

function MusclesToggle({ ex, region }) {
  const [open, setOpen] = useState(false);
  return html`<div class="stack" style="gap:8px">
    <button class="btn ghost sm" onClick=${() => { haptic('select'); setOpen(!open); }}>${open ? 'Hide muscles worked' : 'Show muscles worked'}</button>
    ${open && html`<section class="card"><${MuscleList} muscles=${musclesFor(ex)} region=${region} /></section>`}
  </div>`;
}

// ======================= Individual muscles (only when you open it) =======================
// Sets per week for each muscle: a set counts fully for the muscles an exercise mainly works and
// half for the ones it also works. Exercises not researched yet are listed separately.
function MusclesPage({ from, to, push }) {
  const weeks = Math.max(1, (day.daysBetween(from, to) + 1) / 7);
  const tally = {};
  const unknown = new Map();
  for (const r of store.between('set', from, to)) {
    if (!r.data.done) continue;
    const ex = store.data(r.data.exerciseId);
    if (!ex) continue;
    const m = musclesFor(ex);
    if (!m) {
      unknown.set(r.data.exerciseId, (unknown.get(r.data.exerciseId) || 0) + 1);
      continue;
    }
    for (const k of m.primary || []) tally[k] = (tally[k] || 0) + 1;
    for (const k of m.secondary || []) tally[k] = (tally[k] || 0) + 0.5;
  }
  const groups = D.REGIONS.map((g) => ({
    ...g,
    rows: Object.entries(MUSCLES).filter(([, v]) => v.region === g.key).map(([k, v]) => ({ k, label: v.label, detail: v.detail, perWeek: (tally[k] || 0) / weeks })).filter((r) => r.perWeek > 0).sort((a, b) => b.perWeek - a.perWeek),
  })).filter((g) => g.rows.length);
  const max = Math.max(1, ...groups.flatMap((g) => g.rows.map((r) => r.perWeek)));
  return html`
    ${!groups.length && html`<p class="muted" style="text-align:center">Log some sets and they show up here, split by muscle.</p>`}
    ${groups.map((g) => html`<div class="stack" style="gap:6px">
      <span class="tiny-label" style="padding-left:4px;display:flex;align-items:center;gap:6px"><span style=${`width:8px;height:8px;border-radius:4px;background:${g.color}`}></span>${g.label}</span>
      <section class="card" style="gap:10px">${g.rows.map((r) => html`<div class="stack" style="gap:4px">
        <div class="between"><span style="font-weight:600">${r.label}</span><span class="num small muted">${fmtW(D.round(r.perWeek, 1))} sets/wk</span></div>
        <div class="meter" style="height:6px"><i style=${`width:${(r.perWeek / max) * 100}%;background:${g.color}`}></i></div>
      </div>`)}</section>
    </div>`)}
    ${unknown.size > 0 && html`<div class="stack" style="gap:6px">
      <span class="tiny-label" style="padding-left:4px">Not researched yet</span>
      <div class="group">${[...unknown.entries()].map(([id, n]) => {
        const ex = store.data(id);
        const reg = D.REGIONS.find((r) => r.key === D.regionOf(ex));
        return html`<${GroupRow} color=${reg?.color || GREEN} title=${ex.name} sub=${`${n} sets · counted as ${reg?.label.toLowerCase()} for now`} onClick=${() => push({ page: 'exercise', id })} />`;
      })}</div>
    </div>`}
    <p class="group-foot">A set counts fully for the muscles an exercise mainly works and half for the muscles it also works. Averaged per week over the range.</p>`;
}

// ======================= Body & nutrition =======================
function BodyPage({ from, to }) {
  const pts = store.between('weight', from, to).map((r) => ({ date: r.date, value: Number(r.data.lb) })).sort((a, b) => (a.date < b.date ? -1 : 1));
  const avg = D.movingAverage(pts, 7);
  const last = avg[avg.length - 1];
  const change = avg.length > 1 ? last.value - avg[0].value : null;
  const span = avg.length > 1 ? day.daysBetween(avg[0].date, last.date) : 0;
  const perWeek = span >= 7 ? (change / span) * 7 : null;
  const maint = D.maintenance(from, to);
  return html`
    <section class="card">
      <div class="row" style="align-items:flex-end;justify-content:space-between">
        <div><div class="big-num num">${last ? last.value.toFixed(1) : '—'}<small> lb</small></div><div class="small muted">7-day average</div></div>
        <${Delta} value=${change} unit=" lb" invert=${true} />
      </div>
      <${LineChart} label="Weight" from=${from} to=${to} height=${170} series=${[{ points: pts, color: '#64D2FF', line: false, dots: true, r: 2.2, dotOpacity: 0.45 }, { points: avg, color: '#64D2FF', area: true, endDot: true }]} />
    </section>
    <div class="grid2">
      <div class="mini" style="background:var(--card);padding:14px"><span class="k">Rate</span><span class="v num">${perWeek != null ? `${perWeek > 0 ? '+' : '−'}${Math.abs(perWeek).toFixed(2)}` : '—'}</span><span class="small faint">lb per week</span></div>
      <div class="mini" style="background:var(--card);padding:14px"><span class="k">Estimated maintenance</span><span class="v num">${maint ? num(maint) : '—'}</span><span class="small faint">${maint ? 'kcal per day' : 'needs ~2 weeks of data'}</span></div>
    </div>
    <p class="group-foot">Maintenance compares what you ate with how your 7-day average weight moved (about 3,500 kcal per pound).</p>`;
}

function NutritionPage({ from, to }) {
  const [nutrient, setNutrient] = useState(null);
  const size = bucketSize(from, to);
  const days = dates(from, to).map((d) => ({ d, t: D.dayTotals(d) })).filter((x) => x.t.calories);
  const avg = (k) => (days.length ? days.reduce((a, b) => a + (b.t[k] || 0), 0) / days.length : 0);
  const hit = days.filter((x) => (x.t.protein || 0) >= D.proteinGoal(x.d)).length;
  const bars = [];
  for (let i = 0, ds = dates(from, to); i < ds.length; i += size) {
    const chunk = ds.slice(i, i + size).map(D.dayTotals).filter((x) => x.calories);
    bars.push({ label: day.pretty(ds[i]), value: chunk.length ? chunk.reduce((a, x) => a + x.calories, 0) / chunk.length : 0, p: chunk.length ? chunk.reduce((a, x) => a + (x.protein || 0), 0) / chunk.length : null, color: '#30D15899' });
  }
  const goal = D.proteinGoal(to);
  const pMax = Math.max(goal * 1.15, ...bars.map((b) => b.p || 0)) || 1;
  const kP = avg('protein') * 4;
  const kC = avg('carbs') * 4;
  const kF = avg('fat') * 9;
  const kT = kP + kC + kF || 1;
  const sel = D.NUTRIENTS.find((n) => n.key === nutrient);
  return html`
    <div class="grid3">
      <div class="mini" style="background:var(--card);padding:12px"><span class="k">Calories</span><span class="v num" style="color:#7EE2A0">${num(avg('calories'))}</span><span class="small faint">avg / day</span></div>
      <div class="mini" style="background:var(--card);padding:12px"><span class="k">Protein</span><span class="v num" style="color:var(--protein-text)">${num(avg('protein'))} g</span><span class="small faint">avg / day</span></div>
      <div class="mini" style="background:var(--card);padding:12px"><span class="k">Goal days</span><span class="v num">${hit}/${days.length}</span><span class="small faint">hit protein</span></div>
    </div>
    <${Card} title=${`Calories & protein · ${size === 1 ? 'daily' : size === 7 ? 'weekly' : 'monthly'}`}>
      <${BarChart} label="Calories with protein line" bars=${bars} lineValues=${bars.map((b) => b.p)} lineMax=${pMax} goal=${goal} xLabels=${[day.pretty(from), day.pretty(to)]} />
      <div class="legend"><span><i style="background:#30D158"></i>Calories</span><span><i style="background:#FF9F0A"></i>Protein</span></div>
    </${Card}>
    <${Card} title="Where calories come from">
      <div style="display:flex;height:14px;border-radius:7px;overflow:hidden;gap:2px">
        <span style=${`width:${(kP / kT) * 100}%;background:#FF9F0A`}></span><span style=${`width:${(kC / kT) * 100}%;background:#0A84FF`}></span><span style=${`width:${(kF / kT) * 100}%;background:#FFD60A`}></span>
      </div>
      <div class="legend"><span><i style="background:#FF9F0A"></i>Protein ${Math.round((kP / kT) * 100)}%</span><span><i style="background:#0A84FF"></i>Carbs ${Math.round((kC / kT) * 100)}%</span><span><i style="background:#FFD60A"></i>Fat ${Math.round((kF / kT) * 100)}%</span></div>
    </${Card}>
    <${Card} title="Other nutrients · daily average">
      <div class="chips">${D.NUTRIENTS.slice(4).map((n) => html`<button class=${'chip' + (nutrient === n.key ? ' on' : '')} onClick=${() => { haptic('select'); setNutrient(nutrient === n.key ? null : n.key); }}>${n.label} <span class=${nutrient === n.key ? '' : 'muted'}>${num(avg(n.key), n.unit === 'g' ? 1 : 0)} ${n.unit}</span></button>`)}</div>
      ${sel && html`<${LineChart} label=${sel.label + ' per day'} from=${from} to=${to} series=${[{ points: days.map((x) => ({ date: x.d, value: x.t[sel.key] || 0 })), color: '#FFD60A', dots: true, r: 2.5, area: true }]} />`}
    </${Card}>`;
}

// ======================= Habits =======================
function habitStats(h, from, to) {
  const cells = new Map();
  let done = 0;
  let total = 0;
  let run = 0;
  let best = 0;
  for (const d of dates(from, to)) {
    if (!(h.data.days || []).includes(day.weekday(d)) || !D.habitsFor(d).some((x) => x.id === h.id)) continue;
    const st = D.habitStatus(h, d);
    cells.set(d, st.done ? 1 : st.progress || 0);
    total++;
    if (st.done) {
      done++;
      run++;
      best = Math.max(best, run);
    } else if (d !== to) run = 0;
  }
  return { cells, done, total, pct: total ? done / total : 0, best };
}

function HabitsPage({ from, to, push }) {
  const t = day.today();
  const end = to > t ? t : to;
  const habits = store.all('habit').filter((h) => !h.data.archived).sort((a, b) => (a.data.order ?? 0) - (b.data.order ?? 0));
  const byWeekday = Array.from({ length: 7 }, () => ({ done: 0, total: 0 }));
  const size = bucketSize(from, end) === 1 ? 1 : 7;
  const weekly = new Map();
  for (const d of dates(from, end)) {
    const key = size === 1 ? d : day.addDays(d, -day.weekday(d));
    for (const h of D.habitsFor(d)) {
      const ok = D.habitStatus(h, d).done;
      byWeekday[day.weekday(d)].total++;
      if (ok) byWeekday[day.weekday(d)].done++;
      const w = weekly.get(key) || { d: 0, t: 0 };
      w.t++;
      if (ok) w.d++;
      weekly.set(key, w);
    }
  }
  const series = [...weekly.entries()].map(([date, w]) => ({ date, value: Math.round((w.d / w.t) * 100) }));
  const all = byWeekday.reduce((a, w) => ({ d: a.d + w.done, t: a.t + w.total }), { d: 0, t: 0 });
  const bestDay = byWeekday.map((w, i) => ({ i, p: w.total ? w.done / w.total : -1 })).sort((a, b) => b.p - a.p)[0];
  return html`
    <section class="card">
      <div class="row" style="gap:16px">
        <${Ring} value=${all.t ? all.d / all.t : 0} size=${92} width=${11}><span class="num" style="font-size:22px;font-weight:700">${all.t ? Math.round((all.d / all.t) * 100) : 0}%</span></${Ring}>
        <div class="stack grow" style="gap:4px"><span style="font-weight:600;font-size:17px">${all.d} of ${all.t} checks</span><span class="small muted">${bestDay && bestDay.p >= 0 ? `Most consistent on ${day.DAY_NAMES[bestDay.i]}s` : 'No habit data yet'}</span></div>
      </div>
      <${LineChart} label="Habit completion over time" from=${from} to=${end} yMin=${0} yMax=${100} suffix="%" series=${[{ points: series, color: GREEN, area: true, endDot: true }]} height=${130} />
    </section>
    <${Card} title="By weekday">
      <${BarChart} label="Completion by weekday" max=${100} bars=${byWeekday.map((w, i) => ({ label: day.DAY_SHORT[i], value: w.total ? (w.done / w.total) * 100 : 0, color: '#30D158AA' }))} valueFmt=${(v) => `${Math.round(v)}%`} height=${100} />
      <div style="display:grid;grid-template-columns:repeat(7,minmax(0,1fr));text-align:center">${byWeekday.map((w, i) => html`<span class="small muted">${day.DAY_SHORT[i][0]}<br /><b class="num" style="color:var(--text)">${w.total ? Math.round((w.done / w.total) * 100) : 0}%</b></span>`)}</div>
    </${Card}>
    <div class="group">${habits.map((h) => {
      const s = habitStats(h, from, end);
      return html`<${GroupRow} icon=${h.data.icon} color=${habitColor(h.data.color)} title=${h.data.name} sub=${`${Math.round(s.pct * 100)}% · streak ${D.streak(h, t)} · best ${s.best}`} onClick=${() => push({ page: 'habit', id: h.id })} right=${html`<${Ring} value=${s.pct} size=${30} width=${4} color=${habitColor(h.data.color)} />`} />`;
    })}</div>`;
}

function HabitPage({ id, from, to }) {
  const h = store.get(id);
  if (!h) return html`<p class="muted">This habit was removed.</p>`;
  const t = day.today();
  const end = to > t ? t : to;
  const s = habitStats(h, from, end);
  const color = habitColor(h.data.color);
  return html`
    <div class="grid3">
      <div class="mini" style="background:var(--card);padding:12px"><span class="k">Completion</span><span class="v num">${Math.round(s.pct * 100)}%</span><span class="small faint">${s.done}/${s.total} days</span></div>
      <div class="mini" style="background:var(--card);padding:12px"><span class="k">Streak</span><span class="v num">${D.streak(h, t)}</span><span class="small faint">days now</span></div>
      <div class="mini" style="background:var(--card);padding:12px"><span class="k">Best</span><span class="v num">${s.best}</span><span class="small faint">in range</span></div>
    </div>
    <section class="card"><${HeatGrid} from=${from} to=${end} cells=${s.cells} color=${color} /></section>`;
}

// ======================= Training load =======================
function TrainingPage({ from, to }) {
  const size = bucketSize(from, to);
  const sets = store.between('set', from, to).filter((s) => s.data.done);
  const vol = [];
  for (let i = 0, ds = dates(from, to); i < ds.length; i += size) {
    const a = ds[i];
    const b = ds[Math.min(ds.length - 1, i + size - 1)];
    vol.push({ label: day.pretty(a), value: sets.filter((s) => s.date >= a && s.date <= b).reduce((x, s) => x + (Number(s.data.weight) || 0) * (Number(s.data.reps) || 0), 0), color: '#BF5AF2AA' });
  }
  const durs = store.between('session', from, to).filter((s) => s.data.durationMs).map((s) => ({ date: s.date, value: Math.round(s.data.durationMs / 60000) }));
  const counts = D.SPLITS.map((sp) => ({ ...sp, n: new Set(sets.filter((s) => { const ex = store.data(s.data.exerciseId); return ex && D.splitOf(ex, s.data.exerciseId) === sp.key; }).map((s) => s.date)).size }));
  return html`
    <div class="grid3">${counts.map((c) => html`<div class="mini" style="background:var(--card);padding:12px"><span class="k">${c.label} days</span><span class="v num" style=${`color:${c.color}`}>${c.n}</span></div>`)}</div>
    <${Card} title=${`Volume · ${size === 1 ? 'per day' : size === 7 ? 'per week' : 'per month'} (lb × reps)`}><${BarChart} label="Training volume" bars=${vol} xLabels=${[day.pretty(from), day.pretty(to)]} /></${Card}>
    <${Card} title="Workout length (minutes)"><${LineChart} label="Workout length" from=${from} to=${to} series=${[{ points: durs, color: '#BF5AF2', dots: true, area: true }]} /></${Card}>`;
}

// ======================= Cardio =======================
function CardioPage({ from, to }) {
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
      <div class="mini" style="background:var(--card);padding:12px"><span class="k">Runs</span><span class="v num">${runs.length}</span></div>
      <div class="mini" style="background:var(--card);padding:12px"><span class="k">Miles</span><span class="v num">${num(totalMi, 1)}</span></div>
      <div class="mini" style="background:var(--card);padding:12px"><span class="k">Best pace</span><span class="v num">${pace.length ? day.clock(Math.min(...pace.map((p) => p.value)) * 60000) : '—'}</span></div>
    </div>
    <${Card} title=${`Runs per week · goal ${lo}–${hi}`}><${BarChart} label="Runs per week" bars=${weeks.map((w) => ({ ...w, color: w.value >= lo ? '#0A84FF' : 'rgba(235,235,245,0.2)' }))} xLabels=${[day.pretty(from), day.pretty(to)]} height=${110} /></${Card}>
    <${Card} title="Distance (mi)"><${LineChart} label="Run distance" from=${from} to=${to} series=${[{ points: dist, color: '#0A84FF', dots: true, area: true }]} /></${Card}>
    <${Card} title="Pace (min / mi · lower is faster)"><${LineChart} label="Run pace" from=${from} to=${to} series=${[{ points: pace, color: '#30D158', dots: true }]} /></${Card}>
    <${Card} title="Incline (%)"><${LineChart} label="Incline" from=${from} to=${to} series=${[{ points: inc, color: '#FFD60A', dots: true }]} /></${Card}>`;
}

// ======================= Climbing =======================
const HIDE_KEY = 'lifelog.climbHidden';
function ClimbingPage({ from, to }) {
  const [hidden, setHidden] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(HIDE_KEY)) || [];
    } catch {
      return [];
    }
  });
  const locs = store.all('location').sort((a, b) => a.data.name.localeCompare(b.data.name));
  const toggle = (id) => {
    haptic('select');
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
      <span class="tiny-label" style="padding-left:4px">Count in totals · tap to toggle</span>
      <div class="chips">
        ${locs.map((l) => {
          const on = !hidden.includes(l.id);
          const board = l.data.kind === 'board';
          return html`<button class="chip" aria-pressed=${on} style=${on ? `background:${board ? 'rgba(191,90,242,0.22)' : 'rgba(10,132,255,0.22)'};color:${board ? '#E3B8F8' : '#9CCBFF'};font-weight:600` : 'color:var(--faint);text-decoration:line-through'} onClick=${() => toggle(l.id)}>${on && html`<${Icon} name="check" size=${13} width=${3.2} />`}${l.data.name}</button>`;
        })}
        ${!locs.length && html`<span class="small muted">Boards and gyms you type in the Workout tab show up here.</span>`}
      </div>
    </div>
    <div class="grid3">
      <div class="mini" style="background:var(--card);padding:12px"><span class="k">Hardest send</span><span class="v num" style="color:var(--climb-text)">${all.peak != null ? 'V' + all.peak : '—'}</span></div>
      <div class="mini" style="background:var(--card);padding:12px"><span class="k">Sessions</span><span class="v num">${sessions.length}</span></div>
      <div class="mini" style="background:var(--card);padding:12px"><span class="k">Total sends</span><span class="v num">${all.sends}</span></div>
    </div>
    <${Card} title="Peak grade per session"><${LineChart} label="Peak grade per session" from=${from} to=${to} prefix="V" series=${[{ points: sessions.filter((s) => s.peak != null).map((s) => ({ date: s.date, value: s.peak })), color: '#BF5AF2', dots: true, r: 3.5 }]} /></${Card}>
    <${Card} title="V-points per session" right=${html`<span class="small faint">sum of sent grades</span>`}><${BarChart} label="V-points per session" bars=${sessions.map((s) => ({ label: day.pretty(s.date), value: s.vpoints, color: '#BF5AF2AA' }))} xLabels=${sessions.length ? [day.pretty(sessions[0].date), day.pretty(sessions[sessions.length - 1].date)] : null} /></${Card}>
    <${Card} title="Sends per grade"><${HBars} rows=${rows} colors=${['#BF5AF2', '#0A84FF']} /><div class="legend"><span><i style="background:#BF5AF2"></i>System board</span><span><i style="background:#0A84FF"></i>Gym</span></div></${Card}>
    <${Card} title="Session length (minutes)"><${LineChart} label="Climbing session length" from=${from} to=${to} series=${[{ points: durs, color: '#BF5AF2', dots: true, area: true }]} /></${Card}>`;
}

// ======================= Fingers =======================
function FingersPage({ from, to }) {
  const grips = store.setting('grips', ['Half crimp', 'Open hand']);
  const colors = ['#FFD60A', '#FF375F', '#30D158', '#0A84FF'];
  const series = grips.map((g, i) => {
    const byDate = new Map();
    for (const s of store.between('fingerset', from, to)) {
      if (s.data.grip !== g || !s.data.done) continue;
      byDate.set(s.date, Math.max(byDate.get(s.date) || 0, Number(s.data.weight) || 0));
    }
    const points = [...byDate.entries()].map(([date, value]) => ({ date, value })).sort((a, b) => (a.date < b.date ? -1 : 1));
    return { g, points, color: colors[i % colors.length], dots: true };
  });
  return html`
    <div class="grid2">${series.map((s) => {
      const first = s.points[0]?.value;
      const last = s.points[s.points.length - 1]?.value;
      return html`<div class="mini" style="background:var(--card);padding:14px"><span class="k">${s.g}</span><span class="v num" style=${`color:${s.color}`}>${last != null ? `${fmtW(last)} lb` : '—'}</span><span class="small faint">${last != null && first != null ? `${last - first >= 0 ? '+' : '−'}${fmtW(Math.abs(last - first))} lb in range` : 'no hangs yet'}</span></div>`;
    })}</div>
    <${Card} title="Working load per grip (lb)">
      <${LineChart} label="Finger training load" from=${from} to=${to} series=${series} />
      <div class="legend">${series.map((s) => html`<span><i style=${`background:${s.color}`}></i>${s.g}</span>`)}</div>
    </${Card}>`;
}

// ======================= Navigation shell =======================
function titleOf(p) {
  switch (p.page) {
    case 'home': return 'Stats';
    case 'strength': return 'Strength';
    case 'group': return ((p.kind === 'region' ? D.REGIONS : D.SPLITS).find((g) => g.key === p.key)?.label || p.key) + (p.kind === 'split' ? ' day' : '');
    case 'exercise': return store.data(p.id)?.name || 'Exercise';
    case 'body': return 'Body';
    case 'nutrition': return 'Nutrition';
    case 'habits': return 'Habits';
    case 'habit': return store.data(p.id)?.name || 'Habit';
    case 'training': return 'Training load';
    case 'muscles': return 'Muscles';
    case 'cardio': return 'Cardio';
    case 'climbing': return 'Climbing';
    case 'fingers': return 'Finger training';
    default: return 'Stats';
  }
}

export function StatsView() {
  const [stack, setStack] = useState([{ page: 'home' }]);
  const [anim, setAnim] = useState('anim-fade');
  const [range, setRangeState] = useState(localStorage.getItem('lifelog.statsRange') || '3M');
  const to = day.today();
  const from = D.rangeStart(range, to);
  const cur = stack[stack.length - 1];
  const push = (p) => {
    haptic('light');
    setAnim('anim-push');
    setStack([...stack, p]);
    window.scrollTo(0, 0);
  };
  const pop = () => {
    setAnim('anim-pop');
    setStack(stack.slice(0, -1));
    window.scrollTo(0, 0);
  };
  const setRange = (r) => {
    setRangeState(r);
    localStorage.setItem('lifelog.statsRange', r);
  };
  const ctx = { from, to, range, push };
  let body;
  switch (cur.page) {
    case 'strength': body = html`<${Strength} ...${ctx} />`; break;
    case 'group': body = html`<${GroupPage} ...${ctx} kind=${cur.kind} gkey=${cur.key} />`; break;
    case 'exercise': body = html`<${ExercisePage} ...${ctx} id=${cur.id} />`; break;
    case 'body': body = html`<${BodyPage} ...${ctx} />`; break;
    case 'nutrition': body = html`<${NutritionPage} ...${ctx} />`; break;
    case 'habits': body = html`<${HabitsPage} ...${ctx} />`; break;
    case 'habit': body = html`<${HabitPage} ...${ctx} id=${cur.id} />`; break;
    case 'training': body = html`<${TrainingPage} ...${ctx} />`; break;
    case 'muscles': body = html`<${MusclesPage} ...${ctx} />`; break;
    case 'cardio': body = html`<${CardioPage} ...${ctx} />`; break;
    case 'climbing': body = html`<${ClimbingPage} ...${ctx} />`; break;
    case 'fingers': body = html`<${FingersPage} ...${ctx} />`; break;
    default: body = html`<${Home} ...${ctx} />`;
  }
  const prev = stack.length > 1 ? titleOf(stack[stack.length - 2]) : null;
  return html`<${Page} key=${stack.length + JSON.stringify(cur)} anim=${anim} title=${titleOf(cur)} sub=${`${day.pretty(from)} – ${day.pretty(to)}`} left=${prev && html`<${BackButton} label=${prev} onClick=${pop} />`}>
    <${Segmented} options=${RANGES} value=${range} onChange=${setRange} label="Time range" />
    ${body}
  </${Page}>`;
}

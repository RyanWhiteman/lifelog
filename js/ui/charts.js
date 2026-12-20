// Small dependency-free SVG charts with Apple Health-style polish: lines draw in, areas fade in,
// bars grow from the baseline. All motion is switched off by "Reduce Motion".
import { html } from '../../vendor/preact-htm.js';
import * as day from '../core/day.js';
import { tc } from './common.js';

const LAB = 'fill:var(--muted)';
const GRID = 'stroke:var(--grid)';
let gid = 0;

function niceTicks(lo, hi, count = 3) {
  if (lo === hi) {
    lo -= 1;
    hi += 1;
  }
  const step0 = (hi - lo) / count;
  const mag = 10 ** Math.floor(Math.log10(step0));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= step0) || step0;
  const out = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-9; v += step) out.push(+v.toFixed(6));
  return out;
}

const fmtTick = (v) => (Math.abs(v) >= 1000 ? `${(v / 1000).toFixed(1).replace(/\.0$/, '')}k` : String(+v.toFixed(1)));

function dateLabels(from, to, W, padL, padR) {
  const mid = day.addDays(from, Math.round(day.daysBetween(from, to) / 2));
  return html`<text x=${padL} y="0" font-size="11" style=${LAB}>${day.pretty(from)}</text>
    <text x=${(W + padL - padR) / 2} y="0" font-size="11" style=${LAB} text-anchor="middle">${day.pretty(mid)}</text>
    <text x=${W - padR} y="0" font-size="11" style=${LAB} text-anchor="end">${day.pretty(to)}</text>`;
}

// series: [{ points:[{date,value}], color, dots, width, dash, area, line:false, r, dotOpacity, opacity }]
export function LineChart({ series, from, to, height = 150, width = 338, label, goal, refLine, yMin, yMax, prefix = '', suffix = '', empty = 'No data in this range yet' }) {
  const W = width;
  const H = height;
  const padT = 12;
  const padB = 22;
  const padL = 2;
  const padR = 36;
  const all = series.flatMap((s) => s.points.filter((p) => p.date >= from && p.date <= to).map((p) => p.value));
  if (!all.length) return html`<div class="empty-chart">${empty}</div>`;
  if (goal != null) all.push(goal);
  if (refLine != null) all.push(refLine);
  let lo = yMin ?? Math.min(...all);
  let hi = yMax ?? Math.max(...all);
  const padV = (hi - lo || Math.abs(hi) || 1) * 0.15;
  if (yMin == null) lo -= padV;
  if (yMax == null) hi += padV;
  const span = Math.max(1, day.daysBetween(from, to));
  const X = (d) => padL + ((W - padL - padR) * day.daysBetween(from, d)) / span;
  const Y = (v) => padT + ((H - padT - padB) * (hi - v)) / (hi - lo || 1);
  const ticks = niceTicks(lo, hi, 3);
  const id = `g${++gid}`;
  return html`<svg width="100%" viewBox=${`0 0 ${W} ${H}`} role="img" aria-label=${label} style="overflow:visible">
    <defs>${series.map((s, i) => s.area && html`<linearGradient id=${`${id}-${i}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color=${tc(s.color)} stop-opacity="0.32" /><stop offset="1" stop-color=${tc(s.color)} stop-opacity="0" /></linearGradient>`)}</defs>
    ${ticks.map((t) => html`<line x1="0" x2=${W - padR + 4} y1=${Y(t)} y2=${Y(t)} style=${GRID} stroke-width="0.5" /><text x=${W} y=${Y(t) + 4} text-anchor="end" font-size="11" style=${LAB}>${prefix}${fmtTick(t)}${suffix}</text>`)}
    ${refLine != null && html`<line x1="0" x2=${W - padR} y1=${Y(refLine)} y2=${Y(refLine)} style="stroke:var(--faint)" stroke-dasharray="3 4" stroke-width="1" />`}
    ${goal != null && html`<line x1="0" x2=${W - padR} y1=${Y(goal)} y2=${Y(goal)} style="stroke:var(--orange)" stroke-dasharray="4 4" opacity="0.75" />`}
    ${series.map((s0, i) => {
      const s = { ...s0, color: tc(s0.color) };
      const pts = s.points.filter((p) => p.date >= from && p.date <= to).sort((a, b) => (a.date < b.date ? -1 : 1));
      if (!pts.length) return null;
      const path = pts.map((p) => `${X(p.date).toFixed(1)},${Y(p.value).toFixed(1)}`).join(' ');
      const areaPath = `${X(pts[0].date).toFixed(1)},${H - padB} ${path} ${X(pts[pts.length - 1].date).toFixed(1)},${H - padB}`;
      return html`<g>
        ${s.area && pts.length > 1 && html`<polygon class="fade-in" points=${areaPath} fill=${`url(#${id}-${i})`} />`}
        ${s.line !== false && pts.length > 1 && html`<polyline class=${s.dash ? 'fade-in' : 'draw'} pathLength=${s.dash ? null : 1} points=${path} fill="none" stroke=${s.color} stroke-width=${s.width || 2.5} stroke-linecap="round" stroke-linejoin="round" stroke-dasharray=${s.dash || null} opacity=${s.opacity || 1} />`}
        ${(s.dots || pts.length === 1) && pts.map((p) => html`<circle class="fade-in" cx=${X(p.date)} cy=${Y(p.value)} r=${s.r || 3} fill=${s.color} opacity=${s.dotOpacity || 1} />`)}
        ${s.endDot && html`<circle cx=${X(pts[pts.length - 1].date)} cy=${Y(pts[pts.length - 1].value)} r="4.5" fill=${s.color} style="stroke:var(--card)" stroke-width="2" />`}
      </g>`;
    })}
    <g transform=${`translate(0 ${H - 4})`}>${dateLabels(from, to, W, padL, padR)}</g>
  </svg>`;
}

// bars: [{ label, value, color }], optional line overlay on its own scale
export function BarChart({ bars, height = 130, width = 338, label, lineValues, lineColor = '#FF9F0A', lineMax, lineMin = 0, goal, xLabels, valueFmt = fmtTick, max: maxIn }) {
  const W = width;
  const H = height;
  const padT = 14;
  const padB = 22;
  if (!bars.length || bars.every((b) => !b.value)) return html`<div class="empty-chart">No data in this range yet</div>`;
  const max = maxIn || Math.max(...bars.map((b) => b.value), 1) * (lineValues ? 1.6 : 1.12);
  const bw = W / bars.length;
  const Y = (v) => padT + (H - padT - padB) * (1 - v / max);
  const LY = (v) => padT + (H - padT - padB) * 0.85 * (1 - (v - lineMin) / ((lineMax || 1) - lineMin));
  return html`<svg width="100%" viewBox=${`0 0 ${W} ${H}`} role="img" aria-label=${label} style="overflow:visible">
    ${bars.map((b, i) => html`<rect class="grow" style=${`animation-delay:${Math.min(i * 18, 400)}ms`} x=${i * bw + Math.min(3, bw * 0.15)} y=${Y(b.value)} width=${Math.max(1, bw - Math.min(6, bw * 0.3))} height=${Math.max(0, H - padB - Y(b.value))} rx=${Math.min(5, bw / 4)} fill=${tc(b.color || '#30D158')}><title>${b.label}: ${valueFmt(b.value)}</title></rect>`)}
    ${goal != null && lineMax && html`<line x1="0" x2=${W} y1=${LY(goal)} y2=${LY(goal)} stroke=${tc(lineColor)} stroke-dasharray="4 4" opacity="0.6" /><text x="0" y=${LY(goal) - 5} font-size="11" style="fill:var(--orange-text)">${goal} g goal</text>`}
    ${lineValues && html`<polyline class="draw" pathLength="1" points=${lineValues.map((v, i) => (v == null ? null : `${(i * bw + bw / 2).toFixed(1)},${LY(v).toFixed(1)}`)).filter(Boolean).join(' ')} fill="none" stroke=${tc(lineColor)} stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" />
      ${lineValues.map((v, i) => v != null && html`<circle class="fade-in" cx=${i * bw + bw / 2} cy=${LY(v)} r="3" fill=${tc(lineColor)} />`)}`}
    ${xLabels && html`<g transform=${`translate(0 ${H - 4})`}>
      <text x="0" y="0" font-size="11" style=${LAB}>${xLabels[0]}</text>
      <text x=${W} y="0" font-size="11" style=${LAB} text-anchor="end">${xLabels[1]}</text>
    </g>`}
  </svg>`;
}

export function Spark({ values, color = '#30D158', width = 84, height = 30 }) {
  if (values.length < 2) return html`<span style=${`display:inline-block;width:${width}px`}></span>`;
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const pts = values.map((v, i) => `${(2 + ((width - 4) * i) / (values.length - 1)).toFixed(1)},${(2 + ((height - 4) * (hi - v)) / (hi - lo || 1)).toFixed(1)}`).join(' ');
  return html`<svg width=${width} height=${height} viewBox=${`0 0 ${width} ${height}`} aria-hidden="true" style="flex-shrink:0"><polyline class="draw" pathLength="1" points=${pts} fill="none" stroke=${tc(color)} stroke-width="2" stroke-linecap="round" stroke-linejoin="round" /></svg>`;
}

// GitHub-style grid: columns are weeks, rows are weekdays. cells: Map(date -> 0..1)
export function HeatGrid({ from, to, cells, color }) {
  const start = day.addDays(from, -day.weekday(from));
  const weeks = Math.ceil((day.daysBetween(start, to) + 1) / 7);
  const size = Math.max(6, Math.min(16, Math.floor(336 / Math.max(weeks, 1)) - 3));
  const gap = 3;
  const W = weeks * (size + gap);
  const H = 7 * (size + gap);
  const rects = [];
  for (let w = 0; w < weeks; w++) {
    for (let d = 0; d < 7; d++) {
      const date = day.addDays(start, w * 7 + d);
      if (date < from || date > to) continue;
      const v = cells.get(date);
      const fill = v == null ? 'var(--card2)' : v > 0 ? tc(color) : 'var(--track)';
      const op = v == null ? 1 : v >= 1 ? 1 : v > 0 ? 0.45 : 1;
      rects.push(html`<rect class="fade-in" style=${`animation-delay:${Math.min(w * 12, 500)}ms`} x=${w * (size + gap)} y=${d * (size + gap)} width=${size} height=${size} rx=${size / 4} style=${`fill:${fill}`} opacity=${op}><title>${date}</title></rect>`);
    }
  }
  return html`<svg width="100%" viewBox=${`0 0 ${Math.max(W, 1)} ${H}`} preserveAspectRatio="xMinYMin meet" style=${`max-width:${W}px`} role="img" aria-label="Completion grid">${rects}</svg>`;
}

export function HBars({ rows, colors, max }) {
  const m = max || Math.max(1, ...rows.map((r) => r.parts.reduce((a, b) => a + b, 0)));
  return html`<div class="hbars">${rows.map((r, j) => {
    const total = r.parts.reduce((a, b) => a + b, 0);
    return html`<div class="hbar-row"><span class="hbar-label">${r.label}</span><div class="hbar-track">${r.parts.map((p, i) => (p ? html`<span style=${`width:${(p / m) * 100}%;background:${tc(colors[i % colors.length])};animation-delay:${j * 40}ms`}></span>` : null))}</div><span class="hbar-val">${total}</span></div>`;
  })}</div>`;
}

// Tiny bar chart for summary cards (last N values, newest on the right; the newest bar is solid).
export function MiniBars({ values, color = '#30D158', width = 110, height = 34 }) {
  const vals = values.slice(-14);
  if (!vals.some((v) => v > 0)) return html`<span style=${`display:inline-block;width:${width}px`}></span>`;
  const max = Math.max(...vals, 1);
  const n = vals.length;
  const gap = 3;
  const bw = Math.max(2, (width - gap * (n - 1)) / n);
  const col = tc(color);
  return html`<svg width=${width} height=${height} viewBox=${`0 0 ${width} ${height}`} aria-hidden="true" style="flex-shrink:0">
    ${vals.map((v, i) => {
      const h = v > 0 ? Math.max(3, (height * v) / max) : 2;
      return html`<rect class="grow" style=${`animation-delay:${i * 22}ms;${v > 0 ? '' : 'fill:var(--track)'}`} x=${i * (bw + gap)} y=${height - h} width=${bw} height=${h} rx=${Math.min(2.5, bw / 2)} fill=${col} opacity=${v > 0 ? (i === n - 1 ? 1 : 0.45) : 1} />`;
    })}
  </svg>`;
}

// One value per day: soft bars for each day (weekly averages on long ranges) with a solid trend
// line (7-day average) on the same scale, plus an optional goal / daily-value line.
// Points may carry lo / hi (an estimate range): the bar is solid up to lo and grey from lo to hi,
// and the trend line gets a grey band between the 7-day averages of the lows and highs.
export function DayChart({ points, from, to, color = '#30D158', height = 170, width = 338, label, goal, goalLabel, limit = false, trend, trendLo, trendHi, fmt = fmtTick }) {
  const W = width;
  const H = height;
  const padT = 14;
  const padB = 22;
  const padR = 38;
  const pts = points.filter((p) => p.date >= from && p.date <= to).sort((a, b) => (a.date < b.date ? -1 : 1));
  if (!pts.length) return html`<div class="empty-chart">Nothing logged in this range yet</div>`;
  const span = day.daysBetween(from, to) + 1;
  const weekly = span > 100;
  let bars = pts;
  if (weekly) {
    const m = new Map();
    for (const p of pts) {
      const k = day.addDays(from, Math.floor(day.daysBetween(from, p.date) / 7) * 7);
      const b = m.get(k) || { date: k, sum: 0, lo: 0, hi: 0, n: 0 };
      b.sum += p.value;
      b.lo += p.lo ?? p.value;
      b.hi += p.hi ?? p.value;
      b.n++;
      m.set(k, b);
    }
    bars = [...m.values()].map((b) => ({ date: b.date, value: b.sum / b.n, lo: b.lo / b.n, hi: b.hi / b.n }));
  }
  const tr = trend || [];
  const top = Math.max(...bars.map((b) => Math.max(b.value, b.hi ?? 0)), ...tr.map((p) => p.value), ...(trendHi || []).map((p) => p.value), goal || 0, 1e-9) * 1.12;
  const ticks = niceTicks(0, top, 3).filter((t) => t > 0);
  const X = (d) => ((W - padR) * day.daysBetween(from, d)) / Math.max(1, span - (weekly ? 0 : 1) + (weekly ? 0 : 1));
  const slot = (W - padR) / (weekly ? span / 7 : span);
  const bw = Math.max(1.5, slot - Math.min(4, slot * 0.3));
  const Y = (v) => padT + (H - padT - padB) * (1 - v / top);
  const col = tc(color);
  const tx = (d) => X(d) + (weekly ? 0 : slot / 2);
  const trPts = tr.filter((p) => p.date >= from && p.date <= to);
  // grey band around the trend where some days were estimates
  const lo = (trendLo || []).filter((p) => p.date >= from && p.date <= to);
  const hi = (trendHi || []).filter((p) => p.date >= from && p.date <= to);
  const anyRange = hi.some((p, i) => lo[i] && p.value - lo[i].value > 0.5);
  const band = anyRange && lo.length === hi.length ? [...hi.map((p) => `${tx(p.date).toFixed(1)},${Y(p.value).toFixed(1)}`), ...lo.slice().reverse().map((p) => `${tx(p.date).toFixed(1)},${Y(p.value).toFixed(1)}`)].join(' ') : '';
  return html`<svg width="100%" viewBox=${`0 0 ${W} ${H}`} role="img" aria-label=${label} style="overflow:visible">
    ${ticks.map((t) => html`<line x1="0" x2=${W - padR + 4} y1=${Y(t)} y2=${Y(t)} style=${GRID} stroke-width="0.5" /><text x=${W} y=${Y(t) + 4} text-anchor="end" font-size="11" style=${LAB}>${fmt(t)}</text>`)}
    <line x1="0" x2=${W - padR + 4} y1=${Y(0)} y2=${Y(0)} style=${GRID} stroke-width="0.5" />
    ${band.length > 1 && html`<polygon class="fade-in" points=${band} style="fill:var(--text);stroke:var(--text)" stroke-width="1" stroke-linejoin="round" opacity="0.22" />`}
    ${bars.map((b, i) => {
      const ranged = b.hi != null && b.hi - (b.lo ?? b.value) > 0.5;
      const solidTop = ranged ? b.lo : b.value;
      const x = X(b.date) + (slot - bw) / 2;
      const tip = ranged ? `${day.pretty(b.date)}: ${fmt(b.lo)}–${fmt(b.hi)} (estimate)` : `${day.pretty(b.date)}: ${fmt(b.value)}`;
      return html`<g class="grow" style=${`animation-delay:${Math.min(i * 10, 350)}ms`}>
        <rect x=${x} y=${Y(solidTop)} width=${bw} height=${Math.max(0, Y(0) - Y(solidTop))} rx=${Math.min(3.5, bw / 2)} fill=${col} opacity=${trPts.length > 1 ? 0.38 : 0.9}><title>${tip}</title></rect>
        ${ranged && html`<rect x=${x} y=${Y(b.hi)} width=${bw} height=${Math.max(1.5, Y(solidTop) - Y(b.hi))} rx=${Math.min(3.5, bw / 2)} style="fill:var(--text)" opacity="0.55"><title>${tip}</title></rect>`}
      </g>`;
    })}
    ${goal != null && html`<line x1="0" x2=${W - padR} y1=${Y(goal)} y2=${Y(goal)} style=${`stroke:${limit ? 'var(--red)' : 'var(--text)'}`} stroke-dasharray="3 4" stroke-width="1" opacity="0.55" /><text x="0" y=${Y(goal) - 5} font-size="11" font-weight="600" style=${LAB}>${goalLabel || ''}</text>`}
    ${trPts.length > 1 && html`<polyline class="draw" pathLength="1" points=${trPts.map((p) => `${tx(p.date).toFixed(1)},${Y(p.value).toFixed(1)}`).join(' ')} fill="none" stroke=${col} stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" />
      <circle class="fade-in" cx=${tx(trPts[trPts.length - 1].date)} cy=${Y(trPts[trPts.length - 1].value)} r="4.5" fill=${col} style="stroke:var(--card)" stroke-width="2" />`}
    <g transform=${`translate(0 ${H - 4})`}>${dateLabels(from, to, W, 0, padR)}</g>
  </svg>`;
}

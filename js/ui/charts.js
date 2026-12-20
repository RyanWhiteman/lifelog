// Small dependency-free SVG charts tuned for a phone-width card.
import { html } from '../../vendor/preact-htm.js';
import * as day from '../core/day.js';

const LAB = '#8E8E96';
const GRID = '#26262C';

function niceTicks(lo, hi, count = 3) {
  if (lo === hi) {
    lo -= 1;
    hi += 1;
  }
  const span = hi - lo;
  const step0 = span / count;
  const mag = 10 ** Math.floor(Math.log10(step0));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= step0) || step0;
  const start = Math.ceil(lo / step) * step;
  const out = [];
  for (let v = start; v <= hi + 1e-9; v += step) out.push(+v.toFixed(6));
  return out;
}

function fmtTick(v) {
  return Math.abs(v) >= 1000 ? `${(v / 1000).toFixed(1).replace(/\.0$/, '')}k` : String(+v.toFixed(1));
}

function dateLabels(from, to, W, padL, padR) {
  const mid = day.addDays(from, Math.round(day.daysBetween(from, to) / 2));
  return html`<text x=${padL} y="0" font-size="11" fill=${LAB} class="xl">${day.pretty(from)}</text>
    <text x=${(W + padL - padR) / 2} y="0" font-size="11" fill=${LAB} text-anchor="middle" class="xl">${day.pretty(mid)}</text>
    <text x=${W - padR} y="0" font-size="11" fill=${LAB} text-anchor="end" class="xl">${day.pretty(to)}</text>`;
}

// series: [{ points:[{date,value}], color, dots, width, dash, area }]
export function LineChart({ series, from, to, height = 140, width = 338, label, unit = '', goal, yMin, yMax, prefix = '' }) {
  const W = width;
  const H = height;
  const padT = 10;
  const padB = 22;
  const padL = 2;
  const padR = 34;
  const all = series.flatMap((s) => s.points.map((p) => p.value));
  if (goal != null) all.push(goal);
  if (!all.length) return html`<div class="empty-chart">No data in this range yet</div>`;
  let lo = yMin ?? Math.min(...all);
  let hi = yMax ?? Math.max(...all);
  const padV = (hi - lo || Math.abs(hi) || 1) * 0.12;
  if (yMin == null) lo -= padV;
  if (yMax == null) hi += padV;
  const span = Math.max(1, day.daysBetween(from, to));
  const X = (d) => padL + ((W - padL - padR) * day.daysBetween(from, d)) / span;
  const Y = (v) => padT + ((H - padT - padB) * (hi - v)) / (hi - lo || 1);
  const ticks = niceTicks(lo, hi, 3);
  return html`<svg width="100%" viewBox=${`0 0 ${W} ${H}`} role="img" aria-label=${label}>
    ${ticks.map((t) => html`<line x1="0" x2=${W - padR + 4} y1=${Y(t)} y2=${Y(t)} stroke=${GRID} /><text x=${W} y=${Y(t) + 4} text-anchor="end" font-size="11" fill=${LAB}>${prefix}${fmtTick(t)}</text>`)}
    ${goal != null && html`<line x1="0" x2=${W - padR} y1=${Y(goal)} y2=${Y(goal)} stroke="#FF7A45" stroke-dasharray="4 4" opacity="0.7" />`}
    ${series.map((s) => {
      const pts = s.points.filter((p) => p.date >= from && p.date <= to).sort((a, b) => (a.date < b.date ? -1 : 1));
      if (!pts.length) return null;
      const path = pts.map((p) => `${X(p.date).toFixed(1)},${Y(p.value).toFixed(1)}`).join(' ');
      return html`<g>
        ${s.line !== false && html`<polyline points=${path} fill="none" stroke=${s.color} stroke-width=${s.width || 2.5} stroke-linecap="round" stroke-linejoin="round" stroke-dasharray=${s.dash || ''} opacity=${s.opacity || 1} />`}
        ${(s.dots || pts.length === 1) && pts.map((p) => html`<circle cx=${X(p.date)} cy=${Y(p.value)} r=${s.r || 3} fill=${s.color} opacity=${s.dotOpacity || 1} />`)}
      </g>`;
    })}
    <g transform=${`translate(0 ${H - 4})`}>${dateLabels(from, to, W, padL, padR)}</g>
  </svg>`;
}

// bars: [{ label, value, color }], optional line overlay [{value}] on its own scale
export function BarChart({ bars, height = 130, width = 338, label, lineValues, lineColor = '#FF7A45', lineMax, lineMin = 0, goal, xLabels, valueFmt = fmtTick }) {
  const W = width;
  const H = height;
  const padT = 14;
  const padB = 22;
  if (!bars.length) return html`<div class="empty-chart">No data in this range yet</div>`;
  const max = Math.max(...bars.map((b) => b.value), 1) * 1.6;
  const bw = W / bars.length;
  const Y = (v) => padT + (H - padT - padB) * (1 - v / max);
  const LY = (v) => padT + (H - padT - padB) * 0.85 * (1 - (v - lineMin) / ((lineMax || 1) - lineMin));
  return html`<svg width="100%" viewBox=${`0 0 ${W} ${H}`} role="img" aria-label=${label}>
    ${bars.map((b, i) => html`<rect x=${i * bw + Math.min(3, bw * 0.15)} y=${Y(b.value)} width=${Math.max(1, bw - Math.min(6, bw * 0.3))} height=${Math.max(0, H - padB - Y(b.value))} rx=${Math.min(4, bw / 4)} fill=${b.color || '#2F6F5A'}><title>${b.label}: ${valueFmt(b.value)}</title></rect>`)}
    ${goal != null && lineMax && html`<line x1="0" x2=${W} y1=${LY(goal)} y2=${LY(goal)} stroke=${lineColor} stroke-dasharray="4 4" opacity="0.6" /><text x="0" y=${LY(goal) - 5} font-size="11" fill="#FFB08F">${goal} g goal</text>`}
    ${lineValues && html`<polyline points=${lineValues.map((v, i) => (v == null ? null : `${(i * bw + bw / 2).toFixed(1)},${LY(v).toFixed(1)}`)).filter(Boolean).join(' ')} fill="none" stroke=${lineColor} stroke-width="2.5" stroke-linejoin="round" />
      ${lineValues.map((v, i) => v != null && html`<circle cx=${i * bw + bw / 2} cy=${LY(v)} r="3" fill=${lineColor} />`)}`}
    ${xLabels && html`<g transform=${`translate(0 ${H - 4})`}>
      <text x="0" y="0" font-size="11" fill=${LAB}>${xLabels[0]}</text>
      <text x=${W} y="0" font-size="11" fill=${LAB} text-anchor="end">${xLabels[1]}</text>
    </g>`}
  </svg>`;
}

export function Spark({ values, color = '#34D399', width = 84, height = 30 }) {
  if (values.length < 2) return html`<span class="spark-empty"></span>`;
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const pts = values.map((v, i) => `${(2 + ((width - 4) * i) / (values.length - 1)).toFixed(1)},${(2 + ((height - 4) * (hi - v)) / (hi - lo || 1)).toFixed(1)}`).join(' ');
  return html`<svg width=${width} height=${height} viewBox=${`0 0 ${width} ${height}`} aria-hidden="true"><polyline points=${pts} fill="none" stroke=${color} stroke-width="2" stroke-linecap="round" stroke-linejoin="round" /></svg>`;
}

// GitHub-style grid: columns are weeks, rows are weekdays. cells: Map(date -> 0..1 | null)
export function HeatGrid({ from, to, cells, color }) {
  const start = day.addDays(from, -day.weekday(from));
  const weeks = Math.ceil((day.daysBetween(start, to) + 1) / 7);
  const size = Math.min(14, Math.floor(330 / Math.max(weeks, 1)) - 2);
  const gap = 2;
  const W = weeks * (size + gap);
  const H = 7 * (size + gap);
  const rects = [];
  for (let w = 0; w < weeks; w++) {
    for (let d = 0; d < 7; d++) {
      const date = day.addDays(start, w * 7 + d);
      if (date < from || date > to) continue;
      const v = cells.get(date);
      const fill = v == null ? '#1C1C21' : v >= 1 ? color : v > 0 ? color : '#2A2A30';
      const op = v == null ? 1 : v >= 1 ? 1 : v > 0 ? 0.45 : 1;
      rects.push(html`<rect x=${w * (size + gap)} y=${d * (size + gap)} width=${size} height=${size} rx="3" fill=${fill} opacity=${op}><title>${date}</title></rect>`);
    }
  }
  return html`<svg width="100%" viewBox=${`0 0 ${Math.max(W, 1)} ${H}`} preserveAspectRatio="xMinYMin meet" style=${`max-width:${W}px`} role="img" aria-label="Completion grid">${rects}</svg>`;
}

export function HBars({ rows, colors, max }) {
  const m = max || Math.max(1, ...rows.map((r) => r.parts.reduce((a, b) => a + b, 0)));
  return html`<div class="hbars">${rows.map((r) => {
    const total = r.parts.reduce((a, b) => a + b, 0);
    return html`<div class="hbar-row"><span class="hbar-label">${r.label}</span><div class="hbar-track">${r.parts.map((p, i) => (p ? html`<span style=${`width:${(p / m) * 100}%;background:${colors[i % colors.length]}`}></span>` : null))}</div><span class="hbar-val">${total}</span></div>`;
  })}</div>`;
}

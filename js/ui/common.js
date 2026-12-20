import { html, useEffect, useState } from '../../vendor/preact-htm.js';

// ---------- Icons (24px stroke icons; habits pick one automatically from their name) ----------
export const ICONS = {
  protein: '<path d="M15 4a5 5 0 0 1 3 9l-6 6a3 3 0 1 1-4-4l6-6a5 5 0 0 1 1-5z"/><path d="M6 18l-2 2"/>',
  workout: '<path d="M6 7v10M18 7v10M3 10v4M21 10v4M6 12h12"/>',
  water: '<path d="M12 3s6 7 6 11a6 6 0 0 1-12 0c0-4 6-11 6-11z"/>',
  teeth: '<path d="M7 3c-2 0-3 2-3 4 0 3 1 5 2 9 .5 2 1 5 2.5 5S10 17 12 17s2 4 3.5 4S17 18 18 16c1-4 2-6 2-9 0-2-1-4-3-4-2 0-3 1-5 1S9 3 7 3z"/>',
  finger: '<path d="M8 13V5a2 2 0 0 1 4 0v6M12 11V4a2 2 0 0 1 4 0v8M16 12V7a2 2 0 0 1 4 0v7a7 7 0 0 1-7 7h-1a7 7 0 0 1-6-3l-2-4a2 2 0 0 1 3-2l1 1"/>',
  home: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z"/><path d="M9 21v-6h6v6"/>',
  book: '<path d="M2 5h7a3 3 0 0 1 3 3v12a2 2 0 0 0-2-2H2zM22 5h-7a3 3 0 0 0-3 3v12a2 2 0 0 1 2-2h8z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
  run: '<circle cx="13" cy="4" r="2"/><path d="M7 21l3-6 3 2v5M10 15l1-6 4 3h3M11 9L7 11"/>',
  pill: '<rect x="3" y="9" width="18" height="6" rx="3" transform="rotate(-45 12 12)"/><path d="M9.9 9.9l4.2 4.2"/>',
  mind: '<circle cx="12" cy="5" r="2"/><path d="M5 20c2-1 4-2 7-2s5 1 7 2M8 14l4-3 4 3M12 11V8"/>',
  phone: '<rect x="7" y="2" width="10" height="20" rx="2"/><path d="M11 18h2"/>',
  pen: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
  food: '<path d="M12 7c-3-3-8-1-8 4 0 5 4 10 8 10s8-5 8-10c0-5-5-7-8-4zM12 7c0-2 1-4 3-4"/>',
  heart: '<path d="M12 20s-7-4.5-9-9a5 5 0 0 1 9-3 5 5 0 0 1 9 3c-2 4.5-9 9-9 9z"/>',
  star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
  climb: '<path d="M3 20l6-12 4 6 3-4 5 10z"/>',
  bed: '<path d="M3 18V8M3 14h18v4M21 14v-2a3 3 0 0 0-3-3h-7v5"/><circle cx="7" cy="11" r="1.5"/>',
  coffee: '<path d="M4 9h13v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM17 10h1a3 3 0 0 1 0 6h-1M8 3v3M12 3v3"/>',
  leaf: '<path d="M5 19c0-9 6-14 15-14 0 9-5 15-14 15M5 19l7-7"/>',
  money: '<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/>',
  music: '<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',
  scale: '<rect x="3" y="4" width="18" height="16" rx="4"/><path d="M8 10a4 4 0 0 1 8 0M12 10l1.5-2"/>',
  stretch: '<circle cx="12" cy="4" r="2"/><path d="M4 9l8 1 8-1M12 10v5l-3 6M12 15l3 6"/>',
  check: '<path d="M5 12l5 5 9-10"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
  right: '<path d="M9 6l6 6-6 6"/>',
  down: '<path d="M6 9l6 6 6-6"/>',
  up: '<path d="M6 15l6-6 6 6"/>',
  left: '<path d="M15 6l-6 6 6 6"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  camera: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
  clock: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2M10 2h4"/>',
  cloud: '<path d="M7 18a5 5 0 1 1 1-9.9A6 6 0 0 1 19 10a4 4 0 0 1-1 8z"/>',
  stats: '<path d="M4 20V10M10 20V4M16 20v-8M22 20H2"/>',
  today: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>',
  grip: '<circle cx="9" cy="6" r="1"/><circle cx="15" cy="6" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="9" cy="18" r="1"/><circle cx="15" cy="18" r="1"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
  download: '<path d="M12 3v12M7 10l5 5 5-5M5 21h14"/>',
  target: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r="1"/>',
};

const KEYWORDS = [
  [/protein|meat|chicken/, 'protein'],
  [/water|hydrat|drink/, 'water'],
  [/teeth|tooth|floss|brush/, 'teeth'],
  [/finger|hang ?board|grip/, 'finger'],
  [/clean|room|tidy|house|chore|laundry/, 'home'],
  [/read|book|study|learn/, 'book'],
  [/sun|light|outside|walk/, 'sun'],
  [/sleep|bed|nap/, 'bed'],
  [/night|moon/, 'moon'],
  [/run|jog|cardio|steps/, 'run'],
  [/pill|vitamin|creatine|supplement|meds?\b/, 'pill'],
  [/meditat|breath|mind|pray/, 'mind'],
  [/phone|screen|social/, 'phone'],
  [/journal|write|diary/, 'pen'],
  [/eat|meal|cook|veg|fruit|diet/, 'food'],
  [/climb|boulder/, 'climb'],
  [/stretch|yoga|mobility/, 'stretch'],
  [/coffee|caffeine/, 'coffee'],
  [/money|budget|save|spend/, 'money'],
  [/music|guitar|piano|practice/, 'music'],
  [/weigh|scale/, 'scale'],
  [/gym|lift|workout|train/, 'workout'],
  [/love|call|family|friend/, 'heart'],
];

export function suggestIcon(name = '') {
  const s = name.toLowerCase();
  for (const [re, icon] of KEYWORDS) if (re.test(s)) return icon;
  return 'star';
}

export const COLORS = ['#0F766E', '#C2410C', '#1565C0', '#7B1FA2', '#AD1457', '#2E7D32', '#B45309', '#4338CA', '#BE123C', '#0E7490', '#4D7C0F', '#6D28D9'];

export function Icon({ name, size = 20, stroke = 'currentColor', width = 2 }) {
  return html`<svg width=${size} height=${size} viewBox="0 0 24 24" fill="none" stroke=${stroke} stroke-width=${width} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" dangerouslySetInnerHTML=${{ __html: ICONS[name] || ICONS.star }}></svg>`;
}

// ---------- Bottom sheet ----------
export function Sheet({ title, onClose, children, tall }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    document.body.classList.add('sheet-open');
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.classList.remove('sheet-open');
    };
  }, []);
  return html`<div class="sheet-backdrop" onClick=${(e) => e.target === e.currentTarget && onClose()}>
    <div class=${'sheet' + (tall ? ' tall' : '')} role="dialog" aria-modal="true" aria-label=${title}>
      <span class="sheet-handle"></span>
      <div class="sheet-head">
        <h2>${title}</h2>
        <button class="icon-btn" aria-label="Close" onClick=${onClose}><${Icon} name="x" size=${16} width=${2.5} /></button>
      </div>
      <div class="sheet-body">${children}</div>
    </div>
  </div>`;
}

// ---------- Live clock hook ----------
export function useTick(active, ms = 1000) {
  const [, set] = useState(0);
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => set((n) => n + 1), ms);
    return () => clearInterval(t);
  }, [active, ms]);
}

// ---------- Toast ----------
let toastFn = null;
export function toast(msg) {
  toastFn && toastFn(msg);
}
export function Toaster() {
  const [msg, setMsg] = useState('');
  useEffect(() => {
    let t;
    toastFn = (m) => {
      setMsg(m);
      clearTimeout(t);
      t = setTimeout(() => setMsg(''), 2600);
    };
  }, []);
  return msg ? html`<div class="toast" role="status">${msg}</div>` : null;
}

export const num = (v, dp = 0) => {
  const n = Number(v) || 0;
  return n.toLocaleString(undefined, { maximumFractionDigits: dp, minimumFractionDigits: 0 });
};

export function fmtW(w) {
  const n = Number(w) || 0;
  return Number.isInteger(n) ? String(n) : n.toFixed(1).replace(/\.0$/, '');
}

// Resize a picked photo to a small JPEG (keeps the sheet cell small).
export function compressImage(file, size = 192) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const c = document.createElement('canvas');
      const s = Math.min(img.width, img.height);
      c.width = c.height = size;
      const ctx = c.getContext('2d');
      ctx.drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, size, size);
      URL.revokeObjectURL(url);
      let q = 0.75;
      let out = c.toDataURL('image/jpeg', q);
      while (out.length > 30000 && q > 0.3) {
        q -= 0.1;
        out = c.toDataURL('image/jpeg', q);
      }
      resolve(out);
    };
    img.onerror = reject;
    img.src = url;
  });
}

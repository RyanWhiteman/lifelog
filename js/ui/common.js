import { html, useEffect, useState, useRef } from '../../vendor/preact-htm.js';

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
  sparkle: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 15l.7 1.8 1.8.7-1.8.7L19 20l-.7-1.8-1.8-.7 1.8-.7z"/>',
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
  undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>',
  reset: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>',
  trend: '<path d="M3 17l6-6 4 4 8-8"/><path d="M14 7h7v7"/>',
  person: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>',
  flame: '<path d="M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 1-9z"/>',
  bolt: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
  cigarette: '<rect x="2" y="14" width="20" height="4" rx="1"/><path d="M16 14v4"/><path d="M18 3c0 2-2 2-2 4s2 2 2 4"/><path d="M21 3c0 2-2 2-2 4s2 2 2 4"/>',
  drink: '<path d="M7 3h10l-1 7a4 4 0 0 1-8 0z"/><path d="M12 14v7"/><path d="M8 21h8"/>',
  beer: '<path d="M6 8h10v11a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2z"/><path d="M16 11h2a2 2 0 0 1 2 2v2a2 2 0 0 1-2 2h-2"/><path d="M6 8a3 3 0 0 1 3-4 3 3 0 0 1 5 0 2 2 0 0 1 2 4"/>',
};

const KEYWORDS = [
  [/protein|meat|chicken/, 'protein'],
  [/cigarette|smok|vape|nicotine|cig\b/, 'cigarette'],
  [/beer/, 'beer'],
  [/alcohol|wine|drinks?\b|cocktail|shot/, 'drink'],
  [/water|hydrat/, 'water'],
  [/teeth|tooth|floss|brush/, 'teeth'],
  [/finger|hang ?board|grip/, 'finger'],
  [/clean|room|tidy|house|chore|laundry/, 'home'],
  [/read|book|study|learn/, 'book'],
  [/sun|light|outside|walk/, 'sun'],
  [/sleep|bed|nap/, 'bed'],
  [/night|moon/, 'moon'],
  [/run|jog|cardio|steps/, 'run'],
  [/skin|face|moistur|sunscreen|spf/, 'sparkle'],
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


// Habit colours: vivid system hues that read well on both light and dark backgrounds.
// Older palettes (two generations) map onto these by position, so saved habits keep their hue.
export const COLORS = ['#30B0C7', '#FF9500', '#0A84FF', '#BF5AF2', '#FF375F', '#30C759', '#E0A100', '#5E5CE6', '#FF453A', '#32ADE6', '#8FBF26', '#AF52DE'];
const GEN1 = ['#0F766E', '#C2410C', '#1565C0', '#7B1FA2', '#AD1457', '#2E7D32', '#B45309', '#4338CA', '#BE123C', '#0E7490', '#4D7C0F', '#6D28D9'];
const GEN2 = ['#0E7C86', '#C75100', '#0060DF', '#7B3FD0', '#C2185B', '#1E7F3E', '#A15C00', '#4B47D6', '#C62828', '#00738A', '#4E7A0E', '#8E2DC2'];
export const habitColor = (c) => {
  const i = GEN1.indexOf(c) >= 0 ? GEN1.indexOf(c) : GEN2.indexOf(c);
  return i >= 0 ? COLORS[i] : c || COLORS[0];
};

// ---------- Theme: Auto follows the phone; Light and Dark force one ----------
const THEME_KEY = 'lifelog.theme';
export const themePref = () => localStorage.getItem(THEME_KEY) || 'auto';
export const isLight = () => document.documentElement.dataset.theme === 'light';
export function applyTheme() {
  const pref = themePref();
  const light = pref === 'light' || (pref === 'auto' && matchMedia('(prefers-color-scheme: light)').matches);
  document.documentElement.dataset.theme = light ? 'light' : 'dark';
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute('content', light ? '#F2F2F7' : '#000000'));
  window.dispatchEvent(new Event('themechange'));
}
export function setTheme(pref) {
  localStorage.setItem(THEME_KEY, pref);
  applyTheme();
}
if (typeof window !== 'undefined' && window.matchMedia) {
  matchMedia('(prefers-color-scheme: light)').addEventListener?.('change', applyTheme);
}
// Re-render when the theme flips (charts pick slightly different hues on white).
export function useTheme() {
  const [, set] = useState(0);
  useEffect(() => {
    const on = () => set((n) => n + 1);
    window.addEventListener('themechange', on);
    return () => window.removeEventListener('themechange', on);
  }, []);
  return isLight();
}
// A few bright hues wash out on white; swap them for their light-mode partners.
const LIGHT_SWAP = { '#FFD60A': '#E6A700', '#64D2FF': '#30A6D0', '#30D158': '#34C759', '#0A84FF': '#007AFF', '#FF9F0A': '#FF9500', '#BF5AF2': '#AF52DE', '#FF375F': '#FF2D55', '#FF453A': '#FF3B30' };
export const tc = (color) => (typeof document !== 'undefined' && isLight() && LIGHT_SWAP[String(color).toUpperCase()]) || color;
// colour with alpha that also works for CSS variables
export const alpha = (color, a) => `color-mix(in srgb, ${tc(color)} ${Math.round(a * 100)}%, transparent)`;

export function Icon({ name, size = 20, stroke = 'currentColor', width = 2 }) {
  return html`<svg width=${size} height=${size} viewBox="0 0 24 24" fill="none" style=${`stroke:${tc(stroke)}`} stroke-width=${width} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" dangerouslySetInnerHTML=${{ __html: ICONS[name] || ICONS.star }}></svg>`;
}

// ---------- Haptics ----------
// Android: the Vibration API. iPhone (iOS 18+): Safari plays the system tap when a switch-style
// checkbox is toggled, so we toggle a hidden one. Must run inside a tap handler.
let hapticLabel = null;
export const hapticsOn = () => localStorage.getItem('lifelog.haptics') !== 'off';
let lastHaptic = 0;
export function haptic(kind = 'light') {
  if (!hapticsOn()) return;
  lastHaptic = performance.now();
  try {
    if (navigator.vibrate && !/iPhone|iPad|Macintosh/.test(navigator.userAgent)) {
      navigator.vibrate({ light: 8, select: 5, medium: 14, heavy: 24, success: [10, 60, 14], warn: [20, 70, 20] }[kind] || 8);
      return;
    }
    if (!hapticLabel) {
      hapticLabel = document.createElement('label');
      hapticLabel.setAttribute('aria-hidden', 'true');
      hapticLabel.style.cssText = 'position:fixed;left:-200px;top:0;width:1px;height:1px;overflow:hidden;opacity:0;pointer-events:none';
      const input = document.createElement('input');
      input.type = 'checkbox';
      input.setAttribute('switch', '');
      input.tabIndex = -1;
      hapticLabel.appendChild(input);
      document.body.appendChild(hapticLabel);
    }
    hapticLabel.click();
    if (kind === 'success' || kind === 'heavy' || kind === 'warn') setTimeout(() => hapticLabel.click(), 120);
  } catch {}
}

// No pinch or double-tap zoom anywhere in the app (iPhone ignores user-scalable=no in Safari).
export function noZoom() {
  const stop = (e) => e.preventDefault();
  document.addEventListener('gesturestart', stop, { passive: false });
  document.addEventListener('gesturechange', stop, { passive: false });
  document.addEventListener('touchmove', (e) => { if (e.touches && e.touches.length > 1) e.preventDefault(); }, { passive: false });
  // double-tap zoom is off through CSS touch-action, which never swallows a quick second tap
}

// Every button answers a tap: if its own handler didn't already play one, play a light tap.
// (Runs after the button's handler, still inside the tap, which iPhone requires.)
export function hapticEverywhere() {
  document.addEventListener('click', (e) => {
    const el = e.target.closest?.('button, [role="button"], summary');
    if (!el || el.disabled) return;
    if (performance.now() - lastHaptic > 120) haptic('light');
  });
}

// ---------- Page: navigation bar + large title that collapses into it ----------
export function Page({ title, sub, left, right, titleRight, children, anim = 'anim-fade', navTitle }) {
  const ref = useRef();
  const [compact, setCompact] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || !('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver(([e]) => setCompact(!e.isIntersecting), { rootMargin: '-56px 0px 0px 0px', threshold: 0 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return html`<div class=${'view ' + anim}>
    <header class=${'navbar' + (compact ? ' compact' : '')}>
      <div class="nav-left">${left}</div>
      <div class="nav-title">${navTitle || title}</div>
      <div class="nav-right">${right}</div>
    </header>
    <div class="large-title" ref=${ref}>
      <div style="min-width:0">${sub && html`<div class="sub">${sub}</div>`}<h1>${title}</h1></div>
      ${titleRight}
    </div>
    ${children}
  </div>`;
}

export function BackButton({ label = 'Back', onClick }) {
  return html`<button class="back-btn" onClick=${() => { haptic('select'); onClick(); }}><${Icon} name="left" size=${22} width=${2.6} /><span style="overflow:hidden;text-overflow:ellipsis">${label}</span></button>`;
}

// ---------- Segmented control with a sliding thumb ----------
export function Segmented({ options, value, onChange, tone = '', label = 'Options' }) {
  const opts = options.map((o) => (typeof o === 'object' ? o : { value: o, label: o }));
  const i = Math.max(0, opts.findIndex((o) => o.value === value));
  return html`<div class=${'segmented ' + tone} role="tablist" aria-label=${label} style=${`--n:${opts.length};--i:${i}`}>
    <span class="seg-thumb" aria-hidden="true"></span>
    ${opts.map((o) => html`<button role="tab" aria-selected=${o.value === value} class=${o.value === value ? 'on' : ''} onClick=${() => { if (o.value !== value) { haptic('select'); onChange(o.value); } }}>${o.label}</button>`)}
  </div>`;
}

export function Toggle({ on, onChange, label }) {
  return html`<button class=${'toggle' + (on ? ' on' : '')} role="switch" aria-checked=${Boolean(on)} aria-label=${label} onClick=${() => { haptic('select'); onChange(!on); }}></button>`;
}

// ---------- Animated number (counts up/down smoothly) ----------
export function AnimatedNumber({ value, dp = 0, format }) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    const start = from.current;
    const end = Number(value) || 0;
    if (start === end || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      from.current = end;
      setShown(end);
      return;
    }
    let raf;
    const t0 = performance.now();
    const dur = 550;
    const step = (t) => {
      const p = Math.min(1, (t - t0) / dur);
      const e = 1 - Math.pow(1 - p, 3);
      const v = start + (end - start) * e;
      from.current = v;
      setShown(v);
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  const n = Number(shown) || 0;
  return format ? format(n) : n.toLocaleString(undefined, { maximumFractionDigits: dp, minimumFractionDigits: 0 });
}

// ---------- Progress ring ----------
export function Ring({ value = 0, size = 64, width = 8, color = 'var(--green)', track = 'var(--track)', children }) {
  const r = (size - width) / 2;
  const c = 2 * Math.PI * r;
  const [v, setV] = useState(0);
  useEffect(() => {
    const t = setTimeout(() => setV(Math.max(0, Math.min(1, value))), 40);
    return () => clearTimeout(t);
  }, [value]);
  return html`<div class="ring-wrap" style=${`width:${size}px;height:${size}px`}>
    <svg width=${size} height=${size} viewBox=${`0 0 ${size} ${size}`} aria-hidden="true">
      <circle cx=${size / 2} cy=${size / 2} r=${r} fill="none" style=${`stroke:${track}`} stroke-width=${width} />
      <circle class="ring-arc" cx=${size / 2} cy=${size / 2} r=${r} fill="none" style=${`stroke:${tc(color)}`} stroke-width=${width} stroke-linecap="round" stroke-dasharray=${c} stroke-dashoffset=${c * (1 - v)} transform=${`rotate(-90 ${size / 2} ${size / 2})`} />
    </svg>
    <div class="ring-label">${children}</div>
  </div>`;
}

// ---------- Bottom sheet: spring in, swipe down (or tap outside) to close ----------
export function Sheet({ title, onClose, children, tall }) {
  const sheet = useRef();
  const back = useRef();
  const drag = useRef(null);
  const closing = useRef(false);
  const close = () => {
    if (closing.current) return;
    closing.current = true;
    const el = sheet.current;
    if (el) {
      el.style.transition = 'transform 0.28s cubic-bezier(0.4, 0, 0.7, 1)';
      el.style.transform = 'translateY(105%)';
    }
    back.current?.classList.add('closing');
    setTimeout(onClose, 260);
  };
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && close();
    window.addEventListener('keydown', onKey);
    document.body.classList.add('sheet-open');
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.classList.remove('sheet-open');
    };
  }, []);
  const down = (e) => {
    if (e.target.closest('button')) return;
    drag.current = { y: e.clientY, t: performance.now(), dy: 0 };
    sheet.current.style.transition = 'none';
    sheet.current.style.animation = 'none';
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const move = (e) => {
    if (!drag.current) return;
    const raw = e.clientY - drag.current.y;
    const dy = raw > 0 ? raw : raw / 6; // rubber-band upward
    drag.current.dy = raw;
    sheet.current.style.transform = `translateY(${dy}px)`;
    if (back.current) back.current.style.opacity = String(Math.max(0.2, 1 - Math.max(0, raw) / 500));
  };
  const up = () => {
    if (!drag.current) return;
    const { dy, t } = drag.current;
    drag.current = null;
    const v = dy / Math.max(1, performance.now() - t);
    if (dy > 110 || v > 0.55) {
      haptic('light');
      close();
    } else {
      sheet.current.style.transition = 'transform 0.45s cubic-bezier(0.34, 1.36, 0.64, 1)';
      sheet.current.style.transform = '';
      if (back.current) back.current.style.opacity = '';
    }
  };
  return html`<div class="sheet-backdrop" ref=${back} onClick=${(e) => e.target === e.currentTarget && close()}>
    <div class=${'sheet' + (tall ? ' tall' : '')} ref=${sheet} role="dialog" aria-modal="true" aria-label=${title}>
      <div class="sheet-grab" onPointerDown=${down} onPointerMove=${move} onPointerUp=${up} onPointerCancel=${up}>
        <span class="sheet-handle"></span>
        <div class="sheet-head">
          <h2>${title}</h2>
          <button class="icon-btn sm" aria-label="Close" onClick=${close}><${Icon} name="x" size=${15} width=${2.6} /></button>
        </div>
      </div>
      <div class="sheet-body">${children}</div>
    </div>
  </div>`;
}

// ---------- Long press + context menu ----------
export function useLongPress(onLong, ms = 480) {
  const st = useRef({});
  const clear = () => clearTimeout(st.current.t);
  return {
    onPointerDown: (e) => {
      if (e.button > 0) return;
      st.current = { x: e.clientX, y: e.clientY, fired: false };
      st.current.t = setTimeout(() => {
        st.current.fired = true;
        haptic('medium');
        onLong({ x: st.current.x, y: st.current.y });
      }, ms);
    },
    onPointerMove: (e) => {
      if (Math.abs(e.clientX - st.current.x) > 8 || Math.abs(e.clientY - st.current.y) > 8) clear();
    },
    onPointerUp: clear,
    onPointerCancel: clear,
    onPointerLeave: clear,
    onContextMenu: (e) => e.preventDefault(),
    onClickCapture: (e) => {
      if (st.current.fired) {
        e.stopPropagation();
        e.preventDefault();
        st.current.fired = false;
      }
    },
  };
}

export function ContextMenu({ at, title, items, onClose }) {
  const w = 250;
  const left = Math.max(12, Math.min(window.innerWidth - w - 12, at.x - w / 2));
  const top = Math.max(12, Math.min(window.innerHeight - 60 - items.length * 48, at.y + 12));
  return html`<div>
    <div class="ctx-backdrop" onClick=${onClose}></div>
    <div class="ctx-menu" role="menu" style=${`left:${left}px;top:${top}px`}>
      ${title && html`<div class="ctx-title">${title}</div>`}
      ${items.map((it) => html`<button role="menuitem" class=${it.danger ? 'danger' : ''} disabled=${it.disabled} style=${it.disabled ? 'opacity:.4' : ''} onClick=${() => { haptic('select'); onClose(); it.onClick(); }}>
        <span>${it.label}</span>${it.icon && html`<${Icon} name=${it.icon} size=${18} />`}
      </button>`)}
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

// ---------- Toast (iOS-style capsule at the top) ----------
let toastFn = null;
export function toast(msg, icon) {
  toastFn && toastFn({ msg, icon, k: Date.now() });
}
export function Toaster() {
  const [t, setT] = useState(null);
  useEffect(() => {
    let timer;
    toastFn = (x) => {
      setT(x);
      clearTimeout(timer);
      timer = setTimeout(() => setT(null), 2400);
    };
  }, []);
  return t ? html`<div class="toast" key=${t.k} role="status">${t.icon && html`<${Icon} name=${t.icon} size=${18} stroke="var(--green)" width=${2.6} />`}${t.msg}</div>` : null;
}

export function Delta({ value, unit = '%', dp = 1, invert = false }) {
  if (value == null || !Number.isFinite(value)) return html`<span class="delta faint">—</span>`;
  const good = invert ? value < 0 : value >= 0;
  return html`<span class=${'delta ' + (Math.abs(value) < 0.05 ? '' : good ? 'up' : 'down')}>${value >= 0 ? '▲' : '▼'} ${Math.abs(value).toFixed(dp).replace(/\.0$/, '')}${unit}</span>`;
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

// ---------- Summary card: coloured label with icon, big rounded number, small chart on the right ----------
export function HC({ icon, color = 'var(--muted)', title, when, value, unit, sub, chart, onClick, children }) {
  const body = html`
    <div class="hc-head" style=${`--hc:${color}`}>${icon && html`<${Icon} name=${icon} size=${16} width=${2.4} />`}<span>${title}</span>
      ${(when || onClick) && html`<span class="when">${when}${onClick && html`<${Icon} name="right" size=${14} width=${2.4} />`}</span>`}</div>
    ${value != null && html`<div class="hc-body"><div style="min-width:0"><div class="hc-val">${value}${unit && html`<small> ${unit}</small>`}</div>${sub && html`<div class="hc-sub">${sub}</div>`}</div>${chart}</div>`}
    ${children}`;
  return onClick
    ? html`<button class="hc" onClick=${onClick}>${body}</button>`
    : html`<section class="hc">${body}</section>`;
}

// Detail-page headline: small caps label, big number, date range.
export function Headline({ label = 'Average', value, unit, sub, color }) {
  return html`<div class="headline"><span class="k">${label}</span><span class="v" style=${color ? `color:${color}` : ''}>${value}${unit && html`<small> ${unit}</small>`}</span>${sub && html`<span class="s">${sub}</span>`}</div>`;
}

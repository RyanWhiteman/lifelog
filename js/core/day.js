// Logical-day helpers. A "day" runs from RESET_HOUR (3 am local) to 3 am the next morning,
// so logging at 1 am still counts toward the previous day.
export const RESET_HOUR = 3;

const pad = (n) => String(n).padStart(2, '0');

export function fmt(d) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

// Wall-clock timestamps for the log book and the sheet: "2026-12-20 08:14" and "8:14 AM".
export function stamp(ms = Date.now()) {
  const d = new Date(ms);
  return `${fmt(d)} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
export function timeOf(ms) {
  const d = new Date(ms);
  const h = d.getHours();
  return `${h % 12 || 12}:${pad(d.getMinutes())} ${h < 12 ? 'AM' : 'PM'}`;
}

export function parse(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d, 12, 0, 0); // noon avoids DST edge cases
}

export function today(now = new Date()) {
  const shifted = new Date(now.getTime() - RESET_HOUR * 3600 * 1000);
  return fmt(shifted);
}

export function addDays(dateStr, n) {
  const d = parse(dateStr);
  d.setDate(d.getDate() + n);
  return fmt(d);
}

export function weekday(dateStr) {
  return parse(dateStr).getDay(); // 0 = Sunday
}

export function daysBetween(a, b) {
  return Math.round((parse(b) - parse(a)) / 86400000);
}

export const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const DAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function pretty(dateStr) {
  const d = parse(dateStr);
  return `${MONTHS[d.getMonth()]} ${d.getDate()}`;
}

// Week (Sun..Sat) containing dateStr
export function weekOf(dateStr) {
  const start = addDays(dateStr, -weekday(dateStr));
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

export function clock(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return h ? `${h}:${pad(m)}:${pad(sec)}` : `${m}:${pad(sec)}`;
}

export function parseClock(str) {
  // "32:00" -> seconds, "1:05:00" -> seconds, "45" -> minutes
  if (!str) return 0;
  const parts = String(str).trim().split(':').map((p) => Number(p) || 0);
  if (parts.length === 1) return parts[0] * 60;
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return parts[0] * 3600 + parts[1] * 60 + parts[2];
}

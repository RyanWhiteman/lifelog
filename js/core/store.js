// LifeLog core store: every piece of data is a "record".
//   { id, type, date, data, createdAt, updatedAt, deleted, dirty }
// - type: what it is (food, foodlog, habit, habitlog, set, climb, ...). See SCHEMA.md.
// - date: the logical day (YYYY-MM-DD) it belongs to, or null for definitions.
// - data: plain JSON fields for that type.
// Records live in IndexedDB on the device (works offline) and are mirrored to a Google
// Sheet by sync.js. All records are also kept in memory for fast, synchronous reads.

const STORE = 'records';
let dbName = 'lifelog';

let db = null;
const mem = new Map(); // id -> record
const listeners = new Set();

function openDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(dbName, 1);
    req.onupgradeneeded = () => {
      const s = req.result.createObjectStore(STORE, { keyPath: 'id' });
      s.createIndex('type', 'type');
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

// Each account gets its own database on the device, so two people sharing a laptop never mix data.
export async function init(name = 'lifelog') {
  if (db) db.close();
  dbName = name;
  mem.clear();
  ver++;
  db = await openDb();
  const all = await new Promise((resolve, reject) => {
    const req = db.transaction(STORE).objectStore(STORE).getAll();
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  for (const r of all) mem.set(r.id, r);
}

function persist(records) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    const s = tx.objectStore(STORE);
    for (const r of records) s.put(r);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

let ver = 0;
export const version = () => ver;

let notifyQueued = false;
function notify() {
  ver++;
  if (notifyQueued) return;
  notifyQueued = true;
  queueMicrotask(() => {
    notifyQueued = false;
    for (const fn of listeners) fn();
  });
}

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function uid(prefix = 'r') {
  const rnd = crypto.getRandomValues(new Uint32Array(2));
  return `${prefix}_${Date.now().toString(36)}${rnd[0].toString(36)}${rnd[1].toString(36)}`.slice(0, 28);
}

// ---------- reads ----------
export function get(id) {
  const r = mem.get(id);
  return r && !r.deleted ? r : null;
}

export function data(id) {
  const r = get(id);
  return r ? r.data : null;
}

export function all(type) {
  const out = [];
  for (const r of mem.values()) if (r.type === type && !r.deleted) out.push(r);
  return out;
}

export function onDate(type, date) {
  return all(type).filter((r) => r.date === date);
}

export function between(type, from, to) {
  return all(type).filter((r) => r.date && r.date >= from && r.date <= to);
}

export function everything(includeDeleted = false) {
  return [...mem.values()].filter((r) => includeDeleted || !r.deleted);
}

// ---------- writes ----------
const UNSTAMPED = new Set(['daily', 'setting', 'photo']);
const pad2 = (n) => String(n).padStart(2, '0');
function stampOf(ms) {
  if (!ms) return null;
  const d = new Date(ms);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

export async function put(type, fields, { id, date = null, merge = true } = {}) {
  const now = Date.now();
  const key = id || uid(type.slice(0, 3));
  const prev = mem.get(key);
  const data = merge && prev && !prev.deleted ? { ...prev.data, ...fields } : { ...fields };
  // Every entry carries when it was logged and last changed, as plain local time (readable in the
  // sheet). Generated summaries and settings don't need it.
  if (!UNSTAMPED.has(type)) {
    const alive = prev && !prev.deleted;
    // an explicit loggedAtMs (e.g. you changed the time in the log book) wins
    const ms = fields.loggedAtMs || (alive && (prev.data.loggedAtMs || prev.createdAt)) || now;
    data.loggedAtMs = ms;
    data.loggedAt = stampOf(ms);
    data.editedAt = stampOf(now);
  }
  const rec = {
    id: key,
    type,
    date: date ?? prev?.date ?? null,
    data,
    createdAt: prev?.createdAt || now,
    updatedAt: now,
    deleted: 0,
    dirty: 1,
  };
  mem.set(key, rec);
  notify();
  await persist([rec]);
  return rec;
}

export async function remove(id) {
  const prev = mem.get(id);
  if (!prev) return;
  const rec = { ...prev, deleted: 1, dirty: 1, updatedAt: Date.now() };
  mem.set(id, rec);
  notify();
  await persist([rec]);
}

// ---------- settings (stored as records too, so they sync) ----------
export function setting(key, fallback) {
  const r = get(`setting:${key}`);
  return r ? r.data.value : fallback;
}

export function setSetting(key, value) {
  return put('setting', { value }, { id: `setting:${key}`, merge: false });
}

// ---------- sync support ----------
export function dirtyRecords() {
  return [...mem.values()].filter((r) => r.dirty);
}

export async function markClean(sent) {
  const changed = [];
  for (const s of sent) {
    const cur = mem.get(s.id);
    if (cur && cur.updatedAt === s.updatedAt && cur.dirty) {
      cur.dirty = 0;
      changed.push(cur);
    }
  }
  if (changed.length) await persist(changed);
}

// Apply records pulled from the sheet; newer updatedAt wins.
export async function applyRemote(records) {
  const changed = [];
  for (const r of records) {
    const cur = mem.get(r.id);
    if (!cur || Number(r.updatedAt) > cur.updatedAt) {
      const rec = {
        id: r.id,
        type: r.type,
        date: r.date || null,
        data: r.data || {},
        createdAt: Number(r.createdAt) || cur?.createdAt || Number(r.updatedAt),
        updatedAt: Number(r.updatedAt),
        deleted: r.deleted ? 1 : 0,
        dirty: 0,
      };
      mem.set(r.id, rec);
      changed.push(rec);
    }
  }
  if (changed.length) {
    await persist(changed);
    notify();
  }
  return changed.length;
}

export async function importAll(records) {
  // Restore from an export file: everything becomes dirty so it re-syncs.
  const recs = records.map((r) => ({ ...r, dirty: 1 }));
  for (const r of recs) mem.set(r.id, r);
  await persist(recs);
  notify();
}

export async function destroy() {
  // Remove this account's copy from the device (the server copy stays).
  if (db) db.close();
  db = null;
  mem.clear();
  await new Promise((resolve) => {
    const req = indexedDB.deleteDatabase(dbName);
    req.onsuccess = req.onerror = req.onblocked = () => resolve();
  });
}

// Two-way sync between this device and the signed-in account's spreadsheet.
// Push: every record changed on this device since the last sync.
// Pull: every record the server received from any of your devices since our last pull.
// Conflicts: the copy with the newer updatedAt wins.
import * as store from './store.js';
import * as auth from './auth.js';

// A step run just before unsent changes are collected (the app uses it to refresh the per-day summaries).
let prePush = null;
export function beforePush(fn) {
  prePush = fn;
}

let timer = null;
let running = false;
let started = false;
const listeners = new Set();
let onSignedOut = () => {};

export const state = { status: 'idle', lastSync: 0, error: '', pending: 0 };

function emit() {
  state.pending = store.dirtyRecords().length;
  for (const fn of listeners) fn({ ...state });
}

export function onStatus(fn) {
  listeners.add(fn);
  fn({ ...state });
  return () => listeners.delete(fn);
}

export function whenSignedOut(fn) {
  onSignedOut = fn;
}

const pullKey = () => `lifelog.lastPull.${auth.current()?.userId || 'none'}`;
export const lastPull = () => Number(localStorage.getItem(pullKey())) || 0;

export async function syncNow() {
  const s = auth.current();
  if (running || !s) return emit();
  if (!navigator.onLine) {
    state.status = 'offline';
    return emit();
  }
  running = true;
  state.status = 'syncing';
  emit();
  try {
    if (prePush) await prePush().catch(() => {});
    const dirty = store.dirtyRecords();
    const BATCH = 150;
    let res = null;
    for (let i = 0; i < Math.max(dirty.length, 1); i += BATCH) {
      const batch = dirty.slice(i, i + BATCH).map(({ dirty: _d, ...r }) => r);
      const last = i + BATCH >= dirty.length;
      res = await auth.call({ action: 'sync', token: s.token, since: last ? lastPull() : -1, records: batch });
      await store.markClean(batch);
    }
    if (res?.records) await store.applyRemote(res.records);
    if (res?.serverTime) localStorage.setItem(pullKey(), String(res.serverTime));
    state.status = 'ok';
    state.error = '';
    state.lastSync = Date.now();
  } catch (e) {
    if (e.code === 'NOT_SIGNED_IN') {
      auth.forget();
      state.status = 'signedout';
      state.error = 'Signed out. Please sign in again.';
      running = false;
      emit();
      onSignedOut();
      return;
    }
    state.status = 'error';
    state.error = e.message || String(e);
  } finally {
    running = false;
    emit();
  }
}

let debounce = null;
export function start() {
  if (started) return syncNow();
  started = true;
  store.subscribe(() => {
    emit();
    clearTimeout(debounce);
    debounce = setTimeout(syncNow, 4000);
  });
  window.addEventListener('online', syncNow);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') syncNow();
  });
  clearInterval(timer);
  timer = setInterval(syncNow, 90 * 1000);
  syncNow();
}

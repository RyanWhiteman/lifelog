// Accounts: username + password, checked by the Apps Script server.
// After signing in, the device keeps a session token so you stay signed in (also offline).
import { SERVER_URL } from '../config.js';

const KEY = 'lifelog.session';

export function current() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    return s && s.token && s.userId ? s : null;
  } catch {
    return null;
  }
}

export function serverUrl() {
  return localStorage.getItem('lifelog.server') || SERVER_URL;
}

export function setServerUrl(url) {
  if (url && url !== SERVER_URL) localStorage.setItem('lifelog.server', url);
  else localStorage.removeItem('lifelog.server');
}

export async function call(payload) {
  const url = serverUrl();
  if (!url) throw new Error('No server set up yet. Add the Apps Script URL in config.js (see README).');
  let res;
  try {
    // text/plain avoids a CORS preflight, which Apps Script cannot answer.
    res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(payload), redirect: 'follow' });
  } catch {
    throw new Error(navigator.onLine ? 'Could not reach the server' : 'You are offline');
  }
  if (!res.ok) throw new Error(`Server answered ${res.status}`);
  let json;
  try {
    json = await res.json();
  } catch {
    throw new Error('The server URL does not look like the LifeLog script');
  }
  if (!json.ok) {
    const err = new Error(json.error || 'Request failed');
    err.code = json.code;
    throw err;
  }
  return json;
}

function device() {
  const ua = navigator.userAgent;
  return /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Mac/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows' : /Android/.test(ua) ? 'Android' : 'Browser';
}

function save(r) {
  const s = { token: r.token, userId: r.userId, username: r.username };
  localStorage.setItem(KEY, JSON.stringify(s));
  return s;
}

export async function login(username, password) {
  return save(await call({ action: 'login', username, password, device: device() }));
}

export async function signup(username, password, invite) {
  return save(await call({ action: 'signup', username, password, invite, device: device() }));
}

export async function changePassword(password, newPassword) {
  const s = current();
  await call({ action: 'changePassword', token: s.token, password, newPassword });
}

export async function logout() {
  const s = current();
  localStorage.removeItem(KEY);
  if (s) call({ action: 'logout', token: s.token }).catch(() => {});
}

// Used when the server says the session is no longer valid (e.g. password changed elsewhere).
export function forget() {
  localStorage.removeItem(KEY);
}

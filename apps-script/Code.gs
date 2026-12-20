/**
 * LifeLog server: accounts + sync, running in your Google account as an Apps Script web app.
 *
 * SETUP (once): paste this file into Extensions > Apps Script of an empty Google Sheet,
 * set INVITE_CODE below, then Deploy > New deployment > Web app
 * (Execute as: Me, Who has access: Anyone). Put the web app URL in config.js of the app.
 *
 * HOW ACCOUNTS WORK
 * - The sheet this script lives in keeps the account list (_users) and sign-in sessions (_sessions).
 * - Each account's data is stored in its own spreadsheet ("LifeLog data - <username>") in your Drive.
 * - Passwords are stored only as salted hashes, never as plain text.
 * - Every request is scoped to the signed-in account; one account can never read another's records.
 */
const INVITE_CODE = 'CHANGE-ME';     // friends need this code to create an account
const SESSION_DAYS = 365;            // how long a device stays signed in
const MAX_FAILS = 8;                 // wrong passwords before a 15-minute lock

const META = ['id', 'date', 'updatedAt', 'deleted', 'syncedAt', '_json'];
const USER_COLS = ['userId', 'username', 'salt', 'hash', 'spreadsheetId', 'createdAt', 'failCount', 'lockUntil'];
const SESSION_COLS = ['tokenHash', 'userId', 'expiresAt', 'createdAt', 'device'];

function doGet() {
  return ContentService.createTextOutput('LifeLog server is running.');
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    const body = JSON.parse(e.postData.contents);
    const fn = ACTIONS[body.action];
    if (!fn) return out({ ok: false, error: 'Unknown action' });
    return out(fn(body));
  } catch (err) {
    const msg = String(err && err.message ? err.message : err);
    return out({ ok: false, error: msg, code: msg === 'NOT_SIGNED_IN' ? 'NOT_SIGNED_IN' : undefined });
  } finally {
    lock.releaseLock();
  }
}

function out(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

const ACTIONS = {
  ping: function () {
    return { ok: true, app: 'lifelog', server: 2, inviteRequired: true, inviteSet: INVITE_CODE !== 'CHANGE-ME' };
  },

  signup: function (b) {
    if (INVITE_CODE === 'CHANGE-ME') throw new Error('The owner has not set an invite code in the server yet');
    if (String(b.invite || '').trim() !== INVITE_CODE) throw new Error('That invite code is not right');
    const username = cleanName(b.username);
    checkPassword(b.password);
    const users = table(adminSheet('_users', USER_COLS));
    if (users.rows.some(function (u) { return String(u.username).toLowerCase() === username; })) throw new Error('That username is taken');
    const userId = 'u_' + Utilities.getUuid().replace(/-/g, '').slice(0, 16);
    const salt = Utilities.getUuid();
    const data = SpreadsheetApp.create('LifeLog data - ' + username);
    const about = data.getSheets()[0];
    about.setName('_about');
    about.getRange(1, 1, 2, 1).setValues([['LifeLog data for ' + username], ['One tab per kind of record. See SCHEMA.md in the app for every field.']]);
    users.append({ userId: userId, username: username, salt: salt, hash: hashPw(salt, b.password), spreadsheetId: data.getId(), createdAt: Date.now(), failCount: 0, lockUntil: 0 });
    const token = newSession(userId, b.device);
    return { ok: true, token: token, userId: userId, username: username };
  },

  login: function (b) {
    const username = cleanName(b.username);
    checkPassword(b.password);
    const users = table(adminSheet('_users', USER_COLS));
    const u = users.rows.find(function (r) { return String(r.username).toLowerCase() === username; });
    if (!u) throw new Error('Username or password is wrong');
    if (Number(u.lockUntil) > Date.now()) throw new Error('Too many wrong passwords. Try again in 15 minutes.');
    if (hashPw(u.salt, b.password) !== u.hash) {
      const fails = Number(u.failCount || 0) + 1;
      users.update(u, { failCount: fails >= MAX_FAILS ? 0 : fails, lockUntil: fails >= MAX_FAILS ? Date.now() + 15 * 60 * 1000 : 0 });
      throw new Error('Username or password is wrong');
    }
    users.update(u, { failCount: 0, lockUntil: 0 });
    return { ok: true, token: newSession(u.userId, b.device), userId: u.userId, username: u.username };
  },

  logout: function (b) {
    const sessions = table(adminSheet('_sessions', SESSION_COLS));
    const h = sha(String(b.token || ''));
    sessions.rows.filter(function (s) { return s.tokenHash === h; }).forEach(function (s) { sessions.remove(s); });
    CacheService.getScriptCache().remove('s:' + h);
    return { ok: true };
  },

  changePassword: function (b) {
    const me = whoAmI(b.token);
    checkPassword(b.newPassword);
    const users = table(adminSheet('_users', USER_COLS));
    const u = users.rows.find(function (r) { return r.userId === me.userId; });
    if (hashPw(u.salt, b.password) !== u.hash) throw new Error('Current password is wrong');
    const salt = Utilities.getUuid();
    users.update(u, { salt: salt, hash: hashPw(salt, b.newPassword) });
    // sign out every other device; they must sign in with the new password
    const sessions = table(adminSheet('_sessions', SESSION_COLS));
    const keep = sha(String(b.token));
    sessions.rows.filter(function (s) { return s.userId === me.userId && s.tokenHash !== keep; }).forEach(function (s) {
      CacheService.getScriptCache().remove('s:' + s.tokenHash);
      sessions.remove(s);
    });
    return { ok: true };
  },

  sync: function (b) {
    const me = whoAmI(b.token);
    const ss = SpreadsheetApp.openById(me.spreadsheetId);
    const now = Date.now();
    const byType = {};
    (b.records || []).forEach(function (r) {
      if (!r || !r.id || !r.type || !/^[a-z][a-z0-9_]{0,40}$/.test(r.type)) return;
      (byType[r.type] = byType[r.type] || []).push(r);
    });
    Object.keys(byType).forEach(function (t) { upsert(ss, t, byType[t], now); });
    const since = Number(b.since);
    return { ok: true, serverTime: now, records: since >= 0 ? pull(ss, since) : [] };
  },
};

// ---------------- accounts ----------------
function cleanName(n) {
  const s = String(n || '').trim().toLowerCase();
  if (!/^[a-z0-9_.-]{3,30}$/.test(s)) throw new Error('Usernames are 3-30 letters, numbers, dots, dashes or underscores');
  return s;
}
function checkPassword(p) {
  const s = String(p || '');
  if (s.length < 6 || s.length > 200) throw new Error('Passwords need at least 6 characters');
}
function hashPw(salt, password) {
  let h = sha(salt + ':' + password);
  for (let i = 0; i < 500; i++) h = sha(salt + h);
  return h;
}
function sha(s) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s, Utilities.Charset.UTF_8)
    .map(function (b) { return ('0' + (b & 0xff).toString(16)).slice(-2); }).join('');
}
function newSession(userId, device) {
  const token = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
  table(adminSheet('_sessions', SESSION_COLS)).append({ tokenHash: sha(token), userId: userId, expiresAt: Date.now() + SESSION_DAYS * 86400000, createdAt: Date.now(), device: String(device || '').slice(0, 80) });
  return token;
}
function whoAmI(token) {
  if (!token) throw new Error('NOT_SIGNED_IN');
  const h = sha(String(token));
  const cache = CacheService.getScriptCache();
  const hit = cache.get('s:' + h);
  if (hit) return JSON.parse(hit);
  const s = table(adminSheet('_sessions', SESSION_COLS)).rows.find(function (r) { return r.tokenHash === h; });
  if (!s || Number(s.expiresAt) < Date.now()) throw new Error('NOT_SIGNED_IN');
  const u = table(adminSheet('_users', USER_COLS)).rows.find(function (r) { return r.userId === s.userId; });
  if (!u) throw new Error('NOT_SIGNED_IN');
  const me = { userId: u.userId, spreadsheetId: u.spreadsheetId };
  cache.put('s:' + h, JSON.stringify(me), 21600);
  return me;
}

// Small helper for header-row tables in the admin sheet
function adminSheet(name, cols) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    sh.getRange(1, 1, 1, cols.length).setValues([cols]).setFontWeight('bold');
    sh.setFrozenRows(1);
    sh.getRange(1, 1, 1000, cols.length).setNumberFormat('@');
  }
  return sh;
}
function table(sh) {
  const cols = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];
  const n = sh.getLastRow() - 1;
  const vals = n > 0 ? sh.getRange(2, 1, n, cols.length).getValues() : [];
  const rows = vals.map(function (v, i) {
    const o = { _row: i + 2 };
    cols.forEach(function (c, j) { o[c] = v[j]; });
    return o;
  }).filter(function (o) { return o[cols[0]] !== ''; });
  return {
    rows: rows,
    append: function (obj) { sh.getRange(sh.getLastRow() + 1, 1, 1, cols.length).setValues([cols.map(function (c) { return obj[c] === undefined ? '' : String(obj[c]); })]); },
    update: function (row, patch) {
      Object.keys(patch).forEach(function (k) { row[k] = patch[k]; });
      sh.getRange(row._row, 1, 1, cols.length).setValues([cols.map(function (c) { return row[c] === undefined ? '' : String(row[c]); })]);
    },
    remove: function (row) { sh.getRange(row._row, 1, 1, cols.length).setValues([cols.map(function () { return ''; })]); },
  };
}

// ---------------- per-user data ----------------
function dataSheet(ss, type) {
  let sh = ss.getSheetByName(type);
  if (!sh) {
    sh = ss.insertSheet(type);
    sh.getRange(1, 1, 1, META.length).setValues([META]).setFontWeight('bold');
    sh.setFrozenRows(1);
    sh.getRange('B:B').setNumberFormat('@');
    sh.getRange('F:F').setNumberFormat('@');
  }
  return sh;
}

function readable(v) {
  if (v === null || v === undefined) return '';
  if (typeof v === 'number' || typeof v === 'boolean') return v;
  let s = typeof v === 'string' ? v : JSON.stringify(v);
  if (s.length > 49000) s = s.slice(0, 49000);
  if (/^[=+\-@]/.test(s)) s = "'" + s; // never let text turn into a formula
  return s;
}

// One level of nesting becomes its own columns, e.g. n.calories, n.protein
function flat(data) {
  const o = {};
  Object.keys(data || {}).forEach(function (k) {
    const v = data[k];
    if (v && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length <= 30) {
      Object.keys(v).forEach(function (k2) { o[k + '.' + k2] = v[k2]; });
    } else o[k] = v;
  });
  return o;
}

function upsert(ss, type, recs, now) {
  const sh = dataSheet(ss, type);
  let header = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(String);
  const lastRow = sh.getLastRow();
  const existing = {};
  if (lastRow > 1) {
    sh.getRange(2, 1, lastRow - 1, 3).getValues().forEach(function (row, i) {
      existing[row[0]] = { row: i + 2, updatedAt: Number(row[2]) || 0 };
    });
  }
  const newKeys = [];
  recs.forEach(function (r) {
    r._flat = flat(r.data);
    Object.keys(r._flat).forEach(function (k) {
      if (header.indexOf(k) < 0 && newKeys.indexOf(k) < 0 && k.length < 60) newKeys.push(k);
    });
  });
  if (newKeys.length) {
    sh.getRange(1, header.length + 1, 1, newKeys.length).setValues([newKeys]).setFontWeight('bold');
    header = header.concat(newKeys);
  }
  const appends = [];
  recs.forEach(function (r) {
    const prev = existing[r.id];
    if (prev && prev.updatedAt >= Number(r.updatedAt)) return; // a newer copy is already here
    const rec = { id: r.id, type: r.type, date: r.date || null, data: r.data || {}, createdAt: r.createdAt || null, updatedAt: Number(r.updatedAt), deleted: r.deleted ? 1 : 0 };
    const json = JSON.stringify(rec);
    if (json.length > 49500) return; // too big for one cell; skipped rather than corrupted
    const row = header.map(function (h) {
      switch (h) {
        case 'id': return r.id;
        case 'date': return r.date || '';
        case 'updatedAt': return Number(r.updatedAt);
        case 'deleted': return r.deleted ? 1 : 0;
        case 'syncedAt': return now;
        case '_json': return json;
        default: return readable(r._flat[h]);
      }
    });
    if (prev && prev.row > 0) sh.getRange(prev.row, 1, 1, row.length).setValues([row]);
    else {
      appends.push(row);
      existing[r.id] = { row: -1, updatedAt: Number(r.updatedAt) };
    }
  });
  if (appends.length) sh.getRange(sh.getLastRow() + 1, 1, appends.length, header.length).setValues(appends);
}

function pull(ss, since) {
  const tz = ss.getSpreadsheetTimeZone();
  const res = [];
  ss.getSheets().forEach(function (sh) {
    const name = sh.getName();
    if (name.charAt(0) === '_' || sh.getLastRow() < 2) return;
    const header = sh.getRange(1, 1, 1, Math.min(sh.getLastColumn(), META.length)).getValues()[0];
    if (header[0] !== 'id' || header[5] !== '_json') return;
    sh.getRange(2, 1, sh.getLastRow() - 1, META.length).getValues().forEach(function (row) {
      if (!(Number(row[4]) > since)) return;
      let rec;
      try { rec = JSON.parse(row[5]); } catch (e) { return; }
      let date = row[1];
      if (date instanceof Date) date = Utilities.formatDate(date, tz, 'yyyy-MM-dd');
      rec.date = date || rec.date || null;
      rec.type = name;
      res.push(rec);
    });
  });
  return res;
}

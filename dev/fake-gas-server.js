// Runs apps-script/Code.gs unchanged against an in-memory fake of SpreadsheetApp, behind a local HTTP server.
const fs = require('fs');
const http = require('http');
const vm = require('vm');

class Range {
  constructor(sh, r, c, nr, nc) { Object.assign(this, { sh, r, c, nr, nc }); }
  getValues() {
    const out = [];
    for (let i = 0; i < this.nr; i++) {
      const row = [];
      for (let j = 0; j < this.nc; j++) row.push(this.sh.get(this.r + i, this.c + j));
      out.push(row);
    }
    return out;
  }
  setValues(v) {
    if (v.length !== this.nr || v.some((row) => row.length !== this.nc)) throw new Error(`setValues size mismatch ${v.length}x${v[0] && v[0].length} vs ${this.nr}x${this.nc}`);
    v.forEach((row, i) => row.forEach((val, j) => {
      if (typeof val === 'string' && val.length > 50000) throw new Error('cell over 50000 chars');
      this.sh.set(this.r + i, this.c + j, val);
    }));
    return this;
  }
  setFontWeight() { return this; }
  setFontSize() { return this; }
  setNumberFormat() { return this; }
}
class Sheet {
  setName(n) { this.name = n; }
  constructor(name) { this.name = name; this.cells = new Map(); this.maxR = 0; this.maxC = 0; }
  get(r, c) { return this.cells.has(`${r},${c}`) ? this.cells.get(`${r},${c}`) : ''; }
  set(r, c, v) { this.cells.set(`${r},${c}`, v); this.maxR = Math.max(this.maxR, r); this.maxC = Math.max(this.maxC, c); }
  getName() { return this.name; }
  getLastRow() { return this.maxR; }
  getLastColumn() { return this.maxC; }
  getRange(r, c, nr = 1, nc = 1) {
    if (typeof r === 'string') return new Range(this, 1, 1, 1, 1);
    return new Range(this, r, c, nr, nc);
  }
  setFrozenRows() {}
}
const crypto = require('crypto');
const books = {};
function makeBook(name) {
  const id = 'ss_' + crypto.randomBytes(6).toString('hex');
  const sheets = [];
  const b = {
    id, name, sheets,
    getId: () => id,
    getName: () => name,
    getSheetByName: (n) => sheets.find((s) => s.name === n) || null,
    insertSheet: (n, idx) => { const s = new Sheet(n); if (idx === 0) sheets.unshift(s); else sheets.push(s); return s; },
    getSheets: () => sheets,
    getSpreadsheetTimeZone: () => 'America/Los_Angeles',
  };
  books[id] = b;
  return b;
}
const ss = makeBook('LifeLog server');
const cacheStore = new Map();
const ctx = {
  SpreadsheetApp: { getActiveSpreadsheet: () => ss, create: (n) => { const b = makeBook(n); b.insertSheet('Sheet1'); return b; }, openById: (id) => { if (!books[id]) throw new Error('no book ' + id); return books[id]; } },
  CacheService: { getScriptCache: () => ({ get: (k) => cacheStore.get(k) || null, put: (k, v) => cacheStore.set(k, v), remove: (k) => cacheStore.delete(k) }) },
  ContentService: { createTextOutput: (t) => ({ t, setMimeType() { return this; } }), MimeType: { JSON: 'json' } },
  LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
  Utilities: {
    formatDate: (d) => d.toISOString().slice(0, 10),
    getUuid: () => crypto.randomUUID(),
    DigestAlgorithm: { SHA_256: 'sha256' }, Charset: { UTF_8: 'utf8' },
    computeDigest: (alg, str) => [...crypto.createHash('sha256').update(str, 'utf8').digest()].map((b) => (b > 127 ? b - 256 : b)),
  },
  JSON, Date, Number, String, Object, Math,
};
let code = fs.readFileSync(process.argv[2], 'utf8').replace("const INVITE_CODE = 'CHANGE-ME';", "const INVITE_CODE = 'climb-2026';");
vm.createContext(ctx);
vm.runInContext(code + '\nthis.doPost = doPost;', ctx);

http.createServer((req, res) => {
  const cors = { 'Access-Control-Allow-Origin': '*', 'Content-Type': 'application/json' };
  if (req.method === 'GET' && req.url === '/dump') {
    const dump = {};
    for (const b of Object.values(books)) {
      dump[b.name] = {};
      for (const s of b.sheets) dump[b.name][s.name] = { rows: s.getLastRow() - 1, header: new Range(s, 1, 1, 1, s.getLastColumn()).getValues()[0], firstRow: s.getLastRow() > 1 ? new Range(s, 2, 1, 1, s.getLastColumn()).getValues()[0] : null, all: s.getLastRow() > 1 ? new Range(s, 2, 1, s.getLastRow() - 1, s.getLastColumn()).getValues() : [] };
    }
    res.writeHead(200, cors); return res.end(JSON.stringify(dump));
  }
  let body = '';
  req.on('data', (d) => (body += d));
  req.on('end', () => {
    const out = ctx.doPost({ postData: { contents: body } });
    res.writeHead(200, cors);
    res.end(out.t);
  });
}).listen(8766, () => console.log('fake sheet on 8766'));

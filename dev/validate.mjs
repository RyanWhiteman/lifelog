// Static checks that catch the usual mistakes before any browser test: run `node dev/validate.mjs`
// (dev/check.sh runs it first). Exits 1 with a list of problems.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
globalThis.localStorage = { getItem() { return null; }, setItem() {}, removeItem() {} };
const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const imp = (f) => import(path.join(REPO, f));
const problems = [];
const bad = (m) => problems.push(m);

// 1. Versions match (phones only update when sw.js changes).
const cfg = fs.readFileSync(path.join(REPO, 'js/config.js'), 'utf8');
const sw = fs.readFileSync(path.join(REPO, 'sw.js'), 'utf8');
const av = (cfg.match(/APP_VERSION = '([^']+)'/) || [])[1];
const sv = (sw.match(/const VERSION = 'lifelog-([^']+)'/) || [])[1];
if (av !== sv) bad(`version mismatch: config.js ${av} vs sw.js ${sv} (run dev/bump.sh)`);

// 2. Every cached file exists, and every js file is cached.
const files = [...sw.matchAll(/'\.\/([^']*)'/g)].map((m) => m[1]).filter(Boolean);
for (const f of files) if (!fs.existsSync(path.join(REPO, f))) bad(`sw.js FILES lists missing file ${f}`);
const walk = (d) => fs.readdirSync(path.join(REPO, d), { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(`${d}/${e.name}`) : [`${d}/${e.name}`]);
for (const f of walk('js')) if (f.endsWith('.js') && !files.includes(f)) bad(`${f} is not in sw.js FILES (offline would break)`);

const { NUTRIENTS } = await imp('js/domain.js');
const KEYS = new Set(['calories', 'protein', ...NUTRIENTS.map((n) => n.key)]);

// 3. Food facts.
const { FOOD_FACTS } = await imp('js/foodfacts.js');
for (const [name, f] of Object.entries(FOOD_FACTS)) {
  if (name !== name.toLowerCase()) bad(`foodfacts '${name}': key must be lower case (as the food's name)`);
  if (!f.per && !f.perServing) bad(`foodfacts '${name}': needs per (grams) or perServing: true`);
  for (const k of Object.keys(f.n || {})) if (!KEYS.has(k)) bad(`foodfacts '${name}': unknown nutrient '${k}'`);
  for (const k of f.estimated || []) if (!(k in (f.n || {}))) bad(`foodfacts '${name}': estimated '${k}' not in n`);
  for (const [k, v] of Object.entries(f.n || {})) if (typeof v !== 'number' || !Number.isFinite(v) || v < 0) bad(`foodfacts '${name}': ${k} is not a number ≥ 0`);
}

// 4. Supplements.
const { SUPPLEMENT_STACKS } = await imp('js/supplements.js');
for (const s of SUPPLEMENT_STACKS) for (const it of s.items) for (const k of Object.keys(it.n || {})) if (!KEYS.has(k)) bad(`supplement '${it.name}': unknown nutrient '${k}'`);

// 5. Muscles.
const { MUSCLES, CATALOG } = await imp('js/muscles.js');
for (const [name, e] of Object.entries(CATALOG)) {
  if (name !== name.toLowerCase()) bad(`muscles '${name}': key must be lower case`);
  for (const m of [...(e.primary || []), ...(e.secondary || [])]) if (!MUSCLES[m]) bad(`muscles '${name}': unknown muscle '${m}'`);
}

// 6. Change list.
const { CHANGES } = await imp('js/changes.js');
const TYPES = new Set(['addHabit', 'editHabit', 'stopHabit', 'deleteHabit', 'addExercise', 'editExercise', 'removeExercise', 'setSetting']);
const seen = new Set();
for (const c of CHANGES) {
  if (!c.id || seen.has(c.id)) bad(`changes: missing or duplicate id ${c.id}`);
  seen.add(c.id);
  if (!TYPES.has(c.type)) bad(`changes ${c.id}: unknown type ${c.type}`);
  if (c.type === 'addHabit' && !c.habit?.name) bad(`changes ${c.id}: addHabit needs habit.name`);
  if (c.type === 'addExercise') {
    if (!c.exercise?.name || !c.exercise?.kind) bad(`changes ${c.id}: addExercise needs exercise.name and kind`);
    else if (!CATALOG[c.exercise.name.toLowerCase()]) bad(`changes ${c.id}: add '${c.exercise.name.toLowerCase()}' to CATALOG in js/muscles.js`);
  }
}

if (problems.length) { console.log('validate: ' + problems.length + ' problem(s)\n- ' + problems.join('\n- ')); process.exit(1); }
console.log(`validate: ok (v${av}; ${Object.keys(FOOD_FACTS).length} foods, ${Object.keys(CATALOG).length} exercises, ${CHANGES.length} changes)`);

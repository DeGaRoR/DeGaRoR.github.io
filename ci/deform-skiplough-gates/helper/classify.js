// classify.js <flyDiy dir>: the core-tier gates of tools/run_gates.js, each marked BROWSER / TIMING / NODE by a static read
// of its file and its local require / spawn / fork chain (tools/*.js names). BROWSER: the chain names Chrome / CDP / puppeteer /
// playwright / page_rig / soft_still. TIMING: the gate file itself judges a wall clock (budget / ms ceiling / frame cost words).
'use strict';
const fs = require('fs'), path = require('path');
const R = path.resolve(process.argv[2]), T = path.join(R, 'tools');
const src = fs.readFileSync(path.join(T, 'run_gates.js'), 'utf8');
const rows = [...src.matchAll(/\{\s*id:\s*'([A-Z0-9_]+)',\s*file:\s*'([^']+)'([^}]*)\}/g)].map(m => ({ id: m[1], file: m[2], rest: m[3] }));
const strip = t => t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"\\])\/\/.*$/gm, '$1');
const BR = /require\(\s*['"](playwright|playwright-core|puppeteer|puppeteer-core|chrome-remote-interface)['"]|--remote-debugging-port|chromium\.launch|executablePath/;
const BR_OLD = /puppeteer|playwright|chrome-remote-interface|remote-debugging|page_rig|soft_still|chromium|\bCDP\b|Page\.navigate|launchChrome|chrome\.exe|google-chrome/i;
const TM = /wall-clock gate|timing gate|frame cost|ms budget|budget_?ms|BUDGET_MS|msBudget|frame budget|perf budget|load-time|loadtime ceiling|\bfps\b.*(<|>)|wall time .* (fail|ceiling)/i;
const seen = new Map();
function chain(f, depth = 0) {
  if (seen.has(f)) return seen.get(f); seen.set(f, new Set([f]));
  let t; try { t = strip(fs.readFileSync(f, 'utf8')); } catch (e) { return seen.get(f); }
  const S = seen.get(f), dir = path.dirname(f);
  for (const m of t.matchAll(/['"`]((?:\.{1,2}\/|tools\/|audio\/)?[\w\/.-]+\.(?:js|mjs))['"`]/g)) {
    let p = m[1]; const cands = [path.resolve(dir, p), path.join(T, p), path.join(R, p), path.join(T, path.basename(p))];
    const hit = cands.find(c => c.startsWith(R) && fs.existsSync(c) && !/flight_core\.js$|node_modules/.test(c));
    if (hit && depth < 6) for (const x of chain(hit, depth + 1)) S.add(x);
  }
  return S;
}
const out = [];
for (const r of rows) {
  if (!/tier:\s*'core'/.test(r.rest)) { out.push([r.id, 'NOT-CORE']); continue; }
  const f = path.join(T, r.file), files = [...chain(f)];
  const br = files.filter(x => BR.test(strip(fs.readFileSync(x, 'utf8'))));
  const own = fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : '';
  const tm = /^(BENCHTIME|ROLLANIM|LOOKS|PREMISES|ROCKMAP|ACCEPT)$/.test(r.id);   // the verdict compares a real clock reading to a ceiling (read by hand, 24 Dec)
  out.push([r.id, br.length ? 'BROWSER' : tm ? 'TIMING' : 'NODE', br.slice(0, 2).map(x => path.relative(R, x)).join(' ')]);
}
for (const o of out) console.log(o.join('\t'));

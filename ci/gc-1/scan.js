// scan.js <tools dir> : run_gates.js's rows (read as TEXT, never required) and, per gate, whether its require chain reaches a browser
const fs = require('fs'), path = require('path'), T = path.resolve(process.argv[2]); const src = fs.readFileSync(path.join(T, 'run_gates.js'), 'utf8');
const rows = []; for (const m of src.matchAll(/\{\s*id:\s*'([^']+)',\s*file:\s*'([^']+)'[^}]*?tier:\s*'([^']+)'/g)) rows.push({ id: m[1], file: m[2], tier: m[3] });
const BR = /require\(\s*['"](playwright|puppeteer)[^'"]*['"]\s*\)|chromium\.launch|\/opt\/pw-browsers|remote-debugging-port|--headless/;
const memo = new Map();
function reach(file, depth, seen) { const f = path.resolve(T, file); if (seen.has(f) || !fs.existsSync(f)) return null; seen.add(f); let s; try { s = fs.readFileSync(f, 'utf8'); } catch (e) { return null; }
  if (BR.test(s)) return [path.basename(f)]; if (depth > 6) return null;
  const deps = new Set(); for (const m of s.matchAll(/require\(\s*(?:path\.(?:join|resolve)\(\s*(?:__dirname|T|TOOLS|ROOT\s*,\s*'tools')\s*,\s*)?['"](\.{0,2}\/?[A-Za-z0-9_\-./]+?)(?:\.js)?['"]/g)) { const d = m[1]; if (/^(fs|path|os|child_process|zlib|crypto|http|https|url|util|worker_threads|perf_hooks|inspector|events|stream|assert|vm|readline|net|buffer)$/.test(d)) continue; deps.add(d.replace(/^\.\//, '') + '.js'); }
  for (const m of s.matchAll(/(?:spawn|spawnSync|execFileSync|execFile|fork)\([^)]*?['"]([A-Za-z0-9_\-]+\.js)['"]/g)) deps.add(m[1]);
  for (const d of deps) { const r = reach(d, depth + 1, seen); if (r) return [path.basename(f), ...r]; } return null; }
const out = rows.map(r => ({ ...r, browser: reach(r.file, 0, new Set()) }));
console.log(JSON.stringify({ n: out.length, core: out.filter(r => r.tier === 'core').length, full: out.filter(r => r.tier !== 'core').length, browser: out.filter(r => r.browser).map(r => ({ id: r.id, tier: r.tier, chain: r.browser })), node: out.filter(r => !r.browser).map(r => r.id), tiers: [...new Set(out.map(r => r.tier))] }));

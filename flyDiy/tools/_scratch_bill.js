// scratch, never lands: every listed plane's weight, balance and design rows, loaded the game's way, one JSON line each.
//   node tools/_scratch_bill.js <out.jsonl> [n,n,...]
'use strict';
process.env.FLYDIY_JOIN_NOCACHE = '1';
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const FLY = path.join(__dirname, '..'), L = JSON.parse(fs.readFileSync(path.join(FLY, 'builds/lists/plane_lists.json'), 'utf8')).planes;
const r = (v, n) => typeof v === 'number' && isFinite(v) ? +v.toFixed(n) : null;
function one(q) {
  const C = require('./flight_core.js'), LB = require('./_load_build.js'), B = LB.loadBuild(q.file), s = B.spec;
  const d = C.buildGen(JSON.parse(JSON.stringify(s))), G = d.parts.ledger || {}, sec = {}; let empty = 0, cost = 0;
  for (const k in G) { if (!G[k].payload) empty += G[k].mass; cost += G[k].cost || 0; sec[k] = r(G[k].mass, 3); }
  let mx = 0, mm = 0; for (const n of d.nodes) { mx += n.p[0] * n.m; mm += n.m; }
  const sh = C.genShakedown(d), c = C.genDesignCheck(d, sh), rows = {}; for (const w of c.rows || c) rows[w.id] = [w.level, w.value];
  const R = C.genSystemsResolve ? C.genSystemsResolve(s) : {};
  return { n: q.n, name: q.name, empty: r(empty, 2), cost: Math.round(cost), mass: r(mm, 2), cgx: r(mx / mm, 4), margin: r(100 * sh.staticMargin, 2), marginAft: r(100 * sh.staticMarginAft, 2),
    Vs: r(sh.Vs, 3), to: r(sh.TORun, 1), flap: r(d.params && d.params.flaps ? d.params.flaps.ldg : null, 2), sec, rows, tier: R.tier || null, batt: !!R.hasBus, outfit: s.outfit || null, lights: (s.systems && s.systems.lights) || null, errors: (B.errors || []).length };
}
if (process.argv[2] === '--one') { const q = L.find(p => p.n === +process.argv[3]); process.stdout.write('\n@@' + JSON.stringify(one(q)) + '\n'); process.exit(0); }
const out = process.argv[2], want = process.argv[3] ? process.argv[3].split(',').map(Number) : null; fs.writeFileSync(out, '');
for (const q of L) {
  if (!q.file || (want && !want.includes(q.n))) continue;
  let o; try { const t = execFileSync(process.execPath, ['--max-old-space-size=4096', __filename, '--one', String(q.n)], { cwd: FLY, encoding: 'utf8', maxBuffer: 1 << 26, stdio: ['ignore', 'pipe', 'pipe'] }); o = JSON.parse(t.split('\n').filter(l => l.startsWith('@@')).pop().slice(2)); }
  catch (e) { o = { n: q.n, name: q.name, threw: String(e.stderr || e.message).slice(-400) }; }
  fs.appendFileSync(out, JSON.stringify(o) + '\n'); console.log(q.n, q.name, o.threw ? 'THREW' : o.empty + ' kg ' + o.margin + ' %');
}

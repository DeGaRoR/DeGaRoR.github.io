// SCRATCH, never for master: one hash a build of what the core resolves and builds from it. node tools/_scratch_same_spec.js <a flight_core.js> ; run on two cores and diff.
'use strict';
process.env.FLYDIY_STALE_OK = '1';
const fs = require('fs'), path = require('path'), cr = require('crypto'), C = require(path.resolve(process.argv[2])), R = path.join(__dirname, '..'), fl = []; (function w(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) w(p); else if (/json$/.test(e.name)) fl.push(p); } })(path.join(R, 'builds'));
const h = o => cr.createHash('sha1').update(JSON.stringify(o)).digest('hex').slice(0, 12); let n = 0;
for (const f of fl.sort()) { let j; try { j = JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { continue; } const s = j.spec || j; if (!s.wings && !s.wing) continue;
  for (const tw of [null, ['hTaper', 0.1], ['vTaper', 0.235], ['vTaper', 2], ['drawn', 1]]) { const q = C.genMigrateSpec(JSON.parse(JSON.stringify(s))); if (tw) q.tail = Object.assign({}, q.tail, { [tw[0]]: tw[1] }, tw[0] === 'drawn' ? { vTaper: 0.2, hTaper: 0.1 } : {});
    let o; try { const S = C.resolveSpec(q).spec; o = h(S) + (tw ? '' : ' ' + (d => h([d.nodes.map(x => [x.p, x.m]), d.beams.map(b => [b.a, b.b, b.A, b.k])]))(C.buildGen(q))); n++; } catch (e) { o = 'THREW ' + String(e.message).slice(0, 80); } console.log(path.basename(f) + ' ' + JSON.stringify(tw) + ' ' + o); } }
console.log('JOB END same-spec ' + n);

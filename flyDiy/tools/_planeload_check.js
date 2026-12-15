#!/usr/bin/env node
// _planeload_check.js - GATE PLANELOAD (A0 15 Dec, the user's 1660 log: 10.5 s and 11.3 s of JavaScript each time another
// aeroplane was opened; the user: "would be good to avoid a full freeze on loading a new plane"): AN OPENING STANDS THE
// AEROPLANE'S DRAWN MODEL ONCE, AND STANDS THE SAME AEROPLANE.
//
// garage.js loadSpec stands the flown aeroplane three times (the file's, the join's, the sync's). The picture it draws
// (CAGE_VISUAL) is frozen only in the third, so the first two dressed the new frame in the previous aeroplane's meshes and
// threw them away; they are now BARE (app.js setAircraft's `bare`): the new def, its sim and its numbers, no model.
//
// The page in node (tools/_page_node.js: dev.html, the real three.js over the recording GL), the Cessna on the stand, then
// opened from the garage list one after the other: the Cub, a floatplane, the Cub again, the Cub a third time at once (the
// same build: the sync has nothing to do, and the model is owed), a flying boat. The whole sequence twice, a process each:
// as it is, and with FLYDIY_LOAD_FULL (the three models of before).
//   1  every opening ends with a model on the stand, its own (the snapshot's), and nothing owed
//   2  one drawn model an opening
//   3  the same aeroplane as the full way, opening by opening: the export, the frame (every node's place and mass), the
//      numbers published for the editor (CG, mass, propellers, tip joint, gross weight), the drawn meshes' vertices
//   4  CONTROL: the full way makes more than one model on an opening of another aeroplane
//
//   node tools/_planeload_check.js    -> "GATE PLANELOAD: PASS|FAIL", exit 1 on FAIL     (--child [full]: one sequence, JSON)
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto'), { spawnSync } = require('child_process');
const ROOT = path.join(__dirname, '..');
const LIST = JSON.parse(fs.readFileSync(path.join(ROOT, 'builds/lists/plane_lists.json'), 'utf8')).planes;
const ORDER = [1, 25, 1, 1, 41];
const sha = s => crypto.createHash('sha1').update(s).digest('hex').slice(0, 12);
const canon = v => JSON.stringify(v, (k, x) => typeof x === 'number' ? (Number.isFinite(x) ? +x.toPrecision(9) : String(x))
  : x && typeof x === 'object' && !Array.isArray(x) && !ArrayBuffer.isView(x) ? Object.fromEntries(Object.keys(x).sort().map(q => [q, x[q]])) : x);

async function child(full) {
  const { openPage } = require('./_page_node.js');
  const storage = { 'flydiy.wip': fs.readFileSync(path.join(ROOT, 'builds/cessna172r_2026-11-08.json'), 'utf8') };
  const P = await openPage({ quiet: true, storage, query: 'town=0&fleet=0' }), W = P.win, out = [];
  await P.until(() => W.BOOT && W.BOOT.state === 'gone', 900000);
  await P.until(() => !!W.GARAGE_SPEC && !!W.CAGE_JOIN, 60000); await P.until(() => false, 5000);
  if (full) W.FLYDIY_LOAD_FULL = true;
  let ends = 0; const R0 = W.BENCH_RESTORE; W.BENCH_RESTORE = function () { ends++; return R0 ? R0.apply(this, arguments) : undefined; };   // (loadSpec's last line)
  for (const n of ORDER) {
    const row = LIST.find(p => p.n === n), m0 = W.FLYDIY_GEN_MODELS || 0, e0 = ends;
    W.GARAGE_SPEC.openListed(row);
    const opened = await P.until(() => ends > e0, 120000);
    const models = (W.FLYDIY_GEN_MODELS || 0) - m0;     // (read at once: a later commit's rebuild is not the opening's)
    const FP = W.FLIGHT_PROBE, model = FP.model(), def = FP.def(), H = crypto.createHash('sha1'); let meshes = 0, verts = 0;
    if (model) model.grp.traverse(o => { const a = o.geometry && o.geometry.attributes && o.geometry.attributes.position; if (!a) return; meshes++; verts += a.count;
      const q = new Int32Array(a.array.length); for (let i = 0; i < q.length; i++) q[i] = Math.round(a.array[i] * 1e5); H.update(Buffer.from(q.buffer)); });
    out.push({ n, name: row.name, opened: !!opened, models, model: !!model, own: !!(model && model.data === W.CAGE_VISUAL), meshes, verts, draw: H.digest('hex').slice(0, 12),
      exp: sha(canon(W.CAGE_JOIN.export())), frame: sha(canon(def.nodes.map(q => [q.p, q.m]))), mass: def.nodes.reduce((a, q) => a + q.m, 0),
      doors: canon([W.FLYDIY_CG_MODEL, W.FLYDIY_MASS_MODEL, W.FLYDIY_PROPS_MODEL, W.FLYDIY_TIPJOINT_MODEL, W.FLYDIY_LAST_GROSS]) });
    await P.until(() => false, 6000);                   // (the commit and the energy worker's answer, before the next)
  }
  console.log('PLANELOAD ' + JSON.stringify({ rows: out, errors: P.errors.filter(e => /^(script |timer: |frame: )/.test(e)).slice(0, 6) }));
  process.exit(0);
}
if (process.argv.includes('--child')) child(process.argv.includes('full')).catch(e => { console.error(e && e.stack || e); process.exit(1); });
else {
  let fails = 0; const ok = (c, m, x) => { console.log((c ? '  ok   ' : '  FAIL ') + m + (x !== undefined ? '  (' + x + ')' : '')); if (!c) fails++; };
  const go = full => { const r = spawnSync(process.execPath, ['--max-old-space-size=8192', __filename, '--child'].concat(full ? ['full'] : []), { encoding: 'utf8', maxBuffer: 1 << 28 });
    const m = /^PLANELOAD (.*)$/m.exec(r.stdout || ''); if (!m) console.log('  (no answer: ' + String(r.stderr || r.error || '').slice(-800) + ')'); return m ? JSON.parse(m[1]) : { rows: [], errors: ['no answer'] }; };
  console.log('GATE PLANELOAD');
  const A = go(false), F = go(true), N = ORDER.length, row = r => r.n + ' ' + r.name;
  ok(A.rows.length === N && F.rows.length === N && A.rows.concat(F.rows).every(r => r.opened), '0 both sequences opened every aeroplane', A.rows.length + ' and ' + F.rows.length + ' of ' + N);
  ok(!A.errors.length, '0b no error thrown on the page', A.errors.join('; ') || 'none');
  ok(A.rows.length === N && A.rows.every(r => r.model && r.own && r.verts > 1000), '1 every opening ends with its own drawn model on the stand', A.rows.map(r => row(r) + ': ' + r.meshes + ' meshes').join(', '));
  ok(A.rows.length === N && A.rows.every(r => r.models === 1), '2 one drawn model an opening', A.rows.map(r => r.models).join(' '));
  for (let i = 0; i < Math.min(A.rows.length, F.rows.length); i++) { const a = A.rows[i], f = F.rows[i], d = ['exp', 'frame', 'doors', 'draw', 'meshes', 'verts'].filter(k => a[k] !== f[k]);
    ok(!d.length, '3 opening ' + (i + 1) + ', ' + row(a) + ': the same aeroplane as the full way', d.length ? d.map(k => k + ' ' + String(a[k]).slice(0, 160) + ' against ' + String(f[k]).slice(0, 160)).join('; ') : a.mass.toFixed(1) + ' kg, ' + a.verts + ' vertices'); }
  ok(F.rows.length === N && F.rows[0].models > 1 && F.rows[1].models > 1, '4 CONTROL the full way makes more than one', F.rows.map(r => r.models).join(' '));
  console.log('GATE PLANELOAD: ' + (fails ? 'FAIL' : 'PASS')); process.exit(fails ? 1 : 0);
}

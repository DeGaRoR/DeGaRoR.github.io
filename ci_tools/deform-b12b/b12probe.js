#!/usr/bin/env node
// b12 probe (Deform, 27 Dec; never a gate as is): THE COWL STAYS OFF AFTER A CRASH. The page in node (DMGHEAL's set-up),
// the user's Cub, a 30 m/s strike on a trunk DEAD AHEAD (the nose); at each stage the cowl's drawn triangles collapsed
// (model.data.debris 'cowl' ranges on model.wreckBuild.meshes0) and the skin records on those indexes: their idx0 null,
// or holding collapsed cowl triangles (a record whose first event came after the cowl's release took the collapsed
// index as its "as built" - every later heal writes the hole back).
//   node b12probe.js  (cwd = the tree's flyDiy, built)   [--off=1: offset of the trunk in m] [--crashes=3]
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = process.cwd();
const argv = process.argv.slice(2);
const arg = (k, d) => { const a = argv.find(x => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const BUILD = arg('build', 'builds/cub_2026-09-20_corrected.json'), OFF = +arg('off', '0'), V = +arg('v', '30');
function cowlState(W) {
  const m = W.FLIGHT_PROBE.model(); if (!m) return { model: false };
  const B = m.wreckBuild, deb = ((m.data && m.data.debris) || []).filter(r => r[0] === 'cowl');
  const out = { ranges: deb.length, tris: 0, cut: 0, recs: 0, recNull: 0, recPoison: 0, recPoisonTris: 0, recIdxCut: 0, wb: !!B };
  if (!B) return out;
  const byIx = new Map();
  for (const [, key, v0, v1] of deb) { const mh = B.meshes0[key]; if (!mh || !mh.geometry || !mh.geometry.index) continue;
    const ix = mh.geometry.index.array; let L = byIx.get(ix); if (!L) byIx.set(ix, L = []);
    for (let t = v0 / 3; t < v1 / 3; t++) { L.push(t); out.tris++; if (ix[t*3] === ix[t*3+1] && ix[t*3+1] === ix[t*3+2]) out.cut++; } }
  const recs = new Set((m.brk && m.brk.allRecs) || []);
  for (const R of recs) { const L = byIx.get(R.idx); if (!L) continue; out.recs++;
    if (!R.idx0) { out.recNull++; continue; }
    let p = 0; for (const t of L) { const a = R.idx0[t*3]; if (a === R.idx0[t*3+1] && a === R.idx0[t*3+2]) p++; }
    if (p) { out.recPoison++; out.recPoisonTris += p; } }
  return out;
}
async function main() {
  const { openPage } = require(path.join(ROOT, 'tools', '_page_node.js'));
  const R = { errors: [], stages: [] };
  const storage = { 'flydiy.wip': fs.readFileSync(path.join(ROOT, BUILD), 'utf8') };
  const P = await openPage({ quiet: true, storage, query: 'simw=1&damage=1', workers: /sim_host\.js/ });
  const W = P.win;
  await P.until(() => W.BOOT && W.BOOT.state === 'gone', 600000);
  if (arg('old', '') === '1') W.FLYDIY_B12_OLD = true;   // (the fix's selftest: the collapse as it was)
  const tripN = () => (W.FLYDIY_TRIPS || []).length;
  const tripDone = (kind, n0) => { const T = W.FLYDIY_TRIPS || []; const t = T[T.length - 1]; return T.length > n0 && !!(t && t.kind === kind && t.done && W.BOOT.state === 'gone'); };
  const SW = () => W.FLYDIY_SIMW || null;
  const live = () => { const s = SW() && SW().state(); return !!(s && s.phase === 'live' && s.flight && s.flight.live); };
  const FP = W.FLIGHT_PROBE, DS = () => (W.FLYDIY_DMG_STATE ? W.FLYDIY_DMG_STATE() : null);
  const stage = (nm, x) => { const s = Object.assign({ stage: nm, sameModel: FP.model() === m0 }, x || {}, cowlState(W)); R.stages.push(s); console.log(JSON.stringify(s)); };
  { const n0 = tripN(); W.document.getElementById('bGo').click(); await P.until(() => tripDone('rollout', n0), 900000);
    const RD = FP.renderer(); RD.render = function () {}; if (RD.shadowMap) RD.shadowMap.render = function () {};
    for (let i = 0; i < 600 && !live(); i++) await P.frames(1); }
  const m0 = FP.model();
  stage('rolled out');
  let k = 0;
  const strike = async () => {
    FP.setManual(true);
    const sim = FP.sim(), world = FP.world(), [xA] = sim.axes(), hl = Math.hypot(xA[0], xA[2]), fx = -xA[0] / hl, fz = -xA[2] / hl;
    const c = sim.cgPos(), g = world.terrainH(c[0], c[2]); let yMin = Infinity; for (let i = 1; i < sim.p.length; i += 3) yMin = Math.min(yMin, sim.p[i]);
    let placed = false; FP.place({ at: [c[0], g + 2 + (c[1] - yMin), c[2]], zeroV: true, dv: [V * fx, 0, V * fz] }).then(() => { placed = true; });
    await P.until(() => placed, 60000);
    const c2 = sim.cgPos(), tx = c2[0] + fx * 30 - fz * OFF, tz = c2[2] + fz * 30 + fx * OFF, gt = world.terrainH(tx, tz), id = 'fill:b12_' + (k++);
    world.treeHits.set(id, [tx, tz, gt, 0.4, gt + 12]); sim.ctl.thr = 0;
    const tA = sim.t; let br = 0;
    for (let f = 0; f < 6 * 60 + 600 && sim.t - tA < 6; f++) { await P.frames(1); const D = DS(); br = Math.max(br, D && D.br ? D.br.length : 0); }
    world.treeHits.drop ? world.treeHits.drop(id) : world.treeHits.delete && world.treeHits.delete(id);
    return { br };
  };
  const flyAgain = async () => {
    if (!FP.over()) FP.endFlight('crashed');
    for (let i = 0; i < 5; i++) await P.frames(1);
    const go = W.document.getElementById('bGo'); if (go) go.click();
    for (let i = 0; i < 400; i++) { await P.frames(1); const D = DS(); if (!FP.over() && live() && !(D && D.br && D.br.length)) break; }
    for (let i = 0; i < 30; i++) await P.frames(1);
    const D = DS(); return { live: live(), over: FP.over(), br: D && D.br ? D.br.length : null };
  };
  const N = +arg('crashes', '3');
  for (let j = 1; j <= N; j++) {
    stage('crash ' + j, await strike());
    stage('fly again ' + j, await flyAgain());
  }
  // the shed path: a crash, the shed, roll out
  stage('crash S', await strike());
  { const n0 = tripN(); const b = W.document.getElementById('bHangar2'); if (b) { b.click(); await P.until(() => tripDone('rollin', n0), 900000); } for (let i = 0; i < 30; i++) await P.frames(1); }
  stage('in the shed');
  { const n0 = tripN(); W.document.getElementById('bGo').click(); await P.until(() => tripDone('rollout', n0), 900000); for (let i = 0; i < 600 && !live(); i++) await P.frames(1); }
  for (let i = 0; i < 30; i++) await P.frames(1);
  stage('rolled out again', { live: live() });
  const s1 = SW() ? SW().state() : null;
  R.workerErrors = s1 && s1.errors ? s1.errors.slice(0, 10) : [];
  R.errors = P.errors.filter(e => !/impostor bake/.test(e)).slice(0, 20);
  console.log('errors ' + JSON.stringify(R.errors).slice(0, 600) + ' worker ' + JSON.stringify(R.workerErrors).slice(0, 300));
  P.close(); process.exit(0);
}
main().catch(e => { console.error('b12probe: ' + (e && e.stack || e)); process.exit(2); });

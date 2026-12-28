// WS-734 check (Game; run by GATE DMGWRECKBIND, tools/_dmg_wreckbind_check.js): the DMGPAGEW crash (the user's Cub, the page in node, the worker, CPU riding so the drawn positions are
// readable), then at three moments, each taken PAUSED (one state; see moment below) - 1 s after the first break (moving), 5 s after (settling), 6 s into the lying - the drawn
// positions of every mesh as the picture keeps them, against the same picture posed WHOLE (window.FLYDIY_WRECKQ = false for one
// picture): what a queue picture keeps must be what a full re-pose would draw (max vertex gap, mm). The same gap measured
// between two full poses in a row is the natural jitter it is compared with. Plus the profile's counts (queue pictures, kept).
//   node tools/wreckq_check.js --out=<json> [--off] [--root=<flyDiy>]   (--off: the switch off all along, the before)
'use strict';
const fs = require('fs'), path = require('path');
const argv = process.argv.slice(2), arg = (k, d) => { const a = argv.find(x => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const ROOT = arg('root', path.join(__dirname, '..')), OUT = arg('out'), OFF = argv.includes('--off');
(async () => {
  const { openPage } = require(path.join(ROOT, 'tools/_page_node.js'));
  const GATE_DAY = { cloudCover: 0.25, cloudType: 'cu', cloudUpper: null, wind: { kts: 1, dirDeg: 131, gust: 0, refH: 10 }, oatC: 22, qnhPa: 101800, dewC: 8,
    diurnalC: 8, lapse: 'mixed', mixH: 1900, inversion: { dT: 3, thick: 200 }, turbidity: 2.8 };
  const storage = { 'flydiy.wip': fs.readFileSync(path.join(ROOT, 'builds/cub_2026-09-20_corrected.json'), 'utf8'), 'flydiy.day.v3': JSON.stringify(GATE_DAY) };
  const R = { off: OFF, moments: [], errors: [] };
  const P = await openPage({ quiet: true, storage, query: 'simw=1&damage=1&day=2026-06-21T17:00', workers: /sim_host\.js/ });
  const W = P.win;
  await P.until(() => W.BOOT && W.BOOT.state === 'gone', 600000);
  W.document.getElementById('bGo').click();
  const tripDone = () => { const T = W.FLYDIY_TRIPS; const t = T && T[T.length - 1]; return !!(t && t.kind === 'rollout' && t.done && W.BOOT.state === 'gone'); };
  await P.until(() => (W.FLYDIY_TRIPS ? tripDone() : (W.BOOT.state === 'gone' && W.BOOT.set === 'rollout')), 900000);
  const FP = W.FLIGHT_PROBE, SW = W.FLYDIY_SIMW || null, RD = FP.renderer();
  RD.render = function () {}; if (RD.shadowMap) RD.shadowMap.render = function () {};
  const live = () => { const s = SW && SW.state(); return !!(s && s.phase === 'live' && s.flight && s.flight.live); };
  for (let i = 0; i < 600 && !live(); i++) await P.frames(1);
  if (!live()) { R.errors = ['not live'].concat(P.errors.slice(0, 10)); fs.writeFileSync(OUT, JSON.stringify(R)); P.close(); process.exit(0); }
  W.FLYDIY_WRECK = true; W.FLYDIY_SKINBREAK = true; W.FLYDIY_WRECK_FAST = true; W.FLYDIY_SKINGPU = false;
  W.FLYDIY_WRECKQ = OFF ? false : true;
  FP.setManual(true);
  const sim = FP.sim(), world = FP.world();
  const [xA] = sim.axes(), hl = Math.hypot(xA[0], xA[2]), fx = -xA[0] / hl, fz = -xA[2] / hl, V = 30, D = 40;
  const c = sim.cgPos(), g = world.terrainH(c[0], c[2]); let yMin = Infinity; for (let i = 1; i < sim.p.length; i += 3) yMin = Math.min(yMin, sim.p[i]);
  let placed = false; FP.place({ at: [c[0], g + 4 + (c[1] - yMin), c[2]], zeroV: true, dv: [V * fx, 0, V * fz] }).then(() => { placed = true; });
  await P.until(() => placed, 60000);
  const c2 = sim.cgPos(), tx = c2[0] + fx * D, tz = c2[2] + fz * D, gt = world.terrainH(tx, tz);
  world.treeHits.set('fill:dmgpagew', [tx, tz, gt, 0.3, gt + 10]); sim.ctl.thr = 0;
  // the drawn positions: every mesh's position array of the flown model (copies)
  const snap = () => { const M = FP.model(), out = []; M.grp.traverse(o => { if (o.isMesh && o.geometry && o.geometry.attributes && o.geometry.attributes.position) out.push(Float32Array.from(o.geometry.attributes.position.array)); }); return out; };
  const gap = (A, B) => { let m = 0, n = 0; for (let k = 0; k < Math.min(A.length, B.length); k++) { const a = A[k], b = B[k]; if (a.length !== b.length) { n++; continue; }
    for (let i = 0; i < a.length; i += 3) { const d = Math.hypot(a[i] - b[i], a[i + 1] - b[i + 1], a[i + 2] - b[i + 2]); if (d > m) m = d; } } return { mm: +(m * 1000).toFixed(3), sizeDiff: n, meshes: A.length }; };
  // (28 Dec, the gate's first cloud run: +1 s 266 mm kept against 245 mm whole) A, B and C were three pictures of a wreck still
  // tumbling, so each gap was one picture of the wreck's MOTION (~245 mm at +1 s) and the two gaps differed by the change in that
  // motion, not by anything the queue kept. THE MOMENT IS NOW TAKEN PAUSED (the game's own Pause: the worker's clock stops,
  // SIMW.idle, and the pose still runs every picture), so A, B and C are pictures of ONE state: the queue pictures run on it
  // (poseModel's still), A is what they kept, B and C are two whole re-poses of the same state. Kept = whole is cure A's claim;
  // whole vs whole is ~0. queued = the queue pictures seen in the pause (0: that moment proved nothing, said so in the gate)
  const bP = W.document.getElementById('bPause');
  const moment = async name => {
    bP.click(); await P.frames(2);
    if (W.FLYDIY_DMG_PROF) W.FLYDIY_DMG_PROF(true);
    await P.frames(6);
    const pr0 = W.FLYDIY_DMG_PROF ? W.FLYDIY_DMG_PROF() : null, tM = sim.t;
    const A = snap(); const was = W.FLYDIY_WRECKQ; W.FLYDIY_WRECKQ = false; await P.frames(1); const B = snap(); await P.frames(1); const C = snap(); W.FLYDIY_WRECKQ = was;
    const held = sim.t === tM;
    bP.click(); await P.frames(1);
    R.moments.push({ name, t: +(tM - tA).toFixed(2), held, queued: pr0 && pr0.still ? pr0.still.queue | 0 : null, kept: pr0 && pr0.still ? pr0.still.kept | 0 : null,
      keptVsWhole: gap(A, B), wholeVsWhole: gap(B, C), prof: pr0 && { still: pr0.still, why: pr0.why, rested: pr0.rested, frames: pr0.frames, bind: pr0.bind } });
    if (W.FLYDIY_DMG_PROF) W.FLYDIY_DMG_PROF(true);
  };
  const tA = sim.t; let firstT = null; if (W.FLYDIY_DMG_PROF) W.FLYDIY_DMG_PROF(true);
  const want = [1, 5, 11]; let wi = 0;
  // (28 Dec: the cloud worker reached +5 s and not +11 s in 1800 pictures - its sim time a picture is shorter) 5400 pictures, the end said
  let f = 0; const w0 = Date.now();   // ...and at most 480 s of wall after the crash is set (the gate's wall is 900 s a shard)
  for (; f < 60 * 90 && wi < want.length && Date.now() - w0 < 480000; f++) {
    await P.frames(1);
    const DS = W.FLYDIY_DMG_STATE ? W.FLYDIY_DMG_STATE() : null; if (firstT == null && DS && DS.br && DS.br.length) firstT = sim.t;
    if (firstT != null && sim.t - firstT >= want[wi]) { await moment('+' + want[wi] + ' s'); wi++; }
  }
  R.firstT = firstT == null ? null : +(firstT - tA).toFixed(2); R.pictures = f; R.simEnd = +(sim.t - tA).toFixed(2); R.wallS = Math.round((Date.now() - w0) / 1000);
  R.errors = P.errors.filter(e => !/impostor bake/.test(e)).slice(0, 20);
  fs.writeFileSync(OUT, JSON.stringify(R, null, 1)); P.close(); process.exit(0);
})().catch(e => { try { fs.writeFileSync(OUT, JSON.stringify({ fatal: String(e && e.stack || e) })); } catch (e2) {} process.exit(1); });

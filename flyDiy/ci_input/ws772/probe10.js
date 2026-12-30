// WS-772 PROBE 10 (read-only, A0 29 Dec): every water start puts the hull's LOWEST contact 1 cm over the water (sim.reset: the
// lowest node less its radius 1 cm clear, placeAtAerodrome + the lane's elev) and it falls in: 9-10 x its weight at frame 13-14.
// What does be103 do when it starts AT ITS FLOATING POSE instead? The pose is measured, not typed: a fresh core sim (page def +
// damage, page world, reset(0), placeAtAerodrome on the page's lane) settled 600 steps; then, at the page's roll-out end:
//   W0  the page's loop as it is (the control)
//   W1  the page's sim moved straight down by the settled sim's cg drop (the attitude as built), v 0, then the page's loop
//   W2  the page's sim given the settled sim's whole pose (every node), v 0, then the page's loop
//   C1  a fresh core sim, damageProbe, from the start as it is: every member's peak over its strength (top 6), buoyancy peak
//   C2  the same from W1's pose      C3  the same from W2's pose
// 300 frames each (5 s): the buoyancy's peak (kg, its frame), yields, breaks, the first break, cg at the end.
// Usage: node probe10.js [--build a.json] [--modes W0,W1,W2,C1,C2,C3]      (from flyDiy/; each mode in its own process)
'use strict';
const fs = require('fs'), path = require('path'), { spawn } = require('child_process');
const ROOT = process.cwd(), argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const BUILD = opt('build', 'builds/boatlab/be103.json'), MODES = opt('modes', 'W0,W1,W2,C1,C2,C3').split(','), NF = 300;
const r3 = v => v == null ? null : Math.round(v * 1000) / 1000;
async function run(mode) {
  const C = require(path.join(ROOT, 'tools', 'flight_core.js'));
  const { openPage } = require(path.join(ROOT, 'tools', '_page_node.js'));
  const P = await openPage({ quiet: true, storage: { 'flydiy.wip': fs.readFileSync(path.join(ROOT, BUILD), 'utf8') }, query: 'simw=0' });
  const W = P.win, rec = { mode, build: BUILD };
  await P.until(() => W.BOOT && W.BOOT.state === 'gone', 600000);
  W.document.getElementById('bGo').click(); await P.frames(10);
  const ld = W.document.getElementById('edLaunch'); if (ld && !ld.hidden) { const b = ld.querySelector('button[data-k=water]'); if (b) b.click(); }
  const tripDone = () => { const t = W.FLYDIY_TRIPS && W.FLYDIY_TRIPS[W.FLYDIY_TRIPS.length - 1]; return !!(t && t.kind === 'rollout' && t.done && W.BOOT.state === 'gone'); };
  await P.until(() => W.FLYDIY_TRIPS ? tripDone() : (W.BOOT.state === 'gone' && W.BOOT.set === 'rollout'), 900000);
  const FP = W.FLIGHT_PROBE, ps = FP.sim(), pDef = FP.def(), pW = FP.world();
  const tag = bi => pDef.nodes[pDef.beams[bi].a].tag + '-' + pDef.nodes[pDef.beams[bi].b].tag + ':' + (pDef.beams[bi].cls || '');
  const wet = a => a && (typeof C.stripSurface === 'function' ? C.stripSurface(a).cls === 'water' : a.kind === 'water');
  const sea = (pW.aerodromes || []).find(wet) || { hdg: Math.PI / 2, spawn: [0, 1285], elev: 0 };
  const fresh = probe => { const s = C.makeSim(Object.assign({}, pDef, { params: Object.assign({}, pDef.params, { damage: true, damageProbe: !!probe }) }), pW); s.reset(0); C.placeAtAerodrome(s, sea); s.ctl.thr = 0; return s; };
  const cgY = s => s.cgPos()[1];
  // the floating pose, measured: a fresh sim (damage off by probe: nothing breaks while it settles) settled 600 steps
  const st = fresh(true), cg0 = cgY(st); for (let i = 0; i < 600; i++) st.step(1 / 60);
  let vMax = 0; for (let i = 0; i < st.n * 3; i++) vMax = Math.max(vMax, Math.abs(st.v[i]));
  const settled = Float64Array.from(st.p), dY = cgY(st) - cg0;
  rec.settle = { cg0: r3(cg0), cg1: r3(cgY(st)), dY: r3(dY), vMax: r3(vMax), pageCg0: r3(cgY(ps)), sea: sea.id || null };
  const lower = s => { for (let i = 0; i < s.n; i++) s.p[i * 3 + 1] += dY; s.v.fill(0); };
  const pose = s => { for (let i = 0; i < s.n * 3; i++) s.p[i] = settled[i]; s.v.fill(0); };
  const buoy = s => { try { return s.hydro.floats.reduce((a, x) => a + x.out.F[1], 0) / 9.81; } catch (e) { return null; } };
  let s = ps;
  if (mode[0] === 'C') { s = fresh(true); if (mode === 'C2') lower(s); if (mode === 'C3') pose(s); }
  else { if (mode === 'W1') lower(ps); if (mode === 'W2') pose(ps); }
  rec.at0 = { cg: r3(cgY(s)), buoyKg: r3(buoy(s)), t: r3(s.t) };
  let bMax = -1, bAt = -1, first = null;
  for (let f = 0; f < NF; f++) {
    if (mode[0] === 'W') await P.frames(1); else s.step(1 / 60);
    const b = buoy(s); if (b != null && b > bMax) { bMax = b; bAt = f; }
    const D = s.damage ? s.damage() : {}; if (D && D.breaks > 0 && first == null) first = { f, beam: D.firstBreak && D.firstBreak.beam, tag: D.firstBreak && tag(D.firstBreak.beam) };
  }
  const D = s.damage ? s.damage() : {};
  rec.end = { buoyPeakKg: r3(bMax), peakFrame: bAt, weightKg: r3(s.totalM), ratio: r3(bMax / s.totalM), yields: D.yields || 0, breaks: D.breaks || 0, first, cg: r3(cgY(s)) };
  if (mode[0] === 'C') { const PK = s.damagePeak(), top = [];
    if (PK) for (let bi = 0; bi < pDef.beams.length; bi++) { const r = Math.max(PK.t[bi] || 0, PK.c[bi] || 0); if (r > 0) top.push([r, bi]); }
    top.sort((a, b) => b[0] - a[0]); rec.peakTop = top.slice(0, 6).map(([r, bi]) => bi + ':' + tag(bi) + ':' + r3(r) + (PK.t[bi] >= PK.c[bi] ? 't' : 'c'));
    rec.peak591 = PK ? { t: r3(PK.t[591]), c: r3(PK.c[591]) } : null; }
  return rec;
}
(async () => {
  if (argv[0] === '--run') { try { console.log('P10 ' + JSON.stringify(await run(argv[1]))); process.exit(0); } catch (e) { console.error(e && e.stack || e); process.exit(1); } }
  for (const m of MODES) await new Promise(res => { const c = spawn(process.execPath, ['--max-old-space-size=6144', __filename, '--run', m, '--build', BUILD], { stdio: ['ignore', 'inherit', 'inherit'], cwd: ROOT }); c.on('exit', code => { console.log('MODE ' + m + ' exit ' + code); res(); }); });
})();

// WS-772 PROBE 8 (read-only): be103 breaks its root sponson tie 591 at 0.226 s of the GAME's water start (ws772-5/7), while the
// core's own water start from the very same pose (cg 0.816, survey ws772-1) settles to 0.502 with every member under 13 % of its
// strength, and the page's own sim stepped by hand (ws772-4) breaks nothing. ws772-7: the masses are the same to the gram; the
// buoyancy spikes to 9149 kg (9 x the weight) at frame 14 in the page. What, in the page's frame, does it?
// One node page per mode (_page_node.js, virtual clock, no Chrome), up to the water start's roll-out end, then 30 frames/steps:
//   A  the page's loop as it is (the control: breaks at 0.226 s?)
//   B  the page's loop, the pilot's update a no-op (ap.t still counts): the pilot or the rest of the frame?
//   D  by hand: ap.update(1/60) then sim.step(1/60), the page's loop not run: the pilot alone on the page's sim
//   E  by hand: sim.step(1/60) only (ws772-4 again, traced)
//   F  a fresh core sim (page def + damage, page world, reset(0), placeAtAerodrome on the page's lane), sim.step(1/60)
// Each frame: cg height, buoyancy (kg), yields, breaks, first break, every ctl key that changed, the damage record's numbers.
// Usage: node probe8.js [--build a.json] [--modes A,B,D,E,F]      (from flyDiy/; each mode in its own process)
'use strict';
const fs = require('fs'), path = require('path'), { spawn } = require('child_process');
const ROOT = process.cwd(), argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const BUILD = opt('build', 'builds/boatlab/be103.json'), MODES = opt('modes', 'A,B,D,E,F').split(',');
const r3 = v => v == null ? null : Math.round(v * 1000) / 1000;
async function run(mode) {
  const C = require(path.join(ROOT, 'tools', 'flight_core.js'));
  const { openPage } = require(path.join(ROOT, 'tools', '_page_node.js'));
  const P = await openPage({ quiet: true, storage: { 'flydiy.wip': fs.readFileSync(path.join(ROOT, BUILD), 'utf8') }, query: 'simw=0' });
  const W = P.win, rec = { mode, build: BUILD };
  await P.until(() => W.BOOT && W.BOOT.state === 'gone', 600000);
  W.document.getElementById('bGo').click(); await P.frames(10);
  const ld = W.document.getElementById('edLaunch'); if (ld && !ld.hidden) { const b = ld.querySelector('button[data-k=water]'); rec.launch = b ? 'water' : 'no water button'; if (b) b.click(); }
  const tripDone = () => { const t = W.FLYDIY_TRIPS && W.FLYDIY_TRIPS[W.FLYDIY_TRIPS.length - 1]; return !!(t && t.kind === 'rollout' && t.done && W.BOOT.state === 'gone'); };
  await P.until(() => W.FLYDIY_TRIPS ? tripDone() : (W.BOOT.state === 'gone' && W.BOOT.set === 'rollout'), 900000);
  const FP = W.FLIGHT_PROBE, ps = FP.sim(), pDef = FP.def(), pW = FP.world(), ap = FP.ap();
  const tag = bi => pDef.nodes[pDef.beams[bi].a].tag + '-' + pDef.nodes[pDef.beams[bi].b].tag;
  let s = ps;
  if (mode === 'F') {
    s = C.makeSim(Object.assign({}, pDef, { params: Object.assign({}, pDef.params, { damage: true }) }), pW); s.reset(0);
    const wet = a => a && (typeof C.stripSurface === 'function' ? C.stripSurface(a).cls === 'water' : a.kind === 'water');
    const sea = (pW.aerodromes || []).find(wet) || { hdg: Math.PI / 2, spawn: [0, 1285], elev: 0 };
    C.placeAtAerodrome(s, sea); s.ctl.thr = 0; rec.sea = sea.id || null;
  }
  let apCalls = 0;
  if (mode === 'B') { const u0 = ap.update; ap.update = function (dt) { apCalls++; ap.t += dt; }; rec.patched = ap.update !== u0; }
  const buoy = q => { try { return r3(q.hydro.floats.reduce((a, x) => a + x.out.F[1], 0) / 9.81); } catch (e) { return null; } };
  const ctlSnap = q => { const o = {}; for (const k of Object.keys(q.ctl || {})) { const v = q.ctl[k]; o[k] = (typeof v === 'number') ? r3(v) : v; } return o; };
  const dmgNum = q => { const D = q.damage ? q.damage() : {}, o = {}; for (const k of Object.keys(D || {})) if (typeof D[k] === 'number' || typeof D[k] === 'boolean') o[k] = typeof D[k] === 'number' ? r3(D[k]) : D[k]; return o; };
  rec.at0 = { cg: s.cgPos().map(r3), buoyKg: buoy(s), t: r3(s.t), ctl: ctlSnap(s), dmg: dmgNum(s), phase: ap.phase, apT: r3(ap.t) };
  const T = []; let prev = rec.at0.ctl;
  for (let f = 0; f < 30; f++) {
    if (mode === 'A' || mode === 'B') await P.frames(1);
    else { if (mode === 'D') ap.update(1 / 60); s.step(1 / 60); }
    const c = ctlSnap(s), dc = {}; for (const k of Object.keys(c)) if (JSON.stringify(c[k]) !== JSON.stringify(prev[k])) dc[k] = c[k]; prev = c;
    const D = s.damage ? s.damage() : {};
    T.push({ f, t: r3(s.t), cg: r3(s.cgPos()[1]), buoyKg: buoy(s), y: D.yields || 0, b: D.breaks || 0,
      fb: D.firstBreak ? D.firstBreak.beam + ':' + tag(D.firstBreak.beam) + ':' + D.firstBreak.how + '@' + r3(D.firstBreak.t) : null, dctl: dc, dmg: dmgNum(s) });
  }
  rec.frames = T; rec.apCalls = apCalls; rec.phase1 = ap.phase;
  return rec;
}
(async () => {
  if (argv[0] === '--run') { try { console.log('P8 ' + JSON.stringify(await run(argv[1]))); process.exit(0); } catch (e) { console.error(e && e.stack || e); process.exit(1); } }
  for (const m of MODES) await new Promise(res => { const c = spawn(process.execPath, ['--max-old-space-size=6144', __filename, '--run', m, '--build', BUILD], { stdio: ['ignore', 'inherit', 'inherit'], cwd: ROOT }); c.on('exit', code => { console.log('MODE ' + m + ' exit ' + code); res(); }); });
})();

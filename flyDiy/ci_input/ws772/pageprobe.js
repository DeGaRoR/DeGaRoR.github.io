// WS-772 PAGE PROBE (read-only): why does be103 break four sponson ties 0.23 s into the GAME's water start (hull_eye: the
// page, "On the water", the roll-out) and none in the core's (survey.js: placeAtAerodrome on the sea lane, wind off)?
// Per build, one node page (_page_node.js, a virtual clock, no Chrome) up to the roll-out's end, then, before the page
// steps a frame, fresh sims (the node core's makeSim, damage on, idle, 300 steps of 1/60) from four corners:
//   N0 node def, node world, wind off     N1 node def, node world, its default day
//   P1 page def, page world               P2 page def, node world, wind off      P3 node def, page world
//   P5 P1 with world.obstacles off  P6 P4 with obstacles off  P7 P4 with obstacles and tree hits off
//   P4 page def, page world, started from the PAGE's own state (positions, velocities, controls) at the roll-out's end
// then the page's own 40 frames (hull_eye's at40). Each: yields, breaks, the first break (beam, its end tags, time).
// Also: the page world's sea (A, L) and wind at the lane, the two defs' sizes and masses, the page's controls.
// Usage: node pageprobe.js [--build a.json,b.json]     (from flyDiy/; each build in its own process)
'use strict';
const fs = require('fs'), path = require('path'), { spawn } = require('child_process');
const ROOT = process.cwd(), argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const BUILDS = opt('build', 'builds/boatlab/be103.json').split(',');
const r3 = v => v == null ? null : Math.round(v * 1000) / 1000;
async function page(build) {
  const C = require(path.join(ROOT, 'tools', 'flight_core.js')), LB = require(path.join(ROOT, 'tools', '_load_build.js'));
  let got = LB.loadBuild(build); if (got && typeof got.then === 'function') got = await got;
  const nDef = C.buildGen(C.genMigrateSpec(JSON.parse(JSON.stringify(got.spec))));
  const { openPage } = require(path.join(ROOT, 'tools', '_page_node.js'));
  const P = await openPage({ quiet: true, storage: { 'flydiy.wip': fs.readFileSync(path.join(ROOT, build), 'utf8') }, query: 'simw=0' });
  const W = P.win, rec = { build };
  await P.until(() => W.BOOT && W.BOOT.state === 'gone', 600000);
  W.document.getElementById('bGo').click(); await P.frames(10);
  const ld = W.document.getElementById('edLaunch'); if (ld && !ld.hidden) { const b = ld.querySelector('button[data-k=water]'); rec.launch = b ? 'water' : 'no water button'; if (b) b.click(); }
  const tripDone = () => { const t = W.FLYDIY_TRIPS && W.FLYDIY_TRIPS[W.FLYDIY_TRIPS.length - 1]; return !!(t && t.kind === 'rollout' && t.done && W.BOOT.state === 'gone'); };
  await P.until(() => W.FLYDIY_TRIPS ? tripDone() : (W.BOOT.state === 'gone' && W.BOOT.set === 'rollout'), 900000);
  const FP = W.FLIGHT_PROBE, s = FP.sim(), pDef = FP.def(), pW = FP.world();
  const mass = d => d.nodes.reduce((a, n) => a + n.m, 0);
  const tag = (d, bi) => d.nodes[d.beams[bi].a].tag + '-' + d.nodes[d.beams[bi].b].tag;
  rec.defs = { node: { n: nDef.nodes.length, b: nDef.beams.length, m: r3(mass(nDef)) }, page: { n: pDef.nodes.length, b: pDef.beams.length, m: r3(mass(pDef)) } };
  // the first differing node position / beam section between the two defs (same counts only)
  if (nDef.nodes.length === pDef.nodes.length) { let dn = 0, at = null; nDef.nodes.forEach((n, i) => { const d = Math.max(...n.p.map((v, k) => Math.abs(v - pDef.nodes[i].p[k]))); if (d > dn) { dn = d; at = i + ':' + n.tag; } }); rec.defs.maxNodeDiff = [r3(dn), at]; }
  if (nDef.beams.length === pDef.beams.length) { let n = 0, first = null; nDef.beams.forEach((b, i) => { const q = pDef.beams[i]; if (b.A !== q.A || b.k !== q.k || b.cls !== q.cls) { n++; if (!first) first = i + ':' + tag(nDef, i) + ' A ' + b.A + '/' + q.A + ' k ' + b.k + '/' + q.k; } }); rec.defs.beamDiffs = [n, first]; }
  const sea = pW.sea ? { A: r3(pW.sea.A), L: r3(pW.sea.L), dir: r3(pW.sea.dir) } : null;
  const cg = s.cgPos();
  let wind = null; try { const w = pW.wind && pW.wind(cg[0], cg[1] + 10, cg[2], 0); wind = w ? [r3(w[0]), r3(w[1]), r3(w[2])] : null; } catch (e) { wind = 'err ' + e.message; }
  const ctl = {}; for (const k of Object.keys(s.ctl || {})) { const v = s.ctl[k]; if (typeof v === 'number' || typeof v === 'boolean' || typeof v === 'string') ctl[k] = v; }
  rec.at0 = { cg: cg.map(r3), sea, wind, ctl, gear: s.out ? s.out.gear : null, retract: !!(pDef.params && pDef.params.retract), t: r3(s.t) };
  // ws772-7 (A0): the 3 cm the page's sim sits deeper, measured: its mass and where it is, against a fresh sim (same def, same
  // world, the page's p/v/ctl copied), and frame by frame through the break - fuel, freight, occupants, water, buoyancy
  const sumObj = o => { try { return JSON.stringify(o, (k, v) => typeof v === 'number' ? r3(v) : (v && typeof v === 'object' && v.length > 40 ? '[' + v.length + ']' : v)).slice(0, 400); } catch (e) { return 'err ' + e.message; } };
  const mstate = q => { let M = 0, mx = 0, my = 0, mz = 0; for (let i = 0; i < q.n; i++) { const m = q.m[i]; M += m; mx += m * q.p[i * 3]; my += m * q.p[i * 3 + 1]; mz += m * q.p[i * 3 + 2]; }
    let buoy = null; try { buoy = r3(q.hydro.floats.reduce((a, x) => a + x.out.F[1], 0) / 9.81); } catch (e) {}
    let fuel = null; try { fuel = sumObj(typeof q.fuel === 'function' ? q.fuel() : q.fuel); } catch (e) { fuel = 'err'; }
    return { totalM: r3(q.totalM), sumM: r3(M), cg: [r3(mx / M), r3(my / M), r3(mz / M)], buoyKg: buoy, fuel,
      freight: q.freight ? sumObj(q.freight()) : null, occ: q.occupants ? sumObj(q.occupants()) : null, water: q.water ? sumObj(typeof q.water === 'function' ? q.water() : q.water) : null }; };
  { const fsim = C.makeSim(Object.assign({}, pDef, { params: Object.assign({}, pDef.params, { damage: true }) }), pW); fsim.reset(0);
    for (let i = 0; i < s.p.length; i++) { fsim.p[i] = s.p[i]; fsim.v[i] = s.v[i]; } Object.assign(fsim.ctl, ctl);
    rec.mass0 = { page: mstate(s), fresh: mstate(fsim) };
    const dm = []; for (let i = 0; i < s.n; i++) { const d = s.m[i] - fsim.m[i]; if (d !== 0) dm.push([r3(d), i + ':' + pDef.nodes[i].tag]); }
    dm.sort((x, y) => Math.abs(y[0]) - Math.abs(x[0])); rec.massDiffNodes = { n: dm.length, sum: r3(dm.reduce((a, x) => a + x[0], 0)), top: dm.slice(0, 12) };
    rec.mPageTrace = []; }
  // ws772-5: the page's own first 30 frames, ONE AT A TIME, nothing stepped before them: the autopilot's phase, every control,
  // the engines and the gear as the sim reports them, the damage - what the page does just before the break at 0.226 s
  { const ap = FP.ap ? FP.ap() : null, T = [];
    const num = o => { const r = {}; for (const k of Object.keys(o || {})) { const v = o[k]; if (typeof v === 'number') r[k] = r3(v); else if (typeof v === 'boolean' || typeof v === 'string') r[k] = v; } return r; };
    const outKeys = ['V', 'thr', 'rpm', 'gear', 'flap', 'nz', 'aeroFy', 'propWet', 'wow', 'onWater'];
    for (let f = 0; f < 30; f++) {
      await P.frames(1);
      const D = s.damage ? s.damage() : {}, o = {};
      for (const k of outKeys) if (s.out && s.out[k] != null && typeof s.out[k] !== 'object') o[k] = typeof s.out[k] === 'number' ? r3(s.out[k]) : s.out[k];
      if (s.out && Array.isArray(s.out.rpmEng)) o.rpmEng = s.out.rpmEng.map(r3);
      rec.mPageTrace.push(Object.assign({ f }, mstate(s)));
      T.push({ f, apT: ap ? r3(ap.t) : null, phase: ap ? ap.phase : null, mode: ap ? ap.mode : null, manual: FP.manual ? FP.manual() : undefined,
        ctl: num(s.ctl), out: o, cg: r3(s.cgPos()[1]), y: D.yields || 0, b: D.breaks || 0, fb: D.firstBreak ? D.firstBreak.beam + '@' + r3(D.firstBreak.t) : null });
    }
    rec.frames = T; }
  const PROBE_END = true;
  await P.frames(40);
  const d = FP.damage ? FP.damage() : null;
  rec.PAGE = d ? { yields: d.yields, breaks: d.breaks, fb: d.firstBreak ? d.firstBreak.beam + ':' + tag(pDef, d.firstBreak.beam) + ':' + d.firstBreak.how + '@' + r3(d.firstBreak.t) : null, cg: r3(s.cgPos()[1]) } : null;
  return rec;
}
(async () => {
  if (argv[0] === '--page') { try { console.log('PROBE ' + JSON.stringify(await page(argv[1]))); process.exit(0); } catch (e) { console.error(e && e.stack || e); process.exit(1); } }
  for (const b of BUILDS) await new Promise(res => { const c = spawn(process.execPath, ['--max-old-space-size=6144', __filename, '--page', b], { stdio: ['ignore', 'inherit', 'inherit'], cwd: ROOT }); c.on('exit', res); });
})();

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
  const wet = a => a && (typeof C.stripSurface === 'function' ? C.stripSurface(a).cls === 'water' : a.kind === 'water');
  const laneOf = Wd => (Wd.aerodromes || []).find(wet) || (Wd.aerodromes || []).find(a => a.id === 'SEA') || { hdg: Math.PI / 2, spawn: [0, 1285], elev: 0 };
  const nW0 = C.makeWorld(); if (nW0.setWind) nW0.setWind(null);
  const nW1 = C.makeWorld();
  rec.nodeSea = { off: nW0.sea ? r3(nW0.sea.A) : null, dflt: nW1.sea ? { A: r3(nW1.sea.A), L: r3(nW1.sea.L) } : null };
  const run = (d0, Wd, from) => {
    const d = Object.assign({}, d0, { params: Object.assign({}, d0.params, { damage: true, damageProbe: false }) });
    const sim = C.makeSim(d, Wd); sim.reset(0);
    if (from) { for (let i = 0; i < from.p.length; i++) { sim.p[i] = from.p[i]; sim.v[i] = from.v[i]; } Object.assign(sim.ctl, from.ctl); } else { C.placeAtAerodrome(sim, laneOf(Wd)); sim.ctl.thr = 0; }
    const c0 = sim.cgPos()[1]; let first = null;
    for (let f = 0; f < 300; f++) { sim.step(1 / 60); const D = sim.damage(); if (D && D.breaks > 0 && first == null) first = (f + 1) / 60; }
    const D = sim.damage() || {};
    return { yields: D.yields || 0, breaks: D.breaks || 0, first: r3(first), fb: D.firstBreak ? D.firstBreak.beam + ':' + tag(d, D.firstBreak.beam) + ':' + D.firstBreak.how : null, cg: [r3(c0), r3(sim.cgPos()[1])] };
  };
  const guard = f => { try { return f(); } catch (e) { return { error: String(e && e.message || e).slice(0, 200) }; } };
  const from = { p: Array.from(s.p), v: Array.from(s.v), ctl };
  rec.N0 = guard(() => run(nDef, nW0)); rec.N1 = guard(() => run(nDef, nW1));
  rec.P1 = guard(() => run(pDef, pW)); rec.P2 = guard(() => run(pDef, (() => { const w = C.makeWorld(); w.setWind(null); return w; })()));
  rec.P3 = guard(() => run(nDef, pW)); rec.P4 = guard(() => run(pDef, pW, from));
  // A0 28 Dec: what stands within 25 m of the start (world.obstacles: piers, posts, parked planes, cars), and does its circle
  // overlap the aeroplane's (half the span round the CG); then the page's runs again with the obstacles off, and with the trees too
  { let hs = 0; for (const n of pDef.nodes) hs = Math.max(hs, Math.abs(n.p[2]), Math.abs(n.p[0] - pDef.nodes[0].p[0]) / 2);
    const OB = pW.obstacles, near = [];
    if (OB && OB.list) for (const r of OB.list()) { const d = Math.hypot(r.x - cg[0], r.z - cg[2]), xr = r.shape ? r.shape.xr : 0; if (d - xr < 25) near.push({ tag: r.tag, d: r3(d), xr: r3(xr), y0: r3(r.y0), top: r3(r.y0 + (r.shape ? r.shape.top : 0)), overlap: d < xr + hs }); }
    near.sort((x, y) => x.d - y.d);
    rec.obst = { count: OB ? OB.count : null, maxTop: OB ? r3(OB.maxTop) : null, halfSpan: r3(hs), near: near.slice(0, 30) };
    rec.treeHits = typeof pW.treeHits; }
  const noObst = (trees) => { const w = Object.create(pW); Object.defineProperty(w, 'obstacles', { value: null }); if (trees) Object.defineProperty(w, 'treeHits', { value: null }); return w; };
  rec.P5 = guard(() => run(pDef, noObst(false))); rec.P6 = guard(() => run(pDef, noObst(false), from));
  rec.P7 = guard(() => run(pDef, noObst(true), from));
  // ws772-4: what the PAGE's sim holds that a fresh one (same def, same world, the page's p/v/ctl copied) does not - every own
  // field of the two sims, numbers and number arrays compared, objects one level down (beams: every numeric field, all beams)
  { const fsim = C.makeSim(Object.assign({}, pDef, { params: Object.assign({}, pDef.params, { damage: true }) }), pW); fsim.reset(0);
    for (let i = 0; i < from.p.length; i++) { fsim.p[i] = from.p[i]; fsim.v[i] = from.v[i]; } Object.assign(fsim.ctl, ctl);
    const diffs = [], isNumArr = x => x && typeof x === 'object' && typeof x.length === 'number' && x.length > 0 && typeof x[0] === 'number';
    const cmpNum = (k, x, y) => { if (typeof x === 'number' && typeof y === 'number') { if (!(x === y || (x !== x && y !== y))) diffs.push(k + ' ' + r3(x) + ' / ' + r3(y)); return true; }
      if (isNumArr(x) && isNumArr(y)) { if (x.length !== y.length) { diffs.push(k + ' len ' + x.length + '/' + y.length); return true; } let m = 0, at = -1; for (let i = 0; i < x.length; i++) { const d = Math.abs(x[i] - y[i]); if (d > m || (d !== d && at < 0)) { m = d; at = i; } } if (m > 0 || at >= 0) diffs.push(k + ' maxdiff ' + m + ' at ' + at); return true; }
      if (typeof x === 'boolean' || typeof x === 'string') { if (x !== y) diffs.push(k + ' ' + x + ' / ' + y); return true; } return false; };
    const keys = new Set(Object.keys(s).concat(Object.keys(fsim)));
    for (const k of keys) { const x = s[k], y = fsim[k]; if (typeof x === 'function' || typeof y === 'function') continue;
      if (cmpNum(k, x, y)) continue;
      if (x && y && typeof x === 'object' && typeof y === 'object' && !Array.isArray(x)) { for (const j of new Set(Object.keys(x).concat(Object.keys(y)))) if (typeof x[j] !== 'function') cmpNum(k + '.' + j, x[j], y[j]); continue; }
      if (Array.isArray(x) && Array.isArray(y) && x.length && typeof x[0] === 'object') { if (x.length !== y.length) { diffs.push(k + ' len ' + x.length + '/' + y.length); continue; } let n = 0, first = null;
        for (let i = 0; i < x.length; i++) for (const j of Object.keys(x[i] || {})) { const u = x[i][j], w = y[i] && y[i][j]; if (typeof u === 'number' && typeof w === 'number' && u !== w && !(u !== u && w !== w)) { n++; if (!first) first = k + '[' + i + '].' + j + ' ' + u + ' / ' + w; } else if ((typeof u === 'boolean' || typeof u === 'string') && u !== w) { n++; if (!first) first = k + '[' + i + '].' + j + ' ' + u + ' / ' + w; } }
        if (n) diffs.push(k + ': ' + n + ' fields differ, first ' + first); continue; }
      if ((x == null) !== (y == null)) diffs.push(k + ' ' + (x == null ? 'none' : typeof x) + ' / ' + (y == null ? 'none' : typeof y)); }
    rec.simDiff = diffs.slice(0, 60);
    const b = s.beams && s.beams[591], fb = fsim.beams && fsim.beams[591];
    rec.b591 = b ? { page: Object.fromEntries(Object.entries(b).filter(e => typeof e[1] !== 'object' && typeof e[1] !== 'function')), fresh: Object.fromEntries(Object.entries(fb || {}).filter(e => typeof e[1] !== 'object' && typeof e[1] !== 'function')) } : null;
    const D0 = s.damage && s.damage(); rec.pageDmg0 = D0 ? JSON.stringify(D0).slice(0, 400) : null; }
  // the page's own sim stepped HERE, 40 steps of 1/60, with no page frame (its script, push, tow, pose) in between
  { let first = null; for (let f = 0; f < 40; f++) { s.step(1 / 60); const D = s.damage(); if (D && D.breaks > 0 && first == null) first = (f + 1) / 60; }
    const D = s.damage() || {}; rec.PAGESIM = { yields: D.yields || 0, breaks: D.breaks || 0, first: r3(first), fb: D.firstBreak ? D.firstBreak.beam + ':' + tag(pDef, D.firstBreak.beam) + ':' + D.firstBreak.how : null, cg: r3(s.cgPos()[1]) }; }
  await P.frames(40);
  const d = FP.damage ? FP.damage() : null;
  rec.PAGE = d ? { yields: d.yields, breaks: d.breaks, fb: d.firstBreak ? d.firstBreak.beam + ':' + tag(pDef, d.firstBreak.beam) + ':' + d.firstBreak.how + '@' + r3(d.firstBreak.t) : null, cg: r3(s.cgPos()[1]) } : null;
  return rec;
}
(async () => {
  if (argv[0] === '--page') { try { console.log('PROBE ' + JSON.stringify(await page(argv[1]))); process.exit(0); } catch (e) { console.error(e && e.stack || e); process.exit(1); } }
  for (const b of BUILDS) await new Promise(res => { const c = spawn(process.execPath, ['--max-old-space-size=6144', __filename, '--page', b], { stdio: ['ignore', 'inherit', 'inherit'], cwd: ROOT }); c.on('exit', res); });
})();

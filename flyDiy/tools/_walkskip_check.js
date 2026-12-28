#!/usr/bin/env node
// GATE WALKSKIP (PERF-LEAD 15 Dec 2026; A0: "Deformation, opening doors, the LOD swaps and the trams must behave exactly as today").
// src/viewer/walk_skip.js, ON BY DEFAULT (mwfix-2, 28 Dec; ?mwfix=0 = off): the standing scenery leaves three's matrix walk. The page itself in node (tools/_page_node.js), the
// Cub, the town on, the sim in its worker, damage on. The renderer is a stand-in that does what a render does to matrices: the scene's
// walk, and each shown LOD's update.
//
//   node tools/_walkskip_check.js             -> "GATE WALKSKIP: PASS|FAIL"
//   node tools/_walkskip_check.js --selftest  -> the faults must turn their rows red: 'deaf' (an add under a stop is not heard),
//                                                'wide' (the stop put on the aeroplane too)
//
// THE ORACLE is this file's own: the world matrix three's walk would leave, worked out from each object's flags, place and parent with no
// regard to the stops and writing nothing. First, without a page:
//   0 the switch: walk_skip.js read as the page loads it - on with no query and with ?mwfix=1, off with ?mwfix=0 (also among others), off
//     with no page (no location); its selftest twin is the old rule (off unless ?mwfix=1), which must turn row 0 red.
// Then, in order, on ONE page with NO query of its own (the default):
//   1 the garage: no stop in any scene drawn there;
//   2 HOME: the stops are there, the walk visits under 60 % of what it did, every matrix under a stop is three's, none outside its groups;
//   3 what moved with the switch off moves with it on: the aeroplane, trams, traffic, animals;
//   4 1.5 km away and back (LOD swaps, cars held and shown again): as 2;
//   5 a part added under a stop is placed on the next frame; a flag turned on deep under one is heard within 120 frames;
//   6 a broken aeroplane: the wreck's parts as three's, no stop in it;
//   7 the shed (the doors, the tow, the roll in): no stop outside the groups on any frame; the garage as 1; out again, as 2.
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), { spawnSync } = require('child_process');
const ROOT = path.join(__dirname, '..'), argv = process.argv.slice(2);
const arg = (k, d) => { const a = argv.find(x => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const BUILD = 'builds/cub_2026-09-20_corrected.json';
const FIXED = /^(groundRing$|rocks:)/, GROUPS = /^premises:(ground|water|plots|houses|lots|trees|runways|roads)$/;

async function child() {
  const out = arg('out'), fault = arg('fault', ''), { openPage } = require('./_page_node.js'), R = { fault, rows: [], errors: [] };
  const row = (id, ok, what) => { R.rows.push([id, !!ok, what]); console.log('  ' + (ok ? 'ok   ' : 'FAIL ') + id + '  ' + what); };
  const P = await openPage({ quiet: true, storage: { 'flydiy.wip': fs.readFileSync(path.join(ROOT, BUILD), 'utf8') }, query: 'simw=1&damage=1', workers: /sim_host\.js/ });
  const W = P.win; await P.until(() => W.BOOT && W.BOOT.state === 'gone', 900000);
  const WS = W.WALK_SKIP, RD = W.FLYDIY_RENDERER || W.FLIGHT_PROBE.renderer(), scenes = new Map(); let frame = 0;
  RD.render = function (s, c) { if (!s || !s.isScene) return; frame++; scenes.set(s, frame);
    if (s.matrixWorldAutoUpdate) s.updateMatrixWorld(); if (c && !c.parent && c.matrixWorldAutoUpdate) c.updateMatrixWorld();
    s.traverseVisible(o => { if (o.isLOD && o.autoUpdate) o.update(c); }); };
  if (RD.shadowMap) RD.shadowMap.render = function () {};
  const big = () => { let b = null, n = 0; for (const [s, f] of scenes) { if (frame - f > 40) continue; let k = 0; s.traverse(() => k++); if (k > n) { n = k; b = s; } } return b; };
  const stop = o => WS.isStopped(o), held = o => WS.isHeld(o), own = o => Object.prototype.hasOwnProperty.call(o, 'updateMatrixWorld');
  const inGroups = o => { for (let p = o; p; p = p.parent) if (GROUPS.test(p.name || '') || FIXED.test(p.name || '')) return true; return false; };
  const outside = S => { const L = []; S.traverse(o => { if (stop(o) && !inGroups(o)) L.push(o.name || o.type); }); return L; };
  // ---- the oracle
  const compose = o => { const x = o.quaternion._x !== undefined ? o.quaternion._x : o.quaternion.x, y = o.quaternion.y, z = o.quaternion.z, w = o.quaternion.w, s = o.scale, p = o.position;
    const x2 = x + x, y2 = y + y, z2 = z + z, xx = x * x2, xy = x * y2, xz = x * z2, yy = y * y2, yz = y * z2, zz = z * z2, wx = w * x2, wy = w * y2, wz = w * z2;
    return [(1 - (yy + zz)) * s.x, (xy + wz) * s.x, (xz - wy) * s.x, 0, (xy - wz) * s.y, (1 - (xx + zz)) * s.y, (yz + wx) * s.y, 0, (xz + wy) * s.z, (yz - wx) * s.z, (1 - (xx + yy)) * s.z, 0, p.x, p.y, p.z, 1]; };
  const mul = (a, b) => { const r = new Array(16); for (let c = 0; c < 4; c++) for (let i = 0; i < 4; i++) r[c * 4 + i] = a[i] * b[c * 4] + a[4 + i] * b[c * 4 + 1] + a[8 + i] * b[c * 4 + 2] + a[12 + i] * b[c * 4 + 3]; return r; };
  const truth = S => { const T = { seen: 0, under: 0, stops: 0, visits: 0, full: 0, wrong: [], other: 0 };
    const go = (o, pw, force, under, vis, fixed, quiet) => { const st = stop(o), hd = held(o); T.full++; if (!under && !quiet) T.visits++; if (st) T.stops++;
      const mine = own(o) && !st && !hd && o.updateMatrixWorld !== Object.getPrototypeOf(o).updateMatrixWorld && !/ranges/.test(String(o.updateMatrixWorld)); if (mine) return;   // a walk of its own (a settled house, a parked animal): as before this file
      fixed = fixed || FIXED.test(o.name || ''); vis = vis && o.visible; let w = Array.from(o.matrixWorld.elements);
      if (o.matrixAutoUpdate || o.matrixWorldNeedsUpdate || force) { const loc = o.matrixAutoUpdate ? compose(o) : Array.from(o.matrix.elements); force = true;
        if (o.matrixWorldAutoUpdate || fixed) { const e = pw ? mul(pw, loc) : loc; let bad = false; for (let i = 0; i < 16; i++) if (Math.abs(e[i] - w[i]) > 2e-3 * Math.max(1, Math.abs(e[i]) * 1e-3)) bad = true;
          T.seen++; if (bad) { if (under || st) T.wrong.push((o.name || o.type) + (o.parent ? ' in ' + (o.parent.name || o.parent.type) : '')); else if (vis) T.other++; } w = e; } }
      if (under || st) T.under++;
      for (const c of o.children) go(c, w, force, under || st, vis, fixed, quiet || hd); };
    go(S, null, false, false, true, false, false); return T; };
  const say = T => T.stops + ' stops, ' + T.under + ' objects under them, ' + T.visits + ' visited of ' + T.full + ', wrong ' + T.wrong.length + (T.wrong.length ? ' (' + T.wrong.slice(0, 4).join('; ') + ')' : '') + ', elsewhere ' + T.other;
  const good = T => T.stops > 20 && T.under > 2500 && T.visits < 0.6 * T.full && !T.wrong.length;
  // ---- 1 the garage
  const garage = id => { const L = []; let n = 0; for (const [s, f] of scenes) if (frame - f < 40) { s.traverse(() => n++); L.push(...outside(s)); s.traverse(o => { if (stop(o) && !s.getObjectByName('premises')) L.push(o.name || o.type); }); } row(id, n > 100 && !L.length, 'the garage: ' + n + ' objects drawn from, stops ' + L.length + (L.length ? ' (' + L.slice(0, 4).join('; ') + ')' : '')); };
  await P.frames(60); row('1a', WS && WS.on === true, 'the switch is on by default (no ?mwfix in the query)'); garage('1b');
  const trip = async (kind, btn, each) => { const n0 = (W.FLYDIY_TRIPS || []).length, done = () => { const T = W.FLYDIY_TRIPS || [], t = T[T.length - 1]; return T.length > n0 && !!(t && t.kind === kind && t.done && W.BOOT.state === 'gone'); };
    W.document.getElementById(btn).click(); for (let i = 0; i < 60000 && !done(); i++) { await P.frames(1); if (each && i % 10 === 0) each(); } return done(); };
  const live = () => { const s = W.FLYDIY_SIMW && W.FLYDIY_SIMW.state(); return !!(s && s.phase === 'live' && s.flight && s.flight.live); };
  // ---- 2 HOME
  if (!await trip('rollout', 'bGo')) throw new Error('never rolled out');
  for (let i = 0; i < 600 && !live(); i++) await P.frames(1); await P.frames(900);
  const FP = W.FLIGHT_PROBE; let S = big();
  if (fault === 'wide') { const m = FP.model(), g = (m && (m.group || m.root)) || S.children.find(c => c.name === 'craft'); g.name = 'rocks:fault'; g.traverse(o => { o.matrixAutoUpdate = false; }); await P.frames(300); }
  { const T = truth(S), O = outside(S); row('2', good(T) && !O.length, 'HOME: ' + say(T) + ', stops outside the groups ' + O.length); R.home = { visits: T.visits, full: T.full, stops: T.stops, under: T.under, stats: WS.stats }; }
  // ---- 3 what moves
  const moved = async () => { const K = { craft: null }, was = new Map(), M = {}; void K; const key = o => { for (let p = o; p; p = p.parent) { if (/^premises:(tram|traffic|animals)$/.test(p.name || '')) return p.name; if (p.name === 'craft' || p.name === 'rocks:fault') return 'craft'; } return null; };
    S.traverse(o => { const k = key(o); if (k) was.set(o, [k, Array.from(o.matrixWorld.elements)]); }); await P.frames(90);
    for (const [o, [k, a]] of was) { const b = o.matrixWorld.elements; for (let i = 0; i < 16; i++) if (a[i] !== b[i]) { M[k] = (M[k] || 0) + 1; break; } } return M; };
  { FP.setManual && FP.setManual(true); const sim = FP.sim(); if (sim && sim.ctl) sim.ctl.thr = 0.5; const on = await moved(); WS.set(false); await P.frames(5); const off0 = truth(S), off = await moved(); WS.set(true); await P.frames(150); const T = truth(S);
    row('3a', off0.stops === 0 && off0.visits > R.home.visits * 1.5, 'the switch off gives the whole walk back: ' + off0.visits + ' visited, ' + off0.stops + ' stops');
    row('3b', Object.keys(off).length > 0 && Object.keys(off).every(k => on[k] > 0), 'what moves with it off moves with it on: off ' + JSON.stringify(off) + ', on ' + JSON.stringify(on)); row('3c', good(T), 'on again: ' + say(T)); R.moved = { on, off }; }
  // ---- 4 away and back
  const c0 = Array.from(FP.sim().cgPos()), hop = async (x, z, up) => { let ok = false; FP.place({ at: [x, FP.world().terrainH(x, z) + up, z], zeroV: true }).then(() => { ok = true; }); await P.until(() => ok, 60000); for (let i = 0; i < 10; i++) { await P.frames(1); const T = truth(S); if (T.wrong.length) return T; } await P.frames(290); return truth(S); };
  { const T = await hop(c0[0] + 1100, c0[2] - 1000, 150); row('4a', good(T), '1.5 km away: ' + say(T)); const U = await hop(c0[0], c0[2], 2); row('4b', good(U) && !outside(S).length, 'back at HOME: ' + say(U)); }
  // ---- 5 a late part, a flag deep down
  { const THREE = W.THREE, add0 = THREE.Object3D.prototype.add; let top = null; S.traverse(o => { if (!top && stop(o) && GROUPS.test((o.parent && o.parent.name) || '') && o.children.length) top = o; });
    const mk = () => { const g = new THREE.Group(); g.position.set(1, 2, 3); return g; }, right = g => { g.parent.updateWorldMatrix(true, false); const e = mul(Array.from(g.parent.matrixWorld.elements), compose(g)); return e.every((v, i) => Math.abs(v - g.matrixWorld.elements[i]) < 1e-3 * Math.max(1, Math.abs(v))); };
    const g = mk(), at = top && top.children[0]; if (fault === 'deaf' && at) { at.children.push(g); g.parent = at; } else if (at) add0.call(at, g); await P.frames(1);
    row('5a', at && right(g), 'a part added under a stop (' + (top && (top.name || top.type)) + ') is placed on the next frame');
    await P.frames(240); let deep = null; S.traverse(o => { if (!deep && stop(o)) o.traverse(q => { if (!deep && q !== o && !q.children.length) deep = q; }); });
    const was = deep && deep.position.x; if (deep) { deep.matrixAutoUpdate = true; deep.matrixWorldAutoUpdate = true; deep.position.x += 5; } let n = 0; for (; n < 130 && !right(deep); n++) await P.frames(1);
    row('5b', deep && right(deep) && n < 125, 'a flag turned on under a stop is heard after ' + n + ' frames'); if (deep) deep.position.x = was; await P.frames(130); const T = truth(S); row('5c', good(T), 'after: ' + say(T)); }
  // ---- 6 the broken aeroplane
  { W.FLYDIY_SKINBREAK = true; const sim = FP.sim(), world = FP.world(), [xA] = sim.axes(), hl = Math.hypot(xA[0], xA[2]), fx = -xA[0] / hl, fz = -xA[2] / hl, c = sim.cgPos(), g = world.terrainH(c[0], c[2]); let yMin = Infinity; for (let i = 1; i < sim.p.length; i += 3) yMin = Math.min(yMin, sim.p[i]);
    let ok = false; FP.place({ at: [c[0], g + 4 + (c[1] - yMin), c[2]], zeroV: true, dv: [30 * fx, 0, 30 * fz] }).then(() => { ok = true; }); await P.until(() => ok, 60000);
    const c2 = sim.cgPos(), tx = c2[0] + fx * 40 - fz * 2.5, tz = c2[2] + fz * 40 + fx * 2.5, gt = world.terrainH(tx, tz); world.treeHits.set('fill:walk', [tx, tz, gt, 0.3, gt + 10]); sim.ctl.thr = 0;
    const tA = sim.t; let br = 0, bad = 0, late = 0; for (let f = 0; f < 900 && sim.t - tA < 5; f++) { await P.frames(1); const D = W.FLYDIY_DMG_STATE && W.FLYDIY_DMG_STATE(); br = Math.max(br, D && D.br ? D.br.length : 0); if (f % 15 === 0) { const T = truth(S); bad += T.wrong.length + outside(S).length; late = Math.max(late, T.other); } }
    world.treeHits.drop ? world.treeHits.drop('fill:walk') : world.treeHits.delete('fill:walk'); const T = truth(S);
    row('6', br > 0 && !bad && good(T), 'a wing torn off (' + br + ' breaks): wrong or stray stops on any frame ' + bad + '; after ' + say(T)); }
  // ---- 7 the shed
  { const stray = []; if (!FP.over()) FP.endFlight('crashed'); await P.frames(5); const ok = await trip('rollin', 'bHangar2', () => { for (const [s, f] of scenes) if (frame - f < 5) stray.push(...outside(s)); });
    row('7a', ok && !stray.length, 'rolling in: stray stops ' + stray.length); await P.frames(60); garage('7b');
    const ok2 = await trip('rollout', 'bGo', () => { for (const [s, f] of scenes) if (frame - f < 5) stray.push(...outside(s)); }); for (let i = 0; i < 600 && !live(); i++) await P.frames(1); await P.frames(300); S = big(); const T = truth(S);
    row('7c', ok2 && !stray.length && good(T), 'out again: ' + say(T)); }
  { const C = WS.check(); row('8', C.stops > 20 && !C.wrong.length && !C.outside.length, "the page's own check agrees: " + C.stops + ' stops, ' + C.under + ' matrices, wrong ' + C.wrong.length + ', outside ' + C.outside.length); }
  R.errors = P.errors.filter(e => !/impostor bake/.test(e)).slice(0, 10); row('9', !R.errors.length, 'page errors: ' + (R.errors.join(' | ').slice(0, 300) || 'none'));
  fs.writeFileSync(out, JSON.stringify(R)); P.close(); process.exit(0);
}
// ---- 0 the switch, no page: walk_skip.js run as the page runs it, under a given location (or none)
function switchRow(src) {
  const vm = require('vm'), cases = [['', true], ['?mwfix=1', true], ['?mwfix=0', false], ['?a=1&mwfix=0&b=2', false], ['?mwfix=01', true], [null, false]], bad = [];
  for (const [q, want] of cases) { const box = q === null ? {} : { location: { search: q } }; let on;
    try { vm.createContext(box); vm.runInContext(src + '\n;globalThis.__on = WALK_SKIP.on;', box, { timeout: 5000 }); on = box.__on; } catch (e) { on = 'ERR ' + e.message; }
    if (on !== want) bad.push((q === null ? 'no page' : (q || 'no query')) + ' -> ' + on); }
  return ['0', !bad.length, 'the switch: on by default and with ?mwfix=1, off with ?mwfix=0 and with no page' + (bad.length ? ' - WRONG: ' + bad.join('; ') : '')];
}
const SWITCH_SRC = () => fs.readFileSync(path.join(ROOT, 'src/viewer/walk_skip.js'), 'utf8');
function runChild(fault) {
  const out = path.join(os.tmpdir(), 'walkskip_' + process.pid + '_' + (fault || 'x') + '.json'), a = [__filename, '--child=1', '--out=' + out]; if (fault) a.push('--fault=' + fault);
  const r = spawnSync(process.execPath, ['--max-old-space-size=6000'].concat(a), { stdio: ['ignore', 'inherit', 'inherit'], timeout: 3600 * 1000 });
  if (r.status !== 0 || !fs.existsSync(out)) return { rows: [['page', false, 'the child ended ' + r.status + (r.signal ? ' ' + r.signal : '')]] };
  const R = JSON.parse(fs.readFileSync(out, 'utf8')); fs.unlinkSync(out); return R;
}
if (argv.includes('--child=1')) child().catch(e => { console.error('WALKSKIP child: ' + (e && e.stack || e)); process.exit(2); });
else if (argv.includes('--selftest')) {
  let ok = true;
  { const old = SWITCH_SRC().replace(/on: typeof location !== 'undefined' && !\/\[\?&\]mwfix=0\(&\|\$\)\/\.test/, "on: typeof location !== 'undefined' && /[?&]mwfix=1(&|$)/.test"), r = switchRow(old), red = r[1] === false && old !== SWITCH_SRC();
    console.log('WALKSKIP selftest: the old rule (off unless ?mwfix=1) must turn row 0 red\n  ' + (red ? 'ok   ' : 'FAIL ') + 'row 0 ' + (red ? 'red' : 'GREEN (or the twin was not made)') + ': ' + r[2]); ok = ok && red; }
  for (const [f, id] of [['deaf', '5a'], ['wide', '2']]) { console.log('WALKSKIP selftest: ' + f + ' must turn row ' + id + ' red'); const r = runChild(f).rows.find(q => q[0] === id), red = !!r && r[1] === false; console.log('  ' + (red ? 'ok   ' : 'FAIL ') + f); ok = ok && red; }
  console.log('GATE WALKSKIP-SELFTEST: ' + (ok ? 'PASS' : 'FAIL')); process.exit(ok ? 0 : 1);
} else {
  console.log('GATE WALKSKIP - on by default (?mwfix=0 off): the standing scenery out of the matrix walk, everything else as it was (the page in node)');
  const S0 = switchRow(SWITCH_SRC()); console.log('  ' + (S0[1] ? 'ok   ' : 'FAIL ') + S0[0] + '  ' + S0[2]);
  const R = runChild(''); R.rows.unshift(S0); const bad = R.rows.filter(r => !r[1]); for (const r of bad) console.log('  FAIL  ' + r[0] + ' ' + r[2]);
  console.log('GATE WALKSKIP: ' + (bad.length ? 'FAIL' : 'PASS')); process.exit(bad.length ? 1 : 0);
}

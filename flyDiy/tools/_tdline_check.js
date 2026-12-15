#!/usr/bin/env node
// GATE TDLINE - THE TAILDRAGGERS LINE UP, AND TURN ROUND, ON THEIR OWN WHEELS.
//
// The user (9-10 Dec 2026, a Beaver round Jolene): "It still fails following elegantly a simple line with large taildraggers, it
// fails lining up correctly on most strip after arrival". Two faults, both the pilot's (43_pilot.js):
//  - LINEUP steered on the CRUISE look-ahead (8 x the cruise speed: 489 m on the Beaver), so 23 m off the centreline it asked for
//    2.7 deg and drove beside it until the 120 s timeout (LINEUP-LOOK);
//  - the turn 'on the spot' with the tail wheel still linked is a 12 m circle (24 m across); broken out it is 4 m. To the right the
//    Beaver's broke out late or never (PIVOT-BREAKOUT).
//
//   node tools/_tdline_check.js            -> "GATE TDLINE: PASS|FAIL"
//   node tools/_tdline_check.js --show     -> every case's numbers
//   node tools/_tdline_check.js --only=beaver,cub   (a subset, for a look)
//   node tools/_tdline_check.js --spec=FILE         (a bare spec flown in the Beaver's place, for a look)
//
// A. THE LINE-UP: on Jolene's HOME, parallel to the centreline 5, 12 and 23 m off (the side alternating), the phase LINEUP: within
//    2.5 m and 5 deg of it inside 60 s, no timeout, no replan. And what it ASKS on its first steering second: from 23 m off, 15 deg
//    of intercept at least (so a look-ahead that grows with the cruise speed again is caught by its cause).
// B. THE 180: stopped on the centreline facing away, 5 to each side (the nose 1-5 deg off decides the way round), on HOME, w3 and w15:
//    all 10 round, the CG never further from where it stood than 0.6 x the circle the wheels steer (6 m at least).
// C. END TO END, the Beaver: w3 (the way the game took) and w15 (leaving west) from where the user's landing stopped: the take-off
//    roll begins within 2.5 m and 6 deg, no line-up over 60 s, no replan, and it ends in a take-off.
// D. OUT OF HOME, the Beaver, the GAME's own start (_tour_lib gameHost: the stand, the page's pilot, the game's day): it taxis out and
//    takes off whole, the propeller clear of the ground. Braked at 0.6 from 8 m/s before a bend it went over on its nose at 59 s
//    (TAIL-DOWN TAXI, 43_pilot.js).
// E. THE JOINED BEAVER (the garage card's), The Ridge facing west, calm: its slow turn round, then it takes off or rejects whole
//    (WS-333: the engine mount's numerical blow-up on taxi4-1 at 25 s; --only=beaverE flies E alone).
// F. THE PC-6 AT ITS MAX WEIGHT, w13 calm, a braked pivot first: every tail member's peak load (the damage probe) at most master's +
//    a stated margin through the whole departure, and it lifts off (PIVOT-LOAD; --only=pc6F flies F alone).
// G. NEVER LOCKED FROM A STANDSTILL: the Cub from the user's two stuck poses (w3 top, w6 far end) - never over 2 s stood on a brake with
//    the power on, and it lifts off (MOMENTUM, the user's 1660 log; --only=cubG flies G alone).
// H. A ONE-WAY STRIP IS LEFT OVER THE END IT IS LANDED OVER: the Cub stopped where a landing ends (a third of the strip past the middle,
//    facing the landing way) on Glider Field (w23, approach over end 0; and the STOL Cessna, the user's case) and on 02R/20L (xw_rough,
//    over end 1), calm (the STOL Cessna and the PC-6 in 8 kt from ahead of the landing, the user's day - the PC-6 climbs well enough to
//    pass the landing way's climb-out cone, the user's STOL card's case: the old reading sent it back down the strip): it lifts off the other way (read at the lift-off), the roll begun in the half it stopped in - it may roll on to
//    its end and turn there, never taxi back down the strip (half the strip at most; the 3080 log: 260 m down Glider Field) (ONE-WAY,
//    the user 14 Dec; --only=cubH).
// THE BEAVER is the one the new-aeroplane screen's tile makes (its choices > generate > the stance fit > the load door), built in a process
// of its own: the screen's library loads its own garage panel.
'use strict';
const fs = require('fs'), path = require('path');
const T = __dirname;
const C = require(path.join(T, 'flight_core.js'));
const IN = require(path.join(T, 'island_node.js'));
const J = require(path.join(T, '_load_build.js'));
const SH = require(path.join(T, '_shard.js'));
const SHOW = process.argv.includes('--show');
const ONLY = (process.argv.find(a => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean);
const PLANES = [
  ['beaver', 'tile:beaver'], ['beaverF', 'builds/player/beaver_2026-12-04.json'], ['dc3', 'builds/candidates/dc3_2026-10.json'],
  ['pc6', 'builds/candidates/pc6_drafting_2026-11-11.json'], ['stearman', 'builds/candidates/stearman_2026-10.json'],
  ['spitfire', 'builds/player/spitfire_wip_2026-12-04.json'], ['cub', 'builds/cub_2026-09-20_corrected.json'],
  ['jodel', 'builds/jodel_2026-09-20_corrected.json'],
].filter(p => !ONLY.length || ONLY.includes(p[0]));
const TRACE = process.argv.includes('--trace');   // every 0.5 s of A and B
const SPEC = (process.argv.find(a => a.startsWith('--spec=')) || '').slice(7);
const TILE = (process.argv.find(a => a.startsWith('--tile=')) || '').slice(7);   // (the gate's own child: the tile's spec to --out=)
if (TILE) {
  const NL = require(path.join(T, '_newplane_lib.js')); NL.init();
  const NP = require(path.join(T, '_new_plane.js')), c = NP.complete(NP.fromArchetype(require(path.join(T, '_cage_design.js')).ARCHETYPES.find(q => q.key === TILE)));
  if (c.cleared.length) throw new Error(TILE + ': not a tile, ' + c.cleared);
  const q = NL.judge(c.choices, { hop: false, keepSpec: true }); if (!q.spec) throw new Error(TILE + ': ' + q.fails.join(' | '));
  fs.writeFileSync(process.argv.find(a => a.startsWith('--out=')).slice(6), JSON.stringify(J.gameSpecFull({ v: q.spec.v, spec: q.spec }).spec));
  process.exit(0);
}
const DAY = { wind: { kts: 8, dirDeg: 250, gust: 0.15, refH: 10, breeze: 1 } };
let nFail = 0;
const check = (ok, label, extra) => { if (!ok) { nFail++; console.log('  FAIL ' + label + (extra ? '  (' + extra + ')' : '')); } else if (SHOW) console.log('  ok   ' + label + (extra ? '  (' + extra + ')' : '')); return ok; };
const D = 180 / Math.PI, wrap = a => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));
const nose = sim => { const [x] = sim.axes(); return Math.atan2(-x[2], -x[0]); };
const fx = path.join(T, 'fixtures', 'island_jolene.json');
let W = null;
const world = () => W || (W = IN.islandWorld('jolene', { premises: fs.existsSync(fx) ? fs.readFileSync(fx, 'utf8') : null }), W.setDay && W.setDay(DAY), W);
const defs = {};
const specOf = (k, f) => {
  if (k === 'beaver' && SPEC) return C.genMigrateSpec(JSON.parse(fs.readFileSync(SPEC, 'utf8')));
  if (!f.startsWith('tile:')) return J.loadBuild(f).spec;
  const out = path.join(require('os').tmpdir(), 'tdline_tile_' + process.pid + '.json');
  require('child_process').execFileSync(process.execPath, [__filename, '--tile=' + f.slice(5), '--out=' + out], { stdio: ['ignore', 'ignore', 'inherit'] });
  const s = JSON.parse(fs.readFileSync(out, 'utf8')); fs.unlinkSync(out); return s;
};
const defOf = (k, f) => { if (!defs[k]) { const d = C.buildGen(specOf(k, f)); defs[k] = Object.assign({}, d, { params: Object.assign({}, d.params, { damage: true }) }); } return defs[k]; };
const strip = (id, way) => Object.assign({}, world().aerodromes.find(a => a.id === id), way == null ? {} : { takeoffHdg: way });
// the aeroplane stood at a pose, its engines running, settled on its brakes for 2 s
function stand(def, a, x, z, hdg) {
  const sim = C.makeSim(def, world()); sim.reset(0); if (sim.stance) sim.stance();
  C.placeAtLineup(sim, a, { x, z, hdg }, world(), def.refs);
  if (sim.setEngine && sim.eng) for (let i = 0; i < sim.eng.length; i++) sim.setEngine(i, { key: 'both', running: true });
  for (let i = 0; i < 120; i++) { sim.ctl.brake = 1; sim.step(1 / 60); }
  return sim;
}
const trace = (sim, a, t, tag) => { if (!TRACE || t % 30) return; const c = sim.cgPos(), v = sim.ctl, o = sim.out || {};
  console.log('    ' + tag + ' ' + (t / 60).toFixed(1) + ' s  e ' + (wrap(nose(sim) - a.hdg) * D).toFixed(0) + '  cr ' + (-(c[0] - a.x) * Math.sin(a.hdg) + (c[2] - a.z) * Math.cos(a.hdg)).toFixed(1) + '  s ' + ((c[0] - a.x) * Math.cos(a.hdg) + (c[2] - a.z) * Math.sin(a.hdg)).toFixed(1) +
    '  thr ' + v.thr.toFixed(2) + ' de ' + v.de.toFixed(2) + ' dr ' + v.dr.toFixed(2) + ' br ' + v.brake.toFixed(1) + ' ' + (v.brakeD || 0).toFixed(2) + '  tw ' + (o.twState || [])[0] + ' ' + (((o.twAng || [0])[0] || 0) * D).toFixed(0)); };
const codes = ap => ((ap.report && ap.report.verdicts) || []).map(v => v.code);
// the damage, its own row (a turn that comes round and breaks the aeroplane is not a turn): null, or what gave way
const dmg = sim => { const q = sim.damage ? sim.damage() : null; return q && (q.crashed || q.breaks || q.members) ? (q.reason || 'damaged') + ': ' + (q.members || 0) + ' members, ' + (q.breaks || 0) + ' breaks, ' + (q.yields || 0) + ' yields' + (q.firstPrimary ? ', first ' + JSON.stringify(q.firstPrimary).slice(0, 120) : '') : null; };
const crashed = sim => !!(sim.damage && sim.damage().crashed);
// the phase LINEUP entered as the planner enters it on a short or rough strip (no path, stopping at the hold)
function lineup(sim, def, a) {
  const ap = C.makePilot(sim, def, world(), { style: 'normal', profile: 'expert' });
  ap.setRoute(a, a); ap.departFrom(a, a); ap.update(1 / 60); sim.step(1 / 60);
  ap.path = null; ap.taxiPath = null; ap.pivSpot = null; ap.stopAfterLineup = true; ap.phase = 'LINEUP';
  return ap;
}

function caseA(k, f, off) {
  const def = defOf(k, f), h = world().aerodromes.find(a => a.id === 'HOME'), a = strip('HOME', h.hdg), u = [Math.cos(a.hdg), Math.sin(a.hdg)];
  const s0 = -300, sim = stand(def, a, a.x + s0 * u[0] - off * u[1], a.z + s0 * u[1] + off * u[0], a.hdg), ap = lineup(sim, def, a);
  const cr = () => { const c = sim.cgPos(); return -(c[0] - a.x) * u[1] + (c[2] - a.z) * u[0]; };
  let t = 0, end = null;
  for (; t < 130 * 60; t++) {
    ap.update(1 / 60); sim.step(1 / 60); trace(sim, a, t, 'A ' + k + ' ' + off);
    if (ap.phase !== 'LINEUP') { end = ap.phase; break; }
    if (crashed(sim)) break;
  }
  return { t: t / 60, cr: cr(), e: wrap(nose(sim) - a.hdg) * D, end, codes: codes(ap), look: ap.lineupLook, bad: dmg(sim) };
}
function caseB(k, f, n) {
  const at = ['HOME', 'w3', 'w15'][n % 3], sd = n % 2 ? 1 : -1, def = defOf(k, f);
  const h = world().aerodromes.find(a => a.id === at), a = strip(at, h.hdg), u = [Math.cos(a.hdg), Math.sin(a.hdg)];
  const s = -0.25 * a.len, sim = stand(def, a, a.x + s * u[0], a.z + s * u[1], a.hdg + Math.PI + sd * (1 + n / 2) / D), ap = lineup(sim, def, a);
  const c0 = sim.cgPos().slice(); let sw = 0, t = 0, h0 = nose(sim), turn = 0;
  for (; t < 60 * 60; t++) {
    ap.update(1 / 60); sim.step(1 / 60); trace(sim, a, t, 'B ' + k + ' ' + at + ' ' + n);
    const c = sim.cgPos(), h1 = nose(sim); turn += wrap(h1 - h0); h0 = h1;
    if (Math.abs(wrap(h1 - a.hdg)) < 0.2) break;
    sw = Math.max(sw, Math.hypot(c[0] - c0[0], c[2] - c0[2]));
    if (crashed(sim) || ap.phase !== 'LINEUP') break;
  }
  return { at, side: turn > 0 ? 'left' : 'right', t: t / 60, sw, done: Math.abs(wrap(nose(sim) - a.hdg)) < 0.2, bad: dmg(sim), ph: ap.phase };
}
function caseC(name, id, to, x, z, hdg, way) {
  const def = defOf('beaver', 'tile:beaver'), h = world().aerodromes.find(a => a.id === id), a = strip(id, h.hdg + (way < 0 ? Math.PI : 0)), b = strip(to);
  const sim = stand(def, a, x, z, hdg), ap = C.makePilot(sim, def, world(), { style: 'normal', profile: 'expert' });
  ap.departFrom(a, b);
  let t = 0, lu = 0, luMax = 0, re = 0, last = null;
  for (; t < 420 * 60; t++) {
    ap.update(1 / 60); sim.step(1 / 60);
    if (ap.phase === 'LINEUP') { lu++; luMax = Math.max(luMax, lu); } else lu = 0;
    if (ap.phase !== last) { if (ap.phase === 'DEPART' && last) re++; last = ap.phase; }
    if (ap.phase === 'ROLL' || crashed(sim) || ap.phase === 'STOPPED') break;
    trace(sim, a, t, 'C ' + name + ' ' + ap.phase);
  }
  const c = sim.cgPos(), tk = a.takeoffHdg, cr = -(c[0] - a.x) * Math.sin(a.hdg) + (c[2] - a.z) * Math.cos(a.hdg), ph = ap.phase, e = wrap(nose(sim) - tk) * D;
  // ...and the roll is flown until the wheels leave: lined up with the strip's other end still behind it, the user's Beaver rejected both take-offs at 7 s
  for (let i = 0; i < 60 * 60 && ap.phase === 'ROLL' && !crashed(sim); i++) { ap.update(1 / 60); sim.step(1 / 60); }
  return { name, t: t / 60, ph, off: ap.phase, cr, e, lu: luMax / 60, re: codes(ap).filter(q => q === 'replan' || q === 'lineup-timeout').length, bad: dmg(sim) };
}

function caseD() {
  const TR = require(path.join(T, '_tour_lib.js')), W2 = IN.islandWorld('jolene', { premises: fs.existsSync(fx) ? fs.readFileSync(fx, 'utf8') : null });
  const a = W2.aerodromes.find(q => q.id === 'HOME'), b = W2.aerodromes.find(q => q.id === 'w3'), def = Object.assign({}, defOf('beaver', 'tile:beaver'));
  const H = TR.gameHost(C, W2, def, a, b, {}); H.queueCmd({ cmd: 'start' });
  let t = 0, low = 99;
  for (; t < 420 * 60; t++) {
    H.step(); low = Math.min(low, Math.asin(-H.sim.axes()[0][1]) * D);
    const q = H.sim.damage(), ph = H.ap && H.ap.phase;
    if (q.propStrike || q.crashed || ph === 'LIFTOFF' || ph === 'ABORT' || ph === 'STOPPED') break;
  }
  return { t: t / 60, ph: H.ap && H.ap.phase, low, strike: !!H.sim.damage().propStrike, run: H.sim.eng.every(e => e.running), bad: dmg(H.sim) };
}

for (const [k, f] of PLANES) {
  for (const off of [5, -12, 23]) if (SH.take()) {
    const r = caseA(k, f, off), tag = 'A ' + k + ' from ' + Math.abs(off) + ' m ' + (off > 0 ? 'right' : 'left') + ': ';
    check(r.end === 'STOP' && Math.abs(r.cr) < 2.5 && Math.abs(r.e) < 5 && r.t < 60 && !r.codes.includes('lineup-timeout'), tag + 'lined up within 2.5 m and 5 deg inside 60 s',
      r.cr.toFixed(2) + ' m, ' + r.e.toFixed(1) + ' deg, ' + r.t.toFixed(0) + ' s, ' + (r.end || 'LINEUP') + (r.bad ? ', ' + r.bad : ''));
    check(!r.bad, tag + 'no damage', r.bad);
    if (off === 23) check(r.look > 0 && Math.atan(23 / r.look) * D >= 15, tag + 'the intercept it asks is 15 deg at least', r.look ? 'look ' + r.look.toFixed(0) + ' m, ' + (Math.atan(23 / r.look) * D).toFixed(1) + ' deg' : 'no ap.lineupLook');
  }
  if (SH.take()) {
    const def = defOf(k, f), lim = Math.max(6, 0.6 * C.groundRmin(def, 0.85)), R = [];
    for (let n = 0; n < 10; n++) R.push(caseB(k, f, n));
    const ok = r => r.done && r.sw <= lim, bad = () => R.filter(r => r.bad);
    if (SHOW) for (const r of R) console.log('       B ' + k + ' ' + r.at + ' ' + r.side + ': ' + (r.done ? 'round' : 'NOT ROUND (' + r.ph + ')') + ' in ' + r.t.toFixed(1) + ' s, ' + r.sw.toFixed(1) + ' m' + (r.bad ? ', ' + r.bad : ''));
    check(R.every(ok), 'B ' + k + ': 10 of 10 turns on the spot, within ' + lim.toFixed(1) + ' m of where it stood', R.filter(ok).length + ' of 10; worst ' + Math.max(...R.map(r => r.sw)).toFixed(1) + ' m; ' +
      ['left', 'right'].map(s => s + ' ' + R.filter(r => r.side === s && ok(r)).length + '/' + R.filter(r => r.side === s).length).join(', '));
    check(!bad().length, 'B ' + k + ': no damage in the turns', bad().length ? bad().length + ' of 10; ' + bad()[0].bad : '');
    check(['left', 'right'].every(s => R.some(r => r.side === s)), 'B ' + k + ': both ways round were flown');
  }
}
if (!ONLY.length || ONLY.includes('beaver')) for (const c of [['w3 the way the game took', 'w3', 'w15', -972.42, -2353.75, 2.884, 1], ['w15 leaving west', 'w15', 'w3', 1142.14, -9067.43, -0.1826, -1], ['w15 leaving east', 'w15', 'w3', 1142.14, -9067.43, -0.1826, 1]])
  if (SH.take()) {
    const r = caseC(...c);
    check(r.off === 'LIFTOFF' && !r.bad, 'C beaver ' + r.name + ': it takes off, whole', r.off + (r.bad ? ', ' + r.bad : ''));
    check(r.ph === 'ROLL' && Math.abs(r.cr) < 2.5 && Math.abs(r.e) < 6 && r.lu < 60 && !r.re, 'C beaver ' + r.name + ': the roll begins lined up (2.5 m, 6 deg), no line-up over 60 s, no replan',
      r.ph + ' at ' + r.t.toFixed(0) + ' s, ' + r.cr.toFixed(2) + ' m, ' + r.e.toFixed(1) + ' deg, the longest line-up ' + r.lu.toFixed(0) + ' s, ' + r.re + ' timeouts/replans' + (r.bad ? ', ' + r.bad : ''));
  }
if ((!ONLY.length || ONLY.includes('beaver')) && SH.take()) {
  const r = caseD();
  check(r.ph === 'LIFTOFF' && !r.strike && r.run && !r.bad, 'D beaver out of HOME as the game starts it: it taxis out and takes off, the propeller clear, whole',
    r.ph + ' at ' + r.t.toFixed(0) + ' s, the nose ' + r.low.toFixed(1) + ' deg at its lowest' + (r.strike ? ', PROPELLER STRIKE' : '') + (r.run ? '' : ', the engine stopped') + (r.bad ? ', ' + r.bad : ''));
}
// E. THE JOINED BEAVER'S CIRCLE (13 Dec, taxi4-1's hold; WS-333): the garage card's Beaver (the 'beaver' archetype's bake, joined -
//    1201 kg, T/W 0.45, not the tile's) from the middle of The Ridge (w12) facing west, calm, to HOME. Its turn round there is a long slow
//    circle on the inside brake with the tail wheel broken out and the power ramping: on taxi4-1 the engine mount blew up numerically at
//    25 s (members 117/118/125, 4.9x yield in 50 ms, nothing a taxi loads) where master's shorter turn lifted off at 109 s. It takes off
//    (or rejects) whole within 240 s.
function caseE() {
  const W3 = IN.islandWorld('jolene', { premises: fs.existsSync(fx) ? fs.readFileSync(fx, 'utf8') : null });
  W3.setDay({ wind: { kts: 0, dirDeg: 0, gust: 0, refH: 10, breeze: 0 } });
  require(path.join(T, 'pilot_trace.js')).loadPanel();
  const G = require(path.join(T, '_cage_design.js')), q = G.ARCHETYPES.find(x => x.key === 'beaver'), z = G.designBake(q.sel, q.over);
  const d0 = C.buildGen(J.gameSpecFull({ v: z.v, birth: 1, spec: z }).spec), def = Object.assign({}, d0, { params: Object.assign({}, d0.params, { damage: true }) });
  const a = W3.aerodromes.find(x => x.id === 'w12'), b = W3.aerodromes.find(x => x.id === 'HOME');
  const sim = C.makeSim(def, W3); sim.reset(0); if (sim.stance) sim.stance();
  C.placeAtLineup(sim, a, { x: a.x, z: a.z, hdg: a.hdg + Math.PI }, W3, def.refs);
  if (sim.setEngine && sim.eng) for (let i = 0; i < sim.eng.length; i++) sim.setEngine(i, { key: 'both', running: true });
  for (let i = 0; i < 120; i++) { sim.ctl.brake = 1; sim.step(1 / 60); }
  const ap = C.makePilot(sim, def, W3, { style: 'normal', profile: 'expert' }); ap.setRoute(a, b); ap.departFrom(a, b);
  let t = 0;
  for (; t < 240 * 60; t++) { ap.update(1 / 60); sim.step(1 / 60); if (crashed(sim) || ap.phase === 'LIFTOFF' || ap.phase === 'ABORT' || ap.phase === 'STOPPED') break; }
  return { t: t / 60, ph: ap.phase, bad: dmg(sim) };
}
if ((!ONLY.length || ONLY.includes('beaver') || ONLY.includes('beaverE')) && SH.take()) {
  const r = caseE();
  check((r.ph === 'LIFTOFF' || r.ph === 'ABORT') && !r.bad, 'E the joined Beaver from the middle of The Ridge facing west (its turn round a slow circle): it takes off or rejects, whole, within 240 s',
    r.ph + ' at ' + r.t.toFixed(0) + ' s' + (r.bad ? ', ' + r.bad : ''));
}
// F. THE PC-6 AT ITS MAX WEIGHT (14 Dec, PIVOT-LOAD; a validated card): loaded as the game loads it (the seats filled, the baggage to 60 kg,
//    then off again down to the card's designGross: 2245 kg), from the middle of w13 facing along it, calm, to HOME - its first move a
//    braked pivot, then the strip's length, its line-up 180 and the roll. taxi4-2 broke its tail fitting on that first pivot (the
//    stick eased forward after 0.1 s of linked rolling broke the wheel out under the inside brake at 1.0: 0.93 of the fitting's raw
//    yield in tension, 16 members at 4.1 s) and loaded it to 0.73-0.77 in the line-up (the inside brake alone, linked, past 1.2 m/s).
//    Flown on the damage PROBE (30_solver PEAK: no member yields, each one's peak load over its raw limit is the readout), over every
//    'tail' member through the whole departure: the peak TENSION at most master aa4c9e6d2's 0.65 (member 454) + 0.05, the peak load
//    either way at most master's 0.91 (member 424 in compression, master's own first pivot) + 0.03, and it lifts off within 240 s.
//    (A certified part may sit below its raw limit - Deform, 14 Dec - so the bar is master's peak, not the break)
const F_MAX_T = 0.65 + 0.05, F_MAX = 0.91 + 0.03, G_HOLD = 2.0;   // (G_HOLD: row G's bar, F asks it too)
function mtowSpec(spec) {
  const M = d => d.nodes.reduce((s, n) => s + n.m, 0), d0 = C.buildGen(spec), mt = d0.parts && +d0.parts.designGross > 0 ? +d0.parts.designGross : null;
  if (!mt) throw new Error('F: no designGross on the card');
  const S = JSON.parse(JSON.stringify(spec)), occ = Array(40).fill(1); S.cabin = Object.assign({}, S.cabin, { pax: 99, baggage: 60, occupied: occ });
  const bay = !!(S.cargo && S.cargo.len > 0); if (bay) S.cargo = Object.assign({}, S.cargo, { kg: Math.min(400, Math.max(0, mt - M(d0))) });
  let d = C.buildGen(S), m = M(d), k = 39;
  // over the MTOW: the freight off first, then the baggage, then a seat at a time from the back
  for (let it = 0; it < 60 && m > mt + 0.5; it++) {
    const over = m - mt;
    if (bay && S.cargo.kg > 0) S.cargo.kg = Math.max(0, S.cargo.kg - over);
    else if (S.cabin.baggage > 0) S.cabin.baggage = Math.max(0, S.cabin.baggage - over);
    else { while (k > 0 && !occ[k]) k--; if (k <= 0) break; occ[k] = 0; }
    d = C.buildGen(S); m = M(d);
  }
  return { def: d, m, mt };
}
// G's watch (MOMENTUM): the longest stretch, on the ground in TAXI / LINEUP, of standing still (under 0.2 m/s) on a brake (either toe
// over 0.3) with the power on (over 0.3) - the user's 1660 log: 45-50 s of it, the inside wheel locked, nothing moving
const holdWatch = () => { let run = 0, max = 0; return (sim, ap) => {
  const c = sim.ctl, v = sim.cgVel(), still = Math.hypot(v[0], v[2]) < 0.2, br = (+c.brake || 0) > 0.3 || Math.abs(+c.brakeD || 0) > 0.3;
  run = (ap.phase === 'TAXI' || ap.phase === 'LINEUP') && still && br && (+c.thr || 0) > 0.3 ? run + 1 / 60 : 0; if (run > max) max = run; return max; }; };
function caseF() {
  const W3 = IN.islandWorld('jolene', { premises: fs.existsSync(fx) ? fs.readFileSync(fx, 'utf8') : null });
  W3.setDay({ wind: { kts: 0, dirDeg: 0, gust: 0, refH: 10, breeze: 0 } });
  const L = mtowSpec(J.loadBuild('builds/candidates/pc6_drafting_2026-11-11.json').spec);
  const def = Object.assign({}, L.def, { params: Object.assign({}, L.def.params, { damage: true, damageProbe: true }) });
  const a = W3.aerodromes.find(x => x.id === 'w13'), b = W3.aerodromes.find(x => x.id === 'HOME');
  const sim = C.makeSim(def, W3); sim.reset(0); if (sim.stance) sim.stance();
  C.placeAtLineup(sim, a, { x: a.x, z: a.z, hdg: a.hdg }, W3, def.refs);
  if (sim.setEngine && sim.eng) for (let i = 0; i < sim.eng.length; i++) sim.setEngine(i, { key: 'both', running: true });
  for (let i = 0; i < 120; i++) { sim.ctl.brake = 1; sim.step(1 / 60); }
  const ap = C.makePilot(sim, def, W3, { style: 'normal', profile: 'expert' }); ap.setRoute(a, b); ap.departFrom(a, b);
  let t = 0, hold = 0; const hw = holdWatch();
  for (; t < 240 * 60; t++) { ap.update(1 / 60); sim.step(1 / 60); hold = hw(sim, ap); if (ap.phase === 'LIFTOFF' || ap.phase === 'ABORT' || ap.phase === 'STOPPED') break; }
  const P = sim.damagePeak(); let pt = 0, it = -1, pa = 0, ia = -1;
  def.beams.forEach((q, i) => { if (q.cls !== 'tail') return; if (P.t[i] > pt) { pt = P.t[i]; it = i; } const v = Math.max(P.t[i], P.c[i]); if (v > pa) { pa = v; ia = i; } });
  return { t: t / 60, ph: ap.phase, m: L.m, pt, it, pa, ia, hold };
}
if ((!ONLY.length || ONLY.includes('pc6') || ONLY.includes('pc6F')) && SH.take()) {
  const r = caseF();
  check(r.ph === 'LIFTOFF' && r.pt <= F_MAX_T && r.pa <= F_MAX && r.hold <= G_HOLD, 'F the PC-6 at its max weight from the middle of w13, calm (a braked pivot first): every tail member under master\'s peak + the margin (tension ' + F_MAX_T.toFixed(2) + ', either way ' + F_MAX.toFixed(2) + ' of its raw limit), lift-off within 240 s',
    r.ph + ' at ' + r.t.toFixed(0) + ' s, ' + r.m.toFixed(0) + ' kg; tension ' + r.pt.toFixed(2) + ' (member ' + r.it + '), either way ' + r.pa.toFixed(2) + ' (member ' + r.ia + '); the longest braked stand ' + r.hold.toFixed(1) + ' s');
}
// G. NEVER LOCKED FROM A STANDSTILL (MOMENTUM, THE USER 14 Dec, the 1660 log: "it has the brake left at full and nothing is moving. At
//    least it should let the movement start without brake, get momentum, then brake"): the Cub from the user's two poses, its turn on
//    the spot at the top of Fishing Village (w3, facing west along it, for Lindsey Lake w2) and at the far end of Old Community (w6, from
//    where the user's reject stopped, for w13 - a backtrack and the turn facing the end's ~4 % rise), calm; and the PC-6 of row F. Never
//    more than 2 s stood on a brake with the power on in TAXI / LINEUP, and it lifts off within 240 s. Master stood 240 s at both
function caseG(x, z, hdg, fromId, toId) {
  const W3 = IN.islandWorld('jolene', { premises: fs.existsSync(fx) ? fs.readFileSync(fx, 'utf8') : null });
  W3.setDay({ wind: { kts: 0, dirDeg: 0, gust: 0, refH: 10, breeze: 0 } });
  const d0 = C.buildGen(J.loadBuild('builds/cub_2026-09-20_corrected.json').spec), def = Object.assign({}, d0, { params: Object.assign({}, d0.params, { damage: true }) });
  const a = W3.aerodromes.find(q => q.id === fromId), b = W3.aerodromes.find(q => q.id === toId);
  const sim = C.makeSim(def, W3); sim.reset(0); if (sim.stance) sim.stance();
  C.placeAtLineup(sim, a, { x, z, hdg }, W3, def.refs);
  if (sim.setEngine && sim.eng) for (let i = 0; i < sim.eng.length; i++) sim.setEngine(i, { key: 'both', running: true });
  for (let i = 0; i < 120; i++) { sim.ctl.brake = 1; sim.step(1 / 60); }
  const ap = C.makePilot(sim, def, W3, { style: 'normal', profile: 'expert' }); ap.setRoute(a, b); ap.departFrom(a, b);
  let t = 0, hold = 0; const hw = holdWatch();
  for (; t < 240 * 60; t++) { ap.update(1 / 60); sim.step(1 / 60); hold = hw(sim, ap); if (crashed(sim) || ap.phase === 'LIFTOFF' || ap.phase === 'ABORT' || ap.phase === 'STOPPED') break; }
  return { t: t / 60, ph: ap.phase, hold, bad: dmg(sim) };
}
if ((!ONLY.length || ONLY.includes('cub') || ONLY.includes('cubG')) && SH.take()) {
  for (const [nm, x, z, hdg, f0, t0] of [['the top of Fishing Village (w3)', -969.1, -2354.7, 2.883, 'w3', 'w2'], ['the far end of Old Community (w6)', -4088.4, -22108.3, -3.115, 'w6', 'w13']]) {
    const r = caseG(x, z, hdg, f0, t0);
    check(r.ph === 'LIFTOFF' && r.hold <= G_HOLD && !r.bad, 'G the Cub from ' + nm + ', calm: never over ' + G_HOLD + ' s stood on a brake with the power on, lift-off within 240 s',
      r.ph + ' at ' + r.t.toFixed(0) + ' s, the longest braked stand ' + r.hold.toFixed(1) + ' s' + (r.bad ? ', ' + r.bad : ''));
  }
}
// H (ONE-WAY, THE USER 14 Dec: "we approach over end 0, but naturally we take off the other way, so the side for in and out is the same"
//    - "Should also work for end 1 of course"; the 3080 log: the STOL Cessna landed Glider Field uphill, taxied the whole strip back
//    down and took off uphill). Master: the take-off the landing's way, 250-330 m taxied back first
function caseH(id, file, kts) {
  const W3 = IN.islandWorld('jolene', { premises: fs.existsSync(fx) ? fs.readFileSync(fx, 'utf8') : null });
  const d0 = C.buildGen(J.loadBuild(file).spec), def = Object.assign({}, d0, { params: Object.assign({}, d0.params, { damage: true }) });
  const a = W3.aerodromes.find(q => q.id === id), b = W3.aerodromes.find(q => q.id === 'HOME'), L = +a.landHdg, u = [Math.cos(L), Math.sin(L)];
  // (kts: the wind FROM ahead of the landing - the user's 3080 day at Glider Field, ~4-5 m/s from ~185 deg on a landing at 186: the
  //  landing's way into wind, the old reading taxied 260 m back down for it; the way out over the end it came in over is downwind)
  W3.setDay({ wind: { kts: kts || 0, dirDeg: kts ? ((Math.atan2(u[0], -u[1]) * 180 / Math.PI) + 360) % 360 : 0, gust: 0, refH: 10, breeze: 0 } });
  const sim = C.makeSim(def, W3); sim.reset(0); if (sim.stance) sim.stance();
  C.placeAtLineup(sim, a, { x: a.x + u[0] * a.len / 3, z: a.z + u[1] * a.len / 3, hdg: L }, W3, def.refs);
  if (sim.setEngine && sim.eng) for (let i = 0; i < sim.eng.length; i++) sim.setEngine(i, { key: 'both', running: true });
  for (let i = 0; i < 120; i++) { sim.ctl.brake = 1; sim.step(1 / 60); }
  const ap = C.makePilot(sim, def, W3, { style: 'normal', profile: 'expert' }); ap.setRoute(a, b); ap.departFrom(a, b);
  let t = 0, taxi = 0, dot = null, sRoll = null;
  for (; t < 240 * 60; t++) {
    ap.update(1 / 60); sim.step(1 / 60); const v = sim.cgVel();
    if (ap.phase === 'TAXI' || ap.phase === 'LINEUP') taxi += Math.hypot(v[0], v[2]) / 60;
    // (the way flown read at the lift-off - the roll's first step starts from a stop; where the roll began: along u from the middle)
    if (ap.phase === 'ROLL' && sRoll === null) { const c = sim.cgPos(); sRoll = (c[0] - a.x) * u[0] + (c[2] - a.z) * u[1]; }
    if (ap.phase === 'LIFTOFF') { const n = v[0] * u[0] + v[2] * u[1], m = Math.hypot(v[0], v[2]) || 1; dot = n / m; }
    if (crashed(sim) || ap.phase === 'LIFTOFF' || ap.phase === 'ABORT' || ap.phase === 'STOPPED') break;
  }
  return { t: t / 60, ph: ap.phase, taxi, dot, sRoll, len: a.len, bad: dmg(sim) };
}
if ((!ONLY.length || ONLY.includes('cub') || ONLY.includes('cubH')) && SH.take()) {
  for (const [pl, file, id, nm, kts] of [['the Cub', 'builds/cub_2026-09-20_corrected.json', 'w23', 'Glider Field (over end 0)'], ['the STOL Cessna', 'builds/cessna_stol_2026-12-07.json', 'w23', 'Glider Field (over end 0), 8 kt down the landing way', 8], ['the PC-6', 'builds/candidates/pc6_drafting_2026-11-11.json', 'w23', 'Glider Field (over end 0), 8 kt down the landing way', 8], ['the Cub', 'builds/cub_2026-09-20_corrected.json', 'xw_rough', '02R/20L (over end 1)']]) {
    const r = caseH(id, file, kts);
    check(r.ph === 'LIFTOFF' && r.dot !== null && r.dot < -0.9 && r.sRoll > 0 && r.taxi <= r.len / 2 && !r.bad, 'H ' + pl + ' stopped where a landing on ' + nm + ' ends: the take-off the other way, out over the end it came in over, the roll begun in the half it stopped in (never taxied back down: half the strip at most)',
      r.ph + ' at ' + r.t.toFixed(0) + ' s, the roll ' + (r.dot === null ? 'never' : (r.dot < 0 ? 'against' : 'along') + ' the landing way (' + r.dot.toFixed(2) + ')') + ', begun ' + (r.sRoll === null ? '-' : r.sRoll.toFixed(0)) + ' m from the middle, ' + r.taxi.toFixed(0) + ' m rolled before it (half the strip ' + (r.len / 2).toFixed(0) + ')' + (r.bad ? ', ' + r.bad : ''));
  }
}
console.log('GATE TDLINE: ' + (nFail ? 'FAIL (' + nFail + ')' : 'PASS'));
process.exit(nFail ? 1 : 0);

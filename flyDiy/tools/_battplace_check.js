#!/usr/bin/env node
// GATE BATTPLACE (WS-252, the user via A0, 7 Dec 2026: "garage controls to place the battery by hand ... it must stay on
// structure the frame can bill, never floating") - spec.systems.battPlace = { st, y, x }, the Instruments column's three
// rows under the battery (tools/_cage_panel.js); the ring it snaps to and the billed centre are the core's
// (60_gen_spec.js genBattPlace, over genRingXs / genRingST - the frame's own rings, one home); the frame bills the battery
// on that ring's four nodes (61_gen_frame.js), the starter cable runs from it (genHarnessKg), and the box is drawn where
// it is billed (tools/_cage_eng.js battDraw, on every ring: the bay's own box on the engine's plate stands 37 cm ahead
// of the C172's ring 0, so a placed battery turns it off and is drawn on the billed ring, the firewall's included).
//
//   node tools/_battplace_check.js                     -> "GATE BATTPLACE: PASS|FAIL" (laws 1-4)
//   node tools/_battplace_check.js --selftest          -> a copy of the core with the battPlace billing ignored: law 2
//                                                         must FAIL (the gate says PASS when it does)
//   node tools/_battplace_check.js --master=<core.js>  -> law 1 against that core (master's tools/flight_core.js) instead
//                                                         of the feature taken out of this one
//   node tools/_battplace_check.js --no-cage           -> laws 1-2 only (seconds)
//
// THE LAWS (the Cub and the C172 archetypes: tools/_cage_design.js ARCHETYPES through designBake)
//   1. ABSENT IS MASTER, TO THE BIT: no battPlace -> the resolved spec's JSON, every node's mass and the CG equal the
//      reference core's (master's with --master; else this core with genBattPlace answering null and the normaliser's
//      battPlace block taken out - the feature compiled out). And the normaliser: clamped, non-numbers dropped, the key
//      gone when empty (a cleared row's null leaves the build the unplaced one, to the bit).
//   2. EACH ROW MOVES THE BILLING AS DESIGNED, on the same airframe (the absent build's resolved spec re-fed: its
//      _frame keeps the gear and the structure): the node masses move only on the firewall ring (the battery off its
//      lower pair, the harness's change on its top pair) and the placed ring (m_b x the bilinear weights), each within
//      1e-9 kg; the CG shift = (m_b dx + the cable's own change at the firewall) / M within 1 mm; the starter cable's kg
//      follows the battery's distance to the engine (install x 2 x cableKgM x the feed's change, within 2 g). St 0.85
//      snaps to a ring short of the last (never the tailpost's).
//   3. THE DRAWN BOX IS WHERE IT IS BILLED, through the headless cage (tools/_scene_headless.js with the panel, the join
//      re-run on the joined build as the game's garage does): the battBox's centre within 2 cm of the billed centre
//      across the ring's section (y, z); fore/aft centred on an aft ring (2 cm), and on the firewall (ring 0) standing on
//      its forward face (the engine's side): the centre within half its own depth + 2 cm, its aft face on the station
//      (2 cm), never aft of it - one case in the scene, the bay's own box off.
//   4. THE BOX STAYS INSIDE ITS RING'S SECTION (floor to deck, wall to wall, 1 mm), the firewall's included.
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
const TPL = require('./_test_planes.js');   // the test planes (archetypes retired, tools only)
const T = __dirname;
const argv = process.argv.slice(2);
const SELF = argv.includes('--selftest'), NOCAGE = argv.includes('--no-cage') || SELF;
const MASTER = (argv.find(a => a.startsWith('--master=')) || '').slice(9) || null;
const CORE = path.join(T, 'flight_core.js');
let C = require(CORE);
const coreCopy = (mut, tag) => {
  const src = fs.readFileSync(CORE, 'utf8'), out = mut(src);
  if (out === src) return null;
  const f = path.join(os.tmpdir(), 'battplace_' + tag + '_' + process.pid + '.js');
  fs.writeFileSync(f, out);
  try { return require(f); } finally { try { fs.unlinkSync(f); } catch (e) {} }
};
// the selftest's mutant: the frame bills the battery on the firewall's lower pair whatever the rows say
const MUT_A = 'const BP = genBattPlace(S), Fb = BP && F[BP.i];';
if (SELF) {
  const M = coreCopy(s => s.replace(MUT_A, 'const BP = null, Fb = null;'), 'selftest');
  if (!M) { console.log('GATE BATTPLACE selftest: FAIL (the billing line is not in the core)'); process.exit(1); }
  C = M;
}
const BJ = require(path.join(T, '_bake_joined.js'));
const { D } = BJ.loadPanel();

const fails = [];
const ok = (c, label, info) => { console.log((c ? '  ok    ' : '  FAIL  ') + label + (info ? ' - ' + info : '')); if (!c) fails.push(label); return c; };
const clone = o => JSON.parse(JSON.stringify(o));
const baked = {};
const specOf = key => {
  if (!baked[key]) { const A = TPL.of(D).TEST_PLANES.find(x => x.key === key); baked[key] = JSON.stringify(D.designBake(A.sel, A.over)); }
  return JSON.parse(baked[key]);
};
const massCG = d => { let m = 0; const s = [0, 0, 0];
  for (const n of d.nodes) { m += n.m; for (let k = 0; k < 3; k++) s[k] += n.m * n.p[k]; }
  return { M: m, cg: s.map(v => v / m) }; };
const KEYS = [['cub', 'Cub'], ['c172', 'C172']];

// ---- 1. absent = master -------------------------------------------------------------------------------------------------
if (!SELF) {
  console.log('== 1. absent is master, to the bit ==');
  const REF = MASTER ? require(path.resolve(MASTER))
    : coreCopy(s => s.replace('function genBattPlace(S, Sr) {', 'function genBattPlace(S, Sr) { return null;')
                     .replace("if ('battPlace' in sy) {", 'if (false) {'), 'ref');
  ok(!!REF, 'the reference core: ' + (MASTER ? MASTER : 'this core with the feature taken out'));
  if (REF) for (const [k, lab] of KEYS) {
    const S = specOf(k);
    const a = C.resolveSpec(clone(S)).spec, b = REF.resolveSpec(clone(S)).spec;
    ok(JSON.stringify(a) === JSON.stringify(b), lab + ': the resolved spec\'s JSON is the reference\'s');
    const da = C.buildGen(clone(S)), db = REF.buildGen(clone(S));
    const same = da.nodes.length === db.nodes.length && da.nodes.every((n, i) => n.m === db.nodes[i].m &&
      n.p[0] === db.nodes[i].p[0] && n.p[1] === db.nodes[i].p[1] && n.p[2] === db.nodes[i].p[2]);
    const A = massCG(da), B = massCG(db);
    ok(same && A.cg.every((v, i) => v === B.cg[i]) && A.M === B.M,
      lab + ': every node\'s mass and place, and the CG, to the bit', da.nodes.length + ' nodes, ' + A.M.toFixed(4) + ' kg, CG x ' + A.cg[0].toFixed(6));
    // a cleared row (null) and a whole key cleared: normalised away - the unplaced build, to the bit
    const Sn = clone(S); Sn.systems = Object.assign({}, Sn.systems, { battPlace: { st: null, y: 'x' } });
    const Sz = clone(S); Sz.systems = Object.assign({}, Sz.systems, { battPlace: null });
    const rn = C.resolveSpec(Sn).spec, rz = C.resolveSpec(Sz).spec;
    ok(!('battPlace' in rn.systems) && !('battPlace' in rz.systems) && JSON.stringify(rn) === JSON.stringify(a),
      lab + ': a cleared row (null, a non-number) or a cleared key leaves no battPlace, the spec the unplaced one');
    const Sc = clone(S); Sc.systems = Object.assign({}, Sc.systems, { battPlace: { st: 2, y: -1, x: 5, junk: 1 } });
    const bc = C.resolveSpec(Sc).spec.systems.battPlace;
    ok(bc && bc.st === 0.85 && bc.y === 0 && bc.x === 1 && !('junk' in bc), lab + ': the rows clamped (st 0.85, y 0, x 1), nothing else kept', JSON.stringify(bc));
  }
}

// ---- 2. each row moves the billing as designed ------------------------------------------------------------------------
console.log('== 2. each row moves the billing as designed (the same airframe) ==');
const REPORT = {};
for (const [k, lab] of KEYS) {
  const d0a = C.buildGen(specOf(k));
  const S0 = d0a.spec;                                   // resolved, with _frame: the same airframe re-fed
  const d0 = C.buildGen(clone(S0));
  const F = d0.parts.F, n0 = d0.nodes.length;
  const R0 = C.genSystemsResolve(d0.spec);
  const bRow = R0.rows.find(r => r.key.startsWith('battery:')), h0 = R0.rows.find(r => r.key === 'harness');
  if (!ok(!!bRow && !!h0, lab + ': a battery and a harness are billed')) continue;
  const mb = bRow.kg, A0 = massCG(d0), xs = C.genRingXs(d0.spec), ex = (d0.spec.engines[0] && +d0.spec.engines[0].x) || 0;
  const H = C.GEN_ELEC.harness.runs, st0 = C.GEN_ELEC.starter[R0.elec.starter];
  const cm = x => Math.round(x * 100) / 100, feedOf = xb => Math.max(H.minFeedM, cm(Math.abs(xb - ex) + 0.2));
  ok(xs.length === F.length, lab + ': the core\'s rings are the frame\'s (' + xs.length + ' rings)',
     xs.map(x => x.toFixed(3)).join(' ') + ' | frame ' + F.map(f => d0.nodes[f.BL].p[0].toFixed(3)).join(' '));
  ok(xs.every((x, i) => x === d0.nodes[F[i].BL].p[0]), lab + ': every ring station to the bit');
  const CASES = [
    ['ring 0, on the floor, centred', { st: 0 }],
    ['ring 0, at the deck, right', { st: 0, y: 1, x: 1 }],
    ['mid fuselage, half up, left', { st: 0.45, y: 0.5, x: -0.6 }],
    ['the last allowed station (0.85)', { st: 0.85 }],
    ['the last allowed station, high, right', { st: 0.85, y: 0.8, x: 0.4 }],
  ];
  for (const [cl, bp] of CASES) {
    const S1 = clone(S0); S1.systems = Object.assign({}, S1.systems, { battPlace: bp });
    const d1 = C.buildGen(S1);
    const BP = C.genBattPlace(d1.spec);
    if (!ok(!!BP && d1.nodes.length === n0, lab + ' ' + cl + ': placed, the same lattice', BP ? 'ring ' + BP.i + ' (' + BP.role + ')' : 'none')) continue;
    ok(BP.i <= xs.length - 2, lab + ' ' + cl + ': the ring is never the last (the tailpost\'s)', 'ring ' + BP.i + ' of ' + xs.length);
    const R1 = C.genSystemsResolve(d1.spec), h1 = R1.rows.find(r => r.key === 'harness');
    const dh = h1.kg - h0.kg;
    // the cable: install x 2 x cableKgM x the feed's change (both rows rounded to the gram)
    const dhWant = st0 && st0.cableKgM ? H.install * 2 * st0.cableKgM * (feedOf(xs[BP.i]) - feedOf(0)) : 0;
    ok(Math.abs(dh - dhWant) <= 0.002, lab + ' ' + cl + ': the starter cable follows the battery to the engine',
       'harness ' + h0.kg.toFixed(3) + ' -> ' + h1.kg.toFixed(3) + ' kg (' + (dh >= 0 ? '+' : '') + dh.toFixed(3) + ', want ' + dhWant.toFixed(3) + ')');
    // the node masses: only the firewall ring's and the placed ring's move, by the design's weights
    const want = new Map();
    const add = (i, m) => want.set(i, (want.get(i) || 0) + m);
    add(F[0].BL, -0.5 * mb); add(F[0].BR, -0.5 * mb); add(F[0].TL, 0.5 * dh); add(F[0].TR, 0.5 * dh);
    const Fi = F[BP.i];
    add(Fi.BL, mb * BP.wB * BP.wL); add(Fi.BR, mb * BP.wB * BP.wR); add(Fi.TL, mb * BP.wT * BP.wL); add(Fi.TR, mb * BP.wT * BP.wR);
    let worst = 0, where = '';
    for (let i = 0; i < n0; i++) { const e = Math.abs((d1.nodes[i].m - d0.nodes[i].m) - (want.get(i) || 0)); if (e > worst) { worst = e; where = d0.nodes[i].tag; } }
    ok(worst <= 1e-9, lab + ' ' + cl + ': the masses move only where billed (the ring\'s four nodes by y and x)', 'worst ' + worst.toExponential(2) + ' kg' + (where ? ' at ' + where : ''));
    // the CG: the battery's moment and the cable's own change (at the firewall, x = 0)
    const A1 = massCG(d1), M1 = A0.M + dh;
    const cgWant = (A0.M * A0.cg[0] + mb * xs[BP.i]) / M1;
    ok(Math.abs(A1.cg[0] - cgWant) <= 1e-3 && Math.abs(A1.M - M1) <= 1e-6, lab + ' ' + cl + ': the CG shift is the battery\'s moment and the cable\'s (1 mm)',
       'CG x ' + A0.cg[0].toFixed(4) + ' -> ' + A1.cg[0].toFixed(4) + ' m (' + (1000 * (A1.cg[0] - A0.cg[0])).toFixed(1) + ' mm, want ' +
       (1000 * (cgWant - A0.cg[0])).toFixed(1) + '), m_b ' + mb + ' kg at ' + xs[BP.i].toFixed(3) + ' m, M ' + A1.M.toFixed(2) + ' kg');
    const pa = d1.parts.battAt;
    ok(!!pa && pa.ring === BP.i && pa.at.every((v, q) => Math.abs(v - BP.at[q]) < 1e-9), lab + ' ' + cl + ': the frame\'s record (parts.battAt) is the core\'s billed centre',
       pa ? '[' + pa.at.map(v => v.toFixed(3)).join(', ') + ']' : 'none');
    (REPORT[lab] = REPORT[lab] || []).push({ cl, ring: BP.i, role: BP.role, x: xs[BP.i], dcg: A1.cg[0] - A0.cg[0], cg0: A0.cg[0], cg1: A1.cg[0],
      h0: h0.kg, h1: h1.kg, feed0: feedOf(0), feed1: feedOf(xs[BP.i]), stKg: st0 ? 2 * st0.cableKgM * H.install : 0 });
  }
  ok(!d0.parts.battAt, lab + ': the unplaced build carries no battAt record');
}
for (const lab of Object.keys(REPORT)) for (const r of REPORT[lab])
  console.log('  REPORT ' + lab + ' ' + r.cl + ': ring ' + r.ring + ' (' + r.role + ', x ' + r.x.toFixed(3) + ' m) CG x ' + r.cg0.toFixed(4) + ' -> ' + r.cg1.toFixed(4) +
    ' (' + (1000 * r.dcg).toFixed(1) + ' mm); starter feed ' + r.feed0.toFixed(2) + ' -> ' + r.feed1.toFixed(2) + ' m, starter cable ' +
    (r.feed0 * r.stKg).toFixed(3) + ' -> ' + (r.feed1 * r.stKg).toFixed(3) + ' kg installed; harness ' + r.h0.toFixed(3) + ' -> ' + r.h1.toFixed(3) + ' kg');

// ---- 3-4. the drawn box, through the headless cage ----------------------------------------------------------------------
function cageRun(lab, spec0, bp) {
  const SH = require(path.join(T, '_scene_headless.js'));
  const S = clone(spec0); S.systems = Object.assign({}, S.systems, { battPlace: bp });
  // pass 1: the build as the garage opens it (the layers, the join's measures, the merge); the Instruments column
  // seeded from the build first, as the editor's load does (its toSpec is the join's `systems`)
  { const W0 = SH.context().ctx; if (W0.CAGE_PANEL && W0.CAGE_PANEL.fromSpec) W0.CAGE_PANEL.fromSpec(S.systems); }
  const r1 = BJ.bakeJoined(S);
  const J = r1.spec, W = r1.W;
  const def = C.buildGen(clone(J));
  const billed = def.parts.battAt;
  // pass 2: the joined build drawn again as the game does (the panel seeded from it, the rings off the built aeroplane's
  // resolved spec), the join run once more: its datum, and the battery drawn through it
  if (W.CAGE_PANEL && W.CAGE_PANEL.fromSpec) W.CAGE_PANEL.fromSpec(J.systems);
  const r2 = SH.sceneBuild(J, { garage: J, resolved: () => clone(def.spec) });
  { const THREE = W.THREE, outer = new THREE.Group(), inner = new THREE.Group();
    for (const ch of r2.scene.children.slice()) inner.add(ch);
    outer.add(inner); r2.scene.add(outer); r2.scene.updateMatrixWorld(true); }
  W.CAGE_UI = { P: r2.P };
  BJ.joinIn(W);
  W.CAGE_JOIN.export();
  const rec = W.CAGE_BATT && W.CAGE_BATT.rec;
  // the drawn battBox's own vertices (the case battDraw stood in the scene)
  let drawn = 0;
  r2.scene.traverse(o => { if (o.name === 'cageBattery') drawn++; });
  return { billed, rec, drawn, errors: (r1.errors || []).concat(r2.errors || []), sec: billed ? C.genBattPlace(def.spec).ring : null, W };
}
if (!NOCAGE) {
  console.log('== 3-4. the drawn box is where it is billed, inside its ring (the headless cage, the join re-run) ==');
  const SH = require(path.join(T, '_scene_headless.js'));
  SH.context({ include: SH.WHOLE_LAYERS });
  SH.stubCanvas();
  const ce = console.error, cw = console.warn; console.error = () => {}; console.warn = () => {};
  const RUNS = [['C172', 'c172', { st: 0, y: 0.45, x: 0.3 }, 'the firewall (ring 0)'],
                ['C172', 'c172', { st: 0.45, y: 0.3, x: -0.4 }, 'an aft ring'],
                ['Cub', 'cub', { st: 0.4, y: 0.5, x: 0.4 }, 'an aft ring']];
  const out = [];
  for (const [lab, key, bp, where] of RUNS) {
    let r = null;
    try { r = cageRun(lab, specOf(key), bp); } catch (e) { r = { err: e }; }
    out.push([lab, where, bp, r]);
  }
  console.error = ce; console.warn = cw;
  for (const [lab, where, bp, r] of out) {
    const tag = lab + ' on ' + where + ' ' + JSON.stringify(bp);
    if (!ok(r && !r.err && r.billed && r.rec && r.rec.frame, tag + ': billed and drawn, the record read',
      r && r.err ? String(r.err.stack || r.err).split('\n').slice(0, 2).join(' | ') : r ? (r.billed ? '' : 'not billed ') + (r.rec ? '' : 'no record ') + (r.errors.length ? r.errors[0].split('\n')[0] : '') : '')) continue;
    const c = r.rec.frame.centre, b = r.billed.at;
    const dSec = Math.hypot(c[1] - b[1], c[2] - b[2]), dx = Math.abs(c[0] - b[0]);
    const half = 0.5 * (r.rec.frame.max[0] - r.rec.frame.min[0]);
    const fw = r.billed.ring === 0, aftFace = r.rec.frame.max[0];
    ok(r.rec.ring === r.billed.ring && r.rec.on === (fw ? 'firewall' : 'ring') && r.drawn === 1,
      tag + ': drawn on the billed ring (' + r.rec.on + ', ring ' + r.rec.ring + ')', r.drawn + ' case(s) in the scene');
    ok(dSec <= 0.02 && dx <= (fw ? half : 0) + 0.02 && (!fw || (aftFace <= b[0] + 0.02 && aftFace >= b[0] - 0.02)),
       tag + ': the drawn battBox\'s centre is within 2 cm of the billed one' + (fw ? ' (on the firewall\'s forward face)' : ''),
       'across the section ' + (100 * dSec).toFixed(1) + ' cm, fore/aft ' + (100 * dx).toFixed(1) + ' cm (half its depth ' + (100 * half).toFixed(1) + ' cm' +
       (fw ? ', aft face ' + (100 * (aftFace - b[0])).toFixed(1) + ' cm off the station' : '') + '); drawn [' +
       c.map(v => v.toFixed(3)).join(', ') + '], billed [' + b.map(v => v.toFixed(3)).join(', ') + ']');
    {
      const s = r.sec, lo = r.rec.frame.min, hi = r.rec.frame.max, e = 1e-3;
      ok(lo[1] >= s.yb - e && hi[1] <= s.yt + e && lo[2] >= -s.w - e && hi[2] <= s.w + e,
        tag + ': the box stays inside its ring\'s section', 'y ' + lo[1].toFixed(3) + '..' + hi[1].toFixed(3) + ' in ' + s.yb.toFixed(3) + '..' + s.yt.toFixed(3) +
        ', z ' + lo[2].toFixed(3) + '..' + hi[2].toFixed(3) + ' in +-' + s.w.toFixed(3));
    }
  }
}

const N = fails.length;
if (SELF) {
  const red = fails.some(f => / CG shift | the masses move /.test(f));
  console.log('GATE BATTPLACE selftest: ' + (red ? 'PASS (the core with the billing ignored fails law 2: ' + N + ' failures)' : 'FAIL (law 2 stayed green on the broken core)'));
  process.exit(red ? 0 : 1);
}
console.log('GATE BATTPLACE: ' + (N ? 'FAIL (' + N + ': ' + fails.slice(0, 4).join('; ') + ')' : 'PASS'));
process.exit(N ? 1 : 0);

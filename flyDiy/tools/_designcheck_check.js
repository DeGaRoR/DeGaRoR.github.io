#!/usr/bin/env node
// _designcheck_check.js — GATE DESIGNCHECK (G2640 DESIGN-TRUST): the bench's
// design check says what the numbers say, with pointers, and is right.
//
// The user, 10 Oct: "the first bench check should be able to detect something
// bad from the numbers alone ... deterministic check with real pointers on
// problems." 64b_gen_design.js measures the built aeroplane's derivatives in
// the solver's own tunnel and solves its modes; this proves the rows:
//
//   VALIDATED   the Cub, the Jodel, the Cessna, the Cessna on floats, the twin
//               on floats: no FAIL row (a WARN is a pointer, printed)
//   DOCTORED    a design broken one way at a time must FAIL on the row that
//               names that defect, and carry a fix: the fin shrunk, a sliver,
//               dragged forward; the stab shrunk; the tail pulled forward
//               (judged at the worst loading corner); no aileron
//   SWEEPS      the physics must point the right way on ANY build: more fin ->
//               more yaw stiffness, more dutch-roll damping and a less stable
//               spiral; more dihedral -> more dihedral effect and a more
//               stable spiral; the tail further aft -> more static margin
//   DATA        every row carries id / group / level / value / limit / why
//               (and a fix when it is not a pass) - CERT-SLIM reads them
//   DETERMINISM the same build twice, the same rows to the bit
//   --sim       (full tier) THE MODEL AGAINST THE SIM: the Cub trimmed hands
//               off, banked 2 deg either way - the antisymmetric bank's growth
//               against the predicted spiral root (same sign, within 2x), and
//               the mosquito (3) stable in both
//
//   node tools/_designcheck_check.js [--sim] [--only=sim]
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const C = require('./flight_core.js');
const BJ = require('./_bake_joined.js');
BJ.loadPanel();
const argv = process.argv.slice(2);
const SIM = argv.includes('--sim') || argv.includes('--only=sim');
const ONLY_SIM = argv.includes('--only=sim');

let fails = 0, checks = 0;
const ok = (c, m) => { checks++; if (!c) fails++; console.log((c ? '  ok     ' : '  FAIL   ') + m); };
const rd = f => { const j = JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8')); return j.spec || j; };
const floats = s => { s.gear.type = 'floats'; s.cage = Object.assign({}, s.cage, { gearFloats: 1 }); };
const joined = (f, patch) => { const s = rd(f); if (patch) patch(s); return BJ.bakeJoined(s).spec; };
// corners: the static margin is judged at the WORST loading corner (the
// shakedown's envelope), as a weight-and-balance sheet is; the sweeps run
// without them (the as-drawn margin moves the same way, at a fifth the cost)
const check = (J, mut, corners) => {
  const S = JSON.parse(JSON.stringify(J));
  if (mut) mut(S);
  const def = C.buildGen(S);
  const sh = C.genShakedown(def, { corners: !!corners });
  return { def, sh, dc: sh.design };
};
const line = dc => dc.rows.map(r => r.id + '=' + (r.value == null ? '-' : r.value) + (r.level === 'pass' ? '' : '(' + r.level + ')')).join(' ');
const row = (dc, id) => dc.rows.find(r => r.id === id) || {};

const CUB = 'builds/cub_2026-09-20_corrected.json';
const VALID = [
  ['cub', CUB], ['jodel', 'builds/jodel_2026-09-20_corrected.json'],
  ['cessna', 'builds/cessna172r_2026-11-08.json'], ['floats', 'bugReports/cessnaFloatsWOrks.json'],
  ['twinFloats', 'tools/fixtures/build_v7_ultralight_2026-09-05.json', floats],
];

const J = {};                                      // the joined validated specs (VALIDATED fills it)
if (!ONLY_SIM) {
  console.log('VALIDATED - no FAIL row');
  for (const [k, f, p] of VALID) {
    J[k] = joined(f, p);
    const { dc } = check(J[k], null, true);
    const bad = dc.rows.filter(r => r.level === 'fail');
    ok(!bad.length, `${k}: ${dc.verdict.toUpperCase()} ${line(dc)}`);
    for (const r of dc.rows.filter(r => r.level !== 'pass')) console.log('           ' + r.level + ' ' + r.id + ': ' + r.why + (r.fix ? ' -> ' + r.fix : ''));
  }
  console.log('THE USER\'S MOSQUITO (the repro builds, joined) - printed');
  for (const k of ['mosquito_2', 'mosquito_3']) {
    const { dc } = check(joined('tools/fixtures/test_copies/' + k + '.json'), null, true);
    console.log('           ' + k + ': ' + dc.verdict.toUpperCase() + ' ' + line(dc));
  }
  // G3271 (RUFUS-CERT): the user's Rufus as built (tools/fixtures/test_copies/rufus_2026-10-18.json, a copy of their
  // inbox file) - flown power off with the stick on its stop it settles at 1.16 Vs and never stalls; ctl.elevator
  // passed it, ctl.flare must not, and must read within 0.08 of the flown 1.16
  console.log('THE USER\'S RUFUS (nose-heavy: the elevator runs out before the stall) - ctl.flare catches it');
  {
    const { dc } = check(joined('tools/fixtures/test_copies/rufus_2026-10-18.json'), null, true);
    const r = row(dc, 'ctl.flare');
    ok(r.level !== 'pass' && !!r.fix && Math.abs(r.value - 1.16) <= 0.08,
       `rufus: ctl.flare ${r.level} (${r.value} x Vs; flown 1.16) -> ${r.fix || 'no fix'}`);
  }

  console.log('DOCTORED - each defect fails on its own row, with a fix');
  const cub = J.cub;
  const DOC = [
    ['the fin shrunk to 30 %', S => { S.tail.Sv *= 0.3; }, 'yaw.Vv'],
    ['the fin a sliver (12 %)', S => { S.tail.Sv *= 0.12; }, 'yaw.Vv'],
    ['the fin dragged forward to 1.2 m behind the wing', S => { S.tail.vX = S.geom ? S.geom.xAC + 1.2 : 1.9; }, 'yaw.Vv'],
    ['the stab shrunk to 40 %', S => { S.tail.Sh *= 0.4; }, 'pitch.Vh'],
    ['the tail pulled 1.2 m forward', S => { S.tail.place = { dx: -1.2 }; }, 'pitch.sm'],
    ['no aileron', S => { S.controls = Object.assign({}, S.controls, { aileron: { span: 0, chord: 0.22 } }); S.wings[0].ailSpan = 0; }, 'ctl.aileron'],
    // G3271: the CG far ahead of the wing - the elevator cannot bring it to its stall power off (measured 1.35 Vs;
    // an elevator cut to 25 % of its chord is NOT a case: near the stall the Cub's moment barely moves with it, 1.01)
    ['the wing 0.4 m aft of the CG', S => { S.wings[0].xLE += 0.4; }, 'ctl.flare'],
  ];
  // (the dihedral effect has no doctored row: the wing's dihedral is clamped
  // to 0-6 deg, and the flattest low wing that clamp allows - the Jodel at 0
  // in and out - still reads -0.029; the dihedral sweep below carries it)
  for (const [name, mut, id] of DOC) {
    const { dc } = check(cub, mut, true);
    const r = row(dc, id);
    ok(r.level === 'fail' && !!r.fix, `${name}: ${id} ${r.level} (${r.value}) -> ${r.fix || 'no fix'}`);
  }
  // G3271: THE GAP the flare row closes - a nose-heavy Cub (its engine 0.8 m further forward, Rufus's case) keeps
  // ctl.elevator's pass at 1.2 Vs, and only ctl.flare says it cannot be slowed to its stall (measured 1.17 Vs)
  {
    const { dc } = check(cub, S => { S.engines[0].x -= 0.8; }, true);
    const e = row(dc, 'ctl.elevator'), f = row(dc, 'ctl.flare');
    ok(e.level === 'pass' && f.level !== 'pass' && f.value > 1.05 && !!f.fix,
       `the engine 0.8 m forward: ctl.elevator ${e.level} (${e.value}), ctl.flare ${f.level} (${f.value} x Vs) -> ${f.fix || 'no fix'}`);
  }

  console.log('SWEEPS - the physics points the right way');
  const sweep = (label, vals, mut) => vals.map(v => ({ v, d: check(cub, S => mut(S, v)).dc }));
  const mono = (arr, f, sign) => arr.every((x, i) => i === 0 || sign * (f(x.d) - f(arr[i - 1].d)) > 0);
  const spiralL = d => d.modes.spiral.lambda, cnb = d => d.deriv.Cnb, zDR = d => d.modes.dutch.zeta * d.modes.dutch.wn;
  {
    const A = sweep('fin', [0.6, 0.8, 1.0, 1.25, 1.5], (S, k) => { S.tail.Sv *= k; });
    const pr = f => A.map(x => f(x.d).toFixed(4)).join(' ');
    ok(mono(A, cnb, +1), 'fin area x0.6..1.5 -> yaw stiffness rises: ' + pr(cnb));
    ok(mono(A, zDR, +1), 'fin area x0.6..1.5 -> dutch-roll damping (zeta x wn) rises: ' + pr(zDR));
    ok(mono(A, spiralL, +1), 'fin area x0.6..1.5 -> the spiral root rises (less stable): ' + pr(spiralL));
  }
  {
    const A = sweep('dihedral', [0, 1.5, 3, 4.5, 6], (S, d) => { S.wings[0].dihedral = d; });
    const pr = f => A.map(x => f(x.d).toFixed(4)).join(' ');
    ok(mono(A, d => d.deriv.Clb, -1), 'dihedral 0..6 deg -> dihedral effect grows (Clb falls): ' + pr(d => d.deriv.Clb));
    ok(mono(A, spiralL, -1), 'dihedral 0..6 deg -> the spiral root falls (more stable): ' + pr(spiralL));
  }
  {
    const A = sweep('tail arm', [-0.6, -0.3, 0, 0.3, 0.6], (S, d) => { S.tail.place = { dx: d }; });
    ok(mono(A, d => row(d, 'pitch.sm').value, +1), 'tail moved -0.6..+0.6 m -> static margin rises: ' + A.map(x => row(x.d, 'pitch.sm').value).join(' '));
  }

  console.log('DATA AND DETERMINISM');
  {
    const a = check(cub).dc, b = check(cub).dc;
    const keys = ['id', 'group', 'label', 'level', 'limit', 'why'];
    ok(a.rows.length >= 13 && a.rows.every(r => keys.every(k => r[k] != null && r[k] !== '') && (r.level === 'pass' || r.fix)),
       a.rows.length + ' rows, every one with ' + keys.join('/') + ' and a fix when not a pass');
    ok(JSON.stringify(a) === JSON.stringify(b), 'the same build twice: the same check to the bit');
    const BE = (() => { const m = { exports: {} }; require('vm').runInNewContext(fs.readFileSync(path.join(ROOT, 'src/viewer/bench.js'), 'utf8'),
      { module: m, exports: m.exports, console, Math, JSON, parseFloat, isFinite, Number, String, Array, Object, Date, Symbol }); return m.exports; })();
    const html = BE.benchDesignHtml({ verdict: a.verdict, rows: a.rows });
    ok(html.indexOf('design check') >= 0 && a.rows.every(r => html.indexOf(r.label.replace(/&/g, '&amp;')) >= 0),
       'the bench renders every row (benchDesignHtml)');
  }
}

if (!ONLY_SIM) {
  // THE BOOM (G2640, 61_gen_frame's SHELL): a stressed-skin boom is as stiff
  // as its drawn section in its skin; a truss stays a truss
  console.log('THE BOOM - a stressed skin is a shell, a truss a truss');
  const post = (def, dir) => {
    const sim = C.makeSim(def, null); sim.reset(0); if (sim.trueBox) sim.trueBox();
    const xc = def.spec.fuse.boxRear, pin = [];
    def.nodes.forEach((n, i) => { if (n.p[0] < xc - 0.05) pin.push([i, sim.p[i*3], sim.p[i*3+1], sim.p[i*3+2]]); });
    const clamp = () => { for (const q of pin) { const i = q[0]*3; sim.p[i] = q[1]; sim.p[i+1] = q[2]; sim.p[i+2] = q[3]; sim.v[i] = sim.v[i+1] = sim.v[i+2] = 0; } };
    const ids = ['TPT', 'TPB'].map(t => def.nodes.findIndex(n => n.tag === t)), dt = 1 / 240, F = 200;
    const run = (load, n) => { for (let k = 0; k < n; k++) { if (load) for (const i of ids) sim.impulse(i, dir[0]*F/2*dt, dir[1]*F/2*dt, dir[2]*F/2*dt);
      sim.step(dt); clamp(); for (let i = 0; i < sim.n * 3; i++) sim.v[i] *= 0.98; } };
    run(false, 1200); const p0 = ids.map(i => [0, 1, 2].map(k => sim.p[i*3+k])); run(true, 2400);
    return ids.reduce((a, i, j) => a + [0, 1, 2].reduce((b, k) => b + (sim.p[i*3+k] - p0[j][k]) * dir[k], 0), 0) / 2;
  };
  const mq = joined('tools/fixtures/test_copies/mosquito_3.json');
  const dS = C.buildGen(mq), sh = (dS.clusters || []).find(c => c.cls === 'shell');
  ok(!!sh, "the carbon mosquito's boom flies on a shell cluster (omega " + (sh ? sh.omega.toFixed(0) : '-') + ' rad/s)');
  const ref = sh ? 200 / sh.shell.Kt : 0, dShell = post(dS, [0, 0, 1]);
  const keep = C.GEN_RULES.shellBoom; C.GEN_RULES.shellBoom = 0;
  const dLat = post(C.buildGen(mq), [0, 0, 1]);
  C.GEN_RULES.shellBoom = keep;
  ok(dShell > 0 && dShell < 2 * ref, `200 N sideways at the post: ${(dShell * 1000).toFixed(1)} mm against the drawn carbon shell's ${(ref * 1000).toFixed(1)} mm (within 2x)`);
  ok(dLat > 3 * dShell, `...and the revert switch (shellBoom 0) is the soft truss again: ${(dLat * 1000).toFixed(1)} mm`);
  const cubDef = C.buildGen(J.cub);
  ok(!(cubDef.clusters || []).some(c => c.cls === 'shell'), "the Cub's tube-and-fabric fuselage stays a truss (no shell)");
}

if (!ONLY_SIM) {
  // G3780 (the user 27 Oct: "the margins in the test should be the same as for the coloring of the CG indicators in the
  // garage"): ONE SOURCE - the pitch.sm row's level IS the garage posts' band (genMarginBand, GEN_MARGIN_BANDS): red =
  // fail, orange = warn, green = pass; and moving an edge in GEN_MARGIN_BANDS moves the row with it (no constant of its own)
  console.log('THE MARGINS ARE THE GARAGE CG COLOURS');
  const smRow = (S, corners) => { const r = check(S, null, corners); return { row: row(r.dc, 'pitch.sm'), sh: r.sh }; };
  for (const [nm, f] of VALID.slice(0, 3)) {
    const J0 = joined(f), a = smRow(J0, true), sm = a.sh.staticMargin, smA = a.sh.envelope ? a.sh.envelope.staticMarginAft : sm;
    const bA = C.genMarginBand(smA), bD = C.genMarginBand(sm);
    const want = bA.band === 'red' ? 'fail' : (bA.band === 'orange' && smA < C.GEN_MARGIN_BANDS.comfy) || (bD.band === 'orange' && sm > C.GEN_MARGIN_BANDS.noseHeavy) ? 'warn' : 'pass';
    ok(a.row.level === want, nm + ': pitch.sm ' + a.row.level + ' = the garage CG colour ' + bA.band + ' (worst corner ' + smA.toFixed(3) + ', drawn ' + sm.toFixed(3) + ' ' + bD.band + ')');
  }
  const B = C.GEN_MARGIN_BANDS, keep = Object.assign({}, B), J0 = joined(CUB);
  const base = smRow(J0, false);
  B.comfy = Math.max(0.6, base.sh.staticMargin + 0.1);
  const moved = smRow(J0, false);
  Object.assign(B, keep);
  ok(base.row.level !== 'fail' && moved.row.level === 'warn',
     'the Cub row follows GEN_MARGIN_BANDS: the orange edge raised over its margin -> ' + base.row.level + ' becomes ' + moved.row.level);
  const SRC = fs.readFileSync(path.join(ROOT, 'src/core/64b_gen_design.js'), 'utf8');
  const blk = SRC.slice(SRC.indexOf("id: 'pitch.sm'") - 600, SRC.indexOf("id: 'pitch.Vh'"));
  ok(!/\b0\.(02|05|40)\b/.test(blk), 'the pitch.sm row carries no margin number of its own (only GEN_MARGIN_BANDS)');
}

if (SIM) {
  console.log('THE MODEL AGAINST THE SIM (the spiral, hands off, banked 2 deg each way)');
  const world = C.makeWorld();
  const D2 = 180 / Math.PI;
  const bank = sim => { const [, y, z] = sim.axes(); return Math.atan2(z[1], y[1]) * D2; };
  // REDS (23 Dec): THE TRIM IS FLOWN AT THE MODEL'S OWN SPEED, AND WAITED FOR. The design model's spiral root is
  // computed at ap.VCruise in level flight (64b_gen_design.js genDesignCheck, q at sea level), so the hands-off flight
  // it is compared with must start from that state. Until 4 Nov the autopilot's DOWNWIND was a cruise-speed leg and
  // "DOWNWIND + 25 s, average the last 4 s" was that state. PILOT-1's circuit of the rules (192baadaf, G3914, train
  // L31c) made DOWNWIND the pattern leg - ~305 m, pattern speed - so the test averaged a slower aeroplane that was
  // still climbing (the Cub at 25-27 m/s, vs +0.4 m/s, against its 31 m/s VCruise) and called that its trim: the
  // gate went red on a set-up the physics never changed (bisect reds-dsim-bis-2; probe reds-dsim-state-1).
  // Now the pilot is handed the TEST CARD (V = VCruise, the test pilot's own way: 43_pilot.js flies DOWNWIND at
  // cruise speed and the circuit height when a card is set) and the trim is the first 4 s of steady level flight at
  // that speed: |vs| < 0.1 m/s and the equivalent airspeed within 0.3 m/s of VCruise, every sample of 4 s, inside
  // 60 s of DOWNWIND. Never reached = its own named FAIL row, never a silent pass. The check and its tolerance (same
  // sign, within 2x) are unchanged; a mutant (the prediction's sign flipped) must be refused by the same check.
  const TRIM_N = 240, TRIM_VS = 0.1, TRIM_DV = 0.3, TRIM_T = 60;
  const fly = (def) => {
    const runs = [], VC = def.params.ap.VCruise, trims = [];
    for (const sgn of [1, -1]) {
      const sim = C.makeSim(def, world); sim.reset(0);
      const ap = C.makePilot(sim, def); let t = 0; const dt = 1 / 60;
      ap.setCard({ V: VC });
      while (ap.phase !== 'DOWNWIND' && t < 240) { ap.update(dt); sim.step(dt); t += dt; }
      const hist = []; let steady = 0, tw = 0, w = null;
      const veas = () => { const o = sim.out || {}; return (o.V > 0 ? o.V : 0) * (o.easK || 1); };
      const vsOf = () => { let M = 0, vy = 0; for (let i = 0; i < sim.n; i++) { M += sim.m[i]; vy += sim.m[i] * sim.v[i*3+1]; } return vy / M; };
      while (ap.phase === 'DOWNWIND' && tw < TRIM_T && steady < TRIM_N) {
        ap.update(dt); sim.step(dt); tw += dt;
        hist.push(Object.assign({}, sim.ctl)); if (hist.length > TRIM_N) hist.shift();
        const vs = vsOf(), dv = veas() - VC;
        steady = Math.abs(vs) < TRIM_VS && Math.abs(dv) < TRIM_DV ? steady + 1 : 0;
        w = { vs, dv };
      }
      const trimmed = steady >= TRIM_N;
      trims.push({ trimmed, tw, phase: ap.phase, last: w });
      if (!trimmed) return { trims };
      const m = {}; for (const q of ['de', 'da', 'dr', 'thr']) m[q] = hist.reduce((a, h) => a + h[q], 0) / hist.length;
      Object.assign(sim.ctl, m);
      const b0 = bank(sim);
      sim.ctl.da = m.da + 0.15 * sgn; let i = 0;
      while (Math.abs(bank(sim) - b0) < 2 && i < 300) { sim.step(dt); i++; }
      sim.ctl.da = m.da;
      const ser = [];
      for (let k = 0; k < 60 * 22; k++) { sim.step(dt); if (k % 60 === 0) ser.push(bank(sim) - b0); }
      runs.push(ser);
    }
    const anti = runs[0].map((v, i) => (v - runs[1][i]) / 2);
    return { trims, ls: Math.log(Math.abs(anti[20]) / Math.abs(anti[4])) / 16 };       // 4 s .. 20 s
  };
  const agree = (lp, ls) => Math.sign(lp) === Math.sign(ls) && (lp < 0 || (ls > 0.5 * lp && ls < 2 * lp));
  for (const [k, f] of [['cub', CUB], ['mosquito_3', 'tools/fixtures/test_copies/mosquito_3.json']]) {
    const { def, dc } = check(joined(f));
    const lp = dc.modes.spiral.lambda, VC = def.params.ap.VCruise, r = fly(def);
    const tr = r.trims.map((q, j) => (j ? 'left' : 'right') + ' ' + (q.trimmed ? 'steady after ' + q.tw.toFixed(1) + ' s'
      : 'NOT steady in ' + q.tw.toFixed(1) + ' s (phase ' + q.phase + (q.last ? ', vs ' + q.last.vs.toFixed(2) + ' m/s, EAS - VCruise ' + q.last.dv.toFixed(2) + ' m/s' : '') + ')')).join(', ');
    const allTrim = r.trims.length === 2 && r.trims.every(q => q.trimmed);
    ok(allTrim, `${k}: trimmed level at VCruise ${VC} m/s before the hands-off flight (${tr})`);
    if (!allTrim) continue;
    const ls = r.ls;
    ok(agree(lp, ls), `${k}: predicted spiral root ${lp.toFixed(4)} /s, flown ${ls.toFixed(4)} /s ` +
              `(bank doubling ${lp > 0 ? (Math.log(2) / lp).toFixed(1) + ' s' : 'stable'} vs ${ls > 0 ? (Math.log(2) / ls).toFixed(1) + ' s' : 'stable'})`);
    ok(!agree(-lp, ls), `${k}: mutant - the prediction's sign flipped (${(-lp).toFixed(4)} /s) is refused against the same flight`);
  }
}

console.log(`\nDESIGNCHECK: ${checks - fails}/${checks} ok` + (fails ? `, ${fails} FAIL` : ''));
console.log(`GATE ${ONLY_SIM ? "DESIGNSIM" : "DESIGNCHECK"}: ${fails ? "FAIL" : "PASS"}`);   // the runner's verdict line
process.exit(fails ? 1 : 0);

#!/usr/bin/env node
// GATE ARMLOAD (Perf Lead 27 Dec, WS-681 part 2; A0, the user asking twice why it is needed; Deform reviews) - AN AIRFRAME ALREADY
// DAMAGED NO LONGER ARMS EVERY FRAME.   node tools/_armload_check.js   -> "GATE ARMLOAD: PASS|FAIL"
// The yield is armed a frame at a time (30_solver armFrame). A yield or a dent armed every frame after it for the rest of the flight,
// and a wreck on its belly armed by its scrape every frame: the flat members' loop never ran again after a damaging landing (worker
// ws681-1: armed 100 % after every impact, the 4-hour log's ground step ~10 -> ~25 ms). Now the frame is armed by the load against each
// member's OWN caps (a bent member's FY / FC already lowered by kinkCaps, a set one's hardened fyM), and a scrape arms while the node
// slides or closes on the ground. The PROOF: the same impacts flown with the new rule and the old (params.armOld true), then 30 s at
// throttle 0.2 on the ground; every member's state at the end - broken, yielded, its rest length, its plastic strains, its bend, its
// kink - the same bits, and the damage counts the same. Positions are printed (the step path is free to differ; A0 27 Dec).
//   1  C172R, Cub, DC-3: (a) the lowest sink at Vso forward that yields and breaks nothing, (b) 7 m/s down 18 forward, (c) the first
//      drop that breaks (worker ws681-1's scenarios): the members the same bits new / old
//   2  THE RULE BITES: after the impact the new rule arms at most A TENTH of the old rule's frames in every case that yielded and
//      broke nothing (REDS 27 Dec: fewer by a stated measure); in a case that broke, as many (WS-681 STEP A, A0 27 Dec: from the
//      first change of the structure, today's full rule) - and THE LATCH IS WHAT HOLDS IT (the mutant params.structLatch false,
//      never latched): in at least one case that broke it arms fewer than the old rule
//   3  THE LOAD PASS IS WHAT HOLDS IT (the mutant): with the load's arm fraction at 2 (never) the members differ from the old in at
//      least one case - the comparison sees a yield the arm missed
//   4  the source: the old terms behind params.armOld or a changed structure (structOld, STEP A), the scrape's slide / close
'use strict';
const path = require('path'), fs = require('fs'), crypto = require('crypto');
const TL = require(path.join(__dirname, '_treecrash_lib.js')), C = TL.core(), { loadBuild } = require(path.join(__dirname, '_load_build.js'));
const GL = require(path.join(__dirname, '_dmg_gear_lib.js'));
let fails = 0; const t0 = Date.now();
const verdict = (ok, line) => { if (!ok) fails++; console.log((ok ? '  ok   ' : '  FAIL ') + line); };
const CARDS = [['C172R', 'cessna172r_2026-11-08.json', { a: 4.5, c: { sink: 7, fwd: 0, gap: 0.02 } }],
               ['Cub', 'cub_2026-09-20.json', { a: 4.25, c: { sink: 0, fwd: 0, gap: 1.5 } }],
               ['DC-3', 'candidates/dc3_2026-10.json', { a: 4.25, c: { sink: 7, fwd: 0, gap: 0.02 } }]];
const FIELDS = ['L0', 'ep', 'ec', 'dk', 'ks', 'fyM', 'k', 'c'];
function fly(file, scn, extra) {
  const def = C.buildGen(C.genMigrateSpec(loadBuild(path.join(__dirname, '..', 'builds', file)).spec));
  if (!(C.genCertAttach(def) && def.cert)) throw new Error('no certificate: ' + file);
  Object.assign(def.params, extra);
  const { W, strip } = TL.flatWorld(0), sim = C.makeSim(def, W); sim.reset(0); if (sim.stance) sim.stance();
  C.placeAtAerodrome(sim, Object.assign({}, strip, { elev: 0, spawn: 0 }), null, () => 0, def.refs);
  for (let f = 0; f < 240; f++) sim.step(1 / 60);
  for (let i = 0; i < sim.n; i++) { sim.p[i*3+1] += scn.gap; sim.v[i*3] = 0; sim.v[i*3+1] = -scn.sink; sim.v[i*3+2] = 0; }
  if (scn.fwd) { const fx = Math.cos(strip.hdg), fz = Math.sin(strip.hdg); for (let i = 0; i < sim.n; i++) { sim.v[i*3] = scn.fwd * fx; sim.v[i*3+2] = scn.fwd * fz; } }
  Object.assign(sim.ctl, { thr: 0, brake: 0 }); for (let f = 0; f < 300; f++) sim.step(1 / 60);
  const D0 = sim.damage(), arm0 = D0.armedN || 0, y0 = D0.yields, b0 = D0.breaks;   // (damage() is the live record: its numbers copied now)
  Object.assign(sim.ctl, { thr: 0.2, de: 0, da: 0, dr: 0, brake: 0 }); if (sim.setEngine && sim.eng) for (let i = 0; i < sim.eng.length; i++) sim.setEngine(i, { key: 'both', running: true });
  const t = process.hrtime.bigint();
  for (let f = 0; f < 1800; f++) sim.step(1 / 60);
  const ms = Number(process.hrtime.bigint() - t) / 1e6 / 1800;
  const D = sim.damage(), h = crypto.createHash('sha1');
  for (const b of sim.beams) { h.update(b.broken ? 'B' : b.yielded ? 'Y' : '-'); h.update(b.kink ? 'K' : '.'); const fb = new Float64Array(FIELDS.map(k => +b[k] || 0)); h.update(Buffer.from(fb.buffer)); }
  const mem = h.digest('hex').slice(0, 16);
  const pos = crypto.createHash('sha1').update(Buffer.from(sim.p.buffer, sim.p.byteOffset, sim.p.byteLength)).digest('hex').slice(0, 16);
  return { mem, pos, ms, yields: D.yields, breaks: D.breaks, dents: D.dents || 0, armed: (D.armedN || 0) - arm0, y0, b0,
    counts: JSON.stringify([D.yields, D.breaks, D.members, D.dents, D.floors, D.tether, D.setMax]) };
}
let fewer = 0, yieldedCases = 0, mutantRed = 0, brokeCases = 0, brokeSame = 0, latchRed = 0; const rows = [];
for (const [name, file, S] of CARDS) {
  const def0 = C.buildGen(C.genMigrateSpec(loadBuild(path.join(__dirname, '..', 'builds', file)).spec)); C.genCertAttach(def0);
  const vso = GL.Vso(def0);
  const scns = { a: { sink: S.a, fwd: vso, gap: 0.02 }, b: { sink: 7, fwd: 18, gap: 0.02 }, c: S.c };
  for (const [k, scn] of Object.entries(scns)) {
    const N = fly(file, scn, {}), O = fly(file, scn, { armOld: true }), M = fly(file, scn, { armFrac: 2 });
    verdict(N.mem === O.mem && N.counts === O.counts, `${name} (${k}) ${JSON.stringify(scn).replace(/"/g, '')}: impact y${N.y0} b${N.b0}, after 30 s y${N.yields} b${N.breaks}; every member new ${N.mem} / old ${O.mem}, the counts ${N.counts === O.counts ? 'the same' : 'DIFFER ' + N.counts + ' / ' + O.counts}`);
    console.log(`         (positions ${N.pos === O.pos ? 'the same' : 'differ'}; armed frames over the 30 s new ${N.armed} / old ${O.armed} of 1800; ms a step new ${N.ms.toFixed(2)} / old ${O.ms.toFixed(2)}, one run each; the mutant ${M.mem === O.mem ? 'the same' : 'differs'})`);
    if (N.b0 > 0 || N.breaks > 0) { brokeCases++; if (N.armed === O.armed) brokeSame++;   // (STEP A: broken = today's rule)
      const U = fly(file, scn, { structLatch: false }); if (U.armed < O.armed) latchRed++;
      console.log(`         (STEP A: broke - armed new ${N.armed} / old ${O.armed}; never latched (the mutant) ${U.armed})`); }
    else if (N.y0 > 0 || N.dents > 0) { yieldedCases++; if (N.armed * 10 <= O.armed && N.armed < O.armed) fewer++; }
    if (M.mem !== O.mem || M.counts !== O.counts) mutantRed++;
    rows.push(`${name} ${k} ${N.ms.toFixed(2)}/${O.ms.toFixed(2)}`);
  }
}
verdict(yieldedCases > 0 && fewer === yieldedCases, `the rule bites: at most a tenth of the old rule's armed frames after the impact in ${fewer} of the ${yieldedCases} cases that yielded and broke nothing`);
verdict(brokeCases > 0 && brokeSame === brokeCases, `STEP A: as many armed frames as the old rule in ${brokeSame} of the ${brokeCases} cases that broke (today's full rule from the first break)`);
verdict(latchRed > 0, `STEP A, the latch holds it: never latched (params.structLatch false), ${latchRed} of the ${brokeCases} cases that broke arm fewer frames than the old rule`);
verdict(mutantRed > 0, `the load pass holds it: with the arm fraction at 2 the members leave the old rule's in ${mutantRed} of 9 cases`);
const V = fs.readFileSync(path.join(__dirname, '..', 'src', 'core', '30_solver.js'), 'utf8');
verdict(/\(structOld && \(DMG\.yields \|\| DMG\.dents\)\)/.test(V) && /const ARM_OLD = P_\.armOld === true, SCR_SLIDE = 0\.5, SCR_CLOSE = 0\.1;/.test(V) && /let structOld = ARM_OLD, scrapeO = false;/.test(V)
  && /if \(STRUCT_LATCH && !structOld && \(DMG\.breaks > 0 \|\| DMG\.cl\.length > 0 \|\| nFlr > 0 \|\| nTieL > 0 \|\| DMG\.tieBorn > 0 \|\| DMG\.holed > 0\)\) structOld = true;/.test(V), 'armFrame: a yield or a dent arms every frame only under params.armOld or once the structure has changed (STEP A)');
verdict(/scrapeO = true; if \(sp > SCR_SLIDE \|\| vc < -SCR_CLOSE\) scrape = true;/.test(V) && /const scr = structOld \? scrapeO : scrape; scrapeO = false;/.test(V), 'the scrape arms while the node slides or closes on the ground (any scrape once the structure has changed)');
console.log('  (ms a step after the impact, new / old: ' + rows.join(', ') + ')');
console.log(`(${((Date.now() - t0) / 1000).toFixed(1)} s)`);
console.log('GATE ARMLOAD: ' + (fails ? 'FAIL' : 'PASS'));
process.exit(fails ? 1 : 0);

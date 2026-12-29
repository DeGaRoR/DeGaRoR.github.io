#!/usr/bin/env node
// GATE FLATPOST (WS-681, Perf Lead 26 Dec; A0's assignment, Deform reviews) - THE FLAT MEMBERS' LOOP AFTER A BREAK, TO THE BIT.
//   node tools/_flatpost_check.js          -> "GATE FLATPOST: PASS|FAIL"
// The flat loop (BEAM-FLAT, 30_solver) used to stay off for the rest of a flight once anything broke (postLive: a kinked member's
// floor, a tether, a tie) - the 4-hour log's worker step went ~10 -> ~25 ms on the ground after every damaging landing. It now runs
// there too, and a member broken inside a frame (beamBreak) hands the rest of that frame back to the old loop. Each case is flown
// twice, the new rule and the old (params.flatPost false), every frame's positions, velocities and readouts hashed, the members'
// strains every 30 frames, the damage record at the end:
//   1  a Cub and a C172 flown by the pilot into the ground (GATE BEAMSIMD's crash), then 30 s of the wreck at 0.3 throttle
//   2  the same two dropped flat from 1.5 m at 7 m/s down, then 30 s rolling at 0.3 throttle
//   each: the two hashes one, the damage the same; after the crash the post passes live (floors or ties) - what the case is for
'use strict';
const crypto = require('crypto'), C = require('./_treecrash_lib.js').core(), { loadBuild } = require('./_load_build.js');
let fails = 0;
const verdict = (ok, what) => { if (!ok) fails++; console.log((ok ? '  ok   ' : '  FAIL ') + what); };
const PL = [['Cub', 'builds/cub_2026-09-20_corrected.json'], ['Cessna 172', 'builds/cessna172r_2026-11-08.json']];
const bytes = a => Buffer.from(a.buffer, a.byteOffset, a.byteLength);
function fly(file, set, kind) {
  const def = C.buildGen(C.genMigrateSpec(loadBuild(file).spec)); Object.assign(def.params, set);
  const W = C.makeWorld(0, { flat: true }), sim = C.makeSim(def, W); sim.reset(0);
  for (let i = 0; i < 120; i++) sim.step(1 / 60);
  const h = crypto.createHash('sha1'), o = sim.out;
  const tick = i => { h.update(bytes(sim.p)); h.update(bytes(sim.v)); h.update([o.tailEps, o.densityAlt, o.oatC, o.V, o.alpha].join());
    if (i % 30 === 0) h.update(bytes(Float64Array.from(sim.beams.map(b => b.strain)))); };
  let k = 0;
  if (kind === 'crash') {
    const ap = C.makePilot(sim, def, W);
    for (let i = 0; i < 4900; i++, k++) { ap.update(1 / 60); if (i > 4200) { sim.ctl.de = -1; sim.ctl.thr = 1; } sim.step(1 / 60); tick(k); }
  } else {
    for (let i = 0; i < sim.n; i++) { sim.p[i * 3 + 1] += 1.5; sim.v[i * 3] = 0; sim.v[i * 3 + 1] = -7; sim.v[i * 3 + 2] = 0; }
    for (let i = 0; i < 120; i++, k++) { sim.step(1 / 60); tick(k); }
  }
  const D0 = sim.damage && sim.damage(), post0 = D0 ? (D0.floors || 0) + (D0.tieN || 0) + (D0.tether || 0) : 0;
  Object.assign(sim.ctl, { thr: 0.3, de: 0, da: 0, dr: 0, brake: 0 });
  const t = process.hrtime.bigint();
  for (let i = 0; i < 1800; i++, k++) { sim.step(1 / 60); tick(k); }
  const ms = Number(process.hrtime.bigint() - t) / 1e6 / 1800;
  const D = sim.damage && sim.damage() || {};
  return { h: h.digest('hex').slice(0, 16), breaks: D.breaks || 0, yields: D.yields || 0, floors: D.floors || 0, post: post0,
    dmg: JSON.stringify([D.breaks, D.yields, D.members, D.floors, D.tether, D.setMax, (D.broken || []).slice().sort((p, q) => p - q)]), ms };
}
for (const [name, file] of PL) for (const kind of ['crash', 'drop']) {
  const a = fly(file, {}, kind), b = fly(file, { flatPost: false }, kind);
  verdict(a.h === b.h && a.dmg === b.dmg, `${name}, ${kind} + 30 s on the ground: the flat loop after the break ${a.h}, the old rule ${b.h}; the damage ${a.dmg === b.dmg ? 'the same' : 'DIFFERS'} (${a.breaks} breaks, ${a.yields} yields, ${a.floors} floors)`);
  // (the crash leaves floors / ties / tethers; a 1.5 m drop on the wheels leaves none - worker ws681-1, 27 Dec: there it is printed, not asked)
  if (kind === 'crash') verdict(a.post > 0, `${name}, ${kind}: the post passes live after the impact (floors + ties + tethers ${a.post}) - the case the rule is for`);
  else console.log(`         (${name}, ${kind}: floors + ties + tethers ${a.post} after the impact)`);
  console.log(`         (ms a step over the 30 s: ${a.ms.toFixed(2)} new, ${b.ms.toFixed(2)} old - one run each, not a measurement)`);
}
const S = require('fs').readFileSync(require('path').join(__dirname, '..', 'src', 'core', '30_solver.js'), 'utf8');
verdict(/b\.k = 0; b\.c = 0; b\.broken = true;\n\s*bmFlat = false;/.test(S), 'beamBreak hands the rest of its frame back to the old loop (bmFlat = false)');
verdict(/BEAM_FLAT && !armed && \(FLAT_POST \|\| !postLive\)/.test(S) && /const FLAT_POST = !\(P_\.flatPost === false\);/.test(S), 'the flat loop runs under the post passes; params.flatPost false is the old rule');
console.log('GATE FLATPOST: ' + (fails ? 'FAIL' : 'PASS'));
process.exit(fails ? 1 : 0);

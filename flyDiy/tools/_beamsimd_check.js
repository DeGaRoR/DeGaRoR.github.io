#!/usr/bin/env node
// GATE BEAMSIMD (WS-391, 19 Dec 2026) - the members' loop two at a time (30_solver beamSimd, WebAssembly) and the flat loop are
// the plain loop TO THE BIT. Each plane is flown by the pilot three times over the flat field - two at a time, flat, plain - then
// into the ground with parts coming off, every position, velocity, strain and readout hashed; the three hashes are one.
//   node tools/_beamsimd_check.js          -> "GATE BEAMSIMD: PASS|FAIL"   (~2.5 min)
'use strict';
const crypto = require('crypto'), C = require('./_treecrash_lib.js').core(), { loadBuild } = require('./_load_build.js');
let fails = 0;
const verdict = (ok, what) => { if (!ok) fails++; console.log((ok ? '  ok   ' : '  FAIL ') + what); };
verdict(typeof C.beamSimd === 'function' && !!C.beamSimd(), 'the WebAssembly module builds here (a null would compare the flat loop with itself)');
const PL = [['Cub', 'builds/cub_2026-09-20_corrected.json'], ['Cessna 172', 'builds/cessna172r_2026-11-08.json']];
const bytes = a => Buffer.from(a.buffer, a.byteOffset, a.byteLength);
function fly(file, set, crash) {
  const def = C.buildGen(C.genMigrateSpec(loadBuild(file).spec)); Object.assign(def.params, set);
  const W = C.makeWorld(0, { flat: true }), sim = C.makeSim(def, W); sim.reset(0);
  for (let i = 0; i < 120; i++) sim.step(1 / 60);
  const ap = C.makePilot(sim, def, W), h = crypto.createHash('sha1'), N = crash ? 4900 : 1500, o = sim.out;
  for (let i = 0; i < N; i++) {
    ap.update(1 / 60);
    if (crash && i > 4200) { sim.ctl.de = -1; sim.ctl.thr = 1; }
    sim.step(1 / 60);
    h.update(bytes(sim.p)); h.update(bytes(sim.v)); h.update([o.tailEps, o.densityAlt, o.oatC, o.V, o.alpha].join());
    if (i % 30 === 0) h.update(bytes(Float64Array.from(sim.beams.map(b => b.strain))));
  }
  const D = sim.damage && sim.damage();
  return { h: h.digest('hex').slice(0, 16), V: o.V, breaks: D && D.breaks || 0, nb: sim.beams.length };
}
for (const [name, file] of PL) for (const crash of [false, true]) {
  const a = fly(file, {}, crash), b = fly(file, { beamSimd: false }, crash), c = fly(file, { beamFlat: false }, crash);
  verdict(a.h === b.h && a.h === c.h, `${name}, ${crash ? 'crash' : 'take-off'} (${a.nb} members): two at a time ${a.h}, flat ${b.h}, plain ${c.h}`);
  if (crash) verdict(a.breaks > 0, `${name}: the crash broke parts (${a.breaks})`);
}
console.log('GATE BEAMSIMD: ' + (fails ? 'FAIL' : 'PASS'));
process.exit(fails ? 1 : 0);

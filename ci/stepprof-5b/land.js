// land.js <FD> <card> <LABEL> <OUTDIR> <armFrac> : hard landings (sink 3, 5 m/s at Vso forward) and a 1.5 m drop, doctored core (ARM_FRAC set), damage on
const path = require('path'), fs = require('fs'); const [FDa, card, label, OUT, frac] = process.argv.slice(2), FD = path.resolve(FDa), T = path.join(FD, 'tools');
process.env.FLYDIY_CORE = path.join(T, 'flight_core_sp5.js'); const H = globalThis.__SP5 = { armFrac: +frac }; let armedNow = 0; H.flat = (bf, ar) => { armedNow = ar; }; H.arm = () => {}; H.armBeam = () => {}; let rMax = 0, rMaxBi = -1; H.ratio = (r1, i1) => { if (r1 > rMax) { rMax = r1; rMaxBi = i1; } };
const C = require(path.join(T, '_treecrash_lib.js')).core(); { const real = require.resolve(path.join(T, 'flight_core.js')), doc = require.resolve(process.env.FLYDIY_CORE); require.cache[real] = require.cache[doc]; }
const { loadBuild } = require(path.join(T, '_load_build.js')), GL = require(path.join(T, '_dmg_gear_lib.js'));
const def = C.buildGen(C.genMigrateSpec(loadBuild(path.resolve(card)).spec)), vso = GL.Vso(def);
const CERT = process.env.SP5_CERT === '1' ? C.genCertAttach(def) : null; if (process.env.SP5_CERT === '1' && !(CERT && CERT.Ft)) throw new Error('no certificate');
const scen = [{ k: 'hard landing 3 m/s', sink: 3, fwd: vso, gap: 0.02, frames: 300 }, { k: 'hard landing 5 m/s', sink: 5, fwd: vso, gap: 0.02, frames: 300 }, { k: 'drop 1.5 m', sink: 0, fwd: 0, gap: 1.5, frames: 300 },
  { k: 'flat drop 3 m/s (no forward speed)', sink: 3, fwd: 0, gap: 0.02, frames: 300 }, { k: 'flat drop 5 m/s (no forward speed)', sink: 5, fwd: 0, gap: 0.02, frames: 300 },
  { k: 'NASA 172 Test 1 point: 7 m/s down, 18 m/s forward (GATE DMGGEAR: it breaks)', sink: 7, fwd: 18, gap: 0.02, frames: 300 }];
const out = { label, armFrac: +frac, vso: +vso.toFixed(3), runs: [] };
for (const s of scen) {
  const TL = require(path.join(T, '_treecrash_lib.js')), { W, strip } = TL.flatWorld(0), sim = C.makeSim(def, W); sim.reset(0); if (sim.stance) sim.stance(); C.placeAtAerodrome(sim, Object.assign({}, strip, { elev: 0, spawnElev: 0 }));
  for (let f = 0; f < 240; f++) sim.step(1 / 60);
  for (let i = 0; i < sim.n; i++) { sim.p[i*3+1] += s.gap; sim.v[i*3] = 0; sim.v[i*3+1] = -s.sink; sim.v[i*3+2] = 0; }
  if (s.fwd) { const fx = Math.cos(strip.hdg), fz = Math.sin(strip.hdg); for (let i = 0; i < sim.n; i++) { sim.v[i*3] = s.fwd * fx; sim.v[i*3+2] = s.fwd * fz; } }
  const y0 = sim.damage().yields; rMax = 0; rMaxBi = -1; let gMax = 0, vyMin = 0; let firstYieldFrame = null, armedAfter = 0, framesAfter = 0, armedTotal = 0;
  for (let f = 0; f < s.frames; f++) { sim.step(1 / 60); gMax = Math.max(gMax, sim.out.nz); vyMin = Math.min(vyMin, sim.cgVel()[1]); armedTotal += armedNow; const D = sim.damage(); if (firstYieldFrame === null && D.yields > y0) firstYieldFrame = f; else if (firstYieldFrame !== null) { framesAfter++; armedAfter += armedNow; } }
  const D = sim.damage(), B = sim.beams, tag = bi => def.nodes[B[bi].a].tag + '-' + def.nodes[B[bi].b].tag;
  const yielded = []; B.forEach((b, i) => { if (b.yielded && !b.broken) yielded.push(`#${i} ${b.cls} ${tag(i)}`); });
  out.runs.push({ scenario: s.k, sink: s.sink, fwd: +s.fwd.toFixed(2), gap: s.gap, frames: s.frames, nzMax: +gMax.toFixed(2), cgVyMin: +vyMin.toFixed(2), ratioMax: +rMax.toFixed(3), ratioMaxMember: rMaxBi < 0 ? null : `#${rMaxBi} ${B[rMaxBi].cls} ${tag(rMaxBi)}`, yields: D.yields - y0, yieldedMembers: yielded, broken: (D.broken || []).map(i => `#${i} ${B[i].cls} ${tag(i)}`),
    dents: Array.isArray(D.dents) ? D.dents.length : D.dents, dented: D.dented, firstYield: D.firstYield ? { beam: D.firstYield.beam, cls: D.firstYield.cls, t: +(+D.firstYield.t).toFixed(4) } : null, firstYieldFrame,
    armedFrames: armedTotal, armedAfterFirstYield: firstYieldFrame === null ? null : `${armedAfter} of ${framesAfter}`, crashed: D.crashed, reason: D.reason,
    endCg: sim.cgPos().map(v => +v.toFixed(4)), endAxes: sim.axes().map(a => a.map(v => +v.toFixed(4))) });
}
fs.writeFileSync(path.join(OUT, `${label}_land_${frac}.json`), JSON.stringify(out)); console.log(label, frac, out.runs.map(r => `${r.scenario}: yields ${r.yields}, broken ${r.broken.length}, armed after ${r.armedAfterFirstYield}`).join(' | '));

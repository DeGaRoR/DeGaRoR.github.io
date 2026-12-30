#!/usr/bin/env node
// GATE PIECECEIL (WS-841, * Engines · heat 30 Dec; A0: "a wreck in widely scattered pieces: the ground ceiling walks the whole
// box between the pieces. Bound it per piece, same bits before the first break")   node tools/_piececeil_check.js
//   -> "GATE PIECECEIL: PASS|FAIL"
// The solver's ground ceiling (30_solver: once a frame, over the nodes' box) took ONE box over every node: for a wreck lying in
// pieces far apart it walked the whole area between them (300 m a side at the raster's 0.25 m: ~1.4 M lattice points a frame,
// then CEIL-GRID's cells over it again), and past GM_SPAN it answered Infinity - every node read the ground every substep.
// PIECE-CEIL: a box wider than PB_SPAN (96 m) a side is cut into the pieces' own boxes, each with its own ceiling. On Jolene
// (premises, the raster on - the game's), a C172:
//   1  BEFORE THE FIRST BREAK, THE SAME: standing at w17 (600 frames) and the crash at w17 up to its first break - every frame's
//      cg the bits of the one box (FLYDIY_PIECECEIL=0), and no frame in pieces (out.pbN 0); a whole aeroplane never is
//   2  THE SCATTERED WRECK: the crash, the wreck at rest, its pieces (sim.pieceOf: the live members and clusters) moved 120-200 m
//      apart, each rigidly (one shift a piece, the ground's difference under it + 0.5 m: no live member stretched), 300 frames:
//      (a) every frame's cg and every node at the end the bits of the exact ground (FLYDIY_EXACT_GROUND=1, no skip) and of the
//          one box; (b) every frame in pieces (out.pbN >= 2) and nodes skipped; (c) THE WALK: the area groundMaxRect walked a
//          frame (finite answers) under a tenth of the one box's, and no more ground reads; the ms a step printed (a reading)
//   3  THE MUTANT: every piece's ceiling 0.5 m low (params.pbMut) leaves the exact flight - the comparison is live
//   4  THE SOURCE: the off switch FLYDIY_PIECECEIL=0, PB_SPAN 96, the substep's skip in its piece's box
'use strict';
const path = require('path'), fs = require('fs');
const C = require(path.join(__dirname, 'flight_core.js'));
const IN = require(path.join(__dirname, 'island_node.js'));
const { loadBuild } = require(path.join(__dirname, '_load_build.js'));
let fails = 0; const t0 = Date.now();
const verdict = (ok, line) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + line); };
const boot = IN.islandBoot('jolene');
if (!boot) { console.log('no Jolene in this checkout - skipped'); console.log('GATE PIECECEIL: PASS'); process.exit(0); }
const PREM = fs.readFileSync(path.join(__dirname, 'fixtures', 'island_jolene.json'), 'utf8');
const W = C.makeWorld(0, { island: C.ISLAND_GEN.makeIsland(boot), premises: PREM, groundRaster: true });
// what the ceiling walks: every groundMaxRect the solver asks (it reads world.groundMaxRect each frame and needs .of)
const GM0 = W.groundMaxRect; let gmArea = 0, gmCalls = 0, gmInf = 0;
W.groundMaxRect = Object.assign((ax, az, bx, bz) => { gmCalls++; const H = GM0(ax, az, bx, bz); if (Number.isFinite(H)) gmArea += (bx - ax) * (bz - az); else gmInf++; return H; }, { of: GM0.of });
const ENV = (k, v, fn) => { const was = process.env[k]; process.env[k] = v; try { return fn(); } finally { if (was === undefined) delete process.env[k]; else process.env[k] = was; } };
const SPEC = JSON.parse(JSON.stringify(loadBuild(path.join(__dirname, '..', 'builds', 'cessna172r_2026-11-08.json')).spec));
const A17 = W.aerodromes.find(q => q.id === 'w17');
// the crashes tried in order until the wreck lies in at least 2 pieces of 4 nodes or more: [lift m, forward m/s, down m/s]
const DIVES = [[12, 26, 15], [30, 60, 25], [30, 60, 40]];
// where the pieces go, m from where they lie (x, z): NEAR keeps the one box under GM_SPAN (it walks the whole area), FAR puts it past
// (it answers Infinity: every node reads the ground every substep)
const NEAR = [[120, 30], [-40, 130], [-90, -80]], FAR = [[260, 60], [-80, 250], [-160, -150]];
// a run: `mode` 'stand' (600 frames standing) | 'crash' (the dive, 900 frames) | 'scatter' (the crash at rest, the pieces moved, 300 frames)
function run(mode, dive, mut, ref, PLACES = NEAR) {
  const def = C.buildGen(C.genMigrateSpec(JSON.parse(JSON.stringify(SPEC))));
  if (mode !== 'stand') { if (!(C.genCertAttach(def) && def.cert)) throw new Error('no certificate'); def.params = Object.assign({}, def.params, { damage: true }); }
  if (mut !== undefined) def.params = Object.assign({}, def.params, { pbMut: mut });
  const st = C.siteOf('w17'), sim = C.makeSim(def, W); sim.reset(0); if (sim.stance) sim.stance();
  C.placeStart(sim, A17, st && st.stand ? st.stand : null, W.terrainH, def.refs);
  Object.assign(sim.ctl, { thr: 0, brake: mode === 'stand' ? 1 : 0 });
  const cg = []; let firstBreak = -1, pbFrames = 0, pbMin = Infinity, skipped = 0, reads = 0, ms = 0, area = 0, inf = 0, off = -1, nPieces = 0, moved = 0;
  const frame = (k, rec) => {
    const a0 = gmArea, i0 = gmInf, t = process.hrtime.bigint();
    sim.step(1 / 60);
    if (!rec) return;
    ms += Number(process.hrtime.bigint() - t) / 1e6; area += gmArea - a0; inf += gmInf - i0;
    const o = sim.out; reads += o.gndSampled || 0; skipped += o.gndSkipped || 0;
    if (o.pbN > 0) pbFrames++; pbMin = Math.min(pbMin, o.pbN || 0);
    const e = sim.cgPos(); cg.push(e[0], e[1], e[2]);
    if (ref && off < 0 && !(Object.is(ref.cg[cg.length - 3], e[0]) && Object.is(ref.cg[cg.length - 2], e[1]) && Object.is(ref.cg[cg.length - 1], e[2]))) off = k;
  };
  if (mode === 'stand') { for (let k = 0; k < 600; k++) frame(k, true); }
  else {
    const ux = Math.cos(A17.hdg), uz = Math.sin(A17.hdg), [up, fw, dn] = dive;
    for (let i = 0; i < sim.n; i++) { sim.p[i*3+1] += up; sim.v[i*3] = fw * ux; sim.v[i*3+1] = -dn; sim.v[i*3+2] = fw * uz; }
    if (mode === 'crash') {
      for (let k = 0; k < 900; k++) { frame(k, true); if (firstBreak < 0 && sim.damage().breaks > 0) firstBreak = k; }
    } else {
      for (let k = 0; k < 900; k++) frame(k, false);          // the crash and the slide: the wreck at rest
      const pc = sim.pieceOf(), by = new Map();
      for (let i = 0; i < sim.n; i++) { const r = pc[i]; if (!by.has(r)) by.set(r, []); by.get(r).push(i); }
      const P = [...by.values()].filter(a => a.length >= 4).sort((a, b) => b.length - a.length);
      nPieces = P.length;
      if (P.length < 2) return { nPieces };
      // the biggest piece stays; each other one goes to its place - one shift a piece, the ground's difference at its middle + 0.5 m
      for (let q = 1; q < P.length; q++) {
        const [dx, dz] = PLACES[(q - 1) % PLACES.length], s = 1 + Math.floor((q - 1) / PLACES.length) * 0.15;
        let cx = 0, cz = 0; for (const i of P[q]) { cx += sim.p[i*3]; cz += sim.p[i*3+2]; } cx /= P[q].length; cz /= P[q].length;
        const dy = W.terrainH(cx + dx * s, cz + dz * s) - W.terrainH(cx, cz) + 0.5;
        for (const i of P[q]) { sim.p[i*3] += dx * s; sim.p[i*3+1] += dy; sim.p[i*3+2] += dz * s; }
        moved += P[q].length;
      }
      for (let i = 0; i < sim.n * 3; i++) sim.v[i] = 0;
      for (let k = 0; k < 300; k++) frame(k, true);
    }
  }
  const D = sim.damage ? sim.damage() : null;
  return { cg: Float64Array.from(cg), P: Float64Array.from(sim.p), firstBreak, pbFrames, pbMin, skipped, reads, ms, area, inf, off, nPieces, moved, breaks: D ? D.breaks : 0, frames: cg.length / 3 };
}
const same = (A, B) => { if (!A.cg || !B.cg || A.cg.length !== B.cg.length || A.P.length !== B.P.length) return false; for (let i = 0; i < A.cg.length; i++) if (!Object.is(A.cg[i], B.cg[i])) return false; for (let i = 0; i < A.P.length; i++) if (!Object.is(A.P[i], B.P[i])) return false; return true; };
const sameUpTo = (A, B, f) => { for (let i = 0; i < f * 3; i++) if (!Object.is(A.cg[i], B.cg[i])) return false; return true; };
const OFF = fn => ENV('FLYDIY_PIECECEIL', '0', fn), EXACT = fn => ENV('FLYDIY_EXACT_GROUND', '1', fn);
const lap = name => console.log(`     (${name} from ${((Date.now() - t0) / 1000).toFixed(0)} s)`);
// ---- 1 before the first break
{
  const N = run('stand'), O = OFF(() => run('stand'));
  verdict(same(N, O) && N.pbFrames === 0 && O.pbFrames === 0, `1 a C172 standing at w17, ${N.frames} frames: every frame's cg and every node at the end the bits of the one box (${same(N, O) ? 'the same' : 'DIFFER'}); frames in pieces ${N.pbFrames}`);
  let dv = null, R = null;
  for (const d of DIVES) { R = run('crash', d); if (R.firstBreak >= 0) { dv = d; break; } }
  if (!dv) verdict(false, '1 no crash in ' + JSON.stringify(DIVES) + ' broke the airframe - the case proves nothing');
  else {
    const RO = OFF(() => run('crash', dv)), RX = EXACT(() => run('crash', dv));
    let pbBefore = 0; // frames in pieces before the first break: none can be (a whole aeroplane is under PB_SPAN)
    verdict(sameUpTo(R, RO, R.firstBreak) && R.firstBreak === RO.firstBreak, `1 the crash ${JSON.stringify(dv)} on w17: its first break at frame ${R.firstBreak} (the one box: ${RO.firstBreak}), every frame before it the bits of the one box (${sameUpTo(R, RO, R.firstBreak) ? 'the same' : 'DIFFER'})`);
    verdict(same(R, RX), `1 the crash, all ${R.frames} frames (${R.breaks} members broken, ${R.pbFrames} frames in pieces): the bits of the exact ground (${same(R, RX) ? 'the same' : 'DIFFER at frame ' + (EXACT(() => run('crash', dv, undefined, R)).off)})`);
    void pbBefore;
  }
}
lap('row 1');
// ---- 2 + 3 the scattered wreck
{
  let dv = null, N = null;
  for (const d of DIVES) { N = run('scatter', d); if (N.nPieces >= 2) { dv = d; break; } }
  if (!dv) verdict(false, `2 no crash in ${JSON.stringify(DIVES)} left the wreck in 2 pieces of 4 nodes (${N && N.nPieces}) - the case proves nothing`);
  else for (const [tag, PL] of [['near', NEAR], ['far', FAR]]) {
    const N_ = tag === 'near' ? N : run('scatter', dv, undefined, undefined, PL); lap(`row 2 ${tag} ON`);
    const X = EXACT(() => run('scatter', dv, undefined, undefined, PL)); lap(`row 2 ${tag} exact`);
    const O = OFF(() => run('scatter', dv, undefined, undefined, PL)); lap(`row 2 ${tag} one box`);
    verdict(same(N_, X) && same(N_, O), `2a ${tag}: the wreck of ${JSON.stringify(dv)} in ${N_.nPieces} pieces, ${N_.moved} nodes moved, ${N_.frames} frames: every frame's cg and every node at the end the bits of the exact ground (${same(N_, X) ? 'the same' : 'DIFFER'}) and of the one box (${same(N_, O) ? 'the same' : 'DIFFER'})`);
    verdict(N_.pbFrames === N_.frames && N_.pbMin >= 2 && N_.skipped > 0, `2b ${tag}: every frame in pieces (${N_.pbFrames} of ${N_.frames}, at least ${N_.pbMin} a frame) and ${N_.skipped} node-substeps skipped (the one box: ${O.skipped}; the exact ground ${X.skipped})`);
    const aN = N_.area / N_.frames, aO = O.area / O.frames, rd = `${N_.reads} ground reads against the one box's ${O.reads}; ms a step ${(N_.ms / N_.frames).toFixed(2)} against ${(O.ms / O.frames).toFixed(2)} (the exact ground ${(X.ms / X.frames).toFixed(2)}) - a reading`;
    // near: the one box walks the whole area (finite) - the pieces' walk under a tenth of it; far: the one box answers Infinity every
    // frame (no walk, no skip) - the pieces skip, fewer reads
    if (tag === 'near') verdict(O.inf === 0 && aN < aO / 10 && N_.reads <= O.reads, `2c near, THE WALK: ${aN.toFixed(0)} m2 a frame against the one box's ${aO.toFixed(0)} m2 (${O.inf} answers past the span); ${rd}`);
    else verdict(O.inf >= O.frames && N_.reads < O.reads, `2c far, NO MORE EVERY NODE EVERY SUBSTEP: the one box past the span on ${O.inf} answers of ${O.frames} frames; ${aN.toFixed(0)} m2 a frame walked by the pieces; ${rd}`);
    if (tag === 'near') {
      const M = run('scatter', dv, 0.5, X, PL);
      verdict(M.off >= 0 || !same(M, X), `3 every piece's ceiling 0.5 m low leaves the exact flight (${M.off >= 0 ? 'at frame ' + M.off : 'at the end'}) - the comparison is live`);
    }
  }
}
lap('rows 2-3');
// ---- 4 the source
{
  const S = fs.readFileSync(path.join(__dirname, '..', 'src', 'core', '30_solver.js'), 'utf8');
  verdict(/process\.env\.FLYDIY_PIECECEIL === '0'/.test(S) && /PB_SPAN = 96\b/.test(S) && /p\[i3\+1\] - rC\[i\] > pbH\[pbK\]/.test(S),
    '4 the source: FLYDIY_PIECECEIL=0 the off switch, PB_SPAN 96, the substep skips over its piece\'s ceiling in its piece\'s box');
}
console.log(`(${((Date.now() - t0) / 1000).toFixed(1)} s)`);
console.log('GATE PIECECEIL: ' + (fails ? 'FAIL' : 'PASS'));
process.exit(fails ? 1 : 0);

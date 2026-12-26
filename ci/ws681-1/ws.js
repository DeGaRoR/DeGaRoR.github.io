// ws.js <FD> <card> <label> <outjson> <mode: time|count> [flatPost 0|1] : stepprof-7 scenarios, certificate stamped, then 60 s rolling at thr 0.2, brakes off.
//   time: the tree's own core, per-step ms over the 60 s.  count: WS_CORE=<doctored core> (hooks), per frame armed / term / postLive / bmFlat.
'use strict';
const path = require('path'), fs = require('fs'); const [FDa, card, label, OUTF, mode, fp] = process.argv.slice(2), FD = path.resolve(FDa), T = path.join(FD, 'tools');
let cur = null; if (mode === 'count') { process.env.FLYDIY_CORE = path.resolve(process.env.WS_CORE); globalThis.__WS = { term: null, frame(ar, pl, nPost, nFlr, nTieL, nSup, brk, flat, occ, noHook) { if (cur) cur.push([ar ? 1 : 0, ar ? this.term : '', pl, nPost, nFlr, nTieL, nSup, brk, flat ? 1 : 0, occ ? 1 : 0, noHook ? 1 : 0]); this.term = null; } }; }
const TL = require(path.join(T, '_treecrash_lib.js')), C = TL.core();
if (mode === 'count') { const real = require.resolve(path.join(T, 'flight_core.js')), doc = require.resolve(process.env.FLYDIY_CORE); require.cache[real] = require.cache[doc]; }
const { loadBuild } = require(path.join(T, '_load_build.js')), GL = require(path.join(T, '_dmg_gear_lib.js'));
const def0 = C.buildGen(C.genMigrateSpec(loadBuild(path.resolve(card)).spec)); const CERT = C.genCertAttach(def0); if (!(CERT && def0.cert)) throw new Error('no certificate');
const vso = GL.Vso(def0);
function run(s) {
  const def = def0; if (fp === '0') def.params.flatPost = false; else delete def.params.flatPost;
  const { W, strip } = TL.flatWorld(0), sim = C.makeSim(def, W); sim.reset(0); if (sim.stance) sim.stance();
  C.placeAtAerodrome(sim, Object.assign({}, strip, { elev: 0, spawn: 0 }), null, () => 0, def.refs);
  for (let f = 0; f < 240; f++) sim.step(1 / 60);
  if (s) { for (let i = 0; i < sim.n; i++) { sim.p[i*3+1] += s.gap; sim.v[i*3] = 0; sim.v[i*3+1] = -s.sink; sim.v[i*3+2] = 0; }
    if (s.fwd) { const fx = Math.cos(strip.hdg), fz = Math.sin(strip.hdg); for (let i = 0; i < sim.n; i++) { sim.v[i*3] = s.fwd * fx; sim.v[i*3+2] = s.fwd * fz; } }
    Object.assign(sim.ctl, { thr: 0, brake: 0 }); for (let f = 0; f < 300; f++) sim.step(1 / 60); }
  const D1 = sim.damage(), atImpact = { yields: D1.yields, breaks: D1.breaks, crashed: !!D1.crashed };
  Object.assign(sim.ctl, { thr: 0.2, de: 0, da: 0, dr: 0, brake: 0 }); if (sim.setEngine && sim.eng) for (let i = 0; i < sim.eng.length; i++) sim.setEngine(i, { key: 'both', running: true });
  const ms = new Float64Array(3600), frames = []; cur = frames;
  for (let f = 0; f < 3600; f++) { const t = process.hrtime.bigint(); sim.step(1 / 60); ms[f] = Number(process.hrtime.bigint() - t) / 1e6; }
  cur = null; const D = sim.damage(), srt = Array.from(ms).sort((a, b) => a - b);
  const B = sim.beams, broken = B.map((b, i) => b.broken ? i : -1).filter(i => i >= 0), yielded = B.map((b, i) => b.yielded && !b.broken ? i : -1).filter(i => i >= 0);
  const r = { atImpact, end: { yields: D.yields, breaks: D.breaks, crashed: !!D.crashed, broken, yielded, floors: D.floors || 0, tieN: D.tieN || 0 }, cg: sim.cgPos(), V: sim.out.V,
    msMed: srt[1800], msP90: srt[3240], msMean: srt.reduce((a, b) => a + b, 0) / 3600, p: Buffer.from(sim.p.buffer, sim.p.byteOffset, sim.p.byteLength).toString('base64').length };
  r.pHash = require('crypto').createHash('sha1').update(Buffer.from(sim.p.buffer, sim.p.byteOffset, sim.p.byteLength)).digest('hex').slice(0, 16);
  if (mode === 'count' && frames.length) { const n = frames.length, cnt = {}; let armed = 0, pl = 0, flat = 0, occ = 0, hook = 0, plWhy = { nFlr: 0, nTieL: 0, nPostOther: 0, sup: 0 };
    for (const q of frames) { if (q[0]) { armed++; cnt[q[1]] = (cnt[q[1]] || 0) + 1; } if (q[2]) { pl++; if (q[4] > 0) plWhy.nFlr++; else if (q[5] > 0) plWhy.nTieL++; else if (q[3] > 0) plWhy.nPostOther++; else plWhy.sup++; } flat += q[8]; occ += q[9]; hook += 1 - q[10]; }
    r.frames = { n, armed, armedWhy: cnt, postLive: pl, postLiveWhy: plWhy, flatPass: flat, occRec: occ, subHookSet: hook, lastNSup: frames[n - 1][6] }; }
  return r;
}
// the scenarios: (a) the lowest sink (at Vso forward) that yields and breaks nothing, from 1.0 m/s by 0.25; (b) the NASA point; (c) the first drop that breaks
const out = { label, card, mode, flatPost: fp === '0' ? false : true, vso, runs: {} };
const probe = s => { const def = def0; delete def.params.flatPost; const { W, strip } = TL.flatWorld(0), sim = C.makeSim(def, W); sim.reset(0); if (sim.stance) sim.stance();
  C.placeAtAerodrome(sim, Object.assign({}, strip, { elev: 0, spawn: 0 }), null, () => 0, def.refs); for (let f = 0; f < 240; f++) sim.step(1 / 60);
  for (let i = 0; i < sim.n; i++) { sim.p[i*3+1] += s.gap; sim.v[i*3] = 0; sim.v[i*3+1] = -s.sink; sim.v[i*3+2] = 0; }
  if (s.fwd) { const fx = Math.cos(strip.hdg), fz = Math.sin(strip.hdg); for (let i = 0; i < sim.n; i++) { sim.v[i*3] = s.fwd * fx; sim.v[i*3+2] = s.fwd * fz; } }
  for (let f = 0; f < 300; f++) sim.step(1 / 60); const D = sim.damage(); return { y: D.yields, b: D.breaks }; };
let A = null; const SCN = process.env.WS_SCN ? JSON.parse(process.env.WS_SCN) : null;
if (SCN) A = SCN; else {
  for (let s = 1; s <= 8 && !A; s += 0.25) { const q = probe({ sink: s, fwd: vso, gap: 0.02 }); if (q.y > 0 && q.b === 0) A = { a: { sink: s, fwd: vso, gap: 0.02 } }; else if (q.b > 0) A = { a: null, aNote: `breaks first at ${s} m/s` }; }
  for (const c of [{ sink: 0, fwd: 0, gap: 1.5 }, { sink: 5, fwd: 0, gap: 0.02 }, { sink: 7, fwd: 0, gap: 0.02 }, { sink: 9, fwd: 0, gap: 0.02 }]) { const q = probe(c); if (q.b > 0) { A.c = c; break; } }
  A.b = { sink: 7, fwd: 18, gap: 0.02 }; }
out.scn = A;
out.runs.none = run(null);
for (const k of ['a', 'b', 'c']) if (A[k]) out.runs[k] = run(A[k]);
fs.writeFileSync(OUTF, JSON.stringify(out)); console.log(label, mode, 'fp' + (fp || '1'), JSON.stringify(A), Object.entries(out.runs).map(([k, r]) => `${k}: ${r.msMed.toFixed(2)} ms, end y${r.end.yields} b${r.end.breaks}${r.frames ? ` armed ${r.frames.armed} pl ${r.frames.postLive} flat ${r.frames.flatPass}` : ''}`).join(' | '));

// crash.js <FD> <card> <out.json> [vx=60] [vy=-25] [frames=1800]   (env FLYDIY_GROUND_RASTER=1) - crash-1 (* Engines · heat,
// 28 Dec 2026; A0: "the freeze after a hard crash": is it the careful mode, and what does the lean cure leave?).
// THE DIVE: the card 30 m over the grass 120 m off HOME's centreline, mid-length, along the strip's heading, every node at
// vx m/s along the nose and vy m/s down, throttle 0; `frames` steps of 1/60 s (sim.step alone: no pilot), each timed.
// Per step: ms, CAREFUL (the damage's armed count moved this step: sim.damage().armedN), the cg's speed, the nodes' spread.
// PHASES: air (before the first yield / dent / break), IMPACT (the first 60 steps from it), SLIDING (after, cg speed > 1 m/s),
// AT REST (cg speed <= 1 m/s). Per phase: steps, median / p95 / max ms, steps over 16.7 ms, careful steps.
// out: the phases, the 12 longest steps [frame, ms, careful, phase], the end's hash (FNV-1a over p, v), the damage's counts.
const path = require('path'), fs = require('fs'), { performance } = require('perf_hooks');
const [FDa, card, OUT, vxA, vyA, nA] = process.argv.slice(2), FD = path.resolve(FDa), T = path.join(FD, 'tools');
const VX = +(vxA || 60), VY = +(vyA || -25), NF = +(nA || 1800);
const out = { card, vx: VX, vy: VY, frames: 0, phases: {}, longest: [], hash: null, dmg: null, err: null };
try {
  const C = require(path.join(T, '_treecrash_lib.js')).core(), IN = require(path.join(T, 'island_node.js')), { loadBuild } = require(path.join(T, '_load_build.js'));
  const W = IN.islandWorld('jolene', { premises: fs.readFileSync(path.join(T, 'fixtures', 'island_jolene.json'), 'utf8') });
  const def = C.buildGen(C.genMigrateSpec(loadBuild(path.join(FD, card)).spec));
  const sim = C.makeSim(def, W); sim.reset(0); if (sim.stance) sim.stance();
  const a = W.aerodromes.find(q => q.id === 'HOME'), c = Math.cos(a.hdg), s = Math.sin(a.hdg), px = a.x - 120 * s, pz = a.z + 120 * c;
  C.placeAtAerodrome(sim, { hdg: a.hdg, spawn: [px, pz], elev: W.terrainH(px, pz) + 30 });
  let iN = 0, iT = 0; def.nodes.forEach((nd, i) => { if (nd.x < def.nodes[iN].x) iN = i; if (nd.x > def.nodes[iT].x) iT = i; });
  let fx = sim.p[iN * 3] - sim.p[iT * 3], fz = sim.p[iN * 3 + 2] - sim.p[iT * 3 + 2]; const fl = Math.hypot(fx, fz) || 1; fx /= fl; fz /= fl;
  for (let i = 0; i < sim.n; i++) { sim.v[i * 3] = VX * fx; sim.v[i * 3 + 1] = VY; sim.v[i * 3 + 2] = VX * fz; }
  sim.ctl.thr = 0;
  const D = () => (sim.damage ? sim.damage() : null);
  const F = []; let hit = -1, prevArm = 0;
  for (let k = 0; k < NF; k++) {
    const t = performance.now(); sim.step(1 / 60); const ms = performance.now() - t;
    const d = D(), arm = d ? d.armedN || 0 : 0, careful = arm > prevArm ? 1 : 0; prevArm = arm;
    if (hit < 0 && d && (d.yields > 0 || d.dents > 0 || d.breaks > 0)) hit = k;
    let mx = 0, vx = 0, vy = 0, vz = 0, M = 0; for (let i = 0; i < sim.n; i++) { const w = def.nodes[i].m || 1; M += w; vx += w * sim.v[i*3]; vy += w * sim.v[i*3+1]; vz += w * sim.v[i*3+2]; }
    const sp = Math.hypot(vx, vy, vz) / (M || 1);
    const ph = hit < 0 ? 'air' : k < hit + 60 ? 'impact' : sp > 1 ? 'sliding' : 'rest';
    F.push([k, ms, careful, ph, sp]);
  }
  out.frames = F.length; out.hit = hit;
  const q = (v, p) => { const s2 = v.slice().sort((x, y) => x - y); return s2.length ? +s2[Math.min(s2.length - 1, Math.floor(s2.length * p))].toFixed(2) : null; };
  for (const ph of ['air', 'impact', 'sliding', 'rest']) { const L = F.filter(f => f[3] === ph), ms = L.map(f => f[1]);
    out.phases[ph] = { n: L.length, med: q(ms, 0.5), p95: q(ms, 0.95), max: ms.length ? +Math.max(...ms).toFixed(1) : null, over16: ms.filter(x => x > 16.7).length, careful: L.filter(f => f[2]).length,
                       from: L.length ? L[0][0] : null }; }
  out.longest = F.slice().sort((x, y) => y[1] - x[1]).slice(0, 12).map(f => [f[0], +f[1].toFixed(1), f[2], f[3]]);
  let h = 0x811c9dc5 >>> 0; for (const arr of [sim.p, sim.v]) { const u = new Uint8Array(new Float64Array(arr).buffer); for (let i = 0; i < u.length; i++) { h ^= u[i]; h = Math.imul(h, 0x01000193) >>> 0; } }
  out.hash = ('0000000' + h.toString(16)).slice(-8);
  const d = D(); out.dmg = d ? { yields: d.yields, breaks: d.breaks, dents: d.dents, armedN: d.armedN, guardN: d.guardN } : null;
} catch (e) { out.err = String(e && e.stack || e); }
fs.writeFileSync(OUT, JSON.stringify(out));
const P = out.phases, f = k => P[k] ? k + ' ' + P[k].n + ' steps med ' + P[k].med + ' p95 ' + P[k].p95 + ' max ' + P[k].max + ' >16.7 ' + P[k].over16 + ' careful ' + P[k].careful : '';
console.log('crash ' + card + (out.err ? ' ERROR ' + out.err.split('\n')[0] : ' | hit ' + out.hit + ' | ' + ['air', 'impact', 'sliding', 'rest'].map(f).join(' | ') + ' | hash ' + out.hash + ' | dmg ' + JSON.stringify(out.dmg)));
process.exit(out.err ? 2 : 0);

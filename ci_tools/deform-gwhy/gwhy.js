// [CLOUD] DEFORM deform-gwhy gwhy.js (never a gate): WHICH MEMBERS FAIL THE GUARD, AND DOES CAREFUL MODE CHANGE THEM (A0 28 Dec:
// the DC-3's dive careful 1741 frames, the guard failing 1714). Run from flyDiy/ with FLYDIY_CORE=<core>; GW=1 turns the diag
// solver's counters on (globalThis.__GW: per member its guard failures - tension / compression, the worst ratio - and per member the
// careful loop's beamYield calls that CHANGED its state vs left it as it was). Cases as tools dmg_ms.js on the flat strip:
//   dive@V  30 m up, V m/s along the nose, 25 m/s down, throttle 0, 30 s;  land  7 m/s down 18 forward, then 25 s at 0.2;
//   crash@S 1 m up, 25 forward, S down, 30 s.  Prints one JSON line per case: frames, armedN, guardN, guard-failing frames, the
//   FNV of p and v at the end (the counters must not move it: the job flies the plain rc-2 core too), the top 12 members.
'use strict';
const path = require('path');
const ROOT = process.cwd(), T = path.join(ROOT, 'tools');
const L = require(path.join(T, '_treecrash_lib.js')), C = L.core(), { loadBuild } = require(path.join(T, '_load_build.js'));
const CARDS = { dc3: 'builds/candidates/dc3_2026-10.json', truex: 'builds/cessna172r_2026-11-08.json', cub: 'builds/cub_2026-09-20_corrected.json' };
const RUNS = (process.argv[2] || 'dc3:dive@60,truex:dive@60,dc3:land,cub:crash@12').split(',');
const fnv = sim => { let h = 0x811c9dc5 >>> 0; for (const A of [sim.p, sim.v]) { const u = new Uint8Array(new Float64Array(A).buffer); for (let i = 0; i < u.length; i++) h = Math.imul(h ^ u[i], 0x01000193) >>> 0; } return h.toString(16); };
for (const run of RUNS) {
  const [key, cs] = run.split(':'), [cn, cvS] = cs.split('@'), cv = cvS ? +cvS : null;
  try {
    const def = C.buildGen(C.genMigrateSpec(loadBuild(path.join(ROOT, CARDS[key])).spec));
    if (!(C.genCertAttach(def) && def.cert)) throw new Error('no certificate');
    def.params = Object.assign({}, def.params, { damage: true });
    const W0 = C.makeWorld(0, {}), TH = C.TREE_HITS.make();
    const W = Object.assign({}, W0, { terrainH: () => 0, obstacles: C.OBSTACLES.make(), trees: [], treesNear: (x, z, q) => { q.length = 0; return q; }, treeHits: TH });
    const strip = W0.aerodromes.find(s => s.id === 'HOME') || W0.aerodromes[0];
    const sim = C.makeSim(def, W); sim.reset(0); if (sim.stance) sim.stance();
    C.placeAtAerodrome(sim, Object.assign({}, strip, { elev: 0, spawn: 0 }), null, () => 0, def.refs);
    globalThis.__GW = process.env.GW === '1' ? { f: {}, y: {}, frames: 0 } : null;
    for (let f = 0; f < 240; f++) sim.step(1 / 60);
    const fx = Math.cos(strip.hdg || 0), fz = Math.sin(strip.hdg || 0);
    let N = 1800;
    if (cn === 'dive') { const V = cv || 60; for (let i = 0; i < sim.n; i++) { sim.p[i*3+1] += 30; sim.v[i*3] = V * fx; sim.v[i*3+1] = -25; sim.v[i*3+2] = V * fz; } Object.assign(sim.ctl, { thr: 0, brake: 0 }); }
    else { const Ld = cn === 'land', SK = Ld ? 7 : (cv || 6);
      for (let i = 0; i < sim.n; i++) { sim.p[i*3+1] += Ld ? 0.02 : 1.0; sim.v[i*3] = (Ld ? 18 : 25) * fx; sim.v[i*3+1] = -SK; sim.v[i*3+2] = (Ld ? 18 : 25) * fz; }
      Object.assign(sim.ctl, { thr: 0, brake: 0 });
      if (Ld) { for (let f = 0; f < 300; f++) sim.step(1 / 60); N = 1500; Object.assign(sim.ctl, { thr: 0.2, de: 0, da: 0, dr: 0, brake: 0 }); if (sim.setEngine && sim.eng) for (let i = 0; i < sim.eng.length; i++) sim.setEngine(i, { key: 'both', running: true }); } }
    let car = 0, prev = sim.damage().armedN || 0, last = -1;
    for (let f = 0; f < N; f++) { sim.step(1 / 60); const a = sim.damage().armedN || 0; if (a > prev) { car++; last = f; } prev = a; }
    const D = sim.damage(), G = globalThis.__GW, tag = i => (def.nodes[i] && def.nodes[i].tag) || i;
    const top = G ? Object.entries(G.f).sort((a, b) => b[1].n - a[1].n).slice(0, 12).map(([bi, e]) => { const b = sim.beams[+bi], y = G.y[bi] || { ch: 0, none: 0, sgn: '' };
      return { m: tag(b.a) + '-' + tag(b.b), bi: +bi, cls: b.cls, tens: !!b.tens, broken: !!b.broken, kink: !!b.kink, rgN: b.rgN || 0, dk: +(b.dk || 0).toPrecision(3), k: +(+b.k).toPrecision(3),
        fy0: +(+b.fy0).toPrecision(3), fc0: +(+b.fc0).toPrecision(3), gT: e.t, gC: e.c, rMax: +e.rMax.toPrecision(4), yCh: y.ch, yNone: y.none, ySgn: y.sgn }; }) : null;
    console.log(JSON.stringify({ run, gw: !!G, car, careEnds: last < 0 ? -1 : +((last + 1) / 60).toFixed(2), armedN: D.armedN, guardN: D.guardN, gFrames: G ? G.frames : null, y: D.yields, b: D.breaks, h: fnv(sim), fin: L.finite(sim), top }));
  } catch (e) { console.log(JSON.stringify({ run, err: String(e && e.stack || e).slice(0, 300) })); }
}

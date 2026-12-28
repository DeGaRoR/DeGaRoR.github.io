// [CLOUD] DEFORM armwhy.js - THE ARM-TERM PROBE (A0 28 Dec: "what keeps them armed"). Run from flyDiy/ on a core built with
// armwhy_patch.js (FLYDIY_CORE picks it). Two modes:
//   node armwhy.js probe <out.jsonl>   per case, every frame after the event: which term armed it (DMG.aw) and what (DMG.awI,
//        DMG.awR), summed over the event's first 5 s, after it, and the last 2 s; the top members / cuts / nodes by frames, named,
//        with their ratio and, for a member, its state (bent: dk, set: ep, its caps lowered by kinkCaps or not).
//        Cases: careful.js's DC-3 / T-RUEX / Cub land and crash (30 s); eqv2's crash rows that stay careful under W (26).
//   node armwhy.js det <cub|jodel|metal> <noseover|trunk25|...> <out.json>   GATE DMGDETERMINISM's crash (atTrunk, cert on),
//        frame by frame (yields, breaks, sha1 of p and v) and at the end the broken members by name, the groups, the cuts, the
//        occupants, the CG and the work - detcmp.js names what differs between two cores.
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const ROOT = process.cwd(), T = path.join(ROOT, 'tools');
const L = require(path.join(T, '_treecrash_lib.js')), LB = require(path.join(T, '_load_build.js')), C = L.core();
const H = sim => crypto.createHash('sha1').update(Buffer.from(new Float64Array(sim.p).buffer)).update(Buffer.from(new Float64Array(sim.v).buffer)).digest('hex').slice(0, 16);
const TERM = ['none', 'PEAK', 'probe', 'obstacle', 'scrape', 'water', 'cut', 'load', 'old'];
const [mode, a1, a2, a3] = process.argv.slice(2);

function nodeTag(def, i) { return (def.nodes[i] && def.nodes[i].tag) || String(i); }
function memTag(def, sim, bi) { const b = sim.beams[bi]; return nodeTag(def, b.a) + '-' + nodeTag(def, b.b); }
function cutTag(sim, k) {
  if (k < 0) return 'cluster#' + (-1 - k) + ' twist';
  const cc = sim.clusterCuts ? sim.clusterCuts().cuts[k] : null; return cc ? (cc.tag + ':' + cc.kind) : 'cut#' + k;
}
// the frames' records -> one window's summary
function summ(def, sim, R) {
  const by = {}; for (const t of TERM) by[t] = 0;
  const top = new Map();
  for (const r of R) { by[TERM[r.aw]]++; if (r.aw === 4 || r.aw === 6 || r.aw === 7) { const key = r.aw + ':' + r.i; const e = top.get(key) || { aw: r.aw, i: r.i, n: 0, rMin: Infinity, rMax: -Infinity }; e.n++; if (r.r < e.rMin) e.rMin = r.r; if (r.r > e.rMax) e.rMax = r.r; top.set(key, e); } }
  const tops = [...top.values()].sort((x, y) => y.n - x.n).slice(0, 6).map(e => {
    const o = { term: TERM[e.aw], frames: e.n, ratio: [+e.rMin.toFixed(3), +e.rMax.toFixed(3)] };
    if (e.aw === 7) { const b = sim.beams[e.i]; const fk = b.dk > 1e-6 ? b.mp / b.dk : Infinity;
      Object.assign(o, { member: memTag(def, sim, e.i), bi: e.i, cls: b.cls || null, broken: !!b.broken, bent: b.dk > 1e-6, dk: +(b.dk || 0).toExponential(2), ep: +(b.ep || 0).toExponential(2),
        fy0: +(b.fy0 || 0).toFixed(0), fyM: +(b.fyM || 0).toFixed(0), capKink: Number.isFinite(fk) ? +fk.toFixed(0) : null, lowered: Number.isFinite(fk) && (fk < b.fyM || fk < b.fc0) }); }
    else if (e.aw === 6) o.cut = cutTag(sim, e.i);
    else o.node = nodeTag(def, e.i);
    return o; });
  return { frames: R.length, armed: R.filter(r => r.aw > 0).length, by, top: tops };
}
function rec(sim) { const D = sim.damage(); return { aw: D.aw || 0, i: D.awI == null ? -1 : D.awI, r: D.awR || 0 }; }
function flyRecord(sim, frames, R) { for (let f = 0; f < frames; f++) { sim.step(1 / 60); R.push(rec(sim)); } }
function report(o, def, sim, R, fEvent) {
  const lastA = R.reduce((a, r, i) => r.aw > 0 ? i : a, -1);
  const D = sim.damage(); let vm = 0; for (let i = 0; i < sim.n; i++) vm = Math.max(vm, Math.hypot(sim.v[i*3], sim.v[i*3+1], sim.v[i*3+2]));
  return Object.assign(o, { y: D.yields, b: D.breaks, vmax: +vm.toFixed(3), lastArmedS: lastA < 0 ? -1 : +((lastA + 1) / 60).toFixed(2),
    event: summ(def, sim, R.slice(0, fEvent)), after: summ(def, sim, R.slice(fEvent)), last2s: summ(def, sim, R.slice(-120)),
    lastArmedSecond: lastA < 0 ? null : summ(def, sim, R.slice(Math.max(0, lastA - 59), lastA + 1)) });
}

if (mode === 'probe') {
  const out = a1, rows = [];
  const W = s => { fs.appendFileSync(out, JSON.stringify(s) + '\n'); };
  fs.writeFileSync(out, '');
  // (1) careful.js's cases (its mk and its events, bit for bit)
  const CARDS = [['DC-3', 'builds/candidates/dc3_2026-10.json'], ['T-RUEX', 'builds/cessna172r_2026-11-08.json'], ['Cub', 'builds/cub_2026-09-20_corrected.json']];
  for (const [name, file] of CARDS) for (const cs of ['land', 'crash']) {
    try {
      const def = C.buildGen(C.genMigrateSpec(LB.loadBuild(path.join(ROOT, file)).spec));
      if (!(C.genCertAttach(def) && def.cert)) throw new Error('no certificate');
      def.params = Object.assign({}, def.params, { damage: true });
      const { W: Wd, strip } = L.flatWorld(0), sim = C.makeSim(def, Wd); sim.reset(0); if (sim.stance) sim.stance();
      C.placeAtAerodrome(sim, Object.assign({}, strip, { elev: 0, spawn: 0 }), null, () => 0, def.refs);
      for (let f = 0; f < 240; f++) sim.step(1 / 60);
      const fx = Math.cos(strip.hdg || 0), fz = Math.sin(strip.hdg || 0);
      if (cs === 'land') { for (let i = 0; i < sim.n; i++) { sim.p[i*3+1] += 0.02; sim.v[i*3] = 18 * fx; sim.v[i*3+1] = -7; sim.v[i*3+2] = 18 * fz; } }
      else { for (let i = 0; i < sim.n; i++) { sim.p[i*3+1] += 1.0; sim.v[i*3] = 25 * fx; sim.v[i*3+1] = -6; sim.v[i*3+2] = 25 * fz; } }
      Object.assign(sim.ctl, { thr: 0, brake: 0 });
      const R = []; flyRecord(sim, 300, R);
      if (cs === 'land') { Object.assign(sim.ctl, { thr: 0.2, de: 0, da: 0, dr: 0, brake: 0 }); if (sim.setEngine && sim.eng) for (let i = 0; i < sim.eng.length; i++) sim.setEngine(i, { key: 'both', running: true }); }
      flyRecord(sim, 1500, R);
      W(report({ src: 'careful', plane: name, case: cs }, def, sim, R, 300));
    } catch (e) { W({ src: 'careful', plane: name, case: cs, err: String(e && e.stack || e).split('\n').slice(0, 2).join(' | ').slice(0, 200) }); }
  }
  // (2) eqv2's crash rows still careful under W (ws681a-b2: armLast2s > 0): its place and its crash, bit for bit
  const ROWS = [[41, 'raw'], [41, 'cert'], [50, 'raw'], [50, 'cert'], [56, 'cert'], [106, 'cert'], [11, 'cert'], [53, 'cert'], [85, 'raw'], [85, 'cert'], [103, 'cert'], [128, 'cert'], [8, 'raw'], [8, 'cert'],
    [54, 'cert'], [17, 'cert'], [23, 'cert'], [57, 'raw'], [57, 'cert'], [104, 'raw'], [104, 'cert'], [109, 'cert'], [9, 'cert'], [47, 'cert'], [27, 'raw'], [27, 'cert']];
  const LISTS = JSON.parse(fs.readFileSync(path.join(ROOT, 'builds/lists/plane_lists.json'), 'utf8')).planes;
  const certs = new Map();
  for (const [n, cm] of ROWS) {
    const P = LISTS.find(p => String(p.n) === String(n));
    try {
      const d0 = C.buildGen(LB.loadBuild(path.join(ROOT, P.file)).spec);
      let ce = null; if (cm === 'cert') { if (!certs.has(n)) certs.set(n, C.genCertify(d0, { world: d0.parts && d0.parts.floats ? C.makeWorld() : null })); ce = certs.get(n); }
      const d = Object.assign({}, d0, { params: Object.assign({}, d0.params, { damage: true }) }); d.cert = ce;
      let Wd, strip, sim;
      if (d.parts && d.parts.floats) { Wd = C.makeWorld(); strip = Wd.aerodromes.find(a => a.id === 'SEA'); sim = C.makeSim(d, Wd); sim.reset(0); C.placeAtAerodrome(sim, strip); }
      else { const F = L.flatWorld(0); Wd = F.W; strip = Object.assign({}, F.strip, { elev: 0, spawnElev: 0 }); sim = C.makeSim(d, Wd); sim.reset(0); C.placeAtAerodrome(sim, strip); }
      const fx = Math.cos(strip.hdg || 0), fz = Math.sin(strip.hdg || 0); for (let i = 0; i < sim.n; i++) { sim.p[i*3+1] += 1.0; sim.v[i*3] = 25 * fx; sim.v[i*3+1] = -6; sim.v[i*3+2] = 25 * fz; }
      const R = []; flyRecord(sim, 300, R); sim.ctl.thr = 0; flyRecord(sim, 300, R);
      W(report({ src: 'eqv', n, c: cm, f: path.basename(P.file) }, d, sim, R, 300));
    } catch (e) { W({ src: 'eqv', n, c: cm, err: String(e && e.stack || e).split('\n').slice(0, 2).join(' | ').slice(0, 200) }); }
  }
  W({ done: true });
} else if (mode === 'det') {
  const [k, id, out] = [a1, a2, a3]; let DEF = null; const F = [];
  const o = Object.assign({}, L.STANDARD[id].o, { cert: true, onStart: (sim, def) => { DEF = def; }, onFrame: (sim, f) => { const D = sim.damage(); F.push({ f, y: D.yields, b: D.breaks, cl: (D.cl || []).length, h: H(sim) }); } });
  const r = L.atTrunk(k, o), sim = r.sim, D = sim.damage(), def = DEF || r.def;
  const broken = []; for (let i = 0; i < sim.beams.length; i++) if (sim.beams[i].broken) broken.push({ bi: i, m: memTag(def, sim, i), cls: sim.beams[i].cls || null });
  fs.writeFileSync(out, JSON.stringify({ k, id, hash: L.stateHash(sim), frames: F, broken, breaks: D.breaks, yields: D.yields, work: +(D.work || 0).toFixed(1),
    groups: (D.groups || []).map(g => typeof g === 'object' ? (g.key || g.tag || g.grp || JSON.stringify(g).slice(0, 40)) : g), cuts: (D.cl || []).map(c => c.tag + ':' + c.cut),
    occ: D.occ ? JSON.stringify(D.occ).slice(0, 400) : null, cg: Array.from(sim.cgPos()).map(v => +v.toFixed(3)), crashed: !!D.crashed, reason: D.reason || null }));
  console.log('DET ' + k + '/' + id + ' frames ' + F.length + ' breaks ' + D.breaks + ' hash ' + L.stateHash(sim));
} else { console.log('usage: armwhy.js probe <out.jsonl> | det <k> <id> <out.json>'); process.exit(2); }

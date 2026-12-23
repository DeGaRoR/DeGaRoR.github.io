// ls4gear_probe.js - PROBE ONLY (deform-ls4gear, parts 1 and 2): builds, certifies and rolls the LS4; writes nothing.
// Run from a built flyDiy/:  node ls4gear_probe.js <card|file> [rollout]
//   card = the LS4 card as the shed births it (DS.designBake on ARCHETYPES 'ls4' + LB.gameSpecFull, as tools/_glide_check.js defOf)
//   file = builds/candidates/ls4_2026-11.json through LB.loadBuild (plane_lists list:97's file)
// Part 1: spec.gear (mono, ul, retract), empty mass (sum of node m), gear-class members (count; mass = A*L*rho of its mat),
//   Vs (def.params.gen.Vs), the certificate (C.genCertify(def)) Ft/Fc of members 476/477 and their stamped limits
//   b.fu / b.fc0 on C.makeSim(def + params.damage + cert), tags, cls, sec, mat. Also every member the roll-out breaks.
// Part 2 (rollout): the jolene world (IN.islandWorld + fixtures/island_jolene.json, as _glide_check.js), aerodrome w23,
//   C.placeAtLineup at its line-up (a.x, a.z, a.hdg), 60 frames settled at rest, then every node given 29 m/s along the
//   heading, no engine (a sailplane), no brake input, 6 s at 1/60 s frames. Watched: 476, 477 and every gear-class member. Per frame: each watched member's axial
//   force k*(len - L) from the live beam (frame-sampled, NOT per substep), its peak tension / compression; at the end
//   sim.damage().broken, the speed of the CG.
const fs = require('fs'), path = require('path'), R = process.cwd(), T = path.join(R, 'tools');
{ const src = fs.readFileSync(path.join(T, 'arch_fly.js'), 'utf8');
  eval(src.slice(src.indexOf('function loadPanel()'), src.indexOf('loadPanel();')).replace(/__dirname/g, JSON.stringify(T)).replace('function loadPanel()', 'global.loadPanel = function ()')); global.loadPanel(); }
const DS = require(path.join(T, '_cage_design.js')), C = require(path.join(T, 'flight_core.js')), IN = require(path.join(T, 'island_node.js'));
const LB = require(path.join(T, '_load_build.js'));
const mode = process.argv[2], roll = process.argv.includes('rollout'), TD = process.argv.includes('td');
// variant td: placed at w23's tdz point (a.tdz) instead of its line-up centre, given 1.0 m/s downward with the 29 m/s, and the wheel brake full (sim.ctl.brake = 1, as _lineup_check.js) through the 6 s
const out = { mode };
let spec;
if (mode === 'card') { const A = DS.ARCHETYPES.find(x => x.key === 'ls4'), s0 = DS.designBake(A.sel, A.over);
  out.cardS1Ul = A.over && A.over.s1Ul; spec = LB.gameSpecFull({ v: s0.v, birth: 1, spec: s0 }).spec; }
else { const lb = LB.loadBuild('builds/candidates/ls4_2026-11.json'); out.errors = lb.errors; spec = lb.spec; }
const def = C.buildGen(spec);
const g = spec.gear || {};
out.gear = { type: g.type, mono: g.mono, ul: g.ul, retract: g.retract || null, wheelR: g.wheelR, suspension: g.suspension };
out.empty = +def.nodes.reduce((a, n) => a + n.m, 0).toFixed(3);
out.Vs = def.params.gen && def.params.gen.Vs;
const rhoOf = mat => { const m = C.GEN_MATERIALS[mat]; return m && m.phys && m.phys.rho; };
let gn = 0, gm = 0, gmiss = 0;
def.beams.forEach(b => { if (b.cls !== 'gear') return; gn++; const r = rhoOf(b.mat); if (r > 0 && b.A > 0) gm += b.A * b.L * r; else gmiss++; });
out.gearMembers = { n: gn, massKg: +gm.toFixed(3), withoutRho: gmiss };
out.nb = def.beams.length; out.nn = def.nodes.length;
const t0 = Date.now(); const cert = C.genCertify(def); out.certS = +((Date.now() - t0) / 1000).toFixed(1);
out.cert = { limit: cert.limit, ult: cert.ult, flownNz: cert.flownNz, dropNz: cert.dropNz };
const cd = Object.assign({}, def, { params: Object.assign({}, def.params, { damage: true }), cert });
const W = IN.islandWorld('jolene', { premises: fs.readFileSync(path.join(T, 'fixtures', 'island_jolene.json'), 'utf8') });
const sim = C.makeSim(cd, W);
const tagOf = bi => def.nodes[def.beams[bi].a].tag + '-' + def.nodes[def.beams[bi].b].tag;
const mem = bi => { const b = def.beams[bi], s = sim.beams[bi];
  return { bi, tags: tagOf(bi), cls: b.cls, sec: b.sec, mat: b.mat, seam: b.seam, gear: b.gear, L: +b.L.toFixed(4), A: b.A,
           certFt: cert.Ft[bi], certFc: cert.Fc[bi], fu: s.fu, fc0: s.fc0, fy0: s.fy0 }; };
out.m476 = mem(476); out.m477 = mem(477);
// the stamped gear-class members and any member whose name has 'gear' sec, near the main wheel: listed small
out.gearLimits = def.beams.map((b, bi) => b.cls === 'gear' ? [bi, tagOf(bi), b.seam || '', +(sim.beams[bi].fu / 1000).toFixed(3), +(sim.beams[bi].fc0 / 1000).toFixed(3)] : null).filter(Boolean);
if (roll) {
  const a = W.aerodromes.find(x => x.id === 'w23');
  out.w23 = a ? { name: a.name, x: a.x, z: a.z, hdg: a.hdg, len: a.len, elev: a.elev, surface: a.surface || a.surf || null } : null;
  sim.reset(0);
  C.placeAtLineup(sim, a, TD ? { x: a.tdz[0], z: a.tdz[1], hdg: a.hdg } : { x: a.x, z: a.z, hdg: a.hdg }, W, def.refs); out.variant = TD ? 'td: at tdz, sink 1.0 m/s, brake 1' : 'centre, no brake';
  for (let i = 0; i < 60; i++) sim.step(1 / 60);
  const settledBroken = sim.damage().broken.length;
  const fx = Math.cos(a.hdg), fz = Math.sin(a.hdg);
  for (let i = 0; i < sim.n; i++) { sim.v[i * 3] = fx * 29; sim.v[i * 3 + 2] = fz * 29; if (TD) sim.v[i * 3 + 1] = -1.0; }
  for (let i = 0; i < (sim.eng || []).length; i++) sim.setEngine(i, { key: 'off' });
  const watch = [476, 477].concat(def.beams.map((b, bi) => b.cls === 'gear' ? bi : -1).filter(bi => bi >= 0)); const pk = watch.map(() => ({ t: 0, c: 0, tAt: null, cAt: null }));
  const vcg = () => { let M = 0, vx = 0, vy = 0, vz = 0; for (let i = 0; i < sim.n; i++) { const m = def.nodes[i].m; M += m; vx += m * sim.v[i * 3]; vy += m * sim.v[i * 3 + 1]; vz += m * sim.v[i * 3 + 2]; } return Math.hypot(vx, vy, vz) / M; };
  out.v0 = +vcg().toFixed(2);
  let firstBreakT = null;
  for (let fr = 0; fr < 360; fr++) {
    if (TD) sim.ctl.brake = 1;
    sim.step(1 / 60);
    watch.forEach((bi, j) => { const s = sim.beams[bi], A = s.a != null ? s.a : def.beams[bi].a, B = s.b != null ? s.b : def.beams[bi].b;
      const d = Math.hypot(sim.p[B * 3] - sim.p[A * 3], sim.p[B * 3 + 1] - sim.p[A * 3 + 1], sim.p[B * 3 + 2] - sim.p[A * 3 + 2]);
      const F = s.k * (d - s.L); if (F > pk[j].t) { pk[j].t = F; pk[j].tAt = +(fr / 60).toFixed(3); } if (-F > pk[j].c) { pk[j].c = -F; pk[j].cAt = +(fr / 60).toFixed(3); } });
    if (firstBreakT == null && sim.damage().broken.length > settledBroken) firstBreakT = +((fr + 1) / 60).toFixed(3);
    if (sim.stats && sim.stats().bad) { out.bad = fr; break; }
  }
  const D = sim.damage();
  out.rollout = { settledBroken, firstBreakT, vEnd: +vcg().toFixed(2),
    broken: (D.broken || []).map(x => { const bi = typeof x === 'number' ? x : (x.beam != null ? x.beam : x.bi);
      return bi != null ? [bi, tagOf(bi), def.beams[bi].cls, def.beams[bi].seam || '', x.mode || x.how || x.kind || ''] : JSON.stringify(x).slice(0, 120); }),
    peak: watch.map((bi, j) => ({ bi, tags: tagOf(bi), peakTkN: +(pk[j].t / 1000).toFixed(3), atT: pk[j].tAt, fukN: +(sim.beams[bi].fu / 1000).toFixed(3),
                                  peakCkN: +(pk[j].c / 1000).toFixed(3), atC: pk[j].cAt, fc0kN: +(sim.beams[bi].fc0 / 1000).toFixed(3) })) };
}
console.log(JSON.stringify(out));

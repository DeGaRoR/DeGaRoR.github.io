// SCRATCH, never for master (* Planes, 10 Dec). Pilot's finding: the garage Beaver breaks at w3 as the pilot takes over. Three Beavers at Pilot's
// pose (w3, 8 kt from 250, gust 0.15), seated by the game's placement, STRIKES PRINTED:
//   card     designBake + gameSpecFull(birth)      = Pilot's plane: what the AUTHORED tiles and shape rows build
//   offered  the chooser's choices + stance fit    = what the new-aeroplane screen's Beaver tile builds
//   file     builds/player/beaver_2026-12-04.json  = the listed Beaver (read only)
// node tools/_scratch_beaver_w3.js   (from flyDiy/)
'use strict';
const fs = require('fs'), path = require('path'), T = __dirname;
const NL = require('./_newplane_lib.js'); NL.init();
const NP = require('./_new_plane.js'), D = require('./_cage_design.js'), C = require('./flight_core.js'), J = require('./_load_build.js'), IN = require('./island_node.js');
const fx = path.join(T, 'fixtures', 'island_jolene.json'), W = IN.islandWorld('jolene', { premises: fs.existsSync(fx) ? fs.readFileSync(fx, 'utf8') : null });
W.setDay && W.setDay({ wind: { kts: 8, dirDeg: 250, gust: 0.15, refH: 10, breeze: 1 } });
const r = (x, n) => (x == null || !isFinite(x) ? String(x) : (+x).toFixed(n == null ? 2 : n)), A = D.ARCHETYPES.find(q => q.key === 'beaver');
const P = {
  card: () => { const s = D.designBake(A.sel, A.over); return J.gameSpecFull({ v: s.v, birth: 1, spec: s }).spec; },
  offered: () => { const q = NL.judge(NP.complete(NP.fromArchetype(A)).choices, { hop: false, keepSpec: true }); if (!q.spec) throw new Error(q.fails.join(' | ')); return J.gameSpecFull({ v: q.spec.v, spec: q.spec }).spec; },
  file: () => J.loadBuild('builds/player/beaver_2026-12-04.json').spec,
};
const POSE = [['w3', 'w15', -972.42, -2353.75, 2.884, 1], ['w15', 'w3', 1142.14, -9067.43, -0.1826, -1]];
const strip = (id, way) => { const a = W.aerodromes.find(q => q.id === id); return Object.assign({}, a, way == null ? {} : { takeoffHdg: a.hdg + (way < 0 ? Math.PI : 0) }); };
for (const k in P) {
  let d; try { d = C.buildGen(P[k]()); } catch (e) { console.log('## ' + k + ' FAILED ' + (e.stack || e).toString().slice(0, 400)); continue; }
  const def = Object.assign({}, d, { params: Object.assign({}, d.params, { damage: true }) }), sh = C.genShakedown(d, { corners: false });
  const nm = i => d.nodes[i].tag || d.nodes[i].name || '#' + i, bn = n => { const b = d.beams[n]; return b ? n + ' ' + nm(b.a) + '-' + nm(b.b) + ' ' + b.cls : String(n); };
  const eN = d.refs.engine, R = (d.params.prop || (C.POWERPLANTS[d.params.powerplant] || {}).prop).D / 2;
  console.log('\n## ' + k + ': ' + r(d.nodes.reduce((s, n) => s + n.m, 0), 0) + ' kg, ' + d.beams.length + ' members, design prop clearance ' + r(sh.propClear, 3) + ' m, prop radius ' + r(R, 3) + ' m');
  for (const [id, to, x, z, hdg, way] of POSE) for (const c of ['held, engine off', 'held, idling', 'held, thr 0.5', 'free, thr 0.5', 'free, thr 0.5, stick back', 'pilot']) {
    const a = strip(id, way), sim = C.makeSim(def, W); sim.reset(0); if (sim.stance) sim.stance();
    const dy = C.placeAtLineup(sim, a, { x, z, hdg }, W, def.refs), on = c !== 'held, engine off';
    if (sim.setEngine && sim.eng) for (let i = 0; i < sim.eng.length; i++) sim.setEngine(i, { key: on ? 'both' : 'off', running: on });
    // the disc's lowest point over the ground, as the core reads it (driveFrame), here for every frame
    const gap = () => { const X = sim.axes()[0], ay = -X[1], dl = Math.max(0.2, Math.sqrt(Math.max(0, 1 - ay * ay))), p = sim.p; let cx = 0, cy = 0, cz = 0; for (const e of eN) { cx += p[e * 3] / eN.length; cy += p[e * 3 + 1] / eN.length; cz += p[e * 3 + 2] / eN.length; }
      const lx = cx - R * X[0] * ay / dl, ly = cy + R * (ay * ay - 1) / dl, lz = cz - R * X[2] * ay / dl; return ly - W.terrainH(lx, lz); };
    const pitch = () => Math.asin(Math.max(-1, Math.min(1, -sim.axes()[0][1]))) * 57.3, g0 = gap(), p0 = pitch();
    let ap = null, gMin = 9, gMinT = 0, tS = null, tY = null, tB = null, sub = 0, o = [], moved = null; const ev = [];
    // the ORDER inside a frame: the first substep each counter moves on
    sim.onSubstep = () => { sub++; const q = sim.damage(); if (q.propStrike && tS == null) { tS = sub; ev.push('STRIKE (' + JSON.stringify(q.propAt) + ') substep ' + sub); } if (q.yields && tY == null) { tY = sub; ev.push('first yield substep ' + sub); } if (q.breaks && tB == null) { tB = sub; ev.push('first break substep ' + sub); } };
    const at = {}; let c0 = null;
    for (let i = 0; i < 120 + 480; i++) {
      const q = sim.ctl, t = (i - 120) / 60;
      if (i < 120) q.brake = 1;
      else if (c === 'pilot') { if (!ap) { ap = C.makePilot(sim, def, W, { style: 'normal', profile: 'expert' }); ap.departFrom(a, strip(to)); } ap.update(1 / 60); }
      else { q.brake = c.startsWith('free') ? 0 : 1; q.thr = c.includes('0.5') ? 0.5 * Math.min(1, t / 1) : 0; q.de = c.includes('back') ? 1 : 0; }
      sim.step(1 / 60); if (i === 119) { c0 = sim.cgPos(); at.g2 = gap(); at.p2 = pitch(); }
      const D1 = sim.damage(), g = gap();
      if (g < gMin && !D1.breaks) { gMin = g; gMinT = i / 60; }
      for (const [n, v] of [['strike', D1.propStrike], ['yield', D1.yields], ['break', D1.breaks]]) if (v && at[n] == null) { const m = sim.cgPos(); at[n] = i / 60; o.push(n + ' at ' + r(i / 60) + ' s (gap ' + r(g, 3) + ' m, pitch ' + r(pitch(), 1) + ' deg, thr ' + r(q.thr) + ' de ' + r(q.de) + ' dr ' + r(q.dr) + ' br ' + r(q.brake) + ', moved ' + r(c0 ? Math.hypot(m[0] - c0[0], m[2] - c0[2]) : 0) + ' m' + (ap ? ', ' + ap.phase : '') + ')'); }
    }
    const q = sim.damage(), m = sim.cgPos();
    console.log('  ' + (id + ' | ' + c).padEnd(34) + ' seated dy ' + r(dy, 3) + ' | gap placed ' + r(g0, 3) + ', at 2 s ' + r(at.g2, 3) + ', least ' + r(gMin, 3) + ' at ' + r(gMinT) + ' s | pitch ' + r(p0, 1) + ' > ' + r(at.p2, 1) + ' | strike ' + !!q.propStrike + ' seized ' + (sim.eng || []).filter(e => e.seized).length + ' members ' + q.members + ' yields ' + q.yields + ' breaks ' + q.breaks + ' moved ' + r(Math.hypot(m[0] - c0[0], m[2] - c0[2]), 1) + ' m');
    for (const l of o) console.log('      ' + l); if (ev.length) console.log('      order: ' + ev.join(' > '));
    if (q.firstBreak) console.log('      first break ' + bn(q.firstBreak.beam) + ' ' + JSON.stringify(q.firstBreak).slice(0, 200)); if (q.firstPrimary) console.log('      first primary ' + JSON.stringify(q.firstPrimary).slice(0, 200));
  }
}
for (const [id, to, x, z, hdg] of POSE) { const u = [Math.cos(hdg), Math.sin(hdg)]; console.log('ground at ' + id + ' along the nose line, m from the pose: ' + [-8, -6, -4, -2, -1, 0, 1, 2, 3, 4, 6].map(s => s + ': ' + r(W.terrainH(x + s * u[0], z + s * u[1]) - W.terrainH(x, z), 3)).join('  ') + ' | surface ' + (W.surface && W.surface(x, z))); }
console.log('done');

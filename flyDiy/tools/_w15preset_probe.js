#!/usr/bin/env node
// W15PRESET PROBE (Pilot, 27 Dec; not a gate): why GATE W15PRESET's teeth (c) moved 0 of 21 line-ups. Two parts:
//  1  STATIC, every jolene land strip: the runway model (siteRunwayModel over obstAbove, as 43_pilot siteModelOf reads it) and
//     siteScoreDirections' take-off scores, plain and with the gate's 'settle' clutter past EACH end - does the clutter reach
//     reqClimb, and does it turn the score? Plus the strip's own flags (named way out, one-way, altiport)
//  2  FLOWN (--fly=<id,..>, default w15,w13): the gate's rollOf (pilot_trace, the C172, no stand and from the stand), plain and
//     with the clutter past the plain roll's end - the roll's start, its way, ap.dirWhy at ROLL, the verdicts
//
//   node tools/_w15preset_probe.js [--fly=w15,w13] [--nofly]
'use strict';
const path = require('path'), fs = require('fs');
const T = __dirname;
const C = require(process.env.PILOT_CORE ? path.resolve(process.env.PILOT_CORE) : path.join(T, 'flight_core.js'));
const PT = require(path.join(T, 'pilot_trace.js'));
const IN = require(path.join(T, 'island_node.js'));
const argv = process.argv.slice(2);
const FLY = argv.includes('--nofly') ? [] : ((argv.find(a => a.startsWith('--fly=')) || '--fly=w15,w13').slice(6).split(',').filter(Boolean));
const r2 = v => Math.round(v * 100) / 100;
const mkW = () => IN.islandWorld('jolene', { premises: fs.readFileSync(path.join(T, 'fixtures', 'island_jolene.json'), 'utf8') });

function clutter(W, a, u, tag) {
  const OB = C.OBSTACLES, sh = OB.box(12, 12, 30, 1.0), ids = [];
  const ex = a.x + u[0] * a.len / 2, ez = a.z + u[1] * a.len / 2, vx = -u[1], vz = u[0];
  for (let s = 150; s <= 600; s += 50) for (let c = -60; c <= 60; c += 20) {
    const x = ex + u[0] * s + vx * c, z = ez + u[1] * s + vz * c;
    ids.push(W.obstacles.add({ x, z, yaw: 0, y0: W.terrainH(x, z), shape: sh, tag }));
  }
  return ids;
}
function model(W, a) {
  const pw = Object.create(W, { canopyH: { value: (x, z, r) => C.VPROFILE.obstAbove(W, x, z, r) } });
  return C.siteRunwayModel(a, pw);
}
const fmtM = M => M.dir.map(D => 'k' + D.k + ' u[' + D.u.map(r2) + '] grade ' + r2(D.grade * 100) + '% reqClimb ' + r2(D.reqClimb * 100) + '%').join(' | ');

// ---- 1 STATIC ----
const W = mkW();
console.log('W.obstacles: ' + (W.obstacles ? 'yes, ' + W.obstacles.count + ' records' : 'NONE') + ', treeHits ' + (W.treeHits ? 'yes' : 'none'));
const strips = W.aerodromes.filter(a => a.kind !== 'water' && a.kind !== 'meadow' && a.surface !== 4 && a.len > 0);
const lim = { mode: 'takeoff', gammaClimb: 0.07, gs: 0.057, gsMax: 0.105, TORun: 250 };
for (const a of strips) {
  const flags = [typeof a.takeoffHdg === 'number' ? 'takeoffHdg' : '', typeof a.landHdg === 'number' ? 'landHdg' : '', a.altiport ? 'altiport' : ''].filter(Boolean).join(',') || '-';
  const M0 = model(W, a);
  const S0 = C.siteScoreDirections(M0, null, lim, null, false);
  console.log('\n' + a.id + ' (' + Math.round(a.len) + ' m, ' + flags + ')\n  plain:   ' + fmtM(M0) + '\n           scores ' + S0.score + ' -> k' + M0.dir[S0.k].k);
  for (const sg of [1, -1]) {
    const u = [sg * Math.cos(a.hdg), sg * Math.sin(a.hdg)];
    const ids = clutter(W, a, u, 'settle');
    const M1 = model(W, a);
    const S1 = C.siteScoreDirections(M1, null, lim, null, false);
    console.log('  settle past the ' + (sg > 0 ? '+hdg' : '-hdg') + ' end: ' + fmtM(M1) + '\n           scores ' + S1.score + ' -> k' + M1.dir[S1.k].k + ' (' + S1.why[S1.k] + ')');
    for (const id of ids) W.obstacles.remove(id);
  }
}

// ---- 2 FLOWN ----
const STOP = new Error('stop');
function rollOf(from, mod, stand) {
  let r = null, t0 = null, why = null, verd = null;
  try {
    PT.runTrace({ key: 'c172', world: 'jolene', from, to: from, max: stand ? 300 : 150, quiet: true, stand: !!stand, worldMod: mod, probeEvery: true,
      probe: (ap, sim, t) => {
        const cg = sim.cgPos();
        if (ap.dirWhy != null) why = ap.dirWhy;
        verd = ap.report && ap.report.verdicts ? ap.report.verdicts.slice(-4).map(v => v.code + ': ' + String(v.note).slice(0, 90)) : null;
        if (t0 === null && ap.phase === 'ROLL') { t0 = t; r = { p0: [Math.round(cg[0]), Math.round(cg[2])], t: Math.round(t), takeoffDir: ap.takeoffDir ? ap.takeoffDir.map(r2) : null }; }
        else if (t0 !== null && t > t0 + 4) {
          const dx = cg[0] - r.p0[0], dz = cg[2] - r.p0[1], d = Math.hypot(dx, dz) || 1;
          r.u = [r2(dx / d), r2(dz / d)]; throw STOP;
        }
      } });
  } catch (e) { if (e !== STOP) return { err: (e && e.message) || String(e), why, verd }; }
  return Object.assign(r || { err: 'never rolled' }, { why, verd });
}
const clutterMod = (a, u) => W2 => { clutter(W2, a, u, 'settle'); return W2; };
for (const id of FLY) {
  const a = W.aerodromes.find(x => x.id === id);
  if (!a) { console.log('\n' + id + ': no such aerodrome'); continue; }
  for (const stand of [false, true]) {
    const r0 = rollOf(id, null, stand);
    console.log('\nFLOWN ' + id + (stand ? ' from the stand' : ' (no stand)') + ' plain: ' + JSON.stringify(r0));
    if (r0.u) {
      const r1 = rollOf(id, clutterMod(a, r0.u), stand);
      console.log('FLOWN ' + id + (stand ? ' from the stand' : ' (no stand)') + ' settle past its end: ' + JSON.stringify(r1));
    }
  }
}
console.log('\nW15PRESET PROBE: done');

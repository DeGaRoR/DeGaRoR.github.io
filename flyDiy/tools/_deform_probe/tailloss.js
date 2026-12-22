// PROBE, never to land (* Deform, the user's certificate GO 22 Dec, A0 question 2): THE METAL CESSNA'S TAIL at 30 m/s, 2.5 m
// off a trunk (GATE DMGSCAR / TREECRASH's fly25: D 40, agl 4, V 30, thr 0). Is losing the tail a TRUE result?
//  1. real runs, damage on: certificate ON and OFF (OFF = the members' material strength): each break with its time, the break-up
//  2. the elastic run (damageProbe, nothing yields): each member's peak force 50 / 100 / 200 ms after the first trunk contact,
//     against its certificate's limit and its material limit (the 25 worst by certificate ratio at 100 ms, then the tail's)
//   FLYDIY_CORE=<core> node tools/_deform_probe/tailloss.js [key=metal]
'use strict';
const L = require('../_treecrash_lib.js');
const key = process.argv[2] || 'metal', C = L.core();
const d0 = L.defOf(key, {}), nm = i => d0.nodes[d0.beams[i].a].tag + '-' + d0.nodes[d0.beams[i].b].tag;
const cert = L.certOf(key);
console.log('== ' + key + ' core ' + (process.env.FLYDIY_CORE || 'tree') + ' PHYSICS_V ' + C.PHYSICS_V + ' GEN_CERT_V ' + C.GEN_CERT_V + ' members ' + d0.beams.length);
const CASE = { D: 40, agl: 4, V: 30, thr: 0, secs: 5, off: 2.5 };
for (const withCert of [true, false]) {
  const log = []; let seen = 0, tHit = null;
  const r = L.atTrunk(key, Object.assign({}, CASE, { cert: withCert, onFrame: (sim) => { const D = sim.damage();
    if (tHit === null && sim.trunkHits() > 0) tHit = sim.t;
    while (seen < D.broken.length) { const bi = D.broken[seen++]; log.push((sim.t - (tHit || 0)).toFixed(3) + ' s #' + bi + ' ' + nm(bi) + ' (' + (d0.beams[bi].cls || '?') + ')'); } } }));
  const D = r.sim.damage();
  console.log('-- REAL cert ' + (withCert ? 'ON' : 'OFF (material)') + ': broken ' + D.broken.length + ' bent ' + D.members + ' crashed ' + D.crashed + ' ' + (D.reason || '') + ' brokeUp ' + JSON.stringify(D.brokeUp) + ' (times from the first contact)');
  for (const l of log.slice(0, 30)) console.log('   ' + l);
}
{ // the elastic run: no certificate (material limits on the beams), peaks snapshot after contact
  let tHit = null, f0 = null; const snaps = {};
  const r = L.atTrunk(key, Object.assign({}, CASE, { cert: false, probe: true, onFrame: (sim, f) => {
    if (tHit === null && sim.trunkHits() > 0) { tHit = sim.t; f0 = f; const P = sim.damagePeak(); P.t.fill(0); P.c.fill(0); }
    if (f0 !== null) for (const [k, df] of [['50', 3], ['100', 6], ['200', 12]]) if (f === f0 + df) { const P = sim.damagePeak(); snaps[k] = { t: Float64Array.from(P.t), c: Float64Array.from(P.c) }; } } }));
  const B = r.sim.beams, rows = [];
  for (let i = 0; i < d0.beams.length; i++) {
    const ft = B[i].ftP, fc = B[i].fcP; if (!(ft > 0) || !(fc > 0)) continue;
    const row = { i, ft, fc, Ft: cert.Ft[i], Fc: cert.Fc[i] };
    for (const k of ['50', '100', '200']) { const s = snaps[k]; if (!s) continue; row['T' + k] = s.t[i] * ft; row['C' + k] = s.c[i] * fc; }
    row.rc = Math.max((row.T100 || 0) / row.Ft, (row.C100 || 0) / row.Fc); row.rm = Math.max((row.T100 || 0) / ft, (row.C100 || 0) / fc);
    rows.push(row);
  }
  const kN = x => x == null ? '-' : (x / 1e3).toFixed(2);
  const line = o => '   #' + o.i + ' ' + nm(o.i) + ' (' + (d0.beams[o.i].cls || '?') + ') pull ' + kN(o.T50) + '/' + kN(o.T100) + '/' + kN(o.T200) + ' push ' + kN(o.C50) + '/' + kN(o.C100) + '/' + kN(o.C200) +
    ' kN | cert Ft ' + kN(o.Ft) + ' Fc ' + kN(o.Fc) + ' | material ft ' + kN(o.ft) + ' fc ' + kN(o.fc) + ' | x cert ' + o.rc.toFixed(2) + ' x material ' + o.rm.toFixed(2);
  console.log('-- ELASTIC (no certificate, nothing yields), contact at ' + (tHit == null ? '-' : tHit.toFixed(3)) + ' s; peaks 50/100/200 ms after it. The 25 worst against the CERTIFICATE at 100 ms:');
  for (const o of rows.slice().sort((a, b) => b.rc - a.rc).slice(0, 25)) console.log(line(o));
  console.log('-- the tail (a member with a node tagged TP*, VX*, VF*, VR*, FIN*, TW*, S6*..S9*), the 20 worst against the certificate:');
  const tail = i => /^(TP|VX|VF|VR|FIN|TW|HS|S[6-9])/.test(d0.nodes[d0.beams[i].a].tag || '') || /^(TP|VX|VF|VR|FIN|TW|HS|S[6-9])/.test(d0.nodes[d0.beams[i].b].tag || '');
  for (const o of rows.filter(o => tail(o.i)).sort((a, b) => b.rc - a.rc).slice(0, 20)) console.log(line(o));
}

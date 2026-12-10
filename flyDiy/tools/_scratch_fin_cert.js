// SCRATCH, never for master (* Planes, 10 Dec). The fin's root joint against the game's own certificate: what each root member is ASKED (genCertify: full rudder
// snapped over at V_A, x dynCtl, and every other case, at limit) and what it can HOLD (its material, section and joint), plane by plane. node tools/_scratch_fin_cert.js
'use strict';
const path = require('path'), C = require('./flight_core.js'), J = require('./_load_build.js'), r = (x, n) => (x == null || !isFinite(x) ? String(x) : (+x).toFixed(n == null ? 2 : n));
const P = { beaver102: 'builds/player/beaver_2026-12-04.json', stearman: 'builds/candidates/stearman_2026-10.json', pc6: 'builds/candidates/pc6_drafting_2026-11-11.json', cub: 'builds/cub_2026-09-20_corrected.json', jodel: 'builds/jodel_2026-09-20_corrected.json', dc3: 'builds/candidates/dc3_2026-10.json' };
for (const k in P) try {
  const d = C.buildGen(J.loadBuild(P[k]).spec), def = Object.assign({}, d, { params: Object.assign({}, d.params, { damage: true }) }), sim = C.makeSim(def, C.makeWorld()); sim.reset(0);
  const F = sim.damageCaps(), PH = F.PHY, nm = i => d.nodes[i].tag || d.nodes[i].name || '#' + i, t0 = Date.now(), K = C.genCertify(def, {});
  const V = new Set(d.nodes.map((n, i) => i).filter(i => /^(VF|VR|VX|FIN)/.test(nm(i)))), fin = d.strips.filter(s => s.kind === 'fin').reduce((s, q) => s + q.area, 0);
  const rows = sim.beams.map((b, n) => ({ b, n })).filter(({ b }) => V.has(b.a) !== V.has(b.b)).map(({ b, n }) => ({ n, w: nm(b.a) + '-' + nm(b.b), z: [d.nodes[b.a].p[2], d.nodes[b.b].p[2]].map(x => r(x, 3)), mat: b.mat, A: b.A * 1e6, seam: b.seam || '-', Ft: K.Ft[n], Fc: K.Fc[n], fu: PH[n * 4 + 1], fc: PH[n * 4 + 2] }));
  for (const q of rows) { q.t = 1.5 * q.Ft / q.fu; q.c = 1.5 * q.Fc / q.fc; q.x = Math.max(q.t, q.c); } rows.sort((a, b) => b.x - a.x);
  console.log('\n## ' + k + ': ' + r(d.nodes.reduce((s, n) => s + n.m, 0), 0) + ' kg, fin + rudder ' + r(fin) + ' m2, ' + rows.length + ' root members, certificate in ' + r((Date.now() - t0) / 1000, 0) + ' s, limit ' + K.limit + ' g, speeds m/s ' + JSON.stringify(K.speeds));
  console.log('   over 1.00 = the certificate asks more (at 1.5 x limit) than the member holds: ' + rows.filter(q => q.x > 1).length + ' of ' + rows.length);
  for (const q of rows) console.log('   ' + (q.n + ' ' + q.w).padEnd(16) + ' z ' + q.z.join(' / ') + ' | ' + q.mat + ' ' + r(q.A, 1) + ' mm2, joint ' + q.seam + ' | pull asked ' + r(1.5 * q.Ft, 0) + ' holds ' + r(q.fu, 0) + ' N = ' + r(q.t) + ' (' + K.names[K.byT[q.n]] + '; rudder at V_A ' + ['rudRA', 'rudLA'].map(c => r(1.5 * (K.cases[c] || { t: [] }).t[q.n], 0)).join(' / ') + ') | push asked ' + r(1.5 * q.Fc, 0) + ' holds ' + r(q.fc, 0) + ' N = ' + r(q.c) + ' (' + K.names[K.byC[q.n]] + ')');
} catch (e) { console.log('## ' + k + ' FAILED ' + String(e.stack || e).slice(0, 400)); }
console.log('done');

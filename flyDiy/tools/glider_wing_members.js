// GLIDERS (WS-524) the wing's members and mass, for * Planes' unidirectional spar-cap material row: the first wing plane's
// members (61_gen_frame cls 'wing', plane 0) split as spanwise caps (|dz| >= GEN_RULES.sparCap.spanwise x L) and the rest
// (the chordwise bonds, webs, ribs and drag diagonals), each with its section A, length, material and A L rho; then the
// build's ledger by section (the plaque's mass) - at each wgSparCap value asked, and the difference.
// node tools/glider_wing_members.js [ls4|archae] [--caps=1,2] [--list=40]
'use strict';
const path = require('path'), fs = require('fs');
const ROOT = path.join(__dirname, '..'), T = __dirname;
const C = require(path.join(T, 'flight_core.js')), LB = require(path.join(T, '_load_build.js'));
const arg = k => { const a = process.argv.find(x => x.startsWith('--' + k + '=')); return a ? a.split('=')[1] : null; };
const plane = process.argv.slice(2).find(a => !a.startsWith('--')) || 'ls4';
const FILES = { ls4: 'builds/candidates/ls4_2026-11.json', archae: 'builds/archaeopteryx_2026-11-10.json' };
const CAPS = (arg('caps') || '1,2').split(',').map(Number), LIST = +(arg('list') || 40);
const RULE = (C.GEN_RULES && C.GEN_RULES.sparCap) || { spanwise: 0.7 };
const rhoOf = k => { const M = k && C.GEN_MATERIALS && C.GEN_MATERIALS[k]; return M && M.phys && M.phys.rho > 0 ? M.phys.rho : null; };
const runs = [];
for (const cap of CAPS) {
  const RAW = JSON.parse(fs.readFileSync(path.join(ROOT, FILES[plane]), 'utf8')), RS = RAW.spec || RAW;
  RS.cage = Object.assign({}, RS.cage, { wgSparCap: cap });
  const lb = LB.loadBuild(RAW), def = C.buildGen(C.genMigrateSpec(lb.spec));
  const N = def.nodes, rows = { caps: [], other: [] };
  (def.beams || []).forEach((b, i) => {
    if (b.cls !== 'wing' || (N[b.a] && N[b.a].plane > 0)) return;
    const pa = N[b.a].p, pb = N[b.b].p, L = Math.hypot(pb[0] - pa[0], pb[1] - pa[1], pb[2] - pa[2]), rho = rhoOf(b.mat);
    const r = { i, a: N[b.a].tag || b.a, b: N[b.b].tag || b.b, z: 0.5 * (pa[2] + pb[2]), L, A: b.A || 0, mat: b.mat, kg: rho && b.A ? b.A * L * rho : null };
    (Math.abs(pb[2] - pa[2]) >= (RULE.spanwise || 0.7) * L ? rows.caps : rows.other).push(r);
  });
  const sum = (a, k) => a.reduce((s, r) => s + (r[k] || 0), 0);
  const led = def.parts && def.parts.ledger ? def.parts.ledger : {};
  const tot = Object.values(led).reduce((s, e) => s + (e.payload ? 0 : e.mass || 0), 0), all = Object.values(led).reduce((s, e) => s + (e.mass || 0), 0);
  console.log('\n== ' + plane + ' wgSparCap ' + cap + ': wing.sparCap ' + JSON.stringify(((lb.spec.wings || [])[0] || {}).sparCap ?? null) + ', ledger empty ' + tot.toFixed(1) + ' kg, with payload ' + all.toFixed(1) + ' kg');
  console.log('  WING MEMBERS (plane 0): spanwise caps ' + rows.caps.length + ' (A L rho ' + sum(rows.caps, 'kg').toFixed(2) + ' kg), other ' + rows.other.length + ' (' + sum(rows.other, 'kg').toFixed(2) + ' kg); materials ' + [...new Set(rows.caps.concat(rows.other).map(r => r.mat))].join(' '));
  console.log('  LEDGER ' + Object.entries(led).sort((p, q) => (q[1].mass || 0) - (p[1].mass || 0)).map(([k, e]) => k + ' ' + (e.mass || 0).toFixed(1) + (e.payload ? '(pay)' : '')).join(', '));
  const top = rows.caps.slice().sort((p, q) => Math.abs(p.z) - Math.abs(q.z));
  console.log('  CAPS root -> tip (first ' + LIST + '): i a-b z L A(mm2) mat kg');
  for (const r of top.slice(0, LIST)) console.log('   ' + r.i + ' ' + r.a + '-' + r.b + ' z ' + r.z.toFixed(2) + ' L ' + r.L.toFixed(3) + ' A ' + (r.A * 1e6).toFixed(1) + ' ' + r.mat + ' ' + (r.kg == null ? '?' : r.kg.toFixed(3)));
  runs.push({ cap, led, tot, caps: sum(rows.caps, 'kg'), other: sum(rows.other, 'kg') });
}
if (runs.length > 1) {
  const a = runs[0], b = runs[runs.length - 1];
  console.log('\n== DIFF wgSparCap ' + a.cap + ' -> ' + b.cap + ': empty ' + a.tot.toFixed(1) + ' -> ' + b.tot.toFixed(1) + ' kg (' + (b.tot - a.tot).toFixed(1) + '); caps A L rho ' + a.caps.toFixed(2) + ' -> ' + b.caps.toFixed(2) + ', other ' + a.other.toFixed(2) + ' -> ' + b.other.toFixed(2));
  const ks = new Set([...Object.keys(a.led), ...Object.keys(b.led)]);
  console.log('  LEDGER DIFF ' + [...ks].map(k => [k, ((b.led[k] || {}).mass || 0) - ((a.led[k] || {}).mass || 0)]).filter(([, d]) => Math.abs(d) > 0.05).map(([k, d]) => k + ' ' + (d > 0 ? '+' : '') + d.toFixed(1)).join(', '));
}

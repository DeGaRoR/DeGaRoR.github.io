#!/usr/bin/env node
// _dryhull_check.js — GATE DRYHULL (WS-181, * World · water, 6 Dec 2026): NO WATER INSIDE A FLYING BOAT.
//
// A flying boat's cabin floor sits under its waterline, so the water plane (a transparent pass, nearer the eye than
// the floor) drew inside the boat. water.js now drops a water point inside the hull (setHullMask: the hydro's own
// station table and tetra, wDryIn in the shader, hullMaskAt its CPU twin on the same packed numbers). On the Super
// Petrel V4.2 (builds/candidates, an amphibian on a measured hull) through the game's own frame builder:
//   1. INSIDE   the cabin's water is dropped: stations 15-85 % of the hull, the topsides' mid height, on the centreline
//               and at 0.8 of the half-width
//   2. OUTSIDE  the sea beside the hull is kept: 3 cm past the drawn half-width (the raw table's), 3 cm under the keel,
//               3 cm over the gunwale, 5 cm past the bow and the stern - the mask never opens a hole in the sea
//   3. COVER    the waterline footprint at 0.25 m over the step keel (the boat at rest): >= 85 % of it dropped
//   4. MOVED    the same verdicts after the nodes are heeled 20 deg, pitched 10, turned 37 and carried 12 km (the
//               tetra's affine map, as the hydro flies the hull)
//   5. OFF      a null table clears it; an owner that stops calling is dropped after a second (frame())
//   6. RULES    the shader declares the uniforms at DRY_N and discards on wDryIn(vWP); app.js feeds the flown hull
//
//   node tools/_dryhull_check.js [--verbose]   -> "GATE DRYHULL: PASS|FAIL", exit 1 on FAIL
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const VERB = process.argv.includes('--verbose');
let fails = 0;
const verdict = (ok, line) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + line); };
const f = (v, n = 3) => (typeof v === 'number' && Number.isFinite(v)) ? v.toFixed(n) : String(v);

const C = require('./flight_core.js');
const W = require('../src/viewer/water.js');

const card = JSON.parse(fs.readFileSync(path.join(ROOT, 'builds', 'candidates', 'superpetrel_V4_2.json'), 'utf8'));
const def = C.buildGen(C.genMigrateSpec(JSON.parse(JSON.stringify(card.spec || card))));
const rec = (def.parts.floats || []).find(r => r.hull);
verdict(!!(rec && rec.P && rec.P.table && rec.tetra && rec.tetraLocal), `the Super Petrel V4.2 has its hull record (table ${rec ? rec.P.table.F.length + ' + ' + rec.P.table.A.length : 0} rows, tetra ${rec ? rec.tetra : '-'})`);
if (!rec) { console.log('GATE DRYHULL: FAIL'); process.exit(1); }
const T = rec.tetra, Q = rec.tetraLocal, rows = [...rec.P.table.F, ...rec.P.table.A].sort((a, b) => a.x - b.x);
const p0 = new Float64Array(def.nodes.length * 3);
def.nodes.forEach((n, i) => { p0[i * 3] = n.p[0]; p0[i * 3 + 1] = n.p[1]; p0[i * 3 + 2] = n.p[2]; });

// the raw drawn section at x (the table's own rows, straight between them) - the reference the mask must not pass
function raw(x) {
  const R = x <= 0 ? rec.P.table.F.slice().sort((a, b) => a.x - b.x) : rec.P.table.A.slice().sort((a, b) => a.x - b.x);
  let i = 0; const n = R.length;
  if (x <= R[0].x) i = 0; else if (x >= R[n - 1].x) i = n - 2; else while (i + 2 < n && x > R[i + 1].x) i++;
  const a = R[i], c = R[i + 1], t = Math.max(0, Math.min(1, (x - a.x) / (c.x - a.x || 1))), L = k => a[k] + (c[k] - a[k]) * t;
  return { yk: L('yk'), yc: L('yc'), yd: L('yd'), b: L('b'), bd: L('bd') };
}
const hwRaw = (s, y) => y < s.yc ? s.b * (y - s.yk) / Math.max(s.yc - s.yk, 1e-4) : s.b + (s.bd - s.b) * (y - s.yc) / Math.max(s.yd - s.yc, 1e-4);
// hull frame -> world, independent of water.js: the tetra's barycentric weights of the local point, applied to the nodes
function solve4(A, b) {   // Gaussian elimination, 4 x 4
  const M = A.map((r, i) => [...r, b[i]]);
  for (let c = 0; c < 4; c++) {
    let pv = c; for (let r = c + 1; r < 4; r++) if (Math.abs(M[r][c]) > Math.abs(M[pv][c])) pv = r;
    [M[c], M[pv]] = [M[pv], M[c]];
    for (let r = 0; r < 4; r++) if (r !== c) { const k = M[r][c] / M[c][c]; for (let j = c; j < 5; j++) M[r][j] -= k * M[c][j]; }
  }
  return M.map((r, i) => r[4] / r[i]);
}
const toWorld = (p, L) => {
  const lam = solve4([[Q[0][0], Q[1][0], Q[2][0], Q[3][0]], [Q[0][1], Q[1][1], Q[2][1], Q[3][1]], [Q[0][2], Q[1][2], Q[2][2], Q[3][2]], [1, 1, 1, 1]], [L[0], L[1], L[2], 1]);
  const o = [0, 0, 0]; for (let k = 0; k < 4; k++) for (let j = 0; j < 3; j++) o[j] += lam[k] * p[T[k] * 3 + j];
  return o;
};
const x0 = rows[0].x, x1 = rows[rows.length - 1].x, Lh = x1 - x0;
console.log(`   the hull: ${f(Lh, 2)} m, stations ${f(x0, 2)} .. ${f(x1, 2)} m (aft of the step), beam ${f(2 * Math.max(...rows.map(r => r.b)), 2)} m, gunwale ${f(Math.max(...rows.map(r => r.yd)), 2)} m over the step keel; inset ${W.dry.inset} m, ${W.DRY_N} stations`);

function suite(p, tag) {
  const okSet = W.setHullMask('craft', rec.P.table, T, Q, p);
  verdict(okSet && W.dry.on, `${tag}: setHullMask took the hull`);
  const at = L => { const w = toWorld(p, L); return W.hullMaskAt(w[0], w[1], w[2]); };
  // 1. INSIDE
  let nIn = 0, missIn = [];
  for (let k = 0; k <= 14; k++) {
    const x = x0 + Lh * (0.15 + 0.7 * k / 14), s = raw(x), y = 0.5 * (s.yc + s.yd), hw = hwRaw(s, y);
    for (const z of [0, 0.8 * hw, -0.8 * hw]) { nIn++; if (!at([x, y, z])) missIn.push(`x ${f(x, 2)} y ${f(y, 2)} z ${f(z, 2)}`); }
  }
  verdict(missIn.length === 0, `${tag} INSIDE: ${nIn - missIn.length} of ${nIn} cabin points dropped${missIn.length ? ' - kept: ' + missIn.slice(0, 4).join('; ') : ''}`);
  // 2. OUTSIDE
  let nOut = 0, hitOut = [];
  for (let k = 0; k <= 30; k++) {
    const x = x0 + Lh * k / 30, s = raw(x);
    for (const fy of [0.15, 0.5, 0.85]) {
      const y = s.yk + fy * (s.yd - s.yk), hw = hwRaw(s, y);
      for (const z of [hw + 0.03, -hw - 0.03]) { nOut++; if (at([x, y, z])) hitOut.push(`beside x ${f(x, 2)} y ${f(y, 2)} z ${f(z, 2)}`); }
    }
    for (const y of [s.yk - 0.03, s.yd + 0.03]) { nOut++; if (at([x, y, 0])) hitOut.push(`${y < s.yk ? 'under' : 'over'} x ${f(x, 2)} y ${f(y, 2)}`); }
  }
  for (const x of [x0 - 0.05, x1 + 0.05]) { const s = raw(x); nOut++; if (at([x, 0.5 * (s.yk + s.yd), 0])) hitOut.push(`past the ends x ${f(x, 2)}`); }
  verdict(hitOut.length === 0, `${tag} OUTSIDE: ${nOut - hitOut.length} of ${nOut} sea points kept${hitOut.length ? ' - dropped: ' + hitOut.slice(0, 4).join('; ') : ''}`);
  // 3. COVER at the rest waterline
  const yW = 0.25; let nFoot = 0, nDrop = 0;
  for (let k = 0; k <= 200; k++) {
    const x = x0 + Lh * k / 200, s = raw(x);
    if (!(yW > s.yk && yW < s.yd)) continue;
    const hw = hwRaw(s, yW);
    for (let j = -10; j <= 10; j++) { const z = hw * j / 10.5; nFoot++; if (at([x, yW, z])) nDrop++; }
  }
  const cov = nFoot ? nDrop / nFoot : 0;
  verdict(nFoot > 100 && cov >= 0.85, `${tag} COVER: ${f(100 * cov, 1)} % of the hull's waterline footprint at ${yW} m dropped (${nDrop} of ${nFoot}; >= 85 %)`);
  return cov;
}

console.log('\n1-3. THE BOAT AT REST (the frame builder\'s nodes)');
suite(p0, 'rest');

console.log('\n4. MOVED (heeled 20 deg, pitched 10, turned 37, 12 km off)');
{
  const d = Math.PI / 180, rx = 20 * d, rz = 10 * d, ry = 37 * d;
  const Rx = v => [v[0], v[1] * Math.cos(rx) - v[2] * Math.sin(rx), v[1] * Math.sin(rx) + v[2] * Math.cos(rx)];
  const Rz = v => [v[0] * Math.cos(rz) - v[1] * Math.sin(rz), v[0] * Math.sin(rz) + v[1] * Math.cos(rz), v[2]];
  const Ry = v => [v[0] * Math.cos(ry) + v[2] * Math.sin(ry), v[1], -v[0] * Math.sin(ry) + v[2] * Math.cos(ry)];
  const p1 = new Float64Array(p0.length);
  for (let i = 0; i < def.nodes.length; i++) { const v = Ry(Rz(Rx([p0[i * 3], p0[i * 3 + 1], p0[i * 3 + 2]]))); p1[i * 3] = v[0] + 12000; p1[i * 3 + 1] = v[1] + 0.4; p1[i * 3 + 2] = v[2] - 8000; }
  suite(p1, 'moved');
}

console.log('\n5. OFF');
{
  W.setHullMask('craft', rec.P.table, T, Q, p0);
  const w = toWorld(p0, [-1.0, 0.3, 0]);
  const on = W.hullMaskAt(w[0], w[1], w[2]);
  W.setHullMask('other', null);
  const kept = W.hullMaskAt(w[0], w[1], w[2]);
  W.setHullMask('craft', null);
  const off = W.hullMaskAt(w[0], w[1], w[2]);
  verdict(on && kept && !off, `a null table from another owner leaves it (${kept}), the owner's own clears it (${on} -> ${off})`);
  W.setHullMask('craft', rec.P.table, T, Q, p0);
  W.dry.at -= 2000;
  let threw = null; try { W.frame(1 / 60); } catch (e) { threw = e.message; }
  verdict(!threw && !W.dry.on && !W.hullMaskAt(w[0], w[1], w[2]), `an owner silent for 2 s is dropped by frame()${threw ? ' (threw: ' + threw + ')' : ''}`);
  const flat = new Float64Array(p0.length); // every node on one point: a degenerate tetra is refused, never a NaN mask
  verdict(!W.setHullMask('craft', rec.P.table, T, Q, flat) && !W.dry.on, 'a degenerate tetra (all nodes on one point) is refused');
  W.setHullMask('craft', null);
}

console.log('\n6. RULES');
{
  const ws = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'water.js'), 'utf8');
  const app = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'app.js'), 'utf8');
  const N = W.DRY_N;
  verdict(W.GLSL.frag.includes(`uniform mat4 uWDryM; uniform vec4 uWDryS[${N}]; uniform vec4 uWDryB[${N / 4}]; uniform vec4 uWDryG;`), `the fragment declares the dry hull's uniforms at DRY_N ${N}`);
  verdict(W.GLSL.frag.includes(`if (u < 0.0 || u > ${(N - 1).toFixed(1)}) return false;`) && W.GLSL.frag.includes(`min(floor(u), ${(N - 2).toFixed(1)})`) && W.GLSL.frag.includes(`for (int k = 1; k < ${N - 1}; k++)`), 'the shader\'s station range is DRY_N\'s');
  verdict(ws.includes('if (uWDryG.z > 0.5 && wDryIn(vWP)) discard;'), 'the water pass discards on wDryIn(vWP) (the drawn, displaced point)');
  verdict(/uWDryM: \{ value: new THREE\.Matrix4\(\) \}, uWDryS: \{ value: arr\(16\) \}, uWDryB: \{ value: arr\(4\) \}/.test(ws) && N === 16, 'the uniforms are made at DRY_N');
  verdict(app.includes("WATER.setHullMask('craft', recD.P.table, recD.tetra, recD.tetraLocal, sim.p)") && app.includes("WATER.setHullMask('craft', null)"), 'app.js feeds the flown hull every frame and clears it when there is none');
}

console.log(`\nGATE DRYHULL: ${fails ? 'FAIL' : 'PASS'}`);
process.exit(fails ? 1 : 0);

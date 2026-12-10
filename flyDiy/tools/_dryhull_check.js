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
//               3 cm over the gunwale, 5 cm past the bow and the stern
//   3. COVER    the waterline footprint at 0.25 m over the step keel (the boat at rest): >= 85 % of it dropped
//   4. MOVED    the same verdicts after the nodes are heeled 20 deg, pitched 10, turned 37 and carried 12 km (the
//               tetra's affine map, as the hydro flies the hull)
//   5. OFF      a null table clears it; an owner that stops calling is dropped after a second (frame())
//   6. SKIN     (WS-181 (b), 10 Dec) the DRAWN hull - the cage's own sheet (_scene_headless), cut across every 4 cm - is the
//               reference, not the table: no water point outside the drawn skin by more than 5 mm is dropped. Rows 1-3 read
//               the mask's own table, so they could not see that its straight V passed the fluted bottom by 29 cm (the
//               backdrop beside the nose wheel). Its control: the same cut with that V put back must fail
//   7. CABIN    (WS-181 (b), 10 Dec) on real waterplanes - heel -6 / 0 / 6 deg, trim -6 .. 6, every depth - seen by the pilot's
//               eye: no film of water left over the drawn bottom in the cabin (<= 40 cm2; the belly is the floor beside the
//               boards). Row 6 alone passed a shape that left a patch in the footwell at 6 deg of heel (the GPU stills of
//               10 Dec, ebfa98799). And on the same planes, from outside, no hole in the sea over 40 cm2. Its control: the
//               outside eye's margin read in the cabin must show the film
//   8. PLAIN V  the same hull with its ridges taken out of the table keeps the straight V keel -> chine
//   9. RULES    the shader declares the uniforms at DRY_N and discards on wDryIn(vWP); app.js feeds the flown hull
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

console.log('\n6. THE DRAWN SKIN');
{
  const spec = card.spec || card, SH = require('./_scene_headless.js'), S = SH.sceneBuild(spec, { garage: spec }), sh = S.built.sheet, FS = S.FS;
  const SKIP = /tube|cloth|dash|bulkhead|fire|shoulder|toele|plywood|floorBoard|seat/i, tri = [];   // (the cabin's insides and the tail boom are not the hull's skin)
  for (const q of sh.F) if (!SKIP.test(q.m)) for (let t = 1; t + 1 < q.v.length; t++) tri.push([q.v[0], q.v[t], q.v[t + 1]].map(i => sh.V[i].map(v => v * FS)));
  const cut = zc => { const seg = [];   // the sheet across at cage z = zc: [|across|, y] pairs
    for (const t of tri) { const c = []; for (let e = 0; e < 3; e++) { const a = t[e], b = t[(e + 1) % 3], da = a[2] - zc, db = b[2] - zc; if ((da < 0) === (db < 0)) continue; const u = da / (da - db); c.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]); }
      if (c.length === 2) seg.push([c[0][0], c[0][1], c[1][0], c[1][1]]); } return seg; };
  const bottomAt = (seg, z) => { let m = Infinity; for (const [a, ya, b, yb] of seg) if ((a - z) * (b - z) <= 0 && a !== b) m = Math.min(m, ya + (yb - ya) * (z - a) / (b - a)); return m; };
  const wideAt = (seg, y) => { let m = -1; for (const [a, ya, b, yb] of seg) if ((ya - y) * (yb - y) <= 0 && ya !== yb) m = Math.max(m, Math.abs(a + (b - a) * (y - ya) / (yb - ya))); return m; };
  // the cage -> the water frame: z_cage = z0 - x, y_cage = y + y0, fitted on the keel (the table's yk against the sheet's lowest centreline point)
  const keel = new Map(), K = z => { const k = Math.round(z * 100); if (!keel.has(k)) keel.set(k, bottomAt(cut(k / 100 + 1e-5), 0.004)); return keel.get(k); };
  const inner = rows.slice(1, -1); let best = null;
  for (let z0 = 0.2; z0 <= 1.8; z0 += 0.005) {
    const d = inner.map(r => { const z = z0 - r.x, k = Math.floor(z * 100), t = z * 100 - k; return K(k / 100) * (1 - t) + K((k + 1) / 100) * t - r.yk; });
    if (!d.every(Number.isFinite)) continue;
    const y0 = d.reduce((a, b) => a + b, 0) / d.length, rms = Math.sqrt(d.reduce((a, b) => a + (b - y0) ** 2, 0) / d.length);
    if (!best || rms < best.rms) best = { z0, y0, rms };
  }
  verdict(!!best && best.rms < 0.006, `the drawn sheet registers on the table's keel (${tri.length} triangles, z0 ${best ? f(best.z0) : '-'}, y0 ${best ? f(best.y0) : '-'}, rms ${best ? f(best.rms * 1000, 1) : '-'} mm < 6)`);
  if (best) {
    const TOL = 0.005, pts = [];
    for (let x = x0 + 0.02; x <= x1 - 0.005; x += 0.04) {
      const seg = cut(best.z0 - x + 1e-5).map(q => [q[0], q[1] - best.y0, q[2], q[3] - best.y0]), s = raw(x);
      for (let y = s.yk - 0.04; y < s.yd; y += 0.01) { const w = wideAt(seg, y); for (let z = 0.003; z < 0.66; z += 0.015) {
        const yb = bottomAt(seg, z), under = Number.isFinite(yb) ? yb - y : Infinity, beside = z - w, out = Math.max(under, y > s.yc ? beside : -Infinity);
        pts.push([x, y, z, out, out < -0.04]); } }
    }
    const read = () => { let n = 0, worst = null, nIn = 0, dry = 0; for (const [x, y, z, out, deep] of pts) { const w = toWorld(p0, [x, y, z]), m = W.hullMaskAt(w[0], w[1], w[2]);
      if (deep && y < 0.45) { nIn++; if (m) dry++; } if (m && out > TOL) { n++; if (!worst || out > worst[3]) worst = [x, y, z, out]; if (VERB && n < 40) console.log('   dropped outside: x ' + f(x) + ' y ' + f(y) + ' z ' + f(z) + ' by ' + f(out)); } } return { n, worst, in: nIn ? dry / nIn : 0 }; };
    W.setHullMask('craft', rec.P.table, T, Q, p0);
    const now = read();
    verdict(now.n === 0, `no sea outside the drawn skin is dropped (${pts.length} points, over ${TOL * 1000} mm outside: ${now.n}${now.worst ? ', the worst ' + f(now.worst[3] * 1000, 0) + ' mm at x ' + f(now.worst[0], 2) + ' y ' + f(now.worst[1], 2) + ' z ' + f(now.worst[2], 2) : ''})`);
    verdict(now.in >= 0.95, `and the hull is still dry: ${f(100 * now.in, 1)} % of the points 4 cm and more inside the drawn skin dropped (>= 95 %)`);
    const keep = W.dry.R.slice();
    for (let i = 0; i < W.DRY_N; i++) { W.dry.R[i * 2] = 0.5 * W.dry.S[i * 4 + 3]; W.dry.R[i * 2 + 1] = 0.5 * (W.dry.S[i * 4] + W.dry.S[i * 4 + 1]); }
    const old = read(); W.dry.R.set(keep);
    verdict(old.n > 100, `CONTROL: the straight V of hotfix 56 put back drops ${old.n} points of sea outside the skin, the worst by ${old.worst ? f(old.worst[3] * 1000, 0) : 0} mm - this row sees it`);
    verdict(rows.some(r => r.zr == null) && rows.some(r => r.zr != null), 'the table keeps its bow rows without a ridge (the mask fills them in its own copy, the hydro\'s table is untouched)');

    console.log('\n7. THE CABIN ON REAL WATERPLANES');
    {
      const D = Math.PI / 180, XS = [], ZS = [], EYE = toWorld(p0, [-1.0, 0.8, 0.25]);
      for (let x = x0 + 0.03; x < x1 - 0.02; x += 0.02) XS.push(x);
      for (let z = -0.6399; z < 0.65; z += 0.02) ZS.push(z);
      const SEC = XS.map(x => { const seg = cut(best.z0 - x + 1e-5).map(q => [q[0], q[1] - best.y0, q[2], q[3] - best.y0]); return { seg, b: ZS.map(z => bottomAt(seg, Math.abs(z))) }; });
      const planes = (eyeIn, heels) => { let film = [0], hole = [0], wet = 0;
        for (const heel of heels) for (const trim of [-6, -3, 0, 3, 6]) for (let h = 0.12; h <= 0.361; h += 0.04) {
          let a = 0, o = 0; const th = Math.tan(heel * D), tt = Math.tan(trim * D);
          for (let i = 0; i < XS.length; i++) for (let j = 0; j < ZS.length; j++) {
            const x = XS[i], z = ZS[j], y = h + th * z + tt * x, b = SEC[i].b[j]; if (y > 0.46) continue;
            const w = toWorld(p0, [x, y, z]);
            if (x > x0 + 0.24 && x < -0.3 && Number.isFinite(b) && y > b + 0.002 && Math.abs(z) < wideAt(SEC[i].seg, y) - 0.035) { wet++; if (!W.hullMaskAt(w[0], w[1], w[2], eyeIn)) a += 4; }
            if ((!Number.isFinite(b) || y < b - 0.001) && W.hullMaskAt(w[0], w[1], w[2])) o += 4;
          }
          if (a > film[0]) film = [a, heel, trim, h]; if (o > hole[0]) hole = [o, heel, trim, h];
        } return { film, hole, wet }; };
      const say = q => q[0] + ' cm2' + (q[0] ? ' at heel ' + q[1] + ' trim ' + q[2] + ' depth ' + f(q[3], 2) : '');
      for (const [tag, heels] of [['heeled 6 deg to one side', [6]], ['heeled 6 deg to the other', [-6]], ['level', [0]]]) {
        const r = planes(EYE, heels);
        verdict(r.wet > 1000 && r.film[0] <= 40, `${tag}: the cabin's bottom is dry to the pilot's eye, the worst film ${say(r.film)} (<= 40; ${r.wet} points)`);
        verdict(r.hole[0] <= 40, `${tag}: no hole in the sea from outside, the worst ${say(r.hole)} (<= 40)`);
      }
      const c = planes(undefined, [6]);
      verdict(c.film[0] > 100, `CONTROL: with the outside eye's margin the cabin shows a film of ${say(c.film)} - this row sees it`);
    }

    console.log('\n8. A PLAIN V (the ridges taken out of the table)');
    {
      const bare = rs => rs.map(r => { const q = Object.assign({}, r); delete q.zr; delete q.yr; return q; }), V = { F: bare(rec.P.table.F), A: bare(rec.P.table.A) };
      W.setHullMask('craft', V, T, Q, p0);
      const S = W.dry.S; let n = 0, out = 0, inn = 0, dry = 0;
      for (let i = 1; i < W.DRY_N - 1; i++) { const x = W.dry.x0 + i / W.dry.idx + 1e-6, yk = S[i * 4], yc = S[i * 4 + 1], b = S[i * 4 + 3];
        for (let z = 0; z < b - 0.03; z += 0.02) for (let y = yk - 0.05; y < yc + 0.1; y += 0.005) { const d = y - (yk + (yc - yk) * z / b), w = toWorld(p0, [x, y, z]), m = W.hullMaskAt(w[0], w[1], w[2]); n++; if (m && d < 0) out++; if (d > 0.02 && y > yk + 0.001) { inn++; if (m) dry++; } } }
      verdict(out === 0 && inn > 100 && dry === inn, `the bottom is the straight V: ${out} of ${n} points under it dropped, ${dry} of ${inn} over it by 20 mm dropped`);
    }
    W.setHullMask('craft', null);
  }
}

console.log('\n9. RULES');
{
  const ws = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'water.js'), 'utf8');
  const app = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'app.js'), 'utf8');
  const N = W.DRY_N;
  verdict(W.GLSL.frag.includes(`uniform mat4 uWDryM; uniform vec4 uWDryS[${N}]; uniform vec4 uWDryB[${N / 4}]; uniform vec4 uWDryR[${N / 2}]; uniform vec4 uWDryG;`), `the fragment declares the dry hull's uniforms at DRY_N ${N}`);
  verdict(W.GLSL.frag.includes(`if (u < 0.0 || u > ${(N - 1).toFixed(1)}) return false;`) && W.GLSL.frag.includes(`min(floor(u), ${(N - 2).toFixed(1)})`) && W.GLSL.frag.includes(`for (int k = 1; k < ${N - 1}; k++)`), 'the shader\'s station range is DRY_N\'s');
  verdict(W.GLSL.frag.includes('return p.y > yb + (aboard ? -1.0 : 0.75) * uWDryG.w;') && ws.includes('return py > yb - rd + (aboard ? -1 : 0.75) * DRY.inset;'), 'the shader and its CPU twin hold the same bottom margins: an inset down for an eye aboard, three quarters of one up from outside');
  verdict(W.GLSL.frag.includes('yb -= 0.12 * max(r.y - s.x - (s.y - r.y) * r.x / max(s.w - r.x, 1.0e-4), 0.0) * max(1.0 - abs(z - r.x) / max(0.3 * r.x, 1.0e-4), 0.0);') && ws.includes('const rd = 0.12 * Math.max(yr - yk - (yc - yr) * zr / Math.max(b - zr, 1e-4), 0) * Math.max(1 - Math.abs(az - zr) / Math.max(0.3 * zr, 1e-4), 0);'), 'and round the ridge alike');
  verdict(W.GLSL.frag.includes('abs(e.z) < uWDryS[8].w && e.y > uWDryS[8].x') && ws.includes('Math.abs(ez) < S[8 * 4 + 3] && ey > S[8 * 4]'), 'and call the same eye aboard');
  verdict(ws.includes('if (uWDryG.z > 0.5 && wDryIn(vWP)) discard;'), 'the water pass discards on wDryIn(vWP) (the drawn, displaced point)');
  verdict(/uWDryM: \{ value: new THREE\.Matrix4\(\) \}, uWDryS: \{ value: arr\(16\) \}, uWDryB: \{ value: arr\(4\) \}, uWDryR: \{ value: arr\(8\) \}/.test(ws) && N === 16, 'the uniforms are made at DRY_N');
  verdict(app.includes("WATER.setHullMask('craft', recD.P.table, recD.tetra, recD.tetraLocal, sim.p)") && app.includes("WATER.setHullMask('craft', null)"), 'app.js feeds the flown hull every frame and clears it when there is none');
}

console.log(`\nGATE DRYHULL: ${fails ? 'FAIL' : 'PASS'}`);
process.exit(fails ? 1 : 0);

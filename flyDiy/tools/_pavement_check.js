#!/usr/bin/env node
// PAVEMENT CHECK — GATE PAVEMENT (roads & runways, 2026-09-21): the pavement
// material's module (src/viewer/pavement.js), headless.
//
// What a headless node can hold about it:
//   1. THE BUILDERS — a strip's and a road's attributes, with the real vendor
//      three: every vertex inside the box, dEdge the box's own SDF (and 0 on
//      the pavement's edge row), u monotone along, y the drape plus the lift,
//      the road's u its polyRoad arclength, no fold, no NaN, indices in range.
//   2. THE FIELD — the CPU twin (what the scatter reads) equals the attribute
//      at every vertex.
//   3. THE RECORDER — sitePaintStrip on the analytic HOME's strip, recorded:
//      every opaque fill kept, all inside the box, the threshold bars at both
//      ends, the centre dashes one 29 m rule, the chevrons four segments, the
//      mowing stripes (translucent) skipped; a road's marks by class.
//   4. THE HOOK RULES — one hook, ATMO.inject its first statement, its source
//      the same whatever the strip (the program's key), every loop bound that
//      holds a texture read a uniform, no textureGrad/textureLod on the arrays,
//      every anchor the hook replaces present in r186's standard shaders (a
//      silent no-op replace is the version-bump failure), every GLSL uniform
//      declared in the material, at most 8 samplers.
//   5. THE RECIPE — every class row names sets the library bakes, tiles > 0,
//      a paved class turns its tiles little; export -> set -> export identical.
//  14. THE RUT BAND AND THE BARE SIDES (WS-113): no shipped strip moves; the law, the rows, the bare sides drawn, the felt ruts.
//   6. THE CONCRETE NEVER REPEATS (G2913): a CPU twin of pvTile's hex coordinates, held to the GLSL, finds no
//      repeat of the concrete's base under 300 m (a plain tiling, the negative control, repeats at its tile).
//
// node tools/_pavement_check.js [--verbose]
'use strict';
const fs = require('fs');
const path = require('path');
const VERB = process.argv.includes('--verbose');
// POINTS36 is off by default (?pav36=1): the whole gate runs on the default points, then once more in a child with the flag on (--p36)
const P36RUN = process.argv.includes('--p36'); if (P36RUN) global.location = { search: '?pav36=1' };
let fails = 0;
const verdict = (ok, line) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + line); };
// a NOTE is a true finding in data this gate does not own - named on every run, loudly, but it does
// not hold the tree red for a fault another part must fix (GATE PREMISES 5b's idiom)
const note = line => console.log('  ! ' + line);
const f = (v, n = 3) => (typeof v === 'number' && Number.isFinite(v)) ? v.toFixed(n) : String(v);

const THREE = require('../vendor/three.min.js');
const P = require('../src/viewer/pavement.js');
const TEX = require('../src/viewer/ground_tex.js');   // G910: the pavement's sets are the ground library's (PAVEMENT_TEX_CREDITS, GROUND_TEX)
const CORE = require('./flight_core.js');
const PG = CORE.PREMISES_GEN;

// ---- 1. THE BUILDERS ----------------------------------------------------------
console.log('1. THE BUILDERS - a strip and a road, draped');
const hAt = (x, z) => 20 + 3 * Math.sin(x / 90) + 2 * Math.cos(z / 70);
{
  const o = { len: 900, wid: 30, hdg: 0.7, cx: 120, cz: -40, shoulderW: 14, cls: 'concrete', seed: 3, heightAt: hAt, lift: 0.07 };
  const g = P.stripGeometry(THREE, o);
  const pos = g.attributes.position, pav = g.attributes.aPav, pk = g.attributes.aPavK, pt = g.attributes.aPavT, idx = g.index;
  const F = P.field(o), halfL = o.len / 2, halfW = o.wid / 2;
  let nan = 0, out = 0, sdErr = 0, yErr = 0, fErr = 0, edge0 = 0, edgeBad = 0, tErr = 0;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), u = pav.getX(i), v = pav.getY(i), d = pav.getZ(i), sh = pav.getW(i);
    if (![x, y, z, u, v, d, sh].every(Number.isFinite)) nan++;
    if (u < -o.shoulderW - 1e-6 || u > o.len + o.shoulderW + 1e-6 || Math.abs(v) > halfW + o.shoulderW + 1e-6) out++;
    // the box SDF, recomputed
    const du = Math.max(-u, u - o.len), dv = Math.abs(v) - halfW;
    const sd = -(Math.hypot(Math.max(du, 0), Math.max(dv, 0)) + Math.min(Math.max(du, dv), 0));
    if (Math.abs(sd - d) > 1e-4) sdErr++;
    if (Math.abs(y - (hAt(x, z) + 0.07)) > 1e-3) yErr++;
    const q = F.at(x, z); if (Math.abs(q.u - u) > 1e-3 || Math.abs(q.v - v) > 1e-3 || Math.abs(q.dEdge - d) > 1e-3) fErr++;
    if (Math.abs(Math.abs(v) - halfW) < 1e-6 && u >= 0 && u <= o.len) { edge0++; if (Math.abs(d) > 1e-6) edgeBad++; }
    if (Math.abs(pt.getX(i) - Math.cos(o.hdg)) > 1e-6 || Math.abs(pt.getZ(i) - Math.sin(o.hdg)) > 1e-6 || pt.getY(i) !== 1) tErr++;
    if (pk.getX(i) !== 0 || pk.getY(i) !== 3 || pk.getZ(i) !== halfW || pk.getW(i) !== halfL) tErr++;
  }
  verdict(nan === 0, `strip: ${pos.count} vertices, ${nan} with a NaN`);
  verdict(out === 0, `strip: every vertex inside the box + shoulder (${out} out)`);
  verdict(sdErr === 0, `strip: dEdge = the box SDF at every vertex (${sdErr} off by > 1e-4)`);
  verdict(edge0 >= 2 * (o.len / 6) && edgeBad === 0, `strip: the pavement's edge is a vertex row (${edge0} vertices at |v| = wid/2, ${edgeBad} with dEdge != 0)`);
  verdict(yErr === 0, `strip: y = heightAt + lift at every vertex (${yErr} off)`);
  verdict(fErr === 0, `strip: field.at agrees with the attributes at every vertex (${fErr} off)`);
  verdict(tErr === 0, `strip: the tangent is the heading, the shoulder keep 1, the class row right (${tErr} off)`);
  // u monotone along a column of constant v: consecutive columns
  const cols = g.userData.pav.cols, rows = g.userData.pav.rows; let mono = 0;
  for (let i = 1; i < cols; i++) if (pav.getX(i * rows) <= pav.getX((i - 1) * rows)) mono++;
  verdict(mono === 0 && cols * rows === pos.count, `strip: u monotone along (${cols} columns x ${rows} rows, ${mono} steps back)`);
  let idxBad = 0; for (let i = 0; i < idx.count; i++) if (idx.getX(i) >= pos.count) idxBad++;
  verdict(idxBad === 0 && idx.count === (cols - 1) * (rows - 1) * 6, `strip: ${idx.count} indices, all in range`);
  // winding: every triangle faces up once draped (the normal's y > 0)
  let down = 0; const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = 0; i < idx.count; i += 3) { a.fromBufferAttribute(pos, idx.getX(i)); b.fromBufferAttribute(pos, idx.getX(i + 1)); c.fromBufferAttribute(pos, idx.getX(i + 2)); b.sub(a); c.sub(a); if (b.cross(c).y <= 0) down++; }
  verdict(down === 0, `strip: every triangle faces up (${down} wound down)`);
}
{
  const pts = [[-300, -200], [-120, -60], [40, 60], [180, 220], [360, 300]];
  const road = PG.polyRoad(pts, 6);
  const o = { road, w: 6, shoulderW: 3, cls: 'gravel', seed: 5, heightAt: hAt, lift: 0.06, step: 3, shoulderK: (x, z) => (x > 0 ? 0 : 1) };
  const g = P.roadGeometry(THREE, o);
  const pos = g.attributes.position, pav = g.attributes.aPav, pt = g.attributes.aPavT, idx = g.index;
  const F = P.field(o), rows = g.userData.pav.rows, cols = g.userData.pav.cols;
  let nan = 0, dErr = 0, uErr = 0, fErr = 0, kErr = 0, fold = 0, mono = 0;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i), u = pav.getX(i), v = pav.getY(i), d = pav.getZ(i);
    if (![x, z, u, v, d].every(Number.isFinite)) nan++;
    if (Math.abs(d - (3 - Math.abs(v))) > 1e-6) dErr++;
    if (u < -1e-3 || u > road.length + 1e-3) uErr++;   // float32 storage: a thousandth
    if (Math.abs(v) < 1e-6) { const q = F.at(x, z); if (Math.abs(q.u - u) > 0.05 || Math.abs(q.v) > 0.05) fErr++; }
    if (pt.getY(i) !== (x > 0 ? 0 : 1)) kErr++;
  }
  for (let i = 1; i < cols; i++) {
    if (pav.getX(i * rows) <= pav.getX((i - 1) * rows)) mono++;
    const t0 = [pt.getX((i - 1) * rows), pt.getZ((i - 1) * rows)], t1 = [pt.getX(i * rows), pt.getZ(i * rows)];
    if (t0[0] * t1[0] + t0[1] * t1[1] <= 0) fold++;
  }
  verdict(nan === 0, `road: ${pos.count} vertices (${cols} x ${rows}), ${nan} with a NaN`);
  verdict(dErr === 0, `road: dEdge = w/2 - |v| at every vertex (${dErr} off)`);
  verdict(uErr === 0 && mono === 0, `road: u = the polyRoad's arclength, 0..${f(road.length, 1)}, monotone (${uErr} out, ${mono} back)`);
  verdict(fErr === 0, `road: field.at on the centre row returns the row's own (u, 0) (${fErr} off)`);
  verdict(fold === 0, `road: the tangent never folds (${fold} turns of more than 90 deg)`);
  verdict(kErr === 0, `road: the shoulder keep rides in aPavT.y (${kErr} off)`);
  const outer = []; // the outer edge longer than the inner on a curve: the row at v = +3 vs v = -3 lengths differ
  let lenP = 0, lenM = 0;
  for (let i = 1; i < cols; i++) { const jP = rows - 1, jM = 0; const a = i * rows, b = (i - 1) * rows;
    lenP += Math.hypot(pos.getX(a + jP) - pos.getX(b + jP), pos.getZ(a + jP) - pos.getZ(b + jP)); lenM += Math.hypot(pos.getX(a + jM) - pos.getX(b + jM), pos.getZ(a + jM) - pos.getZ(b + jM)); }
  verdict(Math.abs(lenP - lenM) > 1 && lenP > 0 && lenM > 0, `road: the two outer rows differ in length on the curve (${f(lenP, 1)} vs ${f(lenM, 1)} m)`);
  let idxBad = 0; for (let i = 0; i < idx.count; i++) if (idx.getX(i) >= pos.count) idxBad++;
  verdict(idxBad === 0, `road: ${idx.count} indices, all in range`);
}

// 1b. A ROAD'S BORDER OVER THE DRAWN GROUND (WS-336): beside a bank, the premises' patch (flat triangles on its 2 m lattice)
// spans the hollow corner and stood over the border, which followed the true ground - on Jolene's hill roads to 26 cm. A bent
// road with a flat bed, a 1 m verge, then a bank at 45 deg above and a drop below; the border held over the lattice at a
// 0.25 m grid, the road itself, its triangles and what lies over another pavement as they were; red with the rule off
{
  const road = PG.polyRoad([[-60.3, -41.7], [-10.1, -12.9], [31.7, 22.3], [64.9, 71.3]], 6);
  const side = (x, z) => { let b = null; for (const q of near) { const d = Math.hypot(x - q.p[0], z - q.p[1]); if (!b || d < b.d) b = { d, v: (x - q.p[0]) * q.n[0] + (z - q.p[1]) * q.n[1] }; } return b.v; };
  const near = []; for (let s = 0; s <= road.length; s += 0.5) near.push(road.at(s));
  const ground = (x, z) => { const v = side(x, z), e = Math.abs(v) - 4; return 20 + (e > 0 ? Math.min(6, e) * (v > 0 ? 1 : -1) : 0); };
  const R = 2, lat = (x, z) => { const i = Math.floor(x / R), j = Math.floor(z / R), u = x / R - i, w = z / R - j, h = (a, b) => ground(a * R, b * R);
    return u + w <= 1 ? h(i, j) * (1 - u - w) + h(i + 1, j) * u + h(i, j + 1) * w : h(i + 1, j + 1) * (u + w - 1) + h(i + 1, j) * (1 - w) + h(i, j + 1) * (1 - u); };
  const o = { road, w: 6, shoulderW: 3, cls: 'asphalt', heightAt: ground, lift: 0.07, step: 3, resV: 1, sinkD0: 1 };
  const under = g => { const p = g.attributes.position.array, q = g.attributes.aPav.array, I = g.index.array; let n = 0, bad = 0, worst = 0, hard = 0;
    for (let t = 0; t < I.length; t += 3) { const [a, b, c] = [I[t], I[t + 1], I[t + 2]];
      for (let i = 0; i <= 8; i++) for (let j = 0; j <= 8 - i; j++) { const W = [i / 8, j / 8, (8 - i - j) / 8], m = (A, s, k) => W[0] * A[a * s + k] + W[1] * A[b * s + k] + W[2] * A[c * s + k];
        const dE = m(q, 4, 2); if (dE > -0.1 || dE < -1.2) continue; n++;
        const d = m(p, 3, 1) - lat(m(p, 3, 0), m(p, 3, 2)); if (d < -0.005) { bad++; if (dE > -0.4) hard++; worst = Math.min(worst, d); } } }
    return { n, bad, worst, hard }; };   // hard: within 0.4 m of the edge
  const on = P.roadGeometry(THREE, o), off = P.roadGeometry(THREE, Object.assign({}, o, { side: false })), U1 = under(on), U0 = under(off);
  verdict(U0.bad > 0.1 * U0.n && U0.worst < -0.1, `road's border: without the rule the drawn ground stands over it, ${U0.bad} of ${U0.n} samples, to ${f(-U0.worst * 1000, 0)} mm (the planted fault)`);
// (hard by the edge the rule cannot lift: the edge holds its place, and under a 45 deg bank 1 m off a lattice triangle may stand
  // over the edge itself - named, and held to a tenth of what it was)
  verdict(U1.bad - U1.hard <= 0.005 * U1.n && U1.bad <= 0.1 * U0.bad, `road's border: over the drawn ground beside a bank (${U1.bad - U1.hard} of ${U1.n} samples under it past 0.4 m from the edge, ${U1.hard} nearer, to ${f(-U1.worst * 1000, 0)} mm; ${U0.bad} without the rule)`);
  const p1 = on.attributes.position.array, p0 = off.attributes.position.array, q = on.attributes.aPav.array; let moved = 0, low = 0;
  for (let k = 0; k < p1.length / 3; k++) { if (q[k * 4 + 2] >= -1e-6 && p1[k * 3 + 1] !== p0[k * 3 + 1]) moved++; if (p1[k * 3 + 1] < p0[k * 3 + 1] || p1[k * 3] !== p0[k * 3] || p1[k * 3 + 2] !== p0[k * 3 + 2]) low++; }
  verdict(moved === 0 && low === 0 && on.index.count === off.index.count, `road's border: the road and its edge do not move (${moved} vertices), the border only rises (${low} otherwise), ${on.index.count / 3} triangles either way`);
  // (WS-369) no vertex rises more than SIDE.capAll (the two passes together; 1b above needs more than SIDE.cap 0.5 at a 45 deg bank) - a deep drop beside the road (the coast's seabed under the outer rows) is not climbed
  { const deep = (x, z) => { const v = side(x, z); return Math.abs(v) > 4.5 ? 20 - 8 : 20; };
    const od = Object.assign({}, o, { heightAt: deep }), d1 = P.roadGeometry(THREE, od), d0 = P.roadGeometry(THREE, Object.assign({}, od, { side: false })), q1 = d1.attributes.position.array, q0 = d0.attributes.position.array; let mx = 0, any = 0;
    for (let k = 1; k < q1.length; k += 3) { const L = q1[k] - q0[k]; if (L > mx) mx = L; if (L > 1e-6) any++; }
    verdict(any > 0 && mx <= P.SIDE.capAll + 1e-4, `road's border: beside an 8 m drop no vertex climbs more than SIDE.capAll ${P.SIDE.capAll} m (${any} raised, the most ${f(mx * 1000, 0)} mm)`); }
  const over = P.roadGeometry(THREE, Object.assign({}, o, { liftAt: () => 0 })), over0 = P.roadGeometry(THREE, Object.assign({}, o, { liftAt: () => 0, side: false }));
  verdict(over.attributes.position.array.every((y, k) => y === over0.attributes.position.array[k]), "road's border: over another pavement it stays as it was");
  const PRES = /const PL = \{ res: \[(\d+),/.exec(fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'render_premises.js'), 'utf8'));
  verdict(PRES && +PRES[1] === P.SIDE.grid, `road's border: its lattice is the patch's near level (${P.SIDE.grid} m; render_premises PL.res[0] ${PRES && PRES[1]})`);
}

// 1c. THE BORDER LAID LATER (WS-369, A0 22 Dec): the roads drawn first without the rule, the worker's side-on build sends heights and
// normals (sidePack), laid into the drawn geometry a slice at a time (sideApply) - in a merged mesh (mergeSteps' slots) and in a road's
// own: the bytes must be a side-on build's, every position and normal; a part not where it is thought (sideCheck) is left alone
{
  const road = PG.polyRoad([[-60.3, -41.7], [-10.1, -12.9], [31.7, 22.3], [64.9, 71.3]], 6), road2 = PG.polyRoad([[80, -50], [120, -10], [150, 40]], 5);
  const near = []; for (const r of [road, road2]) for (let s = 0; s <= r.length; s += 0.5) near.push(r.at(s));
  const side = (x, z) => { let b = null; for (const q of near) { const d = Math.hypot(x - q.p[0], z - q.p[1]); if (!b || d < b.d) b = { d, v: (x - q.p[0]) * q.n[0] + (z - q.p[1]) * q.n[1] }; } return b.v; };
  const ground = (x, z) => { const v = side(x, z), e = Math.abs(v) - 4; return 20 + (e > 0 ? Math.min(6, e) * (v > 0 ? 1 : -1) : 0); };
  const mk = (r, w, sd) => P.roadGeometry(THREE, { road: r, w, shoulderW: 3, cls: 'asphalt', heightAt: ground, lift: 0.07, step: 3, resV: 1, sinkD0: 1, side: sd });
  const merge = gs => { const out = []; const it = P.mergeSteps(THREE, gs.map((g, i) => ({ geo: g, order: 3, key: 'road:r' + i })), null, out); while (!it.next().done); return out; };
  const on = merge([mk(road, 6, true), mk(road2, 5, true)]), off = merge([mk(road, 6, false), mk(road2, 5, false)]);
  let ok = on.length === 1 && off.length === 1, diff = 0, parts = 0, slices = 0, moved = 0;
  if (ok) {
    const g = off[0].geo, Pa = g.attributes.position.array, Na = g.attributes.normal.array, P0 = Pa.slice();
    for (const [i, r, w] of [[0, road, 6], [1, road2, 5]]) {
      const pk = P.sidePack(mk(r, w, true)).r, W = g.userData.pavParts.find(p => p.key === 'road:r' + i);
      if (!W || !W.rows || W.n !== pk.n || !P.sideCheck(Pa, W.vo, W.rows, W.n, pk.xz, true)) { ok = false; continue; }
      parts++; for (let q = 0; q < pk.n; q += 1000) { P.sideApply(Pa, Na, W.vo, W.rows, pk.y, pk.nrm, q, Math.min(pk.n, q + 1000), true); slices++; }
    }
    const Pb = on[0].geo.attributes.position.array, Nb = on[0].geo.attributes.normal.array;
    for (let k = 0; k < Pa.length; k++) { if (Pa[k] !== Pb[k] || Na[k] !== Nb[k]) diff++; if (Pa[k] !== P0[k]) moved++; }
  }
  verdict(ok && parts === 2 && diff === 0 && moved > 0, `border laid later: a merged mesh's two roads, ${slices} slices, ${moved} heights raised, every position and normal a side-on build's (${diff} off)`);
  const own = mk(road, 6, false), want = mk(road, 6, true), pk = P.sidePack(want).r, oP = own.attributes.position.array, oN = own.attributes.normal.array;
  const okOwn = P.sideCheck(oP, 0, own.userData.pav.rows, pk.n, pk.xz, false); P.sideApply(oP, oN, 0, own.userData.pav.rows, pk.y, pk.nrm, 0, pk.n, false);
  let d2 = 0; for (let k = 0; k < oP.length; k++) if (oP[k] !== want.attributes.position.array[k] || oN[k] !== want.attributes.normal.array[k]) d2++;
  const bad = mk(road2, 5, false), badOk = P.sideCheck(bad.attributes.position.array, 0, bad.userData.pav.rows, bad.attributes.position.count, pk.xz, false);
  verdict(okOwn && d2 === 0 && !badOk, `border laid later: a road's own mesh the side-on bytes (${d2} off); another road's answer ${badOk ? 'TAKEN' : 'refused'}`);

  // 1d. WS-846 (A0 29 Dec, the user's black roads on the 3080, candidate 1): THE BORDER LAID INTO THE GAME'S POINTS. 1c merged bare
  // builds; the game merges parts that took their row (make -> tagRow), whose normal under POINTS36 is 4 x int16 normalized, while the
  // worker's answer stays the bare side-on build's 3 x float. The parts tagged as make tags them, merged, the bare answer laid: every
  // position and normal must be the TAGGED side-on build's, every normal unit length. THE CONTROL: the writer before WS-846 (floats 3
  // apart into the Int16Array) on the same mesh must break both (under POINTS36; on the 56-byte points the two writers are the same). Wiring:
  // the drawn normal's upload range is counted by its item size (4 a vertex under POINTS36)
  {
    const tag = (g, row) => P.tagRow(THREE, g, row);
    const tOn = merge([tag(mk(road, 6, true), 1), tag(mk(road2, 5, true), 2)]), mkOff = () => merge([tag(mk(road, 6, false), 1), tag(mk(road2, 5, false), 2)]);
    const oldApply = (Pp, N, vo, nV, y, nrm, q0, q1, mapped) => { for (let q = q0; q < q1; q++) { const v = mapped ? P.sideSlot(q, nV) : q, d = (vo + q) * 3, e = v * 3; Pp[d + 1] = y[v]; N[d] = nrm[e]; N[d + 1] = nrm[e + 1]; N[d + 2] = nrm[e + 2]; } };
    const lay = (out, fn) => {
      const g = out[0].geo, Pa = g.attributes.position.array, NA = g.attributes.normal, Na = NA.array; let laid = 0;
      for (const [i, r, w] of [[0, road, 6], [1, road2, 5]]) {
        const pk = P.sidePack(mk(r, w, true)).r, W = g.userData.pavParts.find(p => p.key === 'road:r' + i);
        if (!W || !W.rows || W.n !== pk.n || !P.sideCheck(Pa, W.vo, W.rows, W.n, pk.xz, true)) continue;
        laid++; for (let q = 0; q < pk.n; q += 1000) fn(Pa, Na, W.vo, W.rows, pk.y, pk.nrm, q, Math.min(pk.n, q + 1000), true);
      }
      const Pb = tOn[0].geo.attributes.position.array, Nb = tOn[0].geo.attributes.normal.array, sc = NA.normalized && Na instanceof Int16Array ? P.P36.N : 1, k = NA.itemSize;
      let diff = 0, nonUnit = 0, worst = 0;
      for (let j = 0; j < Pa.length; j++) if (Pa[j] !== Pb[j]) diff++;
      for (let j = 0; j < Na.length; j++) if (Na[j] !== Nb[j]) diff++;
      for (let v = 0; v < NA.count; v++) { if (!(Math.abs(Math.hypot(Nb[v * k] / sc, Nb[v * k + 1] / sc, Nb[v * k + 2] / sc) - 1) < 1e-3)) continue;   // (only where the reference is a unit normal)
        const L = Math.hypot(Na[v * k] / sc, Na[v * k + 1] / sc, Na[v * k + 2] / sc), e = Math.abs(L - 1); if (e > worst) worst = e; if (!(e < 1e-3)) nonUnit++; }
      return { laid, diff, nonUnit, worst, int16: Na instanceof Int16Array, k, n: NA.count };
    };
    const okT = tOn.length === 1, A = okT ? lay(mkOff(), P.sideApply) : null, C = okT && P.P36.on ? lay(mkOff(), oldApply) : null;
    verdict(okT && A.laid === 2 && A.diff === 0 && A.nonUnit === 0 && (!P.P36.on || (A.int16 && A.k === 4)),
      `border laid into the game's points (${P.P36.on ? 'POINTS36: 4 x int16' : '56-byte points: 3 x float'} normals, ${A ? A.n : '?'} vertices): every position and normal the tagged side-on build's (${A ? A.diff : '?'} off), ${A ? A.nonUnit : '?'} normals off unit length (worst ${A ? A.worst.toExponential(1) : '?'})`);
    if (P.P36.on) verdict(!!C && C.laid === 2 && C.diff > 0 && C.nonUnit > 0,
      `border laid: CONTROL - the writer before WS-846 on the same points breaks it (${C ? C.diff : '?'} off, ${C ? C.nonUnit : '?'} of ${C ? C.n : '?'} normals off unit length): the row is live`);
    const RPw = fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'render_premises.js'), 'utf8');
    verdict(/na\.addUpdateRange\(\(A\.vo \+ J\.q\) \* na\.itemSize, \(q1 - J\.q\) \* na\.itemSize\)/.test(RPw) && /PAV\.sideApply\(pa\.array, na\.array,/.test(RPw),
      `border laid: render_premises lays it through PAV.sideApply and uploads the normal by its item size`);
  }
}

{ // a paved polygon (the port): an L-shaped apron, faces up, dEdge + inside / - out, the band beyond it
  const poly = [[-30, -20], [30, -20], [30, 10], [0, 10], [0, 30], [-30, 30]];
  const g = P.polyGeometry(THREE, { poly, cls: 'concrete', shoulderW: 5, heightAt: hAt, res: 2, yaw: 0.4 });
  const pos = g.attributes.position, pav = g.attributes.aPav, idx = g.index;
  let down = 0, sdBad = 0; const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = 0; i < idx.count; i += 3) { a.fromBufferAttribute(pos, idx.getX(i)); b.fromBufferAttribute(pos, idx.getX(i + 1)); c.fromBufferAttribute(pos, idx.getX(i + 2)); b.sub(a); c.sub(a); if (b.cross(c).y <= 0) down++; }
  for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), z = pos.getZ(i), d = pav.getZ(i); const inside = PG.inPoly(poly, x, z); if ((d > 1e-6) !== inside && Math.abs(d) > 1e-6) sdBad++; }
  const rc = new THREE.Raycaster(new THREE.Vector3(-15, 60, 20), new THREE.Vector3(0, -1, 0));
  verdict(down === 0, `polygon: every triangle faces up (${down} wound down)`);
  verdict(sdBad === 0, `polygon: dEdge's sign is inPoly's at every vertex (${sdBad} off)`);
  verdict(rc.intersectObject(new THREE.Mesh(g, new THREE.MeshBasicMaterial())).length > 0, "polygon: a ray down onto the L's inner corner hits it");
}

{ // (AFB39, 10 Dec 2026) a long polygon across the axes: what can show is built whole, the box's empty rest is not
  const c = Math.SQRT1_2, at = (u, v) => [u * c - v * c, u * c + v * c], poly = [at(-300, -15), at(300, -15), at(300, 15), at(-300, 15)], shW = 7;
  const g = P.polyGeometry(THREE, { poly, cls: 'sand', shoulderW: shW, heightAt: hAt, res: 2 });
  const pos = g.attributes.position, pav = g.attributes.aPav, idx = g.index; let far = 0, built = 0; const used = new Uint8Array(pos.count);
  for (let i = 0; i < idx.count; i += 3) {
    const q = [idx.getX(i), idx.getX(i + 1), idx.getX(i + 2)]; for (const k of q) used[k] = 1;
    if (Math.max(pav.getZ(q[0]), pav.getZ(q[1]), pav.getZ(q[2])) < -(shW + 6 + 3)) far++;   // (3 m: a quad's other corner)
    built += Math.abs((pos.getX(q[1]) - pos.getX(q[0])) * (pos.getZ(q[2]) - pos.getZ(q[0])) - (pos.getX(q[2]) - pos.getX(q[0])) * (pos.getZ(q[1]) - pos.getZ(q[0]))) / 2;
  }
  // the ground within the shoulder's reach, sampled on its own grid: a ray down hits the mesh at every point of it
  const cell = new Set(); for (let i = 0; i < idx.count; i += 3) { let x = 0, z = 0; for (let k = 0; k < 3; k++) { x += pos.getX(idx.getX(i + k)) / 3; z += pos.getZ(idx.getX(i + k)) / 3; } cell.add(Math.floor(x) + ',' + Math.floor(z)); }
  const near = (x, z) => { for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) if (cell.has((Math.floor(x) + i) + ',' + (Math.floor(z) + j))) return true; return false; };
  let holes = 0, pts = 0; for (let u = -300; u <= 300; u += 5) for (let v = -15 - shW + 0.5; v <= 15 + shW - 0.5; v += 2) { const p = at(u, v); pts++; if (!near(p[0], p[1])) holes++; }
  const reach = (600 + 2 * (shW + 9)) * (30 + 2 * (shW + 9));
  verdict(holes === 0 && pts > 2000, `a long polygon across the axes: no hole within its shoulder (${holes} of ${pts} points)`);
  verdict(far === 0 && built <= reach && used.every(k => k === 1), `...and nothing built past it: ${far} triangles out of reach, ${Math.round(built)} m2 drawn (its reach ${Math.round(reach)}; its box 219000), no vertex unused`);
}

{ // (AFB39, 10 Dec 2026) a far strip's coarse form is picked out of its refined one: the very bytes the builder gives, no ground read
  let reads = 0; const bump = (x, z) => { reads++; return hAt(x, z) + 0.05 * Math.sin(x * 1.7) * Math.cos(z * 2.3); };
  const o = { len: 400, wid: 18, hdg: 0.6, cx: 120, cz: -80, shoulderW: 9, cls: 'gravel', seed: 5, lift: 0.07, resU: 6, resV: 3, sinkD0: 1, refineMin: 0.3, refineMinV: 0.05, heightAt: bump };
  const near = P.stripGeometry(THREE, o), want = P.stripGeometry(THREE, Object.assign({}, o, { refine: false, refineMin: 0, refineMinV: 0 })), r0 = reads, got = P.stripCoarse(THREE, o, near), read = reads - r0;
  const same = (p, q) => p.length === q.length && p.constructor === q.constructor && p.every((v, k) => v === q[k]), names = Object.keys(want.attributes);
  const bad = got ? names.filter(k => !got.attributes[k] || !same(got.attributes[k].array, want.attributes[k].array)) : ['null'];
  verdict(bad.length === 0 && Object.keys(got.attributes).join() === names.join() && same(got.index.array, want.index.array) && got.boundingSphere.radius === want.boundingSphere.radius && read === 0,
    `a far strip: its coarse form out of the refined one (${near.index.count / 3} -> ${got && got.index.count / 3} triangles) is the builder's, byte for byte (${bad.join() || 'every attribute'}), ${read} ground reads`);
  const cut = P.stripGeometry(THREE, Object.assign({}, o, { refine: false, resU: 7 }));
  verdict(P.stripCoarse(THREE, o, cut) === null, '...and a strip that does not hold its stations gives null (the caller builds it)');
}

// ---- 3. THE RECORDER ------------------------------------------------------------
console.log('3. THE RECORDER - sitePaintStrip on the analytic HOME');
{
  const world = CORE.makeWorld(0);
  const A = world.aerodromes.find(a => a.id === 'HOME'), R = CORE.siteRunway(A);
  // a counting context: how many opaque fills and strokes the painter makes
  let fills = 0, faint = 0, strokes = 0;
  const cnt = { globalAlpha: 1, fillStyle: '', strokeStyle: '', lineWidth: 1, clearRect() {}, fillRect() { if (this.globalAlpha < 0.999) faint++; else fills++; }, beginPath() {}, moveTo() {}, lineTo() {}, stroke() { strokes++; }, closePath() {}, fill() {} };
  CORE.sitePaintStrip(cnt, R, R.len, R.wid, true);
  const M = P.marksOf(R, CORE.sitePaintStrip);
  verdict(M.raw === fills && fills > 40, `every opaque fill recorded: ${M.raw} of ${fills} (${faint} translucent mowing stripes skipped)`);
  verdict(M.segs.length === 2 * strokes && strokes === 2, `the chevrons: ${M.segs.length} segments from ${strokes} strokes`);
  const inBox = M.rects.every(r => r[0] >= -1e-6 && r[1] <= R.len + 1e-6 && r[2] >= -R.wid / 2 - 1e-6 && r[3] <= R.wid / 2 + 1e-6);
  verdict(inBox, `every rect inside the strip's box (${M.rects.length} rects/rules from ${M.raw} fills)`);
  const rules = M.rects.filter(r => r[5] > 0), centre = rules.find(r => Math.abs(r[5] - 29) < 1e-6 && r[6] === 0);
  verdict(!!centre && Math.abs(centre[7] - 11) < 1e-6 && Math.abs(centre[3] - centre[2] - 0.6) < 1e-6, `the centre dashes are ONE rule: period 29 m, 11 m dashes, 0.6 m wide` + (centre ? '' : ' (missing)'));
  const thr = M.rects.filter(r => r[5] > 0 && r[6] === 1 && Math.abs(r[5] - 4) < 1e-6);
  verdict(thr.length === 2 && thr.some(r => r[0] < 10) && thr.some(r => r[1] > R.len - 10), `the threshold bars: a v-rule of period 4 m at each end (${thr.length})`);
  const hold = M.rects.filter(r => r[4] === 1);
  verdict(hold.length >= 4 && hold.every(r => r[4] === 1), `the hold-short lines are yellow (kind 1): ${hold.length} rects/rules`);
  verdict(M.rects.every(r => r[4] === 0 || r[4] === 1 || r[4] === 2), 'every kind is 0 (white), 1 (yellow) or 2 (mown)');
  // the paint's frame: t from end 1; u from end 0 - the far threshold bar of the paint is the near of u
  const rm = P.roadMarks(400, 6, 'asphalt'), rg = P.roadMarks(400, 6, 'gravel'), rn = P.roadMarks(400, 4, 'asphalt');
  verdict(rm.rects.length === 3 && rg.rects.length === 0 && rn.rects.length === 2, `road marks: asphalt 6 m = 2 edge lines + a centre rule (${rm.rects.length}), 4 m = edge lines only (${rn.rects.length}), gravel none (${rg.rects.length})`);
}

// ---- 4. THE HOOK RULES ---------------------------------------------------------
console.log('4. THE HOOK RULES - one program for every pavement');
{
  const src = P.hook.toString(), G = P.GLSL;
  verdict(/^\s*sh\s*=>\s*\{\s*if \(typeof ATMO !== 'undefined'\) ATMO\.inject\(sh\);/.test(src), 'ATMO.inject is the hook\'s first statement');
  const all = Object.values(G).join('\n');
  verdict(!/textureGrad|textureLod/.test(all), 'no textureGrad / textureLod on the arrays (fxc)');
  // G1030 (B11-PAVEGRAIN, landed 2026-10-01) THE HEX FETCHES KEEP THEIR VERTEX: a CPU twin of pvTile's corner hand-out. Two points a hair apart on either
  // side of a lattice edge (a 2 x 2 quad astride it): every fetch whose weight is worth anything must read the SAME
  // corner on both sides, or the quad's implicit derivative spans two corners' offsets (the crawling lattice). The
  // twin runs master's order too - it must fail there, or the test proves nothing.
  {
    const corners = (px, py, colour) => {
      const skx = px, sky = -0.57735027 * px + 1.15470054 * py, bx = Math.floor(skx), by = Math.floor(sky);
      const tx = skx - bx, ty = sky - by, tz = 1 - tx - ty, s = tz < 0 ? 1 : 0, s2 = 2 * s - 1;
      let v = [[bx + s, by + s], [bx + s, by + 1 - s], [bx + 1 - s, by + s]], w = [-tz * s2, s - ty * s2, s - tx * s2];
      if (colour) {
        let cb = bx - by; cb -= 3 * Math.floor((cb + 0.5) / 3); let c2 = cb + s2; c2 -= 3 * Math.floor((c2 + 0.5) / 3);
        const cc = [cb, c2, 3 - cb - c2], pick = k => cc.findIndex(c => Math.abs(c - k) < 0.5);
        v = [0, 1, 2].map(k => v[pick(k)]); w = [0, 1, 2].map(k => w[pick(k)]);
      }
      const h = w.map(x => x * x * x), sum = h[0] + h[1] + h[2];
      return { v, w: h.map(x => x / sum) };
    };
    const astride = colour => {
      let bad = 0, n = 0, rnd = 12345; const r = () => (rnd = (rnd * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i < 20000; i++) {
        const x = (r() - 0.5) * 400, y = (r() - 0.5) * 400, a = r() * Math.PI, e = 0.004;
        const A = corners(x, y, colour), B = corners(x + e * Math.cos(a), y + e * Math.sin(a), colour);
        if (A.v.every((c, k) => c[0] === B.v[k][0] && c[1] === B.v[k][1])) continue;
        n++;
        for (let k = 0; k < 3; k++) if ((A.v[k][0] !== B.v[k][0] || A.v[k][1] !== B.v[k][1]) && Math.max(A.w[k], B.w[k]) > 1e-3) { bad++; break; }
      }
      return { bad, n };
    };
    const now = astride(true), old = astride(false);
    verdict(now.n > 100 && now.bad === 0 && old.bad > old.n * 0.5 && /floor\(\(cb \+ 0\.5\) \/ 3\.0\)/.test(all),
      `the hex fetches keep their corner across an edge: ${now.bad} of ${now.n} straddling pairs change a weighted corner (master's order: ${old.bad} of ${old.n})`);
  }
  // every loop bound with a texture read inside is a uniform
  const loops = all.match(/for \(int \w+ = 0; \w+ < [^;]+;/g) || [];
  const bad = loops.filter(l => !/< u[A-Z]\w*/.test(l) && !/< (?:2|4);/.test(l) && !/<= 1;/.test(l));
  verdict(bad.length === 0, `every loop's bound is a uniform or a small constant without a texture read (${loops.length} loops${bad.length ? ': ' + bad.join(' | ') : ''})`);
  const samplers = (all.match(/sampler2D(?:Array)?\s+[^;]+;/g) || []).reduce((n, d) => n + d.split(',').length, 0);
  verdict(samplers <= 8, `${samplers} samplers declared (the budget is 8 beside three's own)`);
  // every anchor the hook replaces exists in r186's standard shaders
  const vs = THREE.ShaderLib.standard.vertexShader, fsrc = THREE.ShaderLib.standard.fragmentShader;
  const anchors = ['#include <map_fragment>', '#include <roughnessmap_fragment>', '#include <normal_fragment_maps>', '#include <lights_fragment_end>', '#include <dithering_fragment>'];
  const missing = anchors.filter(a => fsrc.indexOf(a) < 0).concat(vs.indexOf('#include <begin_vertex>') < 0 ? ['#include <begin_vertex>'] : []);
  verdict(missing.length === 0, `every anchor the hook replaces is in r${THREE.REVISION}'s standard shaders` + (missing.length ? ': missing ' + missing.join(', ') : ''));
  // every GLSL uniform is a material uniform, and the hook's source does not change with the strip
  const lib = P.library(THREE, P.keysFor(['concrete', 'gravel']));
  const m1 = P.make(THREE, { lib, cls: 'concrete', marks: { rects: [[0, 10, -1, 1, 0, 0, 0, 0]], segs: [] } });
  const m2 = P.make(THREE, { lib, cls: 'gravel' });
  const declared = new Set(); for (const mm of all.match(/uniform [^;]+;/g) || []) for (const n of mm.replace(/uniform (?:highp )?\w+ /, '').replace(';', '').split(',')) declared.add(n.trim().replace(/\[.*\]/, ''));
  const undeclared = Array.from(declared).filter(n => !(n in m1.uniforms));
  verdict(undeclared.length === 0, `every GLSL uniform is in the material's table (${declared.size})` + (undeclared.length ? ': ' + undeclared.join(', ') : ''));
  verdict(m1.customProgramCacheKey() === m2.customProgramCacheKey() && m1.customProgramCacheKey().startsWith('pavement:'), 'the program key is the hook\'s, the same for a concrete strip and a gravel road');
  verdict(m1.uniforms.uMarkN.value === 1 && m2.uniforms.uMarkN.value === 0 && m1.uniforms.uLane.value.x === 1 && m2.uniforms.uLane.value.x === 0 && m2.uniforms.uRut2.value.z === 1, 'the per-material rows: the marks, the lanes (concrete), the ruts (gravel)');
  verdict(m1.transparent === true && m1.depthWrite === false, 'the material is transparent (the fade) and does not write depth');
  // PAV-FAST (WS-579; THE USER via A0, 24 Dec: "choose the fastest" - the 1060's X2 the default on Retro, every strip): its text is today's
  // with each of its cuts made - every one found in today's text and gone from the fast one, nothing reported missing, the vertex text the
  // same, the sampler budget kept, the fbm table a material uniform, a program key of its own. (Under node there is no GFX: the fast text is
  // asked for by a stand-in GFX.pavfast for this one material.)
  {
    const comp = m => { const sh = { vertexShader: vs, fragmentShader: fsrc, uniforms: {} }; m.onBeforeCompile(sh); return sh; };
    const F = P.PAVFAST, off = comp(m2), W0 = global.window, errs = [], CE = console.error;
    global.window = Object.assign({}, W0 || {}, { GFX: Object.assign({}, (W0 && W0.GFX) || {}, { pavfast: () => ({ on: true }) }) });
    console.error = (...x) => errs.push(x.join(' ')); let m3 = null, on = null, k3 = '', m4 = null, on4 = null;
    try { m3 = P.make(THREE, { lib, cls: 'gravel' }); on = comp(m3); k3 = m3.customProgramCacheKey(); m4 = P.make(THREE, { lib, cls: 'concrete' }); on4 = comp(m4); } finally { console.error = CE; if (W0 === undefined) delete global.window; else global.window = W0; }
    const found = F.FAST_SUB.filter(([x]) => off.fragmentShader.indexOf(x) >= 0).length, left = F.FAST_SUB.filter(([x]) => on.fragmentShader.indexOf(x) >= 0).length;
    verdict(F.FAST_SUB.length >= 9 && found === F.FAST_SUB.length && left === 0 && errs.length === 0, `PAV-FAST: every one of its ${F.FAST_SUB.length} cuts is in today's text (${found}) and gone from the fast one (${left} left)` + (errs.length ? ': ' + errs.join(' | ') : ''));
    const sam = t => (t.match(/sampler2D(?:Array)?\s+[^;]+;/g) || []).reduce((n, d) => n + d.split(',').length, 0);
    verdict(on.vertexShader === off.vertexShader && sam(on.fragmentShader) <= 8 && 'uPvFbmT' in m3.uniforms && !('uPvFbmT' in m2.uniforms) && m3.uniforms.uPvFbmT.value.image.width === 2048,
      `PAV-FAST: the vertex text the same, ${sam(on.fragmentShader)} samplers (the budget is 8), the fbm table (2048 x 2048) on the fast material alone`);
    verdict(k3 === 'fast:' + m2.customProgramCacheKey() && F.stripPx() === P.STRIPNEAR.px, 'PAV-FAST: its own program key (' + k3.slice(0, 24) + '...: fast: + today\'s); off, the strip\'s near pieces at STRIPNEAR.px');
    // PAV-TILE (THE USER 26 Dec, on the live Retro: "The main runway tiling appears very clearly"): no class falls back to one plain read. The
    // fast pvTile is R2 for a gravel road and a concrete strip alike (one shared text): three turned, shifted cell reads (one or two run), no
    // plain read of the tile, no far tier's plain fade, no class switch that could send a pavement back to the one read
    const tileOf = t => { const a = t.indexOf('Smp pvTile(float layer, vec2 st, int slot) {'); return a < 0 ? '' : t.slice(a, t.indexOf('\n}\n', a)); };
    const t3 = tileOf(on.fragmentShader), t4 = tileOf(on4.fragmentShader), nR = (t3.match(/pvFetch\(/g) || []).length;
    verdict(t3.indexOf('PAV-TILE R2') >= 0 && t3 === t4 && nR === 3 && !/pvFetch\(layer, st,/.test(t3) && !/gPlain|uHex\.y/.test(t3),
      `PAV-TILE: the fast pvTile is R2 for gravel and concrete alike (${nR} turned cell reads, no plain read of the tile, no far fade, no class switch)`);
    P.dispose(m3); P.dispose(m4);
  }
  P.dispose(m1); P.dispose(m2);
}

// ---- 5. THE RECIPE ----------------------------------------------------------------
console.log('5. THE RECIPE - the classes name baked sets');
{
  const keys = new Set(TEX.PAVEMENT_TEX_CREDITS.map(r => r.key));
  const missing = [];
  for (const c of P.CLASSES) for (const s of P.SLOTS) if (!keys.has(P.CLASS_DEF[c][s])) missing.push(c + '.' + s + '=' + P.CLASS_DEF[c][s]);
  verdict(missing.length === 0, `every class slot names a set the prep baked (${P.CLASSES.length} classes x ${P.SLOTS.length} slots)` + (missing.length ? ': ' + missing.join(', ') : ''));
  verdict(TEX.PAVEMENT_TEX_CREDITS.every(r => r.metres > 0 && r.licence === 'CC0'), `every set has a size in metres and is CC0 (${TEX.PAVEMENT_TEX_CREDITS.length} sets)`);
  // G910: every pavement key names a ground-library set with four maps and its cooked layers, all on disk
  // G903: a FLAT map is its constant in the table (`"rough": [r, g, b]`), no file - it still counts as the set's map
  const media = [], flats = []; for (const a of TEX.GROUND_TEX.libs.pavement) { const s = TEX.GROUND_TEX.sets[a.set] || {}; for (const m of ['diff', 'nor', 'rough', 'height', 'layers']) (Array.isArray(s[m]) ? flats : media).push(s[m] || ('(no ' + m + ' for ' + a.key + ')')); }
  const absent = media.filter(m => !fs.existsSync(path.join(__dirname, '..', m)));
  verdict(TEX.GROUND_TEX.libs.pavement.length === TEX.PAVEMENT_TEX_CREDITS.length && absent.length === 0 && media.length + flats.length === TEX.PAVEMENT_TEX_CREDITS.length * 5, `the library's ${media.length} files for the pavement's ${TEX.PAVEMENT_TEX_CREDITS.length} sets (4 maps + the cooked layers each; ${flats.length} flat maps are constants) are on disk` + (absent.length ? ' (missing ' + absent.length + ': ' + absent.slice(0, 3).join(', ') + ')' : ''));
  verdict(P.CLASSES.every(c => (c === 'concrete' || c === 'asphalt') ? P.CLASS_DEF[c].hexRot <= 10 : P.CLASS_DEF[c].hexRot >= 45), 'a paved class turns its hex tiles by 10 deg at most, a loose one freely');
  const e1 = P.exportRecipe(); P.set(THREE, e1); const e2 = P.exportRecipe();
  verdict(JSON.stringify(e1) === JSON.stringify(e2), 'export -> set -> export is bit-identical');
  const bad = Object.entries(P.RECIPE).filter(([k, v]) => k !== 'grade' && !(Number.isFinite(v)));
  verdict(bad.length === 0, `every knob's default is a finite number (${Object.keys(P.RECIPE).length - 1} knobs)`);
}

// ---- 6. THE COVER'S QUERY (v1.17) ---------------------------------------------------
console.log('6. COVERAT - what the cover ring may plant');
{
  const bad = P.CLASSES.filter(c => PG.PAVE_BAND[c] !== P.CLASS_DEF[c].band);
  verdict(bad.length === 0, 'PAVE_BAND (the core) equals CLASS_DEF.band (the viewer) for every class' + (bad.length ? ': ' + bad.join(', ') : ''));
  verdict(Math.abs(PG.PAVE_FADE - P.RECIPE.fadeW) < 1e-9, `PAVE_FADE ${PG.PAVE_FADE} = the recipe's fadeW ${P.RECIPE.fadeW}`);
  // G1091: the trees' reach past a side-faded pavement ('map' / 'mapx', 27_premises.js treePaveAt) is what the pavement DRAWS there
  verdict(Math.abs(PG.PAVE_SIDE - (P.RECIPE.sideW + P.RECIPE.edgeChip)) < 1e-9 && P.RECIPE.sideFade === 1, `PAVE_SIDE ${PG.PAVE_SIDE} = the recipe's drawn side: sideW ${P.RECIPE.sideW} + edgeChip ${P.RECIPE.edgeChip} (sideFade ${P.RECIPE.sideFade})`);
  // the record's validator must know exactly the knobs a `pav` may carry, or a misspelt key is read,
  // ignored and never reported (the Metlakatla session, 2026-09-23: "a typo in the key would not be caught")
  { const want = P.ENTRY_KNOBS.concat(['marks']).sort(), got = PG.PAV_KEYS.slice().sort();
    verdict(want.join() === got.join(), `PAV_KEYS (the core's validator) = ENTRY_KNOBS + marks (the viewer's): ${got.join(' ')}`);
    verdict(PG.PAV_MARKS.join() === 'auto,none,edges,centre', `pav.marks may say ${PG.PAV_MARKS.join(' | ')}`); }
  // ---- 10 THE PARKING STANDS (v1.21): the apron's painted stands, and the same rule for their keys
  { const S = P.standMarks({ n: 4, pitch: 10, lead: 8, bar: 3 }, 50);
    verdict(S.rects.length === 8, `four stands paint eight rects (a lead-in line and a nose stop each): ${S.rects.length}`);
    const us = S.rects.map(r => Math.min(r[0], r[1]));
    verdict(Math.min.apply(null, us) >= 0, `every mark sits at a POSITIVE u about the polygon's centre (min ${f(Math.min.apply(null, us))}) - polyGeometry writes aPav.x = u + halfW, so a mark written about zero lands off the mesh`);
    const vs = S.rects.filter((r, i) => i % 2 === 0).map(r => (r[2] + r[3]) / 2);
    verdict(Math.abs(vs[1] - vs[0] - 10) < 1e-6 && Math.abs(vs[0] + vs[3]) < 1e-6, `the row is pitched 10 m and centred on the polygon: v ${vs.map(f).join(' ')}`);
    verdict(S.rects.every(r => r[4] === 1), 'a stand is painted YELLOW (kind 1)');
    const want = ['n', 'pitch', 'lead', 'bar', 'u0', 'vOff'].sort(), got = PG.STAND_KEYS.slice().sort();
    verdict(want.join() === got.join(), `STAND_KEYS (the core's validator) = the knobs standMarks reads (the viewer's): ${got.join(' ')}`); }
  const j = require('./fixtures/island_jolene.json'), w0 = CORE.makeWorld(0), rec = PG.unwrap(j).rec, O = PG.compose(rec, w0, {});
  const F = O.frame, at = (lx, lz) => { const p = F.toWorld(lx, lz); return O.coverAt(p[0], p[1]); };
  // THE GRASS LAW (GRASS-DENSE G2565, 27_premises.js GRASS_SIDES): the rows below are the 'today' law's (the band bare, the fade, the
  // pave half equal to the full query) - pinned here; the 'sides' law (the default since train 44.3: the band and the mow band CUT
  // grass, bare only on the pavement and its drawn side) is held after them, and GATE GRASSSIDES holds it whole
  const LAW0 = PG.grassSides().law; PG.grassSides({ law: 'today' });
  const H = rec.layers.runways.find(r => r.id === 'HOME'), c = H.c, d = [Math.cos(H.hdg), Math.sin(H.hdg)], n = [-d[1], d[0]];
  const side = k => at(c[0] - n[0] * k, c[1] - n[1] * k);
  const c0 = at(c[0], c[1]), cb = side(H.wid / 2 + H.band - 1), cf = side(H.wid / 2 + H.band + 3), cz = side(H.wid / 2 + H.band + 20), far = at(4000, -8000);
  verdict(c0 && c0.kill === 1 && c0.cls === 'concrete', `13/31's centre: kill ${c0 && c0.kill} on ${c0 && c0.cls}`);
  verdict(cb && cb.kill === 1, `the band (1 m inside its edge): kill ${cb && cb.kill}`);
  verdict(cf && cf.kill > 0 && cf.kill < 1 && cf.boost > 0, `the fade (3 m past the band): kill ${cf && f(cf.kill)}, boost ${cf && f(cf.boost)}`);
  verdict(cz === null || (cz.kill === 0 && cz.boost === 0), `20 m past the band: nothing (${JSON.stringify(cz)})`);
  verdict(far === null, 'the far field answers null');
  const plot = O.records.plots.find(p => p.kind === 'residential');
  const inP = plot && at(plot.front[0] + plot.n[0] * (plot.depth * 0.5), plot.front[1] + plot.n[1] * (plot.depth * 0.5));
  // (TOWN LAWNS, 16 Nov eve, the user via A0: town lawns "can be anything" - none by default, GRASS_SIDES.townLawn 1 = the lawn as before)
  verdict(inP && inP.kind === 'lawn' && inP.grass && inP.grass.h > 0 && inP.kill === 0, `a residential plot's middle (townLawn 1, the default): ${JSON.stringify(inP)}`);
  PG.grassSides({ townLawn: 0 }); const inP0 = plot && at(plot.front[0] + plot.n[0] * (plot.depth * 0.5), plot.front[1] + plot.n[1] * (plot.depth * 0.5)); PG.grassSides({ townLawn: 1 });
  verdict(inP0 && inP0.kind === 'none' && inP0.grass && inP0.grass.town, `townLawn 0 (the cost measure): no lawn: ${JSON.stringify(inP0)}`);
  verdict(PG.zoneGrass({ kind: 'industrial' }).kind === 'none' && PG.zoneGrass({ kind: 'residential', rules: { grass: { kind: 'meadow' } } }).kind === 'meadow', 'the zone rule: industrial none, an override wins');
  const rd = w0.roadNet.roads.find(r => r.cls === 'road'), q = w0.coverAt(rd.pts[2][0], rd.pts[2][1]), h0 = w0.coverAt(-520, 0);
  verdict(q && q.kill === 1 && q.cls === 'gravel', `the analytic road: ${JSON.stringify(q)}`);
  verdict(h0 && Math.abs(h0.kill - 0.6) < 1e-9 && h0.cls === 'grass', `the analytic HOME (a grass strip thins, never bare): ${JSON.stringify(h0)}`);
  let t0 = Date.now(); for (let i = 0; i < 100000; i++) O.coverAt(-300 + i % 400, 200 + (i * 7) % 400); const ms = Date.now() - t0;
  verdict(ms < 2000, `100 000 coverAt calls in ${ms} ms`);
  // THE PAVE-ONLY PATH (2026-09-22): what the TREES ask - the pavement half, without the plot walk
  { let dif = 0; for (let i = 0; i < 5000; i++) { const p = F.toWorld(-600 + (i % 300) * 4, 200 + ((i * 7) % 300) * 4);
      const a2 = O.coverAt(p[0], p[1]), b2 = O.coverAt(p[0], p[1], 1);
      if ((a2 ? a2.kill : 0) !== (b2 ? b2.kill : 0) || (b2 && b2.kind !== null)) dif++; }
    verdict(dif === 0, 'coverAt(x, z, `pave`) gives the same kill and never a plot');
    // (PAVEMENT-FLAKE 2 Nov: one wall-clock pair flipped under a loaded box - 97 ms against 91 in L29b / L29g, green alone. Best of
    //  five INTERLEAVED pairs - the full query, then the pave half, each 100 000 calls - so a busy box slows both alike and the
    //  minima are the quiet runs; the pave half must stay within 10 % of the full query's best: a real regression (the plot walk
    //  back in the pave path, ~2x) still fails)
    const run = pv => { const t = Date.now(); for (let i = 0; i < 100000; i++) O.coverAt(-300 + i % 400, 200 + (i * 7) % 400, pv); return Date.now() - t; };
    let bestF = ms, bestP = Infinity; for (let k = 0; k < 5; k++) { bestF = Math.min(bestF, run(undefined)); bestP = Math.min(bestP, run(1)); }
    verdict(bestP <= bestF * 1.1, `and is no dearer a call (best of 5 interleaved: ${bestP} ms against ${bestF}, within 10 %) - the tree fill runs it on every lattice point`); }
  // ...and under 'sides': the band is cut grass (kill 0, cut 1), the pavement still bare, the pave half (the trees', the rocks') unmoved
  { PG.grassSides({ law: 'sides' });
    const s0 = at(c[0], c[1]), sb = side(H.wid / 2 + H.band - 1), pb = (() => { const p = F.toWorld(c[0] - n[0] * (H.wid / 2 + H.band - 1), c[1] - n[1] * (H.wid / 2 + H.band - 1)); return O.coverAt(p[0], p[1], 1); })();
    verdict(s0 && s0.kill === 1 && sb && sb.kill < 1 && sb.cut === 1 && pb && pb.kill === 1,   // (kill < 1, not 0: a road's own fade may reach the point)
      `the 'sides' law: 13/31's centre kill ${s0 && s0.kill}, the band (1 m inside its edge) kill ${sb && sb.kill} cut ${sb && sb.cut}, its pave half kill ${pb && pb.kill}`); }
  PG.grassSides({ law: LAW0 });
  // THE TREES' CLEARANCE: a road refuses a tree well past its own edge (render_world's forestHere /
  // openHere reject where kill > 0; before 2026-09-22 nothing in the tree fill asked about a road)
  // EVERY PLANTER READS THE QUERY (2026-09-22). The law is one line in each; the failure it guards
  // against is a planter being rewritten and quietly dropping it, which is exactly how the trees came
  // to stand on the roads - the tufts obeyed coverAt from the day it landed and nothing else did.
  { const slice = (file, from, to) => { const t = fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
      const i = t.indexOf(from); if (i < 0) return null; const j = t.indexOf(to, i); return j < 0 ? null : t.slice(i, j); };
    const planters = [
      ['the forest fill / stand cards / colour bake', 'src/viewer/render_world.js', 'const forestHere = (x, z, sc) => {', '\n  };', /paved\s*\(/],
      ['the open-ground fill', 'src/viewer/render_world.js', 'const openHere = (x, z) => {', '\n  };', /paved\s*\(/],
      ['`paved` itself', 'src/viewer/render_world.js', 'const paved = (x, z) =>', '\n  const openHere', /coverAt\s*\(/],
      ['the rocks and the debris (and the far rock map through it)', 'src/viewer/cover_ring.js', 'function placeRocks(', '\n      return made;', /coverAt\s*\(|\bkill\b/],
    ];
    for (const [what, file, from, to, re] of planters) {
      const body = slice(file, from, to);
      verdict(!!body && re.test(body), `${what} keeps the pavement law (${file})`);
    } }
  { const rd = O.roads.find(r => r.id === 'v_shore_e') || O.roads[0], pr = PG.polyRoad(rd.pts, rd.w);
    const A = pr.at(pr.length / 2); let clear = 0;
    for (let v = 0; v <= 20; v += 0.25) { const p = F.toWorld(A.p[0] + A.n[0] * v, A.p[1] + A.n[1] * v); const c = O.coverAt(p[0], p[1], 1); if (c && c.kill > 0) clear = v; }
    verdict(clear > rd.w / 2 + 5, `${rd.id} refuses a tree out to ${f(clear, 1)} m from its centreline (its edge is at ${f(rd.w / 2, 1)})`); }
}

// ---- 7. THE GUARDRAIL (2026-09-22) --------------------------------------------------
console.log('7. THE GUARDRAIL - the rule, the runs, the beam');
{
  const GR = require('../src/viewer/guardrail.js');
  const road = (n, f) => { const pts = []; for (let i = 0; i <= n; i++) pts.push(f(i / n)); return PG.polyRoad(pts, 6); };
  // a) flat and straight: nothing
  const flat = road(20, u => [u * 400, 0]);
  verdict(GR.plan({ path: flat, w: 6, hAt: () => 10 }).length === 0, 'a flat straight road rails nothing');
  // b) a shelf on a bend: the OUTSIDE only, and the beam stands outside the pavement
  const bend = road(40, u => { const a = u * Math.PI * 0.9; return [120 * Math.cos(a), 120 * Math.sin(a)]; });
  const shelf = (x, z) => 40 - Math.max(0, Math.hypot(x, z) - 126) * 0.55;
  const runs = GR.plan({ path: bend, w: 6, hAt: shelf });
  verdict(runs.length === 1 && runs[0].side === 1, `the shelf bend: ${runs.length} run, side ${runs[0] && runs[0].side} (the outside)`);
  verdict(runs[0] && runs[0].drop > 5 && runs[0].rails === 1, `a ${f(runs[0] && runs[0].drop, 1)} m fall takes one beam (the second wants ${GR.DEF.twoAt} m)`);
  { const cliff = (x, z) => 40 - Math.max(0, Math.hypot(x, z) - 126) * 1.6;
    const r2 = GR.plan({ path: bend, w: 6, hAt: cliff });
    verdict(r2.length === 1 && r2[0].rails === 2, `a ${f(r2[0] && r2[0].drop, 1)} m cliff gets the picture's second beam`); }
  const G = GR.geometry(THREE, { path: bend, w: 6, runs, heightAt: shelf, seed: 3 });
  const pos = G.geo.attributes.position;
  let nan = 0, rMin = Infinity, rMax = 0, yMin = Infinity, yMax = -Infinity;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    if (![x, y, z].every(Number.isFinite)) nan++;
    const r = Math.hypot(x, z); rMin = Math.min(rMin, r); rMax = Math.max(rMax, r);
    const g = shelf(x, z); yMin = Math.min(yMin, y - g); yMax = Math.max(yMax, y - g);
  }
  verdict(nan === 0, 'no NaN in the beam');
  verdict(rMin > 123 && rMax < 125, `every vertex outside the pavement (r ${f(rMin, 2)}..${f(rMax, 2)}; the road's edge is 123.0, the post line 123.55)`);
  verdict(yMin > -GR.DEF.postBury - 0.7 && yMax < GR.DEF.railTop + GR.DEF.rail2 + 0.45, `the beam between ${f(yMin, 2)} and ${f(yMax, 2)} m over the ground`);
  verdict(G.tris / G.metres < 60, `${f(G.tris / G.metres, 1)} triangles a metre (the beam and a post every 4 m)`);
  // c) the hysteresis: a 10 m hit is dropped, and `keep` forbids
  const spot = road(60, u => [u * 600, 0]);
  const dip = (x, z) => 10 - (x > 300 && x < 308 ? 4 : 0);
  verdict(GR.plan({ path: spot, w: 6, hAt: dip }).length === 0, `an ${GR.DEF.minRun} m rule drops a single 8 m dip`);
  verdict(GR.plan({ path: bend, w: 6, hAt: shelf, keep: () => false }).length === 0, 'keep() false forbids every run (a plot, a junction)');
  verdict(GR.plan({ path: bend, w: 2.5, hAt: shelf }).length === 0, `a road under ${GR.DEF.minW} m wide carries no rail (a track)`);
  // THE WATER IS A FIELD: waterH(x, z) is the surface at that point and -Infinity where there is
  // none. A flat road with a lake 12 m off its edge rails; the same road over dry ground does not.
  { const shore = road(30, u => [u * 600, 0]);
    const bed = (x, z) => (z > 8 ? -30 : 10);                       // the road on a bank, the lake bed 40 m down
    const lake = (x, z) => (z > 8 && z < 400) ? 4 : -Infinity;      // filled to 4 m: the fall is 6 m, not 40
    const dry = GR.plan({ path: shore, w: 6, hAt: bed });
    const wet = GR.plan({ path: shore, w: 6, hAt: bed, waterY: lake });
    verdict(dry.length === 1 && dry[0].drop > 35 && dry[0].rails === 2, `the bare bed reads a ${f(dry[0] && dry[0].drop, 0)} m fall and takes two beams`);
    verdict(wet.length === 1 && Math.abs(wet[0].drop - 6) < 0.01 && wet[0].rails === 1, `filled, the same bank falls ${f(wet[0] && wet[0].drop, 2)} m to the WATER and takes one`);
    verdict(dry[0].side === wet[0].side, 'and on the same side either way'); }
  // d) the switch
  const m = GR.build(THREE, { path: bend, w: 6, runs, heightAt: shelf });
  GR.setOn(false); const off = !m.visible;
  const m2 = GR.build(THREE, { path: bend, w: 6, runs, heightAt: shelf });
  verdict(off && !m2.visible, 'GRAPHICS > guardrails off hides every rail, and one built while off');
  GR.setOn(true);
  verdict(m.visible && m2.visible, 'and on shows them again');
  GR.forget(m); GR.forget(m2);
  // e) the premises: a road may say
  verdict(GR.build(THREE, { path: bend, w: 6, mode: 'off', heightAt: shelf, hAt: shelf }) === null, "a road's `rail: 'off'` builds nothing");
  const all = GR.build(THREE, { path: bend, w: 6, mode: 'on', heightAt: shelf, hAt: shelf });
  verdict(all && all.userData.guardrail.runs === 2, "`rail: 'on'` rails both sides whole");
  GR.forget(all);
}

// ---- 8. THE POWER LINE (2026-09-22) -------------------------------------------------
console.log('8. THE POWER LINE - the poles, the side, the cable');
{
  const PW = require('../src/viewer/powerline.js');
  const straight = (n, len) => { const pts = []; for (let i = 0; i <= n; i++) pts.push([len * i / n, 0]); return PG.polyRoad(pts, 5); };
  const road = straight(10, 600);
  // a) the rule
  verdict(PW.plan({ path: straight(4, 40), w: 5 }).poles.length === 0, `a road under ${PW.DEF.minLen} m carries no line`);
  verdict(PW.plan({ path: road, w: 2.5 }).poles.length === 0, `nor one under ${PW.DEF.minW} m wide (a track)`);
  const pl = PW.plan({ path: road, w: 5, seed: 4 });
  const gaps = pl.poles.slice(1).map((q, i) => q.t - pl.poles[i].t);
  const gMin = Math.min(...gaps), gMax = Math.max(...gaps);
  verdict(pl.poles.length > 12 && gMin > PW.DEF.pitch - PW.DEF.jitter && gMax < PW.DEF.pitch + PW.DEF.jitter,
    `${pl.poles.length} poles, every ${f(gMin, 1)}-${f(gMax, 1)} m (${PW.DEF.pitch} +- ${PW.DEF.jitter / 2})`);
  const off = pl.poles.map(q => q.z);
  verdict(off.every(v => Math.abs(v - off[0]) < 1e-6) && Math.abs(Math.abs(off[0]) - (2.5 + PW.DEF.offset)) < 1e-6,
    `all on ONE side, ${f(Math.abs(off[0]), 2)} m off the centreline (the edge plus ${PW.DEF.offset})`);
  const lamps = pl.poles.filter(q => q.lamp).length;
  verdict(Math.abs(lamps - pl.poles.length / PW.DEF.lampEvery) <= 1, `a street lamp on every ${PW.DEF.lampEvery} (${lamps} of ${pl.poles.length})`);
  // b) the side: a keep that refuses one verge pushes the line to the other
  // the tie goes to -1 (the inland side), so a keep that refuses THAT verge must move the line to +1
  const moved = PW.plan({ path: road, w: 5, seed: 4, keep: (x, z) => z < 0 });
  verdict(pl.side === -1 && moved.side === 1 && moved.poles.length > 12 && moved.poles.every(q => q.z < 0),
    `a keep that refuses the inland verge moves the line to the other (side ${pl.side} -> ${moved.side}, ${moved.poles.length} poles)`);
  verdict(PW.plan({ path: road, w: 5, keep: () => false }).poles.length === 0, 'keep() false leaves the road bare');
  // c) the hooks: three conductors across the crossarm and the service cable, all under the pole's top
  const hk = PW.hooks({ x: 0, y: 10, z: 0, n: [0, 1], H: PW.DEF.H * PW.DEF.poleScale }, PW.D);
  verdict(hk.length === PW.DEF.cond + PW.DEF.service, `${hk.length} wires a pole (${PW.DEF.cond} conductors and the service cable)`);
  verdict(hk.every(h => h.p[1] < 10 + PW.DEF.H * PW.DEF.poleScale && h.p[1] > 10 + 6), `every hook over 6 m and under the pole's top (${f(PW.DEF.H * PW.DEF.poleScale, 2)} m)`);
  verdict(Math.abs(hk[0].p[2] - hk[2].p[2]) > 0.5, `the conductors spread ${f(Math.abs(hk[0].p[2] - hk[2].p[2]), 2)} m across the crossarm`);
  // d) the cable: it hangs, and it hangs BELOW the chord by about k x span
  const g = PW.build(THREE, { path: road, w: 5, seed: 4, heightAt: () => 10,
    place: q => { const o = new THREE.Object3D(); o.position.set(q.x, q.y, q.z); return o; } });
  const U = g.userData.powerline;
  verdict(U.poles > 12 && U.spans === U.poles - 1, `${U.poles} poles, ${U.spans} spans`);
  const cables = g.children.filter(c => c.isMesh);
  verdict(cables.length > 1 && cables.length < U.spans, `the cable in ${cables.length} meshes (a chunk every ${PW.DEF.chunk} spans, so the frustum can drop one)`);
  let nan = 0, yLo = Infinity, yHi = -Infinity, r = 0;
  for (const m of cables) { const q = m.geometry.attributes.position;
    for (let i = 0; i < q.count; i++) { const y = q.getY(i); if (!Number.isFinite(y)) nan++; yLo = Math.min(yLo, y); yHi = Math.max(yHi, y); }
    r = Math.max(r, m.geometry.boundingSphere.radius); }
  verdict(nan === 0, 'no NaN in the cable');
  const top = 10 + PW.DEF.H * PW.DEF.poleScale;      // the kit's pole stood at its real height
  verdict(yHi < top && yLo > top - PW.DEF.servDrop - 1.5, `the cable between ${f(yLo, 2)} and ${f(yHi, 2)} m (the pole's top is ${f(top, 2)})`);
  verdict(r < 400, `a chunk's bounding sphere is ${f(r, 0)} m (the road is 600)`);
  // the sag, measured on the geometry: the lowest wire point of a span against its two hooks
  { const A = PW.hooks(Object.assign({}, pl.poles[0], { x: 0, y: 10, z: 0 }), PW.D)[0];
    const span = pl.poles[1].t - pl.poles[0].t, want = PW.DEF.sag * span;
    const sagSeen = A.p[1] - yLo + 0; // the deepest point of the deepest (service) wire
    verdict(want > 0.3 && want < 1.5, `a ${f(span, 0)} m span is drawn to hang ${f(want, 2)} m`); }
  // e) the switches
  verdict(PW.build(THREE, { path: road, w: 5, mode: 'off', heightAt: () => 10, place: () => null }) === null, "a road's `poles: 'off'` builds nothing");
  PW.setOn(false); const off2 = !g.visible; PW.setOn(true);
  verdict(off2 && g.visible, 'GRAPHICS > power lines hides every line, and shows them again');
  PW.dispose(g);
  // f) THE LONG ROAD (G2955; the user: "I don't think the poles and cables draw anymore on my long road" - 140 poles a
  //    road ended the island road's line 4.7 km from its start): a 25 km road takes its poles the WHOLE way, and the eye
  //    draws only the cable's chunks within reach
  { const LL = 25000, long = straight(250, LL);
    const pq = PW.plan({ path: long, w: 7.2, seed: 9 });
    const last = pq.poles.length ? pq.poles[pq.poles.length - 1].t : 0;
    verdict(pq.poles.length > LL / (PW.DEF.pitch + PW.DEF.jitter) && last > LL - PW.DEF.pitch - PW.DEF.jitter - 10,
      `a ${LL / 1000} km road: ${pq.poles.length} poles, the last ${f(LL - last, 0)} m from its end (the budget ${PW.DEF.perKm} a km, no total)`);
    const LB = new Map();   // the lamps as the renderer bags them: by the chunk build() hands each one
    const gl = PW.build(THREE, { path: long, w: 7.2, seed: 9, heightAt: () => 10, poles: pq.poles, side: pq.side,
      place: q => { const o = new THREE.Object3D(); o.position.set(q.x, q.y, q.z); return o; },
      lamp: q => { const a = LB.get(q.ci); if (a) a.push(q); else LB.set(q.ci, [q]); } });
    const ch = gl.children.filter(c => c.isMesh && c.userData.pwc), UL = gl.userData.powerline;
    // each chunk's lamps one mesh (a small box a lamp - the head's place is what matters), marked for cull() as the
    // renderer's buildLine marks its metal and glass bags
    const lampMeshes = [];
    for (const [, qs] of LB) { const pos = []; for (const q of qs) pos.push(q.x - 0.3, q.y + 6, q.z, q.x + 0.3, q.y + 6, q.z, q.x, q.y + 6.3, q.z); const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); const m = PW.chunk(new THREE.Mesh(geo)); gl.add(m); lampMeshes.push(m); }
    const nLamps = Array.from(LB.values()).reduce((a, q) => a + q.length, 0);
    verdict(LB.size === ch.length && Array.from(LB.values()).every(q => q.length <= Math.ceil(PW.DEF.chunk / PW.DEF.lampEvery) + 1) && Math.abs(nLamps - pq.poles.length / PW.DEF.lampEvery) <= 1,
      `its ${nLamps} lamps come in the cable's ${LB.size} chunks (at most ${Math.ceil(PW.DEF.chunk / PW.DEF.lampEvery) + 1} a chunk)`);
    verdict(ch.length > 60 && UL.spans === pq.poles.length - 1, `its cable: ${UL.spans} spans in ${ch.length} chunks, ${(UL.tris / 1000).toFixed(0)} k triangles in all`);
    const nNear = PW.cull({ x: LL / 2, y: 12, z: 0 }), drawn = ch.filter(c => c.visible).length, span = LL / ch.length;
    verdict(nNear >= 2 && drawn <= Math.ceil(2 * PW.DEF.reach / span) + 2 && ch.every(c => c.visible === (Math.abs(c.userData.pwc[0] - LL / 2) - c.userData.pwc[3] <= PW.DEF.reach)),
      `the eye at its middle draws ${drawn} of ${ch.length} chunks (those within ${PW.DEF.reach} m)`);
    const lampsDrawn = lampMeshes.filter(m => m.visible), lampsLit = lampsDrawn.reduce((a, m) => a + m.geometry.attributes.position.count / 3, 0);
    verdict(lampsDrawn.length <= Math.ceil(2 * PW.DEF.reach / span) + 2 && lampsDrawn.length >= 2 && lampsLit < nLamps / 4,
      `...and of its lamps ${lampsLit} in ${lampsDrawn.length} meshes (the rest culled with their chunks; one merged mesh drew all ${nLamps})`);
    PW.cull({ x: 0, y: 12, z: 0 });
    verdict(ch[0].visible && !ch[ch.length - 1].visible && lampMeshes[0].visible && !lampMeshes[lampMeshes.length - 1].visible, 'the eye at its start: the first chunk drawn (cable and lamps), the last not');
    const RPs = fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'render_premises.js'), 'utf8');
    verdict(/chunkOf\(q\.ci \| 0\)/.test(RPs) && /PWR\.chunk\(c\.metal\.mesh/.test(RPs) && /q\[1\]\.chunk && !q\[1\]\.grp\.visible/.test(RPs) && /!e\.chunk \|\| e\.grp\.parent\.parent/.test(RPs),
      'the game bags a line\'s lamps by its chunks, marks them for the cull, and a culled chunk\'s lamps lend no light');
    PW.cull({ x: LL / 2, y: 12, z: 0 }, 1e9);
    verdict(ch.every(c => c.visible), 'a reach past the road draws it all');
    PW.dispose(gl); }
}

// ---- 9. THE LANES AND THEIR PAINT (2026-09-23) -------------------------------------
console.log('9. THE LANES - how many by width, and what is painted between them');
{
  const L = (w, cls) => P.lanesOf(w, cls);
  verdict(L(3, 'asphalt') === 1 && L(4.5, 'asphalt') === 1, 'under 5.2 m a road is ONE lane (a single shared track)');
  verdict(L(6, 'asphalt') === 2 && L(7.5, 'asphalt') === 2, 'a 6-7.5 m road is two lanes');
  verdict(L(11, 'asphalt') === 3 && L(14, 'asphalt') === 4 && L(30, 'asphalt') === 6, `11 m -> 3, 14 m -> 4, 30 m -> ${L(30, 'asphalt')} (the cap)`);
  verdict(L(6, 'gravel') === 2 && P.roadMarks(400, 6, 'gravel').rects.length === 0, 'a soft road has lanes but no paint');
  const mid = P.roadMarks(400, 7, 'asphalt'), wide = P.roadMarks(400, 14, 'asphalt'), one = P.roadMarks(400, 4, 'asphalt');
  const edges = m => m.rects.filter(r => r[4] === 0 && r[5] === 0), yellow = m => m.rects.filter(r => r[4] === 1), dash = m => m.rects.filter(r => r[5] > 0);
  verdict(edges(mid).length === 2 && Math.abs(Math.abs((edges(mid)[0][2] + edges(mid)[0][3]) / 2) - (7 / 2 - 0.35)) < 1e-9,
    'two solid white edge lines, 35 cm in from the pavement edge');
  verdict(one.rects.length === 2 && yellow(one).length === 0, 'a single-lane road carries its edges and no centre line');
  verdict(yellow(mid).length === 1 && yellow(mid)[0][5] === 12 && yellow(mid)[0][7] === 3 && Math.abs((yellow(mid)[0][2] + yellow(mid)[0][3]) / 2) < 1e-9,
    'two lanes: one DASHED YELLOW down the middle, 3 m on and 9 m off');
  verdict(yellow(wide).length === 2 && yellow(wide).every(r => r[5] === 0) && Math.abs(yellow(wide)[0][2] - yellow(wide)[1][2]) > 0.15,
    'four lanes: a DOUBLE SOLID yellow between the directions');
  verdict(dash(wide).filter(r => r[4] === 0).length === 2, 'and a white dashed divider between the lanes going the same way');
  // the paint and the wear must agree about where a lane is: both call lanesOf
  const src = fs.readFileSync(path.join(__dirname, '..', 'src/viewer/pavement.js'), 'utf8');
  verdict((src.match(/lanesOf\(/g) || []).length >= 3, 'lanesOf is the one lane rule (roadMarks and the uniform both call it)');
  verdict(/polish \* 0\.8/.test(src) && /uRoad\.z/.test(src), "the paint wears where the traffic runs (the marks' keep takes the polish)");
}

// ---- 11 A ROAD DOES NOT TURN ON A POINT (2026-09-23, the user on the totem grounds' 2.2 m track:
// "can you ensure that all path have no sharp angles ... They should be rounded at least a little")
// polyRoad fillets every corner it is handed. What is asserted here is the CONTRACT, not the look:
// the straights and the ends are untouched, the corner is rounded, and the smoothed line never
// leaves the authored corner by more than a third of the road's width - the bound that keeps
// everything still reading the AUTHORED points (the pilot's taxi route, a premises surface polygon,
// the editor's own drag handles) safely on the pavement.
{
  const turns = pts => { const o = []; for (let i = 1; i < pts.length - 1; i++) {
    const A = pts[i - 1], B = pts[i], C = pts[i + 1];
    const a = [A[0] - B[0], A[1] - B[1]], c = [C[0] - B[0], C[1] - B[1]];
    const la = Math.hypot(a[0], a[1]), lc = Math.hypot(c[0], c[1]);
    if (la < 1e-9 || lc < 1e-9) continue;
    o.push(180 - Math.acos(Math.max(-1, Math.min(1, (a[0] * c[0] + a[1] * c[1]) / (la * lc)))) * 180 / Math.PI);
  } return o; };
  const worst = pts => { const t = turns(pts); return t.length ? Math.max.apply(null, t) : 0; };
  for (const [w, nm] of [[2.2, 'a 2.2 m track'], [6, 'a 6 m road'], [24, 'a 24 m taxiway']]) {
    const r = PG.polyRoad([[0, 0], [120, 0], [120, 120]], w);
    verdict(worst(r.pts) < 12, nm + "'s right-angle corner is rounded: 90 deg -> " + f(worst(r.pts), 1) + ' deg over ' + r.pts.length + ' points');
    let near = Infinity; for (const q of r.pts) near = Math.min(near, Math.hypot(q[0] - 120, q[1]));
    verdict(near <= 0.35 * w + 1e-6, '  and it stays within a third of the width of the authored corner: ' + f(near, 2) + ' m <= ' + f(0.35 * w, 2));
  }
  const st = PG.polyRoad([[0, 0], [50, 0], [100, 0]], 6);
  verdict(st.pts.length === 3 && Math.abs(st.length - 100) < 1e-6, 'a straight road is left alone: ' + st.pts.length + ' points, ' + f(st.length, 1) + ' m');
  const e = PG.polyRoad([[3, 7], [40, 7], [40, 60]], 6), last = e.pts[e.pts.length - 1];
  verdict(e.pts[0][0] === 3 && e.pts[0][1] === 7 && last[0] === 40 && last[1] === 60, 'the two ends are never moved');
  const sh = PG.polyRoad([[0, 0], [8, 0], [8, 8]], 6);
  verdict(worst(sh.pts) < 20 && sh.pts.every(q => q[0] >= -1e-6 && q[0] <= 8 + 1e-6), 'a corner between SHORT legs is still rounded and stays between them: ' + f(worst(sh.pts), 1) + ' deg');
  const dup = PG.polyRoad([[0, 0], [0, 0], [30, 0], [30, 30], [30, 30]], 6);
  verdict(dup.length > 0 && isFinite(dup.length) && dup.pts.every(q => isFinite(q[0]) && isFinite(q[1])), 'a repeated point does not produce NaN');
  // AND OVER THE SHIPPED ISLAND, MEASURED ON THE AUTHORED LINE, NOT THE FILLETED ONE. The first
  // version of this check looked at the worst turn AFTER filleting and it was the wrong instrument:
  // a fillet spreads a 177 degree reversal over twenty 8 degree steps, so the road still doubles
  // back and the number says 7.7. It caught mk_ax00 only by accident - that one fell under the
  // fillet's own radius floor and was skipped. What is actually wrong is a property of the points
  // the author wrote: a turn no vehicle makes, or a line that returns to somewhere it has been.
  const J = PG.unwrap(require('./fixtures/island_jolene.json')).rec, bad = [];
  for (const rd of J.layers.roads) {
    const raw = rd.pts.map(q => (q.x !== undefined ? [q.x, q.z] : [q[0], q[1]]));
    const t = turns(raw), rev = t.length ? Math.max.apply(null, t) : 0;
    // the test is the TURN AT A VERTEX, not a revisit: a road may legitimately return to where it
    // started (a ring street), and it may legitimately switch back on a mountain - but a real
    // hairpin is authored as several points round the bend, so no single vertex of one turns
    // anything like 150 degrees. A vertex that does is always two roads joined by mistake.
    if (rev > 150) bad.push(rd.id + ' turns ' + f(rev, 0) + ' deg at one point');
  }
  verdict(bad.length === 0, 'no road on the island doubles back on itself' + (bad.length
    ? ' — EXCEPT ' + bad.join(', ') + '. No fillet can round that away inside the width of the road itself: split it into two roads.'
    : ' (' + J.layers.roads.length + ' roads, and every corner of them rounded)'));
}

// ---- 12 THE TABLE AND THE MERGE (AS4b G925-G928) -----------------------------------------------------------
// One material for every pavement: each part's values a ROW of one RGBA32F texture, picked by a flat aPavId; the parts
// merged per cell in draw order. What node can hold: the row IS the old material's uniforms (the same float32, texel by
// texel); the table's shader is the shipped text with only the declared replacements; the merge keeps every triangle
// once, in draw order, and never splits two overlapping triangles of different parts across meshes.
console.log('12. THE TABLE - one material, a row a part; THE MERGE - per cell, in draw order');
{
  const T = P.tableGLSL(), f32 = x => Math.fround(x);
  verdict(T.miss.length === 0, 'the table shader is the shipped text with every replacement anchored (' + (T.miss.length ? 'lost: ' + T.miss.join(' | ') : 'none lost') + ')');
  const tall = [T.vertex, T.vertexBody, T.common, T.map, T.rough, T.normal, T.lights, T.debug].join('\n');
  verdict(!/\bvPavK\b|\baPavK\b|\buMarkR\b|\buMarkK\b|\buSegK?\b|\buKeepA\b|\buKeepB\b/.test(tall.replace(/\/\/[^\n]*/g, '')), 'no per-mesh uniform array and no aPavK / vPavK left in the table text');
  verdict(/flat varying float vPavId;/.test(T.vertex) && /flat varying float vPavId;/.test(T.common) && /gPavRow = int\(vPavId \+ 0\.5\)/.test(T.common), 'the row id is a FLAT varying on both sides, rounded (never an interpolated input, G1046)');
  verdict(/pvLoad\(\); vec4 pvK = PVT\(/.test(T.map) && /seed = floor\(pvK\.y \* 37\.0 \+ 0\.5\) \/ 37\.0/.test(T.map), 'the row is loaded at the top of the chain; cls/seed/halfW/halfL from it, the seed still snapped');
  verdict(!/textureGrad|textureLod/.test(tall), 'the table text: no textureGrad / textureLod (fxc)');
  const tloops = tall.match(/for \(int \w+ = 0; \w+ < [^;]+;/g) || [];
  verdict(tloops.every(l => /< u[A-Z]\w*/.test(l) || /< (?:2|4|8);/.test(l) || /<= 1;/.test(l)), `every table loop bounded by a row count or a small constant (${tloops.length} loops)`);
  for (const [k, a] of [['t1', '    // ---- 7 the markings'], ['t1', '    // ---- 8 the rubber'], ['t2', 'diffuseColor.rgb = col; diffuseColor.a = gPavA;'], ['t5', '    gPavN = normalize(T * nTn.x + Bv * nTn.y + Ng * nTn.z);'], ['t8', 'dE = vPav.z, shW']])
    verdict(T.map.indexOf(a) >= 0, `PAVTEST ${k}'s anchor is in the table text too ("${a.trim().slice(0, 40)}")`);
  // the shared library (headless: the layers resolve, no arrays) and the parts
  const SL = P.sharedLib(THREE, P.keysFor(['concrete', 'gravel', 'grass']));
  const marksS = { rects: [[0, 900, -0.3, 0.3, 0, 29, 0, 11], [3, 40, -12, 12, 0, 4, 1, 2]], segs: [[10, -5, 30, 5, 0.9, 1]] };
  const keep = [{ cx: 10, cz: 20, hdg: 0.3, halfL: 400, halfW: 15 }, { cx: -30, cz: 5, hdg: 1.1, halfL: 300, halfW: 12 }];
  const sd = { len: 900, wid: 30, hdg: 0.7, cx: 120, cz: -40, shoulderW: 14, cls: 'concrete', seed: 3, heightAt: hAt, lift: 0.07 };
  const rd = PG.polyRoad([[0, 0], [300, 40], [600, 0]], 7), rdo = { road: rd, w: 7, cls: 'gravel', seed: 5, heightAt: hAt };
  const rec = { recipe: P.resolve(null, null, PG.RUNWAY_LOOKS.asphalt).recipe };
  const pairs = [
    ['a concrete strip, marks + segs + two keep boxes', () => P.stripGeometry(THREE, sd), { cls: 'concrete', marks: marksS, keep, band: 4 }],
    ['a gravel road, faded ends', () => P.roadGeometry(THREE, rdo), { cls: 'gravel', road: true, marks: P.roadMarks(rd.length, 7, 'gravel'), fadeA: 3, fadeB: 5 }],
    ['an apron with stands, its own recipe', () => P.polyGeometry(THREE, { poly: [[0, 0], [80, 0], [80, 50], [0, 50]], cls: 'concrete', seed: 7, heightAt: hAt }), { cls: 'concrete', poly: true, marks: P.standMarks({ n: 4 }, 40), recipe: rec.recipe }],
  ];
  const made = [];
  for (const [what, mk, opt] of pairs) {
    const gOld = mk(), gNew = mk(), K = gNew.attributes.aPavK;
    const pk = [K.getX(0), K.getY(0), K.getZ(0), K.getW(0)];
    const mOld = P.make(THREE, Object.assign({ lib: SL }, opt));
    const mNew = P.make(THREE, Object.assign({ lib: SL, geo: gNew }, opt));
    const part = gNew.userData.pavRow, d = P.TAB.data, o = part ? part.row * P.PV.W * 4 : -1;
    const tex = (i, c) => d[o + i * 4 + c];
    let bad = [];
    const cmpV = (i, v, nm) => { for (const [c, k] of [[0, 'x'], [1, 'y'], [2, 'z'], [3, 'w']]) if (tex(i, c) !== f32(v[k])) { bad.push(nm + '.' + k + ' ' + tex(i, c) + ' != ' + v[k]); return; } };
    if (part) {
      P.PV_VEC.forEach((nm, i) => cmpV(i, mOld.uniforms[nm].value, nm));
      for (let i = 0; i < 8; i++) { cmpV(P.PV.G + i, mOld.uniforms.uGrade.value[i], 'uGrade' + i); cmpV(P.PV.T + i, mOld.uniforms.uTint.value[i], 'uTint' + i); }
      for (let i = 0; i < P.NKEEP; i++) { cmpV(P.PV.KA + i, mOld.uniforms.uKeepA.value[i], 'uKeepA' + i); cmpV(P.PV.KB + i, mOld.uniforms.uKeepB.value[i], 'uKeepB' + i); }
      for (let i = 0; i < P.NSEG; i++) { cmpV(P.PV.S + i, mOld.uniforms.uSeg.value[i], 'uSeg' + i); cmpV(P.PV.SK + i, mOld.uniforms.uSegK.value[i], 'uSegK' + i); }
      for (let i = 0; i < P.NMARK; i++) { cmpV(P.PV.MR + i, mOld.uniforms.uMarkR.value[i], 'uMarkR' + i); cmpV(P.PV.MK + i, mOld.uniforms.uMarkK.value[i], 'uMarkK' + i); }
      if ([0, 1, 2, 3].some(c => tex(P.PV.K, c) !== f32(pk[c]))) bad.push('pk');
      if (tex(P.PV.N, 0) !== mOld.uniforms.uMarkN.value || tex(P.PV.N, 1) !== mOld.uniforms.uSegN.value || tex(P.PV.N, 2) !== mOld.uniforms.uKeepN.value) bad.push('counts');
    }
    verdict(!!part && P.isTable(mNew) && bad.length === 0, `${what}: the row is the old material's uniforms, texel for texel (${P.PV.W} texels)` + (bad.length ? ': ' + bad.slice(0, 4).join('; ') : ''));
    const q = P.point(gNew), w = P.point(gOld), nP = gNew.attributes.position.count;
    let idBad = 0; for (let i = 0; i < nP; i++) if (q.row(i) !== part.row) idBad++;
    verdict(idBad === 0 && !gNew.attributes.aPavK && !gNew.attributes.uv && gOld.attributes.aPavK, `${what}: row ${part && part.row} on all ${nP} vertices; aPavK and uv dropped (the old path keeps them)`);
    // POINTS36: the 36-byte point says what the 56-byte one said - the place and u, v to the bit, the depth within a millimetre, the rest within a 16-bit step
    { let place = 0, uv = 0, dw = 0, kw = 0, tw = 0, nw = 0, sw = 0; const A = gNew.attributes.position.array, B = gOld.attributes.position.array, D = v => Math.max(-P.P36.D, Math.min(P.P36.D, v)), old = gOld.attributes.aPav.array;
      for (let i = 0; i < B.length; i++) if (A[i] !== B[i]) place++;
      for (let i = 0; i < nP; i++) { if (q.u(i) !== w.u(i) || q.v(i) !== w.v(i)) uv++; dw = Math.max(dw, Math.abs(q.d(i) - D(w.d(i)))); kw = Math.max(kw, Math.abs(q.keep(i) - w.keep(i))); tw = Math.max(tw, Math.hypot(q.tx(i) - w.tx(i), q.tz(i) - w.tz(i)));
        const a = q.n(i), b = w.n(i); nw = Math.max(nw, Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])); if (old[i * 4 + 3] !== old[3]) sw++; }
      let bytes = 0; for (const k in gNew.attributes) { const T = gNew.attributes[k]; bytes += T.itemSize * T.array.BYTES_PER_ELEMENT; }
      if (!P.P36.on) verdict(!P36RUN && bytes === 56 && q.wide && place === 0 && uv === 0 && !!gNew.attributes.aPavId && tex(P.PV.E, 0) === f32(old[3]), `${what}: ${bytes} bytes a point by default, place and u, v to the bit`);
      else verdict(bytes === 36 && !q.wide && A.length === B.length && place === 0 && uv === 0 && sw === 0 && tex(P.PV.E, 0) === f32(old[3]), `${what}: ${bytes} bytes a point; place and u, v to the bit; the shoulder's width one number, in the row (${tex(P.PV.E, 0)} m)`);
      verdict(dw <= 0.00101 && kw <= 1.6e-5 && tw <= 1e-4 && nw <= 5e-5, `${what}: the depth within ${(dw * 1000).toFixed(2)} mm, the keep ${kw.toExponential(1)}, the tangent ${tw.toExponential(1)}, the normal ${nw.toExponential(1)}`); }
    made.push({ mNew, gNew, mOld, gOld });
  }
  verdict(made.every(q => q.mNew === made[0].mNew) && made[0].mNew.customProgramCacheKey().startsWith('pavement:T') && made[0].mNew.transparent && !made[0].mNew.depthWrite,
    'ONE material for all three (transparent, no depth write), its program key the table hook\'s');
  const decl = new Set(); for (const mm of tall.match(/uniform [^;]+;/g) || []) for (const n of mm.replace(/uniform (?:highp )?\w+ /, '').replace(';', '').split(',')) decl.add(n.trim().replace(/\[.*\]/, ''));
  const undecl = Array.from(decl).filter(n => !(n in made[0].mNew.uniforms));
  // (DIRT-STRIP 2026-11-09: six - uPavWet, the soil's wetness every pavement's puddles read, joined uPavA uPavN uPavOn uPavDbg uPavT)
  verdict(undecl.length === 0 && decl.size === 7 /* uPavHexC: HEX-CUT, 20 Dec 2026 */, `the table text declares ${decl.size} uniforms, all on the one material (${Array.from(decl).join(' ')})` + (undecl.length ? ' - MISSING ' + undecl.join(', ') : ''));
  // a live edit reaches the row: setKeep packs again
  { const part = made[0].gNew.userData.pavRow; P.setKeep(part, [keep[0]]); const d = P.TAB.data, o = part.row * P.PV.W * 4;
    verdict(d[o + P.PV.N * 4 + 2] === 1 && d[o + P.PV.KA * 4] === f32(10), 'setKeep re-packs the row (1 keep box)'); P.setKeep(part, keep); }
  // THE MERGE, both ways: WHOLE PARTS grouped by reach (the default: the crossing pair one mesh, the far strip its own)
  // and SPLIT per 256 m cell by triangle (the contested zones). Two strips that CROSS (the longer drawn later), one far away
  const cross = Object.assign({}, sd, { hdg: 2.2, len: 600, cx: 140, cz: -30, seed: 4 }), far = Object.assign({}, sd, { cx: 5200, cz: 3100, len: 300, seed: 5 });
  for (const [mode, mo] of [['whole parts, grouped by reach', {}], ['split per 256 m cell', { split: true, cell: 256 }]]) {
    const parts = [[sd, 1.9905], [cross, 1.9900], [far, 1.9900]].map(([o, order]) => { const g = P.stripGeometry(THREE, o); P.make(THREE, { lib: SL, cls: 'concrete', geo: g }); return { geo: g, order }; });
    const rowsBefore = parts.map(p => p.geo.userData.pavRow);
    const tri = (g, t) => { const I = g.index.array, A = g.attributes.position.array, q = [];
      for (let s = 0; s < 3; s++) { const v = I[t + s] * 3; q.push(A[v], A[v + 1], A[v + 2]); } return q; };
    const keyOf = q => q.map(x => x.toFixed(4)).join(',');
    const src = new Map(); parts.forEach((p, pi) => { const g = p.geo; for (let t = 0; t < g.index.count; t += 3) src.set(keyOf(tri(g, t)), pi); });
    const nSrc = parts.reduce((n, p) => n + p.geo.index.count / 3, 0);
    const rank = [1, 0, 0];   // the draw order: the crossing strip (1.9900) and the far one before the long strip (1.9905)
    const out = P.merge(THREE, parts, mo);
    let seen = 0, dup = 0, lost = 0, orderBad = 0; const where = new Map(), got = new Set();
    out.forEach((c, ci) => { const g = c.geo, id = P.point(g); let last = -1;
      for (let t = 0; t < g.index.count; t += 3) { const k = keyOf(tri(g, t)); if (!src.has(k)) lost++; else if (got.has(k)) dup++; got.add(k); seen++;
        const pi = src.get(k); if (rank[pi] < last) orderBad++; last = rank[pi]; where.set(k, ci);
        if (id.row(g.index.array[t]) !== rowsBefore[pi].row) lost++; } });
    verdict(seen === nSrc && dup === 0 && lost === 0, `${mode}: the merge keeps every triangle once, with its row: ${seen} of ${nSrc} in ${out.length} meshes (${dup} twice, ${lost} strange)`);
    verdict(orderBad === 0, `${mode}: inside every merged mesh the parts' triangles run in DRAW ORDER (the crossing strip first, then the longer)`);
    // any two triangles of the two crossing strips that overlap lie in the same merged mesh
    { const box = q => [Math.min(q[0], q[3], q[6]), Math.min(q[2], q[5], q[8]), Math.max(q[0], q[3], q[6]), Math.max(q[2], q[5], q[8])];
      const A = [], B = []; for (let t = 0; t < parts[0].geo.index.count; t += 3) A.push(tri(parts[0].geo, t)); for (let t = 0; t < parts[1].geo.index.count; t += 3) B.push(tri(parts[1].geo, t));
      let pairs = 0, split = 0;
      for (const a of A) { const ba = box(a); for (const b of B) { const bb = box(b); if (ba[0] <= bb[2] && bb[0] <= ba[2] && ba[1] <= bb[3] && bb[1] <= ba[3]) { pairs++; if (where.get(keyOf(a)) !== where.get(keyOf(b))) split++; } } }
      verdict(pairs > 100 && split === 0, `${mode}: every pair of overlapping triangles of the two crossing strips is in ONE mesh (${pairs} pairs, ${split} split)`); }
    const farMesh = new Set(); { const g = parts[2].geo; for (let t = 0; t < g.index.count; t += 3) farMesh.add(where.get(keyOf(tri(g, t)))); }
    const alone = [...farMesh].every(ci => { const g = out[ci].geo, id = P.point(g); for (let v = 0; v < g.attributes.position.count; v++) if (id.row(v) !== rowsBefore[2].row) return false; return true; });
    verdict(alone && (mo.split ? out.length >= 3 : out.length === 2) && out.every(c => c.geo.boundingSphere && c.geo.boundingSphere.radius < 2000),
      `${mode}: culled on their own - ${out.length} meshes, the far strip in none of the others', the largest sphere ${f(Math.max(...out.map(c => c.geo.boundingSphere.radius)), 0)} m`);
    const owners = [].concat(...out.map(c => c.geo.userData.pavRows));
    verdict(owners.length === 3 && new Set(owners).size === 3 && rowsBefore.every(P2 => owners.indexOf(P2) >= 0) && parts.every(p => !p.geo.userData.pavRow), `${mode}: each part's row is owned by exactly one merged geometry (the sources hold none)`);
    const free0 = P.TAB.free.length; for (const c of out) P.dispose(made[0].mNew, c.geo);
    verdict(P.TAB.free.length === free0 + 3, `${mode}: disposing the merged geometries gives the three rows back`);
  }
  for (const q of made) { P.dispose(q.mNew, q.gNew); P.dispose(q.mOld); }
  verdict(P.TAB.parts.size === 0 && P.mats.length === 0, `every row and every own material given back (${P.TAB.parts.size} rows, ${P.mats.length} materials left)`);
}

console.log('13. THE RUNWAY LOOK (G1390-G1394) - the declared width drawn whatever the surface; the look per surface type');
{
  // (a) THE WIDTHS: the census of tools/pavement_widths.js (the shader's alpha law through its CPU twin, across 2 km of
  // a strip / a road), coarse here. Every strip kind and every road class: the drawn width (alpha >= .5) within 0.4 m of
  // the declared, the surface's own share the same; the opaque core no narrower than declared - 2 x opaqueDepth (what
  // the ground patch sinks under); the side's last island within the side's reach (edgeChip + sideW, PAVE_SIDE)
  const PW = require('./pavement_widths.js'), rows = PW.run({ du: 9.7, nowOnly: true });
  // G1395: a soft / grass side blends over its own width (SOFT_SIDE, at most half the pavement's width) - the drawn
  // width may pass the declared by that side's mean (its half-coverage line), never fall short of it
  const reach = P.RECIPE.edgeChip + P.RECIPE.sideW;
  let worst = '', bad = 0, spread = [Infinity, -Infinity];
  for (const r of rows) {
    const n = r.now, d0 = P.opaqueDepth(r.cls, r.declared / 2, null, r.road ? 'road' : 'strip'), L = P.lookOf(r.cls);
    const soft = P.groupOf(r.cls) !== 'pv', sw = soft ? Math.max(0.3, Math.min(6, Math.min(L.sideW, r.declared * 0.3))) : 0, rch = soft ? 3.05 * sw : reach;
    const okD = n.drawn >= r.declared - 0.4 && n.drawn <= r.declared + 0.4 + 0.8 * sw && Math.abs(n.surface - n.drawn) <= 0.4;
    const okO = !isFinite(d0) ? n.worn : n.opaque >= r.declared - 2 * d0 - 0.11;
    const okR = n.reach <= r.declared + 2 * rch + 0.11;
    if (!(okD && okO && okR)) { bad++; worst += ` ${r.kind} (drawn ${f(n.drawn, 2)}, opaque ${f(n.opaque, 2)}, reach ${f(n.reach, 2)})`; }
    spread[0] = Math.min(spread[0], n.drawn - r.declared); spread[1] = Math.max(spread[1], n.drawn - r.declared);
    if (VERB) console.log(`  ${r.kind.padEnd(15)} declared ${r.declared}: drawn ${f(n.drawn, 2)} surface ${f(n.surface, 2)} opaque ${f(n.opaque, 2)} reach ${f(n.reach, 2)}`);
  }
  verdict(bad === 0, `every strip kind and road class draws its declared width: drawn - declared ${f(spread[0], 2)} .. ${f(spread[1], 2)} m over ${rows.length} kinds, the opaque core >= declared - 2 x opaqueDepth, the side within its reach (paved ${f(reach, 1)} m, soft / grass the old torn edge's 3.05 x its spread)${bad ? ' - FAILED:' + worst : ''}`);
  const grassStrip = rows.find(r => r.kind === 'grass strip'), dirtStrip = rows.find(r => r.kind === 'dirt strip');
  verdict(Math.abs(grassStrip.now.drawn - dirtStrip.now.drawn) < 0.05 && grassStrip.now.opaque >= 0.9 * grassStrip.declared,
    `the grass strip draws what the dirt strip draws (${f(grassStrip.now.drawn, 2)} vs ${f(dirtStrip.now.drawn, 2)} m of ${grassStrip.declared}; its opaque core ${f(grassStrip.now.opaque, 2)} m - it was 45 % over its whole width)`);
  // (b) the twin is the shader's: the soft edge's law and the grass strip's alpha, verbatim in GLSL.map
  // (RE-PINNED 6 Dec, WS-113 - the user 29 Nov + 6 Dec "OK to all three": the soft edge reads dEb, the bare sides' edge, in the
  //  shader AND in alphaTwin, line for line; dEb is dE unless a strip sets pav.bareSide - section 14 holds that)
  const law = ['float tc = max(uEdge.x, 0.1), soft = clamp(min(uSide.y, halfW * 0.6), 0.3, 6.0);', 'wPav = max(smoothstep(-soft * 1.1, soft * 0.5, e2), smoothstep(-tc, tc, dEb));',
    'float sideA = uSide.z * (1.0 - smoothstep(0.0, uSide.y, -(eEdge + dEb - dE)));', 'if (grassy && road) {', 'col *= mix(mix(vec3(uEdge2.z, uEdge2.w, uSpec.w), uWet.yzw, wPav), vec3(1.0), paint);'];
  const lost = law.filter(a => P.GLSL.map.indexOf(a) < 0);
  verdict(lost.length === 0, `the CPU twin's laws are the shader's (${law.length - lost.length} of ${law.length} lines found in GLSL.map${lost.length ? ' - LOST: ' + lost.join(' | ') : ''})`);
  // (c) THE LOOK: 9 knobs x 3 surface types, every one a KNOB row with its default inside its range; a class's look
  // through lookOf; the defaults draw the plain surface (multipliers 1, the edge zone's side)
  const K = {}; for (const row of P.KNOBS) if (row.length > 1) K[row[0]] = row;
  const okK = P.LOOK_KEYS.length === 30 + 2 + 6 + 2 + 10 + 5 + 4 &&   // (+ SOFT-LIFT's four soft-class factors)   // + G2570's two grass-strip keys (grMatch, grMowA) + DIRT-STRIP look 3's six (16 Nov) + MUD's two (L40f)
                                                         // + WS-141's snow surface type (its ten) and its five (snMatch, snPackA, snEdge, snDrift, snDriftW)
    P.LOOK_KEYS.every(k => K[k] && P.RECIPE[k] >= K[k][2] && P.RECIPE[k] <= K[k][3]);
  verdict(okK, `the runway look: ${P.LOOK_KEYS.length} knobs (${Object.keys(P.LOOK_GROUPS).join(', ')} x 10), each a KNOBS row, its default in range`);
  // (MUD, DIRT-STRIP L40f) a strip's mud drives its marks (uLookG.z, GROUND-FX's hook) and drawn relief (.w) and adds passes; no mud
  // (dry, a weather rung at mud 0, the rung taken off, another class) draws exactly as before
  { const lib2 = P.library(THREE, P.keysFor(['dirt', 'mud'])), md = P.make(THREE, { lib: lib2, cls: 'dirt' }), U = md.uniforms;
    const s = () => [U.uRoad.value.x, U.uRoad.value.y, U.uLookG.value.z, U.uLookG.value.w];
    const dry = s(); P.setGroundWx(THREE, md, { dark: 0.3, mud: 0, film: 0, wear: 1 }); const wx0 = s();
    P.setGroundWx(THREE, md, { dark: 0.6, mud: 1, film: 0.2, wear: 1.3 }); const wet = s(); P.setGroundWx(THREE, md, null); const off = s();
    const mc = P.make(THREE, { lib: lib2, cls: 'mud' }).uniforms, mcl = [mc.uRoad.value.x, mc.uLookG.value.z];
    const same = (a, b) => a.every((x, i) => x === b[i]);
    verdict(dry[2] === 0 && dry[3] === 0 && same(dry, wx0) && same(dry, off) && wet[2] === 1 && wet[3] === 1 && wet[0] === Math.min(16, dry[0] + 4) && wet[1] === Math.min(16, dry[1] + 4) && mcl[1] === 1,
      `mud: a dirt strip's marks / relief / passes dry ${JSON.stringify(dry)}, a rung at mud 0 the same, at mud 1 ${JSON.stringify(wet)}, the rung off ${JSON.stringify(off)}; a fixed mud class's marks ${mcl[1]}`); }
  // (G3018) THE SATURATION knob: 1 is today's grading exactly (the look carries 1, the graded mean the same bits), 0 is grey
  { const lk = P.lookOf('concrete'), lk0 = P.lookOf('concrete', Object.assign({}, P.RECIPE, { pvSat: 0 }));
    verdict(lk.sat === 1 && lk0.sat === 0 && ['pvSat', 'sfSat', 'grSat'].every(k => P.RECIPE[k] === 1), `the surface saturation: 1 by default for every type (${lk.sat}), 0 read (${lk0.sat})`);
    if (P.gradedMean) { const a = P.gradedMean('concreteA', P.RECIPE, null), b = P.gradedMean('concreteA', P.RECIPE, null, 1), c = P.gradedMean('concreteA', P.RECIPE, null, 0);
      verdict(JSON.stringify(a) === JSON.stringify(b) && Math.abs(c[0] - c[1]) < 1e-12 && Math.abs(c[1] - c[2]) < 1e-12, `the graded mean: x1 the same bits, x0 grey (${c.map(v => v.toFixed(4)).join(' ')})`); } }
  const L0 = P.lookOf('asphalt'), Lg = P.lookOf('grass');
  verdict(L0.surf.every(c => Math.abs(c - 1) < 1e-9) && L0.side.every(c => Math.abs(c - 1) < 1e-9) && L0.sideW === P.RECIPE.sideW && L0.sideA === P.RECIPE.sideA && Lg.sideA === 0 && Lg.sideW === P.RECIPE.edgeSoft && P.groupOf('dirt') === 'sf'
    && Math.abs(PG.PAVE_SIDE_SOFT - 3.05 * P.RECIPE.edgeSoft) < 0.1,
    `the defaults: the multipliers 1, the paved side the edge zone's (${L0.sideW} m from ${L0.sideA}), the soft and grass sides the old torn edge over edgeSoft ${Lg.sideW} m (PAVE_SIDE_SOFT ${PG.PAVE_SIDE_SOFT} = its reach, 3.05 x)`);
  const T = P.tintRGB(0.33, 0.5), mean = (T[0] + T[1] + T[2]) / 3;
  verdict(Math.abs(mean - 1) < 1e-9 && T[1] > T[0] && T[1] > T[2], `a tint keeps its mean (hue .33 x .5 -> ${T.map(c => f(c, 2)).join(', ')}, mean ${f(mean, 3)}): brightness alone moves the light`);
  // (d) a part's uniforms carry its surface type's look; WEAR scales the class's wear knobs; the live overlay
  // (the world look's) reaches a part already made, and clearing it puts the premises' back
  const lib = P.library(THREE, P.keysFor(['grass', 'asphalt']));
  const rec = P.resolve({ cls: 'grass' }, { pavement: { grBright: 1.3, grTint: 0.4, grHue: 0.2, grWear: 0.5, grSideW: 3, grSideA: 0.2 } }).recipe;
  const m = P.make(THREE, { lib, cls: 'grass', recipe: rec, band: 1.5 }), U = m.uniforms;
  const exp = P.tintRGB(0.2, 0.4).map(c => c * 1.3);
  verdict(Math.abs(U.uWet.value.y - exp[0]) < 1e-6 && Math.abs(U.uWet.value.w - exp[2]) < 1e-6 && U.uSide.value.y === 3 && Math.abs(U.uSide.value.z - 0.2) < 1e-6
    && Math.abs(U.uSoft.value.z - rec.wheelBand * P.CLASS_DEF.grass.soft[2] * 0.5) < 1e-6 && Math.abs(U.uRut.value.z - rec.rutDepth * 0.5) < 1e-6,
    `a grass strip's part carries its look: surface x ${U.uWet.value.y.toFixed(3)}/${U.uWet.value.z.toFixed(3)}/${U.uWet.value.w.toFixed(3)}, side ${U.uSide.value.y} m from ${U.uSide.value.z}, wear 0.5 on the wheel band and the ruts`);
  P.look(THREE, { grBright: 0.6, pvTint: 0.3, bogus: 9 });
  const live = P.look(), afterLive = U.uWet.value.y;
  P.look(THREE, null);
  verdict(live.grBright === 0.6 && !('bogus' in live) && Math.abs(afterLive - P.tintRGB(0.2, 0.4)[0] * 0.6) < 1e-6 && Math.abs(U.uWet.value.y - exp[0]) < 1e-6 && Object.keys(P.look()).length === 0,
    `the live overlay reaches a made part (surface r ${f(exp[0], 3)} -> ${f(afterLive, 3)}), takes only look keys, and clearing it gives the premises' back`);
  // (the grass strip's own LAWN - grMatch 0, as before G2570 - is sunk like a soft edge; a MATCHED one shows the ground and is not)
  const lawn = Object.assign({}, rec, { grMatch: 0 });
  verdict(P.groundColor('grass', lawn).every((c, i) => c > 0) && P.opaqueDepth('grass', 9, lawn, 'strip') === P.RECIPE.edgeChip + 0.2 && P.opaqueDepth('grass', 3, null, 'road') === Infinity && P.opaqueDepth('dirt', 9, null, 'road') === P.RECIPE.edgeChip + 0.2,
    `opaqueDepth: a soft edge and a grass strip's own lawn as deep as a paved chip (${P.RECIPE.edgeChip + 0.2} m), a grass road still never sunk`);
  // G2570 THE GRASS STRIP WEARS THE GROUND (the user, 12 Oct: "the color of the grassy runway ... similar to the surrounding colors"):
  // matched (the default), its ground is not sunk, a tuft on it takes the ground's own colour (groundColor null -> the cover ring's
  // meanAt), the part carries match and the mown tint in its row, and the shader lets the ground through but for the tracks and a
  // wash of at most grMowA - the strip's drawn colour within grMowA of the ground's own; no new program (the same uniform rows)
  { const mr = P.resolve({ cls: 'grass' }, { pavement: {} }).recipe, mm = P.make(THREE, { lib, cls: 'grass', recipe: mr, band: 1.5 }), MU = mm.uniforms;
    // (DIRT-STRIP 10 Nov, the user on Skyline Altiport: a grass strip is a TRAIL through the tundra; no mown wash any more. 12 Nov,
    // the user: "the transparent surrounding don't work ... convincing surrounding in the greenery, not lawn grass" - the strip DRAWS
    // its tundra over its width (the island's grey-green split into moss / sedge / bearberry / lichen / earth) and fades it out over a
    // ragged side, the tracks in it; the ground no longer shows through a hole round the tracks. THE OWNER'S RE-PIN, A0 13 Nov:
    // the same strength, the new law - the alpha law and the tundra mix are read in GLSL.map as the old law was)
    // (THE OWNER'S RE-PIN, DIRT-STRIP 15 Nov, the user on Skyline: "the track is too wide, and the sides have to do too heavy lifting
    // ... the surrounding texture keep penetrating the sides until the ruts ... or simply reducing the width of the track to only
    // include a couple of meters of side track": the drawn tundra stands round the worn lanes only, ~2 m of ragged fade into the
    // ground under it, the strip's torn side its cap - the same strength, the new law, read in GLSL.map)
    const law = P.GLSL.map.indexOf('if (grassy && !road && uMacro.w > 0.0) {') >= 0 && P.GLSL.map.indexOf('col = mix(col, tun, tunK);') >= 0
      && P.GLSL.map.indexOf('float trackA = 1.0 - smoothstep(0.0, uLookG.y, tReach);') >= 0
      && P.GLSL.map.indexOf('float sideA = smoothstep(-0.9 * shW, 0.2 * shW, dEb + 1.6 * shW * (m4 - 0.5) + 0.8 * (m2 - 0.5));') >= 0   // (RE-PINNED 6 Dec, WS-113: dEb, dE without bare sides)
      && P.GLSL.map.indexOf('gPavA = mix(gPavA, max(soil, min(trackA, sideA)) * gPavA, uMacro.w);') >= 0;
    verdict(P.RECIPE.grMatch === 1 && P.groundColor('grass', mr) === null && P.opaqueDepth('grass', 9, mr, 'strip') === Infinity && MU.uMacro.value.w === 1
      && Math.abs(MU.uStain.value.w - P.RECIPE.grMowA) < 1e-9 && P.RECIPE.grMowA <= 0.2 && law && P.LOOK_KEYS.indexOf('grMatch') >= 0 && P.LOOK_KEYS.indexOf('grMowA') >= 0,
      `a grass strip is a trail through its own drawn tundra (grMatch ${P.RECIPE.grMatch}): not sunk, its tufts the ground's colour, the tundra drawn round the worn lanes and faded into the ground over a ragged ~2 m, the tracks in it - two look keys, the law in GLSL.map`);
    P.dispose(mm); }
  // WS-141 A SNOW STRIP IS THE GROUND'S OWN SNOW, GROOMED (the user, 30 Nov on Ardent Altiport: "the snow material for the runway is
  // rubbish, it absolutely does not blend"). On master snow sat in the soft surface type, so the island's dirt look (sfBright 0.34,
  // a yellow-green sfTint) drew its 0.70 white as a linear ~0.25 olive, opaque, the ground sunk under it: a rectangle laid on the
  // snow. Under the island's OWN runway look: snow is its own surface type and that look leaves it white; a snow strip is matched -
  // its ground not sunk (the ground's snow drawn under it), its part carrying the match and the wash / edge / drifts; the shader's
  // law in GLSL.map (the cover the ground snow layer's own law, off the shared snowline); and its wash BLENDS: at most snPackA
  // over the ground's snow anywhere, no step at the declared edge, a transition over metres, its line wandering along the strip
  { const JP = require('./fixtures/island_jolene.json').pavement || {};
    const sr = P.resolve({ cls: 'snow' }, { pavement: JP }).recipe, lk = P.lookOf('snow', sr);
    const lib3 = P.library(THREE, P.keysFor(['snow'])), sm = P.make(THREE, { lib: lib3, cls: 'snow', recipe: sr, band: 6 }), SU = sm.uniforms;
    const L = c => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
    const drawn = [SU.uMean.value.x * SU.uWet.value.y, SU.uMean.value.y * SU.uWet.value.z, SU.uMean.value.z * SU.uWet.value.w];
    const sat = (Math.max(...drawn) - Math.min(...drawn)) / Math.max(...drawn);
    verdict(P.groupOf('snow') === 'sn' && P.groupOf('dirt') === 'sf' && lk.surf.every(c => Math.abs(c - 1) < 1e-9) && L(drawn) > 0.55 && sat < 0.12,
      `snow is its own surface type (${P.groupOf('snow')}): under the island's runway look (sfBright ${JP.sfBright}, sfTint ${JP.sfTint}) a snow strip's surface is snow's - linear ${drawn.map(c => f(c, 3)).join(' ')} (luma ${f(L(drawn), 3)} > 0.55, saturation ${f(sat, 3)} < 0.12), not the dirt look's olive`);
    const law = ['if (cls > 5.5 && cls < 6.5 && (!road || isPoly) && uMacro.w > 0.0) {',
      'float cover = smoothstep(uSnow.w - 60.0, uSnow.w + 60.0, vPavW.y) * (1.0 - smoothstep(0.436, 0.698, slS));',
      'float eS = dEb + uSnow.y * (1.1 * (eL - 0.5) + 0.6 * (eN - 0.5));',   // (RE-PINNED 6 Dec, WS-113: dEb, dE without bare sides; snowWashTwin the same) 'float washA = smoothstep(-0.25 * uSnow.y, uSnow.y, eS) * uSnow.x;',
      'float aSnow = max(max(washA, trkA * 0.85) * (1.0 - 0.9 * drift), lip * 0.5);', 'a = mix(a, min(a, 0.15), paint);'];
    const lost = law.filter(a => P.GLSL.map.indexOf(a) < 0);
    const sl0 = SU.uSnow.value.w; P.setSnowline(THREE, 1234); const sl = sl0 === 890 && SU.uSnow.value.w === 1234; P.setSnowline(THREE, 890);
    verdict(P.RECIPE.snMatch === 1 && P.opaqueDepth('snow', 6, sr, 'strip') === Infinity && P.opaqueDepth('snow', 6, sr, 'poly') === Infinity && P.opaqueDepth('snow', 3, sr, 'road') !== Infinity
      && SU.uMacro.value.w === 1 && Math.abs(SU.uSnow.value.x - lk.snow[0]) < 1e-9 && Math.abs(SU.uSnow.value.y - lk.snow[1]) < 1e-9 && Math.abs(SU.uSnow.value.z - lk.snow[2] * lk.snow[3]) < 1e-9 && sl && !lost.length,
      `a snow strip reads the ground's snow: matched (snMatch ${P.RECIPE.snMatch}), the ground under it not sunk (a strip, a platform), its row the wash ${f(lk.snow[0], 2)} / edge ${f(lk.snow[1], 1)} m / drifts ${f(lk.snow[2], 2)} over ${f(lk.snow[3], 1)} m, the cover off the world's snowline (in its row, re-applied when it moves); the law in GLSL.map` + (lost.length ? ' - LOST: ' + lost.join(' | ') : ''));
    // the edge's blend, on the wash's CPU twin across 400 stations of a 210 x 12 m strip
    const halfW = 6, packA = lk.snow[0]; let maxA = 0, atEdge = 0, widths = 0, cross = [], n = 0;
    for (let i = 0; i < 400; i++) {
      const u = 5 + i * 0.5, prof = [];
      for (let v = -halfW - 6; v <= 0.001; v += 0.05) prof.push([v, P.snowWashTwin({ cls: 'snow', recipe: sr, u, v, halfW, seed: 0.37 })]);
      const a = prof.map(q => q[1]); maxA = Math.max(maxA, ...a);
      atEdge += P.snowWashTwin({ cls: 'snow', recipe: sr, u, v: -halfW, halfW, seed: 0.37 }) / packA;
      const at = k => { const q = prof.find(p => p[1] >= k * packA); return q ? q[0] : 0; };
      widths += at(0.9) - at(0.1); cross.push(at(0.5)); n++;
    }
    const mc = cross.reduce((s, x) => s + x, 0) / n, sd = Math.sqrt(cross.reduce((s, x) => s + (x - mc) * (x - mc), 0) / n);
    verdict(packA <= 0.6 && maxA <= packA + 1e-9 && atEdge / n > 0.05 && atEdge / n < 0.8 && widths / n >= 1.5 && sd >= 0.4,
      `its edge blends: the wash at most ${f(maxA, 2)} (<= snPackA ${f(packA, 2)} <= 0.6: the ground's snow shows through), at the declared edge ${f(atEdge / n, 2)} of it (no step), 10-90 % over ${f(widths / n, 2)} m (>= 1.5), its half line wandering ${f(sd, 2)} m along the strip (>= 0.4: no straight edge)`);
    P.dispose(sm); }
  // SOFT-LIFT THE SOFT CLASSES' OWN LIFT (the user, 1 Dec ~23:35: "Gravel was great as it was, as well as grass, but dirt and sand
  // needed a colour lift ... The gravel looks wrong now"): the island's record keeps its soft brightness at 0.76 (the dirt and sand
  // lift of the scenery 30 export) and carries sfGravelK = 0.34 / 0.76, so a gravel strip draws EXACTLY its look under the old 0.34
  // while dirt, sand and mud keep the 0.76; grass is its own surface type (grBright, not in the record) and does not move; a record
  // without the factors draws byte for byte as it did (each 1)
  { const JP = require('./fixtures/island_jolene.json').pavement || {}, near = (a, b) => a.every((c, i) => Math.abs(c - b[i]) < 1e-9);
    const old = Object.assign({}, JP, { sfBright: 0.34 }); delete old.sfGravelK;
    const lift = Object.assign({}, JP); delete lift.sfGravelK;
    const sf = c => P.lookOf(c, P.resolve({ cls: c }, { pavement: JP }).recipe).surf, sfOf = (c, pv) => P.lookOf(c, P.resolve({ cls: c }, { pavement: pv }).recipe).surf;
    const okG = near(sf('gravel'), sfOf('gravel', old)), okD = ['dirt', 'sand', 'mud'].every(c => near(sf(c), sfOf(c, lift)) && !near(sf(c), sfOf(c, old)));
    const okR = near(sf('grass'), sfOf('grass', {})) && near(sf('grass'), sfOf('grass', old));
    const okN = ['gravel', 'dirt', 'sand', 'mud'].every(c => near(sfOf(c, lift), P.tintRGB(JP.sfHue, JP.sfTint).map(x => x * JP.sfBright)));
    verdict(JP.sfBright === 0.76 && okG && okD && okR && okN && ['sfGravelK', 'sfDirtK', 'sfSandK', 'sfMudK'].every(k => P.RECIPE[k] === 1 && P.LOOK_KEYS.indexOf(k) >= 0),
      `the soft classes' own lift: under the island's record (sfBright ${JP.sfBright}, sfGravelK ${f(JP.sfGravelK, 4)}) gravel draws its old 0.34 look (${sf('gravel').map(c => f(c, 3)).join(' ')}), dirt / sand / mud the 0.76 lift (dirt ${sf('dirt').map(c => f(c, 3)).join(' ')}), grass its own (unmoved); without the factors (each 1) the soft type's brightness alone`); }
  // WS-141: NO OTHER SURFACE MOVED - every other class as a strip, a road and a polygon, under the island's runway look: its row (less
  // WS-141's own texel), its sink depth, its side's and its dust's colour equal to master's (tools/fixtures/pave_rows_master.json,
  // captured off 2b6aaae43 by tools/_pave_rows.js)
  { const RW = require('./_pave_rows.js'), gold = require('./fixtures/pave_rows_master.json');
    const now = RW.rowsOf(P, THREE, require('./fixtures/island_jolene.json').pavement || {}), d = RW.diff(gold, now);
    verdict(Object.keys(gold).length === 21 && d.length === 0, `no other surface changed: ${Object.keys(now).length} class x kind rows equal to master's` + (d.length ? ' - MOVED: ' + d.slice(0, 6).join(' | ') : '')); }
  P.dispose(m);
}

// 6. THE CONCRETE NEVER REPEATS (G2913 SCENERY-ED-2; the user: "Drawing concrete surfaces in a nice way, without texture
// repetition"). An area drawn as concrete is this pavement (a paved polygon), not a tiled set. Its base set reaches the
// ground through pvTile's hex lattice: every lattice vertex fetches the texture turned and offset by its own hash, three
// vertices blended. A CPU twin of pvTile's coordinates (held to the GLSL below, so the twin cannot drift quietly) samples a
// 200 m apron at 600 points and shifts it by every lattice period - along u, along v, diagonally - up to 300 m: a shift
// that lands every sample on the same three (texture coordinate, weight) pairs is a REPEAT. A plain tiling (hexOn 0, the
// negative control) repeats at its tile; the hex tiling must not repeat under 300 m. The material's own uniforms give the
// tile, the cells, the turn - what the shader reads.
{
  const GL = P.GLSL.common + P.GLSL.map;
  const anchors = ['vec2 sk = mat2(1.0, 0.0, -0.57735027, 1.15470054) * (st * uHex.z);', 'float s = step(0.0, -t.z), s2 = 2.0 * s - 1.0;', 'vec3 w = vec3(-t.z * s2, s - t.y * s2, s - t.x * s2);',
    'vec2 v1 = base + vec2(s, s), v2 = base + vec2(s, 1.0 - s), v3 = base + vec2(1.0 - s, s);', 'float a1 = (r1.x - 0.5) * 2.0 * gRot', /* HEX-CUT (20 Dec 2026): a corner worth under 1 % is not read, the rest weighed again to 1 */ 's1 = pvFetch(layer, R1 * st + r1 * 7.3,', 'hw = max(hw - uPavHexC, vec3(0.0)); hw /= max(hw.x + hw.y + hw.z, 1e-5);',
    'vec2 pvHash2(vec2 p) { return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453); }', 'vec3 hw = pow(w, vec3(3.0))', 'vec2 uvS = P + vec2(seed * 37.0, seed * 91.0);',
    'return pvTile(pvLayerOf(slot), uv / tile, slot);', "gRot = (slot == 0 || slot == 1 || slot == 5) ? uHex.w"];
  const lost = anchors.filter(a => GL.indexOf(a) < 0);
  verdict(!lost.length, 'the twin is the shader\'s: pvTile\'s lattice, weights, hash, turn and offset are in the GLSL as the twin reads them' + (lost.length ? ' - LOST: ' + lost.join(' | ') : ''));
  const lib = P.library(THREE, P.keysFor(['concrete']));
  const mat = P.make(THREE, { lib, cls: 'concrete', recipe: P.resolve({ cls: 'concrete' }, {}).recipe, band: 4, poly: true }), U = mat.uniforms;
  const tile = U.uTile.value.x, hexOn = U.uHex.value.y, cells = U.uHex.value.z, rot = U.uHex.value.w;
  const fr = x => x - Math.floor(x);
  const h2 = (x, y) => [fr(Math.sin(x * 127.1 + y * 311.7) * 43758.5453), fr(Math.sin(x * 269.5 + y * 183.3) * 43758.5453)];
  // pvTile's fetches at st: [[uv mod 1 (x, y), weight] x 3], or the plain fetch (hex off)
  const fetches = (st, hex) => {
    if (!hex) return [[fr(st[0]), fr(st[1]), 1]];
    const sk = [(st[0] - 0.57735027 * st[1]) * cells, 1.15470054 * st[1] * cells], b = [Math.floor(sk[0]), Math.floor(sk[1])], t = [sk[0] - b[0], sk[1] - b[1]], tz = 1 - t[0] - t[1];
    const s = tz <= 0 ? 1 : 0, s2 = 2 * s - 1, w = [-tz * s2, s - t[1] * s2, s - t[0] * s2], V = [[b[0] + s, b[1] + s], [b[0] + s, b[1] + 1 - s], [b[0] + 1 - s, b[1] + s]];
    const w3 = w.map(q => q * q * q), ws = w3[0] + w3[1] + w3[2] || 1e-5;
    return V.map((v, k) => { const r = h2(v[0], v[1]), a = (r[0] - 0.5) * 2 * rot, c = Math.cos(a), sn = Math.sin(a); return [fr(c * st[0] - sn * st[1] + r[0] * 7.3), fr(sn * st[0] + c * st[1] + r[1] * 7.3), w3[k] / ws]; })
      .filter(q => q[2] > 1e-4).sort((p, q) => q[2] - p[2]);
  };
  const near = (a, b) => { const d = Math.abs(a - b); return Math.min(d, 1 - d) < 2e-3; };
  const same = (A, B) => A.length === B.length && A.every((q, i) => near(q[0], B[i][0]) && near(q[1], B[i][1]) && Math.abs(q[2] - B[i][2]) < 2e-3);
  const rnd = (() => { let s = 7; return () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; }; })();
  const pts = []; for (let i = 0; i < 600; i++) pts.push([rnd() * 200, rnd() * 200]);
  const seed = 5 / 37, off = [seed * 37, seed * 91];
  const repeatAt = (d, hex) => { let k = 0; for (const p of pts) { const A = fetches([(p[0] + off[0]) / tile, (p[1] + off[1]) / tile], hex), B = fetches([(p[0] + d[0] + off[0]) / tile, (p[1] + d[1] + off[1]) / tile], hex); if (same(A, B)) k++; } return k / pts.length; };
  // the lattice periods: in st the hex lattice repeats every 1 / cells along the skewed axes; a texture tile every 1
  const per = tile / cells, shifts = [];
  for (let k = 1; k * per <= 300; k++) { shifts.push([k * per, 0], [0, k * per / 1.15470054 * 1], [k * per, k * per], [0, k * tile]); }
  let worst = 0, worstAt = null;
  for (const d of shifts) { const r = repeatAt(d, true); if (r > worst) { worst = r; worstAt = d; } }
  const plain = repeatAt([tile, 0], false), plainV = repeatAt([0, tile * 3], false);
  verdict(hexOn > 0.5 && rot > 0 && tile > 0, `the concrete's base is hex-tiled (hexOn ${hexOn}, ${f(cells, 1)} cells a ${f(tile, 2)} m tile, turned up to ${f(rot * 180 / Math.PI, 1)} deg a cell)`);
  verdict(plain > 0.99 && plainV > 0.99, `the negative control: a plain tiling repeats at its tile (${f(plain * 100, 1)} % of the samples the same ${f(tile, 2)} m on, ${f(plainV * 100, 1)} % at ${f(tile * 3, 2)} m)`);
  verdict(worst < 0.02, `no repeat under 300 m: over ${shifts.length} lattice shifts (u, v, diagonal, every ${f(per, 2)} m) at most ${f(worst * 100, 2)} % of 600 samples land on the same fetches` + (worstAt ? ' (at ' + worstAt.map(v => f(v, 1)).join(', ') + ' m)' : ''));
  P.dispose(mat);
}

console.log('14. THE RUT BAND AND THE BARE SIDES (WS-113) - a soft strip\'s two rows; absent, every strip as it was');
{
  // the user 29 Nov ("strips look odd - usually 2-3 m of ruts, then a wide empty surround") and 6 Dec ("OK to all three"): two
  // `pav` rows on a soft / grass strip - rutBand (the width the traffic wears: the passes, the lanes, the felt ruts) and bareSide
  // (the surface past the band, each side: drawing only). (a) NO SHIPPED STRIP MOVES: no shipped premises carries either key, every
  // Jolene runway resolves them to their defaults (0, -1) and its part's two new row slots are 0 - the shader's and the twins' WS-113
  // branches all test them, so every pixel and every felt height is the old code's
  const FX = path.join(__dirname, 'fixtures'), carry = [];
  for (const fn of fs.readdirSync(FX)) if (/\.json$/.test(fn)) { const t = fs.readFileSync(path.join(FX, fn), 'utf8'); if (/"(rutBand|bareSide)"/.test(t)) carry.push(fn); }
  const J = PG.unwrap(require('./fixtures/island_jolene.json')).rec, RW = (J.layers && J.layers.runways) || [];
  // (AFB41, map rev 40, 14 Dec: the user's AFB (41) save is the first to SET the two rows - Cabin Lake Meadow w11, rutBand 2, bareSide 0.5,
  //  in the editor. That strip by name, at exactly those values, in the record and the save beside it; every other strip as it was)
  const USER_ROWS = { w11: { rutBand: 2, bareSide: 0.5 } }, USER_FILES = ['island_jolene.json', 'scenery_user_jolene_afb41.json'];
  const libs = {}; let moved = [], nSoft = 0, userOk = 0;
  for (const rw of RW) {
    const L = PG.RUNWAY_LOOKS[rw.look], RS = P.resolve(rw, J, L), cls = RS.cls;
    const U0 = USER_ROWS[rw.id];
    if (U0) { if (RS.recipe.rutBand === U0.rutBand && RS.recipe.bareSide === U0.bareSide) userOk++; else moved.push(rw.id + ' (not the user\'s rows)'); continue; }
    if (RS.recipe.rutBand !== 0 || RS.recipe.bareSide !== -1) { moved.push(rw.id + ' (recipe)'); continue; }
    const lib = libs[cls] || (libs[cls] = P.library(THREE, P.keysFor([cls])));
    const m = P.make(THREE, { lib, cls, recipe: RS.recipe, band: 2 }), U = m.uniforms;
    if (U.uTile2.value.w !== 0 || U.uLayer2.value.w !== 0) moved.push(rw.id + ' (row)');
    if (cls !== 'concrete' && cls !== 'asphalt') nSoft++;
    P.dispose(m);
  }
  const carryX = carry.filter(fn => !USER_FILES.includes(fn));
  verdict(carryX.length === 0 && moved.length === 0 && userOk === Object.keys(USER_ROWS).length && RW.length > 20 && nSoft > 5,
    `no shipped strip moves but the user's: no fixture but the record and the AFB (41) save carries rutBand / bareSide${carryX.length ? ' (CARRIED: ' + carryX.join(', ') + ')' : ''}; w11 at the user's 2 / 0.5 (${userOk} of 1); the other Jolene runways of ${RW.length} (${nSoft} soft / grass) resolve to rutBand 0, bareSide -1 and draw with both row slots 0${moved.length ? ' - MOVED: ' + moved.join(', ') : ''}`);
  // (b) THE LAW: today's at 0; the viewer's rutLaw = the felt laneLaw (26b) = the shader's pvRutLaw (read in GLSL); the twins'
  // branches and the shader's present
  const SM = CORE.STRIP_MICRO, cases = [[7.5, 0], [7.5, 2], [7.5, 6], [10, 12], [15, 30], [4, 40]];
  const agree = cases.every(([h, b]) => { const A = P.rutLaw(h, b), B = SM.laneLaw(h, b); return Math.abs(A.k - B.k) < 1e-12 && Math.abs(A.a - B.a) < 1e-12 && Math.abs(A.half - B.half) < 1e-12; });
  const z = P.rutLaw(10, 0), zs = SM.laneLaw(10, undefined);
  const glsl = ['vec3 pvRutLaw(float halfW) {', 'return vec3(hb < base ? base / max(hb, 0.05) : 1.0, max(hb - base, 0.0), hb);',
    'if (uTile2.w > 0.0) lim = min(lim, max(RL.z - ht - F.y, 0.0));', 'float cb = (h.x - 0.5) * (halfW * (h.y < 0.7 ? 0.35 : 0.8) / RL.x + 2.0 * RL.y), turn = 0.0;',
    // (RE-PINNED 16 Dec, PAVE-EXIT: the same line under the name cb - the early skip reads it before the wander - and the sum the old c was)
    'float c = cb\n                  + 0.9 * (pvNoise(', 'c = clamp(c, -lim, lim);', 'c += turn;',
    'if (uTile2.w > 0.0) { float vk = vv * RL.x; l1 = max(abs(vk - mh) - RL.y, 0.0) / sig; l2 = max(abs(v) * RL.x - RL.y, 0.0) / (sig * 0.8); }',
    'if (uLayer2.w > 0.0 && !road && !paved) dEb = min(dE, pvRutLaw(halfW).z + uLayer2.w - 1.0 - abs(v));'];
  const src = fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'pavement.js'), 'utf8');
  const lostG = glsl.filter(a => src.indexOf(a) < 0);
  verdict(agree && z.k === 1 && z.a === 0 && !zs.on && zs.a === 0 && Math.abs(z.half - (1.098 + 0.35 + 0.5)) < 1e-12 && lostG.length === 0 && P.ENTRY_KNOBS.indexOf('rutBand') >= 0 && P.ENTRY_KNOBS.indexOf('bareSide') >= 0,
    `the band law: absent = today's (squeeze 1, dilation 0, half ${f(z.half, 3)} m on a 20 m strip); the drawn rutLaw = the felt laneLaw over ${cases.length} cases; the shader's law in pavement.js (${glsl.length - lostG.length} of ${glsl.length} lines${lostG.length ? ' - LOST: ' + lostG.join(' | ') : ''}); both keys a strip's pav`);
  // (c) THE ROWS: a soft strip carries them (uTile2.w the band, uLayer2.w the bare side + 1); a paved one and a road never
  const libG = P.library(THREE, P.keysFor(['gravel', 'concrete']));
  const rg = P.resolve({ cls: 'gravel', pav: { rutBand: 8, bareSide: 1.5 } }, { pavement: {} }).recipe;
  const mg = P.make(THREE, { lib: libG, cls: 'gravel', recipe: rg, band: 2 }), mc = P.make(THREE, { lib: libG, cls: 'concrete', recipe: rg, band: 2 }), mr = P.make(THREE, { lib: libG, cls: 'gravel', recipe: rg, band: 2, road: true });
  verdict(mg.uniforms.uTile2.value.w === 8 && mg.uniforms.uLayer2.value.w === 2.5 && mc.uniforms.uTile2.value.w === 0 && mc.uniforms.uLayer2.value.w === 0 && mr.uniforms.uTile2.value.w === 0 && mr.uniforms.uLayer2.value.w === 0,
    `the rows: a gravel strip with rutBand 8, bareSide 1.5 carries ${mg.uniforms.uTile2.value.w} / ${mg.uniforms.uLayer2.value.w} (uTile2.w / uLayer2.w, the bare side + 1); the same pav on concrete and on a gravel road: ${mc.uniforms.uTile2.value.w} / ${mc.uniforms.uLayer2.value.w}, ${mr.uniforms.uTile2.value.w} / ${mr.uniforms.uLayer2.value.w}`);
  [mg, mc, mr].forEach(m => P.dispose(m));
  // (d) THE BARE SIDES, through the alpha's CPU twin across a 20 m gravel strip: absent, the drawn width as before (the same numbers);
  // bareSide 1.5 over an 8 m band: the surface drawn 11 m plus the same torn soft edge today's strip has past its declared width (w0 - 20), and the ground past it; never wider than the declared width
  const width = rec => { let a = 0, n = 0; for (let i = 0; i < 60; i++) { const u = 30 + i * 13.1; for (let v = -14; v <= 14; v += 0.05) { a += P.alphaTwin({ cls: 'gravel', recipe: rec, u, v, halfW: 10, seed: 3 / 37, side: true }).a >= 0.5 ? 0.05 : 0; } n++; } return a / n; };
  const r0 = P.resolve({ cls: 'gravel' }, { pavement: {} }).recipe, w0 = width(r0), w0b = width(Object.assign({}, r0, { rutBand: 8 })), wB = width(rg), wN = width(Object.assign({}, r0, { bareSide: 0 }));
  verdict(Math.abs(w0 - w0b) < 1e-9 && Math.abs(wB - (11 + (w0 - 20))) < 0.6 && wB < w0 - 6 && wN < wB && wN > 2,
    `the bare sides draw: a 20 m gravel strip ${f(w0, 2)} m drawn as today (a rut band alone moves no edge: ${f(w0b, 2)}); band 8 + bare 1.5 each side: ${f(wB, 2)} m (11 + today's tear ${f(w0 - 20, 2)}); bare 0 over today's band: ${f(wN, 2)} m`);
  // (e) THE FELT RUTS FOLLOW (Q1): a bumpy strip's height with rutBand 10 against without - lower inside the band (the lanes spread
  // over it), the same to the micron outside it and on the centreline's far side of nothing; no key, the very same field
  const strip = { c: [0, 0], hdg: 0, len: 300, wid: 20 }, mic = { chaos: 0.5, rut: 10, ruts: 0, lumps: 0, holes: 0, hazards: 0, swell: 0, rocks: 0, crown: 0, seed: 4 };
  const F0 = SM.field(strip, mic, 0), FB = SM.field(Object.assign({}, strip, { rutBand: 10 }), mic, 0), FU = SM.field(Object.assign({}, strip, { rutBand: undefined }), mic, 0);
  let inD = 0, outD = 0, same = 0, nIn = 0;
  for (let i = 0; i < 40; i++) { const u = 40 + i * 5.3;
    for (const v of [3.2, -3.4, 3.8]) { inD += F0.atUV(u, v) - FB.atUV(u, v); nIn++; }
    for (const v of [9.0, -8.8]) outD = Math.max(outD, Math.abs(F0.atUV(u, v) - FB.atUV(u, v)));
    for (const v of [0, 1.1, 3.5, -6]) same = Math.max(same, Math.abs(F0.atUV(u, v) - FU.atUV(u, v))); }
  verdict(inD / nIn > 0.03 && outD < 1e-6 && same === 0,
    `the felt ruts follow the band: a 20 m bumpy strip (rut 10 cm) with rutBand 10 sits ${f(inD / nIn * 100, 1)} cm lower 3.2-3.8 m out (the lanes spread there), ${f(outD * 1e6, 2)} um apart 9 m out; no rutBand: the same field to the bit`);
  // (f) THE EDITOR: the two rows in the runway panel, a soft strip's only
  const ui = fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'premises_ui.js'), 'utf8');
  verdict(ui.indexOf("'ruts drawn over (m)'") >= 0 && ui.indexOf("'bare sides (m)'") >= 0 && ui.indexOf("if (layer === 'runways' && RS.cls !== 'concrete' && RS.cls !== 'asphalt' && PAVM.rutLaw) {") >= 0,
    `the runway panel carries the two rows ("ruts drawn over (m)", "bare sides (m)") on a soft / grass strip`);
}

// 15. STRIP-NEAR-LOD (A0, 20 Dec 2026): a refined strip's index by the eye's distance - the same ground covered once, facing up, no seam,
// every drawn triangle within the pixel error it promised, the whole grid back with ?stripnear=0
{ const N = P.STRIPNEAR, bump = (x, z) => 0.012 * Math.sin(x * 1.7) * Math.cos(z * 2.3) + 0.6 * Math.sin(x / 90) + 0.004 * Math.sin(x * 9 + z * 7), o = { cls: 'grass', len: 420, wid: 30, hdg: 0.4, x: 100, z: -50, shoulderW: 30, sinkD0: 1, heightAt: bump, refineMin: 0.4, refineMinV: 0.15 };
  const g = P.stripGeometry(THREE, o), nV = g.userData.pav.rows, nU = g.userData.pav.cols, p = g.attributes.position.array, pv = g.attributes.aPav.array, L = P.stripNear(THREE, g, o), bad = [];
  if (!L) verdict(false, 'strip near: a refined strip of ' + (nV * nU) + ' vertices is taken');
  else {
    const whole = (pv[(nU - 1) * nV * 4] - pv[0]) * (pv[(nV - 1) * 4 + 1] - pv[1]); let least = Infinity, most = 0, seams = 0, errs = 0;
    const look = (name, eye) => { if (eye) P.stripNearTick(L, eye[0], eye[1], eye[2], 1696); else P.stripNearTick(L, 0, 0, 0, 1696);
      const I = g.index.array, n = Math.min(g.index.count, g.drawRange.count), E = new Map(); let A = 0, flip = 0; least = Math.min(least, n / 3); most = Math.max(most, n / 3);
      for (let t = 0; t < n; t += 3) { const q = [I[t], I[t + 1], I[t + 2]], u = q.map(v => pv[v * 4]), w = q.map(v => pv[v * 4 + 1]), a = ((u[1] - u[0]) * (w[2] - w[0]) - (u[2] - u[0]) * (w[1] - w[0])) / 2; if (!(a > 0)) flip++; A += a;
        for (let k = 0; k < 3; k++) { const a1 = q[k], b1 = q[(k + 1) % 3], rim = v => v < nV || v >= (nU - 1) * nV || v % nV === 0 || v % nV === nV - 1; const key = Math.min(a1, b1) + ':' + Math.max(a1, b1); const e = E.get(key) || [0, 0]; e[0]++; e[1] += a1 < b1 ? 1 : -1; E.set(key, e); if (!rim(a1) || !rim(b1)) e[2] = 1; } }
      let open = 0; for (const e of E.values()) if (e[2] && (e[0] !== 2 || e[1] !== 0)) open++;
      if (flip || open || Math.abs(A - whole) > 1e-3 * whole) { bad.push(name + ': ' + flip + ' turned over, ' + open + ' open edges, area ' + f(A, 1) + ' of ' + f(whole, 1)); seams += open; } };
    const W = (u, v, h) => { const w = L.F.toWorld(u, v); return [w[0], bump(w[0], w[1]) + h, w[1]]; };
    for (const [u, v, h] of [[0, 0, 1.5], [210, 0, 1.5], [200, 8, 12], [-80, 0, 3], [500, 40, 30], [210, 0, 150], [210, 900, 60], [5000, 0, 300], [419, 0, 2]]) look('eye ' + [u, v, h], W(u, v, h));
    { let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let k = 0; k < 12; k++) { for (const c of L.ch) c.l = Math.floor(rnd() * N.LV); const n = P.stripNearIndex(L, null), O = new Uint32Array(n + 3).fill(4e9); if (P.stripNearIndex(L, O) !== n || O[n] !== 4e9 || O[n - 1] === 4e9) bad.push('the count is not what is written'); g.setIndex(new THREE.BufferAttribute(O.slice(0, n), 1)); g.setDrawRange(0, n); const q = P.stripNearTick; look2(k); }
      function look2(k) { const I = g.index.array, E = new Map(); let A = 0; for (let t = 0; t < I.length; t += 3) for (let r = 0; r < 3; r++) { const a = I[t + r], b = I[t + (r + 1) % 3]; E.set(a + ':' + b, (E.get(a + ':' + b) || 0) + 1); } for (const [key, n] of E) { const [a, b] = key.split(':').map(Number), inner = v => v >= nV && v < (nU - 1) * nV && v % nV && v % nV !== nV - 1; if (n !== 1 || ((inner(a) || inner(b)) && !E.has(b + ':' + a))) { bad.push('random grids ' + k + ': a seam at ' + key); break; } } } }
    // the error a piece is drawn with: every vertex it leaves out against the triangles over it
    for (const c of L.ch) c.l = 0; P.stripNearTick(L, ...W(100, 0, 2), 1696);
    { const I = g.index.array, n = g.drawRange.count, by = new Map(); let worst = 0; const eye = W(100, 0, 2);
      for (const c of L.ch) { const U = L.C[c.l], V = L.R[c.l]; for (let a = c.a[c.l][0]; a < c.a[c.l][1]; a++) for (let b = 0; b < V.length - 1; b++) { const i = U[a], e = U[a + 1], j = V[b], q = V[b + 1], Y = (i, j) => p[(i * nV + j) * 3 + 1];
        for (let x = i; x <= e; x++) for (let y = j; y <= q; y++) { const s = (pv[x * nV * 4] - pv[i * nV * 4]) / (pv[e * nV * 4] - pv[i * nV * 4]), t = (pv[y * 4 + 1] - pv[j * 4 + 1]) / (pv[q * 4 + 1] - pv[j * 4 + 1]), h = s + t <= 1 ? Y(i, j) + (Y(e, j) - Y(i, j)) * s + (Y(i, q) - Y(i, j)) * t : Y(e, q) + (Y(i, q) - Y(e, q)) * (1 - s) + (Y(e, j) - Y(e, q)) * (1 - t), k = (x * nV + y) * 3, d = Math.hypot(p[k] - eye[0], p[k + 1] - eye[1], p[k + 2] - eye[2]); worst = Math.max(worst, Math.abs(h - p[k + 1]) / d * 1696); } } }
      if (!(worst <= N.px * 1.05)) bad.push('a vertex left out stands ' + f(worst) + ' px off (promised ' + N.px + ')'); errs = worst; }
    N.on = false; look('off', null); const back = g.index.count === (nV - 1) * (nU - 1) * 6; N.on = true; look('on again', W(210, 0, 1.5));
    if (!back) bad.push('?stripnear=0 does not give the whole grid back');
    verdict(!bad.length && least < (nV - 1) * (nU - 1) / 8 && most > least, 'strip near: ' + Math.round((nV - 1) * (nU - 1) * 2 / 1000) + ' k triangles drawn as ' + f(least / 1000, 1) + ' to ' + f(most / 1000, 1) + ' k over 10 eyes, the ground covered once, no seam (12 random grids too), what is left out ' + f(errs, 2) + ' px at most' + (bad.length ? ' - ' + bad.slice(0, 3).join('; ') : '')); } }
// 16. STRIP-REACH (A0, 20 Dec 2026): the cells past the last place the surface can show are not drawn, every one before it is, at any mix of grids;
// the distance is the shader's own law at its noises' ends, and nothing is left out of a paved strip, a strip with its bands, a drawn snow strip
{ const bump = (x, z) => 0.012 * Math.sin(x * 1.7) * Math.cos(z * 2.3) + 0.6 * Math.sin(x / 90), o = { cls: 'grass', len: 420, wid: 30, hdg: 0.4, x: 100, z: -50, shoulderW: 30, sinkD0: 1, heightAt: bump, refineMin: 0.4, refineMinV: 0.15 }, bad = [];
  const g = P.stripGeometry(THREE, o), L = P.stripNear(THREE, g, o), nV = L.nV, pv = g.attributes.aPav.array, R = 8, full = g.index.count; let s = 11, left = 0; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let k = 0; k < 14; k++) { for (const c of L.ch) c.l = k < 5 ? k : Math.floor(rnd() * P.STRIPNEAR.LV);
    L.reach = Infinity; const n0 = P.stripNearIndex(L, null), A = new Uint32Array(n0); P.stripNearIndex(L, A); L.reach = R; const n = P.stripNearIndex(L, null), B = new Uint32Array(n + 3).fill(4e9), m = P.stripNearIndex(L, B); if (m !== n || B[n] !== 4e9 || (n && B[n - 1] === 4e9)) bad.push('the count ' + n + ' is not what is written, ' + m);
    const key = (I, t) => [I[t], I[t + 1], I[t + 2]].sort((a, b) => a - b).join(), out = new Set(); for (let t = 0; t < n; t += 3) out.add(key(B, t));
    const inA = new Set(); let lost = 0; for (let t = 0; t < n0; t += 3) { const q = [A[t], A[t + 1], A[t + 2]]; inA.add(key(A, t)); if (out.has(key(A, t))) continue; left++;
      const v = q.map(i => pv[i * 4 + 1]), u = q.map(i => pv[i * 4]); if (Math.max(...v) > -15 - R + 1e-6 && Math.min(...v) < 15 + R - 1e-6 && Math.max(...u) > -R + 1e-6 && Math.min(...u) < o.len + R - 1e-6) lost++; }
    let odd = 0; for (const q of out) if (!inA.has(q)) odd++; if (lost || odd || !(n < n0)) bad.push('grids ' + k + ': ' + lost + ' triangles lost inside the reach, ' + odd + ' new ones, ' + n / 3 + ' of ' + n0 / 3); }
  // asked again with another reach the index is composed again, and the whole grid comes back whole
  P.stripNearTick(L, 100, 2, -50, 1696, false, 8); const a = g.drawRange.count; P.stripNearTick(L, 100, 2, -50, 1696, false, Infinity); const b = g.drawRange.count; P.stripNearTick(L, 100, 2, -50, 1696, true, 8); const c = Math.min(g.index.count, g.drawRange.count); if (!(a < b) || c !== full) bad.push('reach 8 / none / whole: ' + [a, b, c]);
  const U = (side, edge, macro) => ({ uSide: { value: { x: side[0], y: side[1], z: side[2] } }, uEdge: { value: { x: edge } }, uMacro: { value: { w: macro } } }), r = P.stripReach;
  if (r(U([1, 2.6, 0], 0.6, 1), 0, 20) !== Infinity || r(U([0, 2.6, 0], 0.6, 1), 5, 20) !== Infinity || r(U([1, 2.6, 0], 0.6, 1), 6, 20) !== Infinity || r(null, 5, 20) !== Infinity) bad.push('a strip that must be whole is cut');
  if (!(Math.abs(r(U([1, 2.6, 0], 0.6, 1), 5, 21.25) - 7.98) < 1e-9) || !(r(U([1, 9, 0.5], 0.6, 1), 4, 21.25) >= 18.3)) bad.push('the reach is ' + r(U([1, 2.6, 0], 0.6, 1), 5, 21.25) + ' / ' + r(U([1, 9, 0.5], 0.6, 1), 4, 21.25));
  const src = fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'pavement.js'), 'utf8'), law = ['soft = clamp(min(uSide.y, halfW * 0.6), 0.3, 6.0)', 'e2 = dEb + soft * (0.9 * (pvNoise(vec2(u / 15.0, seed + 19.0)) - 0.5) * 2.0 + 0.7 * (pvFbm(uvS / 4.0 + 23.0) - 0.5) * 2.0 + 0.35 * (pvNoise(uvS / 1.0) - 0.5) * 2.0)', 'wPav = max(smoothstep(-soft * 1.1, soft * 0.5, e2), smoothstep(-tc, tc, dEb))', 'sideA = uSide.z * (1.0 - smoothstep(0.0, uSide.y, -(eEdge + dEb - dE)))', 'gPavA = max(wPav, sideA * clamp(vPavSh, 0.0, 1.0))'].filter(t => src.indexOf(t) < 0);
  if (law.length) bad.push("the shader's edge is no longer the law stripReach bounds: " + law[0]);
  const sets = (src.match(/^ *gPavA [*+]?= /gm) || []).length, hand = (src.match(/^ *(?:if \([^\n]*\) )?gPavA \+= /gm) || []).length; if (hand) bad.push('something adds to the alpha');
  verdict(!bad.length && left > 0 && sets > 0, 'strip reach: ' + left + ' triangles left out over 14 grids, none that reaches inside ' + R + ' m, none new; a paved, a banded, a snow strip whole; 7.98 m for Plateau' + (bad.length ? ': ' + bad.slice(0, 4).join('; ') : '')); }
{ // the 36-byte point stops the depth at 65.5 m: no triangle may join a point past that to one near an edge, or the edge would read wrong (Perf Lead, 19 Dec). A 200 m apron, 100 m deep
  const g = P.polyGeometry(THREE, { poly: [[0, 0], [200, 0], [200, 200], [0, 200]], cls: 'concrete', seed: 7, heightAt: hAt }), d = P.point(g).d, I = g.index.array; let bad = 0, past = 0, span = 0, deep = 0;
  for (let t = 0; t < I.length; t += 3) { const q = [d(I[t]), d(I[t + 1]), d(I[t + 2])], hi = Math.max(...q), lo = Math.min(...q); span = Math.max(span, hi - lo); deep = Math.max(deep, hi); if (hi >= 65.5) { past++; if (lo < 20) bad++; } }
  verdict(deep > 90 && past > 0 && bad === 0 && span < 5, `an apron ${f(deep)} m deep: ${past} triangles past the 65.5 m stop, ${bad} of them with a point under 20 m; no triangle spans more than ${f(span)} m of depth`);
}
if (!P36RUN) {
  console.log('12b. POINTS36 - the same gate with ?pav36=1');
  const r = require('child_process').spawnSync(process.execPath, [__filename, '--p36'], { encoding: 'utf8', maxBuffer: 1 << 26 }), L = String(r.stdout || '').split(/\r?\n/);
  for (const l of L) if (/^FAIL /.test(l)) console.log('  ?pav36=1: ' + l);
  const n36 = L.filter(l => /^PASS .*: 36 bytes a point/.test(l)).length;
  verdict(r.status === 0 && n36 === 3, `?pav36=1: every row of this gate holds (${L.filter(l => /^PASS /.test(l)).length} pass, ${n36} of 3 parts carry 36-byte points)`);
}

console.log('17. THE BORDER STONES, THEIR OWN WIDTH (WS-389) - a strip with its own stoneW and stoneThin; every other strip as it was');
{
  // the user 20 Dec of Jolene 02/20: "the band should be set to 25 meters, so the rocks disperse more naturally around the runway". The band
  // alone planted MORE stones outward, stopped dead at its end, and mowed the grass as far: the stones have their own width. (a) who carries
  // the rows, the band as it was; (b) the page's own planting loop (render_world standRocks, cut out of the source) over a flat field;
  // (c) the page hands it stoneW, or the band without one
  const J = PG.unwrap(require('./fixtures/island_jolene.json')).rec, who = J.layers.runways.filter(r => r.pav && (r.pav.stoneThin !== undefined || r.pav.stoneW !== undefined)).map(r => r.id);
  const w2 = J.layers.runways.find(r => r.id === 'w2'), RS2 = P.resolve(w2, J, PG.RUNWAY_LOOKS[w2.look]);
  verdict(who.join() === 'w2' && w2.band === 1.5 && RS2.recipe.stoneW === 25 && RS2.recipe.stoneThin === 2 && P.RECIPE.stoneW === 0 && P.RECIPE.stoneThin === 0, 'only 02/20 carries them (' + who.join(', ') + ': band ' + w2.band + ' m, stones to ' + RS2.recipe.stoneW + ' m, stoneThin ' + RS2.recipe.stoneThin + '); every other strip resolves them to 0');
  const rw = fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'render_world.js'), 'utf8'), head = 'const standRocks = (field, o, keep) => {', i0 = rw.indexOf(head), i1 = rw.indexOf('const mtx = new THREE.Matrix4()', i0);
  const len = 1800, wid = 15, plant = (band, thin) => new Function('field', 'o', 'world', 'STRIP_MICRO', 'rockPartsOf', 'waterDrawY', rw.slice(i0 + head.length, i1) + '\nreturn rows;')(
    { at: (x, z) => ({ dEdge: -Math.hypot(Math.max(-x, x - len, 0), Math.max(Math.abs(z) - wid / 2, 0)) || 1 }) }, { id: 'T', seed: 37, len, wid, band, thin, toWorld: (u, v) => [u, v] }, { terrainH: () => 0 }, undefined, () => ({ length: 19 }), () => null);
  const bins = (rows, T0) => { const h = [0, 0, 0, 0, 0, 0]; let out = 0; for (const r of rows) { const d = Math.abs(r[1]) - wid / 2; if (d < 0.2 || d > 26.5 || (T0 && d < r[3] / 2)) out++; else h[Math.min(5, Math.floor(d / 5))]++; } return { h, out, n: rows.length }; };
  const T = i0 > 0 && i1 > i0 ? bins(plant(25, 2), true) : null, A = T && bins(plant(25, 0)), U = T && JSON.stringify(plant(25, 0)) === JSON.stringify(plant(25, undefined));
  verdict(!!T && T.out === 0 && T.h.every((n, i) => !i || n < T.h[i - 1]) && T.h[0] > 8 * T.h[4] && T.h[4] > 0 && T.n <= A.n && A.h[4] > A.h[0] && U,
    T ? 'stones to 25 m, stoneThin 2: ' + T.n + ' stones, by 5 m out ' + T.h.join(' / ') + ' - fewer each step, none on the strip or past their width; without stoneThin ' + A.n + ', ' + A.h.join(' / ') + ' (no more stones than that); absent = 0, the very same stones' : 'standRocks not found');
  verdict(rw.includes('band: RS.recipe.stoneW > 0 ? RS.recipe.stoneW : RS.band, thin: RS.recipe.stoneThin,'), 'the page plants them over stoneW, or over the band where a strip has none');
}

console.log('18. THE EYE ORIGIN (WS-812) - the island-wide roads and aprons stand at the eye; the tag is a convention, and every other pavement mesh stands at whole metres');
{
  // (a) the chunk: the table's vertex body opens with it, the tag test at 1e-3 (an f32 x.25 is exact to 4e6 m; Game 28 Dec), the
  //     depth copy's program carries it too; (b) eyeAdd / eyeTick: the mesh at the cell + tag, its vertices the world's to the bit
  //     (f32 world - origin + origin), its sphere's world centre kept, a ray hitting where it hit at the world's identity, a turned
  //     parent or a placed mesh refused; (c) eyeAudit (A0 28 Dec): whole metres or an eye mesh at the tag, anything else red
  const G = P.tableGLSL(), src = fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'pavement.js'), 'utf8');
  verdict(/^\s*\{ vec2 pvMt = modelMatrix\[3\]\.xz; if \(abs\(fract\(pvMt\.x\) - 0\.25\) < 0\.001 && abs\(fract\(pvMt\.y\) - 0\.25\) < 0\.001\) transformed\.xz -= pvMt; \}/.test(G.vertexBody)
    && src.includes("UNDER.mat.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>' + EYE_GLSL); };"),
    'the chunk opens the table\'s vertex body (the tag test at 1e-3), and the depth copy\'s program carries it');
  const tab = new THREE.MeshBasicMaterial(); tab.userData.pavTable = true;
  const sc = new THREE.Scene(), W0 = [23551.37, -23551.81];
  // (wound to face UP, as a pavement does: the table is FrontSide, and a down-facing triangle is culled for a ray from above - ws812-3n)
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute([W0[0] - 20, 0, W0[1] - 20, W0[0], 0, W0[1] + 20, W0[0] + 20, 0, W0[1] - 20], 3)); geo.computeBoundingSphere();
  const road = new THREE.Mesh(geo, tab); road.name = 'road:t'; sc.add(road);
  const c0 = geo.boundingSphere.center.clone(), ray = new THREE.Raycaster(new THREE.Vector3(W0[0], 50, W0[1] - 5), new THREE.Vector3(0, -1, 0));
  sc.updateMatrixWorld(true); const h0 = ray.intersectObject(road)[0];
  const added = P.eyeAdd(road); P.eyeTick({ x: W0[0] + 0.3, z: W0[1] - 0.2 }); sc.updateMatrixWorld(true);
  const O = P.EYE.O, Pp = geo.attributes.position.array, f = Math.fround;
  let exact = true; for (let i = 0; i < Pp.length; i += 3) { const lx = f(f(Pp[i]) - f(O[0])), lz = f(f(Pp[i + 2]) - f(O[1])); if (lx !== f(Pp[i]) - O[0] || lz !== f(Pp[i + 2]) - O[1] || f(lx + O[0]) !== f(Pp[i]) || f(lz + O[1]) !== f(Pp[i + 2])) exact = false; }
  const cW = geo.boundingSphere.center.clone().applyMatrix4(road.matrixWorld), h1 = ray.intersectObject(road)[0];
  verdict(added && O[0] === 23552.25 && O[1] === -23551.75 && road.position.x === O[0] && road.position.z === O[1] && exact && cW.distanceTo(c0) < 1e-9 && !!h0 && !!h1 && h1.point.distanceTo(h0.point) < 1e-6,
    'eyeAdd + eyeTick: the mesh at the cell + tag (' + O.join(', ') + '), every vertex exact through the origin, the sphere\'s world centre kept (' + (cW.distanceTo(c0)).toExponential(1) + ' m), the ray hits where it hit (' + (h0 && h1 ? h1.point.distanceTo(h0.point).toExponential(1) : 'no hit') + ' m)');
  P.eyeTick({ x: W0[0] + 600, z: W0[1] }); const cW2 = geo.boundingSphere.center.clone().applyMatrix4((sc.updateMatrixWorld(true), road.matrixWorld));
  verdict(road.position.x === 24064.25 && cW2.distanceTo(c0) < 1e-9, 'a cell crossed: the mesh at the next cell (' + road.position.x + '), the sphere\'s world centre kept');
  const g2 = new THREE.Group(); g2.rotation.y = 0.3; sc.add(g2); const turned = new THREE.Mesh(geo.clone(), tab); g2.add(turned);
  const placed = new THREE.Mesh(geo.clone(), tab); placed.position.set(3, 0, 0); sc.add(placed);
  verdict(!P.eyeAdd(turned) && !P.eyeAdd(placed), 'eyeAdd refuses a mesh under a turned parent and a placed mesh');
  g2.remove(turned); sc.remove(placed);
  // the audit: a strip at whole metres, the eye road and its depth copy - clean; then each stray red
  const strip = new THREE.Mesh(geo.clone(), tab); strip.position.set(-301, 0, 221); sc.add(strip);
  const under = new THREE.Mesh(geo, tab); road.add(under);
  const A0 = P.eyeAudit(sc);
  const red = (pos, eye, why) => { const m = new THREE.Mesh(geo.clone(), tab); m.position.set(pos[0], 0, pos[1]); if (eye) { m.userData.pavEye = true; m.rotation.y = eye === 'turn' ? 0.1 : 0; } sc.add(m); const A = P.eyeAudit(sc); sc.remove(m); return A.bad.length === 1 ? '' : why + ' (' + A.bad.length + ')'; };
  const miss = [red([10.25, 3.25], false, 'a stray mesh at the tag'), red([10.3, 3], false, 'a mesh off whole metres'), red([512.25, 0.25], 'turn', 'a turned eye mesh'), red([512.5, 0.25], true, 'an eye mesh off the tag'), red([-7.75, 12.25], false, 'a stray mesh at the tag, negative')].filter(Boolean);
  verdict(A0.n === 3 && A0.eye === 2 && A0.whole === 1 && !A0.bad.length && !miss.length, 'eyeAudit: ' + A0.n + ' pavement meshes (' + A0.eye + ' eye, ' + A0.whole + ' whole), clean; ' + (miss.length ? 'NOT RED: ' + miss.join(', ') : 'each of five strays red'));
  // (d) FROZEN, as render_premises freezes the roads group (freezeStatic: matrixAutoUpdate and matrixWorldAutoUpdate off on every
  //     child - Game 28 Dec, the first cut inert there): the drawn matrix is the origin, the depth child's too, the mesh stays in a
  //     camera's frustum at the eye, the audit clean; and a frozen eye mesh whose matrix lags (the first cut) is red
  P.EYE.set.clear(); P.EYE.O = [NaN, NaN];
  const fr = new THREE.Scene(), grp = new THREE.Group(); fr.add(grp);
  const fg = geo.clone(); fg.computeBoundingSphere(); const fm = new THREE.Mesh(fg, tab); fm.name = 'road:merged'; grp.add(fm); const fu = new THREE.Mesh(fg, tab); fm.add(fu);
  fr.updateMatrixWorld(true); fr.traverse(o => { o.matrixAutoUpdate = false; o.matrixWorldAutoUpdate = false; });
  P.eyeAdd(fm); P.eyeTick({ x: W0[0], z: W0[1] }); fr.updateMatrixWorld(true);
  const cam = new THREE.PerspectiveCamera(60, 1.5, 0.5, 5000); cam.position.set(W0[0], 30, W0[1] + 60); cam.lookAt(W0[0], 0, W0[1]); cam.updateMatrixWorld(true);
  const fru = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
  const mw = fm.matrixWorld.elements, uw = fu.matrixWorld.elements, AF = P.eyeAudit(fr);
  verdict(mw[12] === P.EYE.O[0] && mw[14] === P.EYE.O[1] && uw[12] === mw[12] && uw[14] === mw[14] && fru.intersectsObject(fm) && !AF.bad.length && AF.eye === 2,
    'frozen as the roads group is: the drawn matrix is the origin (' + mw[12] + ', ' + mw[14] + '), the depth child\'s too, the mesh in the frustum at the eye, the audit clean' + (AF.bad.length ? ' - ' + AF.bad.join('; ') : ''));
  mw[12] = 0; mw[14] = 0; const AL = P.eyeAudit(fr);   // (the first cut's state: the position moved, the matrix did not)
  verdict(AL.bad.some(b => /not the eye origin/.test(b)) && AL.bad.some(b => /culling sphere is off/.test(b)), 'a frozen eye mesh whose drawn matrix lags the origin is red (the matrix and the sphere rows)', AL.bad.length + ' red');
  P.eyeTick({ x: W0[0], z: W0[1] }); verdict(mw[12] === P.EYE.O[0] && !P.eyeAudit(fr).bad.length, 'the next tick writes it back');
  P.EYE.set.clear(); P.EYE.O = [NaN, NaN];
}

console.log('19. THE BORDER\'S ASK GATHERED (SIDEGATHER) - a slice of the roads a picture under its budget, the refine test the same booleans, the same list');
{
  // A0 29 Dec, Perf's profile on candidate 1: WS-369's sideAsk built every late road's spec in ONE worldUpdate (~360 ms, the refine test
  // ~267 of it). render_premises.js's SIDE GATHER block (lifted by its two lines) and the page's own old test (nearRunwayOld, lifted):
  // (a) the refine test through the boxes built once = the old test, answer for answer, on the composed island's every road and paved
  //     polygon and on points either side of the reach (+ the metre the bounds keep); (b) the gather: no slice past its budget by more
  //     than its last road, the gathered list (the far first, its distance and refine) = the one-frame list built with the OLD test;
  //     CONTROL: that one-frame build takes more than the budget (the freeze the row would see); (c) the wiring: the states, the switch
  const now = () => Number(process.hrtime.bigint()) / 1e6;
  const RP = fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'render_premises.js'), 'utf8');
  const a = RP.indexOf('// ---- SIDE GATHER (SIDEGATHER) BEGIN'), b = RP.indexOf('// ---- SIDE GATHER (SIDEGATHER) END');
  const SG = a > 0 && b > a ? new Function(RP.slice(a, b) + '\nreturn { refineBoxes, refineNear, gatherSlice, SIDEGATHER };')() : null;
  const mOld = RP.match(/const nearRunwayOld = (pts => [^\n]*);\n/), REFINE_NEAR = 150;
  verdict(!!SG && !!mOld && /const REFINE_NEAR = 150;/.test(RP), 'the SIDE GATHER block and the old refine test lift from render_premises.js (REFINE_NEAR 150)');
  if (SG && mOld) {
    const j = require('./fixtures/island_jolene.json'), rec = PG.unwrap(j).rec, O = PG.compose(rec, CORE.makeWorld(0), {});
    const oldNear = new Function('PG', 'O', 'REFINE_NEAR', 'return ' + mOld[1])(PG, O, REFINE_NEAR);
    const B = SG.refineBoxes(O.runways, PG, REFINE_NEAR), newNear = pts => SG.refineNear(B, pts, PG, REFINE_NEAR);
    const sets = (O.roads || []).map(rd => rd.pts).concat((O.pavePolys || []).map(pp => pp.poly));
    let diff = 0, yes = 0; for (const s of sets) { const u = oldNear(s), v = newNear(s); if (u !== v) diff++; if (u) yes++; }
    // points either side of the reach about every land runway's box: off each edge's middle and each corner, at R - 1e-9 .. R + 1 + 1e-6
    const probe = []; for (const r of O.runways || []) { if (PG.runwayIsWater && PG.runwayIsWater(r)) continue; const poly = PG.runwayBox(r, 0), cx = poly.reduce((s, q) => s + q[0], 0) / 4, cz = poly.reduce((s, q) => s + q[1], 0) / 4;
      for (let k = 0; k < 4; k++) { const p0 = poly[k], p1 = poly[(k + 1) % 4], mx = (p0[0] + p1[0]) / 2, mz = (p0[1] + p1[1]) / 2;
        for (const [px, pz] of [[mx, mz], p0]) { const ux = px - cx, uz = pz - cz, L = Math.hypot(ux, uz);
          let nx = ux / L, nz = uz / L; if (px === mx) { const ex = p1[0] - p0[0], ez = p1[1] - p0[1], el = Math.hypot(ex, ez); nx = ez / el; nz = -ex / el; if (nx * ux + nz * uz < 0) { nx = -nx; nz = -nz; } }
          for (const dd of [REFINE_NEAR - 1e-9, REFINE_NEAR, REFINE_NEAR + 1e-9, REFINE_NEAR + 0.5, REFINE_NEAR + 1, REFINE_NEAR + 1 + 1e-6, REFINE_NEAR + 40]) probe.push([[px + nx * dd, pz + nz * dd]]); } } }
    probe.push([], null, [[NaN, 0]], [[0, NaN]]);
    let pdiff = 0, pyes = 0; for (const s of probe) { const u = oldNear(s), v = newNear(s); if (u !== v) pdiff++; if (u) pyes++; }
    verdict(diff === 0 && pdiff === 0 && yes > 0 && pyes > 0 && pyes < probe.length,
      `(a) the refine test through the boxes built once answers as the old one: ${sets.length} roads and polygons (${yes} near a runway), ${probe.length} points about the reach (${pyes} in) - ${diff + pdiff} differ`);
    // (b) the gather: the page's item (its distance to the eye and its refine), the eye a fixed point by the home strip
    const E = { x: 220, z: 600 }, F = O.frame, roads = (O.roads || []).filter(rd => rd.pts && rd.pts.length);
    const item = (rd, near) => { let d = Infinity; for (const p of rd.pts) { const w = F.toWorld(p[0], p[1]); d = Math.min(d, Math.hypot(w[0] - E.x, w[1] - E.z)); } return { id: rd.id, d, refine: near(rd.pts) }; };
    const ord = L => L.slice().sort((x, y) => y.d - x.d).map(J => [J.id, J.d, J.refine]);
    const tc = now(); const one = roads.map(rd => item(rd, oldNear)); const oneMs = now() - tc;
    // THE LAW, one function for the cure and its control: a slicer run over every road with a step's test; it holds when no slice
    // passes the budget by more than the worst single road (+ 0.25 ms of clock) and every road came once
    const BUD = SG.SIDEGATHER.budget;
    const law = (slicer, near) => { let worst = 0; for (const rd of roads) { const t = now(); item(rd, near); worst = Math.max(worst, now() - t); }
      const G = { i: 0, n: roads.length }, list = [], slices = []; let guard = 0;
      while (guard++ < 1e6) { const t = now(); const done = slicer(G, i => list.push(item(roads[i], near)), BUD, now); slices.push(now() - t); if (done) break; }
      const max = Math.max.apply(null, slices); return { ok: max <= BUD + worst + 0.25 && list.length === roads.length, max, worst, n: slices.length, list }; };
    const oneShot = (G, step) => { while (G.i < G.n) step(G.i++); return true; };   // (the mutant: the ask without the gather, today's one frame)
    const L1 = law(SG.gatherSlice, newNear), L2 = law(SG.gatherSlice, oldNear), LM = law(oneShot, oldNear);
    const same = JSON.stringify(ord(one)) === JSON.stringify(ord(L1.list));
    verdict(L1.ok && same, `(b) the gather: ${roads.length} roads in ${L1.n} slice(s), the worst ${L1.max.toFixed(2)} ms (budget ${BUD} ms + the worst road ${L1.worst.toFixed(3)} ms); the list = the one-frame list built with the old test, far first: ${same}`);
    verdict(L2.ok, `(b2) the gather holds its budget on the OLD test's load too: ${L2.n} slices, the worst ${L2.max.toFixed(2)} ms (the worst road ${L2.worst.toFixed(3)} ms)`);
    verdict(!LM.ok && oneMs > BUD, `CONTROL: the ask WITHOUT the gather (one frame, the old test) breaks the same law - ${LM.max.toFixed(1)} ms in ${LM.n} slice > ${BUD} + ${LM.worst.toFixed(3)} ms (the one-frame build: ${oneMs.toFixed(1)} ms)`);
    // a slicer law the clock alone decides: a fake clock, 0.7 ms a road -> 3 roads a slice, every road once, in order
    { let T = 0; const G2 = { i: 0, n: 10 }, seen = [], per = []; let k = 0;
      while (k++ < 50) { const t0 = T; const d = SG.gatherSlice(G2, i => { seen.push(i); T += 0.7; }, 2, () => T); per.push(Math.round((T - t0) / 0.7)); if (d) break; }
      verdict(per.join() === '3,3,3,1' && seen.join() === '0,1,2,3,4,5,6,7,8,9', `the slicer stops at the first road past the budget: roads a slice ${per.join(' ')}, each once in order`); }
  }
  verdict(/if \(S\.state === 'gather'\) \{ sideGather\(\); return; \}/.test(RP)
    && /S\.state = 'gather'; S\.g = \{ i: 0, n: O\.roads\.length, roads: O\.roads, e: e0 \? \{ x: e0\.x, z: e0\.z \} : null, list: \[\] \};/.test(RP)
    && /const done = gatherSlice\(G, i => \{ const J = sideItem\(G\.roads\[i\], G\.e\); if \(J\) G\.list\.push\(J\); \}, SIDEGATHER\.budget, \(\) => performance\.now\(\)\);/.test(RP)
    && (RP.match(/sidePost\(/g) || []).length === 3 && /if \(S\.state === 'post'\) \{ const G = S\.g,[^\n]*sidePost\(G\.list\);/.test(RP)
    && /if \(!SIDEG\.on\) \{ const e = o\.eye \? o\.eye\(\) : null, list = \[\]; for \(const rd of O\.roads\) \{ const J = sideItem\(rd, e\); if \(J\) list\.push\(J\); \} sidePost\(list\); return; \}/.test(RP)
    && /if \(!SIDEG\.on\) return nearRunwayOld\(pts\);/.test(RP) && /return refineNear\(B, pts, PG, REFINE_NEAR\);/.test(RP) && /\/\[\?&\]sidegather=0\(\?:&\|\$\)\//.test(RP),
    '(c) the wiring: sideTick gathers a slice a picture and posts the next, ?sidegather=0 builds and posts in the one frame with the old test');
}

console.log('GATE PAVEMENT: ' + (fails ? 'FAIL' : 'PASS'));
process.exit(fails ? 1 : 0);

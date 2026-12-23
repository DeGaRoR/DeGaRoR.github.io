#!/usr/bin/env node
// _crewskin_check.js - GATE CREWSKIN (THRPLATE, 22 Dec 2026, a WS-299 follow-up for * Planes: the Cub's throttle
// quadrant stood 3-5 mm out through the left door's skin - its nine stops and a plate corner - on live too).
//
// Nothing of the crew layer (the controls, the seats, the pilot) stands out through the fuselage's OUTER skin. This is
// tools/crew_cut/poke.py's rule (16 Nov, the LS4) run by node on the page's own load chain (tools/_load_build.js, the
// characters, the crew, the panel, the tanks) and the fuselage sheet of tools/_scene_headless.js, the same frame:
//   for every crew-layer vertex, a ray from the section's own axis (x 0, the middle of the section's height at that z)
//   out through the vertex; the first OUTER skin face it meets is the wall there (composite, windshield, body,
//   waistband, the cabin and tail pillars - not the seams' joint strips, nor the dash, floor loop and shoulder that line
//   the inside); a vertex beyond it by more than 2 mm is OUT. A ray that meets no skin (beyond the body's ends, a panel
//   edge) is not judged - poke.py's "1000mm" rows.
//   1  <plane>: no crew part out (each part out is named, with its depth, the vertices out and where)
//   S  --selftest: the crew part nearest the skin pushed 8 mm out along its rays must turn row 1 red, and the reading must find it
//   node tools/_crewskin_check.js [--selftest] [--report]
'use strict';
const fs = require('fs');
const path = require('path');
const T = __dirname, ROOT = path.join(T, '..');
const BUILDS = [
  ['Cub', 'builds/cub_2026-09-20_corrected.json'],
];
const argv = process.argv.slice(2);
const OUTER = new Set(['composite', 'windshield', 'body', 'waistband', 'pillarCabin', 'pillarTail']);
const TOL = 0.002;
// a face met within 5 cm of the section's axis is no side wall: ahead of the cabin the side skin is not OUTER and the
// ray's only face was the top deck lying across the axis, 2 mm from the ray's start - it read 0.87 m out (poke.py's
// 1000mm row masks it: a ray that meets no wall is not judged, and this one is the same)
const AXIS_GAP = 0.05;

const PROBE = path.join(T, '_crewskin_probe.js');
function dump(build) {
  process.env.FLYDIY_JOIN_PROBE = PROBE;
  process.env.FLYDIY_JOIN_NOCACHE = '1';
  delete process.env.FLYDIY_CREW_JOB_SET;
  const prev = process.cwd();
  process.chdir(ROOT);
  try {
    const LB = require('./_load_build.js');
    const L = LB.loadBuild(build);
    if (!L.probe || !L.probe.meshes) return { err: 'no probe result' + (L.errors && L.errors.length ? ': ' + String(L.errors[0]).slice(0, 160) : '') };
    const spec = JSON.parse(fs.readFileSync(path.join(ROOT, build), 'utf8'));
    const b = spec.spec ? spec : { spec };
    const SH = require('./_scene_headless.js');
    const S = SH.sceneBuild(b.spec, { garage: b.spec }), sh = S.built.sheet, FS = S.FS, tris = [];
    for (const f of sh.F) {
      if (f.v.length < 3 || !OUTER.has(f.m)) continue;
      for (let t = 1; t + 1 < f.v.length; t++) tris.push([sh.V[f.v[0]], sh.V[f.v[t]], sh.V[f.v[t + 1]]].map(p => p.map(x => Math.round(x * FS * 1000) / 1000)));   // whole mm, as crew_cut/dump.js writes the sheet: a bulkhead face is then flat to the bit and the ray in its plane meets nothing (unrounded, it read 0.8 m out)
    }
    return { meshes: L.probe.meshes, tris };
  } finally { process.chdir(prev); }
}

// the skin by station: 1 cm bins of z for the faces, 2 cm bins for the section's height (poke.py's axis)
function skinIndex(tris) {
  const bins = new Map(), ylo = new Map(), yhi = new Map();
  for (const t of tris) {
    const z0 = Math.min(t[0][2], t[1][2], t[2][2]), z1 = Math.max(t[0][2], t[1][2], t[2][2]);
    for (const p of t) { const k = Math.round(p[2] / 0.02); ylo.set(k, Math.min(ylo.has(k) ? ylo.get(k) : 9, p[1])); yhi.set(k, Math.max(yhi.has(k) ? yhi.get(k) : -9, p[1])); }
    if (z1 - z0 < 1e-9) continue;                  // (flat in the station's plane: the ray lies in it)
    for (let k = Math.floor(z0 / 0.01); k <= Math.floor(z1 / 0.01); k++) { if (!bins.has(k)) bins.set(k, []); bins.get(k).push(t); }
  }
  const yc = z => { const k = Math.round(z / 0.02); for (const dk of [0, 1, -1, 2, -2]) if (ylo.has(k + dk)) return (ylo.get(k + dk) + yhi.get(k + dk)) / 2; return null; };
  return { bins, yc };
}
// how far a point stands beyond the skin along the ray from the section's axis (m; null: no skin met)
function depth(I, p) {
  const c = I.yc(p[2]); if (c == null) return null;
  const O = [0, c, p[2]], r = [p[0] - O[0], p[1] - O[1], 0], L = Math.hypot(r[0], r[1]);
  if (L < 1e-6) return 0;
  const d = [r[0] / L, r[1] / L, 0];
  const cand = I.bins.get(Math.floor(p[2] / 0.01)); if (!cand) return null;
  let tmin = Infinity;
  for (const [a, b, cc] of cand) {
    const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [cc[0] - a[0], cc[1] - a[1], cc[2] - a[2]];
    const pv = [d[1] * e2[2] - d[2] * e2[1], d[2] * e2[0] - d[0] * e2[2], d[0] * e2[1] - d[1] * e2[0]];
    const det = e1[0] * pv[0] + e1[1] * pv[1] + e1[2] * pv[2]; if (Math.abs(det) < 1e-14) continue;
    const inv = 1 / det, s = [O[0] - a[0], O[1] - a[1], O[2] - a[2]];
    const u = (s[0] * pv[0] + s[1] * pv[1] + s[2] * pv[2]) * inv; if (u < -1e-9 || u > 1 + 1e-9) continue;
    const q = [s[1] * e1[2] - s[2] * e1[1], s[2] * e1[0] - s[0] * e1[2], s[0] * e1[1] - s[1] * e1[0]];
    const v = (d[0] * q[0] + d[1] * q[1] + d[2] * q[2]) * inv; if (v < -1e-9 || u + v > 1 + 1e-9) continue;
    const t = (e2[0] * q[0] + e2[1] * q[1] + e2[2] * q[2]) * inv;
    if (t > AXIS_GAP && t < tmin) tmin = t;
  }
  return tmin < Infinity ? L - tmin : null;
}
function partsOut(meshes, I) {
  const out = [];
  for (const m of meshes) {
    if (m.layer !== 'crew') continue;
    const seen = new Set(), P = [];
    for (let i = 0; i + 2 < m.P.length; i += 3) { const k = m.P[i] + ',' + m.P[i + 1] + ',' + m.P[i + 2]; if (!seen.has(k)) { seen.add(k); P.push([m.P[i] / 1000, m.P[i + 1] / 1000, m.P[i + 2] / 1000]); } }
    let n = 0, dmax = 0, z0 = 9, z1 = -9, y0 = 9, y1 = -9, xm = 0;
    for (const p of P) { const dd = depth(I, p); if (dd == null || dd <= TOL) continue;
      n++; dmax = Math.max(dmax, dd); z0 = Math.min(z0, p[2]); z1 = Math.max(z1, p[2]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); xm = Math.max(xm, Math.abs(p[0])); }
    if (n) out.push({ m, name: m.name, n, of: P.length, mm: +(dmax * 1000).toFixed(1), z: [z0, z1].map(x => +x.toFixed(2)), y: [y0, y1].map(x => +x.toFixed(2)), x: +xm.toFixed(3) });
  }
  return out.sort((a, b) => b.mm - a.mm);
}

let fails = 0;
const ok = (c, msg, extra) => { console.log((c ? '  ok   ' : '  FAIL ') + msg + (extra ? '  (' + extra + ')' : '')); if (!c) fails++; return c; };
const show = o => o.slice(0, 6).map(r => `${r.name} ${r.mm} mm, ${r.n}/${r.of} out, z ${r.z.join('..')}, y ${r.y.join('..')}, |x| ${r.x}`).join(' | ') + (o.length > 6 ? ` | +${o.length - 6} more` : '');
for (const [name, build] of BUILDS) {
  const D = dump(build);
  if (D.err) { ok(false, `${name}: the load chain and the sheet ran`, D.err); continue; }
  const I = skinIndex(D.tris);
  const o = partsOut(D.meshes, I);
  const crew = D.meshes.filter(m => m.layer === 'crew').length;
  ok(crew > 0 && D.tris.length > 0, `${name}: the crew layer and the outer skin were read`, `${crew} crew meshes, ${D.tris.length} skin triangles`);
  ok(o.length === 0, `${name}: no crew part stands out through the outer skin by more than ${TOL * 1000} mm`, o.length ? `${o.length} out: ${show(o)}` : '');
  if (argv.includes('--report')) for (const r of o) console.log('    ' + JSON.stringify(Object.assign({}, r, { m: undefined })));
  if (argv.includes('--selftest')) {
    // the doctored reading: the crew mesh that comes CLOSEST to the outer skin on the left wall (its largest depth, the
    // reading's own measure), pushed 8 mm outboard. (Not the largest x: the skin is wider at other stations, and once the
    // quadrant was seated 3 mm in, the outermost part sat well inside it - the THRPLATE runs on W10 and W5 planted the
    // move there and it stayed inside, "nothing found". A part that clears its skin by less than 4 mm must stand out by
    // more than 4 mm once moved 8 mm.)
    const crewM = D.meshes.filter(m => m.layer === 'crew' && !m.skinned);
    let best = null, bd = -0.004;
    for (const m of crewM) {
      if (m.P.length < 24) continue;
      let dm = -Infinity;
      for (let i = 0; i + 2 < m.P.length; i += 3) {
        if (m.P[i] <= 0) continue;                                 // the left wall: +x, the side the move pushes out
        const dd = depth(I, [m.P[i] / 1000, m.P[i + 1] / 1000, m.P[i + 2] / 1000]); if (dd != null && dd > dm) dm = dd;
      }
      if (dm > bd) { bd = dm; best = m; }
    }
    if (!best) { ok(false, `${name} selftest: a crew part to move`); continue; }
    // pushed 8 mm along the reading's own ray (out from the section's axis, (0, yc(z))): a part on the belly's curve
    // pushed in x moved only 3.6 mm along its ray (thrplate-3, the floor's edge), so the move is radial, every point
    const Q = best.P.slice();
    for (let i = 0; i + 2 < Q.length; i += 3) {
      const c = I.yc(Q[i + 2] / 1000); if (c == null) continue;
      const rx = Q[i] / 1000, ry = Q[i + 1] / 1000 - c, L = Math.hypot(rx, ry); if (L < 1e-6) continue;
      Q[i] += 8 * rx / L; Q[i + 1] += 8 * ry / L;
    }
    const moved = Object.assign({}, best, { P: Q });
    const o2 = partsOut(D.meshes.map(m => (m === best ? moved : m)), I);
    ok(o2.some(r => r.m === moved && r.mm > 4), `${name} selftest: ${best.name} (its nearest point ${(bd * 1000).toFixed(1)} mm to the skin) moved 8 mm out along its rays is found out`, o2.length ? show(o2) : 'nothing found');
  }
}
console.log('GATE CREWSKIN: ' + (fails ? 'FAIL' : 'PASS'));
process.exit(fails ? 1 : 0);

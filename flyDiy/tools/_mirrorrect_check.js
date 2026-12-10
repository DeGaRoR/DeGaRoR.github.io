#!/usr/bin/env node
// MIRROR RECT CHECK - GATE MIRRORRECT (PERF-LEAD, 10 Dec 2026): a lake's capture draws only what its water reads (water.js ?mirrect=1).
//
// The user's rule of 20 Oct: lakes keep the full mirror. So the cut may leave out nothing a water pixel can read, and this gate tries to
// find one that does: random eyes, turns, lenses and lakes; on each lake random points, each moved by a random walk inside the shader's cap
// (MIR.perturb of the view distance); where the moved point lands in the capture, it must land inside the rectangle.
//   1. THE BOUND - no read outside the rectangle (0 texels of padding), no read where the answer is "no water"; the same test with the walk
//      left out of the bound must FAIL (the control: the points do reach the edge)
//   2. THE GAIN - a far pond's rectangle is small, the sea and a list that is not whole keep the whole capture
//   3. THE CULL - three's own frustum, made from rectCull's projection, keeps every sphere that touches the rectangle and drops what is
//      outside; the z and w rows are untouched; the object's update gives the projection back to the bit
//   4. THE WIRING - three still walks the children culling and asks a LOD for its update on the way; mirrorRender gives the projection back
//      on a throw too; the switch is off unless asked
//
// node tools/_mirrorrect_check.js
'use strict';
const fs = require('fs'), path = require('path');
let fails = 0;
const verdict = (ok, line) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + line); };
const src = p => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
const THREE = require('../vendor/three.min.js'), W = require('../src/viewer/water.js'), M = W.mirror;
let seed = 20261210; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const w = 2080, h = 636;

// the capture's camera for an eye, as mirrorRender makes it (the eye mirrored about the plane, the guard band round the lens)
function capture(pos, yaw, pitch, roll, fov, aspect, waterY) {
  const cam = new THREE.PerspectiveCamera(fov, aspect, 0.1, 60000);
  cam.position.copy(pos); cam.quaternion.setFromEuler(new THREE.Euler(pitch, yaw, roll, 'YXZ')); cam.updateMatrixWorld(true);
  const fwd = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0).applyQuaternion(cam.quaternion); cam.getWorldDirection(fwd);
  const mc = new THREE.PerspectiveCamera(), G = M.guard, tv = Math.tan(Math.PI / 360 * fov);
  mc.position.set(pos.x, 2 * waterY - pos.y, pos.z); fwd.y = -fwd.y; up.y = -up.y; mc.up.copy(up); mc.lookAt(fwd.add(mc.position));
  mc.fov = 360 / Math.PI * Math.atan(tv * G); mc.aspect = aspect; mc.near = 0.1; mc.far = 4000; mc.updateProjectionMatrix(); mc.updateMatrixWorld(true);
  return mc;
}
// one round: how many reads land in the capture, and how many of those outside the rectangle
function hunt(N, perturbOfBound) {
  seed = 20261210; const K = M.perturb, pad = M.rectPad; M.rectPad = 0;
  const o = { views: 0, whole: 0, none: 0, cut: 0, reads: 0, out: 0, noneRead: 0, worst: 0, area: 0 }, v = new THREE.Vector4();
  for (let i = 0; i < N; i++) {
    const waterY = 20 + 300 * rnd(), agl = 0.5 + Math.pow(rnd(), 3) * 800, pos = new THREE.Vector3(rnd() * 4000, waterY + agl, rnd() * 4000);
    const mc = capture(pos, rnd() * 6.283, (rnd() - 0.6) * 1.2, (rnd() - 0.5) * (rnd() < 0.3 ? 2 : 0.2), 30 + 40 * rnd(), 1.3 + 2.2 * rnd(), waterY);
    const quads = []; for (let k = 0, n = 1 + Math.floor(rnd() * 4); k < n; k++) { const a = rnd() * 6.283, d = Math.pow(rnd(), 2) * 4000, s = 10 + 500 * rnd() * rnd(), t = 10 + 500 * rnd() * rnd();
      const x = pos.x + d * Math.cos(a), z = pos.z + d * Math.sin(a); quads.push({ x0: x - s, x1: x + s, z0: z - t, z1: z + t, y: waterY + (rnd() - 0.5) * 8 }); }
    W.setLakes(quads, false); M.perturb = perturbOfBound; const r = W.mirrorRect(THREE, mc, pos, waterY, w, h); M.perturb = K;
    o.views++; if (r === null) { o.whole++; continue; } if (r === false) o.none++; else { o.cut++; o.area += (r[2] - r[0]) * (r[3] - r[1]) / (w * h); }
    const VP = new THREE.Matrix4().multiplyMatrices(mc.projectionMatrix, mc.matrixWorldInverse);
    for (const q of quads) { if (Math.abs(q.y - waterY) >= 3) continue;
      for (let j = 0; j < 220; j++) {
        const x = q.x0 + (q.x1 - q.x0) * (j % 5 ? rnd() : Math.round(rnd())), z = q.z0 + (q.z1 - q.z0) * (j % 7 ? rnd() : Math.round(rnd()));
        const L = Math.hypot(x - pos.x, q.y - pos.y, z - pos.z), a = rnd() * 6.283, d = K * L * (j % 3 ? 1 : rnd());
        v.set(x + d * Math.cos(a), q.y, z + d * Math.sin(a), 1).applyMatrix4(VP);
        if (!(v.w > 0)) continue; const u = v.x / v.w, t = v.y / v.w; if (u <= -1 || u >= 1 || t <= -1 || t >= 1) continue;
        o.reads++; if (r === false) { o.noneRead++; continue; }
        const X = (u * 0.5 + 0.5) * w, Y = (t * 0.5 + 0.5) * h, e = Math.max(r[0] - X, X - r[2], r[1] - Y, Y - r[3]); if (e > 0.51) { o.out++; o.worst = Math.max(o.worst, e); } } }
  }
  M.rectPad = pad; return o;
}
console.log('1. THE BOUND');
{ const a = hunt(6000, M.perturb);
  verdict(a.reads > 100000 && a.cut > 1000 && a.none > 300 && a.out === 0 && a.noneRead === 0, `${a.views} views (${a.cut} cut to ${(a.area / a.cut * 100).toFixed(0)} % of the capture on average, ${a.none} with no water to read it, ${a.whole} whole), ${a.reads} reads: ${a.out} outside the rectangle, ${a.noneRead} where it said none`);
  const b = hunt(1500, 1e-6);
  verdict(b.out + b.noneRead > 100, `the control, the walk left out of the bound: ${b.out} reads outside (the worst by ${b.worst.toFixed(0)} texels), ${b.noneRead} where it said none - the hunt does find them`); }
console.log('2. THE GAIN');
{ const pos = new THREE.Vector3(0, 52, 0), mc = capture(pos, 0, -0.02, 0, 45, 3.27, 50);
  W.setLakes([{ x0: -40, x1: 40, z0: -940, z1: -860, y: 50 }], false); const r = W.mirrorRect(THREE, mc, pos, 50, w, h), A = r ? (r[2] - r[0]) * (r[3] - r[1]) / (w * h) : 1;
  verdict(A < 0.2, `a pond 80 m across, 900 m ahead: ${(A * 100).toFixed(1)} % of the capture`);
  verdict(W.mirrorRect(THREE, mc, pos, 2, w, h) === null, 'a plane within 3.5 m of the sea: the whole capture');
  W.setLakes([{ x0: -40, x1: 40, z0: -940, z1: -860, y: 60 }], false); verdict(W.mirrorRect(THREE, mc, pos, 50, w, h) === false, 'a pond 10 m over the plane reads nothing of it: no capture');
  W.setLakes([{ x0: -40, x1: 40, z0: -940, z1: -860, y: 50 }], true); verdict(W.mirrorRect(THREE, mc, pos, 50, w, h) === null, 'other water drawn that is not in the list: the whole capture'); }
console.log('3. THE CULL');
{ let kept = 0, lost = 0, dropped = 0, inFull = 0, rows = true, back = true; const v = new THREE.Vector4(), s = new THREE.Sphere();
  for (let i = 0; i < 400; i++) {
    const pos = new THREE.Vector3(0, 50 + 100 * rnd(), 0), mc = capture(pos, rnd() * 6.283, -0.3 * rnd(), 0.4 * (rnd() - 0.5), 45, 3.27, 40);
    const x0 = Math.floor(rnd() * 1500), y0 = Math.floor(rnd() * 400), r = [x0, y0, x0 + 60 + Math.floor(rnd() * 500), y0 + 40 + Math.floor(rnd() * 190)];
    W.obliqueClip(THREE, mc, 40, false);
    const P0 = mc.projectionMatrix.clone(), full = new THREE.Matrix4().multiplyMatrices(P0, mc.matrixWorldInverse), F0 = new THREE.Frustum().setFromProjectionMatrix(full);
    const o = W.rectCull(THREE, mc, r, w, h), P1 = mc.projectionMatrix, F1 = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(P1, mc.matrixWorldInverse));
    for (const k of [2, 3, 6, 7, 10, 11, 14, 15]) if (P0.elements[k] !== P1.elements[k]) rows = false;
    for (let j = 0; j < 120; j++) {
      const a = rnd() * 6.283, d = 5 + 3000 * rnd() * rnd(); s.center.set(d * Math.cos(a), 40 + 60 * rnd(), d * Math.sin(a)); s.radius = 0.01;
      if (!F0.intersectsSphere(s)) continue; inFull++;
      v.set(s.center.x, s.center.y, s.center.z, 1).applyMatrix4(full); const X = (v.x / v.w * 0.5 + 0.5) * w, Y = (v.y / v.w * 0.5 + 0.5) * h, inside = X > r[0] && X < r[2] && Y > r[1] && Y < r[3], k = F1.intersectsSphere(s);
      if (inside) { if (k) kept++; else lost++; } else if (!k) dropped++; }
    o.update(mc); if (!P0.elements.every((e, k) => e === mc.projectionMatrix.elements[k])) back = false;
  }
  verdict(kept > 200 && lost === 0, `${kept} points inside the rectangle kept, ${lost} lost`);
  verdict(dropped > 0.95 * (inFull - kept), `${dropped} of the ${inFull - kept} points of the capture outside it dropped`);
  verdict(rows, 'the z and w rows are untouched (the sort, the water\'s clip plane)'); verdict(back, 'the projection comes back to the bit'); }
console.log('4. THE WIRING');
{ const t = src('vendor/three.min.js'), s = src('src/viewer/water.js'), mp = s.slice(s.indexOf('function mirrorRender('), s.indexOf('function obliqueClip('));
  verdict(/isLOD\)\w+\.autoUpdate===!0&&\w+\.update\(\w+\)/.test(t), 'three asks a LOD for its update(camera) while it culls');
  verdict(/let rEnd = null;/.test(mp) && /rEnd = rectCull\(THREE, mc, rect, w, h\); scene\.add\(rEnd\);/.test(mp) && /finally \{ MIR\.capturing = false; if \(rEnd\) \{ rEnd\.update\(mc\); scene\.remove\(rEnd\); \}/.test(mp), 'the object goes last in the scene, and the projection comes back on a throw too');
  verdict(mp.indexOf('rectCull(') > mp.indexOf('obliqueClip(THREE, mc, waterY, RZ);') && mp.indexOf('rEnd.update(mc)') < mp.indexOf('U.uWMirrorVP.value.multiplyMatrices('), "the cut comes after the water's clip plane and is gone before the water reads the projection");
  verdict(M.rect === false && /MIR\.rect = \/\[\?&\]mirrect=1\(\?:&\|\$\)\/\.test\(S\)/.test(s), 'off unless ?mirrect=1');
  verdict(/WATER\.setLakes\(lakeQuads, idx\.length > 0\)/.test(src('src/viewer/render_world.js')), 'the world hands over the lakes it draws, and says when other water is drawn'); }
console.log(`GATE MIRRORRECT: ${fails ? 'FAIL (' + fails + ')' : 'PASS'}`);
process.exit(fails ? 1 : 0);

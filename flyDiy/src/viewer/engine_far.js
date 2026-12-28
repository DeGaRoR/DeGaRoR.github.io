// engine_far.js - THE ENGINE UNDER ITS CLOSED COWL, NOT DRAWN FROM OUTSIDE (ENGINE-FAR, A1; * Garage 28 Dec 2026 - A0 for the
// user's 30 fps on the 3080, flydiy-notes/plans/PLANE-DRAWING-LIST-2026-12-28.md)
//
// The flown aeroplane draws its engine in ~25 meshes (WS-299 census: the C172 25, the Cub 27 - one mesh a material of the whole
// unit: emCase, emBarrel, emFin, emHead, emMag, emCarb, emMount ...), most of them inside a closed, opaque cowl. A mesh that no
// eye outside the aeroplane can see is not drawn outside the cockpit view.
//
// WHICH (once a model, under the roll-out's screen - build()): per engine unit (model.engRigs, not a propeller), a voxel grid
// over the unit's box grown by S.margin (0.3 m: the cowl round it inside the grid - a cowl further off meets the grid's
// boundary, which counts as outside, so the engine is seen: never the other way), in S.vox cells (grown past S.maxVox). The OCCLUDERS are marked solid - every triangle of the aeroplane's STILL, OPAQUE,
// DOUBLE-SIDED, CASTING meshes (the direct meshes of model.grp: the cowl, the fuselage's skin and its firewall face) that
// overlaps a voxel (the triangle-box overlap: a surface that leaves no 6-connected gap). Not an occluder: a moving part (the
// propeller, the spinner, the cowl flaps, the controls), glass, a lamp, anything CABIN-FAR may hide (its live cabin), the
// engine itself. Then the OUTSIDE is flooded (6-connected) from the grid's boundary - so the cabin side behind the firewall
// counts as outside too. An engine mesh is HIDDEN only if none of its triangles touches an outside voxel (nor a solid one with
// an outside neighbour): every way out from it passes through the cowl or the skin. A real opening (the exhaust cut, the exit
// gap, a cut cylinder head, a horseshoe, the spinner's ring) lets the flood in and keeps what it reaches. A slit narrower than
// about two voxels (5-6 mm cells on a light engine: ~1 cm) may be closed by the marking - what it could show is a sliver
// about 1 px wide at the chase. The frame pair (outside, at the stand and taxiing) is the proof at the benchmark views.
// The shadows: a hidden mesh is enclosed by casters (the occluders cast), so it never won a texel of a shadow map - the fold
// zeroes its bone and nothing changes.
//
// THE SWITCH (frame(), beside CABIN-FAR's, after the eye is placed): the hidden meshes are only hidden (the cockpit view is
// whole on its first frame). Full: the cockpit view, the shed, a model's first WARM frames (its buffers go up under the
// screen), the option off, the eye inside an engine's box (a camera pushed into the nose), ANY damage (dmgNow not clean: the
// cowl's panels tear off as debris, the mount bends - until the repair), and any occluder mesh not shown (whatever hid it).
// Dials: ?enginefar=0 | 1; window.ENGINE_FAR.S, .stats(model).
(function () {
  'use strict';
  const W = typeof window !== 'undefined' ? window : globalThis;
  const WARM = 4;                       // frames a new model is drawn full first (CABIN-FAR's)
  const q = /[?&]enginefar=([01])/.exec((W.location && W.location.search) || '');
  const S = { on: true, force: q ? q[1] === '1' : null, vox: 0.005, margin: 0.3, maxVox: 8e6, last: null };

  // triangle / axis-aligned box overlap (separating axes, Akenine-Moller): the box at c with half h, the triangle a, b, c3
  const _v = [new Float64Array(3), new Float64Array(3), new Float64Array(3)], _e = [new Float64Array(3), new Float64Array(3), new Float64Array(3)];
  function triBox(cx, cy, cz, h, A, B, C) {
    const v0 = _v[0], v1 = _v[1], v2 = _v[2];
    v0[0] = A[0] - cx; v0[1] = A[1] - cy; v0[2] = A[2] - cz; v1[0] = B[0] - cx; v1[1] = B[1] - cy; v1[2] = B[2] - cz; v2[0] = C[0] - cx; v2[1] = C[1] - cy; v2[2] = C[2] - cz;
    for (let k = 0; k < 3; k++) { const mn = Math.min(v0[k], v1[k], v2[k]), mx = Math.max(v0[k], v1[k], v2[k]); if (mn > h || mx < -h) return false; }
    const e0 = _e[0], e1 = _e[1], e2 = _e[2];
    for (let k = 0; k < 3; k++) { e0[k] = v1[k] - v0[k]; e1[k] = v2[k] - v1[k]; e2[k] = v0[k] - v2[k]; }
    // the nine edge x axis tests
    for (let i = 0; i < 3; i++) {
      const e = _e[i];
      for (let ax = 0; ax < 3; ax++) {
        // axis = unit(ax) x e
        const a = [0, 0, 0]; if (ax === 0) { a[1] = -e[2]; a[2] = e[1]; } else if (ax === 1) { a[0] = e[2]; a[2] = -e[0]; } else { a[0] = -e[1]; a[1] = e[0]; }
        const p0 = a[0] * v0[0] + a[1] * v0[1] + a[2] * v0[2], p1 = a[0] * v1[0] + a[1] * v1[1] + a[2] * v1[2], p2 = a[0] * v2[0] + a[1] * v2[1] + a[2] * v2[2];
        const r = h * (Math.abs(a[0]) + Math.abs(a[1]) + Math.abs(a[2]));
        if (Math.min(p0, p1, p2) > r || Math.max(p0, p1, p2) < -r) return false;
      }
    }
    // the triangle's plane
    const nx = e0[1] * e1[2] - e0[2] * e1[1], ny = e0[2] * e1[0] - e0[0] * e1[2], nz = e0[0] * e1[1] - e0[1] * e1[0];
    const d = nx * v0[0] + ny * v0[1] + nz * v0[2], r = h * (Math.abs(nx) + Math.abs(ny) + Math.abs(nz));
    return Math.abs(d) <= r;
  }

  // the voxels a triangle overlaps, each handed to fn(i) (stop when it returns true)
  function voxTri(G, A, B, C, fn) {
    const v = G.v, h = v * 0.5 * (1 + 1e-6);
    const x0 = Math.max(0, Math.floor((Math.min(A[0], B[0], C[0]) - G.o[0]) / v)), x1 = Math.min(G.nx - 1, Math.floor((Math.max(A[0], B[0], C[0]) - G.o[0]) / v));
    const y0 = Math.max(0, Math.floor((Math.min(A[1], B[1], C[1]) - G.o[1]) / v)), y1 = Math.min(G.ny - 1, Math.floor((Math.max(A[1], B[1], C[1]) - G.o[1]) / v));
    const z0 = Math.max(0, Math.floor((Math.min(A[2], B[2], C[2]) - G.o[2]) / v)), z1 = Math.min(G.nz - 1, Math.floor((Math.max(A[2], B[2], C[2]) - G.o[2]) / v));
    if (x0 > x1 || y0 > y1 || z0 > z1) return false;
    for (let z = z0; z <= z1; z++) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      if (!triBox(G.o[0] + (x + 0.5) * v, G.o[1] + (y + 0.5) * v, G.o[2] + (z + 0.5) * v, h, A, B, C)) continue;
      if (fn(x + G.nx * (y + G.ny * z))) return true;
    }
    return false;
  }

  // every triangle of a mesh, in the aeroplane group's frame (M: grp^-1 x matrixWorld), handed to fn(A, B, C) (stop on true)
  function eachTri(mesh, M, fn) {
    const g = mesh.geometry, pa = g && g.attributes && g.attributes.position; if (!pa) return false;
    const e = M.elements, ix = g.index, n = ix ? ix.count : pa.count;
    const s = g.drawRange ? Math.max(0, g.drawRange.start) : 0, cnt = g.drawRange && Number.isFinite(g.drawRange.count) ? Math.min(n - s, g.drawRange.count) : n - s;
    const P = [new Float64Array(3), new Float64Array(3), new Float64Array(3)];
    for (let t = s; t + 2 < s + cnt; t += 3) {
      for (let k = 0; k < 3; k++) {
        const vi = ix ? ix.getX(t + k) : t + k, x = pa.getX(vi), y = pa.getY(vi), z = pa.getZ(vi), p = P[k];
        p[0] = e[0] * x + e[4] * y + e[8] * z + e[12]; p[1] = e[1] * x + e[5] * y + e[9] * z + e[13]; p[2] = e[2] * x + e[6] * y + e[10] * z + e[14];
      }
      if (fn(P[0], P[1], P[2])) return true;
    }
    return false;
  }

  // the boxes are compared in the group's frame: a mesh's box there
  function boxIn(THREE, mesh, M, out) {
    const g = mesh.geometry; if (!g.boundingBox) g.computeBoundingBox();
    const b = g.boundingBox; if (!b || !isFinite(b.min.x)) return false;
    const c = new THREE.Vector3();
    for (let k = 0; k < 8; k++) { c.set(k & 1 ? b.max.x : b.min.x, k & 2 ? b.max.y : b.min.y, k & 4 ? b.max.z : b.min.z).applyMatrix4(M);
      out[0] = Math.min(out[0], c.x); out[1] = Math.min(out[1], c.y); out[2] = Math.min(out[2], c.z); out[3] = Math.max(out[3], c.x); out[4] = Math.max(out[4], c.y); out[5] = Math.max(out[5], c.z); }
    return true;
  }
  const meets = (a, b) => a[0] <= b[3] && a[3] >= b[0] && a[1] <= b[4] && a[4] >= b[1] && a[2] <= b[5] && a[5] >= b[2];
  const shown = (o, top) => { for (let p = o; p && p !== top; p = p.parent) if (!p.visible) return false; return true; };

  // an occluder: a still mesh of the group itself, opaque, double-sided, casting, never hidden by CABIN-FAR, not a lamp or glass
  function occluder(THREE, o, m, cabinLive) {
    if (!o.isMesh || o.parent !== m.grp || o.isSkinnedMesh || o.isInstancedMesh || o.userData.shadowFoldMesh) return false;
    if (cabinLive && cabinLive.has(o)) return false;
    if ((m.props || []).indexOf(o) >= 0) return false;
    const mt = o.material; if (!mt || Array.isArray(mt) || mt.transparent || (mt.opacity !== undefined && mt.opacity < 1) || mt.alphaTest > 0 || mt.depthWrite === false || mt.colorWrite === false) return false;
    if (mt.side !== THREE.DoubleSide) return false;
    if (!(o.castShadow || o.userData.foldCast)) return false;
    return true;
  }

  // the engine units' meshes worth the test: what an engine rig carries, the propellers apart
  function units(m) {
    const out = [];
    for (const e of m.engRigs || []) { const o = e && e.obj; if (!o || (o.userData && o.userData.spinAxis)) continue; const ms = []; o.traverse(c => { if (c.isMesh) ms.push(c); }); if (ms.length) out.push({ grp: o, meshes: ms }); }
    return out;
  }

  function build(THREE, m) {
    const t0 = (typeof performance !== 'undefined') ? performance.now() : 0;
    const grp = m.grp; grp.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(grp.matrixWorld).invert(), Mof = o => new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld);
    const cabinLive = m.cabinFar && m.cabinFar.live ? new Set(m.cabinFar.live) : null;
    const occ = []; for (const o of grp.children) if (occluder(THREE, o, m, cabinLive)) occ.push({ o, M: Mof(o), box: (() => { const b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity]; return boxIn(THREE, o, Mof(o), b) ? b : null; })() });
    const F = { hide: [], hid: [], boxes: [], occ: [], simple: false, warm: 0, info: { units: 0, meshes: 0, hidden: 0, occluders: 0, vox: [], ms: 0, why: '' } };
    const occUsed = new Set();
    for (const U of units(m)) {
      F.info.units++; F.info.meshes += U.meshes.length;
      const box = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity], Ms = U.meshes.map(Mof);
      U.meshes.forEach((o, i) => boxIn(THREE, o, Ms[i], box));
      if (!isFinite(box[0])) continue;
      for (let k = 0; k < 3; k++) { box[k] -= S.margin; box[k + 3] += S.margin; }
      // the grid (grown in voxel size past maxVox: a bigger engine is judged a little coarser)
      const L = [box[3] - box[0], box[4] - box[1], box[5] - box[2]];
      let v = S.vox; if (L[0] * L[1] * L[2] / (v * v * v) > S.maxVox) v = Math.cbrt(L[0] * L[1] * L[2] / S.maxVox);
      const G = { v, o: [box[0], box[1], box[2]], nx: Math.ceil(L[0] / v) + 1, ny: Math.ceil(L[1] / v) + 1, nz: Math.ceil(L[2] / v) + 1 };
      const N = G.nx * G.ny * G.nz, st = new Uint8Array(N);   // 0 air, 1 solid, 2 outside
      F.info.vox.push([G.nx, G.ny, G.nz, +v.toFixed(4)]);
      // the occluders, solid
      let used = 0;
      for (const Q of occ) { if (!Q.box || !meets(Q.box, box)) continue; let any = false;
        eachTri(Q.o, Q.M, (A, B, C) => { voxTri(G, A, B, C, i => { st[i] = 1; any = true; return false; }); return false; });
        if (any) { used++; occUsed.add(Q); } }
      if (!used) continue;   // nothing round it: all of it is seen
      // the outside, flooded from the boundary (6-connected)
      const qu = new Int32Array(N); let qh = 0, qt = 0;
      const seed = i => { if (st[i] === 0) { st[i] = 2; qu[qt++] = i; } };
      for (let z = 0; z < G.nz; z++) for (let y = 0; y < G.ny; y++) for (let x = 0; x < G.nx; x++)
        if (x === 0 || y === 0 || z === 0 || x === G.nx - 1 || y === G.ny - 1 || z === G.nz - 1) seed(x + G.nx * (y + G.ny * z));
      const sx = 1, sy = G.nx, sz = G.nx * G.ny;
      while (qh < qt) { const i = qu[qh++], x = i % G.nx, y = ((i / G.nx) | 0) % G.ny, z = (i / sz) | 0;
        if (x > 0) seed(i - sx); if (x < G.nx - 1) seed(i + sx); if (y > 0) seed(i - sy); if (y < G.ny - 1) seed(i + sy); if (z > 0) seed(i - sz); if (z < G.nz - 1) seed(i + sz); }
      // a mesh seen: one of its triangles on an outside voxel, or on a solid one with an outside neighbour
      const outNb = i => { const x = i % G.nx, y = ((i / G.nx) | 0) % G.ny, z = (i / sz) | 0;
        return (x > 0 && st[i - sx] === 2) || (x < G.nx - 1 && st[i + sx] === 2) || (y > 0 && st[i - sy] === 2) || (y < G.ny - 1 && st[i + sy] === 2) || (z > 0 && st[i - sz] === 2) || (z < G.nz - 1 && st[i + sz] === 2); };
      U.meshes.forEach((o, k) => {
        const seen = eachTri(o, Ms[k], (A, B, C) => voxTri(G, A, B, C, i => st[i] === 2 || (st[i] === 1 && outNb(i))));
        if (!seen) F.hide.push(o);
      });
      F.boxes.push(box);
    }
    F.occ = [...occUsed].map(Q => Q.o);
    F.info.hidden = F.hide.length; F.info.occluders = F.occ.length;
    F.info.ms = +(((typeof performance !== 'undefined') ? performance.now() : 0) - t0).toFixed(1);
    return F;
  }

  function show(F, simple) {
    if (F.simple === simple) return;
    F.simple = simple;
    if (simple) { for (const o of F.hide) if (o.visible) { o.visible = false; F.hid.push(o); } }
    else { for (const o of F.hid) o.visible = true; F.hid = []; }
  }
  // made once a model, under the roll-out's screen, after CABIN-FAR's (its live cabin is no occluder)
  function ready(THREE, m) {
    if (!m || !m.grp || m.engineFar !== undefined || (S.force === null ? !S.on : !S.force)) return;
    let F; try { F = build(THREE, m); } catch (e) { console.warn('engine far:', e && (e.stack || e.message)); F = null; }
    m.engineFar = F; S.last = F && F.info;
  }
  const clean = D => !D || (!(D.br && D.br.length) && !(D.nPc > 1) && D.sS === '0:0');
  const _eye = { x: 0, y: 0, z: 0 };
  // after the eye is placed, before the render: full = the cockpit view; D: app.js dmgNow's state; eye: the camera's world position
  function frame(THREE, m, full, inShed, D, eye) {
    if (!m || !m.grp) return;
    let F = m.engineFar;
    const want = S.force === null ? S.on : S.force;
    if (F === undefined) { if (inShed || !want) return; ready(THREE, m); F = m.engineFar; }
    if (!F || !F.hide.length) return;
    let why = '';
    if (full) why = 'cockpit'; else if (inShed) why = 'shed'; else if (!want) why = 'off'; else if (F.warm < WARM) { F.warm++; why = 'warm'; }
    else if (!clean(D)) why = 'damage';
    if (!why) for (const o of F.occ) if (!shown(o, m.grp.parent)) { why = 'occluder hidden'; break; }
    if (!why && eye && F.boxes.length) {
      const e = m.grp.matrixWorld.elements;   // the eye in the group's frame (a rigid transform: the transpose of its rotation)
      const dx = eye.x - e[12], dy = eye.y - e[13], dz = eye.z - e[14];
      const sx = Math.hypot(e[0], e[1], e[2]) || 1, sy = Math.hypot(e[4], e[5], e[6]) || 1, sz = Math.hypot(e[8], e[9], e[10]) || 1;
      _eye.x = (e[0] * dx + e[1] * dy + e[2] * dz) / (sx * sx); _eye.y = (e[4] * dx + e[5] * dy + e[6] * dz) / (sy * sy); _eye.z = (e[8] * dx + e[9] * dy + e[10] * dz) / (sz * sz);
      for (const b of F.boxes) if (_eye.x >= b[0] && _eye.x <= b[3] && _eye.y >= b[1] && _eye.y <= b[4] && _eye.z >= b[2] && _eye.z <= b[5]) { why = 'eye inside'; break; }
    }
    F.info.why = why;
    show(F, !why);
  }
  function drop(m) { const F = m && m.engineFar; if (!F) { if (m) m.engineFar = undefined; return; } show(F, false); m.engineFar = undefined; }

  W.ENGINE_FAR = { S, build, ready, frame, drop, triBox, stats: m => (m && m.engineFar ? Object.assign({ simple: m.engineFar.simple }, m.engineFar.info) : null) };
})();

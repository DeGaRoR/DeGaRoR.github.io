// rwy_kit.js - THE RUNWAY KIT (WS-138, the user 30 Nov 2026: "we need a new, proper, professional and optimized, textures and
// weathered wind sock model, as well as the PAPI and VASI, and all accessories of runways"). The plan:
// D:/Dev/flydiy-notes/WS-138-RUNWAY-KIT-PLAN.md.
//
// ONE HOST for what a runway stands beside it - the windsock, the buoys of a sea lane (and, in the later steps, the PAPI's
// housings, the cones, the tyres, the signs) - so that the three hand-copies of the sock (render_world's strips, render_world's
// analytic HOME, hangar.js's door view) read ONE model, and so that the island's twenty-odd strips stop costing a draw a piece.
//
// STEP 1 (no look change): THE MERGED POOL. A pool is ONE mesh holding many copies of one template geometry, each copy a SLOT
// (a key, a place, a turn, a scale) written into the merged arrays on the CPU - the same transform the GPU applied to the
// mesh it replaces (position + quaternion x scale), so the pixels are the old ones within float noise, with the SAME material
// object (the same program: no instancing, no batching, no new define - GATE PROGRAMS, FRAMECOST's `programs`).
//   - a slot whose place did not change writes nothing (the paused frame, the calm day: no upload);
//   - a HIDDEN slot is collapsed to its anchor (zero area: nothing rasterised) without restructuring the arrays;
//   - the arrays are rebuilt only when a slot is added or removed (a strip stood or taken away: the load, an edit);
//   - the changed slots go up as ONE update range (min..max) per attribute per flush.
// A pool casts NO shadow (castShadow false - and so render_world's nearTag never puts it in the craft's map): what casts a
// shadow stays a plain mesh while it can reach the sun's map (render_world kitShadowNear) - see SOCKS below.
//
// THE SOCK (today's, unchanged in step 1): a 6 m pole (0.09 / 0.11 m) and an open 10-sided cone 0.75 -> 0.35 m, 2.6 m long, hung
// 0.5 m under the pole's top and 1.3 m out along the wind; the sag law W13 (render_world aimSock): mouth upwind, the droop
// 0.85 x (1 - V / 8 m/s) (level from 8 m/s = 15.5 kt), a calm sock hanging along (0.30, -0.92, 0.18).
(function () {
  'use strict';
  const SOCK = {
    poleR: [0.09, 0.11], poleH: 6,              // the pole: top and foot radius, height (m)
    mouthR: 0.75, tailR: 0.35, len: 2.6, sides: 10,   // the sock: an open cone
    pivot: 0.5, hang: 1.3,                      // the swivel under the pole's top; the sock's centre out from it along the wind
    off: 9,                                     // a strip's sock: this far outside its edge, abeam its centre
    poleCol: 0xd8d2c4, sockCol: 0xe4622e,
    calmV: 0.3, fullV: 8, sagMax: 0.85,         // the sag law (m/s)
    calmDir: [0.30, -0.92, 0.18],
  };
  // the direction from the swivel to the sock's centre (unit; the mouth faces the wind) - W13's law, verbatim
  function sockDir(wx, wz, out) {
    const o = out || [0, 0, 0], mag = Math.hypot(wx, wz);
    if (mag < SOCK.calmV) { const c = SOCK.calmDir, il = 1 / (Math.sqrt(c[0] * c[0] + c[1] * c[1] + c[2] * c[2]) || 1); o[0] = c[0] * il; o[1] = c[1] * il; o[2] = c[2] * il; return o; }   // (three's normalize, op for op)
    const sag = SOCK.sagMax * Math.max(0, 1 - mag / SOCK.fullV), k = Math.sqrt(1 - sag * sag);
    o[0] = wx / mag * k; o[1] = -sag; o[2] = wz / mag * k;
    return o;
  }
  // a strip's sock: the pole's foot (x, z) off the strip's edge, abeam its centre (render_world standStrip, G2300)
  function sockPlace(a) {
    return [a.x - Math.sin(a.hdg) * (a.wid / 2 + SOCK.off), a.z + Math.cos(a.hdg) * (a.wid / 2 + SOCK.off)];
  }
  const poleGeometry = (THREE, h) => new THREE.CylinderGeometry(SOCK.poleR[0], SOCK.poleR[1], h != null ? h : SOCK.poleH);
  const sockGeometry = THREE => new THREE.CylinderGeometry(SOCK.mouthR, SOCK.tailR, SOCK.len, SOCK.sides, 1, true);

  // ---- THE BUOYS of a sea lane (G396.2): their places, unchanged - orange every 100 m down both edges, a white trio across
  // each end (x 1.6), a green four at the touchdown target (x 1.6) -> [{ x, z, hex, r }]
  const BUOY = { R: 0.9, wSeg: 20, hSeg: 14, every: 100, edge: 0xff6a00, end: 0xf4f2ea, tdz: 0x35c46a, big: 1.6, bobBox: 900, lift: 0.15 };
  function buoyPlaces(a) {
    const out = [], ca = Math.cos(a.hdg), sa = Math.sin(a.hdg);
    const along = (s, w) => [a.x + s * ca - w * sa, a.z + s * sa + w * ca];
    const half = a.len / 2, hw = a.wid / 2;
    const put = (p, hex, r) => out.push({ x: p[0], z: p[1], hex, r: r || 0 });
    for (let s = -half; s <= half + 1e-6; s += BUOY.every) for (const w of [-hw, hw]) put(along(s, w), BUOY.edge);
    for (const s of [-half, half]) for (const w of [-hw * 0.5, 0, hw * 0.5]) put(along(s, w), BUOY.end, BUOY.big);
    if (a.tdz) for (const w of [-hw, -hw * 0.5, hw * 0.5, hw]) { const dx = a.tdz[0] - a.x, dz = a.tdz[1] - a.z; const st = dx * ca + dz * sa; put(along(st, w), BUOY.tdz, BUOY.big); }
    return out;
  }

  // ---- THE MERGED POOL ---------------------------------------------------------------------------------------------------
  // pool(THREE, geo, mat, { name, receiveShadow }) -> { mesh, add(key, p, q, s, hidden), place(key, p, q, s), hide(key, h),
  // remove(key), has(key), flush(), stats(), slots() }. p [x, y, z]; q [x, y, z, w] or null (no turn); s a uniform scale (1).
  function pool(THREE, geo, mat, opt) {
    const o = opt || {};
    const A = geo && geo.attributes ? geo.attributes : {}, TP = A.position && A.position.array, TN = A.normal && A.normal.array, TU = A.uv && A.uv.array;
    const TI = geo && geo.index && geo.index.array ? geo.index.array : null;
    const nv = TP ? TP.length / 3 : 0, ni = TI ? TI.length : nv;
    let tr = 0; for (let i = 0; i < nv; i++) tr = Math.max(tr, Math.hypot(TP[i * 3], TP[i * 3 + 1], TP[i * 3 + 2]));   // the template's reach about its origin
    const slots = new Map(), order = [];
    const mesh = new THREE.Mesh(new THREE.BufferGeometry(), mat);
    mesh.name = o.name || 'kit:pool'; mesh.castShadow = false; mesh.receiveShadow = !!o.receiveShadow;
    mesh.matrixAutoUpdate = false; mesh.visible = false; mesh.userData.kitPool = true;
    let struct = true, lo = Infinity, hi = -1, nlo = Infinity, nhi = -1, shown = 0;
    const slack = o.slack != null ? o.slack : 5;   // (m) a slot may move this far from where the last rebuild saw it and stay in the sphere
    const ST = { rebuilds: 0, writes: 0, uploads: 0 };
    let pos = null, nor = null;
    // one slot's vertices: v' = p + q (s v), n' = q n; a hidden slot collapses to p
    function write(sl, withN) {
      const b = sl.i * nv * 3, p = sl.p, s = sl.s, q = sl.q, hid = sl.hidden;
      const qx = q ? q[0] : 0, qy = q ? q[1] : 0, qz = q ? q[2] : 0, qw = q ? q[3] : 1;
      for (let k = 0; k < nv; k++) {
        const j = k * 3, d = b + j;
        if (hid) { pos[d] = p[0]; pos[d + 1] = p[1]; pos[d + 2] = p[2]; continue; }
        let x = TP[j] * s, y = TP[j + 1] * s, z = TP[j + 2] * s;
        if (q) {   // three's Vector3.applyQuaternion
          const tx = 2 * (qy * z - qz * y), ty = 2 * (qz * x - qx * z), tz = 2 * (qx * y - qy * x);
          x += qw * tx + qy * tz - qz * ty; y += qw * ty + qz * tx - qx * tz; z += qw * tz + qx * ty - qy * tx;
        }
        pos[d] = p[0] + x; pos[d + 1] = p[1] + y; pos[d + 2] = p[2] + z;
        if (withN && nor && TN) {
          let nx = TN[j], ny = TN[j + 1], nz = TN[j + 2];
          if (q) { const tx = 2 * (qy * nz - qz * ny), ty = 2 * (qz * nx - qx * nz), tz = 2 * (qx * ny - qy * nx);
            nx += qw * tx + qy * tz - qz * ty; ny += qw * ty + qz * tx - qx * tz; nz += qw * tz + qx * ty - qy * tx; }
          nor[d] = nx; nor[d + 1] = ny; nor[d + 2] = nz;
        }
      }
      ST.writes++;
    }
    function rebuild() {
      const n = order.length;
      const g = new THREE.BufferGeometry();
      pos = new Float32Array(n * nv * 3); nor = TN ? new Float32Array(n * nv * 3) : null;
      const uv = TU ? new Float32Array(n * nv * 2) : null;
      const big = n * nv > 65535, idx = big ? new Uint32Array(n * ni) : new Uint16Array(n * ni);
      shown = 0;
      order.forEach((key, i) => {
        const sl = slots.get(key); sl.i = i; write(sl, true); if (!sl.hidden) shown++;
        if (uv) uv.set(TU, i * nv * 2);
        for (let k = 0; k < ni; k++) idx[i * ni + k] = (TI ? TI[k] : k) + i * nv;
      });
      if (n && nv) {
        g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        if (nor) g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
        if (uv) g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
        g.setIndex(new THREE.BufferAttribute(idx, 1));
        // the sphere: every slot's anchor and the template's reach (a hidden slot too - it can be shown without a rebuild)
        let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity, rr = 0;
        for (const key of order) { const sl = slots.get(key), p = sl.p; x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); z0 = Math.min(z0, p[2]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); z1 = Math.max(z1, p[2]); rr = Math.max(rr, tr * sl.s); }
        const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, cz = (z0 + z1) / 2;
        let R = 0; for (const key of order) { const p = slots.get(key).p; R = Math.max(R, Math.hypot(p[0] - cx, p[1] - cy, p[2] - cz)); }
        if (THREE.Sphere && THREE.Vector3) g.boundingSphere = new THREE.Sphere(new THREE.Vector3(cx, cy, cz), R + rr + slack);
        else if (g.computeBoundingSphere) g.computeBoundingSphere();
      }
      const old = mesh.geometry; mesh.geometry = g; if (old && old.dispose) old.dispose();
      mesh.visible = shown > 0; struct = false; lo = Infinity; hi = -1; nlo = Infinity; nhi = -1; ST.rebuilds++;
    }
    const same = (a, b) => (a === b) || (!!a && !!b && a[0] === b[0] && a[1] === b[1] && a[2] === b[2] && (a.length < 4 || a[3] === b[3]));
    // (a move alone leaves the normals: a buoy's bob writes and uploads its positions only)
    const mark = (sl, withN) => { if (struct) return; write(sl, withN); lo = Math.min(lo, sl.i); hi = Math.max(hi, sl.i); if (withN) { nlo = Math.min(nlo, sl.i); nhi = Math.max(nhi, sl.i); } };
    const api = {
      mesh, nv, stats: () => Object.assign({ slots: order.length, shown, verts: order.length * nv }, ST),
      has: key => slots.has(key),
      add(key, p, q, s, hidden) {
        if (slots.has(key)) api.remove(key);
        slots.set(key, { key, i: -1, p: p.slice(), q: q ? q.slice() : null, s: s || 1, hidden: !!hidden }); order.push(key); struct = true;
      },
      remove(key) { if (!slots.has(key)) return; slots.delete(key); order.splice(order.indexOf(key), 1); struct = true; },
      place(key, p, q, s) {
        const sl = slots.get(key); if (!sl) return false;
        const sc = s || 1;
        const turn = !same(sl.q, q) || sl.s !== sc;
        if (!turn && same(sl.p, p)) return false;
        sl.p = p.slice(); sl.q = q ? q.slice() : null; sl.s = sc;
        if (!sl.hidden) mark(sl, turn);
        return true;
      },
      hide(key, h) {
        const sl = slots.get(key); if (!sl || sl.hidden === !!h) return;
        sl.hidden = !!h; shown += h ? -1 : 1; mark(sl, !h);
        if (!struct) mesh.visible = shown > 0;
      },
      flush() {
        if (struct) { rebuild(); return; }
        if (hi < 0) return;
        const g = mesh.geometry, P = g.attributes.position, N = g.attributes.normal;
        const up = (at, a, b) => { if (!at || b < 0) return; if (at.clearUpdateRanges) { at.clearUpdateRanges(); at.addUpdateRange(a * nv * 3, (b - a + 1) * nv * 3); } at.needsUpdate = true; };
        up(P, lo, hi); up(N, nlo, nhi);
        ST.uploads++; lo = Infinity; hi = -1; nlo = Infinity; nhi = -1;
      },
      // the slots' world vertices, read back for a digest (GATE RWYKIT, tools/_rwykit_digest.js)
      slots: () => order.map(key => { const sl = slots.get(key); return { key, p: sl.p.slice(), q: sl.q ? sl.q.slice() : null, s: sl.s, hidden: sl.hidden, i: sl.i }; }),
      verts(key) { const sl = slots.get(key); if (!sl || !pos || sl.i < 0) return null; return pos.subarray(sl.i * nv * 3, (sl.i + 1) * nv * 3); },
      dispose() { if (mesh.geometry && mesh.geometry.dispose) mesh.geometry.dispose(); if (mesh.parent) mesh.parent.remove(mesh); },
    };
    return api;
  }

  const RWY_KIT = { SOCK, BUOY, sockDir, sockPlace, poleGeometry, sockGeometry, buoyPlaces, pool };
  if (typeof window !== 'undefined') window.RWY_KIT = RWY_KIT;
  if (typeof globalThis !== 'undefined') globalThis.RWY_KIT = RWY_KIT;
  if (typeof module !== 'undefined' && module.exports) module.exports = RWY_KIT;
})();

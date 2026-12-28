// cabin_far.js - THE CABIN SEEN FROM OUTSIDE (CABIN-FAR, WS-299; the user, 15 Dec 2026, on the per-part census)
//
// The census (flydiy-notes/asks/WS-299-part-census.md): a flown aeroplane draws its cabin's insides in 104-124 draws, the
// panel's hands and switches 52-70 of them, for a few dozen pixels behind glass. The user: keep the cabin, draw it
// SIMPLIFIED outside the cockpit view - all the instruments one texture on the dash, only the pedals, the throttle and the
// stick or yoke still models, the seats at a low level of detail, the full cabin back in the cockpit, a graphics option.
//
// WHAT IS MADE, once per flown model, on the first flight frame (under the roll-out screen):
//   THE PICTURE   the panel of THIS build, drawn flat: every triangle of the crew layer's dash objects, of the dash's own
//                 face and of the 'gauge' parts (hands, cards, switches, as captured) goes through a small z-buffer on the
//                 CPU, seen square on from the pilot's side. The dials' pixels come from the panel's own canvases through the
//                 triangles' uv. No program, no render target, no read-back.
//   THE SWATCHES  a strip along the bottom of the same texture: one flat cell per cabin colour.
//   ONE MESH      the dash's large faces (uv on the picture), the low seats (data.seatFar, the seat generator's level 2) and
//                 the furniture over FURN_R (uv on a swatch), welded and indexed.
//   THE CONTROLS  the stick, yoke, wheel, pedals and throttles are in the same mesh, at its tail, and keep moving: their
//                 vertices are re-posed from their own group's matrix when one has moved STILL_M at its far end (pose()).
// So the whole cabin is ONE DRAW with ONE MATERIAL (Perf Lead, 15 Dec: a draw costs 24 us on the render thread, and a
// material change on top; triangles are cheap).
// THE MATERIAL is the gauge faces' own (CAGE_PANEL.material('faces')) with this texture for a map: the same program. That
// shader reads the panel lights' strength in the texture's alpha and the dimmer in emissiveIntensity, so the picture is lit
// at night as the panel is; a swatch's alpha is 0 (no glow).
//
// THE SWITCH (frame(), after the eye is placed, before the render): the full cabin stays built, uploaded and posed and is
// only hidden, so the cockpit view is whole on its first frame. Full also: in the shed, for a model's first frames (its
// buffers go up under the screen, not at the first look inside), when the option says so, and once the CABIN is hurt: a
// rigid simple cabin never stands in a bent skin (the user: "not to break deformation with plane merging").
// HURT (hurt()): a broken member of the fuselage's bays the cabin stands in or of anything else, the gear apart, that the
// cabin's parts are tied to (zoneOf: tied), a triangle torn out of the cabin's own meshes whatever broke (torn), one of those bays' nodes off the core piece, or a
// LASTING bend there of BEND metres. Never the elastic flex (the state holds permanent sets only), never a gear member that tore nothing, nor a
// bend of the wings, the engine mount or the tail: an ordinary hard landing must not pop the cabin. It holds until the aeroplane is
// repaired (the state clean again), so it cannot flicker at the threshold. The liner, the glass and the people are not touched.
// Dials: ?cabinfar=0 | 1 over the graphics row; window.CABIN_FAR.S, .stats().
(function () {
  'use strict';
  const W = typeof window !== 'undefined' ? window : globalThis;
  const KEEP = /^edCtl_(stick|yoke|wheel|sideStick|pedal|throttle)/;   // the controls that stay models
  const TW = 1024, TH = 512, SWH = 32, PH = TH - SWH, CELL = 16;       // the texture; the swatch strip's height; a swatch
  const FURN_R = 0.04;                 // m: furniture smaller than this (its half diagonal) goes
  const PLATE_R = 0.06;                // m: a dash object this large keeps its front faces as geometry
  const FRONT = 0.14, BACK = -0.12;    // m: the dash's slab, before and behind the dials' mean plane
  const BEND = 0.03;                   // m: a lasting bend at the cabin that shows from outside (a member's set over its length, or its kink)
  const TIE_K = 6;                     // the nodes a point of the cabin is taken to follow after a break (the skin's own tie is 4: zoneOf)
  const STILL_M = 0.002;               // m: a control that moved less than this at its far end is not re-posed
  const WARM = 4;                      // frames a new model is drawn full first
  const q = /[?&]cabinfar=([01])/.exec((W.location && W.location.search) || '');
  const S = { mode: 'simple', force: q ? (q[1] === '1' ? 'simple' : 'full') : null, last: null };

  const hexOf = c => [(c >> 16) & 255, (c >> 8) & 255, c & 255];

  // a panel material's pixels, shrunk (a dial is ~500 px in the atlas, ~80 in the picture); null where there are none
  function sampler(mat, cache) {
    if (cache.has(mat)) return cache.get(mat);
    let r = null;
    try {
      const im = mat && mat.map && mat.map.image;
      if (im && im.width && typeof document !== 'undefined') {
        const w = Math.min(1024, im.width), h = Math.max(1, Math.round(im.height * w / im.width));
        const c = document.createElement('canvas'); c.width = w; c.height = h;
        const g = c.getContext('2d', { willReadFrequently: true });
        g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
        g.drawImage(im, 0, 0, w, h);
        const d = g.getImageData(0, 0, w, h);
        if (d && d.data && d.data.length === w * h * 4) r = { w, h, d: d.data, flip: mat.map.flipY !== false };
      }
    } catch (e) { r = null; }
    cache.set(mat, r); return r;
  }

  // the z-buffer: triangles in picture pixels (x right, y up, z toward the pilot)
  function raster(L, buf, z) {
    for (const t of L) {
      const [x0, y0, z0, x1, y1, z1, x2, y2, z2] = t.p;
      const A = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0);
      if (Math.abs(A) < 1e-6) continue;
      const xa = Math.max(0, Math.floor(Math.min(x0, x1, x2))), xb = Math.min(TW - 1, Math.ceil(Math.max(x0, x1, x2)));
      const ya = Math.max(0, Math.floor(Math.min(y0, y1, y2))), yb = Math.min(PH - 1, Math.ceil(Math.max(y0, y1, y2)));
      for (let y = ya; y <= yb; y++) for (let x = xa; x <= xb; x++) {
        const px = x + 0.5, py = y + 0.5;
        const b = ((px - x0) * (y2 - y0) - (x2 - x0) * (py - y0)) / A, c = ((x1 - x0) * (py - y0) - (px - x0) * (y1 - y0)) / A, a = 1 - b - c;
        if (a < -1e-4 || b < -1e-4 || c < -1e-4) continue;
        const zz = a * z0 + b * z1 + c * z2, i = y * TW + x;
        if (zz < z[i] - (t.over ? 0.002 : 0)) continue;
        let r = t.c[0], g = t.c[1], bl = t.c[2], al = t.glow || 0, op = t.op == null ? 1 : t.op;
        if (t.s) {
          const u = a * t.uv[0] + b * t.uv[2] + c * t.uv[4], v = a * t.uv[1] + b * t.uv[3] + c * t.uv[5], s = t.s;
          const sx = Math.max(0, Math.min(s.w - 1, Math.floor(u * s.w))), vy = s.flip ? 1 - v : v, sy = Math.max(0, Math.min(s.h - 1, Math.floor(vy * s.h))), k = (sy * s.w + sx) * 4;
          if (t.ink) op *= s.d[k + 3] / 255; else if (t.face) al = s.d[k + 3];
          if (!t.dark) { r = r * s.d[k] / 255; g = g * s.d[k + 1] / 255; bl = bl * s.d[k + 2] / 255; }
        }
        if (op <= 0.004) continue;
        const o = i * 4;
        buf[o] = buf[o] * (1 - op) + r * t.k * op; buf[o + 1] = buf[o + 1] * (1 - op) + g * t.k * op; buf[o + 2] = buf[o + 2] * (1 - op) + bl * t.k * op;
        if (!t.over) { buf[o + 3] = al; z[i] = zz; }
      }
    }
  }

  function build(THREE, m) {
    const D = m.data, CP = W.CAGE_PANEL;
    if (!D || !D.cage || !D.layers || !m.grp || !m.meshes || !CP || !CP.material) return null;
    const t0 = W.performance ? performance.now() : 0, G = D.groups, MT = D.mats || m.mats || {};
    const faces = CP.material('faces'); if (!faces) return null;
    // ---- the crew layer's objects, and which buckets are the cabin's alone
    const objs = new Map(), crewV = {};
    for (const [lay, key, v0, v1, id] of D.layers) {
      if (lay !== 'crew' || !G[key]) continue;
      crewV[key] = (crewV[key] || 0) + (v1 - v0);
      const rec = MT[key] || {};
      if (rec.char) continue;
      let o = objs.get(id); if (!o) objs.set(id, o = { id, runs: [] });
      o.runs.push([key, v0, v1]);
    }
    const cabin = new Set();
    for (const key in crewV) if (!(MT[key] || {}).char && crewV[key] === G[key].pos.length / 3) cabin.add(key);
    const seatIds = new Set(D.seatFar && D.seatFar.pos ? D.seatFar.ids : []);
    for (const o of objs.values()) {
      const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
      for (const [key, v0, v1] of o.runs) { const p = G[key].pos; for (let i = v0 * 3; i < v1 * 3; i++) { const k = i % 3; if (p[i] < lo[k]) lo[k] = p[i]; if (p[i] > hi[k]) hi[k] = p[i]; } }
      o.c = [0, 1, 2].map(k => (lo[k] + hi[k]) / 2); o.r = Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 2; o.lo = lo; o.hi = hi;
    }
    // ---- the dash's frame: the dials' mean plane (n toward the pilot), u up, r to the pilot's right
    let n = [0, 0, 0], c0 = [0, 0, 0], wA = 0;
    for (const o of objs.values()) for (const [key, v0, v1] of o.runs) {
      if ((MT[key] || {}).panel !== 'faces') continue;
      const p = G[key].pos, nn = G[key].nrm;
      for (let v = v0; v < v1; v++) { for (let k = 0; k < 3; k++) { n[k] += nn[v * 3 + k]; c0[k] += p[v * 3 + k]; } wA++; }
    }
    const nl = Math.hypot(n[0], n[1], n[2]), dash = wA > 0 && nl > 0.3 * wA;
    let u = null, r = null, box = null; const onDash = new Set();
    const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    let face = G.sdashFace || null;
    const neg = a => { const o = new Float32Array(a.length); for (let i = 0; i < a.length; i++) o[i] = -a[i]; return o; };
    let P = null;      // a model point -> [right, up, out] on the dash, metres
    if (dash) {
      n = n.map(x => x / nl); c0 = c0.map(x => x / wA);
      u = [-n[1] * n[0], 1 - n[1] * n[1], -n[1] * n[2]]; const ul = Math.hypot(u[0], u[1], u[2]) || 1; u = u.map(x => x / ul);
      r = [u[1] * n[2] - u[2] * n[1], u[2] * n[0] - u[0] * n[2], u[0] * n[1] - u[1] * n[0]];
      // the plate is one open sheet, and its own normals look away from the pilot (its material draws both sides): turned round,
      // or the picture has no surface (seen on the stills of 16 Dec: a hole where the dash should be; GATE CABINFAR C17)
      if (face) { let s = 0; for (let v = 0; v < face.nrm.length; v += 3) s += face.nrm[v] * n[0] + face.nrm[v + 1] * n[1] + face.nrm[v + 2] * n[2]; if (s < 0) face = { pos: face.pos, nrm: neg(face.nrm), uv: face.uv }; }
      P = (x, y, z) => { const d = [x - c0[0], y - c0[1], z - c0[2]]; return [dot(d, r), dot(d, u), dot(d, n)]; };
      // the rectangle: the dash's own face, or the dials' spread where a build has none
      const R = [1e9, 1e9, -1e9, -1e9], grow = q2 => { R[0] = Math.min(R[0], q2[0]); R[1] = Math.min(R[1], q2[1]); R[2] = Math.max(R[2], q2[0]); R[3] = Math.max(R[3], q2[1]); };
      if (face) for (let v = 0; v < face.pos.length; v += 3) { const w = P(face.pos[v], face.pos[v + 1], face.pos[v + 2]); if (w[2] > BACK && w[2] < FRONT) grow(w); }
      for (const o of objs.values()) for (const [key, v0, v1] of o.runs) if ((MT[key] || {}).panel === 'faces') for (let v = v0; v < v1; v++) grow(P(G[key].pos[v * 3], G[key].pos[v * 3 + 1], G[key].pos[v * 3 + 2]));
      R[0] -= 0.02; R[1] -= 0.02; R[2] += 0.02; R[3] += 0.02; box = R;
      for (const o of objs.values()) {
        if (seatIds.has(o.id)) continue;
        const w = P(o.c[0], o.c[1], o.c[2]); let out = -1e9, inn = 1e9;
        for (let k = 0; k < 8; k++) { const d = P(k & 1 ? o.lo[0] : o.hi[0], k & 2 ? o.lo[1] : o.hi[1], k & 4 ? o.lo[2] : o.hi[2])[2]; out = Math.max(out, d); inn = Math.min(inn, d); }
        if (w[0] > R[0] && w[0] < R[2] && w[1] > R[1] && w[1] < R[3] && inn > BACK - 0.1 && out < FRONT + 0.06 && w[2] > BACK && w[2] < FRONT) onDash.add(o.id);
      }
    }
    // ---- colours: the cabin's own darkness (aeroskin.js AERO_CABIN_FS) is in the swatch, this shader has none
    let dk = 1; try { const U = W.AEROSKIN.aeroSharedU(THREE); dk = 1 - Math.max(0, Math.min(1, U.uCabin.value.x)); } catch (e) {}
    const lin = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }, enc = v => Math.round(255 * Math.min(1, v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055));
    // METALS: this shader draws every piece matt, and a metal has next to no colour of its own - in here it mirrors a dark cabin. The
    // instrument plate (metal 0.92) came out five times too light on the stills of 16 Dec, cream in the panel lamps' light: measured
    // there, 0.2 of its colour is what the game shows
    const AF = (W.AEROSKIN && W.AEROSKIN.AERO_FINISH) || {}, metalOf = rec => { const a = rec && rec.fin && AF[rec.fin]; return a ? a.metal || 0 : 0; };
    const shade = (hex, rec) => { const k = (rec && rec.inside ? dk : 1) * (1 - 0.87 * metalOf(rec)); return hexOf(hex).map(v => enc(lin(v) * k)); };
    const cells = new Map(), MAXC = Math.floor(TW / CELL) * Math.floor(SWH / CELL);
    const cellOf = (hex, rec) => { const k = shade(hex, rec).map(v => v >> 2).join(); let c = cells.get(k); if (!c) { if (cells.size >= MAXC) return cells.values().next().value; c = { i: cells.size, rgb: shade(hex, rec) }; cells.set(k, c); } return c; };
    const uvCell = c => { const nx = Math.floor(TW / CELL), x = c.i % nx, y = Math.floor(c.i / nx); return [(x + 0.5) * CELL / TW, (y + 0.5) * CELL / TH]; };
    // ---- the picture
    const buf = new Float32Array(TW * TH * 4), tris = [], overs = [], sc = new Map();
    const X = dash ? w => (w[0] - box[0]) / (box[2] - box[0]) * TW : null, Y = dash ? w => (w[1] - box[1]) / (box[3] - box[1]) * PH : null;
    const addTris = (key, g, v0, v1, off) => {
      const rec = MT[key] || {}; if (rec.char || rec.lamp) return;
      const pk = rec.panel, mt = pk && pk !== 'gps' && pk !== 'gps2' ? CP.material(pk) : null;
      const smp = mt ? sampler(mt, sc) : null, cut = mt && pk !== 'faces' && pk !== 'needle' && (mt.transparent || mt.alphaTest > 0), over = pk === 'ao' || (pk && rec.opacity < 1) || cut;   // (cut: a paper label, its edges its own alpha)
      if (!pk && rec.opacity < 1) return;                       // a clear thing over the dash
      if (over && !smp) return;                                  // an overlay without its pixels would be a solid block
      const col = pk === 'gps' || pk === 'gps2' ? [16, 22, 26] : pk === 'ao' ? [0, 0, 0] : pk ? hexOf(rec.color == null ? 0xffffff : rec.color) : shade(rec.color == null ? 0x808080 : rec.color, rec);
      const p = g.pos, nn = g.nrm, uv = g.uv;
      for (let v = v0; v + 2 < v1; v += 3) {
        const q3 = [], z3 = []; let nk = 0;
        for (let j = 0; j < 3; j++) { const i = (v + j) * 3, w = P(p[i] + off[0], p[i + 1] + off[1], p[i + 2] + off[2]); q3.push(X(w), Y(w), w[2]); z3.push(w[2]); nk += (nn[i] * n[0] + nn[i + 1] * n[1] + nn[i + 2] * n[2]) / 3; }
        if (Math.max(z3[0], z3[1], z3[2]) < BACK - 0.1) continue;
        (over ? overs : tris).push({ p: q3, c: col, s: smp, face: pk === 'faces', ink: over, dark: pk === 'ao', over, glow: pk === 'needle' ? 38 : pk === 'gps' || pk === 'gps2' ? 60 : 0,
          op: over ? (pk === 'ao' ? 0.8 : 1) : 1, k: over || pk === 'faces' ? 1 : 0.62 + 0.38 * Math.max(0, nk), uv: smp && uv ? [uv[v * 2], uv[v * 2 + 1], uv[v * 2 + 2], uv[v * 2 + 3], uv[v * 2 + 4], uv[v * 2 + 5]] : [0, 0, 0, 0, 0, 0] });
      }
    };
    const ctl = [], gaugeP = []; let nearDash = null;
    for (const pt of D.parts || []) {
      if (pt.kind === 'gauge') gaugeP.push(pt);
      else if (pt.kind === 'ctlMove' && pt.ctl && /^edCtl_/.test(pt.ctl.name || '')) ctl.push(pt);
    }
    if (dash) {
      if (face) addTris('sdashFace', face, 0, face.pos.length / 3, [0, 0, 0]);
      for (const o of objs.values()) if (onDash.has(o.id)) for (const [key, v0, v1] of o.runs) addTris(key, G[key], v0, v1, [0, 0, 0]);
      nearDash = pt => { const w = P(pt.pivot[0], pt.pivot[1], pt.pivot[2]); return w[0] > box[0] && w[0] < box[2] && w[1] > box[1] && w[1] < box[3] && w[2] > BACK && w[2] < FRONT + 0.06; };
      for (const pt of gaugeP.concat(ctl.filter(p => !KEEP.test(p.ctl.name)))) if (pt.pivot && nearDash(pt)) for (const key in pt.groups) addTris(key, pt.groups[key], 0, pt.groups[key].pos.length / 3, pt.pivot);
      // the ground of the picture: the dash's own colour, so nothing shows through where no triangle fell
      const bg = shade((MT.sdashFace && MT.sdashFace.color) || 0x2a2d33, Object.assign({}, MT.sdashFace, { inside: 1 }));
      for (let i = 0; i < TW * PH; i++) { buf[i * 4] = bg[0] * 0.8; buf[i * 4 + 1] = bg[1] * 0.8; buf[i * 4 + 2] = bg[2] * 0.8; }
      const z = new Float32Array(TW * PH).fill(-1e9);
      raster(tris, buf, z); raster(overs, buf, z);
    }
    // ---- the one mesh
    const pos = [], nrm = [], uvs = [];
    const tri = (p, nn, uv3) => {
      // the faces' program draws front faces only: the corners in the order their own normals say
      const e1 = [p[3] - p[0], p[4] - p[1], p[5] - p[2]], e2 = [p[6] - p[0], p[7] - p[1], p[8] - p[2]];
      const gx = e1[1] * e2[2] - e1[2] * e2[1], gy = e1[2] * e2[0] - e1[0] * e2[2], gz = e1[0] * e2[1] - e1[1] * e2[0];
      const s = gx * (nn[0] + nn[3] + nn[6]) + gy * (nn[1] + nn[4] + nn[7]) + gz * (nn[2] + nn[5] + nn[8]);
      for (const j of s < 0 ? [0, 2, 1] : [0, 1, 2]) { pos.push(p[j * 3], p[j * 3 + 1], p[j * 3 + 2]); nrm.push(nn[j * 3], nn[j * 3 + 1], nn[j * 3 + 2]); uvs.push(uv3[j * 2], uv3[j * 2 + 1]); }
    };
    const flat = (g, v0, v1, uv) => { for (let v = v0; v + 2 < v1; v += 3) tri(g.pos.subarray(v * 3, v * 3 + 9), g.nrm.subarray(v * 3, v * 3 + 9), [uv[0], uv[1], uv[0], uv[1], uv[0], uv[1]]); };
    // BOTH SIDES: a cabin material draws both (rec.sd none), this mesh's program the front alone. A solid needs no more; an
    // open sheet (a door's panel, seen from behind through the door's gaps) gets its back as triangles of its own. sd 'b': the back alone
    const openOf = runs => { const E = new Map(), id = (p, v) => Math.round(p[v * 3] * 5e3) + ',' + Math.round(p[v * 3 + 1] * 5e3) + ',' + Math.round(p[v * 3 + 2] * 5e3);
      for (const [g, v0, v1] of runs) for (let v = v0; v + 2 < v1; v += 3) { const q = [id(g.pos, v), id(g.pos, v + 1), id(g.pos, v + 2)]; if (q[0] === q[1] || q[1] === q[2] || q[2] === q[0]) continue;
        for (let j = 0; j < 3; j++) { const a = q[j], b = q[(j + 1) % 3], k = a < b ? a + '|' + b : b + '|' + a; E.set(k, (E.get(k) || 0) + 1); } }
      for (const n2 of E.values()) if (n2 & 1) return true; return false; };
    let nBack = 0;
    const sided = (g, v0, v1, uv, sd, open) => { const w = [uv[0], uv[1], uv[0], uv[1], uv[0], uv[1]];
      if (sd !== 'b') flat(g, v0, v1, uv);
      if (sd === 'b' || (!sd && open)) for (let v = v0; v + 2 < v1; v += 3) { tri(g.pos.subarray(v * 3, v * 3 + 9), neg(g.nrm.subarray(v * 3, v * 3 + 9)), w); nBack++; } };
    const faceMesh = m.meshes.sdashFace, faceAlone = !!(faceMesh && !(faceMesh.userData.still && faceMesh.userData.still.some(k => k !== 'sdashFace' && !cabin.has(k))));
    const pict = (g, v0, v1, lift) => {
      for (let v = v0; v + 2 < v1; v += 3) {
        const p = g.pos.slice(v * 3, v * 3 + 9), nn = g.nrm.subarray(v * 3, v * 3 + 9), uv = [];
        const k = (dot(nn.subarray(0, 3), n) + dot(nn.subarray(3, 6), n) + dot(nn.subarray(6, 9), n)) / 3;
        if (k < 0.5) continue;
        for (let j = 0; j < 3; j++) { const w = P(p[j * 3], p[j * 3 + 1], p[j * 3 + 2]); uv.push(Math.max(0, Math.min(1, X(w) / TW)), (SWH + Math.max(0.5, Math.min(PH - 0.5, Y(w)))) / TH); for (let a = 0; a < 3; a++) p[j * 3 + a] += n[a] * lift; }
        tri(p, nn, uv);
      }
    };
    let nFurn = 0, nGone = 0;
    if (dash && face) pict(face, 0, face.pos.length / 3, faceAlone ? 0 : 0.003);
    for (const o of objs.values()) {
      if (seatIds.has(o.id)) continue;
      const on = onDash.has(o.id);
      if (o.r < (on ? PLATE_R : FURN_R)) { nGone++; continue; }
      const open = !on && openOf(o.runs.map(([key, v0, v1]) => [G[key], v0, v1]));
      for (const [key, v0, v1] of o.runs) {
        const rec = MT[key] || {};
        if (!cabin.has(key) || rec.panel || rec.lamp || rec.lampCup || rec.opacity < 1) continue;
        if (on) pict(G[key], v0, v1, 0); else sided(G[key], v0, v1, uvCell(cellOf(rec.color == null ? 0x808080 : rec.color, rec)), rec.sd, open);
      }
      nFurn++;
    }
    const SF = D.seatFar; let seatT = 0;
    if (SF && SF.pos) for (let v = 0; v + 2 < SF.pos.length / 3; v += 3) { const uv = uvCell(cellOf(SF.col[v], { inside: 1 })); tri(SF.pos.subarray(v * 3, v * 3 + 9), SF.nrm.subarray(v * 3, v * 3 + 9), [uv[0], uv[1], uv[0], uv[1], uv[0], uv[1]]); seatT++; }
    // ---- the material: the faces', with this texture
    const mat = faces.clone();
    // (the faces' OWN hook, not what ATMO's accessor hands out: that one is wrapped already, and wrapped twice is a program of
    // its own; and the defines, which a copied standard material resets: without CRAFT_NEAR_ONLY the cabin took the far map's shadow)
    const ownHas = k => Object.prototype.hasOwnProperty.call(faces, k), hook = ownHas('onBeforeCompile') ? faces.onBeforeCompile : faces._atmoHook;
    if (hook) mat.onBeforeCompile = hook;
    if (ownHas('customProgramCacheKey')) mat.customProgramCacheKey = faces.customProgramCacheKey;
    mat.defines = Object.assign({}, faces.defines);
    mat.userData = Object.assign({}, faces.userData);
    mat.name = 'cabinFar';
    // welded: equal corners share a vertex (the controls are re-posed a vertex at a time)
    const P3 = [], N3 = [], U2 = [], IX = [];
    const weld = () => { const seenV = new Map(), v0 = P3.length / 3;
      for (let i = 0; i < pos.length / 3; i++) {
        const k = [pos[i * 3] * 1e4, pos[i * 3 + 1] * 1e4, pos[i * 3 + 2] * 1e4, nrm[i * 3] * 50, nrm[i * 3 + 1] * 50, nrm[i * 3 + 2] * 50, uvs[i * 2] * 8192, uvs[i * 2 + 1] * 8192].map(Math.round).join();
        let j = seenV.get(k); if (j === undefined) { j = P3.length / 3; seenV.set(k, j); P3.push(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]); N3.push(nrm[i * 3], nrm[i * 3 + 1], nrm[i * 3 + 2]); U2.push(uvs[i * 2], uvs[i * 2 + 1]); }
        IX.push(j); }
      pos.length = nrm.length = uvs.length = 0; return [v0, P3.length / 3]; };
    // ---- the other controls (the flap and trim levers, the brake, the doors' handles): off the dash's picture and as large as
    // the furniture kept, they are in the mesh, at rest
    const fixed = [];
    for (const pt of ctl) {
      if (KEEP.test(pt.ctl.name)) continue;
      if (!pt.pivot || (dash && nearDash(pt))) continue;
      const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
      for (const key in pt.groups) { const p = pt.groups[key].pos; for (let i = 0; i < p.length; i++) { const k = i % 3; if (p[i] < lo[k]) lo[k] = p[i]; if (p[i] > hi[k]) hi[k] = p[i]; } }
      if (!(Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 2 >= FURN_R)) continue;
      const a0 = pos.length;
      for (const key in pt.groups) { const rec = MT[key] || {}; if (!(rec.opacity < 1) && !rec.panel && !rec.lamp) flat(pt.groups[key], 0, pt.groups[key].pos.length / 3, uvCell(cellOf(rec.color == null ? 0x808080 : rec.color, rec))); }
      for (let k = a0; k < pos.length; k++) pos[k] += pt.pivot[k % 3];   // (its parts stand about its pivot, as the gauges' do)
      if (pos.length > a0) fixed.push(pt.ctl.name.replace('edCtl_', ''));
    }
    const far = [], live = [], moving = []; weld();
    const tail = P3.length / 3;
    // ---- the controls that stay models, at the mesh's tail: each in its own group's frame until pose() puts it there
    for (const pt of ctl) {
      const cm = (m.ctlMoves || []).find(x => x.c === pt.ctl); if (!cm) continue;
      for (const ch of cm.obj.children) if (ch.isMesh && !(ch.userData && ch.userData.pickPad)) live.push(ch);
      if (!KEEP.test(pt.ctl.name)) continue;
      for (const key in pt.groups) { const rec = MT[key] || {}; if (!(rec.opacity < 1)) flat(pt.groups[key], 0, pt.groups[key].pos.length / 3, uvCell(cellOf(rec.color == null ? 0x808080 : rec.color, rec))); }
      if (!pos.length) continue;
      const [v0, v1] = weld(); let r = 0; for (let v = v0; v < v1; v++) r = Math.max(r, Math.hypot(P3[v * 3], P3[v * 3 + 1], P3[v * 3 + 2]));
      moving.push({ obj: cm.obj, name: pt.ctl.name, v0, v1, r, at: null, p: new Float32Array(P3.slice(v0 * 3, v1 * 3)), n: new Float32Array(N3.slice(v0 * 3, v1 * 3)) });
    }
    if (P3.length) {
      const g = new THREE.BufferGeometry(), dyn = a => { if (moving.length) a.setUsage(THREE.DynamicDrawUsage); return a; };
      g.setAttribute('position', dyn(new THREE.BufferAttribute(new Float32Array(P3), 3))); g.setAttribute('normal', dyn(new THREE.BufferAttribute(new Float32Array(N3), 3))); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(U2), 2));
      g.setIndex(new THREE.BufferAttribute(P3.length / 3 > 65535 ? new Uint32Array(IX) : new Uint16Array(IX), 1));
      poseCtl(g, moving); g.computeBoundingBox(); g.computeBoundingSphere(); g.boundingSphere.radius += 0.3;   // (the controls' travel)
      for (const k of ['position', 'normal']) g.attributes[k].clearUpdateRanges();   // (the first upload is whole)
      // (it casts in the place of the parts it stands for: hidden, they leave the aeroplane's shadow, app.js shadowFoldBuild)
      const o = new THREE.Mesh(g, mat); o.castShadow = true; o.receiveShadow = true; o.visible = false; o.userData.cabinFar = 1; o.name = 'cabinFar'; { const r = live.find(x => x.material === faces) || faceMesh; if (r) { o.layers.mask = r.layers.mask; o.renderOrder = r.renderOrder; } } m.grp.add(o);   // (made after the craft was tagged: its layer and its place before the ground, as the faces have)
      far.push(o);
    }
    for (const g of m.gauges || []) for (const ch of g.obj.children) if (ch.isMesh && !(ch.userData && ch.userData.pickPad)) live.push(ch);
    const seen = new Set();
    for (const key of cabin) { const o = m.meshes[key]; if (!o || seen.has(o)) continue; if (!(o.userData.still && o.userData.still.some(k => !cabin.has(k) && !(k === 'sdashFace' && faceAlone && dash)))) { seen.add(o); live.push(o); } }
    if (dash && faceAlone && !seen.has(faceMesh)) live.push(faceMesh);
    // ---- the texture, written last: every swatch is known by now
    for (const c of cells.values()) { const nx = Math.floor(TW / CELL), x0 = (c.i % nx) * CELL, y0 = Math.floor(c.i / nx) * CELL; c.x0 = x0; c.y0 = y0; }
    const px = new Uint8Array(TW * TH * 4);
    for (const c of cells.values()) for (let y = 0; y < CELL; y++) for (let x = 0; x < CELL; x++) { const o = ((c.y0 + y) * TW + c.x0 + x) * 4; px[o] = c.rgb[0]; px[o + 1] = c.rgb[1]; px[o + 2] = c.rgb[2]; }
    for (let i = 0, o = SWH * TW * 4; i < TW * PH * 4; i++) px[o + i] = Math.max(0, Math.min(255, Math.round(buf[i])));
    const tex = new THREE.DataTexture(px, TW, TH, THREE.RGBAFormat);
    tex.colorSpace = THREE.SRGBColorSpace; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter; tex.generateMipmaps = true; tex.anisotropy = 4; tex.name = 'cabin far'; tex.needsUpdate = true;
    mat.map = tex;
    return { far, live, hid: [], grp: m.grp, hurt: null, hurtKey: '', zone: null, moving, poses: 0, simple: false, warm: 0, mat, faces, tex, px,
      info: { draws: far.length, tris: IX.length / 3, verts: P3.length / 3, controls: moving.map(c => c.name.replace('edCtl_', '')), fixed, ctlVerts: P3.length / 3 - tail, seatTris: seatT, backTris: nBack, live: live.length, dash, onDash: onDash.size, furniture: nFurn, gone: nGone, colours: cells.size, ms: W.performance ? +(performance.now() - t0).toFixed(1) : 0 } };
  }

  // the controls' vertices where their groups stand (app.js poseRigid writes the group's matrix, oblique frame included).
  // Only a control that moved STILL_M at its far end is written, and only its own span goes to the GPU
  function poseCtl(g, moving) {
    const A = g.attributes.position, B = g.attributes.normal; let n = 0;
    for (const c of moving) {
      const o = c.obj; if (o.matrixAutoUpdate) o.updateMatrix();
      const e = o.matrix.elements, q = c.at;
      if (q) { let d = 0; for (let j = 0; j < 3; j++) d = Math.max(d, Math.hypot(e[j * 4] - q[j * 4], e[j * 4 + 1] - q[j * 4 + 1], e[j * 4 + 2] - q[j * 4 + 2])); if (d * c.r + Math.hypot(e[12] - q[12], e[13] - q[13], e[14] - q[14]) < STILL_M) continue; }
      c.at = Array.from(e); n++;
      const P = A.array, N = B.array, p = c.p, u = c.n;
      for (let i = 0, k = c.v0 * 3; i < p.length; i += 3, k += 3) {
        const x = p[i], y = p[i + 1], z = p[i + 2], a = u[i], b = u[i + 1], w = u[i + 2];
        P[k] = e[0] * x + e[4] * y + e[8] * z + e[12]; P[k + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; P[k + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
        N[k] = e[0] * a + e[4] * b + e[8] * w; N[k + 1] = e[1] * a + e[5] * b + e[9] * w; N[k + 2] = e[2] * a + e[6] * b + e[10] * w;
      }
      A.addUpdateRange(c.v0 * 3, p.length); B.addUpdateRange(c.v0 * 3, p.length);
    }
    if (n) { A.needsUpdate = true; B.needsUpdate = true; }
    return n;
  }

  function show(F, simple) {
    if (F.simple === simple) return;
    F.simple = simple;
    if (simple) { for (const o of F.live) if (o.visible) { o.visible = false; F.hid.push(o); } }
    else { for (const o of F.hid) o.visible = true; F.hid = []; }
    for (const o of F.far) o.visible = simple;
  }

  // the members round the cabin: the fuselage's own (beam.sec), with an end on a bay the simple cabin's mesh overlaps. toDef:
  // the visual's frame into the def's (app.js wreckToDef)
  function zoneOf(F, def, toDef) {
    const rings = new Map(), N = def.nodes;
    N.forEach((nd, i) => { const t = /^S(\d+)[BT][LR]$/.exec(nd.tag || ''); if (t) { const k = +t[1]; if (!rings.has(k)) rings.set(k, []); rings.get(k).push(i); } });
    let x0 = Infinity, x1 = -Infinity;
    for (const o of F.far) { if (o.parent !== F.grp) continue; const g = o.geometry; if (!g.boundingBox) g.computeBoundingBox(); const a = g.boundingBox.min, b = g.boundingBox.max;
      for (let k = 0; k < 8; k++) { const x = toDef([k & 1 ? b.x : a.x, k & 2 ? b.y : a.y, k & 4 ? b.z : a.z])[0]; x0 = Math.min(x0, x); x1 = Math.max(x1, x); } }
    const nodes = new Set(), ks = [...rings.keys()].sort((a, b) => a - b), xr = k => rings.get(k).map(i => N[i].p[0]);
    for (let j = 0; j + 1 < ks.length; j++) { const xs = xr(ks[j]).concat(xr(ks[j + 1])); if (Math.max(...xs) >= x0 && Math.min(...xs) <= x1) for (const i of rings.get(ks[j]).concat(rings.get(ks[j + 1]))) nodes.add(i); }
    const beams = new Set(); def.beams.forEach((b, bi) => { if (b.sec === 'fuselage' && (!nodes.size || nodes.has(b.a) || nodes.has(b.b))) beams.add(bi); });
    // TIED: the members that tear the cabin's parts when they break, whatever they belong to - skin_break.js ties each point to its 4
    // nearest nodes (bindNearest) and a member broken at one of them takes it along. A tree 2.5 m off the C172's nose broke wing and
    // bracing members alone: ~2000 triangles of the real cabin gone, its panel split, and the fuselage's own members whole (16 Dec).
    // TIE_K nodes a point, more than the game's, so a doubt shows the full cabin. Never a gear member
    const near = new Set(), seen = new Set(), bd = new Float64Array(TIE_K), bn = new Int32Array(TIE_K);
    for (const o of F.far) { if (o.parent !== F.grp) continue; const p = o.geometry.attributes.position.array;
      for (let v = 0; v < p.length; v += 3) { const c = Math.round(p[v] * 25) + ',' + Math.round(p[v + 1] * 25) + ',' + Math.round(p[v + 2] * 25); if (seen.has(c)) continue; seen.add(c);   // (a point every 4 cm)
        const q = toDef([p[v], p[v + 1], p[v + 2]]); bd.fill(Infinity); bn.fill(-1);
        for (let i = 0; i < N.length; i++) { const a = N[i].p, d = (a[0] - q[0]) ** 2 + (a[1] - q[1]) ** 2 + (a[2] - q[2]) ** 2; if (d >= bd[TIE_K - 1]) continue;
          let j = TIE_K - 1; while (j > 0 && bd[j - 1] > d) { bd[j] = bd[j - 1]; bn[j] = bn[j - 1]; j--; } bd[j] = d; bn[j] = i; }
        for (const i of bn) if (i >= 0) near.add(i); } }
    const tied = new Set(); def.beams.forEach((b, bi) => { if (b.sec !== 'gear' && !beams.has(bi) && (near.has(b.a) || near.has(b.b))) tied.add(bi); });
    return { nodes, beams, tied, x0, x1 };
  }
  // TORN: did the skin's break take a triangle out of one of the cabin's own meshes (skin_break.js's count, kept a record as it rebuilds
  // its index or tears by stretch)? Whatever broke, the gear too: 68 triangles gone under the C172's broken leg are a torn cabin (16 Dec).
  // Asked once a frame between a break and the switch; the meshes are looked at only when the count of all the records moved
  function torn(F) {
    const recs = W.FLYDIY_SKINBREAK_RECS ? W.FLYDIY_SKINBREAK_RECS() : []; let n = 0; for (const R of recs) n += R.removed || 0;
    if (n === F.tornN) return 0; F.tornN = n; let t = 0;
    for (const R of recs) if (R.removed > 0 && F.live.some(o => o.geometry && (R.geo === o.geometry || (R.geos && R.geos.includes(o.geometry))))) t += R.removed;
    return t;
  }
  // is the cabin hurt (the header)? D: app.js dmgNow's state. Looked at again only when the breaks or the sets moved
  function hurt(F, D, def, toDef) {
    if (!D || (!(D.br && D.br.length) && !(D.nPc > 1) && D.sS === '0:0')) { F.hurt = null; F.hurtKey = ''; F.tornN = 0; return false; }   // whole, or repaired
    if (F.hurt) return true;
    if (D.br && D.br.length && F.live) { const t = torn(F); if (t) { F.hurt = t + ' triangles torn'; return true; } }
    const key = D.vB + '|' + (D.br ? D.br.length : 0) + '|' + D.nPc + '|' + D.sS + '|' + D.vD; if (key === F.hurtKey) return false;
    F.hurtKey = key;
    const Z = F.zone || (F.zone = zoneOf(F, def, toDef));
    for (const bi of D.br || []) if (Z.beams.has(bi) || Z.tied.has(bi)) { F.hurt = 'member ' + bi + ' broken'; return true; }
    if (D.pc && D.nPc > 1) for (const i of Z.nodes) if (D.pc[i] !== 0) { F.hurt = 'node ' + i + ' on a loose piece'; return true; }
    for (const bi of Z.beams) { const k = D.bend && D.bend.get(bi), d = Math.max(D.set ? Math.abs(D.set[bi]) * (def.beams[bi].L || 0) : 0, k ? Math.abs(k.dk) || 0 : 0);
      if (d >= BEND) { F.hurt = 'member ' + bi + ' bent ' + (d * 100).toFixed(1) + ' cm'; return true; } }
    return false;
  }

  // made once a model, where a simple cabin is wanted: under the roll-out's screen (app.js cabinReady) - in frame() only when
  // that was missed (the option turned on in flight)
  function ready(THREE, m) {
    if (!m || !m.grp || m.cabinFar !== undefined || (S.force || S.mode) !== 'simple') return;
    let F; try { F = build(THREE, m); } catch (e) { console.warn('cabin far:', e && (e.stack || e.message)); F = null; }
    m.cabinFar = F; S.last = F && F.info;
  }

  // after the eye is placed, before the render: full = the cockpit view; D, def, toDef: the damage (hurt(), above). held: the solver broke
  // down and the aeroplane stands at its last sound pose - its damage is not numbers then, so the cabin keeps the answer it had too
  function frame(THREE, m, full, inShed, D, def, toDef, held) {
    if (!m || !m.grp) return;
    let F = m.cabinFar;
    const want = (S.force || S.mode) === 'simple';
    if (F === undefined) {
      if (inShed || !want) return;
      ready(THREE, m); F = m.cabinFar;
    }
    if (!F) return;
    if (!inShed && (held ? F.hurt : hurt(F, D, def, toDef))) full = true;
    if (F.warm < WARM && !inShed) { F.warm++; full = true; }
    show(F, want && !full && !inShed);
    if (F.simple && F.moving.length) F.poses += poseCtl(F.far[0].geometry, F.moving);
    if (F.simple && F.mat.emissiveIntensity !== F.faces.emissiveIntensity) F.mat.emissiveIntensity = F.faces.emissiveIntensity;   // pre-ok: the faces' own drive, as cockpit.js set it this frame
  }
  // a model leaving: its texture and buffers with it
  function drop(m) { const F = m && m.cabinFar; if (!F) return; show(F, false); for (const o of F.far) { if (o.parent) o.parent.remove(o); o.geometry.dispose(); } F.tex.dispose(); F.mat.dispose(); m.cabinFar = undefined; }

  W.CABIN_FAR = { S, build, ready, frame, hurt, drop, KEEP, BEND, stats: m => (m && m.cabinFar ? Object.assign({ simple: m.cabinFar.simple, hurt: m.cabinFar.hurt, poses: m.cabinFar.poses }, m.cabinFar.info) : null) };
})();

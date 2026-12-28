#!/usr/bin/env node
// GATE FLYTANK (PERF-FLYLOAD, 23 Dec 2026): THE FLOWN AEROPLANE CARRIES ITS TANK, HOWEVER SLOW THE MACHINE.
//
// The HP's census (hpflydiag2.json): the Cub's nose tank - edVessel_0_shell / hard / seal / mark and edFuel_0 - was missing
// from the test field's flown aeroplane for the whole flight, and from the phone garage's boot capture. The energy layer
// shapes an 'auto' nose tank afresh on every page, SLICED (a piece a frame, _cage_energy.js noseAuto) and draws nothing of
// it until the last piece (TANK_NOSE_PENDING); a snapshot taken meanwhile froze the aeroplane without it, and nothing took
// it again (the shape then drawn was the one the spec already held: no commit, no key moved). The fix (app.js FLY-TANK):
//   (a) the field page (PHONE_FLY) shapes it to the end at once while its loading screen is up; the garage keeps slicing
//   (b) every snapshot waits for a pending shaping (8 s at most); one taken while still pending is stale and the next trip
//       takes it again
// The rows, on node pages of the Cub (the validated card, its tank left to the bay rule) with the slicing FORCED by the
// rig's knob (window.TANK_AUTO_SLICED = SLICE pieces a frame - under node the shaping otherwise runs inside the layout):
//   1  the field page: the shaping ran at once under its screen, and EVERY capture holds the tank
//   2  the field page, off switch (sessionStorage 'flydiy.flytank' = '0'): a capture WITHOUT the tank - today's flight, the
//      row has teeth
//   3  the full game (?world=none, the boot's snapshot and the first roll-out): every capture holds the tank (the boot's
//      snapshot waited for the shaping, the loading line saying so)
//   4  the full game, off switch: a capture without the tank (teeth)
//   5  the full game, the cap cut to CAP_MS (window.FLYDIY_TANK_WAIT_MS, the rig's knob): the capture taken while pending is
//      marked stale, a later trip takes the snapshot again ('no key'), and the LAST capture - the one that flies - holds it
//   6  the phone garage: it keeps its slicing (no shaping at once there) and its captures hold the tank
//   7  IDENTITY: the tank each page flies (its meshes' names, vertices and matrices) and the energy section of the export
//      are byte-identical to the reference page's, which shapes inside the layout (under node the shaping runs inside the layout: no knob)
//   8  THE STILL PAIR (the user's question: could anyone have seen it?): the field page's aeroplane drawn by a small
//      software rasteriser from the chase (around and above it) and from the pilot's eye, with the tank and without it;
//      the tank's visible pixels counted per view (printed; PNGs with --stills <dir>). The row asserts the count was made
//      on an aeroplane that holds the tank; the counts are the answer.
// Usage: node --max-old-space-size=8192 tools/_flytank_check.js [--stills <dir>]     (seven boots of the page in node)
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto'), zlib = require('zlib');
const ROOT = path.join(__dirname, '..');
const FILE = require('./_load_build.js').VALIDATED.cub.build;
const WIP = fs.readFileSync(path.join(ROOT, FILE), 'utf8');
const SLICE = 20, CAP_MS = 40, HANG_MS = 8 * 60000;
const argv = process.argv.slice(2);
const STILLS = argv.indexOf('--stills') >= 0 ? argv[argv.indexOf('--stills') + 1] : null;
let bad = 0;
const ok = (c, s) => { console.log((c ? 'PASS ' : 'FAIL ') + s); if (!c) bad++; };
const sha = s => crypto.createHash('sha1').update(s).digest('hex').slice(0, 16);
const TANK_RE = /^(edVessel_\d+_(shell|hard|seal|mark)|edFuel_\d+)$/;

// ---- the energy layer's tank, as the scene holds it ---------------------------------------------------------------------
function energyOf(W) { const S = W.CAGE_UI_SCENE; let g = null; if (S) for (const c of S.children) if (c.name === 'cageLayer:energy') g = c; return g; }
const visibleChain = o => { for (let q = o; q; q = q.parent) if (q.visible === false) return false; return true; };
function tankMeshes(W) { const g = energyOf(W), out = []; if (g) g.traverse(o => { if (o.isMesh && TANK_RE.test(o.name || '') && visibleChain(o)) out.push(o); }); return out; }
function tankDigest(W) {
  const S = W.CAGE_UI_SCENE, M = tankMeshes(W); if (!S || !M.length) return null;
  S.updateMatrixWorld(true);
  const inv = S.matrixWorld.clone().invert(), parts = [];
  for (const o of M.sort((a, b) => a.name < b.name ? -1 : 1)) {
    const m = inv.clone().multiply(o.matrixWorld).elements.map(x => +x.toPrecision(9));
    const p = o.geometry.attributes.position.array, q = []; for (let i = 0; i < p.length; i++) q.push(+(+p[i]).toPrecision(7));
    parts.push(o.name + ':' + m.join(',') + ':' + sha(q.join(',')));
  }
  return sha(parts.join('|'));
}
// ---- a page: the Cub as its work in progress; every capture recorded (the tank in the scene at the very call) -----------
async function load(label, o) {
  const { openPage } = require('./_page_node.js');
  const caps = [], wall0 = Date.now();
  let set = false;
  const P = await openPage({ quiet: true, storage: { 'flydiy.wip': WIP }, query: o.query,
    hooks: { beforeScript(name, P) {
      if (set) return; set = true;
      const W = P.win;
      for (const [k, v] of Object.entries(o.session || {})) W.sessionStorage.setItem(k, v);
      for (const [k, v] of Object.entries(o.win || {})) W[k] = v;
      // the capture is synchronous (snapshotAt): the tank's state just before the call that runs it is the capture's
      const note = (how) => { const M = tankMeshes(W); caps.push({ how, t: Math.round(P.clock.t), tank: M.length,
        pending: typeof W.TANK_NOSE_PENDING === 'function' ? !!W.TANK_NOSE_PENDING() : null, digest: M.length ? tankDigest(W) : null }); };
      let cur;
      Object.defineProperty(W, 'CAGE_JOIN', { configurable: true, enumerable: true, get: () => cur, set: v => {
        cur = v;
        if (!v || v.__ftWrap) return; v.__ftWrap = true;
        const s0 = v.snapshot, g0 = v.snapshotSteps;
        if (typeof s0 === 'function') v.snapshot = function (spec) { note('snapshot'); return s0.apply(this, arguments); };
        if (typeof g0 === 'function') v.snapshotSteps = function* (spec) {
          const g = g0.apply(this, arguments); let input, done = false;
          try {
            for (;;) {
              const M = tankMeshes(W), pre = { tank: M.length, pending: typeof W.TANK_NOSE_PENDING === 'function' ? !!W.TANK_NOSE_PENDING() : null, digest: M.length ? tankDigest(W) : null, t: Math.round(P.clock.t) };
              const r = g.next(input);
              if (r.value === 'snapshot') {
                caps.push(Object.assign({ how: 'steps' }, pre));
                // the still pair's scene: collected HERE, suspended at the capture's own yield - the view neutralised (no X-ray, the
                // covering at 1) and the eye held, exactly what snapshotAt read; after the trip the editor's view is restored
                if (o.stills) { const c = caps[caps.length - 1]; try { c.still = collect(W); } catch (e) { c.still = { err: String(e && e.stack || e) }; } }
              }
              if (r.done) { done = true; return r.value; }
              input = yield r.value;
            }
          } finally { if (!done) try { g.return(); } catch (e) {} }
        };
      } });
    } } });
  const W = P.win, R = { reload: 0 };
  try { W.location.reload = () => { R.reload++; }; W.location.replace = () => { R.reload++; }; } catch (e) {}
  const hung = () => { if (Date.now() - wall0 > HANG_MS) throw new Error(label + ': HUNG after ' + HANG_MS / 60000 + ' min wall (boot ' + (W.BOOT && W.BOOT.state) + ', captures ' + caps.length + ', shaping pending ' + (W.TANK_NOSE_PENDING && W.TANK_NOSE_PENDING()) + ')'); };
  await P.until(() => { hung(); return W.BOOT && W.BOOT.state === 'gone' && (!o.field || !!W.FLYDIY_PHONE_FLY); }, 900000);
  if (o.field) await P.until(() => { hung(); return (W.FLYDIY_TRIPS || []).some(t => t.kind === 'rollout' && t.done) && W.BOOT.state === 'gone'; }, 600000);
  if (o.go) {
    const n0 = (W.FLYDIY_TRIPS || []).length;
    await P.until(() => { hung(); return !(typeof W.TANK_NOSE_PENDING === 'function' && W.TANK_NOSE_PENDING()); }, 120000);
    const b = W.document.getElementById('bGo'); if (b) b.click();
    await P.until(() => { hung(); const L = W.FLYDIY_TRIPS || [], t = L[L.length - 1]; return L.length > n0 && t.kind === 'rollout' && t.done && W.BOOT.state === 'gone'; }, 900000);
  }
  await P.until(() => { hung(); return false; }, 3000);
  const trips = (W.FLYDIY_TRIPS || []).map(t => ({ kind: t.kind, snap: (t.steps || []).filter(s => s.id === 'snapshot').map(s => (s.ran ? 'ran:' : 'skip:') + s.why) }));
  let energy = null; try { energy = sha(JSON.stringify(W.CAGE_JOIN.export().energy)); } catch (e) { energy = 'x:' + e.message; }
  const r = { label, caps, trips, energy, tank: tankDigest(W), stat: JSON.parse(JSON.stringify(W.TANK_NOSE_STAT || null)),
    snap: JSON.parse(JSON.stringify(W.FLYDIY_SNAP_TANK || null)), wall: Date.now() - wall0, P, W };
  console.log('  ' + label + ' (' + Math.round(r.wall / 1000) + ' s wall): captures ' + JSON.stringify(caps.map(c => c.how + '@' + c.t + (c.tank ? ' tank' : ' NO TANK') + (c.pending ? ' (shaping pending)' : ''))) +
    '; shapings ' + JSON.stringify(r.stat) + '; snapshot-tank ' + JSON.stringify(r.snap) + '; trips ' + JSON.stringify(trips) + '; tank ' + r.tank + ', energy ' + energy);
  return r;
}
const close = r => { try { r.P.close(); } catch (e) {} r.P = null; r.W = null; };
const allTank = r => r.caps.length > 0 && r.caps.every(c => c.tank > 0);
const lastCap = r => r.caps[r.caps.length - 1] || {};

// ---- THE STILL PAIR: a software rasteriser over the scene the snapshot reads ------------------------------------------------
function collect(W) {
  // THE SNAPSHOT'S OWN WALK (_cage_join.js snapshotAt): the pitch mount above the wing (or gear) layer, each mesh's OWN
  // visible flag (not its parents'), the editor's highlight and markers out, a material array split by its geometry
  // groups (the fuselage is ONE mesh with a material array), a group whose material is invisible out. pl-fly-21/23 walked
  // the editor scene with the parents' flags and one material per mesh, and drew no fuselage covering at all.
  const T = W.THREE, S = W.CAGE_UI_SCENE;
  let mount = (W.CAGE_WING && W.CAGE_WING.group) || (W.CAGE_GEAR && W.CAGE_GEAR.group);
  while (mount && mount.parent && !mount.parent.isScene && mount.parent.parent && !mount.parent.parent.isScene) mount = mount.parent;
  if (!mount) throw new Error('no mount (CAGE_WING.group / CAGE_GEAR.group)');
  mount.updateMatrixWorld(true);
  const inv = mount.matrixWorld.clone().invert(), V = new T.Vector3(), tris = [], seeThrough = {}, layers = {}, skipped = {};
  const GLASS = /window|windshield|windscreen|glass|pane$|canopy|glazing/i;
  const skip = why => { skipped[why] = (skipped[why] || 0) + 1; };
  let head = null;
  mount.traverse(o => { if (!head && /(^|:)Head$/.test(o.name || '')) { let q = o, crew = false; for (; q; q = q.parent) if (/^edCrew1$/.test(q.name || '')) crew = true; if (crew) head = o; } });
  mount.traverse(o => {
    if (!o.isMesh || !o.geometry || !o.geometry.attributes.position) return;
    if (!o.visible) return skip('hidden mesh');
    const ud = o.userData || {}; if (ud.edHi || ud.edMarker) return skip('highlight/marker');
    if (/^edFuel_/.test(o.name || '')) return;                      // the fuel is inside the shell: the shell is the tank
    let inEnergy = false; for (let q = o.parent; q; q = q.parent) if (q.name === 'cageLayer:energy') inEnergy = true;
    const tank = inEnergy && TANK_RE.test(o.name || '');
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    if (!mats[0] || !mats[0].color) return skip('no colour material');
    if (mats.every(m => m && m.visible === false)) return skip('invisible material');
    let ly = '(none)'; for (let q = o.parent; q && q !== mount; q = q.parent) if (/^cageLayer:/.test(q.name || '')) { ly = q.name; break; }
    if (ly === '(none)') ly = '(none) ' + (o.name || '?');
    const P = o.geometry.attributes.position, I = o.geometry.index, n = I ? I.count : P.count;
    const ranges = Array.isArray(o.material) && o.geometry.groups && o.geometry.groups.length
      ? o.geometry.groups.map(g => ({ start: g.start, count: g.count, m: mats[g.materialIndex] })) : [{ start: 0, count: n, m: mats[0] }];
    const mw = inv.clone().multiply(o.matrixWorld), w3 = new Float64Array(P.count * 3);
    const skinned = o.isSkinnedMesh && o.skeleton && typeof o.getVertexPosition === 'function';
    if (skinned) { o.skeleton.update && o.skeleton.update(); }
    for (let i = 0; i < P.count; i++) {
      if (skinned) o.getVertexPosition(i, V); else V.fromBufferAttribute(P, i);
      V.applyMatrix4(mw); w3[i * 3] = V.x; w3[i * 3 + 1] = V.y; w3[i * 3 + 2] = V.z;
    }
    for (const R of ranges) {
      const m = R.m;
      if (!m || m.visible === false || m.colorWrite === false) { skip('invisible group'); continue; }
      if (!tank && ((m.transparent && (m.opacity == null || m.opacity < 0.95)) || GLASS.test(o.name || '') || GLASS.test(m.name || ''))) {
        const k = (o.name || '?') + (m.transparent ? ' a' + Math.round((m.opacity == null ? 0 : m.opacity) * 100) : ''); seeThrough[k] = (seeThrough[k] || 0) + 1; continue;   // see-through: not an occluder
      }
      const e = Math.min(n, R.start + R.count);
      layers[ly] = (layers[ly] || 0) + ((e - R.start) / 3 | 0);
      for (let t = R.start; t + 2 < e; t += 3) {
        const a = I ? I.getX(t) : t, b = I ? I.getX(t + 1) : t + 1, c = I ? I.getX(t + 2) : t + 2;
        tris.push({ p: [w3[a * 3], w3[a * 3 + 1], w3[a * 3 + 2], w3[b * 3], w3[b * 3 + 1], w3[b * 3 + 2], w3[c * 3], w3[c * 3 + 1], w3[c * 3 + 2]], tank });
      }
    }
  });
  let eye = null; if (head) { head.getWorldPosition(V); V.applyMatrix4(inv); eye = [V.x, V.y, V.z]; }
  return { tris, eye, head: head ? head.name : null, seeThrough, layers, skipped };
}
function stills(C) {
  const tris = C.tris, eye = C.eye, head = C.head;
  const nTank = tris.filter(t => t.tank).length;
  const bb = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
  for (const t of tris) for (let j = 0; j < 9; j++) { const a = j % 3; bb[a] = Math.min(bb[a], t.p[j]); bb[a + 3] = Math.max(bb[a + 3], t.p[j]); }
  const cen = [(bb[0] + bb[3]) / 2, (bb[1] + bb[4]) / 2, (bb[2] + bb[5]) / 2], rad = Math.hypot(bb[3] - bb[0], bb[4] - bb[1], bb[5] - bb[2]) / 2;
  const tb = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (const t of tris) if (t.tank) for (let j = 0; j < 9; j++) { const a = j % 3; tb[a] = Math.min(tb[a], t.p[j]); tb[a + 3] = Math.max(tb[a + 3], t.p[j]); }
  const tankC = [(tb[0] + tb[3]) / 2, (tb[1] + tb[4]) / 2, (tb[2] + tb[5]) / 2];
  const fz = eye && nTank ? Math.sign(tankC[2] - eye[2]) || 1 : 1;       // forward along z: from the pilot's head towards the nose tank
  const norm = a => { const l = Math.hypot(a[0], a[1], a[2]); return [a[0] / l, a[1] / l, a[2] / l]; };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const dirOf = (az, el) => { const ca = Math.cos(el); return norm([Math.sin(az) * ca, Math.sin(el), fz * Math.cos(az) * ca]); };   // az 0 = forward
  const L = norm([-0.35, 0.8, -0.45 * fz]);
  function draw(eyeP, fwd, fovDeg, Wd, Ht, withTank, near) {
    const f = norm(fwd), up0 = Math.abs(f[1]) > 0.95 ? [0, 0, 1] : [0, 1, 0], r = norm(cross(f, up0)), u = cross(r, f);
    const fpx = (Wd / 2) / Math.tan(fovDeg * Math.PI / 360);
    const zb = new Float32Array(Wd * Ht), img = new Uint8Array(Wd * Ht * 3), cls = new Uint8Array(Wd * Ht);
    for (let i = 0; i < Wd * Ht; i++) { img[i * 3] = 232; img[i * 3 + 1] = 236; img[i * 3 + 2] = 242; }
    for (const t of tris) {
      if (t.tank && !withTank) continue;
      let poly = [0, 1, 2].map(j => { const q = [t.p[j * 3] - eyeP[0], t.p[j * 3 + 1] - eyeP[1], t.p[j * 3 + 2] - eyeP[2]]; return [dot(q, r), dot(q, u), dot(q, f)]; });
      if (poly.every(q => q[2] < near)) continue;
      if (poly.some(q => q[2] < near)) {                               // clip against the near plane
        const out = [];
        for (let i = 0; i < poly.length; i++) {
          const A = poly[i], B = poly[(i + 1) % poly.length], ia = A[2] >= near, ib = B[2] >= near;
          if (ia) out.push(A);
          if (ia !== ib) { const s = (near - A[2]) / (B[2] - A[2]); out.push([A[0] + s * (B[0] - A[0]), A[1] + s * (B[1] - A[1]), near]); }
        }
        poly = out; if (poly.length < 3) continue;
      }
      const n0 = norm(cross([t.p[3] - t.p[0], t.p[4] - t.p[1], t.p[5] - t.p[2]], [t.p[6] - t.p[0], t.p[7] - t.p[1], t.p[8] - t.p[2]]));
      const sh = isFinite(n0[0]) ? 0.45 + 0.5 * Math.abs(dot(n0, L)) : 0.7;
      const col = t.tank ? [220, 30, 30] : [Math.round(150 * sh + 40), Math.round(148 * sh + 40), Math.round(140 * sh + 40)];
      const S2 = poly.map(q => [Wd / 2 + q[0] / q[2] * fpx, Ht / 2 - q[1] / q[2] * fpx, 1 / q[2]]);
      for (let k = 1; k + 1 < S2.length; k++) {
        const A = S2[0], B = S2[k], C = S2[k + 1];
        const ar = (B[0] - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (B[1] - A[1]); if (Math.abs(ar) < 1e-9) continue;
        const x0 = Math.max(0, Math.floor(Math.min(A[0], B[0], C[0]))), x1 = Math.min(Wd - 1, Math.ceil(Math.max(A[0], B[0], C[0])));
        const y0 = Math.max(0, Math.floor(Math.min(A[1], B[1], C[1]))), y1 = Math.min(Ht - 1, Math.ceil(Math.max(A[1], B[1], C[1])));
        for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
          const px = x + 0.5, py = y + 0.5;
          const w0 = ((B[0] - px) * (C[1] - py) - (C[0] - px) * (B[1] - py)) / ar, w1 = ((C[0] - px) * (A[1] - py) - (A[0] - px) * (C[1] - py)) / ar, w2 = 1 - w0 - w1;
          if (w0 < 0 || w1 < 0 || w2 < 0) continue;
          const iz = w0 * A[2] + w1 * B[2] + w2 * C[2], i = y * Wd + x;
          if (iz > zb[i]) { zb[i] = iz; img[i * 3] = col[0]; img[i * 3 + 1] = col[1]; img[i * 3 + 2] = col[2]; cls[i] = t.tank ? 1 : 0; }
        }
      }
    }
    let tankPx = 0; for (let i = 0; i < Wd * Ht; i++) tankPx += cls[i];
    return { img, tankPx, Wd, Ht };
  }
  const views = [];
  // outside: the chase's ring (behind, above) and every side, a ring below too
  for (const el of [8, 25, 50]) for (let k = 0; k < 8; k++) { const az = k * Math.PI / 4, d = dirOf(az, el * Math.PI / 180); views.push({ name: 'out_az' + (k * 45) + '_el' + el, eye: [cen[0] + d[0] * 2.4 * rad, cen[1] + d[1] * 2.4 * rad, cen[2] + d[2] * 2.4 * rad], fwd: [-d[0], -d[1], -d[2]], fov: 45, near: 0.05 }); }
  for (let k = 0; k < 4; k++) { const az = k * Math.PI / 2 + Math.PI / 4, d = dirOf(az, -25 * Math.PI / 180); views.push({ name: 'out_az' + (k * 90 + 45) + '_below', eye: [cen[0] + d[0] * 2.4 * rad, cen[1] + d[1] * 2.4 * rad, cen[2] + d[2] * 2.4 * rad], fwd: [-d[0], -d[1], -d[2]], fov: 45, near: 0.05 }); }
  // the cockpit: the pilot's eye (8 cm ahead of the head bone), forward, down, the sides
  if (eye) {
    const e = [eye[0], eye[1] + 0.02, eye[2] + 0.08 * fz];
    for (const [nm, az, el] of [['fwd', 0, -5], ['fwd_down', 0, -25], ['down', 0, -50], ['left', -50, -10], ['right', 50, -10], ['left_down', -35, -35], ['right_down', 35, -35]])
      views.push({ name: 'cockpit_' + nm, eye: e, fwd: dirOf(az * Math.PI / 180, el * Math.PI / 180), fov: 75, near: 0.02 });
  }
  const res = [];
  for (const v of views) {
    const A = draw(v.eye, v.fwd, v.fov, 480, 320, true, v.near), B = draw(v.eye, v.fwd, v.fov, 480, 320, false, v.near);
    let diff = 0; for (let i = 0; i < A.img.length; i += 3) if (A.img[i] !== B.img[i] || A.img[i + 1] !== B.img[i + 1] || A.img[i + 2] !== B.img[i + 2]) diff++;
    res.push({ name: v.name, tankPx: A.tankPx, diffPx: diff });
    if (STILLS && (v.name === 'out_az180_el25' || v.name === 'cockpit_fwd' || v.name === 'cockpit_fwd_down' || A.tankPx > 0)) {
      fs.mkdirSync(STILLS, { recursive: true });
      fs.writeFileSync(path.join(STILLS, 'flytank_' + v.name + '_present.png'), png(A.Wd, A.Ht, A.img));
      fs.writeFileSync(path.join(STILLS, 'flytank_' + v.name + '_missing.png'), png(B.Wd, B.Ht, B.img));
    }
  }
  return { nTank, nTris: tris.length, eye, head, fz, res, seeThrough: C.seeThrough, layers: C.layers, skipped: C.skipped };
}
function png(w, h, rgb) {
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (w * 3 + 1)] = 0; Buffer.from(rgb.buffer, rgb.byteOffset + y * w * 3, w * 3).copy(raw, y * (w * 3 + 1) + 1); }
  const T = new Int32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; T[n] = c; }
  const crc = b => { let c = -1; for (let i = 0; i < b.length; i++) c = T[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
  const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const cc = Buffer.alloc(4); cc.writeUInt32BE(crc(td)); return Buffer.concat([len, td, cc]); };
  const ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

(async () => {
  const SL = { TANK_AUTO_SLICED: SLICE };
  const FIELD = 'profile=phone&fleet=0&testflight=1', DESK = 'fleet=0&world=none', GAR = 'profile=phone&fleet=0';
  // the reference: the shaping inside the layout (the node default, what every other gate builds)
  const REF = await load('reference (shaped in the layout)', { query: DESK, go: true }); close(REF);
  const F = await load('field page', { query: FIELD, field: true, win: SL, stills: true });
  const shots = (() => { const c = lastCap(F).still; if (!c) return { err: 'no scene collected at the capture' }; if (c.err) return c;
    try { return stills(c); } catch (e) { return { err: String(e && e.stack || e) }; } })();
  // what the capture itself took (CAGE_VISUAL: the last snapshot, the field page's last capture), to set beside the drawn count
  try { const G = (F.W.CAGE_VISUAL || {}).groups || {}; let k = 0; for (const g in G) k += (G[g].pos.length / 9) | 0; shots.snapTris = k; } catch (e) { shots.snapTris = 'x:' + e.message; }
  close(F);
  const F0 = await load('field page, off switch', { query: FIELD, field: true, win: SL, session: { 'flydiy.flytank': '0' } }); close(F0);
  const D = await load('full game', { query: DESK, go: true, win: SL }); close(D);
  const D0 = await load('full game, off switch', { query: DESK, go: true, win: SL, session: { 'flydiy.flytank': '0' } }); close(D0);
  const DC = await load('full game, cap ' + CAP_MS + ' ms', { query: DESK, go: true, win: Object.assign({ FLYDIY_TANK_WAIT_MS: CAP_MS }, SL) }); close(DC);
  const G = await load('phone garage', { query: GAR, win: SL }); close(G);

  ok(!!F.stat && F.stat.syncNow > 0 && F.snap && F.snap.syncNow > 0 && allTank(F) && F.snap.staleTaken === 0,
     '1 the field page shapes the tank at once under its screen (' + (F.stat && F.stat.syncNow) + ' shaping(s)) and every capture holds it (' + F.caps.map(c => c.tank).join(',') + ' tank meshes)');
  ok(F0.caps.some(c => !c.tank),
     '2 the off switch: the field page captures WITHOUT the tank (today\'s flight; ' + F0.caps.map(c => c.tank + (c.pending ? 'p' : '')).join(',') + '; the shaping took ' + (F0.stat && F0.stat.frames) + ' frames)');
  ok(allTank(D) && D.snap && D.snap.staleTaken === 0,
     '3 the full game: every capture holds the tank, the boot\'s and the roll-out\'s (' + D.caps.map(c => c.how + ':' + c.tank).join(',') + '; waits ' + JSON.stringify(D.snap && D.snap.waits) + ')');
  ok(D0.caps.some(c => !c.tank),
     '4 the off switch: the full game captures WITHOUT the tank (' + D0.caps.map(c => c.tank + (c.pending ? 'p' : '')).join(',') + ')');
  const reran = DC.trips.some(t => t.snap.some(s => s === 'ran:no key'));
  ok(DC.snap && DC.snap.staleTaken >= 1 && reran && lastCap(DC).tank > 0 && !lastCap(DC).pending,
     '5 the cap cut to ' + CAP_MS + ' ms: a capture taken while the shaping was pending is stale (' + (DC.snap && DC.snap.staleTaken) + '), a later trip takes the snapshot again (' + reran + ') and the last capture holds the tank (' + DC.caps.map(c => c.tank + (c.pending ? 'p' : '')).join(',') + ')');
  ok(!!G.stat && G.stat.sliced > 0 && G.stat.syncNow === 0 && G.snap && G.snap.syncNow === 0 && allTank(G),
     '6 the phone garage keeps its slicing (' + (G.stat && G.stat.sliced) + ' sliced, ' + (G.stat && G.stat.syncNow) + ' at once) and its captures hold the tank (' + G.caps.map(c => c.tank).join(',') + ')');
  const refT = lastCap(REF).digest;
  const same = [F, D, DC, G].map(r => [r.label, lastCap(r).digest, r.energy]);
  ok(!!refT && REF.caps.every(c => c.tank > 0) && same.every(s => s[1] === refT && s[2] === REF.energy),
     '7 IDENTITY: the tank each page flies and the export\'s energy section are the reference\'s (' + refT + ' / ' + REF.energy + '; ' + same.map(s => s[0] + ' ' + s[1] + ' / ' + s[2]).join('; ') + ')');
  if (shots.err) ok(false, '8 the still pair: the rasteriser threw ' + shots.err);
  else {
    const vis = shots.res.filter(v => v.tankPx > 0);
    console.log('  the still pair: ' + shots.nTris + ' triangles, ' + shots.nTank + ' of the tank; the pilot\'s eye ' + JSON.stringify(shots.eye && shots.eye.map(x => +x.toFixed(3))) + ' (' + shots.head + '), forward ' + (shots.fz > 0 ? '+z' : '-z'));
    { const st = Object.entries(shots.seeThrough || {}).sort((x, y) => y[1] - x[1]); console.log('  triangles drawn ' + shots.nTris + ' vs the capture\'s own ' + shots.snapTris + ' (live crew are drawn here, not baked); skipped ' + JSON.stringify(shots.skipped)); console.log('  triangles by layer: ' + JSON.stringify(shots.layers)); console.log('  drawn as see-through (glass by name, or opacity under 0.95 at the capture): ' + st.length + ' kind(s) ' + JSON.stringify(st.slice(0, 20))); }
    for (const v of shots.res) console.log('    ' + v.name + ': tank pixels visible ' + v.tankPx + ' (pixels that change without it ' + v.diffPx + ')');
    ok(shots.nTank > 0 && !!shots.eye && shots.res.length >= 30,
       '8 the still pair is drawn on the field page\'s aeroplane holding its tank (' + shots.nTank + ' triangles), ' + shots.res.length + ' views: the tank shows in ' + vis.length +
       (vis.length ? ' (' + vis.map(v => v.name + ' ' + v.tankPx + ' px').join(', ') + ')' : ' - nobody could have seen it') + (STILLS ? '; PNGs in ' + STILLS : ''));
  }
  console.log('GATE FLYTANK: ' + (bad ? 'FAIL (' + bad + ')' : 'PASS'));
  process.exit(bad ? 1 : 0);
})().catch(e => { console.log('FAIL the gate threw: ' + (e && e.stack || e)); console.log('GATE FLYTANK: FAIL (threw)'); process.exit(1); });

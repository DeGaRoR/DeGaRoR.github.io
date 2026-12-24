#!/usr/bin/env node
// GATE FLYPOSE (PERF-FLYLOAD, 23 Dec 2026): THE FLIGHT'S CAPTURE TAKES THE CREW'S DRESSED POSE, NEVER A MOMENT OF THE IDLE
// CLIP.
//
// The editor's crew breathes on the wall clock (_cage_char.js: the sitidle clip's deviation at now + the seat's phase) and
// _cage_join.js snapshotAt captured whatever moment it met: the HP's first Fly captured the pilot's spine, neck, head and
// arms at two moments on the phone garage and the test field, and the hand-over missed. snapshotAt now puts every
// animated instance on its dressed locals first (CAGE_CHAR.restPose); the ticker poses it again on its next frame.
// On the node page (the phone garage, the metal Cessna with two passengers in the back, the clip loaded and playing):
//   1. two captures of the same build 1.3 s apart (the clip mid-play) are BYTE-IDENTICAL, and so is the crew layer's
//      every world matrix at the two moments (what the hand-over's census reads)
//   2. the off switch (sessionStorage 'flydiy.flypose' = '0'): the same two captures DIFFER - the clip moves the capture
//      (the row has teeth), and only the baked passengers' part of it
//   3. THE LIVE PILOT IS UNCHANGED: its record (the people list the flight builds and poses the pilot from, every frame,
//      with the loop's own IK and clip) is the same with the switch on and off; its skinned meshes are never baked
//   4. a baked passenger exists (the rows above are about one), and restPose put pilot and passengers on their pose
// With --stills <dir>: the still pair (the people from the left, the clip at 0.8 s vs the dressed pose), printed counts + PNGs.
// Usage: node tools/_flypose_check.js [--stills <dir>]
'use strict';
const fs = require('fs'), path = require('path'), v8 = require('v8'), crypto = require('crypto');
const ROOT = path.join(__dirname, '..');
let bad = 0;
const ok = (c, what) => { console.log((c ? 'PASS ' : 'FAIL ') + what); if (!c) bad++; };
const dig = x => { try { return crypto.createHash('sha1').update(v8.serialize(x)).digest('hex').slice(0, 20); } catch (e) { return 'x:' + e.message; } };
const BUILD = require('./_load_build.js').VALIDATED.metal.build;
const WIP = (() => { const j = JSON.parse(fs.readFileSync(path.join(ROOT, BUILD), 'utf8'));
  j.spec.cage = Object.assign({}, j.spec.cage, { paxOcc1: 2 });   // two passengers in the back: baked, breathing in the shed
  return JSON.stringify(j); })();

// ---- THE STILL PAIR (--stills <dir>): the cabin's people, drawn from the left by a small software rasteriser on the node page
// where the clip plays - BEFORE: the idle clip's moment t (what a capture at that moment baked into a passenger), AFTER: the
// dressed pose restPose puts every instance on (what the capture takes since FLY-POSE). The crew layer alone (people, seats,
// controls), skinned meshes through their bones; the pixels that differ are counted, the baked passengers' share apart
const STILLS = (() => { const i = process.argv.indexOf('--stills'); return i >= 0 ? process.argv[i + 1] : null; })();
function crewPicture(W, layer) {
  const T = W.THREE, V = new T.Vector3(); layer.updateMatrixWorld(true);
  const inv = layer.matrixWorld.clone().invert(), tris = [];
  layer.traverse(o => {
    if (!o.isMesh || !o.geometry || !o.geometry.attributes.position) return;
    for (let q = o; q && q !== layer; q = q.parent) if (q.visible === false) return;
    const m0 = Array.isArray(o.material) ? o.material[0] : o.material; if (!m0 || m0.visible === false || m0.colorWrite === false) return;
    const P = o.geometry.attributes.position, I = o.geometry.index, n = I ? I.count : P.count, w3 = new Float64Array(P.count * 3);
    const mw = inv.clone().multiply(o.matrixWorld);
    for (let i = 0; i < P.count; i++) { if (o.isSkinnedMesh && o.getVertexPosition) o.getVertexPosition(i, V); else V.fromBufferAttribute(P, i); V.applyMatrix4(mw); w3[i * 3] = V.x; w3[i * 3 + 1] = V.y; w3[i * 3 + 2] = V.z; }
    const k = o.isSkinnedMesh ? (o.userData && o.userData.live ? 1 : 2) : 0;   // 1 the live pilot, 2 a baked passenger, 0 the rest
    for (let t = 0; t + 2 < n; t += 3) { const a = I ? I.getX(t) : t, b = I ? I.getX(t + 1) : t + 1, c = I ? I.getX(t + 2) : t + 2;
      tris.push([w3[a * 3], w3[a * 3 + 1], w3[a * 3 + 2], w3[b * 3], w3[b * 3 + 1], w3[b * 3 + 2], w3[c * 3], w3[c * 3 + 1], w3[c * 3 + 2], k]); }
  });
  return tris;
}
function rasterSide(tris, box, Wd) {
  // from the left: screen x along z (the cabin's length), y up; depth along +x (nearest = smallest x)
  const s = Wd / (box[5] - box[2]), Ht = Math.ceil((box[4] - box[1]) * s);
  const zb = new Float32Array(Wd * Ht).fill(Infinity), img = new Uint8Array(Wd * Ht * 3).fill(238), cls = new Uint8Array(Wd * Ht);
  const L = [-0.5, 0.75, 0.43];
  for (const t of tris) {
    const ux = t[3] - t[0], uy = t[4] - t[1], uz = t[5] - t[2], vx = t[6] - t[0], vy = t[7] - t[1], vz = t[8] - t[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl;
    const sh = 0.4 + 0.55 * Math.abs(nx * L[0] + ny * L[1] + nz * L[2]);
    const base = t[9] === 2 ? [200, 120, 90] : t[9] === 1 ? [110, 140, 200] : [150, 150, 150], col = base.map(c => Math.min(255, Math.round(c * sh)));
    const S = [0, 1, 2].map(j => [(t[j * 3 + 2] - box[2]) * s, (box[4] - t[j * 3 + 1]) * s, t[j * 3]]);
    const ar = (S[1][0] - S[0][0]) * (S[2][1] - S[0][1]) - (S[2][0] - S[0][0]) * (S[1][1] - S[0][1]); if (Math.abs(ar) < 1e-9) continue;
    const x0 = Math.max(0, Math.floor(Math.min(S[0][0], S[1][0], S[2][0]))), x1 = Math.min(Wd - 1, Math.ceil(Math.max(S[0][0], S[1][0], S[2][0])));
    const y0 = Math.max(0, Math.floor(Math.min(S[0][1], S[1][1], S[2][1]))), y1 = Math.min(Ht - 1, Math.ceil(Math.max(S[0][1], S[1][1], S[2][1])));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const px = x + 0.5, py = y + 0.5;
      const w0 = ((S[1][0] - px) * (S[2][1] - py) - (S[2][0] - px) * (S[1][1] - py)) / ar, w1 = ((S[2][0] - px) * (S[0][1] - py) - (S[0][0] - px) * (S[2][1] - py)) / ar, w2 = 1 - w0 - w1;
      if (w0 < 0 || w1 < 0 || w2 < 0) continue;
      const z = w0 * S[0][2] + w1 * S[1][2] + w2 * S[2][2], i = y * Wd + x;
      if (z < zb[i]) { zb[i] = z; img[i * 3] = col[0]; img[i * 3 + 1] = col[1]; img[i * 3 + 2] = col[2]; cls[i] = t[9]; }
    }
  }
  return { img, cls, Wd, Ht };
}
function png(w, h, rgb) {
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (w * 3 + 1)] = 0; Buffer.from(rgb.buffer, rgb.byteOffset + y * w * 3, w * 3).copy(raw, y * (w * 3 + 1) + 1); }
  const T = new Int32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; T[n] = c; }
  const crc = b => { let c = -1; for (let i = 0; i < b.length; i++) c = T[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
  const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const cc = Buffer.alloc(4); cc.writeUInt32BE(crc(td)); return Buffer.concat([len, td, cc]); };
  const ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', require('zlib').deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
function stillPair(W, layer, t) {
  const C = W.CAGE_CHAR;
  const nIdle = C.idleAt(t); const before = crewPicture(W, layer);
  const nRest = C.restPose(); const after = crewPicture(W, layer);
  const box = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
  for (const tr of after.concat(before)) for (let j = 0; j < 9; j++) { const a = j % 3; box[a] = Math.min(box[a], tr[j]); box[a + 3] = Math.max(box[a + 3], tr[j]); }
  box[1] -= 0.05; box[4] += 0.05; box[2] -= 0.05; box[5] += 0.05;
  const B = rasterSide(before, box, 1000), A = rasterSide(after, box, 1000);
  let diff = 0, diffPax = 0, diffPilot = 0;
  for (let i = 0; i < A.cls.length; i++) { const d = A.img[i * 3] !== B.img[i * 3] || A.img[i * 3 + 1] !== B.img[i * 3 + 1] || A.img[i * 3 + 2] !== B.img[i * 3 + 2]; if (d) { diff++; if (A.cls[i] === 2 || B.cls[i] === 2) diffPax++; if (A.cls[i] === 1 || B.cls[i] === 1) diffPilot++; } }
  if (STILLS) { require('fs').mkdirSync(STILLS, { recursive: true });
    require('fs').writeFileSync(require('path').join(STILLS, 'flypose_pax_before_clip' + t + 's.png'), png(B.Wd, B.Ht, B.img));
    require('fs').writeFileSync(require('path').join(STILLS, 'flypose_pax_after_rest.png'), png(A.Wd, A.Ht, A.img)); }
  return { nIdle, nRest, diff, diffPax, diffPilot, px: A.Wd + 'x' + A.Ht };
}
// where two captures differ: up to n leaf paths (typed arrays by their first differing index)
function leafDiff(a, b, n) {
  const out = [];
  const walk = (x, y, p) => {
    if (out.length >= n) return;
    if (ArrayBuffer.isView(x) && ArrayBuffer.isView(y)) { if (x.length !== y.length) { out.push(p + ' length ' + x.length + '/' + y.length); return; } for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) { out.push(p + '[' + i + '] ' + x[i] + '/' + y[i]); return; } return; }
    if (x && y && typeof x === 'object' && typeof y === 'object') { const ks = new Set(Object.keys(x).concat(Object.keys(y))); for (const k of ks) walk(x[k], y[k], p + '.' + k); return; }
    if (x !== y && !(Number.isNaN(x) && Number.isNaN(y))) out.push(p + ' ' + String(x).slice(0, 40) + '/' + String(y).slice(0, 40));
  };
  walk(a, b, 'v');
  return out;
}
async function arm(label, session) {
  const { openPage } = require('./_page_node.js');
  let set = false;
  const P = await openPage({ quiet: true, storage: { 'flydiy.wip': WIP }, query: 'profile=phone&fleet=0',
    hooks: { beforeScript(name, P) {
      if (set) return; set = true; for (const [k, v] of Object.entries(session || {})) if (k[0] !== '_') P.win.sessionStorage.setItem(k, v);
      // THE BEACON'S MIRROR AT REST FOR THE CAPTURE (harness only, as GATE FLYHAND): it turns with the page's clock
      // (_cage_light.js driveRotor) and a capture bakes whatever angle it had - pl-fly-17's row 1 read two captures apart with
      // the crew layer's matrices identical. snapshotAt's first act is CAGE_UI.sliceFlush: the rotors are put at rest right
      // after it, on both arms alike, so the rows compare the crew's pose and nothing that turns on its own
      let ui;
      Object.defineProperty(P.win, 'CAGE_UI', { configurable: true, enumerable: true, get: () => ui, set: v => { ui = v;
        if (v && typeof v.sliceFlush === 'function' && !v.__fpRotor) { const f0 = v.sliceFlush; v.__fpRotor = true;
          v.sliceFlush = function () { const r = f0.apply(this, arguments); const S = P.win.CAGE_UI_SCENE;
            if (S && S.traverse) S.traverse(o => { if (/^liRotor/.test(o.name || '')) { o.rotation.set(0, 0, 0); o.updateMatrix(); } }); return r; }; } } });
    } } });
  const W = P.win;
  await P.until(() => W.BOOT && W.BOOT.state === 'gone', 900000);
  // the bodies dressed, the clip loaded and playing (a few seconds of the page's clock)
  await P.until(() => !/:-(,|$)/.test(String(W.CAGE_CREW && W.CAGE_CREW.bodies || '-')) && !(typeof W.CAGE_CREW_PENDING === 'function' && W.CAGE_CREW_PENDING()), 60000);
  await P.until(() => false, 2000);
  const crewLayer = () => { let c = null; W.CAGE_UI_SCENE && W.CAGE_UI_SCENE.traverse(o => { if (!c && o.name === 'cageLayer:crew') c = o; }); return c; };
  const crewM = () => { const c = crewLayer(); if (!c) return null; const a = []; c.updateMatrixWorld(true); c.traverse(o => { a.push(o.name || o.type); for (const e of o.matrixWorld.elements) a.push(+e.toPrecision(12)); }); return dig(a); };
  const take = () => { const spec = W.CAGE_JOIN.export(); const v = W.CAGE_JOIN.snapshot(spec); return { v, d: dig(v), crew: crewM(), people: dig(v && v.people), n: W.FLYDIY_SNAP_POSE ? W.FLYDIY_SNAP_POSE.n : null }; };
  const A = take();
  await P.until(() => false, 1300);
  const B = take();
  if (A.d !== B.d) console.log('  ' + label + ': the two captures differ at ' + JSON.stringify(leafDiff(A.v, B.v, 12)));
  // the still pair (the ON arm, after its captures): the clip's moment 0.8 s vs the dressed pose
  let pair = null;
  if (session && session.__stills) { try { pair = stillPair(W, crewLayer(), 0.8); console.log('  the still pair (people from the left, the clip at 0.8 s vs the dressed pose): ' + JSON.stringify(pair) + (STILLS ? ' - PNGs in ' + STILLS : '')); } catch (e) { console.log('  the still pair threw: ' + (e && e.stack || e)); } }
  // who sits where: the live (not baked) skinned meshes and the baked ones
  let live = 0, baked = 0; const c = crewLayer();
  if (c) c.traverse(o => { if (o.isSkinnedMesh) { if (o.userData && o.userData.live) live++; else baked++; } });
  const r = { label, A, B, live, baked, bodies: String(W.CAGE_CREW && W.CAGE_CREW.bodies || ''), on: W.FLYDIY_SNAP_POSE ? W.FLYDIY_SNAP_POSE.on() : null };
  console.log('  ' + label + ': bodies ' + r.bodies + ', skinned meshes live ' + live + ' / baked ' + baked + ', captures ' + A.d + ' / ' + B.d + ', crew matrices ' + A.crew + ' / ' + B.crew + ', people ' + A.people + ' / ' + B.people + ', posed ' + A.n + ' / ' + B.n);
  try { P.close(); } catch (e) {}
  return r;
}

(async () => {
  const ON = await arm('fly-pose on', { __stills: '1' });
  const OFF = await arm('fly-pose off', { 'flydiy.flypose': '0' });
  ok(ON.on === true && ON.A.d === ON.B.d && ON.A.crew === ON.B.crew, '1 two captures 1.3 s apart with the clip mid-play are byte-identical, and the crew layer\'s every world matrix too (' + ON.A.d + ' / ' + ON.B.d + '; crew ' + ON.A.crew + ' / ' + ON.B.crew + ')');
  ok(OFF.on === false && OFF.A.d !== OFF.B.d && OFF.A.crew !== OFF.B.crew, '2 the off switch: the same two captures DIFFER - the clip moves the capture, the row has teeth (' + OFF.A.d + ' / ' + OFF.B.d + '; crew ' + OFF.A.crew + ' / ' + OFF.B.crew + ')');
  ok(ON.A.people === OFF.A.people && ON.A.people === ON.B.people && OFF.A.people === OFF.B.people && ON.live > 0,
     '3 THE LIVE PILOT IS UNCHANGED: the people record the flight poses it from is the same on and off, at both moments (' + [ON.A.people, ON.B.people, OFF.A.people, OFF.B.people].join(' / ') + '); its ' + ON.live + ' skinned meshes are live, never baked');
  ok(ON.baked > 0 && ON.A.n >= 3 && /edCrew1:/.test(ON.bodies), '4 baked passengers are aboard (' + ON.baked + ' baked skinned meshes, bodies ' + ON.bodies + ') and the capture put ' + ON.A.n + ' crew on their dressed pose');
  console.log('GATE FLYPOSE: ' + (bad ? 'FAIL (' + bad + ')' : 'PASS'));
  process.exit(bad ? 1 : 0);
})().catch(e => { console.log('FAIL the gate threw: ' + (e && e.stack || e)); console.log('GATE FLYPOSE: FAIL (threw)'); process.exit(1); });

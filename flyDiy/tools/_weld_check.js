#!/usr/bin/env node
// _weld_check.js - GATE WELD (24 Dec 2026, * WELD lane): THE FLOWN AEROPLANE DRAWN WELDED, BIT FOR BIT (weld_draw.js), headless.
//
// weld_draw.js draws each flown geometry (the soup, 3 vertices a triangle) through a welded twin inside renderer.render only.
// Its promise is that the GPU receives, at every triangle corner, the very bits the soup holds there - so the picture is
// the soup's. This gate holds it on the real vendor three.js and a stand-in renderer that uploads as three does (a new
// buffer whole; a moved version: its update ranges, or the whole when none; ranges cleared, onUploadCallback called),
// comparing after every draw EVERY corner's every attribute (bitwise) between what the stand-in GPU holds for the drawn
// geometry and the soup as the game left it:
//   1  THE CORE: the weld is first-occurrence ordered (F increasing), every soup vertex maps onto a twin vertex with the
//      same bits in every column, segments never merge, a NaN payload and -0 are kept apart from 0 / other NaNs;
//      lowerBound, gather, mapIndex, verify, verifyCollect, verifyIndex
//   2  INTACT FLIGHT: positions posed per place with update ranges (and whole), a second render a frame (the mirror)
//      copies NOTHING, the twin's uploads are the welded share of the soup's, every corner exact; the soup is never
//      uploaded while its twin lives
//   3  A NEW ATTRIBUTE (aRest, the scuff's pair) and an index change mid-flight, exact
//   4  THE FOLD's members (flownMerge.views) never welded across each other; a view geometry sharing the fold's arrays
//      draws its own twin of the same space
//   5  AFTER A DAMAGE EVENT: copies that leave their twin vertex (a turned normal, a torn piece's position) are
//      re-slotted the same frame - exact, a few hundred bytes uploaded, the twin still drawn; a full spare tail, an
//      attribute replaced by a GL buffer (skin_gpu.js's drawer) or a count change draws the soup, exact
//   6  INTACT DIVERGENCE (a rig the weld did not know): ?weldverify=1 re-slots it the same frame; the rotating sixteenth
//      within SAMPLE frames
//   7  THE A/B: FLYDIY_WELD false draws the soups, exact; true again welds anew, exact; a shader warm's stand-in
//      (Object.create of the mesh) in another scene draws the twin; the accessor answers the soup outside a render
//   8  THE WIRING (static): app.js installs right after the renderer (TSL off), attaches after buildModel, reads the frame
//      after poseModel, the shadow fold compares the soup (geoOf), the water rudder and the floats are never welded;
//      ?weld=1 / ?weldverify=1 the only switches (OFF by default); build.js loads weld_draw.js before app.js
//
// Usage: node tools/_weld_check.js          (prints GATE WELD: PASS|FAIL)
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const THREE = require(path.join(ROOT, 'vendor', 'three.min.js'));
global.window = global;
const C = require(path.join(ROOT, 'src', 'viewer', 'weld_draw.js'));
const WD = global.WELD_DRAW;
let fails = 0, oks = 0;
const yes = (c, m) => { if (c) oks++; else { fails++; console.log('  FAIL ' + m); } };
const warn0 = console.warn; console.warn = () => {};

// a deterministic random
let seed = 12345; const rnd = () => { seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; return seed / 4294967296; };

// ---- 1. THE CORE ----
{
  const nS = 9, a = new Float32Array([0, 0, 1, 1, 0, 0, NaN, -0, 0]);
  const v = C.intView(a), cols = [{ v, k: 1 }];
  const r = C.weld(cols, nS, null);
  yes(r.nW === 4, 'core: 0, 1, NaN, -0 are four twin vertices (' + r.nW + ')');
  let inc = true; for (let i = 1; i < r.F.length; i++) if (r.F[i] <= r.F[i - 1]) inc = false;
  yes(inc, 'core: F strictly increasing');
  let same = true; for (let i = 0; i < nS; i++) if (v[i] !== v[r.F[r.W[i]]]) same = false;
  yes(same, 'core: every soup vertex has its twin\'s bits');
  const seg = new Int32Array([0, 0, 0, 0, 1, 1, 1, 1, 1]);
  const r2 = C.weld(cols, nS, seg);
  let cross = false; for (let i = 0; i < nS; i++) if (seg[r2.F[r2.W[i]]] !== seg[i]) cross = true;
  yes(!cross && r2.nW === 5, 'core: segments never merge (' + r2.nW + ': 0, 1 | 0, NaN, -0)');
  yes(C.lowerBound(Int32Array.from([0, 2, 5, 9]), 5) === 2 && C.lowerBound(Int32Array.from([0, 2, 5, 9]), 10) === 4, 'core: lowerBound');
  const ix = new Uint32Array(nS); C.mapIndex(ix, null, r.W, 0, nS);
  yes(C.verifyIndex(ix, null, r.W, 0, nS) === -1, 'core: mapIndex / verifyIndex');
  const tw = new Uint32Array(r.nW); C.gather(tw, v, 1, r.F, 0, r.nW);
  yes(C.verify(v, tw, 1, r.W, 0, nS, 1, 0) === -1, 'core: gather / verify');
  const inv = C.inverse(r.W, nS, r.nW); let invOk = true;
  for (let w = 0; w < r.nW; w++) for (let q = inv.st[w]; q < inv.st[w + 1]; q++) if (r.W[inv.cn[q]] !== w) invOk = false;
  yes(invOk && inv.st[r.nW] === nS, 'core: inverse lists every soup vertex under its twin vertex');
  tw[1] = 7; const L2 = []; yes(C.verifyCopies(v, tw, 1, r.W, inv, 1, 2, 1, 0, null, 0) === 2 && C.verifyCopies(v, tw, 1, r.W, inv, 0, r.nW, 1, 0, L2, 99) === 2, 'core: verifyCopies finds a twin vertex\'s copies');
  const L = []; yes(C.verifyCollect(v, tw, 1, r.W, 0, nS, L, 99) === 2 && L.join() === '2,3', 'core: verifyCollect finds every copy of a changed twin vertex (' + L.join() + ')');
}

// ---- the stand-in renderer: uploads as three does ----
function mkRenderer() {
  const gpu = new Map(), R = { gpu, up: new Map(), drawn: [], n: 0 };
  const upload = a => {
    if (!a || !a.array) return;
    let e = gpu.get(a);
    const B = a.array.byteLength;
    if (!e) { e = { arr: a.array.slice(), ver: a.version }; gpu.set(a, e); R.up.set(a, (R.up.get(a) || 0) + B); if (a.onUploadCallback) a.onUploadCallback(); return; }
    if (e.ver === a.version) return;
    if (e.arr.length !== a.array.length) { e.arr = a.array.slice(); R.up.set(a, (R.up.get(a) || 0) + B); }
    else if (a.updateRanges.length) { for (const r of a.updateRanges) { e.arr.set(a.array.subarray(r.start, r.start + r.count), r.start); R.up.set(a, (R.up.get(a) || 0) + r.count * a.array.BYTES_PER_ELEMENT); } }
    else { e.arr.set(a.array); R.up.set(a, (R.up.get(a) || 0) + B); }
    e.ver = a.version; a.clearUpdateRanges(); if (a.onUploadCallback) a.onUploadCallback();
  };
  R.render = function (scene, cam) {
    scene.updateMatrixWorld();
    if (scene.isScene === true) scene.onBeforeRender(this, scene, cam, null);
    const out = [];
    scene.traverse(o => { if (!o.isMesh) return; const g = o.geometry; for (const k in g.attributes) upload(g.attributes[k]); if (g.index) upload(g.index); out.push({ o, g }); });
    R.drawn = out; R.n++;
    if (scene.isScene === true) scene.onAfterRender(this, scene, cam, null);
  };
  R.bytes = () => { let s = 0; for (const v of R.up.values()) s += v; return s; };
  R.clear = () => R.up.clear();
  return R;
}
// every drawn corner: the GPU's bits for the drawn geometry against the soup's -> the number of differing corners
function exact(R, label) {
  let bad = 0, corners = 0, first = null;
  for (const { o, g } of R.drawn) {
    const soup = WD.geoOf(o);
    const n = soup.index ? soup.index.count : soup.attributes.position.count;
    const gi = g.index ? R.gpu.get(g.index).arr : null, si = soup.index ? soup.index.array : null;
    for (const k in soup.attributes) {
      const sa = soup.attributes[k], ga = g.attributes[k];
      if (!ga) { bad++; first = first || k + ' missing'; continue; }
      const ge = R.gpu.get(ga); if (!ge) { bad++; first = first || k + ' not uploaded'; continue; }
      const sv = C.intView(sa.array), gv = C.intView(ge.arr), K = C.intK(sa.array, sa.itemSize);
      for (let c = 0; c < n; c++) {
        const s = (si ? si[c] : c) * K, d = (gi ? gi[c] : c) * K;
        for (let j = 0; j < K; j++) if (sv[s + j] !== gv[d + j]) { bad++; if (!first) first = k + ' corner ' + c; break; }
      }
      corners += n;
    }
    if (g !== soup && (g.drawRange !== soup.drawRange || g.groups !== soup.groups)) { bad++; first = first || 'drawRange/groups not shared'; }
  }
  yes(bad === 0 && corners > 0, label + ': every corner exact (' + corners + ' corner-attributes' + (bad ? ', ' + bad + ' bad, first ' + first : '') + ')');
  return bad;
}
// a soup: nP places on a crumpled sheet, nT triangles, 3 vertices a triangle; position / uv / aDmg per place, the normal
// per face (copies at one place differ where faces do); every 4th triangle's normal is shared by its neighbours'
function mkSoup(nP, nT, opts) {
  opts = opts || {};
  const P = new Float32Array(nP * 3), UV = new Float32Array(nP * 2);
  for (let i = 0; i < nP; i++) { P[i * 3] = Math.floor(i / 20); P[i * 3 + 1] = i % 20; P[i * 3 + 2] = rnd() * 0.01; UV[i * 2] = (i % 20) / 20; UV[i * 2 + 1] = Math.floor(i / 20) / 20; }
  const tri = new Int32Array(nT * 3);
  for (let t = 0; t < nT; t++) { const a = Math.floor(rnd() * (nP - 21)); const q = t % 2; tri[t * 3] = a; tri[t * 3 + 1] = a + 1; tri[t * 3 + 2] = q ? a + 20 : a + 21; }
  const nS = nT * 3, pos = new Float32Array(nS * 3), nrm = new Float32Array(nS * 3), uv = new Float32Array(nS * 2), dmg = new Uint8Array(nS * 4);
  for (let t = 0; t < nT; t++) for (let e = 0; e < 3; e++) {
    const v = t * 3 + e, p = tri[t * 3 + e];
    pos.set(P.subarray(p * 3, p * 3 + 3), v * 3); uv.set(UV.subarray(p * 2, p * 2 + 2), v * 2);
    nrm[v * 3 + 2] = 1; if (t % 4 === 1) nrm[v * 3] = 0.25;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('aDmg', new THREE.BufferAttribute(dmg, 4, true));
  if (!opts.noIndex) { const I = new Uint32Array(nS); for (let i = 0; i < nS; i++) I[i] = i; g.setIndex(new THREE.BufferAttribute(I, 1)); }
  g.addGroup(0, nS, 0);
  g.computeBoundingSphere();
  return { g, tri, nP, nT, nS, P };
}
// pose: every copy of a place moved alike (as skin_break.js poseCage / the rigs write a place), over a range of places
function pose(sp, p0, p1, dz, ranged) {
  const pos = sp.g.attributes.position, a = pos.array;
  let lo = Infinity, hi = -1;
  for (let t = 0; t < sp.nT; t++) for (let e = 0; e < 3; e++) { const p = sp.tri[t * 3 + e]; if (p < p0 || p >= p1) continue; const v = t * 3 + e; a[v * 3 + 2] = sp.P[p * 3 + 2] + dz * (p % 7); if (v < lo) lo = v; if (v > hi) hi = v; }
  if (hi < 0) return;
  if (ranged) pos.addUpdateRange(lo * 3, (hi - lo + 1) * 3);
  pos.needsUpdate = true;
}
const cam = new THREE.PerspectiveCamera();

// ---- 2. INTACT FLIGHT ----
const R = mkRenderer();
WD.install(THREE, R);
global.FLYDIY_WELD = true; global.FLYDIY_WELD_VERIFY = false; global.FLYDIY_WELD_PREWARM = false;   // (sections 2-6 without the prewarm; 9 with)
let damaged = false;
{
  const scene = new THREE.Scene(), grp = new THREE.Group(); scene.add(grp);
  const A = mkSoup(1200, 3000), B = mkSoup(400, 900, { noIndex: true });
  const mA = new THREE.Mesh(A.g, new THREE.MeshBasicMaterial()), mB = new THREE.Mesh(B.g, new THREE.MeshBasicMaterial());
  grp.add(mA); grp.add(mB);
  WD.attach(grp, { damaged: () => damaged });
  WD.frame(); R.render(scene, cam);
  const st = WD.stats();
  yes(st.spaces === 2 && st.ratio < 0.5, 'intact: both soups welded (' + st.spaces + ' spaces, twin/soup ' + st.ratio + ')');
  yes(R.drawn.every(d => d.g !== WD.geoOf(d.o)), 'intact: the twins are drawn');
  yes(mA.geometry === A.g && mB.geometry === B.g, 'intact: outside a render the mesh answers its soup');
  exact(R, 'intact first draw');
  yes(!R.gpu.has(A.g.attributes.position) && !R.gpu.has(A.g.attributes.uv), 'intact: the soup is never uploaded while its twin lives');
  let worst = 0, secondCopies = 0, rangesOk = true, ex = 0;
  for (let f = 0; f < 40; f++) {
    WD.frame();
    pose(A, Math.floor(rnd() * 600), 600 + Math.floor(rnd() * 600), 0.01 * (f + 1), f % 3 !== 0);
    pose(B, 0, 400, 0.002 * f, f % 2 === 0);
    R.clear(); R.render(scene, cam);
    const b1 = R.bytes(); worst = Math.max(worst, b1);
    ex += exact(R, 'intact frame ' + f) ? 1 : 0;
    R.clear(); R.render(scene, cam);                       // the mirror's render of the same frame
    secondCopies += R.bytes();
    if (A.g.attributes.position.updateRanges.length) rangesOk = false;
  }
  yes(secondCopies === 0, 'intact: a second render a frame uploads nothing (' + secondCopies + ' B)');
  yes(rangesOk, 'intact: the soup is left as uploaded (its ranges cleared)');
  const soupPos = A.g.attributes.position.array.byteLength + B.g.attributes.position.array.byteLength;
  yes(worst < soupPos * 0.6, 'intact: a frame\'s upload is the welded share (' + worst + ' B worst vs the soups\' positions ' + soupPos + ' B)');
  const s2 = WD.stats();
  yes(s2.frames > 0 && s2.copyMsMed >= 0 && s2.verifyMsMed >= 0, 'intact: stats() reads the copy and the check (copy ' + s2.copyMsMed + ' ms, check ' + s2.verifyMsMed + ' ms median)');

  // ---- 3. A NEW ATTRIBUTE, AN INDEX CHANGE ----
  WD.frame();
  A.g.setAttribute('aRest', new THREE.BufferAttribute(A.g.attributes.position.array.slice(), 3));
  R.render(scene, cam);
  yes(R.drawn[0].g.attributes.aRest, 'new attribute: the twin draws aRest too');
  exact(R, 'new attribute');
  WD.frame();
  const I = A.g.index; for (let c = 30; c < 60; c++) I.array[c] = I.array[30]; I.addUpdateRange(30, 30); I.needsUpdate = true;
  R.render(scene, cam);
  exact(R, 'index change (collapsed triangles)');
  const pr = WD.proof();
  yes(pr.bad === 0 && pr.geos === 2, 'proof(): every live twin against its soup (' + pr.geos + ' geometries, ' + pr.verts + ' vertex-attributes, ' + pr.bad + ' bad)');

  // ---- 7. THE A/B and the stand-in ----
  global.FLYDIY_WELD = false; WD.frame(); pose(A, 0, 1200, 0.03, true); R.render(scene, cam);
  yes(R.drawn.every(d => d.g === WD.geoOf(d.o)), 'A/B off: the soups are drawn');
  exact(R, 'A/B off');
  global.FLYDIY_WELD = true; WD.frame(); pose(A, 0, 1200, 0.04, true); R.render(scene, cam);
  yes(R.drawn.every(d => d.g !== WD.geoOf(d.o)), 'A/B on again: welded anew');
  exact(R, 'A/B on again');
  const warm = new THREE.Scene(), standIn = Object.create(mA); standIn.parent = null; standIn.children = [];
  let gotTwin = false; const wr = { render: null };
  warm.add(new THREE.Group());
  const origTraverse = warm.traverse.bind(warm);
  warm.traverse = fn => { origTraverse(fn); fn(standIn); };
  const r0 = R.drawn; R.render(warm, cam); gotTwin = R.drawn.some(d => d.o === standIn && d.g !== A.g); R.drawn = r0;
  yes(gotTwin, 'a shader warm\'s stand-in (Object.create of the mesh) in another scene draws the twin');
  void wr;

  // ---- 5. AFTER A DAMAGE EVENT ----
  damaged = true; WD.frame();
  yes(WD.stats().damaged, 'damage: the event is read once a frame');
  // a torn edge: a few copies' normals turned (one corner each, not their place's other copies), a piece moved
  const N = A.g.attributes.normal; let turned = 0;
  for (let t = 100; t < 160; t++) { const v = t * 3; N.array[v * 3] = 0.5 + t * 1e-3; turned++; }
  N.addUpdateRange(300 * 3, 180 * 3); N.needsUpdate = true;
  const Pz = A.g.attributes.position; for (let v = 900; v < 960; v++) Pz.array[v * 3 + 1] += 0.5; Pz.addUpdateRange(900 * 3, 60 * 3); Pz.needsUpdate = true;
  R.clear(); R.render(scene, cam);
  const sd = WD.stats();
  yes(R.drawn[0].g !== A.g, 'damage: the twin is still drawn after a torn edge (' + sd.reslots + ' re-slots)');
  exact(R, 'damage: re-slotted copies');
  const bytesTwin = R.bytes(), soupAll = Object.values(A.g.attributes).reduce((s, a) => s + a.array.byteLength, 0);
  yes(sd.reslots > 0 && sd.switchMaxN === 0, 'damage: copies re-slotted, no space switched (' + sd.reslots + ' re-slots)');
  yes(bytesTwin < soupAll * 0.25, 'damage: the frame\'s upload is small (' + bytesTwin + ' B vs the soup\'s ' + soupAll + ' B)');
  // a FIRST occurrence moves alone (its range covers it only; its copies, outside the range, stay): the copies' check
  {
    const cols = []; for (const k in A.g.attributes) { const at = A.g.attributes[k]; cols.push({ v: C.intView(at.array), k: C.intK(at.array, at.itemSize) }); }
    const rw = C.weld(cols, A.nS, null), cnt = new Int32Array(rw.nW); for (let i = 0; i < A.nS; i++) cnt[rw.W[i]]++;
    let f0 = -1; for (let w = 0; w < rw.nW; w++) if (cnt[w] > 2 && rw.F[w] > 2000) { f0 = rw.F[w]; break; }
    WD.frame(); Pz.array[f0 * 3] += 0.25; Pz.addUpdateRange(f0 * 3, 3); Pz.needsUpdate = true; R.render(scene, cam);
    yes(f0 >= 0, 'damage: a first occurrence with copies found (soup vertex ' + f0 + ')');
    exact(R, 'damage: a first occurrence moved alone (copies outside the range)');
  }
  for (let f = 0; f < 6; f++) { WD.frame(); pose(A, 0, 1200, 0.05 + f * 0.01, true); N.array[(300 + f) * 9] = 0.9 - f * 0.01; N.needsUpdate = true; R.render(scene, cam); exact(R, 'damage frame ' + f); }
  // the shape changes: skin_gpu.js's drawer puts a GL buffer in the soup's position
  const glA = new THREE.GLBufferAttribute(null, 5126, 3, 4, B.nS); glA.array = B.g.attributes.position.array;   // (skin_gpu.js's drawer keeps the CPU array readable on it)
  const savedB = B.g.attributes.position; B.g.attributes.position = glA;
  WD.frame(); R.render(scene, cam);
  yes(R.drawn[1].g === B.g, 'damage: a GL buffer in the soup draws the soup (that space only)');
  yes(R.drawn[0].g !== A.g, 'damage: the other space keeps its twin');
  B.g.attributes.position = savedB;
  const sw = WD.stats();
  yes(sw.switchedAfterDmg === 1 && sw.switchMaxMB > 0, 'damage: the switch counted (' + sw.switchedAfterDmg + ' space, ' + sw.switchMaxMB + ' MB worst frame)');
  WD.frame(); R.render(scene, cam);
  exact(R, 'damage: the switched soup');
}

// ---- 4. THE FOLD's members ----
{
  damaged = false;
  const scene = new THREE.Scene(), grp = new THREE.Group(); scene.add(grp);
  const A = mkSoup(600, 1200);
  // two members, identical data: the second half a copy of the first
  const pos = A.g.attributes.position.array, half = A.nS / 2;
  for (const k in A.g.attributes) { const a = A.g.attributes[k].array, it = A.g.attributes[k].itemSize; a.copyWithin(half * it, 0, half * it); }
  void pos;
  const fold = new THREE.Mesh(A.g, new THREE.MeshBasicMaterial());
  fold.userData.flownMerge = { views: [{ o: 0, n: half * 3 }, { o: half * 3, n: half * 3 }], dirty() {} };
  const view = new THREE.BufferGeometry();
  for (const k in A.g.attributes) view.setAttribute(k, A.g.attributes[k]);
  view.setIndex(A.g.index); view.setDrawRange(half, half); view.boundingSphere = A.g.boundingSphere;
  const mv = new THREE.Mesh(view, new THREE.MeshBasicMaterial());
  grp.add(mv); grp.add(fold);
  WD.attach(grp, { damaged: () => damaged });
  WD.frame(); R.render(scene, cam);
  const st = WD.stats();
  yes(st.spaces === 1, 'fold: the fold and its view share one space (' + st.spaces + ')');
  const tw = R.drawn.find(d => d.o === fold).g, ti = R.gpu.get(tw.index).arr;
  let cross = false; const nT = WD.stats().twinV;
  for (let c = 0; c < half; c++) if (ti[c] >= nT || ti[c + half] === ti[c]) { cross = true; break; }
  yes(!cross, 'fold: no twin vertex is shared across members, though their data is identical');
  exact(R, 'fold + view');
  yes(R.drawn.find(d => d.o === mv).g.drawRange === view.drawRange, 'fold: the view\'s twin draws the view\'s range');
}

// ---- 5b. THE SPARE TAIL RUNS OUT; 6. INTACT DIVERGENCE ----
{
  damaged = false;
  const scene = new THREE.Scene(), grp = new THREE.Group(); scene.add(grp);
  const A = mkSoup(1200, 3000), m = new THREE.Mesh(A.g, new THREE.MeshBasicMaterial()); grp.add(m);
  WD.attach(grp, { damaged: () => damaged });
  WD.frame(); R.render(scene, cam);
  // intact divergence, verify-all: re-slotted the same frame
  global.FLYDIY_WELD_VERIFY = true;
  const N = A.g.attributes.normal; N.array[(700 * 3 + 1) * 3] = 0.77; N.needsUpdate = true;
  WD.frame(); R.render(scene, cam);
  exact(R, 'intact divergence, ?weldverify=1: the same frame');
  global.FLYDIY_WELD_VERIFY = false;
  // intact divergence, sampled: found within SAMPLE frames (the copy keeps differing)
  let found = -1; const r0 = WD.stats().reslots;
  for (let f = 0; f < C.SAMPLE + 1 && found < 0; f++) { N.array[(800 * 3 + 2) * 3] = 0.66 + f * 1e-4; N.needsUpdate = true; WD.frame(); R.render(scene, cam); if (WD.stats().reslots > r0) found = f; }
  yes(found >= 0 && found <= C.SAMPLE, 'intact divergence, sampled: re-slotted within ' + C.SAMPLE + ' frames (frame ' + found + ')');
  exact(R, 'intact divergence, sampled, after');
  // the spare tail runs out: every copy turned at once
  damaged = true; WD.frame();
  for (let v = 0; v < A.nS; v++) N.array[v * 3] = 0.1 + v * 1e-6;
  N.needsUpdate = true;
  R.render(scene, cam);
  yes(R.drawn[0].g === A.g, 'damage: a full spare tail draws the soup');
  exact(R, 'damage: the soup after a full spare tail');
  WD.frame(); R.render(scene, cam); exact(R, 'damage: the soup a frame later');
}

// ---- 9. THE PREWARM (the switch without a freeze) ----
{
  global.FLYDIY_WELD_PREWARM = true; damaged = false;
  const scene = new THREE.Scene(), grp = new THREE.Group(); scene.add(grp);
  const A = mkSoup(1200, 3000), m = new THREE.Mesh(A.g, new THREE.MeshBasicMaterial()); grp.add(m);
  WD.attach(grp, { damaged: () => damaged });
  WD.frame(); R.render(scene, cam);
  yes(R.drawn[0].g === A.g && R.gpu.has(A.g.attributes.uv), 'prewarm: the first draw is the soup\'s (three holds its buffers)');
  exact(R, 'prewarm: the first draw');
  WD.frame(); pose(A, 0, 1200, 0.01, true); R.render(scene, cam);
  yes(R.drawn[0].g !== A.g, 'prewarm: the twin from the next frame');
  exact(R, 'prewarm: the twin');
  for (let f = 0; f < 5; f++) { WD.frame(); pose(A, 0, 1200, 0.02 + f * 0.01, f % 2 === 0); R.render(scene, cam); }
  exact(R, 'prewarm: flight');
  // the switch: the spare tail runs out after a damage event - three sends only what moved since the prewarm
  damaged = true; WD.frame();
  const N = A.g.attributes.normal; for (let v = 0; v < A.nS; v++) N.array[v * 3] = 0.1 + v * 1e-6; N.needsUpdate = true;
  R.clear(); R.render(scene, cam);
  yes(R.drawn[0].g === A.g, 'prewarm: a full spare tail draws the soup');
  exact(R, 'prewarm: the soup after the switch');
  const up = R.up, moved = (up.get(A.g.attributes.position) || 0) + (up.get(A.g.attributes.normal) || 0), still = (up.get(A.g.attributes.uv) || 0) + (up.get(A.g.attributes.aDmg) || 0) + (up.get(A.g.index) || 0);
  yes(moved > 0 && still === 0, 'prewarm: the switch sends the moving attributes only (' + moved + ' B moved, ' + still + ' B still)');
  const sw = WD.stats();
  yes(Math.abs(sw.switchMaxMB * 1048576 - moved) < 2048, 'prewarm: stats() counts the switch as three sends it (' + sw.switchMaxMB + ' MB vs ' + moved + ' B)');
  WD.frame(); pose(A, 0, 1200, 0.2, true); R.render(scene, cam); exact(R, 'prewarm: the soup a frame later');
}

// ---- 8. THE WIRING (static) ----
{
  const app = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'app.js'), 'utf8');
  const iTsl = app.indexOf('const TSL_ON = !!renderer.isWebGPURenderer;'), iInst = app.indexOf('window.WELD_DRAW.install(THREE, renderer)');
  yes(iTsl > 0 && iInst > iTsl && iInst - iTsl < 1500 && /WELD_DRAW && !TSL_ON\) window\.WELD_DRAW\.install/.test(app), 'wiring: installed right after the renderer, never on TSL');
  yes(/model = buildModel\(key, def\);\n\s*if \(window\.WELD_DRAW\) WELD_DRAW\.attach\(model \? model\.grp : null/.test(app), 'wiring: attached right after buildModel');
  yes(/poseModel\(\);\n\s*if \(window\.WELD_DRAW\) WELD_DRAW\.frame\(\);/.test(app), 'wiring: the frame read right after poseModel');
  yes(/\(window\.WELD_DRAW \? WELD_DRAW\.geoOf\(o\) : o\.geometry\) !== M\.g/.test(app), 'wiring: the shadow fold compares the soup (geoOf)');
  yes(/rig\.geo = o\.geometry;\n\s*if \(window\.WELD_DRAW\) WELD_DRAW\.noWeld\(o\.geometry\)/.test(app), 'wiring: the water rudder is never welded');
  yes(/floatMeshes\.push\(m\); if \(window\.WELD_DRAW\) WELD_DRAW\.noWeld\(m\.geometry\)/.test(app), 'wiring: the floats are never welded');
  const sets = (app.match(/FLYDIY_WELD\s*=\s*true;/g) || []).length, setsV = (app.match(/FLYDIY_WELD_VERIFY\s*=\s*true;/g) || []).length;
  yes(sets === 1 && setsV === 1 && /\[\?&\]weld=1\(&\|\$\)/.test(app), 'wiring: ?weld=1 / ?weldverify=1 the only switches (OFF by default)');
  const wd = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'weld_draw.js'), 'utf8');
  yes(!/FLYDIY_WELD\s*=\s*true;/.test(wd) && /const on = \(\) => G\.FLYDIY_WELD === true;/.test(wd), 'wiring: weld_draw.js is OFF unless asked');
  const b = fs.readFileSync(path.join(ROOT, 'tools', 'build.js'), 'utf8');
  const iW = b.indexOf("'weld_draw.js'"), iApp = b.indexOf("'app.js'", iW), iSc = b.lastIndexOf("'skin_scuff.js'", iW);
  yes(iW > 0 && iApp > iW && iSc > 0 && iW - iSc < 300, 'wiring: build.js loads weld_draw.js after skin_scuff.js, before app.js');
}

console.warn = warn0;
console.log('  ' + oks + ' checks passed, ' + fails + ' failed');
console.log(fails ? 'GATE WELD: FAIL (' + fails + ' of ' + (oks + fails) + ' checks)' : 'GATE WELD: PASS');   // (run_gates reads ^GATE WELD: PASS$)
process.exit(fails ? 1 : 0);

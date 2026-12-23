'use strict';
// GATE SKINRANGE (Perf Lead, 23 Dec 2026): THE SKIN SENDS UP WHAT ITS POSE WROTE, ON A BUFFER MADE FOR IT - AND NOTHING ELSE CHANGES.
// In flight the flex re-poses the skin every frame, and every pose row flagged its attribute whole (needsUpdate, no range,
// STATIC_DRAW): three r186 sent each array up entire (GATE FRAMECOST's 3.67 MB a frame on the Cub). app.js skinRangeMake (the
// helper's own text, extracted and run here on the vendor three's BufferAttribute; the upload is three's WebGLAttributes
// replayed - createBuffer whole, updateBuffer whole without a range, else the sorted, joined ranges, then clearUpdateRanges and
// onUploadCallback) holds, without a browser:
//   a. RANGES: a cage skin rig (bound vertices + hinged ones, applySkinDeform / applyHinges from 50_model_codec.js) posed with
//      only its wing stations moved flags EXACTLY the runs of vertices it writes (gaps under GAP joined, at most CAP runs),
//      and three sends up only those; the flown bake's fold (flown_bake.js mergeModel, run headless) flags the same runs on
//      its merged buffer; a write of anyone else's (needsUpdate) makes the next upload whole, before or after the pose's mark
//   b. THE SAME NUMBERS: the same poses with ?skinrange=0 write byte-for-byte the same arrays, and after every upload the
//      GPU's copy equals the CPU's on both paths (frames not drawn, a foreign write mid-frame, the fold's merged buffer)
//   c. DYNAMIC_DRAW before the first upload: arm() sets it (and ?skinusage=0 / ?skinrange=0 leave STATIC_DRAW); buildModel
//      arms the model in both its paths before returning it; every pose row of poseModel marks through SKINRANGE.mark (no
//      bare posAttr.needsUpdate left), and the switch is read once (?skinrange=0, ?skinusage=0)
// usage: node tools/_skinrange_check.js     (prints GATE SKINRANGE: PASS | FAIL (...))
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
const app = fs.readFileSync(path.join(ROOT, 'src/viewer/app.js'), 'utf8');
const codec = fs.readFileSync(path.join(ROOT, 'src/core/50_model_codec.js'), 'utf8');
const THREE = require(path.join(ROOT, 'vendor', 'three.min.js'));
const fails = [];
let n = 0;
const ok = (c, what, more) => { n++; console.log((c ? '  ok   ' : '  FAIL ') + what + (more ? '  (' + more + ')' : '')); if (!c) fails.push(what); return c; };

// ---- the helper's own text ----
const mk = /\n  function skinRangeMake\(THREE, on, dyn\) \{\n[\s\S]*?\n  \}\n/.exec(app);
ok(!!mk, 'skinRangeMake found in app.js');
const make = (on, dyn) => new Function('THREE', 'on', 'dyn', mk[0] + '\nreturn skinRangeMake(THREE, on, dyn);')(THREE, on, dyn);
const grab = name => { const m = new RegExp('\\nfunction ' + name + '\\([\\s\\S]*?\\n\\}\\n').exec(codec); if (!m) throw new Error(name + ' not in 50_model_codec.js'); return m[0]; };
const CORE = new Function('CORE_MATH', grab('applySkinDeform') + grab('applyHinges') + '\nreturn { applySkinDeform, applyHinges };')({ cos: Math.cos, sin: Math.sin });

// ---- three r186's WebGLAttributes, replayed on a CPU copy ----
function mkGL() {
  const bufs = new Map(), log = { calls: 0, bytes: 0, created: [] };
  return { log, bufs,
    upload(a) {
      let b = bufs.get(a);
      if (!b) { b = { data: a.array.slice(), version: a.version, usage: a.usage }; bufs.set(a, b); log.created.push(a.usage); a.onUploadCallback(); return; }
      if (b.version >= a.version) return;
      const R = a.updateRanges;
      if (R.length === 0) { b.data.set(a.array); log.calls++; log.bytes += a.array.byteLength; }
      else {
        R.sort((x, y) => x.start - y.start);
        let u = 0;
        for (let f = 1; f < R.length; f++) { const p = R[u], q = R[f]; if (q.start <= p.start + p.count + 1) p.count = Math.max(p.count, q.start + q.count - p.start); else R[++u] = q; }
        R.length = u + 1;
        for (const r of R) { b.data.set(a.array.subarray(r.start, r.start + r.count), r.start); log.calls++; log.bytes += r.count * a.array.BYTES_PER_ELEMENT; }
        a.clearUpdateRanges();
      }
      b.version = a.version; a.onUploadCallback();
    },
    same(a) { const b = bufs.get(a); return !!b && Buffer.compare(Buffer.from(b.data.buffer, b.data.byteOffset, b.data.byteLength), Buffer.from(a.array.buffer, a.array.byteOffset, a.array.byteLength)) === 0; },
  };
}
const bytesOf = a => Buffer.from(a.buffer, a.byteOffset, a.byteLength);

// ---- a stub cage rig: 1000 vertices; the wing box binds 100..199 and 700..749 (two stations a side), hinges 300..309 ----
const NV = 1000;
function mkRig() {
  const base = new Float32Array(NV * 3); for (let i = 0; i < base.length; i++) base[i] = Math.sin(i * 0.37) * 2;
  const posAttr = new THREE.BufferAttribute(base.slice(), 3);
  const bound = [], seg = [], w = [], side = [];
  for (let i = 100; i < 200; i++) { bound.push(i); seg.push(i < 150 ? 0 : 1); w.push((i % 50) / 50); side.push(1); }
  for (let i = 700; i < 750; i++) { bound.push(i); seg.push(1); w.push((i % 50) / 50); side.push(0); }
  const idx = []; for (let i = 300; i < 310; i++) idx.push(i);
  const hinged = new Uint8Array(NV); for (const i of idx) hinged[i] = 1;
  return { posAttr, base,
    bind: { bound: Int32Array.from(bound), seg: Int8Array.from(seg), w: Float32Array.from(w), side: Int8Array.from(side) },
    hb: { per: [{ idx: Int32Array.from(idx), w: new Float32Array(idx.length).fill(1) }], hinged } };
}
const SURF = [{ sgn: 1, k: 1, drive: 'da', p: [0, 0, 0], ax: [0, 0, 1] }];
// the cage path's row, as poseModel runs it (hinges, the flex, then the mark)
function poseRig(SR, r, t, srAll) {
  const dP = new Float32Array(6), dN = new Float32Array(6);
  for (let k = 0; k < 6; k++) { dP[k] = 0.01 * Math.sin(t + k); dN[k] = 0.01 * Math.cos(t * 1.3 + k); }   // only the wing stations move
  CORE.applyHinges(r.hb, SURF, r.base, r.posAttr.array, { da: 0.1 * Math.sin(t) });
  CORE.applySkinDeform(r.bind, r.base, r.posAttr.array, dP, dN, 1, r.hb.hinged);
  SR.mark(r.posAttr, srAll ? null : SR.rigRuns(r, r.posAttr.count));
}
const written = new Set(); { const r = mkRig(); for (const i of r.bind.bound) written.add(i); for (const i of r.hb.per[0].idx) written.add(i); }

// ---- c. DYNAMIC_DRAW before the first upload ----
{
  const SR = make(true, true), r = mkRig(), GL = mkGL();
  SR.arm(r.posAttr); GL.upload(r.posAttr);
  ok(r.posAttr.usage === THREE.DynamicDrawUsage && GL.log.created[0] === THREE.DynamicDrawUsage, 'c1 arm(): the attribute is DYNAMIC_DRAW when three creates its buffer', 'usage ' + GL.log.created[0]);
  const S0 = make(false, true), r0 = mkRig(); S0.arm(r0.posAttr);
  const S1 = make(true, false), r1 = mkRig(); S1.arm(r1.posAttr);
  ok(r0.posAttr.usage === THREE.StaticDrawUsage && r1.posAttr.usage === THREE.StaticDrawUsage && !Object.getOwnPropertyDescriptor(r0.posAttr, 'needsUpdate'),
    'c2 ?skinrange=0 arms nothing (STATIC, three\'s own needsUpdate); ?skinusage=0 keeps the usage STATIC');
  // buildModel: both paths arm the model before returning it
  const armGen = /surfaces: data\.surfaces, link: makeLinkage\(LINK_TAU\) \}\);\n\s+skinRangeArmModel\(m\);/.test(app);
  const armCage = /link: makeLinkage\(LINK_TAU\) \}\);[^\n]*\n\s+skinRangeArmModel\(m\);/.test(app.replace(/surfaces: data\.surfaces, link: makeLinkage\(LINK_TAU\) \}\);\n\s+skinRangeArmModel\(m\);/, ''));
  ok(armGen && armCage, 'c3 buildModel arms the model (generated and cage paths) as it is made, before its first upload');
  const am = /\n  function skinRangeArmModel\(m\) \{\n[\s\S]*?\n  \}\n/.exec(app);
  ok(!!am && ['m.rigs', 'm.moving', 'strutRigs', 'stretchRigs', 'floatRigs', 'anchorRigs', 'linkRigs', 'skiLinks', 'surfParts', 'nAttr'].every(k => am[0].indexOf(k) >= 0),
    'c4 skinRangeArmModel arms every row poseModel writes (skin rigs, moving surfaces, struts, legs, floats, anchors, links, ski runs, surfaces and their normals)');
  const pm = /\n  function poseModel\(catchUp\) \{\n[\s\S]*?\n  \}\n/.exec(app);
  const bare = pm ? (pm[0].match(/posAttr\.needsUpdate = true/g) || []).length : -1, marks = pm ? (pm[0].match(/SKINRANGE\.mark\(/g) || []).length : 0;
  ok(!!pm && bare === 0 && marks >= 11 && /SKINRANGE\.rigRuns\(r, r\.posAttr\.count\)/.test(pm[0]) && /if \(!catchUp\) SKINRANGE\.tick\(\);/.test(pm[0]),
    'c5 every pose row of poseModel marks through SKINRANGE.mark (the cage skin rigs by rigRuns), one tick a frame', 'bare needsUpdate ' + bare + ', marks ' + marks);
  ok(/const SKINRANGE = skinRangeMake\(THREE, !LABQ\('skinrange=0'\), !LABQ\('skinusage=0'\)\);/.test(app) && /window\.FLYDIY_SKINRANGE = SKINRANGE;/.test(app) &&
     /SKINRANGE\.mark\(nAttr, null\)/.test(app) && /SKINRANGE\.since\(M\.pa, M\.ver\)/.test(app),
    'c6 the switch is read once (?skinrange=0 / ?skinusage=0), window.FLYDIY_SKINRANGE, turnNormals and the shadow fold go through it');
}

// ---- a. the ranges ----
{
  const SR = make(true, true), r = mkRig(), GL = mkGL();
  SR.arm(r.posAttr); GL.upload(r.posAttr);                         // the first upload (the build's)
  const runs = Array.from(SR.rigRuns(r, NV));
  ok(JSON.stringify(runs) === JSON.stringify([100, 200, 300, 310, 700, 750]), 'a1 rigRuns: the rig\'s written vertices as runs, exactly', JSON.stringify(runs));
  const cover = new Set(); for (let k = 0; k < runs.length; k += 2) for (let i = runs[k]; i < runs[k + 1]; i++) cover.add(i);
  ok(cover.size === written.size && [...written].every(i => cover.has(i)), 'a2 the runs cover exactly the written vertices (' + written.size + ' of ' + NV + ')');
  poseRig(SR, r, 1.0, false);
  const rg = r.posAttr.updateRanges.map(q => [q.start, q.count]);
  ok(JSON.stringify(rg) === JSON.stringify([[300, 300], [900, 30], [2100, 150]]), 'a3 a pose flags its runs as update ranges (floats), nothing else', JSON.stringify(rg));
  GL.log.calls = 0; GL.log.bytes = 0; GL.upload(r.posAttr);
  ok(GL.log.calls === 3 && GL.log.bytes === written.size * 12 && GL.same(r.posAttr), 'a4 three sends up those three runs only: ' + GL.log.bytes + ' bytes against ' + NV * 12 + ' whole', 'calls ' + GL.log.calls);
  const st = SR.stats();
  ok(st.bytes === written.size * 12 && st.full === NV * 12 && st.rigs === 1 && st.ranges === 3, 'a5 FLYDIY_SKINRANGE.stats(): the pose\'s marked bytes against the whole', JSON.stringify({ bytes: st.bytes, full: st.full, rigs: st.rigs, ranges: st.ranges }));
  { r.posAttr.array[1] += 1; r.posAttr.needsUpdate = true; SR.tick(); poseRig(SR, r, 1.2, false); const s2 = SR.stats(); GL.upload(r.posAttr);
    ok(s2.owed === 1 && s2.bytes === written.size * 12 && s2.prev.bytes === written.size * 12, 'a5 ...a mark that goes up whole all the same (a foreign write before it) is counted as owed; tick() rolls the frame', JSON.stringify({ owed: s2.owed, prev: s2.prev.bytes })); }
  // a foreign write AFTER the pose's mark, before the upload: whole
  poseRig(SR, r, 1.5, false); r.posAttr.array[0] += 1; r.posAttr.needsUpdate = true;
  ok(r.posAttr.updateRanges.length === 0, 'a6 a write of anyone else\'s after the mark drops the ranges (the next upload is whole)');
  GL.log.bytes = 0; GL.upload(r.posAttr); ok(GL.log.bytes === NV * 12 && GL.same(r.posAttr), 'a6 ...and three sends it whole');
  // a foreign write BEFORE the pose's mark in the same frame: still whole
  r.posAttr.array[5] += 1; r.posAttr.needsUpdate = true; poseRig(SR, r, 1.7, false);
  ok(r.posAttr.updateRanges.length === 0, 'a7 a write of anyone else\'s before the mark: the mark adds no range (a whole upload owed)');
  GL.log.bytes = 0; GL.upload(r.posAttr); ok(GL.log.bytes === NV * 12 && GL.same(r.posAttr), 'a7 ...and three sends it whole');
  poseRig(SR, r, 1.8, false); GL.log.bytes = 0; GL.upload(r.posAttr);
  ok(GL.log.bytes === written.size * 12 && GL.same(r.posAttr), 'a8 the next pose after that upload is back to its runs');
  // frames not drawn: no ranges pile up, the GPU right when it draws again
  for (let f = 0; f < 50; f++) poseRig(SR, r, 2 + f * 0.1, false);
  ok(r.posAttr.updateRanges.length === 3, 'a9 50 poses not drawn pile up no ranges (' + r.posAttr.updateRanges.length + ')');
  GL.upload(r.posAttr); ok(GL.same(r.posAttr), 'a9 ...and the upload after them leaves the GPU equal to the CPU');
  // a break on the page: whole
  poseRig(SR, r, 9, true); GL.log.bytes = 0; GL.upload(r.posAttr);
  ok(GL.log.bytes === NV * 12 && GL.same(r.posAttr), 'a10 while a break is on the page (srAll) the rig is flagged whole');
  // runsOf: gaps under GAP joined, at most CAP runs
  const J = Array.from(SR.runsOf(100, [[1, 2, 3, 10, 11, 40, 60, 70, 80, 90, 99]]));
  ok(J.length <= SR.CAP * 2 && J[0] === 1 && J[J.length - 1] === 100 && [1, 2, 3, 10, 11, 40, 60, 70, 80, 90, 99].every(i => { for (let k = 0; k < J.length; k += 2) if (i >= J[k] && i < J[k + 1]) return true; return false; }),
    'a11 runsOf: a gap under ' + SR.GAP + ' joined, the narrowest joined until ' + SR.CAP + ' runs, every written vertex covered', JSON.stringify(J));
  ok(SR.runsOf(10, [[]]).length === 0, 'a12 a rig that writes nothing marks nothing');
}

// ---- b. the same numbers, on and off ----
{
  const SON = make(true, true), SOFF = make(false, true), rA = mkRig(), rB = mkRig(), GA = mkGL(), GB = mkGL();
  SON.arm(rA.posAttr); SOFF.arm(rB.posAttr); GA.upload(rA.posAttr); GB.upload(rB.posAttr);
  let same = true, gpuA = true, gpuB = true, offWhole = true;
  for (let f = 0; f < 40; f++) {
    const t = f * 0.21;
    poseRig(SON, rA, t, false); poseRig(SOFF, rB, t, false);
    if (rB.posAttr.updateRanges.length) offWhole = false;
    if (f % 7 === 3) { for (const r of [rA, rB]) { r.posAttr.array[(f * 31) % (NV * 3)] += 0.5; r.posAttr.needsUpdate = true; } }   // a break's write
    if (f % 5 === 4) continue;                                                                                                       // not drawn this frame
    GA.upload(rA.posAttr); GB.upload(rB.posAttr);
    if (bytesOf(rA.posAttr.array).compare(bytesOf(rB.posAttr.array)) !== 0) same = false;
    if (!GA.same(rA.posAttr)) gpuA = false;
    if (!GB.same(rB.posAttr)) gpuB = false;
  }
  ok(same, 'b1 40 poses (foreign writes, frames not drawn): ?skinrange=0 writes byte-for-byte the same positions');
  ok(gpuA && gpuB, 'b2 after every upload the GPU\'s copy equals the CPU\'s, on both paths');
  ok(offWhole && rB.posAttr.usage === THREE.StaticDrawUsage && SOFF.since(rB.posAttr, 0) === null, 'b3 off: no range is ever set, the usage stays STATIC, the folds read nothing (today\'s behaviour)');
}

// ---- a/b. the flown bake's fold (flown_bake.js mergeModel, headless as GATE FLOWNBAKE runs it) ----
function foldRun(on) {
  const SR = make(on, true);
  const W = { THREE, console, setTimeout, clearTimeout, performance, Math, JSON, Object, Array, Map, Set, WeakMap, WeakSet,
              Float32Array, Int16Array, Int8Array, Int32Array, Uint8Array, Uint16Array, Uint32Array, ArrayBuffer, Promise, Number,
              String, isFinite, Infinity, FLYDIY_SKINRANGE: SR };
  W.window = W; W.globalThis = W; vm.createContext(W);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'src/viewer/parked.js'), 'utf8'), W, { filename: 'parked.js' });
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'src/viewer/flown_bake.js'), 'utf8'), W, { filename: 'flown_bake.js' });
  const FB = W.FLOWN_BAKE; FB.FB.quiet = true; if (W.PARKED) W.PARKED.quiet = true;
  const mat = new THREE.MeshStandardMaterial();
  const soup = (nv, x) => { const g = new THREE.BufferGeometry(), p = new Float32Array(nv * 3), q = new Float32Array(nv * 3), ix = new Uint32Array(nv);
    for (let i = 0; i < nv; i++) { p[i * 3] = x + Math.sin(i) * 0.3; p[i * 3 + 1] = Math.cos(i * 0.7) * 0.3; p[i * 3 + 2] = (i % 7) * 0.05; q[i * 3 + 2] = 1; ix[i] = i; }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(q, 3));
    g.setAttribute('uv1', new THREE.BufferAttribute(new Uint16Array(nv * 2).fill(1000), 2, true)); g.setIndex(new THREE.BufferAttribute(ix, 1));
    const o = new THREE.Mesh(g, mat); o.castShadow = true; o.receiveShadow = true; return o; };
  const grp = new THREE.Group(); grp.matrixAutoUpdate = false;
  const sk = soup(NV, 0), still = soup(300, 3); grp.add(still, sk);
  const r = mkRig(); r.posAttr = sk.geometry.attributes.position; r.base = r.posAttr.array.slice();
  const out = FB.mergeModel(THREE, grp, mat, { written: new Set([r.posAttr]), wheel: new Set() });
  const fold = out && out.meshes[0];
  if (!fold) return { err: 'no fold' };
  SR.arm(r.posAttr);
  const aP = fold.geometry.attributes.position, GL = mkGL();
  grp.updateMatrixWorld(true); GL.upload(aP);
  const o = r.posAttr.array.byteOffset / 4;                       // the member's place in the merged buffer (floats)
  const res = { usage: aP.usage, o, frames: [] };
  for (let f = 0; f < 12; f++) {
    poseRig(SR, r, f * 0.3, false);
    if (f === 6) { r.posAttr.array[7] += 0.25; r.posAttr.needsUpdate = true; }   // a heal's write: the member whole
    grp.updateMatrixWorld(true);
    const rg = aP.updateRanges.map(q => [q.start, q.count]);
    GL.log.bytes = 0; GL.upload(aP);
    res.frames.push({ rg, bytes: GL.log.bytes, gpu: GL.same(aP) });
  }
  res.P = aP.array.slice();
  return res;
}
{
  const A = foldRun(true), B = foldRun(false);
  ok(!A.err && !B.err, 'fold: mergeModel folds the stub rig headless', A.err || B.err);
  if (!A.err && !B.err) {
    const o = A.o, f1 = A.frames[1];
    // (runs 100-200, 300-310, 700-750 = floats 300-600, 900-930, 2100-2250: the 300-float gap under 1024 joined, the 1170 one not)
    const exp = [[o + 300, 630], [o + 2100, 150]];
    ok(JSON.stringify(f1.rg) === JSON.stringify(exp), 'a13 the fold flags the rig\'s runs on its merged buffer (a gap under 1024 floats joined)', JSON.stringify(f1.rg) + ' want ' + JSON.stringify(exp));
    ok(A.frames[6].bytes === NV * 12, 'a14 a heal\'s write on the member: the fold sends the member whole that frame', A.frames[6].bytes + ' bytes');
    ok(B.frames.every(q => q.rg.length === 1 && q.rg[0][1] === NV * 3) && B.usage === THREE.StaticDrawUsage, 'b4 off: the fold flags the member whole, STATIC_DRAW (as before)');
    ok(A.frames.every(q => q.gpu) && B.frames.every(q => q.gpu), 'b5 the fold\'s GPU copy equals its CPU buffer after every upload, on both paths');
    ok(bytesOf(A.P).compare(bytesOf(B.P)) === 0, 'b6 the fold\'s merged buffer holds byte-for-byte the same positions on and off');
    ok(A.usage === THREE.DynamicDrawUsage, 'c7 a fold a rig writes is DYNAMIC_DRAW (on)');
    const sumA = A.frames.reduce((s, q) => s + q.bytes, 0), sumB = B.frames.reduce((s, q) => s + q.bytes, 0);
    console.log('  (fold bytes over 12 frames: on ' + sumA + ', off ' + sumB + ')');
  }
}

console.log(fails.length ? 'GATE SKINRANGE: FAIL (' + fails.length + ' of ' + n + ': ' + fails.slice(0, 3).join(' | ') + ')' : 'GATE SKINRANGE: PASS (' + n + ' checks)');
process.exit(fails.length ? 1 : 0);

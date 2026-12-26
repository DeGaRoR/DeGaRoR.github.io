// ws615_partprobe.js (* Livery, WS-615 step 1): the wheel fairings' own livery area, drawn headless (the garage's frame).
// For each card: the layers drawn by _scene_headless, then aeroskin's aeroPartBake over the scene (the garage's predicate:
// a mesh the gear layer marks gearFair / fair), and per baked mesh: its group chain, the vertex count, the part's middle
// and extent in the craft axes (x lateral, y aft, z up; metres), its half length, and that every vertex carries w 3.
// Also: that no other mesh got an aPart, and that a kit layer set to Mode 3 comes out of aeroKitLayers as 'part' and
// packs bit 0 (the fairings) in aeroSetDecals.
//   node ws615_partprobe.js <tree>/flyDiy
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(process.argv[2] || '.');
const SH = require(path.join(ROOT, 'tools', '_scene_headless.js'));
SH.context({ whole: true });   // the skin module (aeroskin.js) loads only into a whole context, and the first call makes it
const card = rel => { const j = JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8')); return j.spec || j; };
const CARDS = [
  ['cub-type (Cub + s1Fair 1)', 'builds/cub_2026-09-20_corrected.json', { s1Fair: 1 }],
  ['pa28-type (player Cherokee)', 'builds/player/pa28_cherokee_2026-12-04.json', {}],
];
const out = { cards: [] };
for (const [label, rel, over] of CARDS) {
  const sp = card(rel);
  const S = SH.sceneBuild(sp, { over, garage: sp, load: true });
  const W = SH.context().ctx, A = W.AEROSKIN, THREE = SH.context().THREE;
  const rec = { label, errors: (S.errors || []).slice(0, 3), meshes: [], others: 0 };
  if (!A || !A.aeroPartBake) { rec.err = 'no aeroPartBake in this tree'; out.cards.push(rec); continue; }
  const n = A.aeroPartBake(THREE, S.scene, null, o => (o.userData && (o.userData.gearFair || o.userData.fair)) ? A.AERO_PART_KIND.spat : 0);
  rec.baked = n;
  // the craft position of each vertex, as the bake measured it (to report the middle)
  const P = new THREE.Matrix4().set(1, 0, 0, 0, 0, 0, -1, 0, 0, 1, 0, 0, 0, 0, 0, 1);
  S.scene.updateMatrixWorld(true);
  S.scene.traverse(o => {
    if (!o.isMesh || !o.geometry) return;
    const ap = o.geometry.attributes.aPart;
    if (!ap) return;
    const ud = o.userData || {};
    if (!(ud.gearFair || ud.fair)) { rec.others++; return; }
    const chain = []; for (let q = o; q && q !== S.scene; q = q.parent) chain.unshift(q.name || (q.isMesh ? 'mesh' : 'grp'));
    const pa = o.geometry.attributes.position, M = new THREE.Matrix4().multiplyMatrices(P, o.matrixWorld), v = new THREE.Vector3();
    let lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity], wBad = 0, aMin = Infinity, aMax = -Infinity, uMin = Infinity, uMax = -Infinity;
    for (let i = 0; i < pa.count; i++) {
      v.fromBufferAttribute(pa, i).applyMatrix4(M);
      const c = [v.x, v.y, v.z];
      for (let k = 0; k < 3; k++) { if (c[k] < lo[k]) lo[k] = c[k]; if (c[k] > hi[k]) hi[k] = c[k]; }
      if (ap.getW(i) !== 3) wBad++;
      aMin = Math.min(aMin, ap.getX(i)); aMax = Math.max(aMax, ap.getX(i)); uMin = Math.min(uMin, ap.getY(i)); uMax = Math.max(uMax, ap.getY(i));
    }
    const r3 = x => +x.toFixed(3);
    rec.meshes.push({ chain: chain.join('/'), verts: pa.count, mat: (o.material && o.material.name) || '',
      craftMid: [0, 1, 2].map(k => r3((lo[k] + hi[k]) / 2)), craftSize: [0, 1, 2].map(k => r3(hi[k] - lo[k])),
      halfLen: r3(ap.getZ(0)), along: [r3(aMin), r3(aMax)], up: [r3(uMin), r3(uMax)], wBad });
  });
  out.cards.push(rec);
}
// the layer translation and the packing (no scene needed)
try {
  const W = SH.context().ctx, A = W.AEROSKIN, THREE = SH.context().THREE;
  const D = Object.assign({}, A.AERO_DEC_DEF || {}, { m1On: 1, m1Mode: 3, m1Pat: 1, m1W: 0.8, m1H: 0.2 });
  const L = A.aeroKitLayers ? A.aeroKitLayers(D) : null;
  out.kit = L && L[0] ? { mode: L[0].place.mode, on: L[0].place.on } : 'no aeroKitLayers export';
  // (the slot's switches: aeroDecUniforms is not exported, so the pack is read through aeroDecPack with the part rule)
  if (A.aeroDecPack && L && L[0]) { const w = A.aeroDecPack({ body: 1, wing: 0, tail: 0, stab: 0, mode: 3, noMirror: 1, sdf: 0, one: 0, metal: 0 });
    out.pack = { w, mode: (Math.floor(w) >> 4) & 3, classBits: Math.floor(w) & 15, AERO_DEC_MODES: A.AERO_DEC_MODES }; }
} catch (e) { out.kitErr = String(e && e.stack || e).slice(0, 400); }
console.log(JSON.stringify(out, null, 1));

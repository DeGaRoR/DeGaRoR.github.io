#!/usr/bin/env node
// pav_lod_probe.js (PAV-FAR-LOD, * World . airfields, 9 Dec): a bumpy strip's ribbon, REFINED (what the page draws at any
// distance) against COARSE (gfx 'pavlod' coarse past ~900 m: render_world STRIPLOD), vertex and triangle counts, on the shipped
// micro law (STRIP_MICRO.field, a flat ground under it); and render_world's stripLodCoarse steps on a TABLE part (the coarse
// form must carry the near form's attribute names, else the page refuses it).
//   node tools/perf/pav_lod_probe.js     (needs the built tools/flight_core.js)
const path = require('path'), WT = path.join(__dirname, '..', '..');
const THREE = require(path.join(WT, 'vendor/three.min.js'));
const P = require(path.join(WT, 'src/viewer/pavement.js'));
const C = require(path.join(WT, 'tools/flight_core.js')), SM = C.STRIP_MICRO;
const strips = { w15: { len: 830.8, wid: 24, micro: { chaos: 0.25, seed: 443, lumps: 1.5, swell: 7.5 }, cls: 'grass' },
  tw_ski: { len: 280, wid: 6, micro: { chaos: 0.2, seed: 23 }, cls: 'grass' }, w13: { len: 344.2, wid: 24, micro: { chaos: 0.39, seed: 441, lumps: 2.3, swell: 11.7 }, cls: 'grass' } };
for (const [id, S] of Object.entries(strips)) {
  const st = { c: [0, 0], hdg: 0, len: S.len, wid: S.wid }, F = SM.field(st, S.micro, 0);
  const heightAt = (x, z) => F.atUV(x + S.len / 2, -z);
  const base = { len: S.len, wid: S.wid, hdg: 0, cx: 0, cz: 0, shoulderW: 10, cls: S.cls, seed: 3, lift: 0.07, resU: 6, resV: 3, heightAt };
  const t0 = Date.now();
  const near = P.stripGeometry(THREE, Object.assign({}, base, { refineMin: SM.REFINE_MIN, refineMinV: SM.REFINE_MIN_V }));
  const t1 = Date.now();
  const far = P.stripGeometry(THREE, Object.assign({}, base, { refine: false, refineMin: 0, refineMinV: 0 }));
  const tri = g => (g.index ? g.index.count : g.attributes.position.count) / 3;
  console.log(id, 'refined', near.attributes.position.count, 'verts', Math.round(tri(near)), 'tris', (t1 - t0) + ' ms | coarse', far.attributes.position.count, 'verts', Math.round(tri(far)), 'tris');
  if (id === 'w15') {
    const lib = P.sharedLib(THREE, P.keysFor([S.cls]));
    const RS = P.resolve(null, null, null);
    const mat = P.make(THREE, { lib, cls: S.cls, recipe: RS.recipe, band: RS.band, geo: near });
    // render_world's stripLodCoarse, verbatim in its steps
    const g = far, N = near;
    if (N.attributes.aPavId) { const row = N.attributes.aPavId.getX(0); g.setAttribute('aPavId', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(row), 1)); if (g.attributes.aPavK) g.deleteAttribute('aPavK'); if (g.attributes.uv) g.deleteAttribute('uv'); }
    const ka = Object.keys(N.attributes).sort().join(), kb = Object.keys(g.attributes).sort().join();
    console.log('table part:', !!N.attributes.aPavId, 'row', N.attributes.aPavId && N.attributes.aPavId.getX(0), '| near attrs', ka, '| coarse attrs', kb, '| same', ka === kb && !!N.index === !!g.index, '| material', mat && mat.type);
  }
}

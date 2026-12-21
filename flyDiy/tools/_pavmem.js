#!/usr/bin/env node
// _pavmem.js - a COUNT, not a gate (World, 16 Dec 2026, A0's job after MEMORY-RETRO.md): what the pavement's meshes hold on a preset.
// The page in node (tools/_page_node.js) booted to the end of its loading, the world ticked, then every mesh drawn with a pavement
// material: its kind, distance from the stand, vertices, triangles, bytes by attribute and of the index, which form stands (a strip
// refined or coarse), what waits in the page's memory, and what is constant over the part (a constant needs no attribute).
//   PAVMEM_Q='pav36=0' (the 56-byte points; 36-byte by default since 21 Dec)   PAVMEM_GFX='{"pavlod":"full"}' node tools/_pavmem.js [preset]     JSON on the last line, the table above it
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
const { openPage } = require('./_page_node.js');
const PRESET = process.argv[2] || 'retro', MB = b => (b / 1e6).toFixed(2);
(async () => {
  let W = null; const P = await openPage({ quiet: true, query: 'gfx=' + PRESET + (process.env.PAVMEM_Q ? '&' + process.env.PAVMEM_Q : ''), workers: /house_worker\.js/, idb: fs.mkdtempSync(path.join(os.tmpdir(), 'pm-idb-')), workerWaitMs: 900000,
    hooks: { afterScript(n, Q) { if (n === 'src/viewer/gfx_settings.js') { const G = Q.win.GFX; const o = JSON.parse(process.env.PAVMEM_GFX || '{}'); for (const k in o) G.set(k, o[k]); } } } });
  W = P.win; await P.until(() => W.BOOT && W.BOOT.state === 'gone', 3600000);
  const scene = W.WORLD.scene, PAV = W.PAVEMENT, at = (W.FLYDIY_TOWN_AT && W.FLYDIY_TOWN_AT()) || [0, 0, 0];
  const cam = { x: at[0], y: at[1] || 0, z: at[2] };
  const g0 = W.GFX.get(); console.log('build ' + W.FLYDIY_BUILD + ' preset ' + g0.preset + ' pavlod ' + g0.pavlod + ' bumps ' + JSON.stringify(W.GFX.bumps()) + ' stand ' + at.map(v => Math.round(v)).join(','));
  const geoBytes = g => { const n = g.attributes.position.count, a = {}; let all = 0; for (const k in g.attributes) { const A = g.attributes[k], b = n * A.itemSize * (A.array.BYTES_PER_ELEMENT || 4); a[k] = b; all += b; }
    const ix = g.index ? g.index.count * g.index.array.BYTES_PER_ELEMENT : 0; return { n, a, ix, ixType: g.index ? g.index.array.constructor.name : '-', tris: g.index ? g.index.count / 3 : n / 3, all: all + ix,
      page: Object.values(g.attributes).reduce((s, A) => s + (A.array.byteLength || 0), 0) + (g.index ? g.index.array.byteLength : 0) }; };
  const konst = (g, k, c) => { const A = g.attributes[k]; if (!A || !A.array.length) return null; const s = A.itemSize, v0 = A.array[c]; for (let i = c; i < A.array.length; i += s) if (A.array[i] !== v0) return false; return true; };
  const rows = []; let names = null;
  // POINTS36 stops the depth at +-65.5 m: a triangle with one point past that and one under 20 m would read its edge wrong (Perf Lead, 19 Dec)
  const EDGE = { tris: 0, past: 0, bad: 0, span: 0, deepest: 0, where: {} };
  scene.traverse(o => {
    if (!o.isMesh || !o.geometry || !o.geometry.attributes.position) return;
    const g = o.geometry; if (!(g.attributes.aPav && g.attributes.aPavT)) return;
    const u = g.userData.pav || {}, L = o.userData.stripLod, B = geoBytes(g); names = names || Object.keys(g.attributes);
    if (!g.boundingSphere) g.computeBoundingSphere(); const s = g.boundingSphere, d = Math.max(0, Math.hypot(s.center.x - cam.x, s.center.z - cam.z) - s.radius);
    // how much of it lies past the paved edge (aPav.z < 0: the shoulder), and the spacing of a strip's stations
    let past = 0; const pt = PAV.point ? PAV.point(g) : null, pv = g.attributes.aPav.array; for (let i = 0; i < B.n; i++) if ((pt ? pt.d(i) : pv[i * 4 + 2]) < 0) past++;   // (POINTS36: either kind of point)
    if (pt && g.index && g.index.array.length) { const I = g.index.array; for (let t = 0; t + 2 < I.length; t += 3) { const a = pt.d(I[t]), b = pt.d(I[t + 1]), c = pt.d(I[t + 2]), hi = Math.max(a, b, c), lo = Math.min(a, b, c); EDGE.tris++;
      if (hi > EDGE.deepest) EDGE.deepest = hi; if (hi - lo > EDGE.span) EDGE.span = hi - lo; if (hi >= 65.5 || lo <= -65.5) EDGE.past++; if ((hi >= 65.5 && lo < 20) || lo <= -65.5) { EDGE.bad++; const k = (u.kind || '') + ' ' + (o.name || ''); EDGE.where[k] = (EDGE.where[k] || 0) + 1; } } }
    let up = 0, Nn = g.attributes.normal && g.attributes.normal.array; 
    const r = { kind: u.kind, id: L && L.a ? L.a.id : (o.name || ''), cls: u.cls || '', d: Math.round(d), len: u.len, wid: u.wid, rows: u.rows, cols: u.cols, parts: u.parts || 1, vis: !!o.visible, n: B.n, tris: B.tris, bytes: B.all, a: B.a, ix: B.ix, ixType: B.ixType, page: B.page, past,
      form: L ? (g === L.far ? 'coarse' : 'refined') : '', konst: { shW: g.attributes.aPav.itemSize === 4 ? konst(g, 'aPav', 3) : true, Tx: konst(g, 'aPavT', 0), Tz: konst(g, 'aPavT', 2), sh: konst(g, 'aPavT', 1) } };
    if (L) { const other = g === L.far ? L.near : L.far; if (other) { const b = geoBytes(other); r.other = { n: b.n, tris: b.tris, bytes: b.all, page: b.page }; } if (L.raw) r.raw = geoBytes(L.raw).page; }
    if (u.kind === 'merged') { const G = g.userData.pavGrids || []; r.grids = G.length; r.grid = G.slice(0, 3).map(q => [q.rows, q.cols]); r.gridTris = G.reduce((t, q) => t + (q.rows - 1) * (q.cols - 1) * 2, 0); }
    rows.push(r);
  });
  const sum = (f, p) => rows.filter(p || (() => true)).reduce((s, r) => s + f(r), 0);
  for (const r of rows.sort((a, b) => b.bytes - a.bytes)) console.log([r.kind, r.id, r.cls, r.form, 'd' + r.d, (r.len | 0) + 'x' + (r.wid | 0), r.rows + 'x' + r.cols, 'verts ' + r.n, 'tris ' + r.tris, MB(r.bytes) + ' MB', 'index ' + MB(r.ix) + ' ' + r.ixType, 'past edge ' + (100 * r.past / r.n).toFixed(0) + '%', 'page ' + MB(r.page), r.other ? 'other form ' + MB(r.other.bytes) + ' page ' + MB(r.other.page) : '', r.raw ? 'raw ' + MB(r.raw) : '', JSON.stringify(r.konst), r.grids ? 'grids ' + r.grids + ' ' + JSON.stringify(r.grid) + ' tris ' + r.gridTris : ''].join(' | '));
  console.log('ATTRIBUTES ' + (names || []).join(','));
  for (const k of ['strip', 'road', 'poly', 'merged', undefined]) { const p = r => r.kind === k; if (rows.some(p)) console.log('KIND ' + k + ': meshes ' + rows.filter(p).length + ' verts ' + sum(r => r.n, p) + ' tris ' + sum(r => r.tris, p) + ' MB ' + MB(sum(r => r.bytes, p)) + ' index ' + MB(sum(r => r.ix, p)) + ' waiting in page ' + MB(sum(r => (r.other ? r.other.page : 0) + (r.raw || 0), p))); }
  const by = {}; for (const r of rows) for (const k in r.a) by[k] = (by[k] || 0) + r.a[k];
  console.log('BY ATTRIBUTE ' + JSON.stringify(Object.fromEntries(Object.entries(by).map(([k, v]) => [k, +MB(v)]))) + ' index ' + MB(sum(r => r.ix)) + ' ALL ' + MB(sum(r => r.bytes)) + ' verts ' + sum(r => r.n) + ' tris ' + sum(r => r.tris));
  for (const [a, b] of [[0, 500], [500, 1500], [1500, 5000], [5000, 1e9]]) { const p = r => r.d >= a && r.d < b; console.log('FROM THE STAND ' + a + '..' + b + ' m: meshes ' + rows.filter(p).length + ' tris ' + sum(r => r.tris, p) + ' MB ' + MB(sum(r => r.bytes, p))); }
  if (W.FLYDIY_STRIPLOD) { const S = W.FLYDIY_STRIPLOD; console.log('STRIPLOD ' + JSON.stringify({ mode: S.mode, coarse: S.coarse, built: S.built, refused: S.refused, far: S.far, meshes: S.meshes.size })); }
  if (PAV.ROADLOD) { const R = PAV.ROADLOD; console.log('ROADLOD ' + JSON.stringify({ set: R.set.size, tris: R.tris, full: R.full, built: R.built, dist: R.dist, auto: R.auto })); }
  console.log('EDGE ' + JSON.stringify(EDGE) + ' (read on the 56-byte points, PAVMEM_Q=pav36=0: on the default 36-byte points the depth is already cut)');
  console.log('PAVMEM DONE meshes ' + rows.length + ' errors ' + P.errors.length);
  process.exit(0);
})().catch(e => { console.log('PAVMEM THREW ' + (e && e.stack || e)); process.exit(2); });

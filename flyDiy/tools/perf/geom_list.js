#!/usr/bin/env node
// geom_list.js - THE VERTEX AND INDEX BUFFERS BY OWNER AND BY ATTRIBUTE (Perf Lead, 20 Dec 2026: Retro's 826 MB of vertex buffers). gpu_names.js names a
// buffer by its call chain, and every mesh's chain is the same; this walks what the renderer holds instead: every draw of the page, and every object of the
// scenes, gives its geometry; each attribute's array counts once, with its name, its type, whether it is the same number at every vertex, and whether the
// mesh was drawn in the last frames, and whether its array was sent to the card (gpu_names.js' hook keeps the arrays a bufferData sent, until
// that buffer is deleted; an array the page kept on the CPU only counts in 'bytes' but not in 'card'). Counts only: the same on a software card (cloud). ONE VALUE's census (21 Dec): each constant and whether the
// materials it is drawn with each see one constant (three's material.defaultAttributeValues can then stand in for the attribute) or several.
//   node tools/perf/geom_list.js --out <dir> [--q 'gfx=retro&vram=3&mem=1'] [--size 640x360] [--cap 7200] [--boot 2400] [--soft]
'use strict';
const fs = require('fs'), path = require('path'), { HOOK } = require('./gpu_names.js');
const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; }, OUT = path.resolve(opt('out', 'geom_list')), SOFT = argv.includes('--soft');
const WALK = `(async () => { const R = FLIGHT_PROBE.renderer(), f0 = R.renderBufferDirect, roots = new Set(), drawn = new Set(); let on = true;
  const r0 = R.render; R.render = function (s) { if (s && s.isScene) roots.add(s); return r0.apply(this, arguments); };
  R.renderBufferDirect = function (c, s, g, m, o) { drawn.add(g); return f0.apply(this, arguments); };
  for (let i = 0; i < 40; i++) await new Promise(r => requestAnimationFrame(r)); R.render = r0; R.renderBufferDirect = f0;
  let S = FLIGHT_PROBE.model().grp; while (S.parent) S = S.parent; roots.add(S); try { const g = FLIGHT_PROBE.garage(); if (g && g.scene) roots.add(g.scene); } catch (e) {}
  const own = o => { const u = o.userData || {}, m = [].concat(o.material)[0]; if (u.censusOwner) return String(u.censusOwner); try { const a = window.PROGRAMS && PROGRAMS.ownersOf && m && PROGRAMS.ownersOf(m); if (a && a[0]) return String(a[0]); } catch (e) {} let s = '', p = o, d = 0; while (p && d++ < 4) { if (p.name) s = s ? p.name + '/' + s : p.name; p = p.parent; } return 'named ' + (s || o.type).replace(/[#_ :.-]?\\d+(?=\\/|$)/g, ''); };
  const seen = new Map(), P = R.properties, onCard = a => { try { const x = a.isInterleavedBufferAttribute ? a.data : a; return !!(R.__attrs ? R.__attrs.get(x) : true); } catch (e) { return true; } };
  const flat = a => { if (a.isInterleavedBufferAttribute || !a.array || a.count < 2) return false; const n = a.itemSize, v = a.array; if (!v.length) return false; for (let i = n; i < v.length; i++) if (v[i] !== v[i - n]) return false; return true; };
  const add = (a, name, o, g) => { const x = a.isInterleavedBufferAttribute ? a.data : a, arr = x.array; const key = x.isGLBufferAttribute && x.buffer ? x.buffer : x;   // (a GLBufferAttribute: one wrapper a mesh round ONE GL buffer - MEM_TRIAL index's shared index counted once, pl-geom-4) if (seen.has(key)) { seen.get(key).users++; return; }
    const bytes = arr ? arr.byteLength : x.count * x.itemSize * 4; let f = false; try { f = flat(a); } catch (e) {} seen.set(key, { bytes, name: name + ':' + (arr ? arr.constructor.name.replace('Array', '') : 'gone') + a.itemSize, flat: f, owner: own(o), drawn: drawn.has(g), hidden: !o.visible, users: 1, gone: !arr || !arr.length, card: !arr || !arr.length || !!(window.__GN_UP && window.__GN_UP.has(arr)) });
    // ONE VALUE's census (21 Dec, vertex saving 2: a constant per MATERIAL is what three can give a missing attribute): the value, and the materials it is drawn with
    if (f) { const k = own(o) + ' | ' + name, v = Array.from(arr.subarray(0, a.itemSize)).map(z => +z.toFixed(4)).join(','), C = ONE[k] = ONE[k] || { bytes: 0, vals: {}, mats: {} }; C.bytes += bytes; C.vals[v] = (C.vals[v] || 0) + 1;
      for (const m of [].concat(o.material)) if (m) { const M = C.mats[m.uuid] = C.mats[m.uuid] || {}; M[v] = 1; } } };
  const ONE = {};
  let meshes = 0; for (const s of roots) s.traverse(o => { const g = o.geometry; if (!g || !g.attributes) return; meshes++; for (const k in g.attributes) add(g.attributes[k], k, o, g); if (g.index) add(g.index, 'index', o, g); if (o.instanceMatrix) add(o.instanceMatrix, 'instanceMatrix', o, g); if (o.instanceColor) add(o.instanceColor, 'instanceColor', o, g); });
  const T = {}; let all = 0, dr = 0, cd = 0; for (const e of seen.values()) { all += e.bytes; if (e.drawn) dr += e.bytes; const k = e.owner; const t = T[k] = T[k] || { bytes: 0, drawn: 0, card: 0, n: 0, at: {} }; t.bytes += e.bytes; t.n++; if (e.drawn) t.drawn += e.bytes; if (e.card) { t.card += e.bytes; cd += e.bytes; } const q = e.name + (e.flat ? ' ONE VALUE' : ''); t.at[q] = (t.at[q] || 0) + e.bytes; }
  return { roots: roots.size, meshes, buffers: seen.size, bytes: all, drawnBytes: dr, cardBytes: cd, geometries: R.info.memory.geometries, owners: T, gl: window.__GN().tot,
    one: Object.fromEntries(Object.entries(ONE).map(([k, C]) => { const mats = Object.values(C.mats); return [k, { bytes: C.bytes, values: Object.keys(C.vals).length, top: Object.entries(C.vals).sort((a, b) => b[1] - a[1]).slice(0, 4), mats: mats.length, matsMixed: mats.filter(M => Object.keys(M).length > 1).length }]; })) }; })()`;
(async () => {
  fs.mkdirSync(OUT, { recursive: true }); let code = 0, rig = null;
  try {
    rig = await require('../page_rig.js').start({ cap: +opt('cap', 3000), boot: +opt('boot', 900), q: opt('q', 'gfx=retro&vram=3&mem=1'), size: opt('size', '1920x1080'), page: 'index.html', soft: SOFT, headed: !SOFT, needGpu: !SOFT, init: HOOK, name: 'geom_list' });
    await rig.fly(); await rig.frames(SOFT ? 40 : 240); const d = await rig.J(WALK); fs.writeFileSync(path.join(OUT, 'geom_stand.json'), JSON.stringify(d));
    const M = b => (b / 1e6).toFixed(1); console.log('GL says', JSON.stringify(d.gl), '| walked', d.buffers, 'buffers', M(d.bytes), 'MB, of geometries drawn just now', M(d.drawnBytes), 'MB, on the card', M(d.cardBytes || 0), 'MB;', d.meshes, 'meshes,', d.geometries, 'geometries on the card');
    for (const [k, t] of Object.entries(d.owners).sort((a, b) => b[1].bytes - a[1].bytes).slice(0, 45)) console.log(M(t.bytes).padStart(7), 'MB, drawn', M(t.drawn).padStart(6), 'card', M(t.card || 0).padStart(6), 'x' + t.n, k, '|', Object.entries(t.at).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([q, b]) => q + ' ' + M(b)).join(', '));
    // the census: per owner and attribute, the constants and whether each material sees one (a material constant can stand in) or several
    console.log('ONE VALUE - owner | attribute: MB, distinct constants (the commonest: count), materials, materials seeing more than one');
    for (const [k, C] of Object.entries(d.one || {}).sort((a, b) => b[1].bytes - a[1].bytes).slice(0, 30)) console.log('  ' + M(C.bytes).padStart(6), 'MB', k, '|', C.values, 'values (' + C.top.map(t => '[' + t[0] + '] x' + t[1]).join(' ') + '),', C.mats, 'materials,', C.matsMixed, 'mixed');
    console.log('errors', JSON.stringify(rig.errors || []).slice(0, 500));
  } catch (e) { code = 1; console.log('FAILED', e && e.stack); }
  if (rig) await rig.close(); process.exit(code);
})();

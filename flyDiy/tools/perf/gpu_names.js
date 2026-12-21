#!/usr/bin/env node
// gpu_names.js - WHAT THE PAGE HOLDS ON THE CARD, EACH PIECE BY NAME (Perf Lead, 19 Dec 2026: Retro and Laptop under 3 GB).
// The recorder's account (?recmem=1) names a piece by its owner and its call chain; a plain picture has neither. This hook, put in before the page's
// first line, names each WebGL object by what filled it: the picture FILE (an Image's or an ImageBitmap's source), 'canvas', 'bytes' or 'blocks' (a
// compressed file) - with its size, its format, its mips and the call chain of its birth. Two dumps: the shed after the boot, and the stand in the world.
// Counts and bytes only, never milliseconds: the same on a software card, so it runs on a cloud worker (page_rig's soft: true).
//   node tools/perf/gpu_names.js --out <dir> [--q 'gfx=retro&vram=3'] [--size 1920x1080] [--cap 3000] [--soft] [--page index.html]
// Writes <dir>/names_shed.json and names_stand.json: { tot: { texture, buffer, target }, rows: [[count, bytes, label], ...] }, the largest first.
'use strict';
const fs = require('fs'), path = require('path');
const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const OUT = path.resolve(opt('out', 'gpu_names')), SOFT = argv.includes('--soft');
const HOOK = `(() => {
  if (window.__GN || typeof WebGL2RenderingContext === 'undefined') return;
  const P = WebGL2RenderingContext.prototype, G = WebGL2RenderingContext, recs = new Map(), O = {};
  const orig = n => O[n] || (O[n] = P[n]);
  const bpp = f => ({ [G.RGBA8]: 4, [G.SRGB8_ALPHA8]: 4, [G.RGB8]: 4, [G.SRGB8]: 4, [G.R8]: 1, [G.RG8]: 2, [G.RGBA16F]: 8, [G.RGBA32F]: 16, [G.R32F]: 4, [G.RG32F]: 8, [G.R16F]: 2, [G.RG16F]: 4, [G.R11F_G11F_B10F]: 4, [G.RGB9_E5]: 4,
    [G.DEPTH_COMPONENT16]: 2, [G.DEPTH_COMPONENT24]: 4, [G.DEPTH_COMPONENT32F]: 4, [G.DEPTH24_STENCIL8]: 4, [G.DEPTH32F_STENCIL8]: 8, [G.RGBA32UI]: 16, [G.RGBA16UI]: 8, [G.R32UI]: 4, [G.RED]: 1, [G.RG]: 2 })[f] || 4;
  const bc = f => f >= 0x83F0 && f <= 0x83F3 ? (f < 0x83F2 ? 0.5 : 1) : f >= 0x8C4C && f <= 0x8C4F ? (f < 0x8C4E ? 0.5 : 1) : f >= 0x8E8C && f <= 0x8E8F ? 1 : f >= 0x9274 && f <= 0x9279 ? (f < 0x9278 ? 0.5 : 1) : f >= 0x93B0 && f <= 0x93DD ? 1 : 0;
  const chain = () => { const l = (new Error().stack || '').split('\\n').slice(3).map(s => (/at (?:async )?([^ (]+) ?\\(/.exec(s) || [])[1] || '?'); return l.filter(s => !/^(gl\\.|\\?)/.test(s)).slice(0, 14).join(' < '); };
  const nameOf = src => { if (!src) return null; if (src.byteLength !== undefined) return 'bytes'; const n = src.constructor && src.constructor.name; if (src.currentSrc || src.src) return String(src.currentSrc || src.src).replace(/^.*\\/media\\//, '').slice(0, 120); if (src.__gn) return src.__gn; return n === 'HTMLCanvasElement' || n === 'OffscreenCanvas' ? 'canvas' : n || 'bytes'; };
  if (window.createImageBitmap) { const cib = window.createImageBitmap; window.createImageBitmap = function (s) { const n = nameOf(s); return cib.apply(this, arguments).then(b => { try { b.__gn = 'bitmap of ' + n; } catch (e) {} return b; }); }; }
  let unit = 0; const units = []; const bufs = {}; let rb = null;
  const cur = t => { const k = t >= 0x8515 && t <= 0x851A ? 0x8513 : t; return (units[unit] || {})[k]; };
  const rec = (o, kind) => { let r = recs.get(o); if (!r) { r = { kind, w: 0, h: 0, d: 1, f: 0, lv: new Map(), n: null, by: chain(), cube: false, s: 1 }; recs.set(o, r); } return r; };
  // the arrays sent to the card as a buffer's data and not deleted since (geom_list.js: a walked array on the card, or in the page's memory only)
  const UP = window.__GN_UP = new WeakSet(), UPB = new WeakMap();
  const wrap = (n, f) => { const o = orig(n); if (!o) return; P[n] = function () { try { f(arguments); } catch (e) { window.__GNE = String(e && e.stack); } return o.apply(this, arguments); }; };
  wrap('activeTexture', a => { unit = a[0] - G.TEXTURE0; });
  wrap('bindTexture', a => { (units[unit] || (units[unit] = {}))[a[0]] = a[1]; });
  wrap('bindBuffer', a => { bufs[a[0]] = a[1]; });
  wrap('bindRenderbuffer', a => { rb = a[1]; });
  wrap('texStorage2D', a => { const o = cur(a[0]); if (!o) return; const r = rec(o, 'texture'); r.f = a[2]; r.w = a[3]; r.h = a[4]; r.cube = a[0] === 0x8513; r.lv.clear(); for (let l = 0; l < a[1]; l++) { const w = Math.max(1, a[3] >> l), h = Math.max(1, a[4] >> l), c = bc(a[2]); r.lv.set(l, (c ? Math.ceil(w / 4) * Math.ceil(h / 4) * 16 * c : w * h * bpp(a[2])) * (r.cube ? 6 : 1)); } });
  wrap('texStorage3D', a => { const o = cur(a[0]); if (!o) return; const r = rec(o, 'texture'); r.f = a[2]; r.w = a[3]; r.h = a[4]; r.d = a[5]; r.lv.clear(); for (let l = 0; l < a[1]; l++) { const w = Math.max(1, a[3] >> l), h = Math.max(1, a[4] >> l), d = a[0] === G.TEXTURE_3D ? Math.max(1, a[5] >> l) : a[5], c = bc(a[2]); r.lv.set(l, (c ? Math.ceil(w / 4) * Math.ceil(h / 4) * 16 * c : w * h * bpp(a[2])) * d); } });
  wrap('texImage2D', a => { const o = cur(a[0]); if (!o) return; const r = rec(o, 'texture'), src = a.length >= 9 ? a[8] : a[5], w = a.length >= 9 ? a[3] : (src && (src.naturalWidth || src.videoWidth || src.width)) || 0, h = a.length >= 9 ? a[4] : (src && (src.naturalHeight || src.videoHeight || src.height)) || 0;
    if (a[1] === 0) { r.w = w; r.h = h; } r.f = a[2]; r.lv.set(a[0] + ':' + a[1], w * h * bpp(a[2])); if (src) r.n = r.n || nameOf(src); });
  wrap('texSubImage2D', a => { const o = cur(a[0]); if (!o) return; const r = rec(o, 'texture'), src = a.length >= 9 ? a[8] : a[6]; if (src && (!r.n || r.n === 'bytes')) r.n = nameOf(src); });
  wrap('texSubImage3D', a => { const o = cur(a[0]); if (!o) return; const r = rec(o, 'texture'), src = a[10]; if (src && !r.n) r.n = nameOf(src); });
  wrap('compressedTexSubImage2D', a => { const o = cur(a[0]); if (o) rec(o, 'texture').n = 'blocks'; });
  wrap('compressedTexSubImage3D', a => { const o = cur(a[0]); if (o) rec(o, 'texture').n = 'blocks'; });
  wrap('compressedTexImage2D', a => { const o = cur(a[0]); if (!o) return; const r = rec(o, 'texture'); if (a[1] === 0) { r.w = a[3]; r.h = a[4]; } r.f = a[2]; r.n = 'blocks'; r.lv.set(a[0] + ':' + a[1], a[6] ? a[6].byteLength : 0); });
  wrap('generateMipmap', a => { const o = cur(a[0]); if (!o) return; const r = rec(o, 'texture'); if (r.lv.size > 1 && !r.cube) return; const b0 = [...r.lv.values()].reduce((x, y) => x + y, 0); if (!r.mip) { r.mip = true; r.lv.set('mips', b0 / 3); } });
  wrap('bufferData', a => { const o = bufs[a[0]]; if (!o) return; const r = rec(o, 'buffer'); r.f = a[0] === G.ELEMENT_ARRAY_BUFFER ? 'index' : a[0] === G.ARRAY_BUFFER ? 'vertex' : 'other'; if (a[1] && a[1].buffer) { UP.add(a[1]); UPB.set(o, a[1]); } r.lv.set(0, typeof a[1] === 'number' ? a[1] : a[1] ? a[1].byteLength : 0); });
  wrap('renderbufferStorageMultisample', a => { if (!rb) return; const r = rec(rb, 'target'); r.f = a[2]; r.w = a[3]; r.h = a[4]; r.s = a[1] || 1; r.lv.set(0, a[3] * a[4] * bpp(a[2]) * r.s); });
  wrap('renderbufferStorage', a => { if (!rb) return; const r = rec(rb, 'target'); r.f = a[1]; r.w = a[2]; r.h = a[3]; r.lv.set(0, a[2] * a[3] * bpp(a[1])); });
  wrap('framebufferTexture2D', a => { if (a[3] && recs.has(a[3])) recs.get(a[3]).kind = 'target'; });
  wrap('framebufferTextureLayer', a => { if (a[2] && recs.has(a[2])) recs.get(a[2]).kind = 'target'; });
  for (const n of ['deleteTexture', 'deleteBuffer', 'deleteRenderbuffer']) wrap(n, a => { if (a[0]) { recs.delete(a[0]); const x = UPB.get(a[0]); if (x) UP.delete(x); } });
  window.__GN = () => { const g = new Map(), tot = {}; for (const r of recs.values()) { let b = 0; for (const v of r.lv.values()) b += v; if (!b) continue; tot[r.kind] = (tot[r.kind] || 0) + b;
    const k = [r.kind, r.w + 'x' + r.h + (r.d > 1 ? 'x' + r.d : '') + (r.s > 1 ? ' s' + r.s : '') + (r.cube ? ' cube' : ''), typeof r.f === 'number' ? '0x' + r.f.toString(16) : r.f, r.n || '-', r.by].join('|'); const e = g.get(k) || [0, 0, k]; e[0]++; e[1] += b; g.set(k, e); }
    for (const k in tot) tot[k] = Math.round(tot[k]); return { tot, err: window.__GNE || null, rows: [...g.values()].map(e => [e[0], Math.round(e[1]), e[2]]).sort((a, b) => b[1] - a[1]) }; };
})();`;
if (require.main !== module) { module.exports = { HOOK }; return; }
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const rig = await require('../page_rig.js').start({ cap: +opt('cap', 3000), boot: +opt('boot', 1800), q: opt('q', 'gfx=retro&vram=3'), size: opt('size', '1920x1080'), page: opt('page', 'index.html'),
    soft: SOFT, needGpu: !SOFT, init: HOOK, name: 'gpu_names' });
  const dump = async n => { const d = await rig.J('Object.assign(window.__GN(), { gfx: window.GFX && GFX.get ? GFX.get() : null, budget: window.GFX && GFX.budget ? GFX.budget() : null })');
    fs.writeFileSync(path.join(OUT, 'names_' + n + '.json'), JSON.stringify(d)); console.log(n, 'MB', JSON.stringify(Object.fromEntries(Object.entries(d.tot).map(e => [e[0], Math.round(e[1] / 1e6)]))), 'rows', d.rows.length, d.err || '');
    for (const r of d.rows.slice(0, 45)) console.log('  ' + (r[1] / 1e6).toFixed(1).padStart(6) + ' MB x' + r[0] + ' ' + r[2].slice(0, 230)); };
  let code = 0;
  try { await dump('shed'); await rig.fly(); await rig.frames(60); await dump('stand'); }
  catch (e) { code = 1; console.log('gpu_names: ' + (e && e.stack)); try { console.log(await rig.why()); await dump('where_it_stopped'); } catch (x) {} }
  await rig.close(); process.exit(code);
})();

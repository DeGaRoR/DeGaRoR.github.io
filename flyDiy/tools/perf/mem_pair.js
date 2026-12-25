#!/usr/bin/env node
// mem_pair.js - THE MEMORY TRIALS, OFF AND ON (PERF-MEM, 19 Dec 2026): the page opened twice, with ?mem=0 and with ?mem=1 (Laptop and Retro take the savings by themselves since 20 Dec). Each side: what the page
// holds on the card by name (gpu_names.js' hook) in the shed and at the stand, the trials' own counters, and the same still frames: the shed, HOME's
// strip from the stand, five plots of the town, a forest's edge, rocks, the strip on the approach, and a far strip. Bytes and pictures, no milliseconds.
//   node tools/perf/mem_pair.js --out <dir> [--q 'gfx=retro&vram=3'] [--mem 1] [--size 1920x1080] [--only a|b|a2] [--cap 1500] [--soft]
//        [--qb 'pav36=1']  (side b's own flag, in place of --mem)  [--strips w15,w3]  (three more frames at each)
//        [--time]  (card only: the 30 lock off, 8 s at five places, the flight log saved: read_home.js reads the windows)  [--until HH:MM]  (no page is begun that could not end)
//        [--close galv_diff,rocks_cliff,...]  (a close-up of the nearest surfaces wearing each picture, two a name; the first side's places are the other's: close.json)
//        [--noplaces]  (the close-ups alone)
//        [--ends]  (four frames at HOME's two strip ends: end1/end2 from 40 m out on the line, end1_side/end2_side from beside the edge - where a cut skirt would show)
//        [--looks '[{"n":"x","ex":..,"ez":..,"up":..,"tx":..,"tz":..,"tup":..}]']  (more frames, world metres, or {"n","e":[x,y,z,yaw,pitch]})  [--pick stand,low,final,end1]  (only these places)
// --only a,a2,b: a2 is side a once more - what two loads of the SAME page differ by, so what a difference of b has to pass
// Then: python -I tools/perf/still_diff.py <dir>/shots   (a = off, b = on)
'use strict';
const fs = require('fs'), path = require('path'), { HOOK } = require('./gpu_names.js');
const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const OUT = path.resolve(opt('out', 'mem_pair')), SOFT = argv.includes('--soft'), TIME = argv.includes('--time'), SH = path.join(OUT, 'shots'), ONLY = opt('only', 'a,b').split(',');
fs.mkdirSync(SH, { recursive: true });
const POSES = `(() => {
  const w = FLIGHT_PROBE.world(), O = w.premises.overlay, A = w.aerodromes.find(a => a.id === 'HOME') || w.aerodromes[0], g = FLIGHT_PROBE.sim().cgPos(), out = [];
  const H = (x, z) => { let h = w.terrainH(x, z); try { const s = w.waterH(x, z); if (Number.isFinite(s)) h = Math.max(h, s); } catch (e) {} return h; };
  const look = (n, ex, ez, up, tx, tz, tup) => { const ey = H(ex, ez) + up, dx = tx - ex, dz = tz - ez; out.push({ n, e: [ex, ey, ez, Math.atan2(dx, -dz), Math.atan2(H(tx, tz) + tup - ey, Math.hypot(dx, dz))] }); };
  const c = Math.cos(A.hdg), s = Math.sin(A.hdg);
  look('stand', g[0] - 14, g[2] - 6, 3, g[0] + 40, g[2] + 20, 0);
  const P = O.records.plots.filter(p => p.poly && p.poly.length > 2).map(p => { const m = p.poly.reduce((a, q) => [a[0] + q[0] / p.poly.length, a[1] + q[1] / p.poly.length], [0, 0]), W = O.frame.toWorld(m[0], m[1]); return { id: p.id, x: W[0], z: W[1], d: Math.hypot(W[0] - g[0], W[1] - g[2]) }; }).sort((a, b) => a.d - b.d || (a.id < b.id ? -1 : 1));
  for (const [i, k] of [0, 3, 12, 40, 90].entries()) { const p = P[Math.min(k, P.length - 1)]; if (p) look('plot' + i, p.x + 17, p.z + 12, 2.2, p.x, p.z, 2.5); }
  const T = (x, z) => { try { return window.TREE_FILL && TREE_FILL.at ? TREE_FILL.at(x, z) : null; } catch (e) { return null; } };
  const find = t => { for (let r = 200; r < 5000; r += 20) for (let k = 0; k < 64; k++) { const a = k / 32 * Math.PI, x = A.x + Math.cos(a) * r, z = A.z + Math.sin(a) * r, u = T(x, z); if (u && t(u, x, z)) return [x, z]; } return null; };
  const F = find(u => (u.code === 8 || u.code === 13) && u.slopeDeg < 12), S = find(u => u.code === 11 || u.code === 4);
  if (F) look('forest', F[0] - 10, F[1], 1.7, F[0], F[1], 2);
  if (S) look('shore', S[0] - 15, S[1], 1.7, S[0], S[1], 0);
  const L = A.len / 2; look('final', A.x - c * (L + 500), A.z - s * (L + 500), 60, A.x - c * L, A.z - s * L, 0);
  look('low', A.x - c * (L - 60), A.z - s * (L - 60), 2, A.x + c * 50, A.z + s * 50, 0);
  look('pass', A.x - c * 100 + s * 250, A.z - s * 100 - c * 250, 90, A.x, A.z, 0);
  if (${argv.includes('--ends')}) for (const [k, sg] of [[1, -1], [2, 1]]) { const ex = A.x + sg * c * L, ez = A.z + sg * s * L, ox = -s * (A.wid / 2 + 8), oz = c * (A.wid / 2 + 8);
    look('end' + k, ex + sg * c * 40, ez + sg * s * 40, 2.5, ex, ez, 0); look('end' + k + '_side', ex + ox - sg * c * 10, ez + oz - sg * s * 10, 1.8, ex + sg * c * 20, ez + sg * s * 20, -1); }
  for (const q of ${JSON.stringify(JSON.parse(opt('looks', '[]')))}) if (q.e) out.push(q); else look(q.n, q.ex, q.ez, q.up, q.tx, q.tz, q.tup || 0);
  for (const id of ${JSON.stringify(opt('strips', '').split(',').filter(Boolean))}) { const B = w.aerodromes.find(a => a.id === id); if (!B) { out.push({ n: id, miss: 1 }); continue; } const bc = Math.cos(B.hdg), bs = Math.sin(B.hdg), M = B.len / 2;
    look(id + '_low', B.x - bc * (M - 40), B.z - bs * (M - 40), 2, B.x + bc * 50, B.z + bs * 50, 0); look(id + '_final', B.x - bc * (M + 400), B.z - bs * (M + 400), 45, B.x - bc * M, B.z - bs * M, 0);
    look(id + '_edge', B.x - bs * (B.wid / 2 + 6), B.z + bc * (B.wid / 2 + 6), 1.8, B.x + bc * 15, B.z + bs * 15, 0); }
  return out; })()`;
// the close-ups: every mesh whose material wears a picture of that name, its nearest instance (or its largest triangle there), the eye 1.5 to 6 m off it
const CLOSE = names => `(() => {
  const w = FLIGHT_PROBE.world(), g = FLIGHT_PROBE.sim().cgPos(), out = [], found = {}; let S = FLIGHT_PROBE.model().grp; while (S.parent) S = S.parent; S.updateMatrixWorld(true);
  const src = t => { try { const i = window.TEX_IMAGE ? TEX_IMAGE(t) : t.image; return i && (i.currentSrc || i.src) || ''; } catch (e) { return ''; } };
  const wears = m => { const r = new Set(); const add = t => { if (t && t.isTexture) { const u = src(t); if (u) r.add(u); } }; for (const k in m) add(m[k]); for (const U of [m.uniforms, m.userData && m.userData.uniforms, m.userData && m.userData.shader && m.userData.shader.uniforms]) if (U) for (const k in U) add(U[k] && U[k].value); return [...r].join(' '); };
  const shown = o => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; }, V = THREE.Vector3;
  const H = (x, z) => { let h = w.terrainH(x, z); try { const q = w.waterH(x, z); if (Number.isFinite(q)) h = Math.max(h, q); } catch (e) {} return h; };
  const L = ${JSON.stringify(names)}, hits = Object.fromEntries(L.map(n => [n, []]));
  S.traverse(o => { if (!o.isMesh || !o.geometry) return; const ms = Array.isArray(o.material) ? o.material : [o.material];
    ms.forEach((m, mi) => { if (!m) return; const u = m.__wears !== undefined ? m.__wears : (m.__wears = wears(m)); if (!u) return; for (const n of L) { if (u.indexOf(n) < 0) continue; found[n] = (found[n] || 0) + 1; const G = o.geometry;
      try { if (o.isInstancedMesh) { if (!G.boundingSphere) G.computeBoundingSphere(); const c = G.boundingSphere, M = new THREE.Matrix4(), p = new V(); if (!(c.radius > 0.05)) return;
          for (let i = 0; i < Math.min(o.count, 4000); i++) { o.getMatrixAt(i, M); M.premultiply(o.matrixWorld); p.copy(c.center).applyMatrix4(M); const r = c.radius * M.getMaxScaleOnAxis(), d = Math.hypot(p.x - g[0], p.z - g[2]); if (r > 0.15 && d < 4000) hits[n].push({ d, p: [p.x, p.y, p.z], r, o: o.name || o.type, s: shown(o) }); } }
        else { const P = G.attributes.position; if (!P || !P.array || !P.array.length) return; const I = G.index && G.index.array && G.index.array.length ? G.index.array : null, N = I ? I.length : P.count; let gr = G.groups && G.groups.length && Array.isArray(o.material) ? G.groups.filter(q => q.materialIndex === mi) : [{ start: 0, count: N }];
          const a = new V(), b = new V(), c = new V(), e = new V(), f = new V(); let best = null, k = 0; for (const q of gr) for (let i = q.start; i + 2 < Math.min(N, q.start + q.count) && k < 60000; i += 3, k++) { a.fromBufferAttribute(P, I ? I[i] : i).applyMatrix4(o.matrixWorld); b.fromBufferAttribute(P, I ? I[i + 1] : i + 1).applyMatrix4(o.matrixWorld); c.fromBufferAttribute(P, I ? I[i + 2] : i + 2).applyMatrix4(o.matrixWorld);
            e.subVectors(b, a).cross(f.subVectors(c, a)); const A = e.length() / 2; if (A > 0.01 && (!best || A > best.A)) { e.normalize(); best = { A, p: [(a.x + b.x + c.x) / 3, (a.y + b.y + c.y) / 3, (a.z + b.z + c.z) / 3], n: [e.x, e.y, e.z] }; } }
          if (best) { const d = Math.hypot(best.p[0] - g[0], best.p[2] - g[2]); if (d < 4000) hits[n].push({ d, p: best.p, n: best.n, r: Math.min(4, Math.sqrt(best.A)), o: o.name || o.type, s: shown(o) }); } } } catch (e) {} } }); });
  for (const n of L) { const h = hits[n].sort((a, b) => (b.s - a.s) || a.d - b.d), pick = []; for (const q of h) { if (pick.length >= 2) break; if (pick.some(z => Math.hypot(z.p[0] - q.p[0], z.p[2] - q.p[2]) < 8)) continue; pick.push(q); }
    pick.forEach((q, i) => { let nx = q.n ? q.n[0] : g[0] - q.p[0], nz = q.n ? q.n[2] : g[2] - q.p[2]; const l = Math.hypot(nx, nz); if (l < 0.2) { nx = 0.7; nz = 0.7; } else { nx /= l; nz /= l; } const D = Math.max(1.5, Math.min(6, q.r * 1.6)), x = q.p[0] + nx * D, z = q.p[2] + nz * D, y = Math.max(H(x, z) + 0.6, q.p[1] + 0.3), dx = q.p[0] - x, dz = q.p[2] - z;
      out.push({ n: 'close_' + n.replace(/_(diff|base).*/, '') + i, on: q.o, d: Math.round(q.d), e: [x, y, z, Math.atan2(dx, -dz), Math.atan2(q.p[1] - y, Math.hypot(dx, dz))] }); }); }
  return { found, out }; })()`;
const ST = "({ tex: window.KTX2 && KTX2.mem || null, ktx2: window.KTX2 ? KTX2.stats() : null, slots: window.FLYDIY_FARSLOTS || null, near: (() => { try { let S = FLIGHT_PROBE.model().grp, p = null; while (S.parent) S = S.parent; S.traverse(o => { if (!p && o.name === 'premises:patch' && !o.isLOD && !o.isMesh) p = o; }); if (!p) return null; let a = 0, m = 0; for (const l of p.children) { const N = l.userData.near; if (N) { a++; if (N.g) m++; } } return { blocks: a, made: m }; } catch (e) { return String(e); } })() })";
(async () => {
  let code = 0; const END = opt('until') ? (() => { const [h, m] = opt('until').split(':').map(Number), d = new Date(); d.setHours(h, m, 0, 0); if (+d < Date.now() - 60000) d.setDate(d.getDate() + 1); return +d; })() : Infinity;
  for (const side of ONLY) {
    const q = opt('q', 'gfx=retro&vram=3') + (TIME ? '&pace=1' : '') + (side[0] === 'b' ? '&' + opt('qb', 'mem=' + opt('mem', '1')) : '&' + opt('qa', opt('qb') ? 'x=0' : 'mem=0')), t0 = Date.now();
    let rig = null; const left = (END - Date.now()) / 1000; if (left < +opt('need', 400)) { console.log(side, 'NOT BEGUN:', Math.round(left), 's left'); code = 2; break; }
    if (fs.existsSync(path.join(OUT, side + '_after_tour.json')) && argv.includes('--resume')) { console.log(side, 'done already'); continue; }
    try {
      rig = await require('../page_rig.js').start({ cap: Math.min(+opt('cap', 1500), Math.round(left)), headed: !SOFT, boot: +opt('boot', 900), q, size: opt('size', '1920x1080'), page: 'index.html', soft: SOFT, needGpu: !SOFT, init: HOOK, name: 'mem_pair_' + side });
      const dump = async n => { const d = await rig.J('Object.assign(window.__GN(), { trials: ' + ST + ' })'); fs.writeFileSync(path.join(OUT, side + '_' + n + '.json'), JSON.stringify(d));
        const M = Object.fromEntries(Object.entries(d.tot).map(e => [e[0], Math.round(e[1] / 1e6)])); console.log(side, n, 'MB', JSON.stringify(M), 'all', Object.values(M).reduce((a, b) => a + b, 0), 'trials', JSON.stringify(d.trials).slice(0, 1500)); };
      // the whole forest round the eye, before a frame is taken: past 3 km the game grows it a little a frame, so two loads differ by how long they ran
      const grown = async e => { let r = null; for (let k = 0; k < 300; k++) { r = await rig.J('(() => { if (!window.TREE_FILL || !TREE_FILL.prewarm) return { still: true, none: true }; const r = TREE_FILL.prewarm([' + e.slice(0, 3).join(',') + '], { budgetMs: 400 }); return { still: !r.busy && r.trees !== "pending", base: r.base, fill: r.fill, queued: r.queued, trees: r.trees }; })()'); if (r.still) break; await rig.frames(1); } return r; };
      const shot = async n => { const p = await rig.grab(); fs.writeFileSync(path.join(SH, side + '_x_' + n + '.png'), p); };
      await rig.frames(60); await dump('shed'); try { await shot('shed'); } catch (e) { console.log(side, 'shed', String(e).slice(0, 160)); }
      await rig.fly(); await rig.frames(120); await rig.pause();
      await rig.ev("(() => { try { DAY_CLOCK.preset('afternoon'); DAY_CLOCK.rate(0); } catch (e) {} return 1; })()"); await rig.frames(60); if (TIME) console.log(side, 'pace', JSON.stringify(await rig.J("(() => { const C = window.FLYDIY_PACE; if (C.steady) C.steady(false); C.set('off'); const s = C.state(); return { mode: s.mode, legacy: s.legacy }; })()"))); await dump('stand');
      const CN = opt('close', '').split(',').filter(Boolean), CF = path.join(OUT, 'close.json'); let near = [];
      if (CN.length) { if (fs.existsSync(CF)) near = JSON.parse(fs.readFileSync(CF)); else { const c = await rig.J(CLOSE(CN)); console.log(side, 'close-ups', JSON.stringify(c).slice(0, 2500)); near = c.out; fs.writeFileSync(CF, JSON.stringify(near)); } }
      for (const p of (argv.includes('--noplaces') ? [] : (await rig.J(POSES)).filter(p => !opt('pick') || opt('pick').split(',').includes(p.n))).concat(near)) { if (p.miss) { console.log(side, p.n, 'NO SUCH STRIP'); continue; } try { await rig.eye(...p.e); await rig.frames(30); const g = await grown(p.e); if (!g.still) console.log(side, p.n, 'THE FOREST IS NOT FINISHED', JSON.stringify(g)); await rig.frames(60); await new Promise(r => setTimeout(r, 1500)); await shot(p.n);
        if (TIME && /^(stand|plot1|final|low|forest)$/.test(p.n)) { const E = ph => rig.J("(() => { FLIGHT_REC.event('absweep', null, JSON.stringify({ phase: '" + ph + "', cond: '" + side + ' | ' + p.n + "' })); return 1; })()"); await rig.frames(30); await E('start'); await new Promise(r => setTimeout(r, 8000)); await E('end'); } } catch (e) { console.log(side, p.n, String(e).slice(0, 160)); if (e.stop) throw e; } }
      await dump('after_tour');
      if (TIME) fs.writeFileSync(path.join(OUT, side + '.flightlog.json'), (await rig.J("(FLIGHT_REC.rec && typeof FLIGHT_REC.rec.logParts === 'function' ? FLIGHT_REC.rec.logParts().join('') : '')")) || '');
      console.log(side, 'errors', JSON.stringify(rig.errors || []).slice(0, 800), ((Date.now() - t0) / 1000).toFixed(0) + ' s');
    } catch (e) { code = 1; console.log(side, 'FAILED', e && e.stack); }
    if (rig) await rig.close();
  }
  process.exit(code);
})();

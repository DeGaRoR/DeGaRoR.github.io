#!/usr/bin/env node
// mem_pair.js - THE MEMORY TRIALS, OFF AND ON (PERF-MEM, 19 Dec 2026): the page opened twice, without and with a ?mem= trial. Each side: what the page
// holds on the card by name (gpu_names.js' hook) in the shed and at the stand, the trials' own counters, and the same still frames: the shed, HOME's
// strip from the stand, five plots of the town, a forest's edge, rocks, the strip on the approach, and a far strip. Bytes and pictures, no milliseconds.
//   node tools/perf/mem_pair.js --out <dir> [--q 'gfx=retro&vram=3'] [--mem 1] [--size 1920x1080] [--only a|b|a2] [--cap 1500] [--soft]
//        [--qb 'pav36=1']  (side b's own flag, in place of --mem)  [--strips w15,w3]  (three more frames at each)
// --only a,a2,b: a2 is side a once more - what two loads of the SAME page differ by, so what a difference of b has to pass
// Then: python -I tools/perf/still_diff.py <dir>/shots   (a = off, b = on)
'use strict';
const fs = require('fs'), path = require('path'), { HOOK } = require('./gpu_names.js');
const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const OUT = path.resolve(opt('out', 'mem_pair')), SOFT = argv.includes('--soft'), SH = path.join(OUT, 'shots'), ONLY = opt('only', 'a,b').split(',');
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
  for (const id of ${JSON.stringify(opt('strips', '').split(',').filter(Boolean))}) { const B = w.aerodromes.find(a => a.id === id); if (!B) { out.push({ n: id, miss: 1 }); continue; } const bc = Math.cos(B.hdg), bs = Math.sin(B.hdg), M = B.len / 2;
    look(id + '_low', B.x - bc * (M - 40), B.z - bs * (M - 40), 2, B.x + bc * 50, B.z + bs * 50, 0); look(id + '_final', B.x - bc * (M + 400), B.z - bs * (M + 400), 45, B.x - bc * M, B.z - bs * M, 0);
    look(id + '_edge', B.x - bs * (B.wid / 2 + 6), B.z + bc * (B.wid / 2 + 6), 1.8, B.x + bc * 15, B.z + bs * 15, 0); }
  return out; })()`;
const ST = "({ tex: window.KTX2 && KTX2.mem || null, ktx2: window.KTX2 ? KTX2.stats() : null, slots: window.FLYDIY_FARSLOTS || null, near: (() => { try { let S = FLIGHT_PROBE.model().grp, p = null; while (S.parent) S = S.parent; S.traverse(o => { if (!p && o.name === 'premises:patch' && !o.isLOD && !o.isMesh) p = o; }); if (!p) return null; let a = 0, m = 0; for (const l of p.children) { const N = l.userData.near; if (N) { a++; if (N.g) m++; } } return { blocks: a, made: m }; } catch (e) { return String(e); } })() })";
(async () => {
  let code = 0;
  for (const side of ONLY) {
    const q = opt('q', 'gfx=retro&vram=3') + (side === 'b' ? '&' + opt('qb', 'mem=' + opt('mem', '1')) : ''), t0 = Date.now();
    let rig = null;
    try {
      rig = await require('../page_rig.js').start({ cap: +opt('cap', 1500), boot: +opt('boot', 900), q, size: opt('size', '1920x1080'), page: 'index.html', soft: SOFT, needGpu: !SOFT, init: HOOK, name: 'mem_pair_' + side });
      const dump = async n => { const d = await rig.J('Object.assign(window.__GN(), { trials: ' + ST + ' })'); fs.writeFileSync(path.join(OUT, side + '_' + n + '.json'), JSON.stringify(d));
        const M = Object.fromEntries(Object.entries(d.tot).map(e => [e[0], Math.round(e[1] / 1e6)])); console.log(side, n, 'MB', JSON.stringify(M), 'all', Object.values(M).reduce((a, b) => a + b, 0), 'trials', JSON.stringify(d.trials).slice(0, 1500)); };
      // the whole forest round the eye, before a frame is taken: past 3 km the game grows it a little a frame, so two loads differ by how long they ran
      const grown = async e => { let r = null; for (let k = 0; k < 300; k++) { r = await rig.J('(() => { if (!window.TREE_FILL || !TREE_FILL.prewarm) return { still: true, none: true }; const r = TREE_FILL.prewarm([' + e.slice(0, 3).join(',') + '], { budgetMs: 400 }); return { still: !r.busy && r.trees !== "pending", base: r.base, fill: r.fill, queued: r.queued, trees: r.trees }; })()'); if (r.still) break; await rig.frames(1); } return r; };
      const shot = async n => { const p = await rig.grab(); fs.writeFileSync(path.join(SH, side + '_x_' + n + '.png'), p); };
      await rig.frames(60); await dump('shed'); try { await shot('shed'); } catch (e) { console.log(side, 'shed', String(e).slice(0, 160)); }
      await rig.fly(); await rig.frames(120); await rig.pause();
      await rig.ev("(() => { try { DAY_CLOCK.preset('afternoon'); DAY_CLOCK.rate(0); } catch (e) {} return 1; })()"); await rig.frames(60); await dump('stand');
      for (const p of await rig.J(POSES)) { if (p.miss) { console.log(side, p.n, 'NO SUCH STRIP'); continue; } try { await rig.eye(...p.e); await rig.frames(30); const g = await grown(p.e); if (!g.still) console.log(side, p.n, 'THE FOREST IS NOT FINISHED', JSON.stringify(g)); await rig.frames(60); await new Promise(r => setTimeout(r, 1500)); await shot(p.n); } catch (e) { console.log(side, p.n, String(e).slice(0, 160)); if (e.stop) throw e; } }
      await dump('after_tour');
      console.log(side, 'errors', JSON.stringify(rig.errors || []).slice(0, 800), ((Date.now() - t0) / 1000).toFixed(0) + ' s');
    } catch (e) { code = 1; console.log(side, 'FAILED', e && e.stack); }
    if (rig) await rig.close();
  }
  process.exit(code);
})();

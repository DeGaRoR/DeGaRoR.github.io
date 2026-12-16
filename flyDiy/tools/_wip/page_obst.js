// TRIAGE (never land): the world's contact shapes as the page stands them at HOME after the roll-out: how many, of what cell, how many bytes
const { openPage } = require('../_page_node.js');
(async () => {
  const P = await openPage({ quiet: true, storage: {}, query: 'simw=0' }), W = P.win, $ = i => W.document.getElementById(i);
  // each raster the page makes: its cell, its ms, and what the player sees then (a loading screen, or the frame)
  const LOG = []; let frame = 0, hooked = false; P.onFrame(ph => { if (ph === 'end') frame++; });
  const hook = () => { if (hooked) return true; let O = null; try { O = require('vm').runInContext('OBSTACLES', P.ctx); } catch (e) { return false; } const r0 = O.rasterise; O.rasterise = function (p, i, c, o) { const a = performance.now(), s = r0.call(this, p, i, c, o); LOG.push([c, performance.now() - a, W.BOOT && W.BOOT.state === 'gone' ? 'SEEN' : 'loading', frame]); return s; }; return hooked = O.rasterise !== r0; };
  await P.until(() => hook() || (W.BOOT && W.BOOT.state === 'gone'), 900000); console.log('raster hooked', hooked);
  await P.until(() => W.BOOT && W.BOOT.state === 'gone', 900000); await P.frames(120);
  $('bGo').click(); await P.until(() => { const T = W.FLYDIY_TRIPS, t = T && T[T.length - 1]; return !!(t && t.kind === 'rollout' && t.done && W.BOOT.state === 'gone'); }, 900000);
  const R = W.FLIGHT_PROBE.renderer(); R.render = function () {}; if (R.shadowMap) R.shadowMap.render = function () {};
  await P.frames(900);
  const by = {}, seen = new Set(); for (const r of W.FLIGHT_PROBE.world().obstacles.list()) { const S = r.shape, k = (r.tag || '?') + ' cell ' + S.cell, b = by[k] || (by[k] = { n: 0, shapes: 0, KB: 0 }); b.n++; if (seen.has(S)) continue; seen.add(S); b.shapes++; if (!S.pieces) b.KB += S.nx * S.nz * 12 / 1024; }
  for (const k of Object.keys(by).sort()) console.log(k, 'placed', by[k].n, 'shapes', by[k].shapes, 'KB', by[k].KB.toFixed(0));
  for (const c of [0.07, 0.5, 1]) for (const s of ['loading', 'SEEN']) { const a = LOG.filter(l => l[0] === c && l[2] === s).map(l => l[1]).sort((x, y) => x - y), fr = {}; for (const l of LOG) if (l[0] === c && l[2] === s) fr[l[3]] = (fr[l[3]] || 0) + l[1]; if (a.length) console.log('raster cell', c, s, 'n', a.length, 'ms total', a.reduce((x, y) => x + y, 0).toFixed(0), 'median', a[a.length >> 1].toFixed(1), 'max', a[a.length - 1].toFixed(1), 'worst frame', Math.max(...Object.values(fr)).toFixed(0)); }
  console.log('total', W.FLIGHT_PROBE.world().obstacles.count); process.exit(0);
})().catch(e => { console.log('FAILED', e && e.stack); process.exit(2); });

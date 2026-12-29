#!/usr/bin/env node
// trace.js - WS-823 (Garage·phone, 29 Dec; A0: "what repaints when nothing is drawn?"; trace-2: the share per cause over four trees, run.sh,
// and the phone garage's draw list on the weak tree). A READ, not a gate. Usage: node trace.js <flyDiy dir> <tree: base|hud|idle|weak>
// The phone garage (?profile=phone, the Lab's start page) in Chromium through tools/page_rig.js (software GL: no GPU slot), at a
// phone's size (873x393 CSS px, DPR 2.75, touch), the CPU slowed x6 (Emulation.setCPUThrottlingRate). Four cases:
//   blur        ?pblur=1 (the blur kept, as before WS-823)
//   noblur      ?pblur=0
//   blur+block  ?pblur=1 and a blocker's cosmetic stylesheet (20 000 element-hiding selectors, as an ad-blocking browser injects)
//   noblur+block
// Each: booted, 8 s to settle, then 30 s with no input. Read over the 30 s:
//   - Chrome's own main-thread counters (Performance.getMetrics deltas): TaskDuration, ScriptDuration, LayoutDuration / Count,
//     RecalcStyleDuration / Count; other = task - script - layout - style (paint, commit, the GPU waits)
//   - the long animation frames (PerformanceObserver 'long-animation-frame'): count, total, the style+layout part, the render part,
//     the scripts each names (sourceURL / invoker), and the long tasks
//   - the game's own pictures drawn (renderer.info.render.frame) - 0 = the idle hold (noRender) the weak phone's log saw
// Usage: node trace.js <flyDiy dir> > trace.json
'use strict';
const path = require('path');
const FLY = path.resolve(process.argv[2] || '.');
const t00 = Date.now(), log = s => console.error('[+' + Math.round((Date.now() - t00) / 1000) + 's] ' + s);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const TREE = process.argv[3] || 'base';
// (the blur is on in base / hud / idle whatever ?pblur says - no pblur code there; on weak the phone has none unless ?pblur=1)
const CASES = TREE === 'weak' ? [['block', 0, true], ['block+blur', 1, true], ['noblock', 0, false]] : [['block', 1, true], ['noblock', 1, false]];
const BLOCK = n => { const s = []; for (let i = 0; i < n; i++) s.push('.adbx-' + i.toString(36) + ', #adb-' + i.toString(36) + '-box, div[id^="adslot' + i.toString(36) + '"]');
  const parts = []; for (let i = 0; i < s.length; i += 500) parts.push(s.slice(i, i + 500).join(',\n') + ' { display: none !important; }'); return parts.join('\n'); };
const WATCH = `(() => { const W = window; W.__wt = { loaf: [], lt: [] };
  try { new PerformanceObserver(l => { for (const e of l.getEntries()) W.__wt.loaf.push({ d: e.duration, b: e.blockingDuration || 0,
    sl: e.styleAndLayoutStart ? e.startTime + e.duration - e.styleAndLayoutStart : 0, r: e.renderStart ? e.startTime + e.duration - e.renderStart : 0,
    s: (e.scripts || []).map(x => (x.invoker || '') + ' @' + String(x.sourceURL || '').split('/').pop() + ' ' + Math.round(x.duration)) }); })
    .observe({ type: 'long-animation-frame', buffered: false }); } catch (e) { W.__wt.noLoaf = String(e); }
  try { new PerformanceObserver(l => { for (const e of l.getEntries()) W.__wt.lt.push(Math.round(e.duration)); }).observe({ type: 'longtask', buffered: false }); } catch (e) {}
  const R = W.FLYDIY_RENDERER; W.__wt.f0 = R && R.info && R.info.render ? R.info.render.frame : null; return true; })()`;
const READ = `(() => { const W = window, T = W.__wt, R = W.FLYDIY_RENDERER, f1 = R && R.info && R.info.render ? R.info.render.frame : null;
  const sum = k => Math.round(T.loaf.reduce((a, e) => a + e[k], 0)); const by = {}; for (const e of T.loaf) for (const s of e.s) { const k = s.replace(/ \\d+$/, ''); by[k] = (by[k] || 0) + 1; }
  return { loaf: T.loaf.length, loafMs: sum('d'), blockMs: sum('b'), styleLayoutMs: sum('sl'), renderMs: sum('r'), loafScripts: Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 12),
    longTasks: T.lt.length, longTaskMs: T.lt.reduce((a, b) => a + b, 0), drawn: f1 != null && T.f0 != null ? f1 - T.f0 : null, noLoaf: T.noLoaf || null,
    noblur: document.documentElement.classList.contains('noblur'), elements: document.getElementsByTagName('*').length,
    buttons: document.querySelectorAll('button').length, blurred: [...document.querySelectorAll('button, select')].filter(b => { const c = getComputedStyle(b); return (c.backdropFilter || c.webkitBackdropFilter || 'none') !== 'none' && b.getClientRects().length; }).length }; })()`;
const DRAWS = `(async () => { const W = window, R = W.FLYDIY_RENDERER, FP = W.FLIGHT_PROBE || {};
  try { W.FLYDIY_IDLE && W.FLYDIY_IDLE.wake(); } catch (e) {}
  await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r))));
  const info = R && R.info ? { calls: R.info.render.calls, triangles: R.info.render.triangles, points: R.info.render.points, lines: R.info.render.lines, programs: (R.info.programs || []).length, textures: R.info.memory.textures, geometries: R.info.memory.geometries } : null;
  const scenes = [FP.scene, FP.hangarScene].map(f => { try { return typeof f === 'function' ? f() : f; } catch (e) { return null; } }).filter((s, i, A) => s && s.isScene && A.indexOf(s) === i);
  const vis = o => { for (let x = o; x; x = x.parent) if (!x.visible) return false; return true; };
  const owner = o => { const ch = []; for (let x = o; x && x.parent; x = x.parent) ch.unshift(x.name || x.type); return ch.slice(0, 2).join(' / ') || o.type; };
  const G = {}; let meshes = 0;
  for (const sc of scenes) sc.traverse(o => { if (!(o.isMesh || o.isLine || o.isPoints || o.isSprite) || !vis(o)) return; meshes++;
    const k = owner(o), g = G[k] || (G[k] = { n: 0, inst: 0, tris: 0, mats: new Set(), transp: 0, shadow: 0, names: new Set() });
    const ms = Array.isArray(o.material) ? o.material : [o.material]; g.n += ms.length; if (o.isInstancedMesh) g.inst += o.count;
    const geo = o.geometry; if (geo) { const ix = geo.index, p = geo.attributes && geo.attributes.position; g.tris += Math.round((ix ? ix.count : p ? p.count : 0) / 3) * (o.isInstancedMesh ? o.count : 1); }
    for (const m of ms) if (m) { g.mats.add(m.uuid); if (m.transparent) g.transp++; } if (o.castShadow) g.shadow++; if (g.names.size < 6) g.names.add(o.name || (ms[0] && ms[0].name) || o.type); });
  const groups = Object.entries(G).map(([k, g]) => ({ owner: k, draws: g.n, instances: g.inst, tris: g.tris, materials: g.mats.size, transparent: g.transp, castShadow: g.shadow, eg: [...g.names] })).sort((a, b) => b.draws - a.draws);
  return { info, meshes, scenes: scenes.length, shadows: R ? !!(R.shadowMap && R.shadowMap.enabled) : null, pixelRatio: R ? R.getPixelRatio() : null, groups: groups.slice(0, 60) }; })()`;
async function one(name, pblur, block) {
  const rig = await require(path.join(FLY, 'tools', 'page_rig.js')).start({ cap: 420, q: 'profile=phone&audio=0&pblur=' + pblur, size: '873x393', needGpu: false, soft: true, boot: 300, name: 'wpt-' + TREE + '-' + name });
  try {
    await rig.cmd('Emulation.setDeviceMetricsOverride', { width: 873, height: 393, deviceScaleFactor: 2.75, mobile: true });
    await rig.cmd('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
    if (block) await rig.ev(`(() => { const s = document.createElement('style'); s.id = 'blockcss'; s.textContent = ${JSON.stringify(BLOCK(20000))}; document.head.appendChild(s); return true; })()`);
    await sleep(8000);
    await rig.cmd('Performance.enable', {});
    await rig.cmd('Emulation.setCPUThrottlingRate', { rate: 6 });
    await rig.ev(WATCH);
    const m0 = await rig.cmd('Performance.getMetrics', {});
    await sleep(30000);
    const m1 = await rig.cmd('Performance.getMetrics', {});
    const page = await rig.J(READ);
    await rig.cmd('Emulation.setCPUThrottlingRate', { rate: 1 });
    const g = (m, k) => { const x = (((m && m.result) || {}).metrics || []).find(e => e.name === k); return x ? x.value : 0; };   // (rig.cmd = the raw CDP reply)
    const d = k => g(m1, k) - g(m0, k), ms = k => Math.round(d(k) * 1000);
    const sum = { taskMs: ms('TaskDuration'), scriptMs: ms('ScriptDuration'), layoutMs: ms('LayoutDuration'), layouts: d('LayoutCount'), styleMs: ms('RecalcStyleDuration'), styles: d('RecalcStyleCount') };
    sum.otherMs = sum.taskMs - sum.scriptMs - sum.layoutMs - sum.styleMs;
    Object.assign(sum, { drawn: page.drawn, loaf: page.loaf, loafMs: page.loafMs, styleLayoutMs: page.styleLayoutMs, renderMs: page.renderMs, longTasks: page.longTasks, blurred: page.blurred, noblur: page.noblur });
    log(name + ' ' + JSON.stringify(sum));
    // the draw list (weak tree, its first case): one woken frame's calls, and the scene's visible meshes grouped by owner
    let draws = null;
    if (TREE === 'weak' && name === 'block') { try { draws = await rig.J(DRAWS); } catch (e) { draws = { err: String(e && e.message || e).slice(0, 200) }; } }
    return { name, pblur, block, sum, page, draws, why: await rig.why().catch(() => null) };
  } finally { await rig.close().catch(() => {}); }
}
(async () => {
  const out = { at: new Date().toISOString(), cases: [] };
  for (const [name, pblur, block] of CASES) {
    try { out.cases.push(await one(name, pblur, block)); } catch (e) { out.cases.push({ name, error: String(e && e.stack || e).slice(0, 400) }); log(name + ' ERROR ' + e); }
  }
  console.log(JSON.stringify(out, null, 1));
})();

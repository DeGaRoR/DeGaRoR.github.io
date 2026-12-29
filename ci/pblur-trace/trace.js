#!/usr/bin/env node
// trace.js - WS-823 (Garage·phone, 29 Dec; A0: "what repaints when nothing is drawn?"). A READ, not a gate.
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
const CASES = [['blur', 1, false], ['noblur', 0, false], ['blur+block', 1, true], ['noblur+block', 0, true]];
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
async function one(name, pblur, block) {
  const rig = await require(path.join(FLY, 'tools', 'page_rig.js')).start({ cap: 420, q: 'profile=phone&audio=0&pblur=' + pblur, size: '873x393', needGpu: false, soft: true, boot: 300, name: 'pblur-' + name });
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
    const g = (m, k) => { const x = (m.metrics || []).find(e => e.name === k); return x ? x.value : 0; };
    const d = k => g(m1, k) - g(m0, k), ms = k => Math.round(d(k) * 1000);
    const sum = { taskMs: ms('TaskDuration'), scriptMs: ms('ScriptDuration'), layoutMs: ms('LayoutDuration'), layouts: d('LayoutCount'), styleMs: ms('RecalcStyleDuration'), styles: d('RecalcStyleCount') };
    sum.otherMs = sum.taskMs - sum.scriptMs - sum.layoutMs - sum.styleMs;
    Object.assign(sum, { drawn: page.drawn, loaf: page.loaf, loafMs: page.loafMs, styleLayoutMs: page.styleLayoutMs, renderMs: page.renderMs, longTasks: page.longTasks, blurred: page.blurred, noblur: page.noblur });
    log(name + ' ' + JSON.stringify(sum));
    return { name, pblur, block, sum, page, why: await rig.why().catch(() => null) };
  } finally { await rig.close().catch(() => {}); }
}
(async () => {
  const out = { at: new Date().toISOString(), cases: [] };
  for (const [name, pblur, block] of CASES) {
    try { out.cases.push(await one(name, pblur, block)); } catch (e) { out.cases.push({ name, error: String(e && e.stack || e).slice(0, 400) }); log(name + ' ERROR ' + e); }
  }
  console.log(JSON.stringify(out, null, 1));
})();

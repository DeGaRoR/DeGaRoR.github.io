#!/usr/bin/env node
// read.js - WS-823 long-frame read (Garage·phone, 29 Dec; A0: "the 1060 through Assist, base vs weak, 30 idle seconds, phone profile,
// with source and line"). A READ, not a gate. weakphone-trace-1 (software GL, CPU x6) saw ~360 long animation frames per 30 idle s on
// the trees with the idle-timer change (blocking 0, ~88 named "TimerHandler:setInterval") and none on base: this read says on a REAL
// GPU whether they are there, and if so which code asks for them.
// Usage: node read.js <flyDiy dir> <tree name> <out.json>     (FLYDIY_REMOTE_CHROME=1060 for the 1060; a GPU token is the runner's)
// The phone garage (?profile=phone), phone metrics (873x393, DPR 2.75, touch), NO CPU throttle (the real machine), real GPU required.
// Two cases: block (a blocker's cosmetic sheet, 20 000 element-hiding selectors, as the weak phone's browser) and noblock.
// Each: booted, 8 s to settle, then 30 s with no input. Read over the 30 s:
//   - every long animation frame: duration, blocking, its style+layout and render parts, and EACH script it names: invoker, invokerType,
//     sourceURL, sourceFunctionName, sourceCharPosition -> FILE:LINE:COL and the line's text (the page's own script fetched back),
//     duration, forcedStyleAndLayoutDuration
//   - what the page WROTE (a MutationObserver: attributes / childList / text, counted by target id or class and attribute name)
//   - the game's own pictures drawn (renderer.info.render.frame; 0 = the idle hold)
//   - Chrome's main-thread counters (Performance.getMetrics deltas)
// The JSON goes to <out.json> (stdout is the rig's log - trace-1's summary choked on log lines in front of its JSON).
'use strict';
const fs = require('fs'), path = require('path');
const FLY = path.resolve(process.argv[2] || '.'), TREE = process.argv[3] || 'tree', OUT = process.argv[4] || ('loaf_' + TREE + '.json');
const t00 = Date.now(), log = s => console.error('[+' + Math.round((Date.now() - t00) / 1000) + 's] ' + s);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const CASES = [['block', true], ['noblock', false]];
const BLOCK = n => { const s = []; for (let i = 0; i < n; i++) s.push('.adbx-' + i.toString(36) + ', #adb-' + i.toString(36) + '-box, div[id^="adslot' + i.toString(36) + '"]');
  const parts = []; for (let i = 0; i < s.length; i += 500) parts.push(s.slice(i, i + 500).join(',\n') + ' { display: none !important; }'); return parts.join('\n'); };
const WATCH = `(() => { const W = window; W.__lr = { loaf: [], lt: [], mut: {}, nMut: 0 };
  try { new PerformanceObserver(l => { for (const e of l.getEntries()) W.__lr.loaf.push({ t: Math.round(e.startTime), d: Math.round(e.duration), b: Math.round(e.blockingDuration || 0),
    sl: e.styleAndLayoutStart ? Math.round(e.startTime + e.duration - e.styleAndLayoutStart) : 0, r: e.renderStart ? Math.round(e.startTime + e.duration - e.renderStart) : 0,
    s: (e.scripts || []).map(x => ({ inv: x.invoker || '', type: x.invokerType || '', url: String(x.sourceURL || ''), fn: x.sourceFunctionName || '', pos: x.sourceCharPosition == null ? -1 : x.sourceCharPosition,
      d: Math.round(x.duration), forced: Math.round(x.forcedStyleAndLayoutDuration || 0) })) }); })
    .observe({ type: 'long-animation-frame', buffered: false }); } catch (e) { W.__lr.noLoaf = String(e); }
  try { new PerformanceObserver(l => { for (const e of l.getEntries()) W.__lr.lt.push(Math.round(e.duration)); }).observe({ type: 'longtask', buffered: false }); } catch (e) {}
  const key = n => { const e = n && n.nodeType === 1 ? n : n && n.parentElement; if (!e) return '?'; return e.id ? '#' + e.id : (e.tagName || '').toLowerCase() + (e.className && typeof e.className === 'string' ? '.' + e.className.trim().split(/\\s+/).slice(0, 2).join('.') : ''); };
  try { new MutationObserver(list => { for (const m of list) { W.__lr.nMut++; const k = key(m.target) + ' ' + (m.type === 'attributes' ? '@' + m.attributeName : m.type); W.__lr.mut[k] = (W.__lr.mut[k] || 0) + 1; } })
    .observe(document.documentElement, { subtree: true, attributes: true, childList: true, characterData: true }); } catch (e) { W.__lr.noMut = String(e); }
  const R = W.FLYDIY_RENDERER; W.__lr.f0 = R && R.info && R.info.render ? R.info.render.frame : null; return true; })()`;
// the scripts' places: sourceCharPosition -> line:col and the line's text, from the page's own script fetched back (same origin)
const READ = `(async () => { const W = window, T = W.__lr, R = W.FLYDIY_RENDERER, f1 = R && R.info && R.info.render ? R.info.render.frame : null;
  const src = {}, where = async (url, pos) => { if (!url || pos < 0) return null; if (!(url in src)) { try { src[url] = await (await fetch(url, { cache: 'force-cache' })).text(); } catch (e) { src[url] = null; } }
    const t = src[url]; if (t == null) return { file: url.split('/').pop(), pos }; const pre = t.slice(0, pos), line = pre.split('\\n').length, col = pos - pre.lastIndexOf('\\n');
    const ls = t.lastIndexOf('\\n', pos - 1) + 1, le = t.indexOf('\\n', pos); return { file: url.split('/').pop().split('?')[0], line, col, text: t.slice(ls, le < 0 ? undefined : le).trim().slice(0, 160) }; };
  const by = {};
  for (const f of T.loaf) for (const s of f.s) { const w = await where(s.url, s.pos); const k = s.inv + ' | ' + (w ? w.file + ':' + (w.line || '?') + ':' + (w.col || '?') : '(no source)') + (s.fn ? ' ' + s.fn : '');
    const g = by[k] || (by[k] = { n: 0, ms: 0, forced: 0, type: s.type, text: w && w.text || null }); g.n++; g.ms += s.d; g.forced += s.forced; }
  const scripts = Object.entries(by).map(([k, g]) => Object.assign({ at: k }, g)).sort((a, b) => b.n - a.n).slice(0, 25);
  const muts = Object.entries(T.mut).sort((a, b) => b[1] - a[1]).slice(0, 25);
  const sum = k => T.loaf.reduce((a, e) => a + e[k], 0);
  return { loaf: T.loaf.length, loafMs: sum('d'), blockMs: sum('b'), styleLayoutMs: sum('sl'), renderMs: sum('r'), withRender: T.loaf.filter(f => f.r > 0).length,
    noScript: T.loaf.filter(f => !f.s.length).length, durations: T.loaf.map(f => f.d).sort((a, b) => a - b).filter((v, i, A) => i % Math.max(1, Math.floor(A.length / 12)) === 0),
    scripts, mutations: T.nMut, mutTop: muts, longTasks: T.lt.length, longTaskMs: T.lt.reduce((a, b) => a + b, 0),
    drawn: f1 != null && T.f0 != null ? f1 - T.f0 : null, noLoaf: T.noLoaf || null, noMut: T.noMut || null, elements: document.getElementsByTagName('*').length }; })()`;
async function one(name, block) {
  const rig = await require(path.join(FLY, 'tools', 'page_rig.js')).start({ cap: 420, q: 'profile=phone&audio=0', size: '873x393', needGpu: true, boot: 300, name: 'loaf-' + TREE + '-' + name });
  try {
    await rig.cmd('Emulation.setDeviceMetricsOverride', { width: 873, height: 393, deviceScaleFactor: 2.75, mobile: true });
    await rig.cmd('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
    if (block) await rig.ev(`(() => { const s = document.createElement('style'); s.id = 'blockcss'; s.textContent = ${JSON.stringify(BLOCK(20000))}; document.head.appendChild(s); return true; })()`);
    await sleep(8000);
    await rig.cmd('Performance.enable', {});
    await rig.ev(WATCH);
    const m0 = await rig.cmd('Performance.getMetrics', {});
    await sleep(30000);
    const m1 = await rig.cmd('Performance.getMetrics', {});
    const page = await rig.J(READ);
    const g = (m, k) => { const x = (((m && m.result) || {}).metrics || []).find(e => e.name === k); return x ? x.value : 0; };   // (rig.cmd = the raw CDP reply)
    const d = k => g(m1, k) - g(m0, k), ms = k => Math.round(d(k) * 1000);
    const sum = { taskMs: ms('TaskDuration'), scriptMs: ms('ScriptDuration'), layoutMs: ms('LayoutDuration'), layouts: d('LayoutCount'), styleMs: ms('RecalcStyleDuration'), styles: d('RecalcStyleCount'),
      loaf: page.loaf, loafMs: page.loafMs, blockMs: page.blockMs, withRender: page.withRender, mutations: page.mutations, drawn: page.drawn, gpu: rig.gpu };
    log(name + ' ' + JSON.stringify(sum));
    return { name, block, sum, page, why: await rig.why().catch(() => null) };
  } finally { await rig.close().catch(() => {}); }
}
(async () => {
  const out = { at: new Date().toISOString(), tree: TREE, cases: [] };
  for (const [name, block] of CASES) {
    try { out.cases.push(await one(name, block)); } catch (e) { out.cases.push({ name, error: String(e && e.stack || e).slice(0, 400) }); log(name + ' ERROR ' + e); }
  }
  fs.writeFileSync(OUT, JSON.stringify(out, null, 1));
  log('wrote ' + OUT);
})();

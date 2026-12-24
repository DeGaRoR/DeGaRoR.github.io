#!/usr/bin/env node
// slider_census.js - WS-554 (the user, 23 Dec: "On garage sliders, some sliders do not directly trigger a big recalculation,
// and those are the best. They simply size the part, everything recompiled afterwards. Do we have this generally applied as
// we can?" / "do we do that on PC?" / "Use the dc3 to check this out ... the HP laptop"). EVERY garage slider (the cage's
// p_<key> range rows), dragged one by one, and what ONE DRAG TICK costs and which way it went (_cage_ui.js GE.path):
//   deform            G1443 the stand deformed (the cage moves, parts ride: the part sized on the spot)  -> class (a)
//   detail            G1444 the cage stands, the sheet's details re-run by the chain's plan              -> class (a)/(b)
//   preview           G1442 the kept sheet, only the layers whose inputs moved (CAGE_CHAIN.plan)         -> class (b)
//   whole (deferred)  G1303 the whole build, the detail layers deferred to the release                   -> class (c)
//   (held / lite: the PERF-SLIDERS drag budget, off unless ?dragbudget= / CAGE_UI.dragBudgetMs)
// and the release (G1451: 'release plan' = what the drag reached, or 'whole' and why).
// Each tick's cost comes from the page's own edit recorder (GE -> FLIGHT_REC 'gedit'): a tick of 50 ms or more is its own
// event (ms, path, the layers that ran and their ms); shorter ticks are counted and ride the release's event (ticks,
// tickMean, tickMax). Nothing in the page is changed: the recorder's event is listened to, the slider is moved as a hand does
// (pointerdown on the slider, input ticks, change + pointerup).
//
// TWO WAYS
//   --node   the page in node (tools/_page_node.js; any machine, a cloud worker): the clock is the page's virtual one, so the
//            ms are REAL node ms (window.__realNow = process.hrtime - the recorder's own hook), 4..N ticks per slider
//            node tools/perf/slider_census.js --node --build builds/candidates/dc3_2026-10.json [--query 'k=v'] [--ticks 6]
//                 [--only k1,k2] [--out census.json] [--max N]
//   --cdp    a real Chrome over CDP (the HP: FLYDIY_REMOTE_CHROME / CDP_HOST=<host>:9223, CDP_TARGET=<page id>): the page
//            opened on the build, each slider dragged --secs s (an input every frame, as a drag fires), the frames counted,
//            the release timed; the user's work in progress saved first (BACKUP=<file>) and put back at the end; ONE tab,
//            never closed. ON THE HP: THE LAB only (the user, 23 Dec: "HP laptop can only handle the lab").
//            CDP_HOST=hp:9223 BACKUP=bk.json node tools/perf/slider_census.js --cdp --url <page url> --build <json> [--secs 10]
//                 [--only k1,k2] [--out census.json]
// Output: a JSON (every slider: key, label, visible, range, the ticks by path, tick ms p50/max, the layers of the long ticks,
// the release's path and ms; --cdp also fps / p50 / p95 / max frame / long tasks) and one table line a slider.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..', '..');
const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 && argv[i + 1] !== undefined && !argv[i + 1].startsWith('--') ? argv[i + 1] : d; };
const flag = k => argv.includes('--' + k);
const ONLY = opt('only', null) ? new Set(opt('only').split(',')) : null, MAX = +opt('max', 0) || Infinity;
const OUT = opt('out', 'slider_census.json');
// --subset: the visible rows only, ONE per family (the key's lead word: topRound -> top, crSill -> cr, wgSpan -> wg), and
// every visible gear row (the user, 23 Dec: "try playing with retractable wheels. I think these ones recompute all the
// time"), at most --cap rows in all (the gear first)
const SUBSET = flag('subset'), CAP = +opt('cap', 64);
// --profile (--cdp): a CPU profile round each slider's drag and release (Profiler, 0.5 ms samples): the functions by self
// time and by inclusive time, top 30 each - where a tick's milliseconds go
const PROFILE = flag('profile');
function profSum(p) {
  if (!p || !p.nodes) return null;
  const byId = new Map(p.nodes.map(n => [n.id, n])), parent = new Map();
  for (const n of p.nodes) for (const c of (n.children || [])) parent.set(c, n.id);
  const key = n => (n.callFrame.functionName || '(anon)') + ' ' + String(n.callFrame.url || '').split('/').pop().split('?')[0] + ':' + (n.callFrame.lineNumber + 1);
  const self = new Map(), incl = new Map(); let total = 0;
  for (let i = 0; i < p.samples.length; i++) {
    const dt = (p.timeDeltas[i + 1] != null ? p.timeDeltas[i + 1] : p.timeDeltas[i]) / 1000; total += dt;
    let n = byId.get(p.samples[i]); if (!n) continue;
    const k0 = key(n); self.set(k0, (self.get(k0) || 0) + dt);
    const seen = new Set();
    for (let id = n.id; id != null; id = parent.get(id)) { const k = key(byId.get(id)); if (seen.has(k)) continue; seen.add(k); incl.set(k, (incl.get(k) || 0) + dt); }
  }
  const top = m => [...m].filter(x => !/^\((root|program|idle)\)/.test(x[0])).sort((a, b) => b[1] - a[1]).slice(0, +opt('proftop', 30)).map(x => [x[0], +x[1].toFixed(1)]);
  return { totalMs: +total.toFixed(0), self: top(self), incl: top(incl) };
}
const GEAR = /^(gear|ldg|leg|wheel|tyre|tire|tw|axle|brake|door|well|lg|nw|mw|retr)/i;
function subset(list) {
  const vis = list.filter(s => s.vis), gear = vis.filter(s => GEAR.test(s.k)).slice(0, 24), seen = new Set(gear.map(s => s.k)), fam = new Set(), out = gear.slice();
  for (const s of vis) { const f = (/^[a-z]+/.exec(s.k) || [s.k])[0]; if (fam.has(f) || seen.has(s.k)) continue; fam.add(f); out.push(s); if (out.length >= CAP) break; }
  return out;
}
const BUILD = opt('build', 'builds/candidates/dc3_2026-10.json');
const q = (a, p) => { const s = a.filter(x => x != null).slice().sort((x, y) => x - y); return s.length ? +s[Math.min(s.length - 1, Math.floor(p * s.length))].toFixed(1) : null; };

// ---- the page's half (the same text in node and in Chrome) ---------------------------------------------------------
const INSTALL = `(() => {
  if (window.__sc) return 'again';
  const S = window.__sc = { ev: [] };
  const hook = R => { if (!R || R.__scWrapped || typeof R.event !== 'function') return false; const f = R.event;
    R.event = function (k, ms, d) { if (k === 'gedit') { try { S.ev.push({ ms: +ms, d: JSON.parse(JSON.stringify(d || {})) }); } catch (e) {} } return f.apply(this, arguments); };
    R.__scWrapped = true; return true; };
  if (!hook(window.FLIGHT_REC)) window.FLIGHT_REC = window.FLIGHT_REC || { event(k, ms, d) { if (k === 'gedit') S.ev.push({ ms: +ms, d: d || {} }); }, __scWrapped: true };
  return 'ok';
})()`;
const LIST = `JSON.stringify([...document.querySelectorAll('input[type=range]')].filter(e => /^p_/.test(e.id)).map(e => {
  let lab = ''; try { const r = e.parentNode; const k = r && r.querySelector && (r.querySelector('.k') || r.querySelector('label'));   /* the row (.r): its own label span */
    lab = (k && k.textContent || '').replace(/\\s+/g, ' ').trim().slice(0, 40); } catch (x) {}
  return { k: e.id.slice(2), lab, lo: +e.min, hi: +e.max, v: +e.value, st: +e.step || 0, vis: e.offsetParent !== null, dis: !!e.disabled };
}))`;
// the counters before a drag, and what the drag did (the page's own: CAGE_UI.preview / .release / .budget, the recorder)
const SNAP = `JSON.stringify((() => { const U = window.CAGE_UI || {}, P = U.preview || {}, L = U.release || {}, B = U.budget || {};
  return { pv: P.n || 0, df: P.deform || 0, ps: P.pose || 0, rl: L.n || 0, rw: L.whole || 0, held: B.held || 0, lites: B.lites || 0, ev: window.__sc ? window.__sc.ev.length : 0 }; })())`;
const AFTER = s0 => `JSON.stringify((() => { const U = window.CAGE_UI || {}, P = U.preview || {}, L = U.release || {}, B = U.budget || {}, s0 = ${JSON.stringify(s0)};
  const ev = window.__sc ? window.__sc.ev.slice(s0.ev) : [];
  return { pv: (P.n || 0) - s0.pv, df: (P.deform || 0) - s0.df, ps: (P.pose || 0) - (s0.ps || 0), rl: (L.n || 0) - s0.rl, rw: (L.whole || 0) - s0.rw, held: (B.held || 0) - s0.held, lites: (B.lites || 0) - s0.lites,
           relLast: L.last ? { why: L.last.why || null, whole: L.last.whole || null, floor: L.last.floor || null } : null, ev }; })())`;

// one slider's verdict from the recorder's events: the drag's long ticks (how 'drag'), the release's event (its ticks ride it)
function verdict(s, a, extra) {
  const ticksLong = a.ev.filter(e => e.d && e.d.how === 'drag');
  const rel = a.ev.filter(e => e.d && e.d.how !== 'drag' && e.d.how !== 'cg');
  const relE = rel.find(e => e.d.ticks) || rel[rel.length - 1] || null;
  const paths = {}; for (const e of ticksLong) { const p = e.d.path || '?'; paths[p] = (paths[p] || 0) + 1; }
  const short = relE && relE.d.ticks ? relE.d.ticks : 0;
  // the ticks under 50 ms carry no path of their own: they are put on the path the counters say (deform / preview+detail)
  const nPrev = a.pv - a.df - (a.ps || 0);
  const cls = a.ps > 0 && !ticksLong.some(e => /whole/.test(e.d.path || '')) ? 'a pose' : a.df > 0 && !ticksLong.some(e => /whole/.test(e.d.path || '')) ? 'a deform'
    : ticksLong.some(e => /whole/.test(e.d.path || '')) || (a.pv === 0 && (ticksLong.length + short) > 0) ? 'c whole'
    : nPrev > 0 ? (ticksLong.some(e => e.d.path === 'detail') ? 'b detail' : 'b preview') : (a.held ? 'held' : '-');
  const layers = {};
  for (const e of ticksLong) for (const it of String(e.d.layers || '').split(', ').filter(Boolean)) { const m = /^(.*) (\d+)$/.exec(it); if (m) layers[m[1]] = Math.max(layers[m[1]] || 0, +m[2]); }
  const tickMs = ticksLong.map(e => e.ms);
  return Object.assign({ k: s.k, lab: s.lab, vis: s.vis, range: [s.lo, s.hi, s.st], cls,
    ticks: { long: ticksLong.length, short, paths, deform: a.df, previews: a.pv, held: a.held, lites: a.lites },
    tickMs: { p50: q(tickMs, 0.5), max: tickMs.length ? +Math.max(...tickMs).toFixed(1) : null, shortMean: relE && relE.d.tickMean || null, shortMax: relE && relE.d.tickMax || null },
    layers: Object.entries(layers).sort((x, y) => y[1] - x[1]).slice(0, 6).map(x => x[0] + ' ' + x[1]).join(', '),
    release: relE ? { ms: +(+relE.ms).toFixed(1), path: relE.d.path || null, why: relE.d.why || null, builds: relE.d.builds } : null,
    relCounters: { partial: a.rl, whole: a.rw, last: a.relLast } }, extra || {});
}
const line = r => [r.k.padEnd(14), String(r.cls).padEnd(10), ('long ' + r.ticks.long + ' short ' + r.ticks.short).padEnd(18),
  ('tick p50 ' + r.tickMs.p50 + ' max ' + r.tickMs.max + ' (short mean ' + r.tickMs.shortMean + ')').padEnd(44),
  'release ' + (r.release ? r.release.ms + ' ' + r.release.path + (r.release.why ? ' [' + r.release.why + ']' : '') : '-'),
  r.fps != null ? '| fps ' + r.fps + ' p95 ' + r.p95 + ' max ' + r.maxFrame + ' | release longest task ' + r.relLongest + ' quiet ' + r.relQuiet : '', r.vis ? '' : '(hidden)'].join('  ');

// ---- node -------------------------------------------------------------------------------------------------------
async function runNode() {
  const TICKS = +opt('ticks', 6);
  const { openPage } = require('../_page_node.js');
  const storage = { 'flydiy.wip': fs.readFileSync(path.join(ROOT, BUILD), 'utf8') };
  const P = await openPage({ quiet: true, storage, query: opt('query', 'fleet=0') });
  const W = P.win, run = c => vm.runInContext(c, P.ctx);
  const t00 = Date.now();
  await P.until(() => W.BOOT && W.BOOT.state === 'gone', 900000);
  await P.until(() => !!W.CAGE_UI, 60000);
  await P.until(() => false, 6000);
  W.__realNow = () => Number(process.hrtime.bigint()) / 1e6;   // the edit recorder's real clock (_cage_ui.js geNow)
  W.requestAnimationFrame = fn => (fn && fn.name === 'tick' && W.TANK_NOSE_PENDING && W.TANK_NOSE_PENDING() ? W.setTimeout(fn, 16) : 0);   // (GATE INSTANT's: the nose tank's slices)
  console.log('page up in', ((Date.now() - t00) / 1000).toFixed(0), 's; install', run(INSTALL));
  const list = JSON.parse(run(LIST)).filter(s => !s.dis && (!ONLY || ONLY.has(s.k)));
  const R = { way: 'node', build: BUILD, query: opt('query', 'fleet=0'), at: new Date().toISOString(), sliders: list.length, rows: [] };
  const U = W.CAGE_UI, Ev = W.Event, PE = W.PointerEvent || W.Event;
  let n = 0;
  for (const s of list) {
    if (n++ >= MAX) break;
    const el = W.document.getElementById('p_' + s.k); if (!el) continue;
    const lo = s.lo, hi = s.hi, x0 = +el.value, dir = (hi - x0) > (x0 - lo) ? 1 : -1, d = Math.max(s.st || 0, (hi - lo) * 0.012);
    const s0 = JSON.parse(run(SNAP));
    U.dragSettleMs = 1e9;
    const tw = [];
    el.dispatchEvent(new PE('pointerdown'));
    for (let i = 1; i <= TICKS; i++) {
      el.value = String(Math.min(hi, Math.max(lo, x0 + dir * d * i)));
      const t0 = process.hrtime.bigint(); el.dispatchEvent(new Ev('input')); await P.until(() => false, 30); tw.push(Number(process.hrtime.bigint() - t0) / 1e6);
    }
    U.dragSettleMs = 350;
    const tr = process.hrtime.bigint();
    el.dispatchEvent(new Ev('change')); W.dispatchEvent(new PE('pointerup')); if (U.releaseFlush) U.releaseFlush();
    await P.until(() => false, 1500);
    const relWall = Number(process.hrtime.bigint() - tr) / 1e6;
    const a = JSON.parse(run(AFTER(s0)));
    const r = verdict(s, a, { tickWall: { p50: q(tw, 0.5), max: +Math.max(...tw).toFixed(1) }, relWall: +relWall.toFixed(0) });
    R.rows.push(r); console.log(line(r) + '  (wall/tick p50 ' + r.tickWall.p50 + ')');
    fs.writeFileSync(OUT, JSON.stringify(R, null, 1));
  }
  fs.writeFileSync(OUT, JSON.stringify(R, null, 1)); console.log('->', OUT, R.rows.length, 'sliders');
  process.exit(0);
}

// ---- CDP (the HP) ------------------------------------------------------------------------------------------------
async function runCdp() {
  const SECS = +opt('secs', 10), URL0 = opt('url', null);
  if (!URL0) { console.error('--url <the page> is needed'); process.exit(2); }
  const lib = opt('cdp-lib', process.env.CDP_LIB || 'D:/Dev/_tmp/perf-lead/s17/phone/cdp_lib.js');
  const { connect, sleep } = require(lib);
  const C = await connect();
  const js = async (e, t) => { try { return await C.ev(e, t || 30000); } catch (err) { console.log('js failed:', String(e).slice(0, 60), String(err).slice(0, 100)); return null; } };
  const R = { way: 'cdp', url: URL0, build: BUILD, secs: SECS, at: new Date().toISOString(), rows: [] };
  const save = () => fs.writeFileSync(OUT, JSON.stringify(R, null, 1));
  const BK = process.env.BACKUP;
  const putBack = async () => { if (!BK || !fs.existsSync(BK)) return; const w = JSON.parse(fs.readFileSync(BK, 'utf8')).wip;
    await js('(localStorage.' + (w == null ? 'removeItem("flydiy.wip")' : 'setItem("flydiy.wip", ' + JSON.stringify(w) + ')') + ', 1)', 10000);
    R.restored = (await js('localStorage.getItem("flydiy.wip")', 10000)) === w; console.log('work in progress put back:', R.restored); };
  try {
    await C.cmd('Page.navigate', { url: URL0.split('?')[0].replace(/index\.html$/, 'version.json') }); await sleep(3000);
    if (BK) { const w = await js('JSON.stringify({ wip: localStorage.getItem("flydiy.wip") })', 10000); fs.writeFileSync(BK, w || '{}'); console.log('work in progress saved ->', BK); }
    const wip = fs.readFileSync(path.isAbsolute(BUILD) ? BUILD : path.join(ROOT, BUILD), 'utf8');
    await C.cmd('Page.addScriptToEvaluateOnNewDocument', { source: 'try { localStorage.setItem("flydiy.wip", ' + JSON.stringify(wip) + '); } catch (e) {}' });
    await C.cmd('Page.navigate', { url: URL0 });
    { const t0 = Date.now(); for (;;) { await sleep(1000); const st = await js('window.BOOT ? BOOT.state : "x"', 5000); if (st === 'gone' && await js('!!window.CAGE_UI', 5000)) break; if (Date.now() - t0 > 900000) throw new Error('the garage never came up');
      await js('(() => { const b = [...document.querySelectorAll("button")].find(x => x.offsetParent && /^(Use|Play on) |^\\u25c7Sandbox/.test(x.textContent.trim())); if (b) b.click(); return 1; })()', 5000); }
      R.bootS = (Date.now() - t0) / 1000; console.log('garage up in', R.bootS, 's'); }
    await sleep(15000);
    R.page = JSON.parse(await js('JSON.stringify({ build: window.FLYDIY_BUILD || null, prof: window.PROFILE ? PROFILE.name : null, mode: window.FLYDIY_MODE || null, win: [innerWidth, innerHeight, devicePixelRatio], budget: window.CAGE_UI ? CAGE_UI.dragBudgetMs : null })') || '{}');
    console.log('install', await js(INSTALL));
    let list = JSON.parse(await js(LIST, 30000) || '[]').filter(s => !s.dis && (!ONLY || ONLY.has(s.k)));
    R.all = list.length; R.visible = list.filter(s => s.vis).length;
    if (SUBSET) list = subset(list);
    R.sliders = list.length; console.log('all', R.all, 'visible', R.visible, 'run', list.length, ':', list.map(s => s.k).join(' ')); console.log(list.length, 'sliders');
    let n = 0;
    for (const s of list) {
      if (n++ >= MAX) break;
      const s0 = JSON.parse(await js(SNAP));
      if (PROFILE) { await C.cmd('Profiler.enable'); await C.cmd('Profiler.setSamplingInterval', { interval: 500 }); await C.cmd('Profiler.start'); }
      // a 10-s drag as a hand makes it: the slider's own pointerdown (drag ticks), an input every frame (a slow sine
      // round the start value, 8 % of the range), back to the start, change + pointerup; the frames and long tasks counted
      const o = JSON.parse(await js(`new Promise(res => { const sl = document.getElementById(${JSON.stringify('p_' + s.k)}); if (!sl) return res('{}');
        const lo = +sl.min, hi = +sl.max, v0 = +sl.value, A = (hi - lo) * 0.08, d = [], lt = []; let last = performance.now(); const t0 = last;
        try { sl.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 1, isPrimary: true })); } catch (e) { sl.dispatchEvent(new Event('pointerdown', { bubbles: true })); }
        let po = null; try { po = new PerformanceObserver(l => { for (const e of l.getEntries()) lt.push([e.startTime, e.duration]); }); po.observe({ type: 'longtask', buffered: false }); } catch (e) {}
        const f = t => { d.push(t - last); last = t;
          sl.value = String(Math.min(hi, Math.max(lo, v0 + A * Math.sin((t - t0) / 700)))); sl.dispatchEvent(new Event('input', { bubbles: true }));
          if (t - t0 < ${SECS * 1000}) requestAnimationFrame(f); else {
            sl.value = String(v0); sl.dispatchEvent(new Event('input', { bubbles: true }));
            const tr = performance.now(); sl.dispatchEvent(new Event('change', { bubbles: true })); window.dispatchEvent(new Event('pointerup')); const relSync = performance.now() - tr;
            // the release's whole cost: until 1.5 s pass with no long task
            const tq = performance.now(); let lastLt = tq; const chk = () => { const now = performance.now(); if (lt.length && lt._n !== lt.length) { lt._n = lt.length; lastLt = now; }
              if (now - lastLt > 1500 || now - tq > 30000) { try { po && po.disconnect(); } catch (e) {} res(JSON.stringify({ d, lt: lt.slice(), tr, relSync, relQuiet: lastLt - tr })); } else setTimeout(chk, 100); }; setTimeout(chk, 100); } };
        requestAnimationFrame(f); })`, (SECS + 60) * 1000) || '{}');
      let prof = null;
      if (PROFILE) { try { const pr = await C.cmd('Profiler.stop'); prof = profSum(pr && pr.result && pr.result.profile); } catch (e) { prof = { err: String(e) }; } }
      await sleep(1500);
      const a = JSON.parse(await js(AFTER(s0)) || '{"ev":[]}');
      const dd = (o.d || []).slice(2), fps = dd.length ? +(1000 / (dd.reduce((x, y) => x + y, 0) / dd.length)).toFixed(1) : null;
      // the long tasks split at the release: the drag's, and the release build's (the user: "the rebuild should not freeze the
      // interface" - the target is no task over 50 ms after the hand comes up)
      const LT = o.lt || [], ltDrag = LT.filter(x => x[0] < o.tr), ltRel = LT.filter(x => x[0] >= o.tr);
      const r = verdict(s, a, { fps, p50: q(dd, 0.5), p95: q(dd, 0.95), maxFrame: dd.length ? +Math.max(...dd).toFixed(0) : null, frames: dd.length,
        longTasks: ltDrag.length, longestDragTask: ltDrag.length ? +Math.max(...ltDrag.map(x => x[1])).toFixed(0) : 0,
        prof, relLongTasks: ltRel.length, relLongest: ltRel.length ? +Math.max(...ltRel.map(x => x[1])).toFixed(0) : 0, relSync: o.relSync != null ? +o.relSync.toFixed(1) : null, relQuiet: o.relQuiet != null ? +o.relQuiet.toFixed(0) : null });
      R.rows.push(r); save(); console.log(line(r));
      await sleep(2000);
    }
  } finally { await putBack().catch(e => console.error('RESTORE FAILED:', e)); save(); try { await C.close(); } catch (e) {} }
  console.log('->', OUT, R.rows.length, 'sliders'); process.exit(0);
}

(flag('cdp') ? runCdp() : runNode()).catch(e => { console.error('slider_census:', e && e.stack || e); process.exit(1); });

#!/usr/bin/env node
// steady_owners.js - WHERE THE CPU GOES IN STEADY FLIGHT, BY OWNER (PERF-LEAD 8 Dec 2026; A0's ask: "a steady-state CPU profile
// by owner (physics?) before the ladder"; the user 19:55: the airfield is a ladder blind spot - its share is split out here).
// One headed load of <repo> (the C172R card), Go, then two windows of --win s each:
//   taxi    at once after FLYING: the autopilot taxies out at HOME (the sheds, hangars, parked planes, premises, lights in view)
//   cruise  once the height above ground passes --agl m (the autopilot climbs out), after a 10 s settle
// In each window: V8's sampling profiler on the page's main thread (self time by SOURCE FILE = owner, and the top functions),
// a light Chrome trace ('toplevel' only: every thread's busy ms - the main thread, the workers (physics is one), the GPU
// process, the compositor - and so the busy cores), and the flight log's own slots for the same frames (script solver world
// prem cover fill scene hud mirror render shadow shader other; with ?recscene=1 the scene slot's split).
//   node tools/perf/steady_owners.js --repo <built tree> --out <dir> [--label L] [--win 30] [--agl 300] [--size 1920x1080]
//        [--q k=v&..] [--card builds/cessna172r_2026-11-08.json] [--cap 1200] [--interval 500] [--soft]
// Pin the cores from outside (PowerShell Start-Process + ProcessorAffinity: Chrome inherits it). GPU-timed: a booked window only.
// Writes <out>/steady.json, <out>/<win>.cpuprofile, <out>/<win>_trace.json, <out>/flightlog.json; prints one OWNERS line a window.
'use strict';
const fs = require('fs'), path = require('path');
const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 && argv[i + 1] !== undefined ? argv[i + 1] : d; };
const REPO = path.resolve(opt('repo', path.join(__dirname, '..', '..', '..'))), OUT = path.resolve(opt('out', 'steady_owners'));
const LABEL = opt('label', path.basename(OUT)), WIN = +opt('win', 30), AGL = +opt('agl', 300), SIZE = opt('size', '1920x1080');
const CAP = +opt('cap', 1200), INTERVAL = +opt('interval', 500), SOFT = argv.includes('--soft');   // --soft: SwiftShader, a smoke run on a CPU token (never timing)
const Q = ['recscene=1'].concat(opt('q', '') ? [opt('q')] : []).join('&');
const CARD = path.resolve(path.join(__dirname, '..', '..'), opt('card', 'builds/cessna172r_2026-11-08.json'));
const AL = require(path.join(__dirname, '..', 'analyze_log.js'));
const log = s => console.log(new Date().toTimeString().slice(0, 8) + ' ' + s);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const r1 = v => v == null || v !== v ? null : Math.round(v * 10) / 10;
const q = (a, p) => { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };
fs.mkdirSync(OUT, { recursive: true });

// the owner of a profile node: its source file under flyDiy/ (src/world/trees.js), else three / a vendor file, else V8's own
// THE BUILT PAGE'S SCRIPTS HAVE NO NAMES: index.html promotes its inline text/x-flydiy tags with textContent (no sourceURL), so a
// profile node's url is the page. SCRIPTS maps a V8 scriptId to its repo file: the script's source (Debugger.getScriptSource) is
// matched on its first 400 characters against every .js under the repo's flyDiy/ (src, tools, vendor) - filled before the reading
const SCRIPTS = new Map();
const ownerOf = cf => {
  if (cf.scriptId && SCRIPTS.has(String(cf.scriptId))) { const f = SCRIPTS.get(String(cf.scriptId)); return /three(\.module)?(\.min)?\.js$|vendor\//.test(f) ? 'three/vendor: ' + f.split('/').pop() : f; }
  const u = cf.url || '';
  if (!u && cf.scriptId && String(cf.scriptId) !== '0') return 'inline script #' + cf.scriptId;   // a page script SCRIPTS could not name
  if (!u) return cf.functionName && /^\(/.test(cf.functionName) ? cf.functionName : '(native ' + (cf.functionName || '?') + ')';
  const m = u.match(/flyDiy\/(.+?)(\?|$)/) || u.match(/https?:\/\/[^/]+\/(.+?)(\?|$)/);
  const f = m ? m[1] : u; return /three(\.module)?(\.min)?\.js$|vendor\//.test(f) ? 'three/vendor: ' + f.split('/').pop() : f;
};
function profileOwners(prof) {
  const byId = new Map(prof.nodes.map(n => [n.id, n])), self = new Map();
  const dts = prof.timeDeltas || [], S = prof.samples || [];
  for (let i = 0; i < S.length; i++) { const dt = (dts[i + 1] != null ? dts[i + 1] : dts[i]) / 1000; self.set(S[i], (self.get(S[i]) || 0) + dt); }
  const own = new Map(), fn = new Map(); let total = 0, idle = 0;
  for (const [id, ms] of self) { const n = byId.get(id), cf = n.callFrame; total += ms;
    if (cf.functionName === '(idle)') { idle += ms; continue; }
    const o = ownerOf(cf); own.set(o, (own.get(o) || 0) + ms);
    const k = (cf.functionName || '(anon)') + ' ' + o + ':' + (cf.lineNumber + 1); fn.set(k, (fn.get(k) || 0) + ms); }
  // three's own time charged to its CALLER (A0 8 Dec, WS-154: whose updateMatrix?): for a node in three / a vendor file, the first
  // ancestor outside them names the owner; byCaller sums three's self time per caller file + function, threeFn per three function + caller
  const parent = new Map(); for (const n of prof.nodes) for (const c of (n.children || [])) parent.set(c, n.id);
  // (smoke 8 Dec 23:13: the inline scripts' frames carry NO url - they are named by SCRIPTS only; and a native GL call - drawElements,
  // uniform4fv - is three's work too: both pass through to the first frame that names a game file)
  const isThree = cf => /^three\/vendor|^\(native /.test(ownerOf(cf));
  const isGame = cf => { const o = ownerOf(cf); return !/^three\/vendor|^\(/.test(o) && o !== ''; };
  const byCaller = new Map(), threeFn = new Map();
  for (const [id, ms] of self) { const n = byId.get(id); if (!n || !isThree(n.callFrame)) continue; let p = parent.get(id), up = null;
    while (p != null) { const pn = byId.get(p); if (!pn) break; if (isGame(pn.callFrame)) { up = pn.callFrame; break; } p = parent.get(p); }
    const ck = up ? ownerOf(up) + ' ' + (up.functionName || '(anon)') : '(no caller)'; byCaller.set(ck, (byCaller.get(ck) || 0) + ms);
    const tk = (n.callFrame.functionName || '(anon)') + ' <- ' + ck; threeFn.set(tk, (threeFn.get(tk) || 0) + ms); }
  const sec = (prof.endTime - prof.startTime) / 1e6, perS = ms => r1(ms / sec);
  const top = (M, n) => [...M].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, ms]) => ({ k, msPerS: perS(ms) }));
  return { secs: r1(sec), busyMsPerS: perS(total - idle), idleMsPerS: perS(idle), owners: top(own, 25), functions: top(fn, 25), threeByCaller: top(byCaller, 20), threeFnByCaller: top(threeFn, 25) };
}
function traceThreads(T, secs) {
  const pn = new Map(), tn = new Map(), busy = new Map();
  for (const e of T) if (e.ph === 'M') { if (e.name === 'process_name') pn.set(e.pid, e.args.name); if (e.name === 'thread_name') tn.set(e.pid + ':' + e.tid, e.args.name); }
  // the top-level tasks only ('toplevel' slices can nest: merge each thread's intervals)
  const iv = new Map();
  for (const e of T) if (e.ph === 'X' && e.dur > 0) { const k = e.pid + ':' + e.tid; (iv.get(k) || iv.set(k, []).get(k)).push([e.ts, e.ts + e.dur]); }
  for (const [k, a] of iv) { a.sort((x, y) => x[0] - y[0]); let s = 0, c0 = -1, c1 = -1;
    for (const [b0, b1] of a) { if (b0 > c1) { if (c1 > c0) s += c1 - c0; c0 = b0; c1 = b1; } else if (b1 > c1) c1 = b1; } if (c1 > c0) s += c1 - c0; busy.set(k, s / 1000); }
  const rows = [...busy].map(([k, ms]) => { const [pid] = k.split(':'); return { thread: (pn.get(+pid) || 'pid ' + pid) + ' / ' + (tn.get(k) || 'tid ' + k.split(':')[1]), msPerS: r1(ms / secs) }; })
    .filter(r => r.msPerS >= 5).sort((a, b) => b.msPerS - a.msPerS);
  return { busyCores: r1(rows.reduce((s, r) => s + r.msPerS, 0) / 1000), threads: rows.slice(0, 20) };
}

(async () => {
  const res = { soft: SOFT, label: LABEL, repo: REPO, q: Q, size: SIZE, win: WIN, when: new Date().toISOString(), windows: {} };
  let trace = null;
  const rig = await require(path.join(__dirname, '..', 'page_rig.js')).start({ size: SOFT ? '960x540' : SIZE, cap: CAP, headed: !SOFT, needGpu: !SOFT, soft: SOFT, boot: 420,
    repo: REPO, name: 'steady-owners', q: Q, seed: { 'flydiy.wip': fs.readFileSync(CARD, 'utf8') } }).catch(e => { log('rig start: ' + (e && e.message)); return null; });
  if (!rig) process.exit(2);
  res.gpu = rig.gpu;
  rig.onEvent = m => { if (!trace) return; if (m.method === 'Tracing.dataCollected') for (const e of m.params.value) trace.ev.push(e); else if (m.method === 'Tracing.tracingComplete') trace.done(); };
  const state = () => rig.J(`(() => { let agl = null, v = null; try { agl = FLIGHT_PROBE.agl(); } catch (e) {} try { const s = FLIGHT_PROBE.sim(); v = s && s.v ? Math.hypot(s.v.x, s.v.y, s.v.z) : null; } catch (e) {}
    return { t: performance.now(), agl, v }; })()`);
  const window_ = async name => {
    const s0 = await state(); log(name + ' window: agl ' + r1(s0.agl) + ' m, speed ' + r1(s0.v) + ' m/s');
    await rig.cmd('Profiler.enable'); await rig.cmd('Profiler.setSamplingInterval', { interval: INTERVAL });
    let done = null; trace = { ev: [], done: () => done && done() }; const complete = new Promise(r => { done = r; });
    const st = await rig.cmd('Tracing.start', { transferMode: 'ReportEvents', traceConfig: { recordMode: 'recordAsMuchAsPossible', includedCategories: ['toplevel'], excludedCategories: ['*'] } });
    if (st && st.error) log('Tracing.start: ' + JSON.stringify(st.error));
    await rig.cmd('Profiler.start'); const t0 = await rig.ev('performance.now()');
    await sleep(WIN * 1000);
    const t1 = await rig.ev('performance.now()'); const p = await rig.cmd('Profiler.stop'); await rig.cmd('Tracing.end');
    await Promise.race([complete, sleep(60000)]); const T = trace.ev; trace = null;
    const s1 = await state(), W = { t0: Math.round(t0), t1: Math.round(t1), agl: [r1(s0.agl), r1(s1.agl)], speed: [r1(s0.v), r1(s1.v)] };
    const prof = p && (p.profile || (p.result && p.result.profile));
    if (prof) { fs.writeFileSync(path.join(OUT, name + '.cpuprofile'), JSON.stringify(prof)); W._prof = prof; } else W.main = { error: 'no profile' };
    { const fd = fs.openSync(path.join(OUT, name + '_trace.json'), 'w'); fs.writeSync(fd, '{"traceEvents":[');   // streamed: one JSON.stringify of
      for (let k = 0; k < T.length; k++) fs.writeSync(fd, (k ? ',\n' : '') + JSON.stringify(T[k]));                 // the whole trace overflowed V8's
      fs.writeSync(fd, ']}'); fs.closeSync(fd); }                                                                   // string (smoke 8 Dec 22:32)
    W.trace = traceThreads(T, (t1 - t0) / 1000);
    res.windows[name] = W; return W;
  };
  try {
    const goAt = await rig.ev('performance.now()'); await rig.fly({ tries: 8, coverMs: 900000, timeoutMs: 900000 });
    const flyAt = await rig.ev('performance.now()'); res.fly = { goAt: Math.round(goAt), flyingAt: Math.round(flyAt) };
    log('flying at ' + (flyAt / 1000).toFixed(1) + ' s (' + ((flyAt - goAt) / 1000).toFixed(1) + ' s after Go)');
    await window_('taxi');
    const tw = Date.now(); let s = await state();
    while (!(s.agl > AGL) && Date.now() - tw < 600000) { await sleep(2000); s = await state(); }
    if (s.agl > AGL) { await sleep(10000); await window_('cruise'); } else { res.windows.cruise = { error: 'agl ' + r1(s.agl) + ' m after 600 s (no climb-out: the autopilot?)' }; log(res.windows.cruise.error); }
    // name the page's scripts, then read the profiles
    try { const seen = new Map(), prev = rig.onEvent; rig.onEvent = m => { if (m.method === 'Debugger.scriptParsed') seen.set(String(m.params.scriptId), m.params); };
      await rig.cmd('Debugger.enable'); await sleep(2000); rig.onEvent = prev;
      const want = new Set(); for (const W of Object.values(res.windows)) if (W._prof) for (const n of W._prof.nodes) if (n.callFrame.scriptId && n.callFrame.scriptId !== '0') want.add(String(n.callFrame.scriptId));
      const idx = new Map(), walk = d => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) { if (!/^(node_modules|media|builds|\.git)$/.test(e.name)) walk(p); } else if (/\.js$/.test(e.name)) { try { const t = fs.readFileSync(p, 'utf8').trim().slice(0, 400); if (t.length >= 40 && !idx.has(t)) idx.set(t, path.relative(path.join(REPO, 'flyDiy'), p).split(path.sep).join('/')); } catch (e2) {} } } };
      walk(path.join(REPO, 'flyDiy')); let named = 0, asked = 0;
      for (const id of want) { const sp = seen.get(id); if (sp && sp.url && !/index\.html|dev\.html|\/$/.test(sp.url.split('?')[0])) continue; asked++;
        const g = await rig.cmd('Debugger.getScriptSource', { scriptId: id }); const src = g && (g.scriptSource || (g.result && g.result.scriptSource)); if (!src) continue;
        const f = idx.get(src.trim().slice(0, 400)); if (f) { SCRIPTS.set(id, f); named++; } }
      await rig.cmd('Debugger.disable'); res.scripts = { asked, named }; log('scripts: ' + named + ' of ' + asked + ' inline scripts named'); fs.writeFileSync(path.join(OUT, 'scripts.json'), JSON.stringify([...SCRIPTS])); }
    catch (e) { log('scripts: ' + (e && e.message)); }
    for (const W of Object.values(res.windows)) if (W._prof) { W.main = profileOwners(W._prof); delete W._prof; }
    // the flight log, then its slots over each window's frames
    const n = await rig.ev("window.__SOLOG = FLIGHT_REC.rec.logParts().join(''); __SOLOG.length");
    const fd = fs.openSync(path.join(OUT, 'flightlog.json'), 'w');
    for (let a = 0; a < n; a += 4000000) fs.writeSync(fd, await rig.ev(`__SOLOG.slice(${a}, ${a + 4000000})`)); fs.closeSync(fd);
    const L = JSON.parse(fs.readFileSync(path.join(OUT, 'flightlog.json'), 'utf8')), rows = AL.frames(L), SL = (L.header && L.header.slots) || [];
    for (const [name, W] of Object.entries(res.windows)) { if (W.error) continue;
      const R = rows.filter(r => r.t >= W.t0 && r.t < W.t1), secs = (W.t1 - W.t0) / 1000, dt = R.map(r => r.dt).filter(x => x === x);
      const slots = {}; for (const k of SL) { const a = R.map(r => r[k]).filter(x => x === x); if (a.length) slots[k] = { median: r1(q(a, 0.5)), p90: r1(q(a, 0.9)), msPerS: r1(a.reduce((x, y) => x + y, 0) / secs) }; }
      const col = k => { const a = R.map(r => r[k]).filter(x => x === x); return a.length ? r1(q(a, 0.5)) : null; };
      W.frames = { n: R.length, fps: r1(R.length / secs), median: r1(q(dt, 0.5)), p90: r1(q(dt, 0.9)), over50: dt.filter(x => x >= 54).length, over100: dt.filter(x => x >= 104).length,
        work: col('work'), calls: col('calls'), tris: col('tris'), gpu: col('gpu') };
      W.slots = slots;
      const sd = (L.events || []).filter(e => e[1] === 'sceneDetail' && e[0] >= W.t0 && e[0] < W.t1); if (sd.length) W.sceneDetail = { n: sd.length, last: sd[sd.length - 1][3] };
      const sl = Object.entries(slots).sort((a, b) => b[1].msPerS - a[1].msPerS).slice(0, 8).map(([k, v]) => k + ' ' + v.median).join(', ');
      log('OWNERS ' + LABEL + ' ' + name + ': fps ' + W.frames.fps + ' median ' + W.frames.median + ' ms p90 ' + W.frames.p90 + ' draws ' + W.frames.calls + ' gpu ' + W.frames.gpu +
        ' | busy cores ' + W.trace.busyCores + ' (' + W.trace.threads.slice(0, 5).map(t => t.thread.split(' / ').pop() + ' ' + t.msPerS).join(', ') + ')' +
        ' | main ' + (W.main.busyMsPerS || '-') + ' ms/s: ' + (W.main.owners || []).slice(0, 8).map(o => o.k.split('/').pop() + ' ' + o.msPerS).join(', ') + ' | slots ' + sl);
      log('THREE-BY-CALLER ' + name + ': ' + (W.main.threeByCaller || []).slice(0, 8).map(o => o.k.split('/').pop() + ' ' + o.msPerS).join(', ') + ' | updateMatrix* ' + (W.main.threeFnByCaller || []).filter(o => /^updateMatrix/.test(o.k)).slice(0, 5).map(o => o.k.split('<- ').pop().split('/').pop() + ' ' + o.msPerS).join(', ')); }
  } catch (e) { res.error = String(e && e.stack || e); log('FAILED ' + res.error); }
  fs.writeFileSync(path.join(OUT, 'steady.json'), JSON.stringify(res, null, 1));
  await rig.close(); process.exit(res.error ? 1 : 0);
})();

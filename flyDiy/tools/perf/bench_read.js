#!/usr/bin/env node
// bench_read.js - THE BENCH LOG, READ AGAINST THE TARGETS (PERF-LEAD 9 Dec; A0 for the user's Wed 20:00 bench: the GTX 1060
// first launch is THE MAIN BENCH from now on, and the 3080).
//
//   node tools/perf/bench_read.js <flydiy-flightlog-*.json[.gz]> [--md out.md] [--json out.json]
//
// One "Export my log" (the bug pill's menu, or the graphics flyout's 'flight log' row) holds everything; this reads it with
// the two readers that already exist (tools/analyze_log.js: the phases and the worst frames; tools/load_timeline.js: the
// loading milestones) and the log's own header, and prints ONE page:
//   - THE MACHINE: the GPU Chrome actually drew with (an Optimus laptop on its Intel iGPU shows here), the card's memory where
//     its name says it, the logical cores (no browser tells P- from E-cores: "hybrid unknown"), the memory Chrome reports
//     (navigator.deviceMemory: rounded, and capped at 8 by most Chrome builds - say so), the OS / browser, screen, DPR, canvas
//   - THE BUILD and THE PRESET with every setting, and the AA tier actually applied
//   - THE LOAD: page start -> garage up, the garage's first frame, the world ready behind the garage ('gf' events), Go ->
//     flying; the programs compiled; the texture MB uploaded; the download (network KB) and what came from the cache, the
//     slowest fetches (a disk stall on a failing SSD is a slow CACHE read, not the game: the log's resources say which)
//   - THE FRAMES per phase (garage = 'shed', stand, taxi, take-off, climb, cruise, descent, approach, landing): median, p95,
//     p99, worst, frames over 100 ms and over 1 s, the share at 30 fps
//   - THE FREEZES over 1 s with what the log names in them (long tasks and their scripts, program links, premises, uploads),
//     and the count over 100 ms
//   - THE TARGETS (A0 9 Dec): garage up < 60 s; the world ready behind the garage < 240 s; the taxi and the approach at a steady
//     30 (p95 <= 36 ms); no freeze over 1 s, the load included (long tasks from the page's start, frames after the reveal)
//   - A STEAM LINE: what this machine supports as a minimum / recommended row (the rules in flydiy-notes/BENCH-MACHINES.md)
'use strict';
const fs = require('fs'), path = require('path'), zlib = require('zlib'), os = require('os'), cp = require('child_process');
const argv = process.argv.slice(2), file = argv.find(a => !a.startsWith('--'));
const opt = k => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : null; };
if (!file) { console.error('usage: node tools/perf/bench_read.js <flightlog.json[.gz]> [--md out.md] [--json out.json]'); process.exit(2); }
const TOOLS = path.join(__dirname, '..');
const raw = fs.readFileSync(file); const L = JSON.parse((/\.gz$/i.test(file) ? zlib.gunzipSync(raw) : raw).toString('utf8'));
const H = L.header || {};
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bench-'));
const run = (tool, args) => { try { cp.execFileSync(process.execPath, ['--max-old-space-size=4096', path.join(TOOLS, tool)].concat(args), { stdio: ['ignore', 'ignore', 'pipe'], maxBuffer: 1 << 26 }); return true; } catch (e) { console.error(tool + ' failed: ' + String(e.stderr || e.message).slice(0, 300)); return false; } };
const AJ = path.join(tmp, 'a.json'), LJ = path.join(tmp, 'l.json'), TJ = path.join(tmp, 't.json');
const A = run('analyze_log.js', [file, '--json', AJ, '--worst', '60']) ? JSON.parse(fs.readFileSync(AJ, 'utf8')) : null;
const LT = run('load_timeline.js', [file, '--out', TJ, '--summary', LJ]) ? JSON.parse(fs.readFileSync(LJ, 'utf8')) : null;
const r1 = x => x == null || !isFinite(x) ? '-' : (Math.round(x * 10) / 10).toString();
const out = [], J = {};
const P = s => out.push(s);
// events: [t, kind, ms, detail]
const EV = (L.events || []).map(e => Array.isArray(e) ? { t: e[0], kind: e[1], ms: e[2], d: e[3] } : e);
const sOf = t => t == null ? null : t / 1000;

// ---- THE MACHINE -------------------------------------------------------------------------------------------------
const gpuName = (H.gpu && (H.gpu.unmaskedRenderer || H.gpu.renderer)) || '?';
const clean = String(gpuName).replace(/^ANGLE \((.*)\)$/, (m, x) => (x.split(', ')[1] || x)).replace(/\s*\(0x[0-9a-f]+\)/ig, '').replace(/\s+(Direct3D|D3D1|OpenGL|Vulkan|Metal)\S*.*$/i, '').trim();
const vram = (/\b(\d{1,2})\s?GB\b/i.exec(clean) || [])[1];
const integrated = /Intel|Radeon\(TM\) Graphics|Radeon Graphics|Vega \d+ Graphics|Adreno|Mali|Apple/i.test(clean) && !/Arc/i.test(clean);
const ua = H.ua || ''; const chrome = (/Chrome\/(\d+)/.exec(ua) || [])[1]; const osName = /Windows NT 10/.test(ua) ? 'Windows 10/11' : /Mac OS X/.test(ua) ? 'macOS' : /Android/.test(ua) ? 'Android' : /Linux/.test(ua) ? 'Linux' : '?';
J.machine = { gpu: clean, gpuRaw: gpuName, vramGB: vram ? +vram : null, integrated, cores: H.cores, memGB: H.memGB, os: osName, chrome: chrome ? +chrome : null,
  screen: H.screen, dpr: H.dpr, canvas: H.canvas, storage: H.storage || null };
P('# Bench log: ' + path.basename(file));
P('');
P('## The machine');
P('- GPU Chrome drew with: **' + clean + '**' + (integrated ? ' - AN INTEGRATED PART (on a laptop with an RTX: Chrome is not on the high-performance GPU)' : '') + (vram ? ' · ' + vram + ' GB of its own memory (from its name)' : ' · its memory not in its name'));
P('- CPU: ' + (H.cores || '?') + ' logical cores (the browser cannot tell P- from E-cores: hybrid unknown - see BENCH-MACHINES.md) · memory as Chrome reports it: ' + (H.memGB || '?') + ' GB (rounded; most Chrome builds cap it at 8)');
P('- ' + osName + ', Chrome ' + (chrome || '?') + ' · screen ' + (H.screen ? H.screen.w + 'x' + H.screen.h : '?') + ' at DPR ' + (H.dpr || '?') + ' · canvas ' + (H.canvas ? H.canvas.w + 'x' + H.canvas.h : '?'));
if (H.storage) P('- this origin\'s storage (the cache + the saved data): ' + r1(H.storage.usage / 1048576) + ' MB of ' + r1(H.storage.quota / 1073741824) + ' GB allowed');

// ---- THE BUILD AND THE PRESET ------------------------------------------------------------------------------------
J.build = { build: H.build, core: H.core, server: H.server };
J.gfx = H.gfx || null; J.aa = H.aa || null;
P('');
P('## The build and the preset');
P('- build ' + (H.build && (H.build.sha || H.build.build || JSON.stringify(H.build)).toString().slice(0, 60)) + (H.server ? ' · server ' + JSON.stringify(H.server).slice(0, 80) : ''));
if (H.gfx) P('- preset **' + H.gfx.preset + '**' + (H.gfx.build && H.gfx.build !== H.gfx.preset ? ' (budget ' + H.gfx.build + ')' : '') + ' · AA applied: ' + (H.aa || '?') + '\n- every setting: `' + Object.keys(H.gfx).filter(k => !/^(preset|build|pv)$/.test(k)).map(k => k + '=' + H.gfx[k]).join(' ') + '`');

// ---- THE LOAD ----------------------------------------------------------------------------------------------------
const miles = (LT && LT.milestones) || [];
const firstMile = re => { const m = miles.filter(x => re.test(x.name)).sort((a, b) => a.page - b.page)[0]; return m ? m.page : null; };
const garageUp = firstMile(/GARAGE READY/), firstFrame = firstMile(/^first frame/);
const gf = EV.filter(e => e.kind === 'gf');
const worldReady = gf.find(e => /the world ready behind the garage/.test(String(e.d)));
const goPress = gf.find(e => /^Go pressed/.test(String(e.d)));
const flying = (EV.filter(e => e.kind === 'reveal' && /flight/.test(String(e.d))).sort((a, b) => a.t - b.t)[0] || {}).t;
const rolloutAsked = firstMile(/loading screen up: rollout/);
const goT = goPress ? sOf(goPress.t) : rolloutAsked;
const res = (L.resources || []).map(r => ({ name: r[0], start: r[1], end: r[2], kb: r[3], kind: r[4], tx: r.length > 5 ? r[5] : null, via: r.length > 6 ? r[6] : null }));
const net = res.filter(r => r.tx == null ? true : r.tx > 0), cached = res.filter(r => r.tx === 0);
const slow = res.slice().sort((a, b) => (b.end - b.start) - (a.end - a.start)).slice(0, 8);
const prog = H.programs || {}, gd = H.gpuData || {};
J.load = { garageUpS: garageUp, firstFrameS: firstFrame, worldReadyS: worldReady ? sOf(worldReady.t) : null, worldReadyMs: worldReady ? worldReady.ms : null,
  goS: goT, flyingS: sOf(flying), goToFlyingS: goT != null && flying != null ? sOf(flying) - goT : null, goStepsLeft: goPress ? String(goPress.d) : null,
  programs: prog.links || null, programsAtFirstDraw: prog.drawnBeforeReady || null, texMBcompressed: gd.compressedMB, texMegapixels: gd.megapixels, bufferMB: gd.bufferMB,
  downloadMB: res.length ? +(res.reduce((s, r) => s + (r.tx != null ? r.tx / 1024 : r.kb), 0) / 1024).toFixed(1) : null,
  fetches: res.length, cacheHits: res.some(r => r.tx != null) ? cached.length : null, networkFetches: res.some(r => r.tx != null) ? net.length : null };
P('');
P('## The load (seconds on the page\'s clock)');
P('- garage up: **' + r1(garageUp) + ' s** (target < 60) · its first frame ' + r1(firstFrame) + ' s');
P('- the world ready behind the garage: **' + (worldReady ? r1(sOf(worldReady.t)) + ' s** (its run ' + r1(worldReady.ms / 1000) + ' s)' : 'not in this log** (Go came first, or no garage-first run)') + ' (target < 240)');
P('- Go -> flying: ' + (J.load.goToFlyingS != null ? '**' + r1(J.load.goToFlyingS) + ' s** (Go at ' + r1(goT) + ' s' + (goPress ? ', ' + goPress.d : '') + ')' : 'no flight in this log'));
P('- programs linked ' + (prog.links || '?') + ' (' + (prog.drawnBeforeReady || 0) + ' drawn before ready = linked at first draw) · textures uploaded ' + (gd.compressedMB != null ? gd.compressedMB + ' MB compressed, ' + gd.megapixels + ' megapixels' : '?') + ' · buffers ' + (gd.bufferMB != null ? gd.bufferMB + ' MB' : '?'));
P('- fetches ' + res.length + (J.load.cacheHits != null ? ': ' + J.load.networkFetches + ' from the network, ' + J.load.cacheHits + ' from the cache' : ' (this build does not say cache or network)') + ' · download ' + (J.load.downloadMB != null ? J.load.downloadMB + ' MB' : '?'));
if (slow.length) P('- the slowest fetches: ' + slow.map(r => r.name.split('/').pop().slice(0, 40) + ' ' + r1((r.end - r.start) / 1000) + ' s' + (r.tx === 0 ? ' (CACHE)' : r.tx > 0 ? ' (net ' + Math.round(r.tx / 1024) + ' KB)' : '')).join('; '));

// ---- THE FRAMES PER PHASE ----------------------------------------------------------------------------------------
P('');
P('## The frames per phase (ms between frames; a freeze counts)');
P('| phase | frames | s | median | p95 | p99 | worst | > 100 ms | > 1 s | at 30 fps |');
P('|---|---|---|---|---|---|---|---|---|---|');
J.phases = [];
for (const ph of (A && A.phases) || []) {
  const d = ph.dist || {}; const at30 = d.buckets ? d.buckets.filter(b => b.hi != null && b.hi <= 40).reduce((s, b) => s + b.n, 0) / (d.n || 1) : null;
  const row = { phase: ph.phase === 'shed' ? 'garage' : ph.phase, frames: ph.frames, s: ph.seconds, p50: d.p50, p95: d.p95, p99: d.p99, worst: d.worst, over100: d.over100, over1s: d.over1s, at30: at30 };
  J.phases.push(row);
  P('| ' + row.phase + ' | ' + row.frames + ' | ' + r1(row.s) + ' | ' + r1(row.p50) + ' | ' + r1(row.p95) + ' | ' + r1(row.p99) + ' | ' + r1(row.worst) + ' | ' + row.over100 + ' | ' + row.over1s + ' | ' + (at30 == null ? '-' : Math.round(at30 * 100) + ' %') + ' |');
}
P('(at 30 fps = frames under 40 ms: the 30 cap\'s 33.3 ms with its jitter)');

// ---- THE FREEZES -------------------------------------------------------------------------------------------------
const whatIn = w => (w.events || []).map(e => (e.kind || e[1]) + (e.ms ? ' ' + Math.round(e.ms) + ' ms' : '') + (e.d || e.detail ? ': ' + String(typeof (e.d || e.detail) === 'string' ? (e.d || e.detail) : JSON.stringify(e.d || e.detail)).slice(0, 70) : '')).slice(0, 5).join(' | ');
const big = ((A && A.worst) || []).filter(w => w.dt > 1000);
J.freezes = { over100: A ? A.over100N : null, over1s: big.map(w => ({ t: w.t / 1000, ms: w.dt, phase: w.phase, split: w.before && w.before.split, events: whatIn(w) })),
  longTasksOver1s: ((A && A.longTasks) || []).map(e => ({ t: e.t / 1000, ms: e.ms, loaf: e.loaf })) };
P('');
P('## The freezes');
P('- frames over 100 ms (after the reveal): ' + (A ? A.over100N : '?') + ' · over 1 s: ' + big.length + ' · long tasks over 1 s: ' + J.freezes.longTasksOver1s.length);
for (const w of big) P('  - ' + r1(w.t / 1000) + ' s, **' + Math.round(w.dt) + ' ms**, ' + w.phase + (w.before && w.before.split ? ' · the frame before: ' + JSON.stringify(w.before.split).slice(0, 90) : '') + (whatIn(w) ? ' · in it: ' + whatIn(w) : ''));
for (const e of J.freezes.longTasksOver1s.slice(0, 10)) P('  - long task at ' + r1(e.t) + ' s, ' + Math.round(e.ms) + ' ms' + (e.loaf && e.loaf.length ? ': ' + String(e.loaf[0]).slice(0, 140) : ''));

// ---- THE TARGETS -------------------------------------------------------------------------------------------------
const ph = k => J.phases.find(p => p.phase === k);
const T = [
  ['garage up under 60 s', garageUp != null ? garageUp < 60 : null, r1(garageUp) + ' s'],
  ['the world ready behind the garage under 240 s', worldReady ? sOf(worldReady.t) < 240 : null, worldReady ? r1(sOf(worldReady.t)) + ' s' : 'not reached in the garage'],
  ['taxi a steady 30 (p95 <= 36 ms)', ph('taxi') ? ph('taxi').p95 <= 36 : null, ph('taxi') ? 'median ' + r1(ph('taxi').p50) + ', p95 ' + r1(ph('taxi').p95) + ' ms' : 'no taxi'],
  ['approach a steady 30 (p95 <= 36 ms)', ph('approach') ? ph('approach').p95 <= 36 : null, ph('approach') ? 'median ' + r1(ph('approach').p50) + ', p95 ' + r1(ph('approach').p95) + ' ms' : 'no approach (a hand-flown descent shows as "descent")'],
  // the load counts too (the user 8 Dec, BIG FREEZES FIRST: "page unresponsive" while it loads is the worst of all): the long tasks over 1 s from
  // the page's start, and the frames over 1 s after the reveal
  ['no freeze over 1 s, the load included', big.length === 0 && J.freezes.longTasksOver1s.length === 0, J.freezes.longTasksOver1s.length + ' long tasks over 1 s (the worst ' + Math.round(Math.max(0, ...J.freezes.longTasksOver1s.map(e => e.ms))) + ' ms), ' + big.length + ' frames over 1 s after the reveal']];
J.targets = T.map(t => ({ what: t[0], ok: t[1], got: t[2] }));
P('');
P('## The targets (A0 9 Dec)');
for (const t of T) P('- ' + (t[1] == null ? 'n/a ' : t[1] ? 'MET ' : 'MISSED ') + t[0] + ': ' + t[2]);

// ---- A STEAM LINE ------------------------------------------------------------------------------------------------
const okAll = T.every(t => t[1] !== false);
P('');
P('## Steam (draft, this machine alone)');
P('- this machine ' + (okAll ? 'MEETS' : 'does NOT meet') + ' the targets on preset ' + (H.gfx ? H.gfx.preset : '?') + ': GPU ' + clean + (vram ? ' ' + vram + ' GB' : '') + ', ' + (H.cores || '?') + ' threads, RAM >= ' + (H.memGB || '?') + ' GB as Chrome says, ' + osName + ' + Chrome ' + (chrome || '?') +
  (J.load.downloadMB != null ? ', a first visit downloads ' + J.load.downloadMB + ' MB' : '') + (H.storage ? ', ' + r1(H.storage.usage / 1048576) + ' MB stored' : '') + '. The CPU model and the disk come from BENCH-MACHINES.md (the browser cannot read them).');

const text = out.join('\n') + '\n';
process.stdout.write(text);
if (opt('md')) fs.writeFileSync(opt('md'), text);
if (opt('json')) fs.writeFileSync(opt('json'), JSON.stringify(J, null, 1));
try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) {}

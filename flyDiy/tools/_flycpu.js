// _flycpu.js (Perf Lead 24 Dec, A0's lead: Dylan beats Brutus-1 on frame CPU in the air, 21-30 vs 31-35 ms on the 3080): THE FRAME'S CPU
// IN FLIGHT, profiled in node. A probe, not a gate. The page in node (tools/_page_node.js), a build, Roll out, the autopilot flies
// from HOME; once its phase leaves the ground (or after --maxwait frames), --warm frames, then a V8 CPU profile (inspector, in
// process) over --frames frames. V8 samples are REAL CPU even on the page's virtual clock (the ms books are not: they count clock reads).
//   node tools/_flycpu.js [--build builds/cessna172r_2026-11-08.json] [--query gfx=gamer] [--warm 300] [--frames 1800] [--maxwait 9000]
//        [--out <dir>] [--tag <name>] [--top 40] [--water <thr>]
// --water <thr> (24 Dec, A0: the float Cessna's physics at half real time on the water, World·water's 3080 A/B): a float build;
//   Roll out picks "On the water" in the Start-from chooser (#edLaunch), the hand takes the controls (setManual(true)) with the
//   throttle at <thr> (0 = floating still, 0.3 = a water taxi), and the window starts after --warm frames, with no wait to leave the ground.
//   The node page runs the physics inline (no ?simw worker), so its step is in the profile.
// Prints: the phases met, the profiled window's sim time and phase, the frame count, the top self / total functions (file:line),
// and the same by FILE (where the frame's CPU sits); writes <out>/<tag>.cpuprofile for a diff (tools/_cpuprof_top.js reads it).
'use strict';
const fs = require('fs'), path = require('path'), inspector = require('inspector');
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const BUILD = opt('build', 'builds/cessna172r_2026-11-08.json'), Q = opt('query', 'gfx=gamer');
const WARM = +opt('warm', 300), FR = +opt('frames', 1800), MAXW = +opt('maxwait', 9000), TOP = +opt('top', 40);
const OUT = opt('out', '.'), TAG = opt('tag', 'flycpu'), WATER = opt('water', null);
const post = (s, m, p) => new Promise((res, rej) => s.post(m, p || {}, (e, r) => e ? rej(e) : res(r)));
(async () => {
  const { openPage } = require('./_page_node.js');
  const st = BUILD && BUILD !== '-' ? { 'flydiy.wip': fs.readFileSync(path.join(__dirname, '..', BUILD), 'utf8') } : {};
  const P = await openPage({ quiet: true, storage: st, query: Q }); const W = P.win;
  await P.until(() => W.BOOT && W.BOOT.state === 'gone', 900000);
  W.document.getElementById('bGo').click();
  if (WATER != null) { await P.until(() => { const el = W.document.getElementById('edLaunch'); return !!(el && !el.hidden && el.querySelector('button[data-k="water"]')); }, 120000); W.document.getElementById('edLaunch').querySelector('button[data-k="water"]').click(); console.log('chooser: On the water'); }
  const tripDone = () => { const t = W.FLYDIY_TRIPS && W.FLYDIY_TRIPS[W.FLYDIY_TRIPS.length - 1]; return !!(t && t.kind === 'rollout' && t.done && W.BOOT.state === 'gone'); };
  await P.until(tripDone, 1800000);
  const FP = W.FLIGHT_PROBE, phase = () => { try { return String(FP.ap().phase || ''); } catch (e) { return '?'; } };
  const seen = []; let f = 0;
  const GROUND = /^(|\?|PARKED|STOPPED|TAXI|HOLD|LINEUP|LINE_UP|TAKEOFF|TAKEOFF_ROLL|ROLL|ROTATE)$/i;
  if (WATER != null) { await P.frames(60); FP.setManual(true); const I = W.FLYDIY_INPUT; if (I && I.setAxis) I.setAxis('throttle', +WATER); const s0 = FP.sim(); console.log('water: manual', FP.manual(), 'thr', I && I.axis ? I.axis('throttle') : '?', 'hydro', !!(s0 && s0.hydro)); }
  for (; WATER == null && f < MAXW; f++) { const ph = phase(); if (seen[seen.length - 1] !== ph) seen.push(ph); if (!GROUND.test(ph) && f > 60) break; await P.frames(1); }
  console.log('phases met:', seen.join(' > '), '| left the ground (by phase) after', f, 'frames');
  await P.frames(WARM);
  if (WATER != null) { try { const sp = FP.sim(); console.log('before the window: hydro', !!sp.hydro, 'onG', sp.wheelsOnGround ? sp.wheelsOnGround() : '?'); } catch (e) {} }
  const s = new inspector.Session(); s.connect();
  await post(s, 'Profiler.enable'); await post(s, 'Profiler.setSamplingInterval', { interval: 200 }); await post(s, 'Profiler.start');
  const t0 = FP.sim().t, ph0 = phase(), c0 = process.cpuUsage(), w0 = Date.now();
  await P.frames(FR);
  const { profile } = await post(s, 'Profiler.stop'); const cu = process.cpuUsage(c0), wall = Date.now() - w0;
  fs.mkdirSync(OUT, { recursive: true }); const pf = path.join(OUT, TAG + '.cpuprofile'); fs.writeFileSync(pf, JSON.stringify(profile));
  console.log('window:', FR, 'frames, sim t', (+t0).toFixed(1), '->', (+FP.sim().t).toFixed(1), 's, phase', ph0, '->', phase(),
    '| process CPU', ((cu.user + cu.system) / 1000).toFixed(0), 'ms =', ((cu.user + cu.system) / 1000 / FR).toFixed(2), 'ms a frame | wall', wall, 'ms');
  // the tops
  const N = profile.nodes, byId = new Map(N.map(n => [n.id, n])), self = new Map(), parent = new Map();
  for (const n of N) for (const c of (n.children || [])) parent.set(c, n.id);
  const dt = profile.timeDeltas || [], cnt = new Map();
  for (let i = 0; i < profile.samples.length; i++) cnt.set(profile.samples[i], (cnt.get(profile.samples[i]) || 0) + (dt[i] || 0) / 1000);
  const key = n => { const c = n.callFrame; return (c.functionName || '(anon)') + ' ' + path.basename(c.url || '') + ':' + (c.lineNumber + 1); };
  const fileOf = n => path.basename(n.callFrame.url || '') || '(' + (n.callFrame.functionName || 'native') + ')';
  const S = new Map(), T = new Map(), F = new Map(); let tot = 0;
  for (const [id, ms] of cnt) {
    const n = byId.get(id); tot += ms; S.set(key(n), (S.get(key(n)) || 0) + ms); F.set(fileOf(n), (F.get(fileOf(n)) || 0) + ms);
    const met = new Set(); for (let x = id; x != null; x = parent.get(x)) { const k = key(byId.get(x)); if (!met.has(k)) { met.add(k); T.set(k, (T.get(k) || 0) + ms); } }
  }
  const pr = (m, n) => [...m].sort((a, b) => b[1] - a[1]).slice(0, n).forEach(([k, v]) => console.log('  ' + v.toFixed(1).padStart(9) + ' ' + (v / FR).toFixed(3).padStart(7) + ' ms/fr  ' + k));
  console.log('sampled', tot.toFixed(0), 'ms =', (tot / FR).toFixed(2), 'ms a frame');
  console.log('-- by FILE (self)'); pr(F, 25);
  console.log('-- by self'); pr(S, TOP);
  console.log('-- by total'); pr(T, TOP);
  console.log('profile:', pf);
  process.exit(0);
})().catch(e => { console.error(e && e.stack || e); process.exit(1); });

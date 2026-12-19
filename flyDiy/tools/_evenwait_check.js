#!/usr/bin/env node
// GATE EVENWAIT (perf lead, 16 Dec 2026) - app.js PACE's even wait (?evenwait=1, off by default): under the 30 cap a frame of 17-31 ms
// of work is followed by a frame on time, not by one a whole refresh late. The PACE block and the loop's head are lifted as written and
// driven by a modelled browser: a refresh pends while the page works and fires the moment it stops, else it comes 16.7 ms (or the
// screen's own) after the last one; a timer fires when asked, plus its own lateness. What must hold:
//   1. THE FAULT IS THERE with the switch off (the 16 Dec logs: 18-24 % late low over the forest) - or this gate proves nothing;
//   2. switched on, the same work: under 1 % late, the mean still 30, the steps owed still the wall's;
//   3. a screen whose refreshes fit (light work at 60 / 120 / 144 Hz) sets no timer and draws the same frames as before;
//   4. the 60 cap and 'off' set no timer; work past 33 ms is not made worse; a rig's clock is never touched.
//   PACE_SOURCE=<app.js> node tools/_evenwait_check.js   (another app.js: the planted faults)
'use strict';
const fs = require('fs'), path = require('path');
const src = fs.readFileSync(process.env.PACE_SOURCE || path.join(__dirname, '..', 'src', 'viewer', 'app.js'), 'utf8');
const END = '    W.FLYDIY_PACE = api;\n    return api;\n  })();', a = src.indexOf('  const PACE = (() => {'), b = src.indexOf(END, a);
const h0 = src.indexOf('  let evenT = 0, evenRun = false;'), h1 = src.indexOf('    if (FR) FR.begin(ts, pc);', h0);
let fails = 0; const verdict = (ok, l) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + l); };
verdict(a > 0 && b > a && h0 > 0 && h1 > h0, 'the PACE block and the loop\'s head are in app.js');
if (fails) { console.log('GATE EVENWAIT: FAIL'); process.exit(1); }
const pace = src.slice(a, b + END.length), head = src.slice(h0, h1);
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

function run({ on, work, hz = 60, fps = 30, rig = false, seconds = 60, jitter = 0.8 }) {
  seed = 7;
  const clk = { t: 100 }, q = { raf: null, timer: null }, draws = []; let steps = 0, timers = 0, lastTick = 100;
  const window = { navigator: { webdriver: rig, userAgent: 'Chrome' }, location: { search: on ? '?evenwait=1' : '' },
    localStorage: { getItem: () => JSON.stringify({ pv: 16, fps, fpsOwn: true }) } };
  const performance = { now: () => clk.t }, document = { hidden: false };
  const requestAnimationFrame = f => { q.raf = f; };
  const setTimeout = (f, ms) => { timers++; q.timer = { f, at: clk.t + ms + jitter * rnd() + 0.2 }; return timers; };
  const clearTimeout = () => { q.timer = null; };
  const drawn = (ts, pc) => { draws.push(ts); steps += pc.steps; clk.t += work(draws.length); };
  const loop = new Function('window', 'performance', 'document', 'requestAnimationFrame', 'setTimeout', 'clearTimeout', 'drawn',
    pace + '\n  const perfNow = () => performance.now(), POSE_LERP = { back() {} };\n' + head + '\n    drawn(ts, pc);\n  }\n  return loop;')(window, performance, document, requestAnimationFrame, setTimeout, clearTimeout, drawn);
  loop(clk.t);
  const iv = 1000 / hz;
  while (clk.t < 100 + seconds * 1000) {
    // the next refresh: one interval after the last, or at once if the page was busy past it (off the grid from there: the logs)
    const tr = Math.max(lastTick + iv, clk.t), tt = q.timer ? q.timer.at : Infinity;
    if (tt < tr) { clk.t = Math.max(clk.t, tt); const f = q.timer.f; q.timer = null; f(); }
    else { clk.t = tr + (tr > lastTick + iv ? 0.5 : 0); lastTick = clk.t; const f = q.raf; q.raf = null; f(clk.t); }
  }
  const g = draws.slice(31).map((t, i) => t - draws[i + 30]), span = draws[draws.length - 1] - draws[30];
  return { late: g.filter(x => x > 41.7).length / g.length, short: g.filter(x => x < 25).length / g.length, fps: 1000 * g.length / span, timers, draws,
    simErr: steps / 60 - (draws[draws.length - 1] - draws[0]) / 1000 };
}
const pct = x => (100 * x).toFixed(1) + ' %';
const mixed = n => 20 + 11 * Math.abs(Math.sin(n * 0.7)) + (n % 4 ? 0 : 3);       // 20-34 ms, the forest pass
const off = run({ on: false, work: mixed }), on = run({ on: true, work: mixed });
verdict(off.late > 0.12, 'the fault is there with the switch off: ' + pct(off.late) + ' late, ' + pct(off.short) + ' short');
verdict(on.late < 0.01 && on.short < 0.01, 'switched on, the same work: ' + pct(on.late) + ' late, ' + pct(on.short) + ' short (' + on.timers + ' timers)');
verdict(Math.abs(on.fps - 30) < 0.3 && Math.abs(on.simErr) < 0.1, 'the mean stays 30 (' + on.fps.toFixed(2) + ') and the game keeps the wall\'s time (' + on.simErr.toFixed(3) + ' s)');
for (const hz of [60, 120, 144]) {
  const x = run({ on: false, work: () => 5, hz }), y = run({ on: true, work: () => 5, hz });
  verdict(y.timers === 0 && JSON.stringify(x.draws) === JSON.stringify(y.draws), 'light work at ' + hz + ' Hz: no timer, the same frames');
}
for (const fps of [60, 'off']) { const y = run({ on: true, work: mixed, fps }); verdict(y.timers === 0, 'fps ' + fps + ': no timer'); }
const ho = run({ on: false, work: () => 40 }), hn = run({ on: true, work: () => 40 });
verdict(hn.fps >= ho.fps - 0.05, 'work past 33 ms is not made worse (' + ho.fps.toFixed(1) + ' to ' + hn.fps.toFixed(1) + ' fps)');
verdict(run({ on: true, work: mixed, rig: true }).timers === 0, 'a rig\'s clock is never touched');
// the menu's row (the user, 16 Dec): 'smoother timing', free, off by default; the real apply line run on a stand-in clock
{ const g = fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'gfx_settings.js'), 'utf8');
  verdict(/\{ k: 'evenwait', label: 'smoother timing', free: true, def: 'off'/.test(g) && (g.match(/rows: \[[^\]]*'evenwait'/g) || []).length === 2, 'the graphics menu has the row in both its lists, off by default');
  const line = (g.match(/^ *if \(W\.FLYDIY_PACE && typeof W\.FLYDIY_PACE\.evenWait.*$/m) || [''])[0], calls = [], S = { evenwait: 'off' };
  const go = new Function('W', 'S', 'applied', line), ap = {}, W = { FLYDIY_PACE: { evenWait: x => calls.push(x) } };
  for (const v of ['off', 'off', 'on', 'on', 'off']) { S.evenwait = v; go(W, S, ap); }
  verdict(JSON.stringify(calls) === '[true,false]', 'picked on, then off: the clock is told once each; an untouched off never overrides ?evenwait=1 (' + JSON.stringify(calls) + ')'); }
console.log('GATE EVENWAIT: ' + (fails ? 'FAIL' : 'PASS'));
process.exit(fails ? 1 : 0);

#!/usr/bin/env node
// GATE PACETRAP (perf lead, 29 Dec 2026; WS-837) - app.js PACE's trap (?pacetrap=1, off by default): under the 30 cap a picture that
// ends 0-5 ms BEFORE its wanted refresh is not shown a whole refresh late. The PACE block and the loop's head are lifted as written and
// driven by a modelled browser (the evenness study 29 Dec, 2.5): a refresh that passed while the page worked is handed out the moment
// it stops, with its OWN (old) time; a refresh that comes under 2.5 ms after a drawn picture left the page is skipped (that picture is
// still on its way); a picture is shown at the first refresh 0.5 ms or more after its work ends. What must hold:
//   1. THE FAULT IS THERE with the switch off (the forest's mixed 20-34 ms work: pictures ending just before the wanted refresh) - or
//      this gate proves nothing (master's app.js through PACE_SOURCE: rows 2 fail, the behaviour rows run whatever the text row says);
//   2. switched on, the same work: under 5 % shown late (what is left is work past 33 ms), the recorder's gain no more than 2 points over
//      the gain in what is shown (the taken time never flatters it), the mean still 30, the steps owed still the wall's, the trap counted;
//   3. a prompt refresh is never taken: light work at 60 / 120 / 144 Hz draws the same frames on and off (and the CONTROL: the same
//      code without its lateness test DOES change them at 144 Hz - or row 3 proves nothing);
//   4. work that ends just before the refresh back to back (31.5-33 ms) and work past 33 ms are not made worse; the 60 cap and 'off' never take one; a rig's clock
//      is never touched; the loop gives the recorder the taken time.
//   PACE_SOURCE=<app.js> node tools/_pacetrap_check.js   (another app.js: the planted faults)
'use strict';
const fs = require('fs'), path = require('path');
const src = fs.readFileSync(process.env.PACE_SOURCE || path.join(__dirname, '..', 'src', 'viewer', 'app.js'), 'utf8');
const END = '    W.FLYDIY_PACE = api;\n    return api;\n  })();', a = src.indexOf('  const PACE = (() => {'), b = src.indexOf(END, a);
const h0 = src.indexOf('  let evenT = 0, evenRun = false;'), h1 = src.indexOf('    if (FR) FR.begin(ts, pc);', h0);
let fails = 0; const verdict = (ok, l) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + l); };
verdict(a > 0 && b > a && h0 > 0 && h1 > h0, 'the PACE block and the loop\'s head are in app.js');   // (only this row stops the gate: the rest need the block)
if (fails) { console.log('GATE PACETRAP: FAIL'); process.exit(1); }
const PACE_SRC = src.slice(a, b + END.length), head = src.slice(h0, h1);
const LATE_TEST = 'now - ts >= TRAP.late';
verdict(PACE_SRC.includes(LATE_TEST) && head.includes('if (pc.trapAt) ts = pc.trapAt;'), 'the trap\'s lateness test is in PACE and the loop takes the given time before the recorder');
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

function run({ on, work, hz = 60, fps = 30, rig = false, seconds = 60, pace = PACE_SRC }) {
  seed = 7;
  const iv = 1000 / hz, V = k => 100 + k * iv, PIPE = 2.5, PRES = 0.5;
  const clk = { t: 100 }, q = { raf: null }, draws = [], shown = []; let steps = 0, served = 0, lastEnd = -1e9;
  const window = { navigator: { webdriver: rig, userAgent: 'Chrome' }, location: { search: on ? '?pacetrap=1' : '' },
    localStorage: { getItem: () => JSON.stringify({ pv: 16, fps, fpsOwn: true }) } };
  const performance = { now: () => clk.t }, document = { hidden: false };
  const requestAnimationFrame = f => { q.raf = f; };
  const setTimeout = () => 0, clearTimeout = () => {};
  const drawn = (ts, pc) => { draws.push(ts); steps += pc.steps; clk.t += work(draws.length); lastEnd = clk.t;
    shown.push(Math.ceil((clk.t + PRES - 100) / iv - 1e-9)); };   // the refresh it is shown at
  const loop = new Function('window', 'performance', 'document', 'requestAnimationFrame', 'setTimeout', 'clearTimeout', 'drawn',
    pace + '\n  const perfNow = () => performance.now(), POSE_LERP = { back() {} };\n' + head + '\n    drawn(ts, pc);\n  }\n  return { loop, PACE };')(window, performance, document, requestAnimationFrame, setTimeout, clearTimeout, drawn);
  loop.loop(clk.t);
  while (clk.t < 100 + seconds * 1000) {
    const f = q.raf; q.raf = null; if (!f) break;
    const missed = Math.floor((clk.t - 100) / iv + 1e-9);                  // the last refresh at or before now
    if (missed > served) { served = missed; clk.t += 0.1; f(V(missed)); continue; }   // an old refresh, handed out late
    let k = served + 1; if (V(k) - lastEnd < PIPE && V(k) > lastEnd) k++;  // a drawn picture still on its way: that refresh skipped
    served = k; clk.t = V(k) + 0.3; f(V(k));
  }
  const g = shown.slice(31).map((s, i) => (s - shown[i + 30]) * iv), d = draws.slice(31).map((t, i) => t - draws[i + 30]);
  const span = draws[draws.length - 1] - draws[30];
  return { late: g.filter(x => x > 41.7).length / g.length, lateTs: d.filter(x => x > 41.7).length / d.length, fps: 1000 * d.length / span, draws,
    n: loop.PACE.paceTrap ? loop.PACE.paceTrap().n : 0, simErr: steps / 60 - (draws[draws.length - 1] - draws[0]) / 1000 };
}
const pct = x => (100 * x).toFixed(1) + ' %';
const mixed = n => 20 + 11 * Math.abs(Math.sin(n * 0.7)) + (n % 4 ? 0 : 3);    // 20-34 ms, the forest pass
const off = run({ on: false, work: mixed }), on = run({ on: true, work: mixed });
verdict(off.late > 0.12 && off.lateTs > 0.12, 'the fault is there with the switch off: ' + pct(off.late) + ' shown late (' + pct(off.lateTs) + ' by the frames\' times)');
verdict(on.late < 0.05 && on.n > 0, 'switched on, the same work: ' + pct(on.late) + ' shown late, ' + on.n + ' old refreshes taken');
verdict(off.lateTs - on.lateTs <= off.late - on.late + 0.02, 'the recorder does not flatter the gain: ' + pct(off.lateTs) + ' to ' + pct(on.lateTs) + ' late by the frames\' times, ' +
  pct(off.late) + ' to ' + pct(on.late) + ' shown (the frames\' times read work past 33 ms short in both: a pair reads the shown pictures too)');
verdict(Math.abs(on.fps - 30) < 0.3 && Math.abs(on.simErr) < 0.1, 'the mean stays 30 (' + on.fps.toFixed(2) + ') and the game keeps the wall\'s time (' + on.simErr.toFixed(3) + ' s)');
for (const hz of [60, 120, 144]) {
  const x = run({ on: false, work: () => 5, hz }), y = run({ on: true, work: () => 5, hz });
  verdict(y.n === 0 && JSON.stringify(x.draws) === JSON.stringify(y.draws), 'light work at ' + hz + ' Hz: no refresh taken, the same frames');
}
const mut = PACE_SRC.replace(LATE_TEST, 'now - ts >= 0');
const mx = run({ on: false, work: () => 5, hz: 144 }), my = run({ on: true, work: () => 5, hz: 144, pace: mut });
verdict(my.n > 0 && JSON.stringify(mx.draws) !== JSON.stringify(my.draws), 'CONTROL: without the lateness test a prompt refresh at 144 Hz IS taken (' + my.n + ' times): row 3 can fail');
const edge = () => 31.5 + 1.5 * rnd();                                          // 31.5-33 ms back to back: the page's own limit, not the trap
const mo = run({ on: false, work: edge }), mn = run({ on: true, work: edge });
verdict(mn.late <= mo.late + 0.005 && Math.abs(mn.fps - 30) < 0.5, 'work ending just before the refresh, back to back, is not made worse: ' + pct(mo.late) + ' to ' + pct(mn.late) + ' shown late');
const ho = run({ on: false, work: () => 40 }), hn = run({ on: true, work: () => 40 });
verdict(hn.fps >= ho.fps - 0.05, 'work past 33 ms is not made worse (' + ho.fps.toFixed(1) + ' to ' + hn.fps.toFixed(1) + ' fps)');
for (const fps of [60, 'off']) { const y = run({ on: true, work: edge, fps }); verdict(y.n === 0, 'fps ' + fps + ': no refresh taken'); }
verdict(run({ on: true, work: edge, rig: true }).n === 0, 'a rig\'s clock is never touched');
console.log('GATE PACETRAP: ' + (fails ? 'FAIL (' + fails + ')' : 'PASS'));
process.exit(fails ? 1 : 0);

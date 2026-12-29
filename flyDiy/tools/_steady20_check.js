'use strict';
// GATE STEADY20 - THE EVEN 20 UNDER THE 30 CAP (the user, 14 Dec via A0; the 1660 Ti log's mark 5: "feels choppy even though fps
// says 22"). app.js PACE's STEADY-20 block and frame() run in a vm against a modelled 60 Hz screen: rAF fires on each refresh the
// page is free for, a frame keeps the page busy for its cost C ms. At the 30 cap a frame over 33 ms waits for the 3rd refresh -
// 33 / 50 by turns, or all 50 - and the block must answer with an EVEN 20 (every interval 50 ms, three solver steps), try 30 again
// after 10 s (doubling on a miss) and keep 30 once the frame fits; never under 'auto' / 60 / off, never with the row off.
const fs = require('fs'), path = require('path'), vm = require('vm');
const src = fs.readFileSync(process.env.PACE_SOURCE || path.join(__dirname, '../src/viewer/app.js'), 'utf8');
let fails = 0; const ok = (c, msg, extra) => { console.log((c ? '  ok   ' : '  FAIL ') + msg + (!c && extra !== undefined ? '  (' + extra + ')' : '')); if (!c) fails++; };
console.log('GATE STEADY20');
const P0 = src.indexOf('  const PACE = (() => {'), a = src.indexOf('    const ST = {', P0), b = src.indexOf('    // the sim is not running', a);
ok(P0 > 0 && a > P0 && b > a && src.slice(a, b).indexOf('function frame(ts)') > 0, 'the STEADY-20 block sits in PACE, before frame()');
const code = src.slice(a, b);
function clock(mode, opt) {
  opt = opt || {};
  const P = { legacy: false, mode, cap: mode === 'auto' ? 60 : (mode === 'off' ? 60 : mode), lastT: 0, due: 0, acc: 0, stats: { stalls: 0, guarded: 0 }, lastPhys: 0, stepMs: 0, otherMs: 0, hiddenT: -1,
              iv: [], hist: [], trial: null, simW: 0, wallW: 0, droppedS: 0, frz: { n: 0, maxMs: 0, lastT: 0, away: 0 } };
  const ev = [];
  const W = { location: { search: opt.q || '' }, FLIGHT_REC: { event: (k, ms, d) => ev.push([k, d]) } };
  const c = { P, W, STALL_MS: 250, HOLD_MAX: 300000, performance: { now: () => 0 }, Math,
              capOf: () => (P.mode === 'auto' ? P.cap : P.mode === 'off' ? 0 : +P.mode || 0) };
  vm.createContext(c); vm.runInContext(code + '\nthis.frame = frame; this.ST = ST; this.stWork = stWork;', c);
  return { c, P, ev };
}
// the screen: refreshes every 1000/hz ms; the page takes rAF only when free; costOf(t) the frame's cost at time t
function play(k, seconds, costOf, hz, t0, step) {
  hz = hz || 60; const per = 1000 / hz, out = []; let busy = 0, t = t0 || 1000;
  const end = t + seconds * 1000;
  for (; t < end; t += per) {
    if (t < busy) continue;
    const p = k.c.frame(t);
    if (p) { const w = costOf(t) + (step || 0) * p.steps; k.c.stWork(w); out.push({ t, steps: p.steps, cap: k.c.ST.cap || 30 }); busy = t + w; }
  }
  return { out, t };
}
const ivs = o => o.slice(1).map((x, i) => x.t - o[i].t);
// 1. a frame of 38 ms at the 30 cap: every frame lands on the 3rd refresh (50 ms) - all missed - the even 20 within the window
{
  const k = clock(30), r = play(k, 30, () => 38);
  const down = r.out.findIndex(f => f.cap === 20), tDown = down >= 0 ? (r.out[down].t - 1000) / 1000 : null;
  ok(down > 0 && tDown <= 11.5, '1 38 ms frames at the 30 cap (all 50 ms): the even 20 within the 10 s window', 'went at ' + tDown + ' s');
  const at20 = r.out.filter(f => f.cap === 20), iv20 = ivs(at20).filter(x => x < 60);
  ok(at20.length > 50 && iv20.every(x => Math.abs(x - 50) < 0.5) && at20.every(f => f.steps === 3), '1 ...at 20 every interval is 50 ms and every frame three solver steps (the game\'s time unchanged)', JSON.stringify(iv20.slice(0, 8)));
  const e20 = k.ev.filter(e => e[0] === 'pace' && e[1].to === 20);
  ok(e20.length >= 1 && e20[0][1].missed >= 0.7, "1 ...and the flight log has a 'pace' event { to: 20, missed }", JSON.stringify(e20[0]));
  // the trial: 10 s after the drop, 60 frames at 30 - they miss again - back to 20, the next hold 20 s
  const trials = k.ev.filter(e => e[0] === 'pace' && e[1].trial);
  ok(trials.length >= 1 && trials[0][1].to === 20 && trials[0][1].holdS === 20, '1 ...a trial of 30 after 10 s misses and goes back to 20, the next hold doubled to 20 s', JSON.stringify(trials));
}
// 2. 33 / 50 by turns (a frame of 34-40 ms alternating with 28 ms - over 70 % missed? no: half) stays at 30; 75 % missed goes
{
  let i = 0; const k = clock(30), r = play(k, 30, () => (i++ % 2 ? 28 : 38));
  ok(r.out.every(f => f.cap === 30), '2 frames missing half their refreshes (33 / 50 by turns) stay at 30 (the bar is 70 %)', r.out.filter(f => f.cap === 20).length + ' at 20');
  let j = 0; const k2 = clock(30), r2 = play(k2, 30, () => (j++ % 4 === 0 ? 28 : 38));
  ok(r2.out.some(f => f.cap === 20), '2 ...three in four missed goes to the even 20');
}
// 3. the frame fits again (25 ms): the next trial keeps 30, and 30 stays
{
  const k = clock(30); let cost = 38; const r = play(k, 25, () => cost); cost = 25; const r2 = play(k, 60, () => cost, 60, r.t);
  const last = r2.out.slice(-200);
  ok(r.out.some(f => f.cap === 20) && last.every(f => f.cap === 30) && ivs(last).every(x => Math.abs(x - 33.3) < 1), '3 once the frame fits (25 ms) the next trial keeps 30 and every interval is 33 ms again');
  ok(k.ev.some(e => e[0] === 'pace' && e[1].to === 30), "3 ...with a 'pace' event { to: 30 }");
}
// 4. a 30 that holds (30 ms frames, every refresh pair met) never goes to 20
{ const k = clock(30), r = play(k, 120, () => 30); ok(r.out.every(f => f.cap === 30) && k.ev.length === 0, '4 a frame that fits 33 ms never goes to 20 (120 s)'); }
// 5. only under the player's 30: auto, 60 and uncapped never; the row off (steady(false)) and ?steady=0 never
{
  const modes = ['auto', 60, 'off'].map(m => { const k = clock(m); play(k, 30, () => 38); return k.c.ST.cap; });
  ok(modes.every(c => !c), '5 auto / 60 / uncapped never take the even 20', JSON.stringify(modes));
  const kq = clock(30, { q: '?steady=0' }); play(kq, 30, () => 38);
  ok(!kq.c.ST.cap && kq.c.ST.on === false, '5 ...nor ?steady=0');
  const steadyFn = /steady: on => \{ ST\.on = !!on; if \(!ST\.on\) \{ ST\.cap = 0;/.test(src);
  ok(steadyFn, "5 ...and FLYDIY_PACE.steady(false) (the menu's row) turns it off and drops a 20 at once");
}
// 6. a stall or a tab away is no reading: 20 s of 400 ms stalls never decide
{ const k = clock(30), r = play(k, 30, () => 400); ok(!r.out.some(f => f.cap === 20), '6 stalls (400 ms frames) are no reading: no even 20 from them'); }
// 6b. ONLY WHERE A 20 HOLDS: 15 ms + 16 ms a solver step (GATE PACE's runaway) - 47 ms at 30, 63 ms at 20: never the 20; and a 20
// that turns out not to hold (the frame grew to 70 ms at 20) leaves it within a batch, with a 'pace' { to: 30, cantHold } event
{
  const k = clock(30); k.P.stepMs = 16; const r = play(k, 40, () => 15, 60, 1000, 16);
  ok(!r.out.some(f => f.cap === 20), '6b a frame of 15 ms + 16 ms solver steps (47 ms at 30, 63 at 20) never takes the 20 (it would miss 20 too)');
  const k2 = clock(30); let cost = 38; const r2 = play(k2, 14, () => cost); const went = r2.out.some(f => f.cap === 20); cost = 70; play(k2, 6, () => cost, 60, r2.t);
  ok(went && !k2.c.ST.cap && k2.ev.some(e => e[1].cantHold), '6b ...and a 20 the frame outgrows (70 ms) is left within a batch, said by a cantHold event', JSON.stringify(k2.ev.slice(-1)));
}
// 7. the wiring: the menu's row, its apply, the render scale left alone
{
  const g = fs.readFileSync(path.join(__dirname, '../src/viewer/gfx_settings.js'), 'utf8');
  ok(/\{ k: 'steady', label: 'steady 20', free: true, steps: \[\s*\{ v: 'on'/.test(g) && /W\.FLYDIY_PACE\.steady\(S\.steady !== 'off'\)/.test(g), "7 the graphics menu's 'steady 20' row (free, on by default) drives FLYDIY_PACE.steady");
  ok(!/ST\.cap[^;\n]*tellScale\(\)/.test(code) && /const cap = \(ST\.cap && P\.mode === 30\) \? ST\.cap : capOf\(\)/.test(src), '7 the even 20 is the frame clock\'s alone: the render scale is never told (no picture size change), capOf / budgetMs keep the 30');
}
console.log('GATE STEADY20: ' + (fails ? 'FAIL (' + fails + ')' : 'PASS'));
process.exit(fails ? 1 : 0);

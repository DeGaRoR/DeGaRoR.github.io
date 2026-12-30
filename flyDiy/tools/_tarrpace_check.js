'use strict';
// GATE TARRPACE (Game 30 Dec, WS-866 - the off-page hitch: the town's texture-array pack queued its page draws as setTimeout(0)s
// ALL AT ONCE, 6-15 ms each, run back to back; on the 3080 no picture got in until Chrome's ~100 ms starvation guard, three
// pictures of 117-134 ms in a row). house_tarr.js packOff + tarrPace, cut out as GATE PACKINPUTS cuts them, in a vm with a
// fake clock: requestAnimationFrame frames and setTimeout tasks the gate runs itself.
//  T1 PACED (window.FLYDIY_FLIGHT_SEEN true, the page visible, rAF there): ONE draw per frame, none before the first frame,
//     in the order asked; the pack resolves with every layer, the queue empty.
//  T2 UNPACED (the flag absent - a loading screen, the garage): every draw in the first round of tasks, no frame needed (today's).
//  T3 HIDDEN page: today's, as T2.
//  T4 PACED, then the screen comes up after two draws (the flag false): what is left goes in the next round of tasks, no frame
//     needed, in order; nothing stranded (queue empty), the pack resolves.
//  T5 PACED, then window.__tarrPace.flush() (a caller that needs the town now): the same as T4.
//  T6 PACED, the frame never comes (the page hid between the arm and the frame): the 500 ms watchdog runs it.
// LIVE CONTROL: the same checks on today's line (the here-draw as a plain setTimeout(0)) - T1 must FAIL there (all at once).
const fs = require('fs'), path = require('path'), vm = require('vm');
const SRC0 = fs.readFileSync(process.env.PACK_SOURCE || path.join(__dirname, '../src/viewer/house_tarr.js'), 'utf8');
const A0 = '    function packOff(px, A, N) {', B0 = '    // ---- the materials';
const TODAY_NEW = 'const here = x => new Promise(r => tarrPace(() => { const t = now(); r(pd(x)); const d = now() - t; mk.hereMs = (mk.hereMs || 0) + d; mk.hereMax = Math.max(mk.hereMax || 0, d); mk.here = (mk.here || 0) + 1; }, mk));';
const TODAY_OLD = 'const here = x => new Promise(r => setTimeout(() => { const t = now(); r(pd(x)); const d = now() - t; mk.hereMs = (mk.hereMs || 0) + d; mk.hereMax = Math.max(mk.hereMax || 0, d); mk.here = (mk.here || 0) + 1; }, 0));';
let fails = 0; const out = [];
const tick = () => new Promise(r => setImmediate(r));
async function run(src, mode) {
  const a = src.indexOf(A0), b = src.indexOf(B0, a);
  if (!(a > 0 && b > a)) throw new Error('packOff not found');
  // the fake clock
  let T = 0, seq = 0; const tasks = [], frames = [];
  const setT = (fn, ms) => { const id = ++seq; tasks.push({ id, fn, due: T + (+ms || 0), seq: id }); return id; };
  const clrT = id => { const i = tasks.findIndex(k => k.id === id); if (i >= 0) tasks.splice(i, 1); };
  const runDue = async () => { for (let guard = 0; guard < 10000; guard++) { await tick(); tasks.sort((x, y) => x.due - y.due || x.seq - y.seq);
    const k = tasks[0]; if (!k || k.due > T) break; tasks.shift(); k.fn(); } await tick(); };
  const frame = async () => { T += 16; const L = frames.splice(0); for (const f of L) f(T); await runDue(); };
  const draws = [];
  const win = { location: { search: '' } };
  if (mode.seen) win.FLYDIY_FLIGHT_SEEN = true;
  const doc = { hidden: !!mode.hidden };
  class FakeWorker { terminate() {} postMessage(m) { queueMicrotask(() => this.onmessage({ data: { dA: new Uint8Array([m.A.length]), dN: new Uint8Array([m.N.length]) } })); } }
  const c = { stats: {}, window: win, document: doc, Worker: FakeWorker, OffscreenCanvas: function () {}, createImageBitmap() {}, Blob,
    URL: { createObjectURL: () => 'worker:test', revokeObjectURL() {} }, setTimeout: setT, clearTimeout: clrT, ArrayBuffer, console,
    now: () => T, PACK_WORKER_SRC: () => '', packStack: () => { throw new Error('unexpected page fallback'); },
    packDrawer: () => x => { draws.push(x.id); return new Uint8ClampedArray([x.id, 0, 0, 255]); }, fetch: async () => { throw new Error('no fetch'); } };
  if (!mode.noRaf) c.requestAnimationFrame = f => { frames.push(f); return frames.length; };
  vm.createContext(c); vm.runInContext(src.slice(a, b) + ';this.pack=packOff;', c);
  const K = 6, imgs = Array.from({ length: K }, (_, i) => ({ id: i + 1, width: 1024, height: 1024, src: '', naturalWidth: 1024, naturalHeight: 1024 }));
  let done = null; c.pack(512, imgs, []).then(D => { done = D; });
  await runDue();
  const perStep = [draws.length];
  for (let f = 0; f < K + 3; f++) {
    if (mode.dropAfter != null && f === mode.dropAfter) { if (mode.drop === 'flag') delete win.FLYDIY_FLIGHT_SEEN; else if (mode.drop === 'flush' && win.__tarrPace) win.__tarrPace.flush(); }   // (today's code makes no queue: T5 then fails on its own terms)
    if (mode.lostFrame && f === 1) { frames.length = 0; T += 600; await runDue(); } else await frame();
    perStep.push(draws.length);
  }
  for (let i = 0; i < 5 && !done; i++) await runDue();
  const P = win.__tarrPace || { q: [] };
  return { draws, perStep, done, left: P.q.length, frames: P.frames || 0, flushed: P.flushed || 0 };
}
const order = r => r.draws.join(',') === '1,2,3,4,5,6';
function verdict(name, ok, why) { out.push((ok ? 'PASS ' : 'FAIL ') + name + (why ? ' (' + why + ')' : '')); if (!ok) fails++; }
async function checks(src, label, quiet) {
  const res = {};
  { const r = await run(src, { seen: true }); const steps = r.perStep.slice(1).map((v, i) => v - r.perStep[i]).slice(0, 6);
    res.T1 = r.perStep[0] === 0 && steps.every(s => s === 1) && order(r) && !!r.done && r.left === 0;
    if (!quiet) verdict('T1 paced: one draw a frame, none before the first frame, in order, resolved, nothing left', res.T1, 'draws before the first frame ' + r.perStep[0] + ', then per frame ' + steps.join(' ') + '; order ' + r.draws.join(',') + '; left ' + r.left); }
  { const r = await run(src, {}); res.T2 = r.perStep[0] === 6 && order(r) && !!r.done;
    if (!quiet) verdict('T2 unpaced (no flag: a screen, the garage): all at once in the first tasks, as today', res.T2, 'first round ' + r.perStep[0]); }
  { const r = await run(src, { seen: true, hidden: true }); res.T3 = r.perStep[0] === 6 && order(r) && !!r.done;
    if (!quiet) verdict('T3 hidden page: all at once, as today', res.T3, 'first round ' + r.perStep[0]); }
  { const r = await run(src, { seen: true, dropAfter: 2, drop: 'flag' }); res.T4 = r.perStep[2] === 2 && r.perStep[3] === 6 && order(r) && !!r.done && r.left === 0;
    if (!quiet) verdict('T4 the screen comes up after two draws: the rest at once, in order, nothing stranded', res.T4, 'per step ' + r.perStep.join(' ') + '; left ' + r.left); }
  { const r = await run(src, { seen: true, dropAfter: 2, drop: 'flush' }); res.T5 = r.perStep[2] === 2 && r.perStep[3] === 6 && order(r) && !!r.done && r.left === 0 && r.flushed === 4;
    if (!quiet) verdict('T5 __tarrPace.flush() (the town needed now): the rest at once, in order', res.T5, 'per step ' + r.perStep.join(' ') + '; flushed ' + r.flushed); }
  { const r = await run(src, { seen: true, lostFrame: true }); res.T6 = r.perStep[1] === 1 && r.perStep[2] === 2 && order(r) && !!r.done;
    if (!quiet) verdict('T6 a frame that never comes: the 500 ms watchdog runs the draw', res.T6, 'per step ' + r.perStep.join(' ')); }
  return res;
}
(async () => {
  if (SRC0.indexOf(TODAY_NEW) < 0) { verdict('the paced here-draw line is in house_tarr.js', false, 'not found'); }
  else {
    await checks(SRC0, 'now');
    // LIVE CONTROL: today's line (all at once) must fail T1
    const old = await checks(SRC0.replace(TODAY_NEW, TODAY_OLD), 'today', true);
    verdict('LIVE CONTROL: today\'s here-draw (a setTimeout(0) each, all at once) fails T1', old.T1 === false);
  }
  for (const l of out) console.log(l);
  console.log(fails ? 'GATE TARRPACE: FAIL (' + fails + ')' : 'GATE TARRPACE: PASS');
  process.exitCode = fails ? 1 : 0;
})().catch(e => { for (const l of out) console.log(l); console.error(e); console.log('GATE TARRPACE: FAIL (threw)'); process.exitCode = 1; });   // (the rows so far are printed: a throw never hides them)

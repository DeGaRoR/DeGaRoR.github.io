#!/usr/bin/env node
// GATE SKISEL (WS-247, 7 Dec 2026) - THE WHEEL-SKIS MOVE WHEN THE PILOT ASKS, THE KEY AND THE COCKPIT'S SELECTOR, UNDER THE
// PHYSICS WORKER AND INLINE.
//
// The user (7 Dec, via A0): "On the retractable skis, I did not manage to have them extend nor retract, through dashboard
// button or mapped controls." The chain was whole inline, and broken under the physics worker - the default: the page's
// hand (sim_link.js, the `hand` command) carried the gear handle, the dump valve and the airbrake, never the skis'
// selector, and the worker's writeHand (sim_host.js) had no line for it either. The key and the selector's click set
// the input's skiH; nothing crossed to the thread; the skis stayed where the surface's rule put them.
// A garage-built wheel-ski Cub (the validated Cub's file, the garage's row gearSki 3 'wheel-ski (hydraulic,
// retractable)', the drawn skis joined by the page's own load door), THE PAGE IN NODE (tools/_page_node.js), rolled out,
// the hand taken (FLIGHT_PROBE.setManual), each mode in its own process:
//   SIMW     dev.html?simw=1, sim_host.js in a real thread (the default)
//   INLINE   dev.html?simw=0
// Asserted, in both:
//   1 THE BUILD: the flight's def carries parts.ski kind 'retract' with its travel time, and the aeroplane's ctl the
//     'ski' key; the skis stand where the surface puts them (up on HOME's hard ground: out.ski 0)
//   2 THE KEY (the binding's default, Digit0, a keydown/keyup on the window as a keyboard sends it): down - out.ski
//     reaches 1 within its travel time and a margin; pressed again: up - back to 0
//   3 THE SELECTOR (the cockpit's click: cockpit.js's own `INP.fire('ski')`): down, then up, the same
//   4 no page error, no worker error
//   node tools/_skisel_check.js               -> "GATE SKISEL: PASS|FAIL"
//   node tools/_skisel_check.js --selftest    -> the worker run with the skis' selector stripped off the hand: must FAIL
// ~6-10 min (two page processes, ~3.5 GB each).
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), { spawnSync } = require('child_process');
const ROOT = path.join(__dirname, '..');
const argv = process.argv.slice(2), arg = (k, d) => { const a = argv.find(x => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const SELF = argv.includes('--selftest'), SHOW = argv.includes('--show');
const CARD = 'builds/cub_2026-09-20_corrected.json';

// the garage-built wheel-ski build: the validated Cub, the garage's skis row on the hydraulic kind, the ski key left to the join
function skiBuild() {
  const j = JSON.parse(fs.readFileSync(path.join(ROOT, CARD), 'utf8')), S = j.spec || j;
  S.cage = Object.assign({}, S.cage, { gearSki: 3, skiPos: 1 });
  if (S.gear) delete S.gear.ski;
  return JSON.stringify(j);
}

// ============================================================ THE CHILD: one page, one mode
async function child() {
  const mode = arg('child'), out = arg('out'), fault = arg('fault', '');
  const { openPage } = require('./_page_node.js');
  const storage = { 'flydiy.wip': skiBuild() };
  const R = { mode, steps: [], errors: [] };
  // the fault (selftest): the skis' selector taken off every hand the page sends the thread
  const noSki = m => {
    const f = c => { const k = c && c.cmd === 'hand' ? 'ctl' : c && c.cmd === 'ctl' ? 'set' : null; if (k && c[k] && 'ski' in c[k]) { const x = Object.assign({}, c); x[k] = Object.assign({}, c[k]); delete x[k].ski; return x; } return c; };
    if (!m) return m; if (m.cmd === 'batch') return Object.assign({}, m, { list: (m.list || []).map(f) }); return f(m);
  };
  const P = await openPage({ quiet: true, storage, query: mode === 'simw' ? 'simw=1' : 'simw=0', workers: /sim_host\.js/,
                             workerPostFilter: fault === 'noski' ? (w, m) => noSki(m) : null });
  const W = P.win;
  await P.until(() => W.BOOT && W.BOOT.state === 'gone', 600000);
  W.document.getElementById('bGo').click();
  const tripDone = () => { const T = W.FLYDIY_TRIPS; const t = T && T[T.length - 1]; return !!(t && t.kind === 'rollout' && t.done && W.BOOT.state === 'gone'); };
  await P.until(() => (W.FLYDIY_TRIPS ? tripDone() : (W.BOOT.state === 'gone' && W.BOOT.set === 'rollout')), 900000);
  const FP = W.FLIGHT_PROBE, RD = FP.renderer();
  RD.render = function () {}; if (RD.shadowMap) RD.shadowMap.render = function () {};
  W.TEST_FLIGHT.rate(2);
  const until = async (cond, maxFrames) => { for (let i = 0; i < maxFrames && !cond(); i++) await P.frames(1); return cond(); };
  const SW = W.FLYDIY_SIMW || null;
  if (mode === 'simw') await until(() => !!(SW && SW.state().flight && SW.state().flight.live), 3000);
  FP.setManual(true, 'gate');
  await P.frames(30);
  const def = FP.def(), sim = FP.sim(), pk = def && def.parts && def.parts.ski;
  const pos = () => { const o = FP.sim().out; return o && typeof o.ski === 'number' ? o.ski : null; };
  R.build = { kind: pk ? pk.kind : null, time: pk ? pk.time : null, ctlHasSki: !!(sim.ctl && 'ski' in sim.ctl), pos0: pos(), simw: !!(SW && SW.live && SW.live()) };
  const travelFrames = Math.ceil(((pk && pk.time) || 15) * 60 / 2) + 600;   // the travel time at 2 steps a frame, and 10 s more
  const key = async () => {
    const ev = (type) => ({ type, code: 'Digit0', key: '0', repeat: false, isComposing: false, target: null, preventDefault() {}, stopPropagation() {} });
    W.dispatchEvent(ev('keydown')); await P.frames(3); W.dispatchEvent(ev('keyup')); await P.frames(1);
  };
  const button = async () => { W.FLYDIY_INPUT.fire('ski'); await P.frames(2); };   // cockpit.js 667: the selector's click
  for (const [how, act] of [['key', key], ['selector', button]]) {
    for (const want of [1, 0]) {
      const from = pos();
      await act();
      const ok = await until(() => { const p = pos(); return p != null && Math.abs(p - want) < 0.02; }, travelFrames);
      R.steps.push({ how, want, from, to: pos(), ok, hand: W.FLYDIY_INPUT.ski() });
    }
  }
  R.workers = P.workers ? P.workers() : null;
  R.errors = P.errors.filter(e => !/impostor bake/.test(e)).slice(0, 20);
  if (SW) { const s = SW.state(); R.simwErrors = s.errors || null; }
  fs.writeFileSync(out, JSON.stringify(R));
  P.close();
  process.exit(0);
}

// ============================================================ THE PARENT
function runChild(mode, fault) {
  const out = path.join(os.tmpdir(), 'skisel_' + process.pid + '_' + mode + (fault ? '_' + fault : '') + '.json');
  const a = [__filename, '--child=' + mode, '--out=' + out];
  if (fault) a.push('--fault=' + fault);
  const r = spawnSync(process.execPath, ['--max-old-space-size=6000'].concat(a), { stdio: ['ignore', 'inherit', 'inherit'], timeout: 3600 * 1000 });
  if (r.status !== 0 || !fs.existsSync(out)) return { failed: 'child ' + mode + ' exit ' + r.status + (r.signal ? ' ' + r.signal : '') };
  const R = JSON.parse(fs.readFileSync(out, 'utf8')); fs.unlinkSync(out); return R;
}
function judge(R, label, F, lines) {
  const ok = (c, l, i) => { lines.push((c ? '  ok   ' : '  FAIL ') + label + ': ' + l + (i ? ' - ' + i : '')); if (!c) F.push(label + ': ' + l); };
  if (R.failed) { ok(false, 'the page ran', R.failed); return; }
  const B = R.build;
  ok(B.kind === 'retract' && B.time > 0 && B.ctlHasSki, '1 the garage\'s wheel-skis reach the flight (parts.ski retract, ctl.ski)', JSON.stringify(B));
  ok(B.pos0 === 0, '1 they stand up on HOME\'s hard ground (the surface\'s rule)', 'out.ski ' + B.pos0);
  if (label === 'SIMW') ok(B.simw, '1 the flight runs in the physics worker');
  for (const s of R.steps) ok(s.ok, (s.how === 'key' ? '2 the key (Digit0)' : '3 the cockpit\'s selector') + ' ' + (s.want ? 'DOWN' : 'UP'),
                              'out.ski ' + s.from + ' -> ' + s.to + ' (the hand ' + s.hand + ')');
  ok(R.steps.length === 4, '2-3 four presses made');
  ok(!R.errors.length && !(R.simwErrors && R.simwErrors.length), '4 no page error, no worker error', R.errors.concat(R.simwErrors || []).slice(0, 3).join(' | '));
}

if (arg('child')) child().catch(e => { console.error(e && e.stack || e); process.exit(2); });
else {
  const F = [], lines = [];
  if (SELF) {
    const R = runChild('simw', 'noski');
    judge(R, 'SIMW (the selector stripped)', F, lines);
    if (SHOW || !F.length) console.log(lines.join('\n'));
    console.log('GATE SKISEL selftest: ' + (F.length ? 'PASS (the stripped selector failed ' + F.length + ' law' + (F.length > 1 ? 's' : '') + ')' : 'FAIL (it passed with the selector stripped)'));
    process.exit(F.length ? 0 : 1);
  }
  judge(runChild('simw'), 'SIMW', F, lines);
  judge(runChild('inline'), 'INLINE', F, lines);
  if (SHOW || F.length) console.log(lines.join('\n'));
  console.log('GATE SKISEL: ' + (F.length ? 'FAIL (' + F.length + ')' : 'PASS'));
  process.exit(F.length ? 1 : 0);
}

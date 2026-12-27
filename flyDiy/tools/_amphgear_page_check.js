#!/usr/bin/env node
// GATE AMPHGEARPAGE (AMPH-GEAR, 26 Dec; the user's float Cessna: "the wheels never come up" / the amphibian would not leave the
// water) - UNDER THE PHYSICS WORKER THE PAGE'S PILOT READS THE WORKER'S GEAR. The page's sim under ?simw=1 is a mirror
// (src/viewer/sim_link.js attach); sim.gear() was not mirrored, so the pilot (43_pilot RETRACT-1 / SEAPLANES-LAND) asked the
// page's own sim, which the worker never steps: down, locked and on the ground for the whole flight - no retract wanted
// after the lift-off (the climb's !wow), an amphibian on the water waiting for its wheels to read up before it rolled
// (for ever), a water final going round for wheels it read down. Every node gate flies the solver inline and never saw it.
//
//   node tools/_amphgear_page_check.js              -> "GATE AMPHGEARPAGE: PASS|FAIL"
//   node tools/_amphgear_page_check.js --selftest   -> negative verification (window.FLYDIY_SIMW_PAGEGEAR = true: the
//                                                     page's own gear, as before - rows 2-4 must go red)
//
// THE PAGE ITSELF IN NODE (tools/_page_node.js, DMGPAGEW's set-up): dev.html?simw=1, the listed float Cessna
// (bugReports/cessnaFloatsWOrks.json) with the garage's amphibian floats (cage.fltAmph 1: the join's retract), the solver in
// a REAL thread (the harness's Worker shim over src/viewer/sim_host.js); the garage boot, Roll out (its start dialog answered
// "On the water", as a player does - unanswered it rolls nothing out: AMPH-GEAR 3), the flight live under the worker. Then by hand: the aeroplane placed 150 m up at 40 m/s along its heading THROUGH THE
// WORKER, the handle moved with the gear key (as a player moves it) to the far end from where the start left it, then back; each move runs until
// the worker's gear has arrived + 1 s (25 s cap). Each stage is logged; a stall fails by name, under run_gates' timer. Asserted:
//   1 the flight is the worker's: live, placed, the page's thread stepped no solver (strays 0); the build has a retract gear
//   2 IN THE AIR the page's sim.gear() reads off the ground (wow false) - what the pilot's retract law asks first
//   3 THE HANDLE UP: the page's sim.gear() reads up (stowed), as the worker's out.gear does (< 0.02)
//   4 THE HANDLE DOWN: the page's sim.gear() reads down and locked, as the worker's out.gear (> 0.98)
//   5 no page error, no worker error
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
const { spawnSync } = require('child_process');
const ROOT = path.join(__dirname, '..');
const argv = process.argv.slice(2);
const arg = (k, d) => { const a = argv.find(x => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const CARD = 'bugReports/cessnaFloatsWOrks.json';

async function child() {
  const out = arg('out'), fault = arg('fault', '');
  const { openPage } = require('./_page_node.js');
  const R = { fault, t: {}, errors: [], samples: [], stage: 'boot' };
  const t0 = Date.now();
  // (AMPH-GEAR 3) each stage logged and kept in R: a stall names its stage, never run_gates' 1800 s timer (27 Dec: the
  // box slot and the cloud both met it with no line - Roll out had opened the float build's start dialog, unanswered)
  const stage = k => { R.stage = k; R.t[k] = Date.now() - t0; process.stderr.write('[amphgearpage ' + ((Date.now() - t0) / 1000).toFixed(0) + ' s] ' + k + '\n'); };
  const quit = why => { R.stall = why + ' (stage ' + R.stage + ')'; R.errors = P.errors.slice(0, 20); fs.writeFileSync(out, JSON.stringify(R)); P.close(); process.exit(0); };
  const raw = JSON.parse(fs.readFileSync(path.join(ROOT, CARD), 'utf8'));
  raw.spec.cage.fltAmph = 1;
  const storage = { 'flydiy.wip': JSON.stringify(raw) };
  const P = await openPage({ quiet: true, storage, query: 'simw=1&day=2026-06-21T12:00', workers: /sim_host\.js/ });
  const W = P.win;
  if (fault === 'pagegear') W.FLYDIY_SIMW_PAGEGEAR = true;   // the bug as it was: the page's own gear (sim_link, before attach)
  if (!await P.until(() => W.BOOT && W.BOOT.state === 'gone', 600000)) quit('the garage boot never ended');
  stage('garage');
  // ROLL OUT, AS A PLAYER: a float build's Roll out opens the start dialog (app.js launchAsk: On the water / From the
  // trailer) and rolls nothing out until it is answered - the player's "On the water" (the base's water lane)
  W.document.getElementById('bGo').click();
  await P.frames(2);
  const LA = W.document.getElementById('edLaunch');
  R.launch = LA && !LA.hidden ? 'asked' : 'none';
  if (LA && !LA.hidden) { const b = LA.querySelector('button[data-k="water"]'); if (!b) quit('the start dialog has no "On the water"'); b.click(); R.launch = 'water'; }
  stage('rollout');
  const tripDone = () => { const T = W.FLYDIY_TRIPS; const t = T && T[T.length - 1]; return !!(t && t.kind === 'rollout' && t.done && W.BOOT.state === 'gone'); };
  if (!await P.until(() => (W.FLYDIY_TRIPS ? tripDone() : (W.BOOT.state === 'gone' && W.BOOT.set === 'rollout')), 900000)) quit('the roll-out never ended');
  stage('rolled');
  const FP = W.FLIGHT_PROBE, SW = W.FLYDIY_SIMW || null;
  const RD = FP.renderer();
  RD.render = function () {}; if (RD.shadowMap) RD.shadowMap.render = function () {};
  const live = () => { const s = SW && SW.state(); return !!(s && s.phase === 'live' && s.flight && s.flight.live); };
  for (let i = 0; i < 600 && !live(); i++) await P.frames(1);
  const s0 = SW ? SW.state() : null;
  R.simw = s0 ? { phase: s0.phase, reason: s0.reason, placeOk: s0.placeOk, live: live() } : null;
  if (!live()) quit('the worker never went live');
  stage('live');
  FP.setManual(true);
  const sim = FP.sim(), world = FP.world();
  R.retract = !!(sim.ctl && 'gear' in sim.ctl) && typeof sim.gear === 'function' && !!sim.gear();
  if (!R.retract) { R.errors = P.errors.slice(0, 20); fs.writeFileSync(out, JSON.stringify(R)); P.close(); process.exit(0); }
  // 150 m up at 40 m/s along the heading, placed through the worker, the throttle at cruise
  const [xA] = sim.axes(), hl = Math.hypot(xA[0], xA[2]), fx = -xA[0] / hl, fz = -xA[2] / hl, V = 40;
  const c = sim.cgPos(), g = world.terrainH(c[0], c[2]);
  let yMin = Infinity; for (let i = 1; i < sim.p.length; i += 3) yMin = Math.min(yMin, sim.p[i]);
  let placed = false;
  FP.place({ at: [c[0], g + 150 + (c[1] - yMin), c[2]], zeroV: true, dv: [V * fx, 0, V * fz] }).then(() => { placed = true; });
  await P.until(() => placed, 60000);
  R.placed = placed;
  if (!placed) quit('the placement never came back');
  stage('placed');
  sim.ctl.thr = 0.75;
  const read = tag => { const G = sim.gear(), o = sim.out || {};
    const s = { tag, t: +sim.t.toFixed(2), page: G ? { pos: +(+G.pos).toFixed(3), up: !!G.up, locked: !!G.locked, wow: !!G.wow, handle: G.handle } : null,
      worker: { gear: Number.isFinite(o.gear) ? +o.gear.toFixed(3) : null, wow: o.gearWow, mov: o.gearMov }, onG: sim.wheelsOnGround() };
    R.samples.push(s); return s; };
  const runFor = async (secs, done) => { const tA = sim.t; let tD = null;
    for (let f = 0; f < secs * 60 + 600 && sim.t - tA < secs; f++) { await P.frames(1);
      if (done && tD == null && done()) tD = sim.t; if (tD != null && sim.t - tD >= 1) return true; } return false; };
  const wg = () => { const o = sim.out || {}; return Number.isFinite(o.gear) ? o.gear : null; };
  await runFor(2); R.air = read('air');
  stage('air');
  // the handle as a player moves it: the gear key (Digit9, the default binding) - the hand writes ctl.gear every frame
  const key = type => ({ type, code: 'Digit9', key: '9', repeat: false, target: null, isComposing: false, preventDefault() {} });
  const tap = async () => { W.dispatchEvent(key('keydown')); await P.frames(2); W.dispatchEvent(key('keyup')); await P.frames(2); };
  // the start may leave the wheels up (an amphibian on the water lane): the first move goes to the other end, the second back
  R.startGear = wg();
  const firstUp = !(R.startGear != null && R.startGear < 0.5);
  const toUp = async () => { await tap(); R.upReached = await runFor(25, () => { const g = wg(); return g != null && g < 0.02; }); R.up = read('up'); stage('up'); };
  const toDown = async () => { await tap(); R.downReached = await runFor(25, () => { const g = wg(); return g != null && g > 0.98; }); R.down = read('down'); stage('down'); };
  if (firstUp) { await toUp(); await toDown(); } else { await toDown(); await toUp(); }
  R.order = firstUp ? 'up, down' : 'down, up';
  const s1 = SW ? SW.state() : null;
  R.end = { phase: s1 && s1.phase, strays: s1 ? s1.strays : null, errors: s1 ? s1.errors : null };
  R.errors = P.errors.filter(e => !/impostor bake/.test(e)).slice(0, 20);
  R.mem = Math.round(process.memoryUsage().rss / 1048576);
  fs.writeFileSync(out, JSON.stringify(R));
  P.close();
  process.exit(0);
}

function runChild(fault) {
  const out = path.join(os.tmpdir(), 'amphgearpage_' + process.pid + (fault ? '_' + fault : '') + '.json');
  const a = [__filename, '--child=1', '--out=' + out];
  if (fault) a.push('--fault=' + fault);
  const w0 = Date.now();
  const r = spawnSync(process.execPath, ['--max-old-space-size=6000'].concat(a), { stdio: ['ignore', 'inherit', 'inherit'], timeout: 2 * 3600 * 1000 });
  if (r.status !== 0 || !fs.existsSync(out)) return { failed: 'child exit ' + r.status + (r.signal ? ' ' + r.signal : '') };
  const R = JSON.parse(fs.readFileSync(out, 'utf8')); fs.unlinkSync(out);
  R.wallS = (Date.now() - w0) / 1000;
  return R;
}
function judge(R, say) {
  const fails = [], bad = m => fails.push(m);
  if (R.failed) { bad(R.failed); return fails; }
  if (R.stall) { say('  stages (ms): ' + JSON.stringify(R.t)); bad('STALLED: ' + R.stall); return fails; }
  say('  roll out: start dialog ' + R.launch + '; the wheels at the start ' + R.startGear + ', the handle moved ' + R.order + '; stages (ms) ' + JSON.stringify(R.t));
  say('  the flight: ' + JSON.stringify(R.simw) + '; retract ' + R.retract + '; placed ' + R.placed + '; wall ' + (R.wallS || 0).toFixed(0) + ' s, ' + R.mem + ' MB');
  for (const s of R.samples || []) say('  ' + s.tag + ' t ' + s.t + ': page ' + JSON.stringify(s.page) + ' | worker ' + JSON.stringify(s.worker) + ' | wheels on the ground ' + s.onG);
  if (!(R.simw && R.simw.live && R.simw.placeOk !== false)) bad('the flight did not go live under the worker: ' + JSON.stringify(R.simw));
  if (!R.retract) { bad('the build has no retract gear (cage.fltAmph on the listed float Cessna) - the staging, not the mirror'); return fails; }
  if (!R.placed) bad('the placement never came back from the worker');
  if (!(R.end && R.end.strays === 0)) bad('the page\'s thread stepped the solver under the worker (strays ' + (R.end && R.end.strays) + ')');
  const A = R.air, U = R.up, D = R.down;
  if (!(A && A.onG === 0 && A.page && A.page.wow === false)) bad('IN THE AIR THE PAGE READS THE GEAR ON THE GROUND: ' + JSON.stringify(A && A.page) + ' (no retract is ever wanted)');
  if (!(U && U.worker.gear != null && U.worker.gear < 0.02)) bad('the worker\'s gear never came up with the handle up (out.gear ' + (U && U.worker.gear) + ') - the staging');
  if (!(U && U.page && U.page.up === true)) bad('THE HANDLE UP: THE PAGE READS THE GEAR ' + JSON.stringify(U && U.page) + ' where the worker\'s is up (' + (U && U.worker.gear) + ')');
  if (!(D && D.page && D.page.locked === true && D.worker.gear > 0.98)) bad('THE HANDLE DOWN: THE PAGE READS THE GEAR ' + JSON.stringify(D && D.page) + ', the worker\'s ' + (D && D.worker.gear));
  const we = R.end && R.end.errors ? R.end.errors.length : 0;
  if ((R.errors || []).length || we) bad('errors: page ' + JSON.stringify(R.errors).slice(0, 400) + ', worker ' + JSON.stringify(R.end && R.end.errors).slice(0, 300));
  return fails;
}
function parent() {
  const say = m => console.log(m);
  if (argv.includes('--selftest')) {
    say('AMPHGEARPAGE selftest: the page\'s own gear (FLYDIY_SIMW_PAGEGEAR = true, the bug as it was) must turn rows 2-3 red');
    const R = runChild('pagegear');
    const f = judge(R, say);
    const red = f.some(m => /THE PAGE READS THE GEAR ON THE GROUND|THE HANDLE UP: THE PAGE READS/.test(m)) && !f.some(m => /the staging|did not go live|STALLED/.test(m));
    say('  ' + (red ? 'ok  ' : 'FAIL') + '  the fault turned the rows red' + (f.length ? ': ' + f.join(' | ') : ''));
    say('GATE AMPHGEARPAGE: ' + (red ? 'PASS' : 'FAIL') + ' (selftest)');
    process.exit(red ? 0 : 1);
  }
  say('AMPHGEARPAGE: the listed float Cessna on amphibian floats, flown on the page under the physics worker; the handle up, then down');
  const R = runChild('');
  const f = judge(R, say);
  for (const m of f) say('  FAIL ' + m);
  say('AMPHGEARPAGE: ' + (f.length ? f.length + ' failure(s)' : 'all rows ok'));
  say('GATE AMPHGEARPAGE: ' + (f.length ? 'FAIL (' + f.length + ')' : 'PASS'));
  process.exit(f.length ? 1 : 0);
}
if (arg('child')) child().catch(e => { const out = arg('out'); try { fs.writeFileSync(out, JSON.stringify({ failed: 'child threw: ' + (e && e.stack || e).toString().slice(0, 600) })); } catch (_) {} process.exit(0); });
else parent();

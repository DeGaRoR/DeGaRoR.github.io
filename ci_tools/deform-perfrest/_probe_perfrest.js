#!/usr/bin/env node
// PROBE (Deform 28 Dec, never a gate): PROBE PERFREST (DMGPAGEW rows)'s flight verbatim, plus FLYDIY_SIMW.perf() sampled every 30 frames through
// the crash and the lying (live / running / crashed / ageMs / armedN / guardN / stepMs / dil) -> <out>.perf.json; WS-681 perf at rest.
// PROBE PERFREST (DMGPAGEW rows) (G1819, DMG-SKINGPU; the Deform Coordinator's ask after G1818's worker fix) - UNDER THE PHYSICS WORKER (the
// default mode) A CRASH'S BREAKS REACH THE PAGE. Found on the box (2026-10-06 12:50): the page's sim under ?simw=1 is a
// mirror (src/viewer/sim_link.js attach) and dmgState was not mirrored - the page's dmgNow asked the page's own sim, which
// the worker never steps, so no break ever reached the page: D4a's skin break, D4b's debris and the GPU riding never ran
// there while the worker crashed. Every node gate flew the solver inline; this one flies the PAGE.
//
//   node tools/_dmg_page_worker_check.js              -> "PROBE PERFREST (DMGPAGEW rows): PASS|FAIL"
//   node tools/_dmg_page_worker_check.js --selftest   -> negative verification (the mirror's dmgState taken away must turn it red)
//   --secs=S (sim seconds after the placement, default 5); --rest=S (sim seconds more, the wreck lying, default 7)
//
// THE PAGE ITSELF IN NODE (tools/_page_node.js), dev.html?simw=1&damage=1, the user's Cub (builds/cub_2026-09-20_corrected.json),
// the solver in a REAL thread (the harness's Worker shim over src/viewer/sim_host.js - GATE SIMWORKER-PAGE's set-up): the
// garage boot, Roll out, the flight live under the worker; then the box rig's crash (tools/dmg_skingpu_box.js pageFlown):
// the hand on the controls, the aeroplane placed 4 m up at 30 m/s along its heading THROUGH THE WORKER (FLIGHT_PROBE.place),
// a trunk 40 m ahead on the centreline (world.treeHits), the throttle shut. The draws are stubbed (the picture is not the
// subject). Asserted:
//   1 the flight is the worker's: live, its placement check passed, the page's thread stepped no solver (strays 0);
//   2 THE ROW: the worker's crash broke members AND the page's damage state holds them (FLYDIY_DMG_STATE().br - what
//     app.js dmgNow hands the skin break and the debris);
//   3 the skin break ran on the page (records made, riding vertices) and the debris did (the wreck active, a piece or a part gone);
//   4 no page error, no worker error.
//   6 (ROW 14, 23 Nov - PERF-LEAD's screen run: brkCage 43-51 ms a frame with the wreck lying still, its rest return never
//     taken) THE WRECK AT REST IS DRAWN AS IT STANDS: --rest=S more sim seconds after the crash (default 7), then over the
//     last REST_WIN s the break path's clock (FLYDIY_DMG_PROF): brkCage took its rest return on at least half the frames,
//     and never was it held by a record's pending binding (why.bind 0: under the inherited binding nothing empties
//     R.pending - the bug).
//   7 (WRECK-REST, 20 Dec - a Cessna off the end of Plateau: 44 ms a frame for minutes, nine loose parts each holding an open tear
//     sample no frame visits) NO LOOSE PART HOLDS THE REST: a tear sample opened on EVERY record as the lying starts; over the last
//     REST_WIN s none is open (why.tear 0). The records still on the wreck time theirs out, a loose part's goes with it: one gear leg
//     is taken off the aeroplane's list then, as wreckHide does (this crash loses none by itself).
// NEGATIVE-VERIFIED (--selftest): the mirror's dmgState removed from the page's sim once the flight is live (the bug as it
// was): 2 and 3 must go red. --selftest also flies window.FLYDIY_REST_PENDWORK = true (the rest test as it was: a pending
// binding holds it under the inherited binding too): 6 must go red; and window.FLYDIY_REST_LOOSEASK = true (a loose part keeps
// its open sample, as before): 7 must go red.
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
const { spawnSync } = require('child_process');
const ROOT = path.join(__dirname, '..');
const argv = process.argv.slice(2);
const arg = (k, d) => { const a = argv.find(x => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const CUB = 'builds/cub_2026-09-20_corrected.json';

// ============================================================ THE CHILD: one page
async function child() {
  const out = arg('out'), fault = arg('fault', ''), SECS = +arg('secs', 5), REST = +arg('rest', 7), REST_WIN = 2;
  const { openPage } = require('./_page_node.js');
  const R = { fault, t: {}, errors: [], frames: 0 };
  const t0 = Date.now();
  // THE GATE'S OWN DAY (WS-549, 24 Dec; A0: 'DMGPAGEW may set its own day/wind explicitly, with the reason written in the gate'):
  // the crash and the 7 s lying were tuned on the boot's day as it stood until the weather menu (17:00, 1 kt from 131, cu 25 %,
  // 22 C, 1018 hPa, a 1900 m mixed column). The menu made the boot's day the user's showcase evening (20:30, calm, 16 C, a 100 m
  // column): the same crash then lies another way and is still moving in row 7's last 2 s, so FRESH tear samples (asked by a
  // wreck in motion, app.js: never one held) re-posed it - 36 of 120 frames, 0 of 132 samples still open (wxre-c / wxre3-c; the
  // card with only the old boot day restored passed, wxprobe-c). The rows test the damage path, not the weather: the gate now
  // names its day - the hour on the link, the air as a player's saved weather (a pref with no instant: day_clock.js read / bind)
  const GATE_DAY = { cloudCover: 0.25, cloudType: 'cu', cloudUpper: null, wind: { kts: 1, dirDeg: 131, gust: 0, refH: 10 }, oatC: 22, qnhPa: 101800, dewC: 8,
    diurnalC: 8, lapse: 'mixed', mixH: 1900, inversion: { dT: 3, thick: 200 }, turbidity: 2.8 };
  const storage = { 'flydiy.wip': fs.readFileSync(path.join(ROOT, CUB), 'utf8'), 'flydiy.day.v3': JSON.stringify(GATE_DAY) };
  const P = await openPage({ quiet: true, storage, query: 'simw=1&damage=1&day=2026-06-21T17:00', workers: /sim_host\.js/ });
  const W = P.win;
  await P.until(() => W.BOOT && W.BOOT.state === 'gone', 600000);
  R.t.garage = Date.now() - t0;
  W.document.getElementById('bGo').click();
  const tripDone = () => { const T = W.FLYDIY_TRIPS; const t = T && T[T.length - 1]; return !!(t && t.kind === 'rollout' && t.done && W.BOOT.state === 'gone'); };
  await P.until(() => (W.FLYDIY_TRIPS ? tripDone() : (W.BOOT.state === 'gone' && W.BOOT.set === 'rollout')), 900000);
  R.t.rollout = Date.now() - t0 - R.t.garage;
  const FP = W.FLIGHT_PROBE, SW = W.FLYDIY_SIMW || null;
  R.perfS = []; let pk = 0; const psample = ph => { if (pk++ % 30 || !SW) return; const q = SW.perf(); R.perfS.push({ ph, t: +(FP.sim().t).toFixed(2), live: q.live, running: q.running, crashed: q.crashed, ageMs: Math.round(q.ageMs), armedN: q.armedN, guardN: q.guardN, stepMs: +(+q.stepMs).toFixed(2), dil: +(+q.dil).toFixed(3) }); };
  const RD = FP.renderer();
  RD.render = function () {}; if (RD.shadowMap) RD.shadowMap.render = function () {};
  const live = () => { const s = SW && SW.state(); return !!(s && s.phase === 'live' && s.flight && s.flight.live); };
  for (let i = 0; i < 600 && !live(); i++) await P.frames(1);
  const s0 = SW ? SW.state() : null;
  R.simw = s0 ? { phase: s0.phase, reason: s0.reason, placeOk: s0.placeOk, live: live() } : null;
  if (!live()) { R.errors = P.errors.slice(0, 20); fs.writeFileSync(out, JSON.stringify(R)); P.close(); process.exit(0); }
  W.FLYDIY_WRECK = true; W.FLYDIY_SKINBREAK = true; W.FLYDIY_WRECK_FAST = true;
  // (a rig switch for an A/B: DMGPAGEW_SET="FLYDIY_SKINGPU=false,FLYDIY_BRK_RIGSKIP=false")
  for (const kv of (process.env.DMGPAGEW_SET || "").split(",").filter(Boolean)) { const [k2, v2] = kv.split("="); W[k2] = v2 === "false" ? false : v2 === "true" ? true : v2; }
  FP.setManual(true);
  const sim = FP.sim(), world = FP.world();
  R.mirrored = typeof sim.dmgState === 'function';
  // the bug as it was (selftest): the page's sim without the mirror's damage state
  if (fault === 'pendwork') W.FLYDIY_REST_PENDWORK = true;
  if (fault === 'looseask') W.FLYDIY_REST_LOOSEASK = true;
  if (fault === 'nodmg') Object.defineProperty(sim, 'dmgState', { configurable: true, enumerable: true, writable: true, value: undefined });
  // the crash (tools/dmg_skingpu_box.js pageFlown's): 4 m up, 30 m/s along the heading, placed through the worker
  const [xA] = sim.axes(), hl = Math.hypot(xA[0], xA[2]), fx = -xA[0] / hl, fz = -xA[2] / hl, V = 30, D = 40;
  const c = sim.cgPos(), g = world.terrainH(c[0], c[2]);
  let yMin = Infinity; for (let i = 1; i < sim.p.length; i += 3) yMin = Math.min(yMin, sim.p[i]);
  let placed = false;
  FP.place({ at: [c[0], g + 4 + (c[1] - yMin), c[2]], zeroV: true, dv: [V * fx, 0, V * fz] }).then(() => { placed = true; });
  await P.until(() => placed, 60000);
  for (let i = 0; i < 200 && !placed; i++) await P.frames(1);
  R.placed = placed;
  const c2 = sim.cgPos(), tx = c2[0] + fx * D, tz = c2[2] + fz * D, gt = world.terrainH(tx, tz);
  world.treeHits.set('fill:dmgpagew', [tx, tz, gt, 0.3, gt + 10]);
  sim.ctl.thr = 0;
  const tA = sim.t, t1 = Date.now();
  let pageBr = 0, firstT = null, recs = 0, riding = 0, wreck = false, gone = 0, bodies = 0;
  for (let f = 0; f < SECS * 60 + 600 && sim.t - tA < SECS; f++) {
    await P.frames(1); R.frames++; psample("crash");
    const DS = W.FLYDIY_DMG_STATE ? W.FLYDIY_DMG_STATE() : null, nb = DS && DS.br ? DS.br.length : 0;
    if (nb > 0 && firstT == null) firstT = +(sim.t - tA).toFixed(3);
    pageBr = Math.max(pageBr, nb);
    const S = W.FLYDIY_SKINBREAK_STATS ? W.FLYDIY_SKINBREAK_STATS() : null;
    if (S) { recs = Math.max(recs, S.recs || 0); riding = Math.max(riding, S.riding || 0); }
    const K = W.FLYDIY_WRECK_STATS ? W.FLYDIY_WRECK_STATS() : null;
    if (K) { wreck = wreck || !!K.active; gone = Math.max(gone, K.parts.filter(p => p.gone).length); bodies = Math.max(bodies, K.bodies.length); }
  }
  R.t.crash = Date.now() - t1;
  // 6 the wreck lying: REST s more, the clock read over the last REST_WIN s
  { const t2 = Date.now(), tR = sim.t; let reset = false, fr = 0;
    const RE = W.FLYDIY_SKINBREAK_RECS, recsNow = () => (typeof RE === 'function' ? RE() : RE) || [];
    let asked = 0; for (const r of recsNow()) { r.tearAsk = sim.t; r.tearAskMs = W.performance.now(); r.heldAsk = undefined; r.askState = null; asked++; }   // (7: one open on every record)
    // (7: AND ONE LEG GONE LOOSE, 20 Dec, A0 Assist: in this crash every record keeps its group, so each sample is timed out and the
    // old fault stayed green. A gear leg with a record is taken off model.stretchRigs, as app.js wreckHide does when the debris takes it; by hand: wreckHide is not on window, so a change in it is not seen here)
    const M = FP.model ? FP.model() : null, leg = M && (M.stretchRigs || []).find(r => r.brkR && r.brkR.tearAsk != null && recsNow().indexOf(r.brkR) >= 0), legR = leg ? leg.brkR : null;
    if (leg) { leg.wreckGone = true; M.stretchRigs = M.stretchRigs.filter(r => r !== leg); }
    for (let f = 0; f < REST * 60 + 1200 && sim.t - tR < REST; f++) {
      if (!reset && sim.t - tR >= REST - REST_WIN && W.FLYDIY_DMG_PROF) { W.FLYDIY_DMG_PROF(true); reset = true; fr = 0; }
      await P.frames(1); if (reset) fr++; psample("rest"); }
    const pr = W.FLYDIY_DMG_PROF ? W.FLYDIY_DMG_PROF() : null;
    R.rest = pr ? { frames: fr, rested: pr.rested, why: pr.why, cageMs: pr.sumMs[2], cageMax: pr.maxMs[2], secs: REST, win: REST_WIN, asked, open: recsNow().filter(r => r.tearAsk != null).length,
      loose: legR ? 1 : 0, looseHeld: legR && recsNow().indexOf(legR) >= 0 ? 1 : 0, looseOpen: legR && legR.tearAsk != null ? 1 : 0 } : null;
    R.t.rest = Date.now() - t2; }
  // (train 41, A0: THE SHEET - at the crash's end, every riding record's longest drawn live edge past 1.5 x its rest + 5 cm)
  R.sheet = W.FLYDIY_SKIN_LONGEST ? W.FLYDIY_SKIN_LONGEST() : null;
  R.cut = W.FLYDIY_CUT_STATS ? W.FLYDIY_CUT_STATS() : null;   // G4102 (CUT-THROUGH)
  const s1 = SW ? SW.state() : null, dm = FP.damage ? FP.damage() : null;
  R.end = { simT: +(sim.t - tA).toFixed(3), phase: s1 && s1.phase, strays: s1 ? s1.strays : null, errors: s1 ? s1.errors : null,
            verdict: dm ? { reason: dm.reason || null } : null };
  R.page = { br: pageBr, firstT, recs, riding, wreck, gone, bodies };
  R.workers = P.workers ? P.workers() : null;
  R.errors = P.errors.filter(e => !/impostor bake/.test(e)).slice(0, 20);
  R.mem = Math.round(process.memoryUsage().rss / 1048576);
  console.log('PERFS ' + JSON.stringify(R.perfS));
  fs.writeFileSync(out, JSON.stringify(R));
  P.close();
  process.exit(0);
}

// ============================================================ THE PARENT
function runChild(extra) {
  const out = path.join(os.tmpdir(), 'dmgpagew_' + process.pid + (extra.fault ? '_' + extra.fault : '') + '.json');
  const a = [__filename, '--child=1', '--out=' + out, '--secs=' + extra.secs, '--rest=' + extra.rest];
  if (extra.fault) a.push('--fault=' + extra.fault);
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
  say('  the flight: ' + JSON.stringify(R.simw) + '; placed ' + R.placed + '; ' + R.frames + ' frames, ' + (R.end ? R.end.simT : '-') + ' s of sim time; '
      + 'the worker\'s verdict ' + JSON.stringify(R.end && R.end.verdict) + '; wall ' + (R.wallS || 0).toFixed(0) + ' s, ' + R.mem + ' MB');
  say('  the page: ' + JSON.stringify(R.page) + '; the mirror\'s dmgState ' + (R.mirrored ? 'on the page\'s sim' : 'ABSENT'));
  // 1 the worker's flight
  if (!(R.simw && R.simw.live && R.simw.placeOk !== false)) bad('the flight did not go live under the worker: ' + JSON.stringify(R.simw));
  if (!R.placed) bad('the placement never came back from the worker');
  if (!(R.end && R.end.strays === 0)) bad('the page\'s thread stepped the solver under the worker (strays ' + (R.end && R.end.strays) + ')');
  // 2 the row
  // (the worker's crash verdict - FLIGHT_PROBE.damage(), the worker's under it (G1470): 'broke up: ...' only on the damage
  // layer's breaks (G1832) - is independent of the mirror's damage state)
  // (G4103, JOINT-TETHER: the kinks' tethers hold the Cub together through this 30 m/s trunk - its verdict is now "a fus
  // member broke", not "broke up: the fuselage parted"; either is the worker's crash breaking members, which is the row's
  // staging claim - the page's 96 breaks, its records and its debris are asserted below as before)
  const wv = R.end && R.end.verdict ? R.end.verdict.reason : null, wb = !!(wv && /^broke up|member broke/.test(wv));
  if (!wb) bad('the worker\'s crash broke nothing (its verdict ' + JSON.stringify(wv) + ') - the staging, not the mirror');
  if (!(R.page && R.page.br > 0)) bad('THE PAGE HOLDS NO BREAK under the worker (FLYDIY_DMG_STATE().br empty all the crash; the worker\'s verdict ' + JSON.stringify(wv) + ')');
  // 3 the page's consumers
  if (!(R.page && R.page.recs > 0 && R.page.riding > 0)) bad('the skin break never ran on the page (records ' + (R.page && R.page.recs) + ', riding ' + (R.page && R.page.riding) + ')');
  if (!(R.page && R.page.wreck && (R.page.gone > 0 || R.page.bodies > 0))) bad('no debris on the page (wreck ' + (R.page && R.page.wreck) + ', parts gone ' + (R.page && R.page.gone) + ', pieces ' + (R.page && R.page.bodies) + ')');
  // 5 THE SHEET (A0, train 41): no drawn live edge past 1.5 x its rest + 5 cm at the crash's end, any record
  say('  the longest drawn live edges at the end: ' + JSON.stringify(R.sheet));
  // G4102 (CUT-THROUGH): the triangles removed across a parting drawn again as cut copies, beside the records, finite
  say('  the cut-through at the end: ' + JSON.stringify(R.cut));
  if (R.cut && R.cut.copies > 0 && !(R.cut.meshes > 0)) bad('the cut copies were made (' + R.cut.copies + ') but no mesh draws them');
  if (R.cut && R.cut.bad > 0) bad('a cut copy drawn not finite (' + R.cut.bad + ' records)');
  if (R.sheet && R.sheet.past > 0) bad('A DRAWN SHEET: ' + R.sheet.past + ' records with a live edge past 1.5 x its rest + 5 cm - the worst ' + JSON.stringify(R.sheet.worst[0]));
  // 6 THE WRECK AT REST (row 14)
  say('  the wreck lying, the last ' + (R.rest ? R.rest.win : '-') + ' s of ' + (R.rest ? R.rest.secs : '-') + ' s more: ' + JSON.stringify(R.rest));
  if (!R.rest) bad('the break path\'s clock (FLYDIY_DMG_PROF) is not on the page');
  else {
    if (R.rest.why && R.rest.why.bind > 0) bad('THE WRECK AT REST RE-POSED FOR A PENDING BINDING: why.bind ' + R.rest.why.bind + ' of ' + R.rest.frames + ' frames (nothing under the inherited binding empties R.pending)');
    if (!(R.rest.asked > 0)) bad('row 7 opened no tear sample: no record on the page (' + R.rest.asked + ')');
    if (!(R.rest.loose > 0 && R.rest.looseHeld > 0)) bad('row 7 has no loose part: no gear leg with a record to take off (loose ' + R.rest.loose + ', its record still held ' + R.rest.looseHeld + ')');
    if (R.rest.why && R.rest.why.tear > 0) bad('THE WRECK AT REST RE-POSED FOR AN OPEN TEAR SAMPLE: why.tear ' + R.rest.why.tear + ' of ' + R.rest.frames + ' frames, ' + R.rest.open + ' of ' + R.rest.asked + ' samples still open (a loose part\'s goes with it: app.js brkCage)');
    if (!(R.rest.rested >= 0.5 * R.rest.frames)) bad('THE WRECK AT REST IS NOT DRAWN AS IT STANDS: brkCage\'s rest return ' + R.rest.rested + ' of ' + R.rest.frames + ' frames (wants half or more); why ' + JSON.stringify(R.rest.why));
  }
  // 4 errors
  const we = R.end && R.end.errors ? R.end.errors.length : 0;
  if ((R.errors || []).length || we) bad('errors: page ' + JSON.stringify(R.errors).slice(0, 400) + ', worker ' + JSON.stringify(R.end && R.end.errors).slice(0, 300));
  return fails;
}
function parent() {
  const secs = +arg('secs', 5), rest = +arg('rest', 7), say = m => console.log(m);
  if (argv.includes('--selftest')) {
    say('DMGPAGEW selftest: the mirror\'s dmgState taken off the page\'s sim (the bug as it was) must turn the row red');
    const R = runChild({ fault: 'nodmg', secs, rest });
    const f = judge(R, say);
    const red1 = f.some(m => /THE PAGE HOLDS NO BREAK/.test(m));
    say('  ' + (red1 ? 'ok  ' : 'FAIL') + '  the fault turned the row red' + (f.length ? ': ' + f.join(' | ') : ''));
    say('DMGPAGEW selftest 2: the rest test as it was (FLYDIY_REST_PENDWORK = true: a pending binding holds it) must turn row 6 red');
    const R2 = runChild({ fault: 'pendwork', secs, rest });
    const f2 = judge(R2, say);
    const red2 = f2.some(m => /RE-POSED FOR A PENDING BINDING|NOT DRAWN AS IT STANDS/.test(m));
    say('  ' + (red2 ? 'ok  ' : 'FAIL') + '  the fault turned row 6 red' + (f2.length ? ': ' + f2.join(' | ') : ''));
    say('DMGPAGEW selftest 3: a loose part keeping its open tear sample (FLYDIY_REST_LOOSEASK = true, as before) must turn row 7 red');
    const R3 = runChild({ fault: 'looseask', secs, rest });
    const f3 = judge(R3, say);
    const red3 = !!(R3.rest && R3.rest.looseOpen) && f3.some(m => /FOR AN OPEN TEAR SAMPLE/.test(m)) && !f3.some(m => /no loose part/.test(m));
    say('  ' + (red3 ? 'ok  ' : 'FAIL') + '  the fault turned row 7 red' + (f3.length ? ': ' + f3.join(' | ') : ''));
    const red = red1 && red2 && red3;
    console.log('PROBE PERFREST (DMGPAGEW rows)-SELFTEST: ' + (red ? 'PASS' : 'FAIL'));
    process.exit(red ? 0 : 1);
  }
  say('PROBE PERFREST (DMGPAGEW rows) - under the physics worker a crash\'s breaks reach the page (dev.html?simw=1&damage=1, the user\'s Cub, a trunk at 30 m/s)');
  const R = runChild({ secs, rest });
  const f = judge(R, say);
  for (const m of f) say('  FAIL  ' + m);
  if (!f.length) say('  ok    the worker\'s breaks on the page, the skin break and the debris ran there');
  console.log('PROBE PERFREST (DMGPAGEW rows): ' + (f.length ? 'FAIL' : 'PASS'));
  process.exit(f.length ? 1 : 0);
}
if (arg('child')) child().catch(e => { console.error(e && e.stack || e); process.exit(2); });
else parent();

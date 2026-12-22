#!/usr/bin/env node
// GATE RECDIVERGE (WS-160b, SEAPLANES 2 Dec) - A FLIGHT THAT DIVERGES IN ITS FIRST FRAME IS IN THE LOG.
//
//   node tools/_recdiverge_check.js   -> "GATE RECDIVERGE: PASS|FAIL"
//
// The user's exported log (2 Dec, the catalogue's Super Petrel "sim diverged" in the first second) held no trace of that
// flight: the recorder's 'flight' event came from the frame's hook only once it saw the pilot RUNNING, and a divergence
// caught in the flight's first frame ended it (endFlight: running = false) before that hook ran. app.js endFlight now
// raises 'flight' itself when the hook has not, and a 'sim-diverged' ending writes 'diverged' (the build, the solver's
// fault with its node's tag, the first non-finite field).
// THE PAGE ITSELF IN NODE (tools/_page_node.js), ?simw=0 (the page's own solver), the stock Cub rolled out; on the first
// frame the flight runs, one node is given 1000 m/s (past the solver's 150 m/s velocity guard, 30_solver G1801), so the
// first step faults and the page ends the flight in that same frame. Asserted (the recorder's own events, FLIGHT_REC.events):
//   1 the flight ended 'sim-diverged';
//   2 a 'flight' event for it (the build's name);
//   3 a 'diverged' event after it carrying the fault (why, the kicked node, its tag) and the build's name.
// RED on master ec3d6db38's app.js (no 'flight', no 'diverged'), by construction.
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
const { spawnSync } = require('child_process');
const argv = process.argv.slice(2);

async function child(out) {
  const { openPage } = require('./_page_node.js');
  const R = { rec: [], errors: [] };
  const P = await openPage({ quiet: true, storage: {}, query: 'simw=0', workers: false });
  const W = P.win;
  try {
    await P.until(() => W.BOOT && W.BOOT.state === 'gone' && W.FLIGHT_PROBE, 600000);
    const FRc = W.FLIGHT_REC;
    R.recOn = !!(FRc && FRc.events);
    const n0 = FRc && FRc.events ? FRc.events(100000).length : 0;   // the events before the flight (the boot's)
    W.document.getElementById('bGo').click();
    const FP = W.FLIGHT_PROBE;
    // the first frame the flight runs: the roll-out's screen gone, the page in flight, the sim at its start
    await P.until(() => { const b = W.document.body.classList; return b.contains('mode-fly') && !b.contains('rollShot') && W.BOOT.state === 'gone' && FP.sim() && !FP.over(); }, 900000);
    const s = FP.sim(), d = FP.def(), k = (d.refs.tailMid && d.refs.tailMid[0]) || 0;
    R.kicked = { node: k, tag: d.nodes[k].tag, t: s.t };
    s.v[k * 3] += 1000;                                    // past the velocity guard: the next step faults
    await P.frames(3);
    R.over = FP.over(); R.outcome = FP.ap() && FP.ap().report ? FP.ap().report.outcome : null;
    R.name = (d.params && d.params.name) || null;
    // the recorder's own events since the Go (FLIGHT_REC.events: as written, the internal 'flight' included)
    if (FRc && FRc.events) for (const e of FRc.events(100000).slice(n0)) if (/^(flight|diverged)$/.test(e[1])) R.rec.push({ k: e[1], d: JSON.parse(JSON.stringify(e[3] || null)) });
  } catch (e) { R.fatal = String(e && e.stack || e).slice(0, 600); }
  R.errors = P.errors.filter(e => !/impostor bake/.test(e)).slice(0, 10);
  fs.writeFileSync(out, JSON.stringify(R));
  P.close();
}

function main() {
  const out = path.join(os.tmpdir(), 'recdiverge_' + process.pid + '.json');
  const r = spawnSync(process.execPath, ['--max-old-space-size=6144', __filename, '--child', out], { stdio: ['ignore', 'inherit', 'inherit'], timeout: 30 * 60 * 1000 });
  let R = null; try { R = JSON.parse(fs.readFileSync(out, 'utf8')); fs.unlinkSync(out); } catch (e) {}
  let fails = 0;
  const v = (ok, line) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + line); };
  if (!R) { console.log('FAIL the page run left no record (exit ' + r.status + ')\nGATE RECDIVERGE: FAIL'); process.exit(1); }
  if (R.fatal) console.log('  fatal: ' + R.fatal);
  console.log('  kicked node ' + JSON.stringify(R.kicked) + '; the recorder ' + (R.recOn ? 'on' : 'OFF') + '; events ' + R.rec.map(e => e.k).join(', '));
  v(R.over && R.outcome === 'sim-diverged', '1 ENDING: the flight ended ' + JSON.stringify(R.outcome) + ' (sim-diverged)');
  const iF = R.rec.findIndex(e => e.k === 'flight'), iD = R.rec.findIndex(e => e.k === 'diverged');
  const F = iF >= 0 ? R.rec[iF].d : null, Dv = iD >= 0 ? R.rec[iD].d : null;
  v(!!F && !!F.build, '2 FLIGHT: the log has the flight - ' + (F ? JSON.stringify(F.build).slice(0, 160) : 'no \'flight\' event'));
  v(!!Dv && iD > iF && !!Dv.fault && Dv.fault.node === R.kicked.node && !!Dv.name,
    '3 DIVERGED: the log says what diverged - ' + (Dv ? JSON.stringify({ name: Dv.name, fault: Dv.fault, firstNaN: Dv.firstNaN }).slice(0, 300) : 'no \'diverged\' event'));
  if (R.errors.length) console.log('  page errors: ' + R.errors.slice(0, 4).join(' | '));
  console.log('GATE RECDIVERGE: ' + (fails ? 'FAIL' : 'PASS'));
  process.exit(fails ? 1 : 0);
}
if (argv[0] === '--child') child(argv[1]).catch(e => { console.error(e && e.stack || e); process.exit(3); });
else main();

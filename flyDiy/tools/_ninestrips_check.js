#!/usr/bin/env node
// GATE NINESTRIPS (WS-366, 20 Dec 2026) - THE STEEP ONE-WAY STRIPS ARE LEFT AND LANDED BY THE TWO AEROPLANES MEANT FOR THEM.
//
// The user (19 Dec): "these guys should clear all strips" - the Carbon Cub (builds/candidates/carbon_cub_ss.json) and the STOL Cessna
// (builds/cessna_stol_2026-12-07.json). Each row is the game's own flight (tools/_tour_lib.js gameHost: the worker's host, the page's pilot and
// placement, the game's default day, damage on): off the strip, round its circuit, back onto it, in to its stand where it has one.
//
//   node tools/_ninestrips_check.js            -> "GATE NINESTRIPS: PASS|FAIL" (7 heavy jobs: --shard=i/7)
//   node tools/_ninestrips_check.js --only=stol:w17      one row
//   PILOT_CORE=<flight_core.js> flies another core (the before / after)
//
// WHAT EACH ROW HOLDS, and what it was before the fix it stands for (claude/oneway-out-2 e28de0b1a):
//   stol:w17     the valley out of the strip read every 50 m; the circle's bank; the flare over the wheels' own ground   (broke up on the wall ahead)
//   stol:w16     the roll off the edge: the rest of the speed from the fall                                              (rejected, or beside the strip)
//   stol:tw_ski  the slope flare's sink on power, read under the wheels                                                  (beside the strip)
//   stol:w6      no go-around off a bounce over a closed end                                                             (through the treetops, 2nd try)
//   carbon:tw_ski  the same flare: it floated the whole strip                                                            (4 go-arounds, never landed)
//   carbon:w17   the roll up on no more power than the hill asks: never off the slope again, never on its nose
//   carbon:w11   8 kt across: the circle is come down only when flown along it; the roll up ends 10 m short               (into the shed on its end)
//                (no taxi-in there: the shed stands on the strip's last 6 m, the map's own fault, and the turn back meets it)
// a  stopped on the strip (or in to its stand) with no fault: nothing broken, yielded or dented, no propeller strike, never beside the strip.
//    ...and it stands on the strip's own box where it stopped, or at its stand (w16: 14 m past the crest's far end, the brakes eased off)
//    One exception, w16's own: the take-off roll may leave the strip over its END, inside its width, when the pilot said so
// b  on the first approach: one flare, no go-around
// c  the touch within 1.5 m of the centreline and at most ACROSS m/s against the slope under it
'use strict';
const fs = require('fs'), path = require('path');
const T = __dirname, ROOT = path.join(T, '..');
const PT = require(path.join(T, 'pilot_trace.js'));
const C = require(process.env.PILOT_CORE ? path.resolve(process.env.PILOT_CORE) : path.join(T, 'flight_core.js'));
const IN = require(path.join(T, 'island_node.js')), TL = require(path.join(T, '_tour_lib.js')), SHD = require(path.join(T, '_shard.js'));
const CARDS = { carbon: 'candidates/carbon_cub_ss.json', stol: 'cessna_stol_2026-12-07.json' };
const ROWS = [['stol', 'w17'], ['stol', 'w16'], ['stol', 'tw_ski'], ['stol', 'w6'], ['carbon', 'tw_ski'], ['carbon', 'w17'], ['carbon', 'w11', { kts: 8, dirDeg: 250 }, 'noStand']];
const OFF = 1.5, ACROSS = 2.5;   // (the sink against the slope: GATE ALTIPORT 6's own limit)
const only = (process.argv.find(a => a.startsWith('--only=')) || '').slice(7);
let bad = 0;
const check = (ok, what, detail) => { if (!ok) bad++; console.log((ok ? '  ok   ' : '  FAIL ') + what + (detail ? '  (' + detail + ')' : '')); };
let W = null;
for (const [card, id, wind, noStand] of ROWS) {
  if (only && only !== card + ':' + id) continue;
  if (!SHD.take()) continue;
  if (!W) W = TL.tourWorld(C, IN, fs, {}).W;
  const t0 = Date.now(), S = W.aerodromes.find(q => q.id === id), R = C.siteRunway(S), def = TL.defOf(C, PT, path.join(ROOT, 'builds', CARDS[card]));
  let day; if (wind) { day = TL.gameDay(C); day.wind = Object.assign({}, day.wind, wind); }
  const H = TL.gameHost(C, W, def, S, S, day ? { day } : {}), stand = noStand ? null : (C.siteOf(id) || {}).stand;
  if (stand && H.ap.setArriveSite) H.ap.setArriveSite(id, null, null);
  const al = c => (c[0] - R.end0.x) * R.dx + (c[2] - R.end0.z) * R.dz, ac = c => (c[0] - R.cx) * R.nx + (c[2] - R.cz) * R.nz;
  const step = H.step; let ph = '', air = false, outAc = null, flares = 0, touch = null, v0 = null;
  H.step = function () {
    const z = step.apply(H, arguments), sim = H.sim, c = sim.cgPos(), v = sim.cgVel(), p = H.ap.phase;
    if (p === 'LIFTOFF') air = true;
    if (!air && p === 'ROLL' && outAc == null && (al(c) < -1 || al(c) > S.len + 1)) outAc = ac(c);
    if (p !== ph) {
      if (p === 'FLARE') flares++;
      if (p === 'ROLLOUT' && !touch && v0) {   // the step before the wheels: its sink against the ground's own rise
        const q = v0, g = (W.terrainH(q.c[0] + q.v[0] * 0.15, q.c[2] + q.v[2] * 0.15) - W.terrainH(q.c[0] - q.v[0] * 0.15, q.c[2] - q.v[2] * 0.15)) / 0.3;
        touch = { off: ac(q.c), sink: g - q.v[1], in: al(q.c) };
      }
      ph = p;
    }
    v0 = { c: Array.from(c), v: Array.from(v) };
    return z;
  };
  const L = TL.flyLeg(C, W, H.sim, H.def, S, S, { host: H, first: true, tMax: 900 }), tag = card + ' ' + id;
  const edge = (L.verdicts || []).some(q => /off the edge/.test(String(q.note || q)));
  const F = L.faults.filter(f => !(f.k === 'off-strip' && /take-off/.test(f.note) && edge && outAc != null && Math.abs(outAc) <= S.wid / 2));
  console.log('  ' + tag + ': ' + TL.fmtLeg(L).trim().slice(0, 260) + ' (' + ((Date.now() - t0) / 1000).toFixed(0) + ' s)');
  check(L.arr.stopS != null && !F.length, tag + ' a: stopped on it, no fault', F.map(f => f.k + ': ' + String(f.note).slice(0, 120)).join('; ') || 'ended ' + L.phases.slice(-2).join('>'));
  const e = H.sim.cgPos(), in1 = al(e) >= 0 && al(e) <= S.len && Math.abs(ac(e)) <= S.wid / 2, dS = stand ? Math.hypot(e[0] - stand.x, e[2] - stand.z) : Infinity;
  check(in1 || dS < 10, tag + ' a: it stands on the strip or at its stand', al(e).toFixed(0) + ' of ' + S.len.toFixed(0) + ' m, ' + ac(e).toFixed(1) + ' m across' + (stand ? ', ' + dS.toFixed(1) + ' m from the stand' : ''));
  check(flares === 1 && !!touch, tag + ' b: landed on the first approach', flares + ' flare(s)');
  check(!!touch && Math.abs(touch.off) <= OFF && touch.sink <= ACROSS, tag + ' c: the touch within ' + OFF + ' m of the line, at most ' + ACROSS + ' m/s against the slope',
    touch ? touch.off.toFixed(1) + ' m off, ' + touch.sink.toFixed(2) + ' m/s, ' + touch.in.toFixed(0) + ' m in' : 'no touch');
}
// (the verdict line is run_gates.js's contract, `^GATE <ID>: PASS$`)
console.log('GATE NINESTRIPS: ' + (bad ? 'FAIL (' + bad + ')' : 'PASS'));
process.exit(bad ? 1 : 0);

#!/usr/bin/env node
// GATE APPRFLY - THE APPROACH SET BY HAND, FLOWN (WS-546; the user 23 Dec, via A0: "properly set approaches for paved strips
// too ... all drawn in the editor ... One slope per end. Fly the steep slope. We'll set the touchdown points and we already
// have the 'base point' set manually, so the pilot just does it").
//
//   node tools/_apprfly_check.js              -> "GATE APPRFLY: PASS|FAIL"
//   node tools/_apprfly_check.js --selftest   -> the same judge on the flights flown WITHOUT the record must go red on the
//                                                rows that say the set approach was flown (2a, 3a): the judge sees the record
//
// The record as the world carries it (27_premises flyWorld: aerodrome.kit.papiGs[k] deg, aerodrome.fly.ends[k] { aim, faf |
// base, ga | gaHdg }), set on the aerodrome by the run's worldMod - k the end flown OVER when landing (43_pilot recordEnd):
//   1 planApproach (pure, no flight): a set end's line ends AT the aim on the ground, starts at the base point (or the set
//     final's start), its slope is the set one, its source 'record'; an end with nothing set is 'computed'; a set slope the
//     obstacle cone would steepen is NOT steepened (the pilot flies what is set)
//   2 THE STEEP SLOPE FLOWN: the Rufus onto Cabin Strip (w1, 383 m, 5.8 % up) at 9 deg, the aim 70 m in, the final from 1500 m:
//     (a) the pilot flew the record (its slope, its aim), (b) down first time, completed, (c) the touch within PAST_AIM of the
//     set aim, (d) flared: sink under SINK_MAX
//   3 A SHALLOW SET SLOPE ON A LONG PAVED STRIP: the Cub onto HOME at 3 deg, the aim 300 m in, the final from 3000 m: the same
//     four rows
'use strict';
const path = require('path'), fs = require('fs');
const T = __dirname, B = path.join(T, '..', 'builds');
const SELF = process.argv.includes('--selftest');
const PAST_AIM = [-30, 80], SINK_MAX = 1.8;
const PT = require(path.join(T, 'pilot_trace.js'));
const C = require(path.join(T, 'flight_core.js'));

const fails = [], oks = [];
const row = (n, ok, what, got) => { (ok ? oks : fails).push((ok ? '  ok   ' : '  FAIL ') + n + ' ' + what + (got != null ? '  (' + got + ')' : '')); };

// --- 1: planApproach, pure ---
{
  // the Jolene world as pilot_trace makes it (--world jolene: tools/island_node.js, the island's premises fixture)
  const fx = path.join(T, 'fixtures', 'island_jolene.json');
  const W = require(path.join(T, 'island_node.js')).islandWorld('jolene', { premises: fs.existsSync(fx) ? fs.readFileSync(fx, 'utf8') : null });
  const P = C.planApproach;
  if (typeof P !== 'function') row('1', false, 'planApproach is exported', typeof P);
  else {
    const a0 = (W && W.aerodromes || []).find(a => a.id === 'w1');
    if (!a0) row('1', false, 'Cabin Strip (w1) in the Jolene world', 'none');
    else {
      const a = Object.assign({}, a0, { kit: Object.assign({}, a0.kit || {}, { papiGs: [9, null] }),
        fly: Object.assign({}, a0.fly || {}, { ends: [{ aim: 70, faf: 1500 }, null] }) });
      const L = P(W, a, 0), u = [Math.cos(a.hdg), Math.sin(a.hdg)];
      const thr = [a.x - u[0] * a.len / 2, a.z - u[1] * a.len / 2], aim = [thr[0] + u[0] * 70, thr[1] + u[1] * 70];
      const last = L && L.path[L.path.length - 1], first = L && L.path[0];
      row('1a', !!L && L.source === 'record' && Math.abs(L.gs - 9) < 1e-6, 'a set end: source record, the set slope', L && (L.source + ' ' + L.gs + ' deg'));
      row('1b', !!last && Math.hypot(last[0] - aim[0], last[1] - aim[1]) < 0.2 && Math.abs(last[2] - W.terrainH(aim[0], aim[1])) < 0.2,
        'its line ends at the aim, on the ground', last && last.join(','));
      row('1c', !!first && Math.abs(Math.hypot(first[0] - aim[0], first[1] - aim[1]) - (1500 + 70)) < 1, 'its line starts at the set final (faf + aim from the aim)',
        first && Math.round(Math.hypot(first[0] - aim[0], first[1] - aim[1])) + ' m');
      const base = [thr[0] - u[0] * 1200 + -u[1] * 300, thr[1] - u[1] * 1200 + u[0] * 300];
      const Lb = P(W, Object.assign({}, a, { fly: { ends: [{ aim: 70, base }, null] } }), 0);
      row('1d', !!Lb && Lb.faf === 1200, 'a base point sets the final: its distance out along the runway', Lb && Lb.faf);
      const Lc = P(W, a0.kit && a0.kit.papiGs ? Object.assign({}, a0, { kit: {} }) : a0, 1);
      row('1e', !!Lc && Lc.source === 'computed', 'an end with nothing set: computed', Lc && Lc.source);
    }
  }
}

// --- 2, 3: flown ---
const fly = (n, plane, id, gsDeg, aim, faf) => {
  const o = PT.parseArgs([path.join(B, plane), '--world', 'jolene', '--from', id, '--to', id, '--stand', '--day-wind', '1,131', '--max', '1500']);
  o.worldMod = W => {
    if (SELF) return W;
    const a = W.aerodromes.find(x => x.id === id);
    const ks = a.landHdg == null ? [0, 1] : [Math.abs(Math.cos(a.landHdg - a.hdg) + 1) < 1e-3 ? 1 : 0];
    const g = [null, null], e = [null, null];
    for (const k of ks) { g[k] = gsDeg; e[k] = { aim, faf }; }
    a.kit = Object.assign({}, a.kit || {}, { papiGs: g });
    a.fly = Object.assign({}, a.fly || {}, { ends: e });
    return W;
  };
  let r = null;
  try { const out = PT.runTrace(o); r = out && out.summary ? out.summary : out; } catch (e) { row(n, false, plane + ' at ' + id + ' flew', e.message); return; }
  const A = (r && r.appr) || {}, Ld = (r && r.landing) || {};
  const rec = A.record || null;
  console.log('  .. ' + n + ' ' + plane + ' ' + id + ': ' + (r && r.outcome) + ', ' + (r && r.goArounds) + ' GA, past aim ' + Ld.pastAim + ' m, sink ' + Ld.sink + ', gsWhy ' + A.gsWhy);
  row(n + 'a', !!rec && rec.gs === gsDeg && rec.aim === aim && A.gsWhy === 'record', 'flew the set approach (' + gsDeg + ' deg, aim ' + aim + ' m)',
    rec ? 'record ' + rec.gs + ' deg / aim ' + rec.aim + ', gsWhy ' + A.gsWhy : 'no record flown, gsWhy ' + A.gsWhy);
  row(n + 'b', r && r.outcome === 'completed' && (r.goArounds || 0) === 0, 'down first time, completed', r && (r.outcome + ', ' + r.goArounds + ' GA'));
  row(n + 'c', Ld.pastAim != null && Ld.pastAim >= PAST_AIM[0] && Ld.pastAim <= PAST_AIM[1], 'touched within ' + PAST_AIM.join('..') + ' m of the set aim', Ld.pastAim + ' m');
  row(n + 'd', Ld.sink != null && Math.abs(Ld.sink) <= SINK_MAX, 'flared: sink under ' + SINK_MAX + ' m/s', Ld.sink);
};
fly('2', 'rufus_2026-10-18_certified.json', 'w1', 9, 70, 1500);
fly('3', 'cub_2026-09-20_corrected.json', 'HOME', 3, 300, 3000);

for (const s of oks.concat(fails)) console.log(s);
if (SELF) {
  const caught = ['2a', '3a'].filter(k => fails.some(f => f.indexOf(' ' + k + ' ') > 0));
  const ok = caught.length === 2;
  console.log('GATE APPRFLY SELFTEST: ' + (ok ? 'PASS' : 'FAIL') + ' (rows ' + (caught.join(', ') || 'none') + ' caught the flights without the record)');
  process.exit(ok ? 0 : 1);
}
console.log('GATE APPRFLY: ' + (fails.length ? 'FAIL (' + fails.length + ')' : 'PASS'));
process.exit(fails.length ? 1 : 0);

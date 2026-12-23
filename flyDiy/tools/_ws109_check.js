#!/usr/bin/env node
// GATE WS109 - THE APPROACH AND THE LANDING ROLL (the user's register, 29 Nov, via A0).
//   WS-109: "the final approach is almost always too short, there's a sharp turn right before landing ... the pilot does not
//   accept to sink much more than -2.5/3 m/s ... adds throttle in the last turn before final, which puts it systematically on
//   top of its trajectory ... misses and goes around again and again"; the Chinook onto 02/20: "lands on 3rd try, far away
//   from the touchdown point, with almost no flaring, so quite a hard touchdown".
//   WS-112: "a jodel land at the mountainside strip, and it stopped mid-way, then rolled down and crashed. The pilot should
//   have held the throttle ... and if it fails, at least it should hold the brakes" - "expert for sure, student could fail that".
//
//   node tools/_ws109_check.js              -> "GATE WS109: PASS|FAIL"
//   node tools/_ws109_check.js --selftest   -> the judge on the flights the pilot flew BEFORE the fix (edde7ef2b, recorded
//                                              below) must go red on rows 1, 3, 4 and 6
//
// Each cell is one tools/final_probe.js flight (pilot_trace on Jolene, its own process, one at a time):
//   1 THE CHINOOK ONTO 02/20 (w2), each persona that gets off the ground: down FIRST TIME (no go-around), the touch within
//     PAST_AIM of the aim (metres past it, measured), and FLARED: the touchdown sink under SINK_MAX (the user: "well under
//     1 m/s"). A persona the take-off rejects (the physics' take-off, not this pilot's approach - A0 29 Nov) is said, not passed
//   2 A STABILISED STRAIGHT FINAL: every approach of the fleet's circuits rolls out of its last turn FINAL_S seconds or more
//     from the aim
//   3 GO-AROUNDS RARE: the fleet's circuits land first time (the C172 Student and the float Cub's Student went round 1 and 2
//     times before)
//   4 THE ALTIPORTS, one row each - Mountainside (w4, 33 % in its middle), Skyline (tw_ski) (Ardent is snow: below): the EXPERT
//     Jodel lands and rolls on power to the flat top; the STUDENT reaches the top or stops on the brakes; neither ever rolls
//     back more than BACK_MAX metres (30 s held past the stop), nor capsizes. The technique (the user 30 Nov, via A0): "land
//     faster, and push the throttle directly when touching down, sometimes max power. You can't let the plane slowdown"
//   5 THE BRAKE RULE, FORCED: the Expert's landing roll held to 0.12 of throttle (it cannot climb): parked on the brakes,
//     never rolled back
//   6 WS-515, THE RUFUS ONTO THE CABIN STRIP OVER THE PAGE'S OBSTACLE (the user 22 Dec: "hard slipping rather than trying to properly
//     line up"): a 9.5 m canopy 25 m before each end (the page's trunks / houses, which node's world lacks - pilot_trace --end-obst),
//     from the stand on the page's day; FLAPLESS as the page's Rufus lands (G2034 at the game's load - --flapless) and flapped:
//     each down first time, touched within PAST_AIM of its aim. Master planned the flapless one at gsMax (9.1 deg, a slope
//     counting a landing flap), could not hold the nose on it, slipped, went round 43 and 49 m off the centreline and gave up
'use strict';
const path = require('path'), fs = require('fs'), os = require('os');
const argv = process.argv.slice(2);
const SHD = require(path.join(__dirname, '_shard.js'));   // run_gates' --shard=i/N: the cells round-robin, each shard judges its own

const PAST_AIM = [-30, 80], SINK_MAX = 1.0, FINAL_S = 30, BACK_MAX = 3;
const CELLS = {
  chinook: ['chinook:w2:expert:w2', 'chinook:w2:student:w2'],
  fleet: ['c172:HOME:student', 'jodel:HOME:expert', 'cub:HOME:expert', 'pa18f:SEA:student:SEA'],
  // (Ardent - mt_strip - is SNOW: a wheeled Jodel stands on its nose there whatever the pilot - edde7ef2b's slow arrival at
  // 14.5 m/s pitched to -49 deg in 1.2 s on idle, the fast one at 19 m/s capsized. Ardent is the skis' strip: GATE SKISARDENT)
  slope: [['Mountainside', 'jodel:w4:expert', 'jodel:w4:student'], ['Skyline', 'jodel:tw_ski:expert', 'jodel:tw_ski:student']],
  forced: ['jodel:w4:expert:HOME:cap0.12'],
  cabin: ['rufus:w1:expert:w1:flapless+obst9.5+stand+day', 'rufus:w1:expert:w1:obst9.5+stand+day'],
};

function judge(R) {
  const F = [], ok = (c, l, i) => { console.log((c ? '  ok   ' : '  FAIL ') + l + (i ? '  (' + i + ')' : '')); if (!c) F.push(l); };
  const by = k => R.find(c => c.cell === k) || { cell: k, error: 'not flown' };
  const here = k => !SHD.S || R.some(c => c.cell === k);   // (a shard judges the cells it flew)
  const noTo = c => /rejected-takeoff/.test(c.outcome || '');
  // 1 the Chinook
  let flown = 0;
  for (const k of CELLS.chinook) {
    if (!here(k)) continue;
    const c = by(k);
    if (noTo(c)) { console.log('  note ' + k + ': the take-off was rejected (' + (c.says || []).join(' | ').slice(0, 140) + ') - its landing not judged'); continue; }
    flown++;
    const L = c.landing || {};
    ok(c.outcome === 'completed' && c.goArounds === 0, '1 ' + k + ' down first time', c.outcome + ', ' + c.goArounds + ' GA');
    ok(L.pastAim != null && L.pastAim >= PAST_AIM[0] && L.pastAim <= PAST_AIM[1], '1 ' + k + ' touched within ' + PAST_AIM.join('..') + ' m of the aim', L.pastAim + ' m');
    ok(L.sink != null && L.sink < SINK_MAX, '1 ' + k + ' flared: touchdown sink under ' + SINK_MAX + ' m/s', L.sink + ' m/s');
  }
  if (CELLS.chinook.some(here)) ok(flown > 0, '1 at least one Chinook persona flew the approach to 02/20', flown + ' of ' + CELLS.chinook.length);
  // 2 + 3 the fleet's circuits
  for (const k of CELLS.fleet) {
    if (!here(k)) continue;
    const c = by(k);
    const apps = c.apps || [], short = apps.filter(a => !a.rollout || a.rollout.s < FINAL_S);
    ok(apps.length > 0 && !short.length, '2 ' + k + ' every final rolled out ' + FINAL_S + ' s or more from the aim',
      apps.map(a => a.rollout ? a.rollout.s + ' s' : 'none').join(', ') || c.outcome);
    ok(c.outcome === 'completed' && c.goArounds === 0, '3 ' + k + ' landed first time', c.outcome + ', ' + c.goArounds + ' GA');
  }
  // 4 the altiports
  for (const [site, ke, ks] of CELLS.slope) {
    if (!R.some(c => c.cell === ke || c.cell === ks)) continue;   // (the selftest's record has Mountainside alone)
    const e = by(ke), s = by(ks);
    ok(e.slopeRoll && e.slopeRoll.end === 'top', '4 the Expert Jodel rolls on power to the top of ' + site, JSON.stringify(e.slopeRoll) + ', ' + e.outcome);
    ok(s.slopeRoll && (s.slopeRoll.end === 'top' || /^parked/.test(s.slopeRoll.end)), '4 the Student Jodel reaches the top of ' + site + ' or parks on the brakes', JSON.stringify(s.slopeRoll) + ', ' + s.outcome);
    for (const c of [e, s]) {
      ok(c.roll && c.roll.back <= BACK_MAX, '4 ' + c.cell + ' never rolls back more than ' + BACK_MAX + ' m', c.roll && c.roll.back + ' m');
      ok(c.outcome === 'completed', '4 ' + c.cell + ' completed (no capsize)', c.outcome);
    }
  }
  // 5 the forced case
  if (here(CELLS.forced[0])) {
    const c = by(CELLS.forced[0]);
    ok(c.slopeRoll && /^parked/.test(c.slopeRoll.end) && c.roll && c.roll.back <= BACK_MAX, '5 the roll held to 0.12 of throttle parks on the brakes, no roll-back',
      JSON.stringify(c.slopeRoll) + ', back ' + (c.roll && c.roll.back) + ' m');
  }
  // 6 WS-515: the Rufus over the Cabin Strip's obstacle, flapless and flapped
  for (const k of CELLS.cabin) {
    if (!here(k)) continue;
    const c = by(k), L = c.landing || {};
    if (c.error) continue;
    ok(c.outcome === 'completed' && c.goArounds === 0, '6 ' + k + ' down first time over the obstacle', c.outcome + ', ' + c.goArounds + ' GA');
    ok(L.pastAim != null && L.pastAim >= PAST_AIM[0] && L.pastAim <= PAST_AIM[1], '6 ' + k + ' touched within ' + PAST_AIM.join('..') + ' m of the aim', L.pastAim + ' m');
  }
  for (const c of R) if (c.error) ok(false, '  ' + c.cell + ' flew', c.error.replace(/\s+/g, ' ').slice(-160));
  return F;
}

// THE FLIGHTS BEFORE THE FIX (final_probe on edde7ef2b's pilot, 29 Nov: base.json and base_slope.json,
// recorded 29 Nov) - the judge must turn these red (row 5's forced case has no record before the fix: it is not claimed)
const BEFORE = [
  { cell: 'chinook:w2:expert:w2', outcome: 'completed', goArounds: 0, landing: { pastAim: 18, sink: 1.78 }, apps: [{ rollout: { s: 60.6 } }] },
  { cell: 'chinook:w2:student:w2', outcome: 'rejected-takeoff', goArounds: 0, says: ['rejected-takeoff'] },
  { cell: 'c172:HOME:student', outcome: 'completed', goArounds: 1, landing: { pastAim: 52, sink: 1.18 }, apps: [{ rollout: { s: 41.2 } }, { rollout: { s: 41.1 } }] },
  { cell: 'jodel:HOME:expert', outcome: 'completed', goArounds: 0, apps: [{ rollout: { s: 53 } }] },
  { cell: 'cub:HOME:expert', outcome: 'completed', goArounds: 0, apps: [{ rollout: { s: 65.1 } }] },
  { cell: 'pa18f:SEA:student:SEA', outcome: 'completed', goArounds: 2, apps: [{ rollout: { s: 42.4 } }, { rollout: { s: 42.7 } }, { rollout: { s: 41.9 } }] },
  { cell: 'jodel:w4:expert', outcome: 'capsized', goArounds: 0, slopeRoll: null, roll: { back: 302 } },
  { cell: 'jodel:w4:student', outcome: 'capsized', goArounds: 1, slopeRoll: null, roll: { back: 3 } },
  // (row 6: master 8dec759d6 + the probe, ws515-cd, 23 Dec - the flapless Rufus gave up after two go-arounds 43 / 49 m off the line)
  { cell: 'rufus:w1:expert:w1:flapless+obst9.5+stand+day', outcome: 'gave-up', goArounds: 2, landing: {} },
];

if (argv.includes('--selftest')) {
  console.log('WS109 SELFTEST: the flights before the fix (edde7ef2b) must go red');
  const F = judge(BEFORE);
  const caught = ['1 ', '3 ', '4 ', '6 '].every(p => F.some(f => f.startsWith(p)));
  console.log('GATE WS109 SELFTEST: ' + (caught ? 'PASS (rows 1, 3, 4, 6 caught the old pilot)' : 'FAIL (a row passed the old pilot)'));
  process.exit(caught ? 0 : 1);
} else {
  const { runCell } = require('./final_probe.js');
  console.log('WS109: the approach (the Chinook onto 02/20, the fleet\'s finals) and the landing roll up Mountainside');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ws109_'));
  const R = [];
  // (a row's cells are ONE heavy job - the Chinook's two personas, an altiport's Expert and Student - so the shard that flies
  // them judges the whole row: dealt one by one, the Expert and the Student of a row landed in two shards, each judging half)
  for (const job of [CELLS.chinook, ...CELLS.fleet.map(k => [k]), ...CELLS.slope.map(r => r.slice(1)), ...CELLS.forced.map(k => [k]), CELLS.cabin]) {
    if (!SHD.take()) continue;
    for (const k of job) {
      const t0 = Date.now(); const r = runCell(k, null, dir); R.push(r);
      console.log('  .. ' + k + ': ' + (r.error ? 'ERROR' : r.outcome + ', ' + r.goArounds + ' GA') + ' (' + Math.round((Date.now() - t0) / 1000) + ' s)');
    }
  }
  const F = judge(R);
  try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) {}
  // (the verdict line is run_gates.js's contract, `^GATE <ID>: PASS$`: a shard's tag inside it never matched - every sharded
  // run read FAIL whatever its rows, L40U 2 Dec; the tag on its own line, as GATE TOUR's)
  if (SHD.tag) console.log('  (' + SHD.tag.trim() + ')');
  console.log('GATE WS109: ' + (F.length ? 'FAIL (' + F.length + ')' : 'PASS'));
  process.exit(F.length ? 1 : 0);
}

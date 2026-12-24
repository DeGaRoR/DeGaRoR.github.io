#!/usr/bin/env node
// GATE PILOTPAGE (G3320, the PILOT COORDINATOR, 19 Oct) - THE PILOT FLOWN IN THE PAGE, NOT ONLY IN NODE.
//
// The user (18 Oct, through A0): "the pilot tests should ensure to do some actual browser-based flying. Not for all
// tests, but to validate, in case the numerical simulations would not be fully representative." And the Rufus B
// repro of 18-19 Oct showed what a node-only bar misses: the user flies the STUDENT, every rig flew the default
// expert - node reproduced the swing the moment it flew the student.
//
//   node tools/_pilotpage_check.js            -> "GATE PILOTPAGE: PASS|FAIL (n)"
//   --only=cub_expert,rufus_student   --keep (the run's files kept: casts, samples, reports)   --out=<dir>
//   --selftest   the day row's negatives (no flight): a different day, the same day at another start time (utc) and a page with no day are red
//
// A GPU job on a QUIET box (the page's legs at the user's dilation): boxlock.sh take gpu <who> "TIMED-free ..."
// first. Run when 43_pilot / 39b_servos / 38_nav / src/core change (A0, 18 Oct); ~30 min for the default list.
//
// THE LEGS are tools/pilotpage_legs.json - ONE list (the build paths, the order, the persona, the page query, the
// accepted known faults): a leg of kind 'judge' is held to the bar, 'info' is printed and never red. Per leg:
//   the PAGE: tools/tour_real.js (a headed Chrome on the GPU, the page from this tree, the build in the WIP slot, the
//     route pref from the order, the persona set in the shed's #selPersona, damage the game's default, 2x);
//   the NODE twin (node: true legs - the default pilot only, tour_real_node has no persona): tools/tour_real_node.js
//     --game, then tools/tour_real_report.js holds the page's track to node's.
// THE BAR (judge legs):
//   1 the leg stopped at its To (STOPPED, the pilot's outcome 'completed'), the page rig named no fault (no crash,
//     no To-picker failure, no time-out);
//   2 node twins: the twin flew the PAGE's day (its legs.json start.day, handed to the twin: red when the two differ or
//     the page recorded none - PILOT-REDS 23 Dec); the page's touchdown within bar.tdDeltaM (60 m) of node's, and no
//     stretch of the page's track more than bar.stretchM (50 m) from node's (tour_real_report's 'every stretch over 20 m');
//   3 a known class (leg.known) is printed beside the leg, never excused silently.
// The page legs run FIRST, one at a time (the GPU, a quiet CPU); the node twins after them, in parallel (CPU), each
// handed its page's day.
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
const { spawn, spawnSync } = require('child_process');

const T = __dirname, ROOT = path.resolve(T, '..', '..');
const argv = process.argv.slice(2);
const opt = (k, d) => { const a = argv.find(x => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const KEEP = argv.includes('--keep');
const LIST = JSON.parse(fs.readFileSync(path.join(T, 'pilotpage_legs.json'), 'utf8'));
const ONLY = opt('only', null) ? new Set(opt('only').split(',')) : null;
const LEGS = LIST.legs.filter(L => !ONLY || ONLY.has(L.id));
const BAR = Object.assign({ tdDeltaM: 60, stretchM: 50 }, LIST.bar || {});
const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\..*/, '');
// (the disk rule, 19 Oct: the run's files under the system temp, removed at the end unless --keep)
const OUT = path.resolve(opt('out', path.join(os.tmpdir(), 'pilotpage_' + stamp)));
fs.mkdirSync(OUT, { recursive: true });
const log = s => console.log(s);
const node = process.execPath;

// PILOT-REDS (23 Dec, A0's order via the Pilot coordinator): THE NODE TWIN FLIES THE PAGE'S OWN DAY. It flew the node
// game's day (tour_real_node --game: _tour_lib gameDay) while the page flew its own (tour_real.js legs.json start.day /
// start.weather), and a day decides the departure: cub_expert's page rolled from 108.9 m after a 127 deg turn, node from
// 202.2 m after 253 deg, the tracks parted from the taxi on ('the page flew 753 m off node's track') while the landings
// agreed (78 vs 77.3 m in) - two flights compared, not one flight in two hosts. The page now flies FIRST and its twin
// is handed the page's day (--day @<the page's legs.json>); the row 'the twin flew the page's day' compares the two
// days and weathers as recorded (the page's legs.json start, the twin's world) and is red when they differ or the page
// recorded none - never a comparison of two different days again
function runNodeTwin(L, pageDir) {
  return new Promise(res => {
    const out = path.join(OUT, L.id + '_node.json');
    const p = spawn(node, ['--max-old-space-size=2048', path.join(T, 'tour_real_node.js'), '--root', ROOT, '--game', '--build', L.build,
      '--order', L.order, '--damage', String(L.damage ?? 1), '--out', out, '--day', '@' + path.join(pageDir, 'legs.json')], { stdio: ['ignore', 'pipe', 'pipe'] });
    let err = '';
    p.stderr.on('data', d => { err += d; });
    p.on('close', code => res({ code, out, err: err.slice(-400) }));
  });
}

function runPage(L) {
  const dir = path.join(OUT, L.id);
  const a = [path.join(T, 'tour_real.js'), '--root', ROOT, '--build', L.build, '--order', L.order, '--damage', String(L.damage ?? 1),
    '--rate', '2', '--cast-nth', '60', '--out', dir];
  if (L.persona) a.push('--persona', L.persona);
  if (L.q) a.push('--q', L.q);
  const r = spawnSync(node, a, { encoding: 'utf8', timeout: (L.timeoutMin || 15) * 60_000, maxBuffer: 64 << 20 });
  const txt = (r.stdout || '') + (r.stderr || '');
  const udd = (txt.match(/profile (\S*tour_real_udd_\S+)/) || [])[1];
  if (udd && !KEEP) try { fs.rmSync(udd, { recursive: true, force: true }); } catch (e) {}
  let legs = null; try { legs = JSON.parse(fs.readFileSync(path.join(dir, 'legs.json'), 'utf8')); } catch (e) {}
  return { dir, legs, timedOut: !!(r.error && r.error.code === 'ETIMEDOUT'), tail: txt.split('\n').filter(Boolean).slice(-3).join(' | ') };
}

// a CIRCUIT leg (circuit: true - the story's start, Rufus off the Cabin Strip): tools/rollout_perf.js --from <the order's
// first> --dest CIRCUIT, the pilot's own report read at the end (tour_real flies legs between two aerodromes)
function runCircuit(L) {
  const from = L.order.split(',')[0];
  const a = [path.join(T, 'rollout_perf.js'), '--build', L.build, '--from', from, '--dest', 'CIRCUIT', '--cam', 'chase', '--secs', String(L.secs || 540),
    '--eval', 'JSON.stringify((() => { const ap = FLIGHT_PROBE.ap(); return { phase: ap.phase, t: ap.t, report: ap.report || null, gaN: ap.gaN || 0 }; })())',
    '--label', 'pilotpage_' + L.id, '--out', path.join(OUT, L.id + '.json'), '--quiet'];
  if (L.persona) a.push('--persona', L.persona);
  if (L.q) a.push('--q', L.q);
  const r = spawnSync(node, a, { encoding: 'utf8', timeout: (L.timeoutMin || 12) * 60_000, maxBuffer: 64 << 20 });
  const txt = (r.stdout || '') + (r.stderr || '');
  let ev = null; const m = txt.match(/eval: ("(?:[^"\\]|\\.)*")\s*$/m);
  try { ev = m ? JSON.parse(JSON.parse(m[1])) : null; } catch (e) {}
  return { ev, timedOut: !!(r.error && r.error.code === 'ETIMEDOUT'), tail: txt.split('\n').filter(Boolean).slice(-2).join(' | ') };
}

// the twin flew the page's day: the page's legs.json start.day / start.weather against the twin's world.day / world.weather
// (JSON-equal); the page recording no day is red too (the twin then flew another day than the page's, unknown)
function sameDay(pageLegs, tw) {
  const st = pageLegs && pageLegs.start;
  if (!st || st.day == null) return { ok: false, why: 'the page recorded no day (start.day ' + (st ? JSON.stringify(st.day) : 'no start') + ', weather ' + (st ? JSON.stringify(st.weather) : '-') + ')' };
  let nj = null; try { nj = JSON.parse(fs.readFileSync(tw.out, 'utf8')); } catch (e) {}
  const w = nj && nj.world;
  if (!w) return { ok: false, why: 'no twin world read' };
  // START AGAINST START (the box run, 23 Dec: the row was red on its own read - the twin's world.day is written at its END,
  // utc 4493.2 against the page's start 3798.2, the 695 s it flew). The twin's start is its utc less rate x its sim time
  // (the last leg's tEnd); that must be the page's within 1 s, and every other field of the day JSON-equal
  const simT = Math.max(0, ...((nj.legs || []).map(l => +l.tEnd || 0)));
  const dayNoUtc = d => { if (!d || typeof d !== 'object') return d; const o = Object.assign({}, d); delete o.utc; return o; };
  const a = JSON.stringify(dayNoUtc(st.day)), b = JSON.stringify(dayNoUtc(w.day)), c = JSON.stringify(st.weather ?? null), d = JSON.stringify(w.weather ?? null);
  if (a !== b) return { ok: false, why: 'the page ' + a + ', the twin ' + b };
  const uP = st.day && st.day.utc, uT = w.day && w.day.utc;
  if (uP != null || uT != null) {
    const u0 = Number.isFinite(uT) ? uT - (w.day.rate ?? 1) * simT : NaN;
    if (!Number.isFinite(uP) || !Number.isFinite(u0) || Math.abs(u0 - uP) > 1)
      return { ok: false, why: 'the start time: the page utc ' + uP + ', the twin ' + (Number.isFinite(u0) ? u0.toFixed(1) : uT) + ' (its end ' + uT + ' less ' + simT.toFixed(1) + ' s flown)' };
  }
  if (c !== d) return { ok: false, why: 'the weather: the page ' + c + ', the twin ' + d };
  return { ok: true };
}

function compare(L, pageDir, nodeJson) {
  const out = path.join(OUT, L.id + '_cmp');
  spawnSync(node, [path.join(T, 'tour_real_report.js'), '--root', ROOT, '--page', pageDir, '--node', nodeJson, '--out', out, '--no-media'],
    { encoding: 'utf8', timeout: 5 * 60_000 });
  try { return JSON.parse(fs.readFileSync(path.join(out, 'compare.json'), 'utf8')).legs[0]; } catch (e) { return null; }
}

if (argv.includes('--selftest')) {
  // the day row's negatives, no flight: the same day is ok; a different day (the node game's own, as before) and a page
  // that recorded none are red
  const day8 = { name: 'Standard · light breeze 8 kt', wind: { kts: 8, dirDeg: 250 } }, day1 = { name: 'game', wind: { kts: 1, dirDeg: 131 } };
  const tw = (d, tEnd) => { const f = path.join(OUT, 'tw_' + Math.random().toString(36).slice(2) + '.json'); fs.writeFileSync(f, JSON.stringify({ legs: tEnd != null ? [{ tStart: 0, tEnd }] : [], world: { day: d, weather: null } })); return { out: f }; };
  const atU = (d, utc) => Object.assign({}, d, { utc, rate: 1 });
  const cases = [['the same day', sameDay({ start: { day: day8, weather: null } }, tw(day8)).ok === true],
                 ['another day is red', sameDay({ start: { day: day8, weather: null } }, tw(day1)).ok === false],
                 ['no page day is red', sameDay({ start: { day: null, weather: null } }, tw(day8)).ok === false],
                 // the box's own numbers: the page starts at 3798.2, the twin ends at 4493.2 after 694.9 s flown
                 ['the same start, read at the twin\'s end, is ok', sameDay({ start: { day: atU(day8, 3798.24), weather: null } }, tw(atU(day8, 4493.16), 694.92)).ok === true],
                 ['the same day, a different utc is red', sameDay({ start: { day: atU(day8, 3798.24), weather: null } }, tw(atU(day8, 5093.16), 694.92)).ok === false]];
  for (const [k, ok] of cases) log((ok ? '  ok   ' : '  FAIL ') + k);
  try { fs.rmSync(OUT, { recursive: true, force: true }); } catch (e) {}
  const good = cases.every(c => c[1]);
  log('GATE PILOTPAGE selftest: ' + (good ? 'PASS' : 'FAIL'));
  process.exit(good ? 0 : 1);
}
(async () => {
  log('PILOTPAGE: ' + LEGS.length + ' legs (' + LEGS.map(L => L.id).join(', ') + ') · out ' + OUT);
  // the page legs first, one at a time (the GPU, a quiet CPU); then the node twins, in parallel, each on its page's day
  const pages = {}, circuits = {}, mins = {};
  for (const L of LEGS) {
    const t0 = Date.now();
    if (L.circuit) circuits[L.id] = runCircuit(L); else pages[L.id] = runPage(L);
    mins[L.id] = (Date.now() - t0) / 60000;
    log('  page ' + L.id + ' flown (' + mins[L.id].toFixed(1) + ' min)');
  }
  const twins = {};
  const nodeLegs = LEGS.filter(L => L.node && pages[L.id] && pages[L.id].legs);
  if (nodeLegs.length) {
    log('  node twins on the pages\' days (' + nodeLegs.map(L => L.id).join(', ') + ')');
    const rs = await Promise.all(nodeLegs.map(L => runNodeTwin(L, pages[L.id].dir)));
    nodeLegs.forEach((L, i) => { twins[L.id] = rs[i]; log('    ' + L.id + ' node exit ' + rs[i].code + (rs[i].code ? ' ' + rs[i].err : '')); });
  }
  let red = 0;
  for (const L of LEGS) {
    const t0 = Date.now() - mins[L.id] * 60000;
    if (L.circuit) {
      const R = circuits[L.id], rp = R.ev && R.ev.report, ld = rp && rp.landing, why = [];
      if (R.timedOut) why.push('the page rig timed out');
      if (!R.ev) why.push('no report read (' + R.tail + ')');
      else {
        if (R.ev.phase !== 'STOPPED') why.push('ended in ' + R.ev.phase);
        if (!rp || rp.outcome !== 'completed') why.push("the pilot's outcome " + (rp ? rp.outcome : 'none'));
        if (ld && ld.onStrip === false) why.push('landed off the strip (' + ld.tdIn + ' m in, ' + ld.offCentre + ' m off the centreline, ' + ld.stopLeft + ' m left)');
        if (R.ev.gaN) why.push(R.ev.gaN + ' go-around(s)');
      }
      const land = ld ? ' · touch ' + ld.V + ' m/s, sink ' + ld.sink + ', ' + ld.tdIn + ' m in, ' + ld.stopLeft + ' m left' : '';
      const verd = rp && rp.verdicts ? ' · said ' + [...new Set(rp.verdicts.map(v => v.code))].join(',') : '';
      const head = L.id + ' (' + L.order.split(',')[0] + ' circuit, ' + (L.persona || 'expert') + ', ' + ((Date.now() - t0) / 60000).toFixed(1) + ' min)';
      if (L.kind === 'info') log('INFO ' + head + (why.length ? ': ' + why.join('; ') : ': clean') + land + verd);
      else if (why.length) { red++; log('FAIL ' + head + ': ' + why.join('; ') + land + verd); }
      else log('PASS ' + head + land + verd);
      continue;
    }
    const P = pages[L.id];
    const G = P.legs && P.legs.legs && P.legs.legs[0];
    const rep = G && G.report && G.report.report;
    const why = [];
    if (P.timedOut) why.push('the page rig timed out');
    if (!G) why.push('no leg recorded (' + P.tail + ')');
    else {
      if (!(G.stop && G.stop.ph === 'STOPPED')) why.push('not STOPPED at ' + L.order.split(',').pop() + ' (' + (G.stop ? G.stop.ph : G.report && G.report.phase) + ')');
      if (!rep || rep.outcome !== 'completed') why.push("the pilot's outcome " + (rep ? rep.outcome : 'none'));
      if (G.faults && G.faults.length) why.push('rig faults ' + G.faults.map(f => f.k + (f.note ? ': ' + String(f.note).slice(0, 80) : '')).join('; '));
    }
    let cmpNote = '';
    if (L.node && G) {
      const tw = twins[L.id];
      const D = sameDay(P.legs, tw);
      if (!D.ok) why.push("the twin flew the page's day - " + D.why);
      const C = tw && !tw.code ? compare(L, P.dir, tw.out) : null;
      if (!C) why.push('no page-vs-node comparison');
      else {
        const td = C.delta && C.delta.td, runs = (C.dev && C.dev.runs) || [];
        const worst = runs.reduce((m, r) => Math.max(m, r.max || 0), 0);
        cmpNote = ' · vs node: touchdown ' + (td == null ? '-' : td.toFixed(1) + ' m') + ', track p95 ' + (C.dev ? C.dev.p95 : '-') + ' m, worst stretch ' + worst.toFixed(0) + ' m';
        if (td == null || Math.abs(td) > BAR.tdDeltaM) why.push('touchdown ' + (td == null ? 'missing' : td.toFixed(1) + ' m') + ' from node\'s (bar ' + BAR.tdDeltaM + ')');
        if (worst > BAR.stretchM) why.push('the page flew ' + worst.toFixed(0) + ' m off node\'s track (bar ' + BAR.stretchM + ')');
      }
    }
    const land = rep && rep.landing ? ' · touch ' + rep.landing.V + ' m/s, sink ' + rep.landing.sink + ', ' + rep.landing.tdIn + ' m in' + (rep.landing.onStrip === false ? ' OFF THE STRIP' : '') : '';
    const verd = rep && rep.verdicts ? ' · said ' + [...new Set(rep.verdicts.map(v => v.code))].join(',') : '';
    const head = L.id + ' (' + L.order + ', ' + (L.persona || 'expert') + ', ' + ((Date.now() - t0) / 60000).toFixed(1) + ' min)';
    if (L.kind === 'info') log('INFO ' + head + (why.length ? ': ' + why.join('; ') : ': clean') + land + verd + (L.known ? ' [known: ' + L.known + ']' : ''));
    else if (why.length) { red++; log('FAIL ' + head + ': ' + why.join('; ') + land + verd + cmpNote + (L.known ? ' [known: ' + L.known + ']' : '')); }
    else log('PASS ' + head + land + verd + cmpNote + (L.known ? ' [known: ' + L.known + ']' : ''));
  }
  if (!KEEP) try { fs.rmSync(OUT, { recursive: true, force: true }); } catch (e) {}
  log(red ? 'GATE PILOTPAGE: FAIL (' + red + ')' : 'GATE PILOTPAGE: PASS');
  process.exit(red ? 1 : 0);
})();

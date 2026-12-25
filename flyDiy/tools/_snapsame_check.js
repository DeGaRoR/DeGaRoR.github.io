#!/usr/bin/env node
// GATE SNAPSAME - THE PILOT'S PATHS GO TO THE PAGE ONCE, AND THE PAGE HOLDS WHAT IT HELD (PHYS2-SNAP, Perf Lead 23 Dec).
//
//   node tools/_snapsame_check.js              -> "GATE SNAPSAME: PASS|FAIL"
//   node tools/_snapsame_check.js --selftest   -> negative verification (a path changed in place must show)
//
// sim_host.js H.meta sends ap.intent's `path` (the filleted air path L1 follows) and `taxi` (ap.path) as SIM_HOST_SAME while
// the pilot holds the same object it sent last; sim_view.js take() puts its copy back. The worker's own host made in node (the
// test field, as the Lab flies it; GATE DMGINST's way), every step published to a real sim_view.js view as the page gets it
// (structured-cloned), and on EVERY snapshot the view's ap.intent against the full copy (simHostPlain(ap.intent, 4), what was
// sent before) as the page got it through the clone: the same keys in the same order, the same numbers (Object.is).
//   1 the strings and keys of the two sides agree
//   2 the Cub's circuit from the runway (lift-off, crosswind, downwind ...): every snapshot equal; every snapshot with a path
//     carried it whole or as the marker, whole at most 5 % (the circuit's one path is built once: one full send; a path sent
//     whole AGAIN is row 5's new view)
//   3 the DC-3's circuit: the same
//   4 the Cub from HOME's stand (the taxi path, intent.taxi): the same
//   5 a reset mid-flight (a new pilot: apNew) and a NEW VIEW mid-flight (the page's 'resend'): the next snapshot whole, equal
//   6 FLYDIY_PHYS2 false (the page's ?phys2=0): no marker at all, the old copy
'use strict';
const path = require('path'), V8 = require('v8');
const T = __dirname, ROOT = path.join(T, '..');
const SELF = process.argv.includes('--selftest');
const LIB = require(path.join(T, '_treecrash_lib.js'));
const C = LIB.core();
const LB = require(path.join(T, '_load_build.js'));
const SH = require(path.join(ROOT, 'src', 'viewer', 'sim_host.js'));
const SV = require(path.join(ROOT, 'src', 'viewer', 'sim_view.js'));
let fails = 0;
const row = (ok, msg) => { console.log((ok ? 'PASS ' : 'FAIL ') + msg); if (!ok) fails++; };
const ser = o => V8.serialize(o === undefined ? null : o);
// THE SAME DATA: the same types, the same keys in the same order, arrays of the same length with the same holes, numbers by
// Object.is (NaN = NaN, 0 != -0), the rest by ===. Not v8.serialize's bytes: a whole number held as a double serialises as a
// double and comes back from the clone as a small integer - the same value, other bytes (pl-phys2-4: row 6, with no marker
// at all, "differed" that way).
function same(a, b) {
  if (typeof a !== typeof b) return false;
  if (typeof a === 'number') return Object.is(a, b);
  if (a === null || b === null || typeof a !== 'object') return a === b;
  if (Array.isArray(a) !== Array.isArray(b) || ArrayBuffer.isView(a) !== ArrayBuffer.isView(b)) return false;
  if (Array.isArray(a)) { if (a.length !== b.length) return false; for (let i = 0; i < a.length; i++) { if ((i in a) !== (i in b) || !same(a[i], b[i])) return false; } return true; }
  const ka = Object.keys(a), kb = Object.keys(b);
  if (ka.length !== kb.length) return false;
  for (let i = 0; i < ka.length; i++) if (ka[i] !== kb[i] || !same(a[ka[i]], b[kb[i]])) return false;
  return true;
}
const clone = o => V8.deserialize(V8.serialize(o === undefined ? null : o));   // what the page gets of an object (postMessage's clone)

row(SH.SIM_HOST_SAME === SV.SIM_VIEW_SAME && SH.SIM_HOST_SAME_KEYS.join() === SV.SIM_VIEW_SAME_KEYS.join(),
  `1 the marker and the keys agree (host '${SH.SIM_HOST_SAME}' [${SH.SIM_HOST_SAME_KEYS}], view '${SV.SIM_VIEW_SAME}' [${SV.SIM_VIEW_SAME_KEYS}])`);

const defs = {};
function defOf(file) { return defs[file] || (defs[file] = C.buildGen(C.genMigrateSpec(LB.loadBuild(path.join(ROOT, file)).spec))); }

// one flight: `secs` of the host's steps, every step published to the view; returns the counts
function fly(o) {
  if (o.phys2 === false) globalThis.FLYDIY_PHYS2 = false; else delete globalThis.FLYDIY_PHYS2;
  const def = defOf(o.build), W = C.makeWorld(0, { flat: true }), sim = C.makeSim(def, W);
  const H = SH.makeSimHost(C, { keepSim: { def, sim }, world: {}, withV: true, place: { from: 'HOME', stand: !!o.stand, seat: true } }, W);
  H.queueCmd({ cmd: 'start' });
  const mkView = () => SV.makeSimView(def, { ready: H.ready(), post: () => true, now: () => 0, delayS: 0 });
  let view = mkView();
  const R = { n: 0, bad: 0, same: 0, full: 0, paths: 0, bytesNew: 0, bytesOld: 0, first: null, phases: new Set(), resetAt: -1, viewAt: -1, afterReset: null, afterView: null };
  const x = { seq: 0, wall: 0, due: 0, stepMs: 0, dil: 1, droppedS: 0, maxMs: 0, ran: 1, allocs: 0, rate: 1, running: true };
  const N = Math.round(o.secs * 60);
  for (let s = 0; s < N; s++) {
    if (o.resetAt && s === o.resetAt) { H.queueCmd({ cmd: 'reset' }); H.queueCmd({ cmd: 'start' }); R.resetAt = s; }
    H.step();
    if (o.newViewAt && s === o.newViewAt) { view = mkView(); H.forgetRare(); R.viewAt = s; }   // the page's new view, its 'resend'
    const buf = new ArrayBuffer(H.len * 8);
    x.seq++; H.write(new Float64Array(buf), x);
    const M = H.meta();
    const full = SH.simHostPlain(H.ap.intent, 4);                       // what the snapshot carried before PHYS2-SNAP
    if (o.mutate && s === o.mutate && H.ap.intent.path && H.ap.intent.path.pts && H.ap.intent.path.pts.length) H.ap.intent.path.pts[0].x += 1;   // (selftest: a path changed in place)
    const I = M.ap && M.ap.intent;
    let marks = 0;
    if (I) for (const k of SH.SIM_HOST_SAME_KEYS) if (I[k] === SH.SIM_HOST_SAME) marks++;
    const hasPath = SH.SIM_HOST_SAME_KEYS.some(k => H.ap.intent[k] !== null && typeof H.ap.intent[k] === 'object');
    if (hasPath) R.paths++;
    if (marks) R.same++; else if (I && SH.SIM_HOST_SAME_KEYS.some(k => I[k] && typeof I[k] === 'object')) R.full++;
    R.bytesNew += ser(M).length;
    const msg = V8.deserialize(V8.serialize({ kind: 'snap', buf: null, meta: M }));   // the clone the page receives
    msg.buf = buf;
    view.take(msg);
    const got = view.ap.intent, want = clone(o.mutate && s >= o.mutate ? SH.simHostPlain(H.ap.intent, 4) : full);
    R.bytesOld += ser(Object.assign({}, M, { ap: Object.assign({}, M.ap, { intent: full }) })).length;
    R.n++;
    R.phases.add(H.ap.phase);
    const eq = same(got, want);
    if (!eq) { R.bad++; if (!R.first) R.first = { s, phase: H.ap.phase }; }
    if (R.resetAt >= 0 && R.afterReset === null && s > R.resetAt) R.afterReset = { marks, equal: eq };
    if (R.viewAt >= 0 && R.afterView === null && s >= R.viewAt) R.afterView = { marks, equal: eq, hasPath };
  }
  delete globalThis.FLYDIY_PHYS2;
  return R;
}
const fmt = R => `${R.n} snapshots, ${R.bad} differ${R.first ? ' (first at ' + R.first.s + ' ' + R.first.phase + ')' : ''}; ${R.paths} with a path: marker on ${R.same}, ${R.full} sent whole; ` +
  `bytes ${(R.bytesNew / 1e6).toFixed(2)} MB against ${(R.bytesOld / 1e6).toFixed(2)} MB; phases ${[...R.phases].join(' ')}`;

if (SELF) {
  // a path the pilot changed IN PLACE after the host sent it: the view holds the old copy - the comparison must see it
  const R = fly({ build: 'builds/cub_2026-09-20_corrected.json', secs: 100, mutate: 60 * 90 });
  row(R.bad > 0, `selftest: a path changed in place is caught (${R.bad} snapshots differ)`);
  console.log('GATE SNAPSAME SELFTEST: ' + (fails ? 'FAIL' : 'PASS'));
  process.exit(fails ? 1 : 0);
}

const cub = fly({ build: 'builds/cub_2026-09-20_corrected.json', secs: 150 });
row(cub.bad === 0 && cub.paths > 600 && cub.same + cub.full === cub.paths && cub.full >= 1 && cub.full <= 0.05 * cub.paths && cub.phases.has('DOWNWIND'), '2 the Cub\'s circuit: ' + fmt(cub));
const dc3 = fly({ build: 'builds/candidates/dc3_2026-10.json', secs: 120 });
row(dc3.bad === 0 && dc3.paths > 600 && dc3.same + dc3.full === dc3.paths && dc3.full >= 1 && dc3.full <= 0.05 * dc3.paths && dc3.phases.has('DOWNWIND'), '3 the DC-3\'s circuit: ' + fmt(dc3));
const taxi = fly({ build: 'builds/cub_2026-09-20_corrected.json', secs: 45, stand: true });
row(taxi.bad === 0 && taxi.same > 0 && taxi.phases.has('TAXI'), '4 the Cub from HOME\'s stand (the taxi path): ' + fmt(taxi));
const rs = fly({ build: 'builds/cub_2026-09-20_corrected.json', secs: 110, newViewAt: 60 * 95, resetAt: 60 * 100 });
row(rs.bad === 0 && rs.afterReset && rs.afterReset.equal && rs.afterView && rs.afterView.hasPath && rs.afterView.marks === 0 && rs.afterView.equal,
  `5 a reset at ${rs.resetAt} (next: ${JSON.stringify(rs.afterReset)}) and a new view at ${rs.viewAt} (next: ${JSON.stringify(rs.afterView)}): ` + fmt(rs));
const off = fly({ build: 'builds/cub_2026-09-20_corrected.json', secs: 100, phys2: false });
row(off.bad === 0 && off.same === 0, '6 FLYDIY_PHYS2 false: ' + fmt(off));
console.log('GATE SNAPSAME: ' + (fails ? 'FAIL (' + fails + ')' : 'PASS'));
process.exit(fails ? 1 : 0);

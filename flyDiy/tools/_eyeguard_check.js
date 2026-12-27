#!/usr/bin/env node
// GATE EYEGUARD (b09, 26 Dec 2026; the user's Cessna STOL, twice: the inside view "on top of the plane" - their flight
// log's crew record put the camera 1.0-1.1 m from the pilot's seat point where every other plane that day read 0.7).
// THE EYE MUST STAND IN ITS PILOT'S HEAD. flyEyeAt (src/viewer/app.js) walks the crew layer's WORLD eye (CAGE_CREW_EYE)
// through the shed mount as it stands NOW; a sit that turned after the layer published it (a gear row, a load onto a
// steeper stand - the STOL stands at -20.7 deg, the 172 at -4.7) carries the eye off by that angle times the lever.
// The flown pilot's own rest eye (buildPeople's eyeRest: the cage-frame record, no mount in it, taken before any grip or
// animation moves a bone) is the check. flyEyeAt and eyeGuardPick are lifted out of app.js AS WRITTEN and driven with
// the real three.js, a stand-in mount, crew eye and flown model:
//   PICK    eyeGuardPick: inside the band -> nothing; past it -> the rest eye; no pilot (a co-pilot only, no record) ->
//           nothing; the band is the crew's own head-to-eye distance, 5 cm at least
//   SAME    the eye published under the mount as it stands: the camera's point is the published one, no log line
//   STALE   the eye published under the 172's stand (-4.7 deg), the mount then turned to the STOL's (-20.7 deg): the
//           published point stands off the pilot; the camera takes the rest eye, and ONE 'eyeguard' flight-log line
//           carries the build's key, reg, distance, band and the stand's pitch (CAGE_GEAR)
//   STILL   10 s of the pilot's animation at 60 Hz (the head bone nodding and turning): the eye does not move in the
//           plane's frame (the rest eye is a number taken at the build, not the animated bone)
//   MODEL   a new flown model under the SAME crew-eye object (a load whose crew layer has not published yet): the check
//           runs again for the new pilot (the cache is keyed on the model too)
//   SOURCE  buildPeople takes eyeRest from the record's Head bone and the rig's eye BEFORE the grip jobs; the pilot
//           record carries role, eyeRest and eyeBand
// --selftest: a guard that never picks (STALE red), a guard with no band (SAME red), a cache keyed on the crew eye only
// (MODEL red). Verdict contract: one final `GATE EYEGUARD: PASS|FAIL`, exit code to match. Well under a second.
'use strict';
const fs = require('fs'), path = require('path');
const THREE = require(path.join(__dirname, '..', 'vendor', 'three.min.js'));
const SRC = fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'app.js'), 'utf8');
const SELFTEST = process.argv.includes('--selftest');

function lift(src) {
  const a = src.indexOf('  function eyeGuardPick(p, people) {');
  const b = src.indexOf('  // ---- THE FIRST VIEW', a);
  if (a < 0 || b < 0) return null;
  return src.slice(a, b);
}

// the stand-in world: a mount (edSitP) under the shed, a flown model frame, the crew eye. The model frame is the
// mount frame through flyEyeAt's own map at pitch 0: (x, y, z) mount-local -> (-z, y, x)
function run(code, opts) {
  const fails = [], notes = [];
  const ok = (c, m) => { (c ? notes : fails).push(m); };
  const events = [];
  const W = { CAGE_CREW_EYE: null, CAGE_VISUAL: { pitch: 0 }, CAGE_GEAR: { pitch: -0.3622 }, FLIGHT_REC: { event: (k, ms, d) => events.push([k, d]) } };
  const edSitP = new THREE.Group();
  const grp = new THREE.Group(); grp.position.set(30, 2, -12); grp.rotation.set(0.05, 1.1, -0.02);
  const toModel = v => new THREE.Vector3(-v.z, v.y, v.x);
  // flyEyeAt reads `model`, `flEyeSrc`, `flEyeLoc`, `flEyeModel` from its closure: a wrapper declares them
  const wrap = (src) => new Function('THREE', 'window', 'edSitP', 'genSpec', 'curKey',
    'let model = null, flEyeSrc = null, flEyeLoc = null, flEyeModel = null;\n' + src +
    '\nreturn { flyEyeAt, eyeGuardPick, loc: () => flEyeLoc, setModel: m => { model = m; } };');
  let api;
  try { api = wrap(code)(THREE, W, edSitP, { meta: { reg: 'C-STOL', name: 'cessna STOL' } }, 'gen'); }
  catch (e) { fails.push('the lifted code does not run: ' + e.message); return { fails, notes }; }
  // the pilot: the eye 1.2 m up and 1.9 m forward of the mount's origin, mount-local (z forward, x port, y up)
  const eyeMount = new THREE.Vector3(0.18, 1.2, 1.9);
  const pilot = (band) => ({ role: 'pilot', eyeRest: toModel(eyeMount), eyeBand: band });
  const setPitch = deg => { edSitP.rotation.set(deg * Math.PI / 180, 0, 0); edSitP.updateMatrixWorld(true); };
  const publish = () => { edSitP.updateMatrixWorld(true); W.CAGE_CREW_EYE = { p: edSitP.localToWorld(eyeMount.clone()).toArray(), fwd: [0, 0, 1] }; };

  // PICK
  {
    const P = api.eyeGuardPick;
    const R = new THREE.Vector3(1, 2, 3);
    ok(P(new THREE.Vector3(1, 2.04, 3), [{ role: 'pilot', eyeRest: R, eyeBand: 0.1 }]) === null, 'PICK: 4 cm off, band 10 cm -> nothing');
    const g = P(new THREE.Vector3(1, 2.35, 3), [{ role: 'pilot', eyeRest: R, eyeBand: 0.1 }]);
    ok(g && g.p.distanceTo(R) < 1e-9 && Math.abs(g.d - 0.35) < 1e-9, 'PICK: 35 cm off -> the rest eye, d 0.35');
    ok(P(new THREE.Vector3(9, 9, 9), [{ role: 'cop', eyeRest: R, eyeBand: 0.1 }]) === null && P(new THREE.Vector3(9, 9, 9), null) === null &&
       P(new THREE.Vector3(9, 9, 9), [{ role: 'pilot', eyeRest: null }]) === null, 'PICK: no pilot record -> nothing');
    ok(P(new THREE.Vector3(1, 2.045, 3), [{ role: 'pilot', eyeRest: R, eyeBand: 0 }]) === null &&
       !!P(new THREE.Vector3(1, 2.055, 3), [{ role: 'pilot', eyeRest: R, eyeBand: 0 }]), 'PICK: the band floor is 5 cm');
  }
  // SAME
  {
    setPitch(-20.7); publish();
    const model = { grp, people: [pilot(0.11)] }; api.setModel(model);
    const e = api.flyEyeAt();
    const L = api.loc();
    ok(e && L && L.p.distanceTo(toModel(eyeMount)) < 1e-6 && !L.guard && events.length === 0,
      'SAME: published under the standing mount -> the published point (' + (L ? L.p.distanceTo(toModel(eyeMount)).toExponential(1) : '-') + ' m off the rest eye), no log line');
  }
  // STALE
  {
    setPitch(-4.7); publish(); setPitch(-20.7);
    const model = { grp, people: [pilot(0.11)] }; api.setModel(model);
    const n0 = events.length;
    edSitP.updateMatrixWorld(true);
    const raw = toModel(edSitP.worldToLocal(new THREE.Vector3().fromArray(W.CAGE_CREW_EYE.p)));
    const off = raw.distanceTo(toModel(eyeMount));
    const e = api.flyEyeAt(), L = api.loc();
    const want = toModel(eyeMount).applyMatrix4(grp.matrixWorld);
    const ev = events.slice(n0);
    ok(off > 0.3, 'STALE: the published point stands ' + off.toFixed(3) + ' m off the pilot (the 16 deg turn times the lever)');
    ok(e && e.p.distanceTo(want) < 1e-6, 'STALE: the camera stands at the rest eye (' + (e ? e.p.distanceTo(want).toExponential(1) : '-') + ' m)');
    ok(ev.length === 1 && ev[0][0] === 'eyeguard' && ev[0][1].reg === 'C-STOL' && ev[0][1].key === 'gen' && Math.abs(ev[0][1].d - off) < 2e-3 && ev[0][1].band === 0.11 && ev[0][1].stand === -0.3622,
      'STALE: one eyeguard line (key, reg, d ' + (ev[0] ? ev[0][1].d : '-') + ', band ' + (ev[0] ? ev[0][1].band : '-') + ', stand ' + (ev[0] ? ev[0][1].stand : '-') + ')');
    // STILL: the head nods and turns for 10 s; the flown pilot's bones are not what the eye reads
    const head = new THREE.Bone(); grp.add(head);
    const pts = [];
    for (let i = 0; i < 600; i++) {
      head.rotation.set(0.2 * Math.sin(i / 20), 0.6 * Math.sin(i / 47), 0); head.updateMatrixWorld(true);
      const q = api.flyEyeAt(); if (q) pts.push(q.p.clone().applyMatrix4(grp.matrixWorld.clone().invert()));
    }
    let spread = 0; for (const q of pts) spread = Math.max(spread, q.distanceTo(pts[0]));
    ok(pts.length === 600 && spread < 1e-9 && events.length === n0 + 1, 'STILL: 10 s of animation, the eye moves ' + spread.toExponential(1) + ' m in the plane frame, no new line');
  }
  // MODEL: the same crew-eye object, a new flown model whose pilot sits elsewhere
  {
    const n0 = events.length;
    const moved = toModel(eyeMount).add(new THREE.Vector3(0.5, 0, 0));
    const m2 = { grp, people: [{ role: 'pilot', eyeRest: moved, eyeBand: 0.11 }] }; api.setModel(m2);
    const L0 = api.loc() && api.loc().p.clone();
    api.flyEyeAt(); const L = api.loc();
    ok(L && L.p.distanceTo(moved) < 1e-6 && events.length === n0 + 1, 'MODEL: a new flown model under the same crew eye is checked again (the eye at its pilot, one line)');
  }
  return { fails, notes };
}

function source(src) {
  const fails = [], notes = [];
  const a = src.indexOf('  function buildPeople(data, grp, ctlMoves) {'), b = src.indexOf('  function stepPeople(model, now) {', a);
  const bp = a > 0 && b > a ? src.slice(a, b) : '';
  const iRest = bp.indexOf('eyeRest = grp.worldToLocal('), iJobs = bp.indexOf('const jobs = [];');
  (bp && /crew\.bones && crew\.bones\.Head/.test(bp) && /fromArray\(rig\.eye\)\.applyMatrix4\(hd\.matrixWorld\)/.test(bp) && iRest > 0 && iJobs > iRest ? notes : fails)
    .push('SOURCE: buildPeople takes eyeRest from the record\'s Head bone and the rig\'s eye, before the grip jobs');
  (/const P = \{ key: r\.key, role: r\.role, eyeRest, eyeBand,/.test(bp) ? notes : fails).push('SOURCE: the pilot record carries role, eyeRest, eyeBand');
  return { fails, notes };
}

const code = lift(SRC);
let FAILS = 0;
const say = (fails, notes, quiet) => { if (!quiet) for (const n of notes) console.log('  ' + n); for (const f of fails) console.log((quiet ? '    ' : '  FAIL ') + f); };
console.log('GATE EYEGUARD: flyEyeAt + eyeGuardPick lifted from src/viewer/app.js (' + (code ? code.length : 0) + ' chars)');
if (!code) { console.log('  FAIL the eye block (eyeGuardPick .. THE FIRST VIEW) not found'); FAILS++; }
else {
  const r = run(code); say(r.fails, r.notes); FAILS += r.fails.length;
  const s = source(SRC); say(s.fails, s.notes); FAILS += s.fails.length;
  if (SELFTEST) {
    const muts = [
      ['a guard that never picks', c => c.replace('return d > band ? { p: P.eyeRest.clone(), d, band } : null;', 'return null;'), /^STALE/],
      ['a guard with no band', c => c.replace('return d > band ?', 'return d >= 0 ?'), /^SAME/],
      ['the cache keyed on the crew eye only', c => c.replace('if (flEyeSrc !== E || flEyeModel !== model) {', 'if (flEyeSrc !== E) {'), /^MODEL/],
    ];
    for (const [name, f, want] of muts) {
      const c2 = f(code);
      if (c2 === code) { console.log('  FAIL selftest "' + name + '": the mutant did not apply'); FAILS++; continue; }
      const r2 = run(c2);
      const hit = r2.fails.some(x => want.test(x));
      console.log('  selftest: "' + name + '" -> ' + (hit ? 'red (' + r2.fails.filter(x => want.test(x)).length + ' rows)' : 'GREEN - the gate missed it'));
      if (!hit) FAILS++;
    }
  }
}
console.log('GATE EYEGUARD: ' + (FAILS ? 'FAIL (' + FAILS + ')' : 'PASS'));
process.exit(FAILS ? 1 : 0);

#!/usr/bin/env node
// GATE FLYPOSE (PERF-FLYLOAD, 23 Dec 2026): THE FLIGHT'S CAPTURE TAKES THE CREW'S DRESSED POSE, NEVER A MOMENT OF THE IDLE
// CLIP.
//
// The editor's crew breathes on the wall clock (_cage_char.js: the sitidle clip's deviation at now + the seat's phase) and
// _cage_join.js snapshotAt captured whatever moment it met: the HP's first Fly captured the pilot's spine, neck, head and
// arms at two moments on the phone garage and the test field, and the hand-over missed. snapshotAt now puts every
// animated instance on its dressed locals first (CAGE_CHAR.restPose); the ticker poses it again on its next frame.
// On the node page (the phone garage, the metal Cessna with two passengers in the back, the clip loaded and playing):
//   1. two captures of the same build 1.3 s apart (the clip mid-play) are BYTE-IDENTICAL, and so is the crew layer's
//      every world matrix at the two moments (what the hand-over's census reads)
//   2. the off switch (sessionStorage 'flydiy.flypose' = '0'): the same two captures DIFFER - the clip moves the capture
//      (the row has teeth), and only the baked passengers' part of it
//   3. THE LIVE PILOT IS UNCHANGED: its record (the people list the flight builds and poses the pilot from, every frame,
//      with the loop's own IK and clip) is the same with the switch on and off; its skinned meshes are never baked
//   4. a baked passenger exists (the rows above are about one), and restPose put pilot and passengers on their pose
// Usage: node tools/_flypose_check.js
'use strict';
const fs = require('fs'), path = require('path'), v8 = require('v8'), crypto = require('crypto');
const ROOT = path.join(__dirname, '..');
let bad = 0;
const ok = (c, what) => { console.log((c ? 'PASS ' : 'FAIL ') + what); if (!c) bad++; };
const dig = x => { try { return crypto.createHash('sha1').update(v8.serialize(x)).digest('hex').slice(0, 20); } catch (e) { return 'x:' + e.message; } };
const BUILD = require('./_load_build.js').VALIDATED.metal.build;
const WIP = (() => { const j = JSON.parse(fs.readFileSync(path.join(ROOT, BUILD), 'utf8'));
  j.spec.cage = Object.assign({}, j.spec.cage, { paxOcc1: 2 });   // two passengers in the back: baked, breathing in the shed
  return JSON.stringify(j); })();

// where two captures differ: up to n leaf paths (typed arrays by their first differing index)
function leafDiff(a, b, n) {
  const out = [];
  const walk = (x, y, p) => {
    if (out.length >= n) return;
    if (ArrayBuffer.isView(x) && ArrayBuffer.isView(y)) { if (x.length !== y.length) { out.push(p + ' length ' + x.length + '/' + y.length); return; } for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) { out.push(p + '[' + i + '] ' + x[i] + '/' + y[i]); return; } return; }
    if (x && y && typeof x === 'object' && typeof y === 'object') { const ks = new Set(Object.keys(x).concat(Object.keys(y))); for (const k of ks) walk(x[k], y[k], p + '.' + k); return; }
    if (x !== y && !(Number.isNaN(x) && Number.isNaN(y))) out.push(p + ' ' + String(x).slice(0, 40) + '/' + String(y).slice(0, 40));
  };
  walk(a, b, 'v');
  return out;
}
async function arm(label, session) {
  const { openPage } = require('./_page_node.js');
  let set = false;
  const P = await openPage({ quiet: true, storage: { 'flydiy.wip': WIP }, query: 'profile=phone&fleet=0',
    hooks: { beforeScript(name, P) {
      if (set) return; set = true; for (const [k, v] of Object.entries(session || {})) P.win.sessionStorage.setItem(k, v);
      // THE BEACON'S MIRROR AT REST FOR THE CAPTURE (harness only, as GATE FLYHAND): it turns with the page's clock
      // (_cage_light.js driveRotor) and a capture bakes whatever angle it had - pl-fly-17's row 1 read two captures apart with
      // the crew layer's matrices identical. snapshotAt's first act is CAGE_UI.sliceFlush: the rotors are put at rest right
      // after it, on both arms alike, so the rows compare the crew's pose and nothing that turns on its own
      let ui;
      Object.defineProperty(P.win, 'CAGE_UI', { configurable: true, enumerable: true, get: () => ui, set: v => { ui = v;
        if (v && typeof v.sliceFlush === 'function' && !v.__fpRotor) { const f0 = v.sliceFlush; v.__fpRotor = true;
          v.sliceFlush = function () { const r = f0.apply(this, arguments); const S = P.win.CAGE_UI_SCENE;
            if (S && S.traverse) S.traverse(o => { if (/^liRotor/.test(o.name || '')) { o.rotation.set(0, 0, 0); o.updateMatrix(); } }); return r; }; } } });
    } } });
  const W = P.win;
  await P.until(() => W.BOOT && W.BOOT.state === 'gone', 900000);
  // the bodies dressed, the clip loaded and playing (a few seconds of the page's clock)
  await P.until(() => !/:-(,|$)/.test(String(W.CAGE_CREW && W.CAGE_CREW.bodies || '-')) && !(typeof W.CAGE_CREW_PENDING === 'function' && W.CAGE_CREW_PENDING()), 60000);
  await P.until(() => false, 2000);
  const crewLayer = () => { let c = null; W.CAGE_UI_SCENE && W.CAGE_UI_SCENE.traverse(o => { if (!c && o.name === 'cageLayer:crew') c = o; }); return c; };
  const crewM = () => { const c = crewLayer(); if (!c) return null; const a = []; c.updateMatrixWorld(true); c.traverse(o => { a.push(o.name || o.type); for (const e of o.matrixWorld.elements) a.push(+e.toPrecision(12)); }); return dig(a); };
  const take = () => { const spec = W.CAGE_JOIN.export(); const v = W.CAGE_JOIN.snapshot(spec); return { v, d: dig(v), crew: crewM(), people: dig(v && v.people), n: W.FLYDIY_SNAP_POSE ? W.FLYDIY_SNAP_POSE.n : null }; };
  const A = take();
  await P.until(() => false, 1300);
  const B = take();
  if (A.d !== B.d) console.log('  ' + label + ': the two captures differ at ' + JSON.stringify(leafDiff(A.v, B.v, 12)));
  // who sits where: the live (not baked) skinned meshes and the baked ones
  let live = 0, baked = 0; const c = crewLayer();
  if (c) c.traverse(o => { if (o.isSkinnedMesh) { if (o.userData && o.userData.live) live++; else baked++; } });
  const r = { label, A, B, live, baked, bodies: String(W.CAGE_CREW && W.CAGE_CREW.bodies || ''), on: W.FLYDIY_SNAP_POSE ? W.FLYDIY_SNAP_POSE.on() : null };
  console.log('  ' + label + ': bodies ' + r.bodies + ', skinned meshes live ' + live + ' / baked ' + baked + ', captures ' + A.d + ' / ' + B.d + ', crew matrices ' + A.crew + ' / ' + B.crew + ', people ' + A.people + ' / ' + B.people + ', posed ' + A.n + ' / ' + B.n);
  try { P.close(); } catch (e) {}
  return r;
}

(async () => {
  const ON = await arm('fly-pose on', {});
  const OFF = await arm('fly-pose off', { 'flydiy.flypose': '0' });
  ok(ON.on === true && ON.A.d === ON.B.d && ON.A.crew === ON.B.crew, '1 two captures 1.3 s apart with the clip mid-play are byte-identical, and the crew layer\'s every world matrix too (' + ON.A.d + ' / ' + ON.B.d + '; crew ' + ON.A.crew + ' / ' + ON.B.crew + ')');
  ok(OFF.on === false && OFF.A.d !== OFF.B.d && OFF.A.crew !== OFF.B.crew, '2 the off switch: the same two captures DIFFER - the clip moves the capture, the row has teeth (' + OFF.A.d + ' / ' + OFF.B.d + '; crew ' + OFF.A.crew + ' / ' + OFF.B.crew + ')');
  ok(ON.A.people === OFF.A.people && ON.A.people === ON.B.people && OFF.A.people === OFF.B.people && ON.live > 0,
     '3 THE LIVE PILOT IS UNCHANGED: the people record the flight poses it from is the same on and off, at both moments (' + [ON.A.people, ON.B.people, OFF.A.people, OFF.B.people].join(' / ') + '); its ' + ON.live + ' skinned meshes are live, never baked');
  ok(ON.baked > 0 && ON.A.n >= 3 && /edCrew1:/.test(ON.bodies), '4 baked passengers are aboard (' + ON.baked + ' baked skinned meshes, bodies ' + ON.bodies + ') and the capture put ' + ON.A.n + ' crew on their dressed pose');
  console.log('GATE FLYPOSE: ' + (bad ? 'FAIL (' + bad + ')' : 'PASS'));
  process.exit(bad ? 1 : 0);
})().catch(e => { console.log('FAIL the gate threw: ' + (e && e.stack || e)); console.log('GATE FLYPOSE: FAIL (threw)'); process.exit(1); });

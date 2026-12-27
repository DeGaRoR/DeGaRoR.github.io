#!/usr/bin/env node
// _noseleg_check.js - GATE NOSELEG (b01, the user 26 Dec): THE NOSE LEG STANDS ON THE FRAME AND RUNS THROUGH THE COWL.
//
// The user (26 Dec, the Cherokee K96NR and the Cessna STOL in the garage): the nose wheel's leg now ENDED ON THE COWL,
// where it used to run through it to the firewall - a very long leg on the Cherokee, a huge wheel on the STOL. The
// cause: COWL-FRAME (23 Dec, d4c6a89cf) made the page read the cowl's shells in the layers' frame (as node always had),
// so NOSE-ON-COWL's table (15 Nov: ahead of the body's front the airframe is the cowl) took effect on the page for the
// first time, and the nose leg, ahead of the firewall, padded onto the cowl's belly instead of rooting on the nearest
// frame member (openMount) as every page had drawn it. The user's own words of 15 Nov: a real aeroplane anchors the
// nose leg on the firewall and lets it through the cowl. The legs now read the body's own airframe (_cage_gear.js
// NOSE-ON-THE-FRAME: AFl / AFxl); the published table (CAGE_GEAR.AF) keeps the cowl, so the join's cowl deck and
// GATE JOINPARITY are untouched. This holds, on the editor page, per tricycle card with its nose leg ahead of the
// firewall (the T-RUEX of 8 Nov, the Cessna STOL, the Cherokee):
//   COWL   the cowl is drawn ahead of the body (the published table's front past the body's) - else the next row
//          would prove nothing
//   SAME   THE GEAR IS THE ONE THE PAGE DREW BEFORE COWL-FRAME: built again with the cowl's shells hidden (window
//          .CAGE_COWL_SHELLS read as none: the body alone, the old page's table), every vertex of the gear layer's
//          group, the wheels' axles and the gear's pose (pitch, gy) are IDENTICAL, to the bit
//   FRAME  the nose leg's mount is said (CAGE_GEAR.contacts[].st.mountKind), printed with its axle
// A leg that reads the cowl again (any leg builder, mount or fold handed CAGE_GEAR.AF's cowl table) breaks SAME.
//
//   node --max-old-space-size=6144 tools/_noseleg_check.js     -> "GATE NOSELEG: PASS|FAIL"
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
const GATE = 'NOSELEG', SETTLE = 1500;
const CARDS = [
  ['T-RUEX (8 Nov)', 'builds/cessna172r_2026-11-08.json'],
  ['Cessna STOL', 'builds/cessna_stol_2026-12-07.json'],
  ['PA-28 Cherokee', 'builds/player/pa28_cherokee_2026-12-04.json'],
];
let fails = 0;
const ok = (c, label) => { if (!c) fails++; console.log((c ? '  ok    ' : '  FAIL  ') + label); };
(async () => {
  const { openPage } = require('./_page_node.js');
  let P = null, W = null, run = null;
  const boot = async wip => {
    if (P) { try { P.close(); } catch (e) {} }
    P = await openPage({ quiet: true, storage: { 'flydiy.wip': wip }, query: 'fleet=0' });
    W = P.win; run = c => vm.runInContext(c, P.ctx);
    await P.until(() => W.BOOT && W.BOOT.state === 'gone', 600000);
    await P.until(() => !!W.CAGE_UI, 60000);
    await P.until(() => false, 6000);
    W.requestAnimationFrame = () => 0;
    // the cowl's shells behind a switch: hidden, the gear layer's cowlTable() finds none (the body alone)
    run('(() => { let held = window.CAGE_COWL_SHELLS; window.__noselegHide = false; Object.defineProperty(window, "CAGE_COWL_SHELLS", ' +
      '{ configurable: true, get: () => (window.__noselegHide ? null : held), set: v => { held = v; } }); })()');
  };
  // the gear as drawn: every mesh's vertices in the gear group's frame, the axles, the pose, the nose's mount
  const gearNow = () => JSON.parse(run('JSON.stringify((() => { const G = window.CAGE_GEAR; if (!G || !G.group) return null; ' +
    'G.group.updateMatrixWorld(true); const inv = new THREE.Matrix4().copy(G.group.matrixWorld).invert(), M = new THREE.Matrix4(), q = new THREE.Vector3(); ' +
    'const V = []; G.group.traverse(o => { if (!o.isMesh || !o.geometry || !o.geometry.attributes.position) return; M.multiplyMatrices(inv, o.matrixWorld); ' +
    'const p = o.geometry.attributes.position; for (let i = 0; i < p.count; i++) { q.fromBufferAttribute(p, i).applyMatrix4(M); V.push(q.x, q.y, q.z); } }); ' +
    'const nose = (G.contacts || []).find(c => c.st && c.st.single); ' +
    'return { V, axles: (G.contacts || []).map(c => c.p.slice()), pitch: G.pitch, gy: G.gy, afZ1: G.AF ? G.AF.z1 : null, ' +
    'nose: nose ? { z: nose.st.z, kind: nose.st.mountKind || null, axle: nose.p.slice(), R: nose.R } : null }; })())'));
  const build = async hide => { run('window.__noselegHide = ' + (hide ? 'true' : 'false')); W.CAGE_UI.build(); await P.until(() => false, SETTLE); return gearNow(); };
  const f4 = v => (typeof v === 'number' ? v.toFixed(4) : String(v));
  try {
    for (const [name, file] of CARDS) {
      console.log(name + ' (' + file + ')');
      await boot(fs.readFileSync(path.join(ROOT, file), 'utf8'));
      await build(false);                                   // (the first build settles the join's CG for the second)
      const A = await build(false), B = await build(true), A2 = await build(false);
      if (!A || !B || !A2) { ok(false, name + ': the gear layer published nothing'); continue; }
      ok(typeof A.afZ1 === 'number' && typeof B.afZ1 === 'number' && A.afZ1 > B.afZ1 + 1e-3,
        'COWL  ' + name + ': the cowl is drawn ahead of the body (the published front ' + f4(A.afZ1) + ' past the body\'s ' + f4(B.afZ1) + ')');
      let dmax = 0; const nV = Math.min(A.V.length, B.V.length);
      for (let i = 0; i < nV; i++) dmax = Math.max(dmax, Math.abs(A.V[i] - B.V[i]));
      const sameAx = JSON.stringify(A.axles) === JSON.stringify(B.axles), samePose = A.pitch === B.pitch && A.gy === B.gy;
      ok(A.V.length === B.V.length && dmax === 0 && sameAx && samePose,
        'SAME  ' + name + ': the gear with the cowl drawn = the gear on the body alone, to the bit (' + A.V.length / 3 + ' / ' + B.V.length / 3 +
        ' vertices, largest difference ' + dmax.toExponential(2) + ' m; axles ' + (sameAx ? 'same' : 'DIFFER') + ', pose ' + (samePose ? 'same' : 'DIFFERS: pitch ' + A.pitch + ' / ' + B.pitch + ', gy ' + A.gy + ' / ' + B.gy) + ')');
      ok(JSON.stringify(A.V) === JSON.stringify(A2.V), 'SAME  ' + name + ': and the cowl shown again draws it again, to the bit');
      const n = A.nose;
      ok(!!n, 'FRAME ' + name + ': the nose leg is drawn' + (n ? ' - its mount: ' + n.kind + ', station ' + f4(n.z) + ' m (the body\'s front ' + f4(B.afZ1) +
        '), axle [' + n.axle.map(f4).join(', ') + '], wheel radius ' + f4(n.R) : ''));
    }
  } catch (e) { fails++; console.log('  FAIL  threw: ' + String(e && e.stack || e).split('\n').slice(0, 3).join(' | ')); }
  try { if (P) P.close(); } catch (e) {}
  console.log('GATE ' + GATE + ': ' + (fails ? 'FAIL' : 'PASS'));
  process.exit(fails ? 1 : 0);
})();

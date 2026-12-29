#!/usr/bin/env node
// noseleg_diag2.js (ci input noseleg-diag-2, WS-752, not for merging): diag-1 plus PROBE, to the bit, at every build:
// CAGE_DATUM {zFw,yD}, the join's export tail block + fuselage.tailTop + gear.twY, CAGE_GEAR.AF z0/z1 + a checksum of its
// tables, the nose contact's st.z / p. And a third save on reopen (s1 -> sR -> sR2) to see the two-point cycle move. Read only.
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
// NOSE-ANCHOR (the user 26 Dec, through A0: "an option 'anchor on fuselage' (previous option ...) and 'anchored to the cowl',
// which corresponds to the new behaviour"): the row s2Anchor, 0 (absent) on the fuselage - the rows above - and 1 on the cowl:
//   ROW    the row has something to change here (CAGE_GEAR.noseCowl: a cowl ahead of the body, the nose wheel ahead of the
//          mains), and not with the cowl hidden
//   ABSENT the fuselage's save writes no s2Anchor (absent at 0 in every key: the card opened again IS the card above)
//   CHOICE on the cowl the gear reads the cowl (its largest vertex difference to the fuselage's > 1 mm); with the cowl hidden
//          it is the fuselage's to the bit (the choice reads the cowl's table and nothing else); built again, the same
//   KEPT   the cowl's save writes s2Anchor 1; opened again, it draws the same gear, to the bit (vertices, axles, pose)
// That the cowl's gear is COWL-FRAME's own (the page of 23-26 Dec, a9410bcc0) is a job's cross-tree proof (noseanchor-p1).
//
//   node --max-old-space-size=6144 tools/_noseleg_check.js     -> "GATE NOSELEG: PASS|FAIL"
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..', '..');
const GATE = 'NOSELEG', SETTLE = 1500;
const CARDS = [
  ['T-RUEX (8 Nov)', 'builds/cessna172r_2026-11-08.json'],
  ['Cessna STOL', 'builds/cessna_stol_2026-12-07.json'],
  ['PA-28 Cherokee', 'builds/player/pa28_cherokee_2026-12-04.json'],
];
let fails = 0;
const ok = (c, label) => { if (!c) fails++; console.log((c ? '  ok    ' : '  FAIL  ') + label); };
(async () => {
  const { openPage } = require(path.join(ROOT, 'tools', '_page_node.js'));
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
    'noseCowl: !!G.noseCowl, nose: nose ? { z: nose.st.z, kind: nose.st.mountKind || null, axle: nose.p.slice(), R: nose.R } : null }; })())'));
  const anchor = v => run('window.CAGE_UI.P.s2Anchor = ' + v + '; if (!' + v + ') delete window.CAGE_UI.P.s2Anchor');
  const savedSpec = () => JSON.parse(run('JSON.stringify(window.GARAGE_SPEC.get())'));
  const vdiff = (X, Y) => { let d = 0; const n = Math.min(X.V.length, Y.V.length); for (let i = 0; i < n; i++) d = Math.max(d, Math.abs(X.V[i] - Y.V[i])); return X.V.length === Y.V.length ? d : Infinity; };
  const same = (X, Y) => vdiff(X, Y) === 0 && JSON.stringify(X.axles) === JSON.stringify(Y.axles) && X.pitch === Y.pitch && X.gy === Y.gy;
  const build = async hide => { run('window.__noselegHide = ' + (hide ? 'true' : 'false')); W.CAGE_UI.build(); await P.until(() => false, SETTLE); return gearNow(); };
  const PROBE = () => JSON.parse(run('JSON.stringify((() => { const G = window.CAGE_GEAR, D = window.CAGE_DATUM || null; let ex = null, err = null; ' +
    'try { ex = window.CAGE_JOIN.export(); } catch (e) { err = String(e).slice(0, 120); } ' +
    'const pick = (o, ks) => { const r = {}; if (o) for (const k of ks) if (o[k] !== undefined) r[k] = o[k]; return r; }; ' +
    'const AF = G && G.AF; let afSum = null; if (AF) { afSum = 0; let n = 0; for (const k of Object.keys(AF)) { const v = AF[k]; ' +
    'if (Array.isArray(v) || (v && v.length && typeof v[0] === "number")) for (let i = 0; i < v.length; i++) { if (typeof v[i] === "number") { afSum += v[i] * (1 + (n++ % 7)); } } } } ' +
    'const nose = G && (G.contacts || []).find(c => c.st && c.st.single); ' +
    'return { D: D ? { zFw: D.zFw, yD: D.yD, fwOk: D.fwOk } : null, err, ' +
    'tail: ex && ex.tail ? pick(ex.tail, ["vHeight","vChord","vSweep","stabH","stabY","hX","vX","hSpan","hChord","vRootDrop"]) : null, ' +
    'fus: ex && ex.fuselage ? pick(ex.fuselage, ["tailTop","tailBot","length"]) : null, ' +
    'gear: ex && ex.gear ? pick(ex.gear, ["twX","twY","twR","gearX","gearY"]) : null, ' +
    'af: AF ? { z0: AF.z0, z1: AF.z1, sum: afSum } : null, ' +
    'nose: nose ? { z: nose.st.z, p: nose.p.slice(), kind: nose.st.mountKind || null } : null }; })())'));
  const pdiff = (a, b, pre, out) => { if (a === b) return out; if (a && b && typeof a === "object" && typeof b === "object") { for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) pdiff(a[k], b[k], pre + k + ".", out); return out; }
    out.push(pre.slice(0, -1) + ": " + JSON.stringify(a) + " / " + JSON.stringify(b)); return out; };
  const pr = (tag, X, ref) => console.log("  PROBE " + tag + ": " + (ref ? "vs ref " + (pdiff(ref, X, "", []).join(" ; ") || "SAME") : JSON.stringify(X)).slice(0, 2500));
  const f4 = v => (typeof v === 'number' ? v.toFixed(4) : String(v));

  const cdiff = (a, b, pre, out) => { const ks = new Set([...Object.keys(a || {}), ...Object.keys(b || {})]);
    for (const k of ks) { const x = a ? a[k] : undefined, y = b ? b[k] : undefined;
      if (x && y && typeof x === "object" && typeof y === "object" && !Array.isArray(x)) cdiff(x, y, pre + k + ".", out);
      else if (JSON.stringify(x) !== JSON.stringify(y)) out.push(pre + k + ": card " + JSON.stringify(x) + " -> save " + JSON.stringify(y)); } return out; };
  const cmp = (tag, X, Y) => console.log("  " + tag + ": vdiff " + vdiff(X, Y).toExponential(2) + " nV " + X.V.length / 3 + "/" + Y.V.length / 3 +
    " axles " + (JSON.stringify(X.axles) === JSON.stringify(Y.axles) ? "same" : "DIFFER " + JSON.stringify(X.axles) + " / " + JSON.stringify(Y.axles)) +
    " pitch " + (X.pitch === Y.pitch ? "same" : X.pitch + " / " + Y.pitch) + " gy " + (X.gy === Y.gy ? "same" : X.gy + " / " + Y.gy) +
    (vdiff(X, Y) > 0 ? " nDiffVerts " + (() => { let n = 0, first = -1; for (let i = 0; i < X.V.length; i++) if (X.V[i] !== Y.V[i]) { n++; if (first < 0) first = i; } return n + " first@" + first + " " + X.V[first] + " / " + Y.V[first]; })() : ""));
  const cards = process.argv.slice(2);
  try {
    for (const file of cards) {
      const txt = fs.readFileSync(file, "utf8"), card0 = JSON.parse(txt);
      console.log("== CARD " + file);
      await boot(txt);
      await build(false);
      const A = await build(false), B = await build(true), A2 = await build(false);
      cmp("A2 vs A (fuselage, in session)", A2, A);
      const pA = PROBE(); pr("A2 fuselage in session", pA);
      const s0 = savedSpec();
      console.log("  SAVE0 (fuselage) vs card.spec: " + JSON.stringify(cdiff(card0.spec, s0, "", [])).slice(0, 3000));
      anchor(1);
      const C = await build(false); const pC = PROBE(); pr("C cowl in session", pC);
      const CH = await build(true), C2 = await build(false); pr("C2 cowl", PROBE(), pC);
      const C3 = await build(false); pr("C3 cowl", PROBE(), pC);
      cmp("C2 vs C", C2, C); cmp("C3 vs C", C3, C);
      const s1 = savedSpec();
      console.log("  SAVE1 (cowl) vs card.spec: " + JSON.stringify(cdiff(card0.spec, s1, "", [])).slice(0, 3000));
      console.log("  SAVE1 vs SAVE0: " + JSON.stringify(cdiff(s0, s1, "", [])).slice(0, 3000));
      for (const [tag, sp, ref] of [["cowl", s1, C], ["fuselage", s0, A]]) {
        const card = JSON.parse(txt); card.spec = sp;
        await boot(JSON.stringify(card));
        const pRef = tag === "cowl" ? pC : pA; pr("REOPEN " + tag + " boot", PROBE(), pRef);
        const Rs = []; for (let i = 0; i < 5; i++) { Rs.push(await build(false)); pr("REOPEN " + tag + " build " + (i + 1), PROBE(), pRef); }
        for (let i = 0; i < 5; i++) cmp("REOPEN " + tag + " build " + (i + 1) + " vs in-session", Rs[i], ref);
        const sR = savedSpec();
        console.log("  REOPEN " + tag + " save vs its input: " + JSON.stringify(cdiff(sp, sR, "", [])).slice(0, 2000));
        pr("REOPEN " + tag + " after save", PROBE(), pRef);
        const card2 = JSON.parse(txt); card2.spec = sR; await boot(JSON.stringify(card2));
        const R2 = []; for (let i = 0; i < 3; i++) { R2.push(await build(false)); pr("REOPEN2 " + tag + " build " + (i + 1), PROBE(), pRef); }
        for (let i = 0; i < 3; i++) cmp("REOPEN2 " + tag + " build " + (i + 1) + " vs in-session", R2[i], ref);
        const sR2 = savedSpec();
        console.log("  REOPEN2 " + tag + " save vs s0/s1 input: " + JSON.stringify(cdiff(sp, sR2, "", [])).slice(0, 2000));
        console.log("  REOPEN2 " + tag + " save vs first reopen's save: " + JSON.stringify(cdiff(sR, sR2, "", [])).slice(0, 2000));
      }
    }
  } catch (e) { console.log("  THREW: " + String(e && e.stack || e).split("\n").slice(0, 4).join(" | ")); }
  try { if (P) P.close(); } catch (e) {}
  console.log("DIAG-END");
  process.exit(0);
})();

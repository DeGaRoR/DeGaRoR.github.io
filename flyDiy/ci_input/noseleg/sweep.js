#!/usr/bin/env node
// ci input noseleg-sweep-1 (not for merging): WHICH CARDS' PICTURES CHANGE WITH b01 (planes-noseleg-1). On this tree the
// legs still read the cowl (the gate-only parent a9410bcc0 = master + GATE NOSELEG). Per card of cards.json (every listed
// card with a nose wheel, + the user's T-RUEX of 26 Dec): the gear as drawn against the gear on the body alone (the cowl's
// shells hidden = what the legs draw after b01). DIFF = its picture changes in batch 2; SAME = it does not.
// From flyDiy/: node --max-old-space-size=6144 ci_input/noseleg/sweep.js [from] [to]
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..', '..'), SETTLE = 1500;
const CARDS = JSON.parse(fs.readFileSync(path.join(__dirname, 'cards.json'), 'utf8'));
const from = +(process.argv[2] || 0), to = +(process.argv[3] || CARDS.length);
(async () => {
  const { openPage } = require(path.join(ROOT, 'tools', '_page_node.js'));
  let P = null, W = null, run = null;
  const f4 = v => (typeof v === 'number' ? v.toFixed(4) : String(v));
  for (const [n, name, file] of CARDS.slice(from, to)) {
    const t0 = Date.now();
    try {
      if (P) { try { P.close(); } catch (e) {} }
      P = await openPage({ quiet: true, storage: { 'flydiy.wip': fs.readFileSync(path.join(ROOT, file), 'utf8') }, query: 'fleet=0' });
      W = P.win; run = c => vm.runInContext(c, P.ctx);
      await P.until(() => W.BOOT && W.BOOT.state === 'gone', 600000);
      await P.until(() => !!W.CAGE_UI, 60000);
      await P.until(() => false, 6000);
      W.requestAnimationFrame = () => 0;
      run('(() => { let held = window.CAGE_COWL_SHELLS; window.__noselegHide = false; Object.defineProperty(window, "CAGE_COWL_SHELLS", ' +
        '{ configurable: true, get: () => (window.__noselegHide ? null : held), set: v => { held = v; } }); })()');
      const now = () => JSON.parse(run('JSON.stringify((() => { const G = window.CAGE_GEAR; if (!G || !G.group) return null; ' +
        'G.group.updateMatrixWorld(true); const inv = new THREE.Matrix4().copy(G.group.matrixWorld).invert(), M = new THREE.Matrix4(), q = new THREE.Vector3(); ' +
        'const V = []; G.group.traverse(o => { if (!o.isMesh || !o.geometry || !o.geometry.attributes.position) return; M.multiplyMatrices(inv, o.matrixWorld); ' +
        'const p = o.geometry.attributes.position; for (let i = 0; i < p.count; i++) { q.fromBufferAttribute(p, i).applyMatrix4(M); V.push(q.x, q.y, q.z); } }); ' +
        'const nose = (G.contacts || []).find(c => c.st && c.st.single); ' +
        'return { V, pitch: G.pitch, gy: G.gy, afZ1: G.AF ? G.AF.z1 : null, nose: nose ? { z: nose.st.z, axle: nose.p.slice(), mount: nose.st.mount ? (nose.st.mount.pivot ? "frame" : "mount") : "skin" } : null }; })())'));
      const build = async hide => { run('window.__noselegHide = ' + (hide ? 'true' : 'false')); W.CAGE_UI.build(); await P.until(() => false, SETTLE); return now(); };
      await build(false);
      const A = await build(false), B = await build(true);
      if (!A || !B) { console.log('NOGEAR ' + n + ' ' + name); continue; }
      let d = 0; const m = Math.min(A.V.length, B.V.length); for (let i = 0; i < m; i++) d = Math.max(d, Math.abs(A.V[i] - B.V[i]));
      const same = A.V.length === B.V.length && d === 0 && A.pitch === B.pitch && A.gy === B.gy;
      console.log((same ? 'SAME ' : 'DIFF ') + n + ' ' + name + ' (' + file + '): vertices ' + A.V.length / 3 + ' / ' + B.V.length / 3 + ', largest ' + d.toExponential(2) +
        ' m, pitch ' + f4(A.pitch) + ' / ' + f4(B.pitch) + ', gy ' + f4(A.gy) + ' / ' + f4(B.gy) + ', cowl front ' + f4(A.afZ1) + ' body front ' + f4(B.afZ1) +
        (A.nose && B.nose ? ', nose ' + A.nose.mount + ' -> ' + B.nose.mount + ' at z ' + f4(A.nose.z) + ', axle y ' + f4(A.nose.axle[1]) + ' -> ' + f4(B.nose.axle[1]) : ', no nose contact') +
        ' (' + ((Date.now() - t0) / 1000).toFixed(0) + ' s)');
    } catch (e) { console.log('ERROR ' + n + ' ' + name + ': ' + String(e && e.stack || e).split('\n')[0].slice(0, 200)); }
  }
  try { if (P) P.close(); } catch (e) {}
  console.log('DONE');
  process.exit(0);
})();

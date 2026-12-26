#!/usr/bin/env node
// ci input noseanchor-1 (not for merging): THE GEAR'S SIGNATURE PER CARD, on the tree it is run from (cwd = that tree's
// flyDiy/). Per card of cards.json: boot the editor page on the card, one settle build, one build; print the gear layer's
// group (every vertex in its frame), the axles and the pose (pitch, gy) as one sha256, + the nose's axle and mount.
//   node xtree.js <label> [anchor]   anchor: '' = the card as it is, '1' = CAGE_UI.P.s2Anchor = 1 before the builds
// The job compares the lines tree against tree: the cowl's choice on noseanchor = the gate tree (COWL-FRAME, a9410bcc0);
// the card as it is on noseanchor = noseleg-1 (09b4b1471).
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), crypto = require('crypto');
const ROOT = process.cwd(), HERE = __dirname, SETTLE = 1500;
const label = process.argv[2] || '?', anchor = process.argv[3] || '';
const CARDS = JSON.parse(fs.readFileSync(path.join(HERE, 'cards.json'), 'utf8'));
const fileOf = f => (f.startsWith('cards/') ? path.join(HERE, f) : path.join(ROOT, f));
(async () => {
  const { openPage } = require(path.join(ROOT, 'tools', '_page_node.js'));
  let P = null, W = null, run = null;
  const f4 = v => (typeof v === 'number' ? v.toFixed(4) : String(v));
  for (const [n, name, file] of CARDS) {
    const t0 = Date.now();
    try {
      if (P) { try { P.close(); } catch (e) {} }
      P = await openPage({ quiet: true, storage: { 'flydiy.wip': fs.readFileSync(fileOf(file), 'utf8') }, query: 'fleet=0' });
      W = P.win; run = c => vm.runInContext(c, P.ctx);
      await P.until(() => W.BOOT && W.BOOT.state === 'gone', 600000);
      await P.until(() => !!W.CAGE_UI, 60000);
      await P.until(() => false, 6000);
      W.requestAnimationFrame = () => 0;
      if (anchor) run('window.CAGE_UI.P.s2Anchor = ' + (+anchor));
      const now = () => JSON.parse(run('JSON.stringify((() => { const G = window.CAGE_GEAR; if (!G || !G.group) return null; ' +
        'G.group.updateMatrixWorld(true); const inv = new THREE.Matrix4().copy(G.group.matrixWorld).invert(), M = new THREE.Matrix4(), q = new THREE.Vector3(); ' +
        'const V = []; G.group.traverse(o => { if (!o.isMesh || !o.geometry || !o.geometry.attributes.position) return; M.multiplyMatrices(inv, o.matrixWorld); ' +
        'const p = o.geometry.attributes.position; for (let i = 0; i < p.count; i++) { q.fromBufferAttribute(p, i).applyMatrix4(M); V.push(q.x, q.y, q.z); } }); ' +
        'const nose = (G.contacts || []).find(c => c.st && c.st.single); ' +
        'return { V, axles: (G.contacts || []).map(c => c.p.slice()), pitch: G.pitch, gy: G.gy, noseCowl: G.noseCowl, ' +
        'nose: nose ? { z: nose.st.z, axle: nose.p.slice(), kind: nose.st.mountKind || (nose.st.mount ? (nose.st.mount.pivot ? "frame" : "mount") : "skin") } : null }; })())'));
      const build = async () => { W.CAGE_UI.build(); await P.until(() => false, SETTLE); return now(); };
      await build();
      const A = await build();
      if (!A) { console.log('NOGEAR ' + n + ' ' + name); continue; }
      const sig = crypto.createHash('sha256').update(JSON.stringify([A.V, A.axles, A.pitch, A.gy])).digest('hex').slice(0, 16);
      console.log('SIG ' + n + ' ' + sig + ' | ' + name + ' | vertices ' + A.V.length / 3 + ', pitch ' + f4(A.pitch) + ', gy ' + f4(A.gy) +
        (A.nose ? ', nose ' + A.nose.kind + ' z ' + f4(A.nose.z) + ' axle [' + A.nose.axle.map(f4).join(', ') + ']' : ', no nose contact') +
        ', noseCowl ' + A.noseCowl + ', anchor ' + run('String(window.CAGE_UI.P.s2Anchor)') + ' (' + label + ', ' + ((Date.now() - t0) / 1000).toFixed(0) + ' s)');
    } catch (e) { console.log('ERROR ' + n + ' ' + name + ': ' + String(e && e.stack || e).split('\n')[0].slice(0, 200)); }
  }
  try { if (P) P.close(); } catch (e) {}
  console.log('DONE ' + label);
  process.exit(0);
})();

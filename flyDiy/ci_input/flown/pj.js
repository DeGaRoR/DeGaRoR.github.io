#!/usr/bin/env node
// ci input noseleg-flown-1 (not for merging): THE CARD AS THE GAME'S LOAD DOOR MAKES IT ON THIS TREE'S PAGE (cwd = the
// tree's flyDiy/). Per card of cards.json: boot the editor page on it, [s2Anchor = <anchor>], three builds (the join's
// settle), save (GARAGE_SPEC.get()) into <out>/<label>__<tag>.json; print the drawn stance: the gear layer's ground line
// (CAGE_GEAR.pitch, RADIANS: atan2 of the frontmost contact's tyre bottom over the rearmost's, along z, in the layers'
// frame - the editor tilts the grid by it; deck at rest = -pitch), the nose axle, and the saved gear.twX / twY / y.
//   node pj.js <out> <tag> [anchor]
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = process.cwd(), HERE = __dirname;
const out = process.argv[2], tag = process.argv[3] || '?', anchor = process.argv[4] || '';
const CARDS = JSON.parse(fs.readFileSync(path.join(HERE, 'cards.json'), 'utf8'));
const fileOf = f => (f.startsWith('cards/') ? path.join(HERE, f) : path.join(ROOT, f));
fs.mkdirSync(out, { recursive: true });
(async () => {
  const { openPage } = require(path.join(ROOT, 'tools', '_page_node.js'));
  let P = null;
  const f4 = v => (typeof v === 'number' ? v.toFixed(4) : String(v));
  for (const [label, file] of CARDS) {
    try {
      if (P) { try { P.close(); } catch (e) {} }
      const raw = fs.readFileSync(fileOf(file), 'utf8');
      P = await openPage({ quiet: true, storage: { 'flydiy.wip': raw }, query: 'fleet=0' });
      const W = P.win, run = c => vm.runInContext(c, P.ctx);
      await P.until(() => W.BOOT && W.BOOT.state === 'gone', 600000);
      await P.until(() => !!W.CAGE_UI, 60000);
      await P.until(() => false, 6000);
      W.requestAnimationFrame = () => 0;
      if (anchor) run('window.CAGE_UI.P.s2Anchor = ' + (+anchor));
      for (let i = 0; i < 3; i++) { W.CAGE_UI.build(); await P.until(() => false, 1500); }
      const spec = JSON.parse(run('JSON.stringify(window.GARAGE_SPEC.get())'));
      const G = JSON.parse(run('JSON.stringify((() => { const G = window.CAGE_GEAR || {}; const nose = (G.contacts || []).find(c => c.st && c.st.single); ' +
        'return { pitch: G.pitch, gy: G.gy, noseCowl: G.noseCowl, nose: nose ? { axle: nose.p, R: nose.R, mount: nose.st.mountKind || null } : null }; })())'));
      const card = JSON.parse(raw); card.spec = spec;
      const dst = path.join(out, label + '__' + tag + '.json');
      fs.writeFileSync(dst, JSON.stringify(card));
      const g = spec.gear || {};
      console.log('STANCE ' + label + ' ' + tag + ' | drawn ground line CAGE_GEAR.pitch ' + f4(G.pitch) + ' rad = ' + f4(G.pitch * 180 / Math.PI) + ' deg (deck at rest ' +
        f4(-G.pitch * 180 / Math.PI) + ' deg) | nose axle ' + (G.nose ? '[' + G.nose.axle.map(f4).join(', ') + '] R ' + f4(G.nose.R) + ' mount ' + G.nose.mount : '-') +
        ' | saved gear.type ' + g.type + ', twX ' + f4(g.twX) + ', twY ' + f4(g.twY) + ', twR ' + f4(g.twR) + ', y ' + f4(g.y) + ', contactR ' + f4(g.contactR) +
        ' | noseCowl ' + G.noseCowl + ', anchor ' + run('String(window.CAGE_UI.P.s2Anchor)') + ' -> ' + path.basename(dst));
    } catch (e) { console.log('ERROR ' + label + ' ' + tag + ': ' + String(e && e.stack || e).split('\n')[0].slice(0, 200)); }
  }
  try { if (P) P.close(); } catch (e) {}
  console.log('DONE ' + tag);
  process.exit(0);
})();

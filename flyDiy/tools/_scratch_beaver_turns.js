// turns.js <flyDiy/tools> : Pilot's TDLINE B turns (ten 180s on the spot, HOME / w3 / w15) on the player Beaver, one thing changed
// at a time. Pilot's gate is read from D:/Dev/_tmp/planes/fleet/tdline.js and its own stand / lineup / defs are used as written.
//   file     the build as saved            hw012 / hw025   cage.tailHalfW ALONE (through the game's own join)
//   settle   the build as saved, stood 10 s on its brakes in place of 2 (is the gate's start to blame?)
'use strict';
const fs = require('fs'), path = require('path');
const T = __dirname, VARS = (process.argv[2] || 'file,hw025,hw012,settle').split(',');
const src = fs.readFileSync(path.join(__dirname, '_scratch_tdline.js'), 'utf8');
const a0 = src.indexOf("'use strict';"), a1 = src.indexOf('for (const [k, f] of PLANES) {');
if (a0 < 0 || a1 < 0) throw new Error('tdline.js: anchors');
let pre = src.slice(a0, a1);
const st = 'for (let i = 0; i < 120; i++) { sim.ctl.brake = 1; sim.step(1 / 60); }';
if (pre.split(st).length !== 2) throw new Error('tdline.js: the stand loop');
pre = pre.replace(st, () => 'for (let i = 0; i < globalThis.__settle; i++) { sim.ctl.brake = 1; sim.step(1 / 60); }');
const G = new Function('require', '__dirname', pre + '\nreturn { C, J, world, strip, stand, lineup, nose, wrap };')(require, T);
const { C, J, world, strip, stand, lineup, nose, wrap } = G;
const FILE = 'builds/player/beaver_2026-12-04.json';
const HW = { hw012: 0.12, hw025: 0.25 };
for (const v of VARS) {
  const r = J.loadBuild(FILE, HW[v] ? { patch: j => { j.spec.cage.tailHalfW = HW[v]; return j; } } : undefined);
  const d = C.buildGen(r.spec), def = Object.assign({}, d, { params: Object.assign({}, d.params, { damage: true }) });
  const nm = i => (d.nodes[i].tag || d.nodes[i].name || '') + '#' + i, p = i => d.nodes[i].p;
  const bn = bi => { const b = d.beams[bi]; if (!b) return String(bi); const i = b.a ?? b.i, j = b.b ?? b.j;
    return nm(i) + '-' + nm(j) + ' ' + b.cls + ' ' + Math.hypot(...p(i).map((q, k) => q - p(j)[k])).toFixed(2) + ' m'; };
  console.log('## ' + v + ': cage.tailHalfW ' + r.spec.cage.tailHalfW + ', flown fuselage.tailW ' + (+r.spec.fuselage.tailW).toFixed(4) +
    ', mass ' + d.nodes.reduce((s, n) => s + (n.m || 0), 0).toFixed(1) + ' kg, ' + d.beams.length + ' members, load errors ' + JSON.stringify(r.errors || null).slice(0, 120));
  globalThis.__settle = v === 'settle' ? 600 : 120;
  let hurt = 0, broke = 0;
  for (let n = 0; n < 10; n++) {
    const at = ['HOME', 'w3', 'w15'][n % 3], sd = n % 2 ? 1 : -1, h = world().aerodromes.find(q => q.id === at), a = strip(at, h.hdg);
    const u = [Math.cos(a.hdg), Math.sin(a.hdg)], s = -0.25 * a.len;
    const sim = stand(def, a, a.x + s * u[0], a.z + s * u[1], a.hdg + Math.PI + sd * (1 + n / 2) * Math.PI / 180);
    const D0 = sim.damage(), stood = 'standing: yields ' + D0.yields + ' breaks ' + D0.breaks;
    const ap = lineup(sim, def, a);
    let t = 0, ty = null, tb = null, turn = 0, h0 = nose(sim), cy = '';
    for (; t < 3600; t++) {
      ap.update(1 / 60); sim.step(1 / 60);
      const h1 = nose(sim); turn += wrap(h1 - h0); h0 = h1;
      const D = sim.damage(), c = sim.ctl;
      if (ty == null && D.yields > 0) { ty = t / 60; cy = ' thr ' + (+c.thr).toFixed(2) + ' dr ' + (+c.dr).toFixed(2) + ' brD ' + (+(c.brakeD || 0)).toFixed(2); }
      if (tb == null && D.breaks > 0) tb = t / 60;
      if (Math.abs(wrap(h1 - a.hdg)) < 0.2 || D.crashed || ap.phase !== 'LINEUP') break;
    }
    const D = sim.damage(); if (D.yields || D.breaks) hurt++; if (D.breaks) broke++;
    console.log('  ' + v + ' ' + n + ' ' + at + ' ' + (turn > 0 ? 'left ' : 'right') + ' ' + (t / 60).toFixed(1) + ' s ' + (turn * 57.3).toFixed(0) + ' deg | ' + stood + ' | end yields ' + D.yields + ' breaks ' + D.breaks +
      (ty == null ? '' : ' | first yield ' + ty.toFixed(2) + ' s' + cy + ' ' + (D.firstYield ? bn(D.firstYield.beam) : '')) + (tb == null ? '' : ' | first break ' + tb.toFixed(2) + ' s ' + (D.firstBreak ? bn(D.firstBreak.beam) + ' ' + D.firstBreak.how : '')));
  }
  console.log('RESULT ' + v + ': damaged ' + hurt + '/10, broken ' + broke + '/10');
}

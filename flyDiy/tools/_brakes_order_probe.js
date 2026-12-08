// WS-240 probe (leaves before the ready): which subject and speed give GATE BRAKES' order/lock/fade laws real stops,
// not nose-overs? The gate's own stop() is cut from _brakes_check.js at run time (no drift).
// node tools/_brakes_order_probe.js tools
'use strict';
const path = require('path'), fs = require('fs');
const T = path.resolve(process.argv[2] || __dirname);
const C = require(path.join(T, 'flight_core.js'));
require(path.join(T, 'pilot_trace.js')).loadPanel();
const DS = require(path.join(T, '_cage_design.js'));
const L = require(path.join(T, '_treecrash_lib.js'));
const src = fs.readFileSync(path.join(T, '_brakes_check.js'), 'utf8');
const a = src.indexOf('function stop('), b = src.indexOf('const rec =');
const stop = new Function('C', 'L', src.slice(a, b) + '; return stop;')(C, L);
const baked = {};
const specOf = (key, brakes) => {
  if (!baked[key]) { const A = DS.ARCHETYPES.find(x => x.key === key); baked[key] = JSON.stringify(DS.designBake(A.sel, A.over)); }
  const S = JSON.parse(baked[key]); if (brakes) S.gear.brakes = brakes; else delete S.gear.brakes; return S;
};
const SURF = { paved: 5, wet: 13 };
const f = (r) => r.dist.toFixed(1).padStart(6) + ' m ' + r.t.toFixed(1).padStart(4) + ' s' + (r.lock ? ' LOCK' : '') + (r.hot ? ' ' + r.hot.toFixed(0) + 'K' : '') + (r.strike ? ' STRIKE' : '') + (r.nan ? ' NaN' : '');
for (const key of ['c172', 'cub']) {
  const D = {}; for (const k of [null, 'drum', 'disc', 'double']) D[k || 'none'] = C.buildGen(specOf(key, k));
  for (const V0 of [12, 20]) for (const de of [0, 1]) {
    const row = [];
    for (const k of ['none', 'drum', 'disc', 'double']) row.push(k + ' ' + f(stop(D[k], SURF.paved, V0, { brake: 1, de })));
    row.push('double wet ' + f(stop(D.double, SURF.wet, V0, { brake: 1, de })));
    row.push('free ' + f(stop(D.none, SURF.paved, V0, { brake: 0, de })));
    console.log(key.padEnd(5) + ' V0 ' + V0 + ' de ' + de + ' | ' + row.join(' | '));
  }
  // the fade: three disc stops back to back
  for (const de of [0, 1]) {
    const V0 = key === 'cub' ? 15 : 20;
    const r1 = stop(D.disc, SURF.paved, V0, { brake: 1, de }), r2 = stop(D.disc, SURF.paved, V0, { brake: 1, de }, { sim: r1.sim }), r3 = stop(D.disc, SURF.paved, V0, { brake: 1, de }, { sim: r2.sim });
    console.log(key.padEnd(5) + ' FADE V0 ' + V0 + ' de ' + de + ' | ' + [r1, r2, r3].map(f).join(' | '));
  }
}

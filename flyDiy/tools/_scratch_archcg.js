// SCRATCH (WS-561, never lands): the Archaeopteryx archetype's CG, its ground contacts and its static margin
// run from flyDiy/: node tools/_scratch_archcg.js
'use strict';
const path = require('path'), T = path.join(__dirname);
const C = require(path.join(T, 'flight_core.js'));
require(path.join(T, 'pilot_trace.js')).loadPanel();
const D = require(path.join(T, '_cage_design.js'));
const A = D.ARCHETYPES.find(a => a.key === 'archaeopteryx');
const spec = D.designBake(A.sel, A.over);
const c = spec.cage || (A.over && A.over.cage) || {};
console.log('CARD rows: wgDx', c.wgDx, 'hangAt', c.hangAt, 's1AxZ', c.s1AxZ, 's1Z', c.s1Z, 's2Z', c.s2Z, 'pilotLen', c.pilotLen);
const def = C.buildGen(JSON.parse(JSON.stringify(spec))), N = def.nodes;
const M = N.reduce((a, n) => a + n.m, 0), xCG = N.reduce((a, n) => a + n.m * n.p[0], 0) / M, yCG = N.reduce((a, n) => a + n.m * n.p[1], 0) / M;
console.log('DEF mass', M.toFixed(2), 'kg  xCG', xCG.toFixed(3), 'yCG', yCG.toFixed(3));
const low = N.map((n, i) => ({ i, tag: n.tag, x: n.p[0], y: n.p[1], z: n.p[2] })).sort((a, b) => a.y - b.y).slice(0, 12);
for (const n of low) console.log('LOW node', n.i, String(n.tag).padEnd(8), 'x', n.x.toFixed(3), 'y', n.y.toFixed(3), 'z', n.z.toFixed(3));
const g = def.params && def.params.gen;
if (g) console.log('GEN xLEmac', g.xLEmac, 'cBar', g.cBar);
const ax = N.find(n => n.tag === 'AXLEC'), tw = N.find(n => n.tag === 'TW');
if (ax) console.log('LEVER wheel-CG', (ax.p[0] - xCG).toFixed(3), 'm  wheel-CG height', (yCG - ax.p[1]).toFixed(3), 'm', tw ? ' nose wheel-CG ' + (xCG - tw.p[0]).toFixed(3) + ' m' : '');
const top = N.filter(n => n.m > 3).sort((p, q) => q.m - p.m).slice(0, 14);
for (const n of top) console.log('MASS', String(n.tag).padEnd(8), n.m.toFixed(2), 'kg at x', n.p[0].toFixed(3), 'y', n.p[1].toFixed(3));
try { const sh = C.genShakedown(C.buildGen(JSON.parse(JSON.stringify(spec))));
  const flat = {}; for (const k of Object.keys(sh || {})) if (typeof sh[k] === 'number' || typeof sh[k] === 'string' || typeof sh[k] === 'boolean') flat[k] = sh[k];
  console.log('SHAKEDOWN', JSON.stringify(flat).slice(0, 1500));
  if (sh && sh.envelope) console.log('ENVELOPE', JSON.stringify(sh.envelope).slice(0, 800));
} catch (e) { console.log('SHAKEDOWN error', e.message); }

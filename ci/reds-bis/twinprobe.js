// twinprobe.js (REDS 22 Dec 2026, GATE JOINPARITY): does the twin floatplane, loaded the way the game loads it
// (tools/_load_build.js loadValidated), hold the fuselage outline of JOINPARITY's page capture (master 8dec759d6's
// tools/fixtures/join_parity_page.json, profile rows 0-2)? Run from flyDiy/. Exit 0 = same, 1 = moved, 125 = cannot load.
process.env.FLYDIY_JOIN_NOCACHE = '1';
const path = require('path'), cp = require('child_process'), T = path.resolve('tools');
const KEYS = ['t', 'w', 'yb', 'yt'];
let p, mass = null;
try {
  const LB = require(path.join(T, '_load_build.js'));
  if (!LB.loadValidated) throw new Error('no loadValidated');
  const r = LB.loadValidated('twinFloats');
  p = r.spec.fuselage.profile.slice(0, 3);
  try { const C = require(path.join(T, 'flight_core.js')); mass = C.buildGen(JSON.parse(JSON.stringify(r.spec))).nodes.reduce((a, n) => a + n.m, 0); } catch (e) {}
} catch (e) { console.log('CANNOT', e.message); process.exit(125); }
const page = JSON.parse(cp.execSync('git show 8dec759d69ab53a0ca2d5745bd10ef3e4429c302:flyDiy/tools/fixtures/join_parity_page.json', { maxBuffer: 1e9 }));
const ref = page.builds.twinFloats.spec.fuselage.profile.slice(0, 3);
let d = 0;
p.forEach((row, i) => KEYS.forEach(k => { d = Math.max(d, Math.abs((row[k] || 0) - (ref[i][k] || 0))); }));
console.log(d < 1e-9 ? 'SAME' : 'MOVED', 'maxdiff', d, 'mass', mass && mass.toFixed(3));
console.log('node', JSON.stringify(p));
console.log('page', JSON.stringify(ref));
process.exit(d < 1e-9 ? 0 : 1);

'use strict';
// SCRATCH (never lands): the PC-6 on skis' settled stance (REDS's _geargap.js stance: 150 steps, engines off) - the CG,
// the mains and the tail station, the tail's share of the weight, the nose-over angle - RAW (the card as saved) and
// LOADED (tools/_load_build.js, the game's door), each at the card's full litres and at 144 L (master's old start).
// Plus the loaded spec's cabin / tail arm / gear stations. Needs tools/_geargap.js beside it (991ae3bd0's).
// run from flyDiy/:  node tools/_scratch_skistance.js [file]
const path = require('path'), fs = require('fs'), T = __dirname, ROOT = path.join(T, '..');
const GG = require(path.join(T, '_geargap.js'));
const LB = require(path.join(T, '_load_build.js'));
const C = require(path.join(T, 'flight_core.js'));
for (const k of Object.keys(C)) if (!(k in global)) global[k] = C[k];
const fl = process.argv[2] || 'tools/fixtures/test_copies/pc6_skis.json';
const f = (v, n) => v == null || !isFinite(v) ? '?' : (+v).toFixed(n == null ? 3 : n);
const j = JSON.parse(fs.readFileSync(path.join(ROOT, fl), 'utf8')); const raw = j.spec || j;
let loaded = null; try { loaded = LB.loadBuild(fl).spec; } catch (e) { console.log('loadBuild threw: ' + e.message); }
const atL = (sp, L) => typeof genSpecAtFuel === 'function' ? genSpecAtFuel(JSON.parse(JSON.stringify(sp)), L) : null;
const run = (label, sp) => {
  if (!sp) { console.log('  ' + label + ' | (no spec)'); return; }
  try { console.log(GG.line(label.padEnd(14), Object.assign({ corner: 'settled' }, GG.stance(JSON.parse(JSON.stringify(sp)))))); }
  catch (e) { console.log('  ' + label + ' | threw: ' + e.message); }
};
console.log('=== ' + fl);
for (const [nm, sp] of [['raw', raw], ['loaded', loaded]]) {
  if (!sp) continue;
  const S = buildGen(JSON.parse(JSON.stringify(sp))).spec;
  console.log('  ' + nm + ' spec: fuel.litres ' + f(S.fuel && S.fuel.litres, 0) + ' cabin.h ' + f(S.cabin && S.cabin.h) + ' cabin.len ' + f(S.cabin && S.cabin.len) +
    ' cabin.halfW ' + f(S.cabin && S.cabin.halfW) + ' tailArm ' + f(S.fuselage && S.fuselage.tailArm) + ' gear ' + JSON.stringify(S.gear ? { type: S.gear.type, x: S.gear.x, y: S.gear.y, twX: S.gear.twX, twY: S.gear.twY, ski: S.gear.ski || S.gear.skis || null } : null).slice(0, 300));
  run(nm + ' full', sp);
  run(nm + ' 144 L', atL(sp, 144));
}

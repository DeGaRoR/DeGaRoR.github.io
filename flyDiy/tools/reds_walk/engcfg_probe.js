#!/usr/bin/env node
// REDS probe (not a gate): why ENGCONFIG 5 (quad never wings-level) and 9 (the example fixtures differ) are red.
// Run from flyDiy/: node tools/reds_walk/engcfg_probe.js
'use strict';
const fs = require('fs'), path = require('path');
const T = path.join(__dirname, '..'), ROOT = path.join(T, '..');
const C = require(path.join(T, 'flight_core.js'));
const clone = o => JSON.parse(JSON.stringify(o));
const D2R = Math.PI / 180, R2D = 180 / Math.PI;
const layout = lay => { const s = clone(C.GEN_DEFAULT); s.engines = C.genEngLayoutEngines(lay, s.engines[0].type); return s; };

// A. the quad and the tri flown as section 5 flies them; roll / phase / controls once a second from the downwind on
for (const key of ['quad', 'tri']) {
  const d = C.buildGen(layout(key)), W = C.makeWorld(), sim = C.makeSim(d, W); sim.reset(0);
  const ap = C.makePilot(sim, d, W), o = sim.out;
  console.log(`== A ${key}: ${d.params.nEngines} engines, mass ${(d.params.mass || 0).toFixed ? (+d.params.mass).toFixed(0) : d.params.mass}`);
  let tDw = -1, lines = 0, lvl = 0;
  for (let f = 0; f < 60 * 420; f++) {
    ap.update(1 / 60); sim.step(1 / 60);
    if (sim.stats().bad) { console.log('  diverged at', (f / 60).toFixed(1), ap.phase); break; }
    if (ap.phase === 'DOWNWIND' && tDw < 0) { tDw = f; console.log('  DOWNWIND at', (f / 60).toFixed(1), 's'); }
    if (tDw >= 0) {
      lvl = Math.abs(o.roll) < 2 * D2R ? lvl + 1 : 0;
      if ((f - tDw) % 60 === 0) {
        console.log(`  t+${((f - tDw) / 60).toFixed(0).padStart(2)} ${ap.phase.padEnd(9)} roll ${(o.roll * R2D).toFixed(2).padStart(7)} beta ${(o.beta * R2D).toFixed(2).padStart(6)} r ${(o.r * R2D).toFixed(2).padStart(6)} ` +
          `V ${o.V.toFixed(1)} alt ${o.alt.toFixed(0)} hdg ${(o.hdg * R2D).toFixed(1)} da ${(+sim.ctl.da || 0).toFixed(3)} dr ${(+sim.ctl.dr || 0).toFixed(3)} thr ${(o.thrustPer || []).map(x => Math.round(x)).join('/')}`);
        if (++lines > 62) break;
      }
      if (lvl > 180) { console.log('  LEVEL 3 s at t+' + ((f - tDw) / 60).toFixed(1)); break; }
    }
  }
}

// B. the three example fixtures: the saved file against today's bake (the gate's --write path), field by field
const EF = require(path.join(T, 'engconfig_fixtures.js'));
const LB = require(path.join(T, '_load_build.js'));
function diff(a, b, p, out) {
  if (out.length > 40) return;
  if (JSON.stringify(a) === JSON.stringify(b)) return;
  if (a && b && typeof a === 'object' && typeof b === 'object' && !Array.isArray(a) && !Array.isArray(b)) {
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) diff(a[k], b[k], p + '.' + k, out);
  } else if (Array.isArray(a) && Array.isArray(b) && a.length === b.length) {
    for (let i = 0; i < a.length; i++) diff(a[i], b[i], p + '[' + i + ']', out);
  } else out.push(p + ': saved ' + JSON.stringify(a)?.slice(0, 90) + ' | now ' + JSON.stringify(b)?.slice(0, 90));
}
for (const k of Object.keys(EF.FIX)) {
  const saved = JSON.parse(fs.readFileSync(EF.fileOf(k), 'utf8'));
  const b = EF.bake(k);
  const o1 = []; diff(saved.spec, b.spec, 'spec', o1);
  console.log(`== B ${k}: the saved file vs today's bake - ${o1.length} differing paths${o1.length > 40 ? ' (first 40)' : ''}; bake errors ${b.errors.length}`);
  o1.forEach(l => console.log('  ' + l));
  const L = LB.loadBuild(path.relative(ROOT, EF.fileOf(k)).split(path.sep).join('/'));
  const o2 = []; diff(saved.spec, L.spec, 'spec', o2);
  console.log(`   the game's load of the saved file vs the saved file - ${o2.length} differing paths`);
  o2.slice(0, 20).forEach(l => console.log('  ' + l));
}

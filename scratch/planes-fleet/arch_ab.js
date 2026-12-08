// arch_ab.js <flyDiy/tools> <key> : the archetype's 600 settle steps under four builds (gate / no drawn tail /
// full tanks / both), the first break of each printed. * Planes · fleet fixes, 8 Dec (ARCHETYPES).
'use strict';
const fs = require('fs'), path = require('path');
const T = path.resolve(process.argv[2]), KEY = process.argv[3] || 'chinook';
const src = fs.readFileSync(path.join(T, '_arch_check.js'), 'utf8');
const pre = src.slice(src.indexOf("const path = require('path');"), src.indexOf('const fails = [];'));
const { D, TH, CORE } = new Function('require', '__dirname', pre + '\nreturn { D, TH, CORE };')(require, T);
const a = D.ARCHETYPES.find(x => x.key === KEY);
function run(label, tail, half) {
  let spec = D.designBake(a.sel, a.over);
  if (tail) { const full = D.designFull(a.sel, a.over).full; const tb = TH.tailBuild(full, { level: 2 });
    if (!tb.approx.length) TH.tailApply(spec, TH.tailRows(tb)); else console.log(label, 'tail approx', tb.approx.length); }
  if (half && spec.fuel && spec.fuel.litres > 0) spec = CORE.genSpecAtFuel(spec, spec.fuel.litres / 2);
  const world = CORE.makeWorld(), def = CORE.buildGen(spec), sim = CORE.makeSim(def, world);
  sim.reset(0);
  const n0 = def.beams ? def.beams.length : (def.members ? def.members.length : '?');
  let first = null;
  for (let i = 0; i < 600; i++) { sim.step(1 / 60); const d = sim.damage ? sim.damage() : {};
    if (!first && (d.crashed || d.propStrike)) first = `step ${i} reason ${d.reason}`; }
  const d = sim.damage ? sim.damage() : {};
  const br = d.broken != null ? d.broken : (d.brokenCount != null ? d.brokenCount : '');
  console.log(label.padEnd(14), 'mass', (spec.mass || spec.massKg || 0).toFixed ? (spec.mass || 0) : '', 'beams', n0,
    '| first', first || 'none', '| crashed', !!d.crashed, 'broken', JSON.stringify(br).slice(0, 80));
}
for (const [l, t, h] of [['gate', 1, 1], ['noTail', 0, 1], ['fullTanks', 1, 0], ['noTail+full', 0, 0]]) {
  try { run(l, t, h); } catch (e) { console.log(l, 'threw', e.message); }
}

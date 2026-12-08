// chinook_cmp.js <flyDiy/tools> : the Chinook-alike archetype against the Chinook files the game flies (the load door),
// 600 settle steps each, the first break, the rod's section record and its root limit. * Planes · fleet fixes, 8 Dec.
'use strict';
const fs = require('fs'), path = require('path');
const T = path.resolve(process.argv[2]);
const src = fs.readFileSync(path.join(T, '_arch_check.js'), 'utf8');
const pre = src.slice(src.indexOf("const path = require('path');"), src.indexOf('const fails = [];'));
const { D, TH, CORE } = new Function('require', '__dirname', pre + '\nreturn { D, TH, CORE };')(require, T);
const LB = require(path.join(T, '_load_build.js'));
const a = D.ARCHETYPES.find(x => x.key === 'chinook');
function settle(label, spec) {
  const world = CORE.makeWorld(), def = CORE.buildGen(spec), sim = CORE.makeSim(def, world);
  sim.reset(0);
  const rod = (def.clusters || []).find(c => c.cls === 'rod'), dm = rod && rod.dmg;
  const E0 = def.refs.engine || [], hub = () => E0.length ? E0.reduce((s, j) => s + sim.p[j * 3 + 1], 0) / E0.length : NaN;
  const h0 = hub();
  let first = null;
  for (let i = 0; i < 600; i++) { sim.step(1 / 60); const d = sim.damage ? sim.damage() : {};
    if (!first && (d.crashed || d.propStrike)) first = `step ${i} ${d.reason} ${JSON.stringify(d.firstBreak || {})}`; }
  const S = spec, cage = S.cage || {};
  console.log(`== ${label}: mass ${(def.nodes.reduce((s, n) => s + (n.m || 0), 0)).toFixed(1)} kg  fus.material ${S.fuselage && S.fuselage.material}` +
    `  boom ${S.fuse && S.fuse.boom} rod ${JSON.stringify(S.fuse && S.fuse.rod)} rodWall ${S.fuse && S.fuse.rodWall}` +
    `  cage rodD ${cage.rodD} planeScale ${cage.planeScale} engMount ${cage.engMount}`);
  if (dm) {
    const Mu = 1.15 * 276e6 * 42 / 35 * (4 / Math.PI) * dm.EI / (dm.E * dm.r);
    console.log(`   rod record: mat ${dm.mat} r ${(dm.r * 1000).toFixed(1)} mm  EI ${dm.EI.toFixed(0)}  root ring ${JSON.stringify(dm.root)}  Mu(aluTube) ~${Mu.toFixed(0)} N.m`);
  } else console.log('   no rod record');
  console.log(`   engine nodes ${JSON.stringify(E0)} hub y ${h0.toFixed(3)} -> ${hub().toFixed(3)}  first break: ${first || 'none'}`);
}
try { settle('archetype (designBake)', D.designBake(a.sel, a.over)); } catch (e) { console.log('archetype threw', e.message); }
for (const f of ['builds/chinook_2026-09-21_corrected.json', 'builds/player/chinook_modified_2026-12-04.json', 'builds/player/chinook_stol_2026-12-04.json']) {
  try { settle(f, LB.loadBuild(f).spec); } catch (e) { console.log(f, 'threw', e.message.slice(0, 300)); }
}

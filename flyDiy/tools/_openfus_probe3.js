// WS-009 probe 3 (WIP): which frame rows each card PINS (a value, the "follows" tick off), the value the frame would
// follow (def) and the deviation (d = value - def). Five open-pit cards, then closed ones for comparison.
//   node tools/_openfus_probe3.js
const path = require('path'), fs = require('fs'), R = path.resolve(__dirname, '..'); process.chdir(R);
const BJ = require('./_bake_joined.js'), LB = require('./_load_build.js'); BJ.loadPanel(); const C2 = global.window.CAGE2;
const spec = rel => { const d = JSON.parse(fs.readFileSync(path.join(R, rel), 'utf8')); const s0 = d.spec || d; return LB.gameSpecFull({ v: s0.v, birth: 1, spec: s0 }).spec; };
const CARDS = ['builds/candidates/tigermoth_2026-10.json', 'builds/candidates/stearman_2026-10.json', 'builds/candidates/camel_2026-10.json',
  'builds/candidates/roadster_2026-11.json', 'builds/player/minimax_2026-12-04.json',
  'builds/cub_2026-09-20_corrected.json', 'builds/cessna172r_2026-11-08.json', 'builds/jodel_2026-09-20_corrected.json', 'builds/candidates/ruckus_2026-11-09.json'];
for (const c of CARDS) { let cage, S; try { cage = C2.cageFromSpec(spec(c)); S = C2.cageSpec(Object.assign({}, cage)); } catch (e) { console.log(c, 'THREW', e.message); continue; }
  const pins = []; for (const fk in (S.frames || {})) { const F = S.frames[fk]; for (const q in F.own) if (F.own[q]) pins.push(fk + '.' + q + ' ' + (+F.val[q]).toFixed(4) + ' def ' + (+F.def[q]).toFixed(4) + ' d ' + (+F.d[q] >= 0 ? '+' : '') + (+F.d[q]).toFixed(4)); }
  console.log('== ' + path.basename(c) + ' aeroNose ' + (cage.aeroNose | 0) + ' open ' + (C2.cageAnyOpen(cage) ? 1 : 0) + ' legacy ' + (C2.cageHasLegacy(cage) ? 1 : 0) + ' | pinned: ' + (pins.join('; ') || 'none')); }

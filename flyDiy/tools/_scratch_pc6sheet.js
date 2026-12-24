'use strict';
// SCRATCH (never lands): the PC-6's machine sheet (44_machine_sheet machineSheet) as the game loads the card
// (tools/_load_build.js loadBuild) - mass, Vs, Vs0, VsFlap, VsFlapAP, aStop, brakeMax, flaps.ldg, LDGrun, TORun,
// empty mass and fuel - so two trees can be compared line for line. Also the raw card (buildGen on the saved spec).
// run from flyDiy/:  node tools/_scratch_pc6sheet.js [file ...]   (default: the PC-6 and the PC-6 on floats)
const path = require('path'), fs = require('fs'), T = __dirname, ROOT = path.join(T, '..');
const C = require(path.join(T, 'flight_core.js'));
for (const k of Object.keys(C)) if (!(k in global)) global[k] = C[k];
const LB = require(path.join(T, '_load_build.js'));
const files = process.argv.slice(2).filter(a => !a.startsWith('--'));
if (!files.length) files.push('builds/candidates/pc6_drafting_2026-11-11.json', 'builds/candidates/pc6_floats_2026-11-13.json');
const f = (v, n) => v == null || !isFinite(v) ? '?' : (+v).toFixed(n == null ? 2 : n);
function line(label, spec) {
  try {
    const def = C.buildGen(JSON.parse(JSON.stringify(spec)));
    let sh = null; try { sh = C.genShakedown(def); } catch (e) { /* the sheet runs without it */ }
    const S = C.machineSheet(def, { shakedown: sh });
    const G = def.params.gen || {}, A = def.params.ap || {}, P = def.params;
    console.log('  ' + label.padEnd(8) + ' mass ' + f(S.mass != null ? S.mass : def.mass, 1) + ' empty ' + f(sh && sh.emptyKg != null ? sh.emptyKg : (G.emptyKg != null ? G.emptyKg : null), 1) +
      ' fuelL ' + f(spec.fuel && spec.fuel.litres, 0) + ' | Vs ' + f(S.Vs) + ' Vs0 ' + f(S.Vs0) + ' VsFlap ' + f(G.VsFlap) + ' VsFlapAP ' + f(G.VsFlapAP) +
      ' flaps.ldg ' + f(P.flaps && P.flaps.ldg, 2) + ' landsFlapless ' + !!G.landsFlapless + ' | aStop ' + f(A.aStop) + ' brakeMax ' + f(A.brakeMax) +
      ' | LDGrun ' + f(S.LDGrun, 1) + ' TORun ' + f(S.TORun, 1) + ' | wing S ' + f(def.params.S || (spec.wings && spec.wings[0] && spec.wings[0].span * spec.wings[0].chord), 2));
  } catch (e) { console.log('  ' + label + ' threw: ' + e.message); }
}
for (const fl of files) {
  console.log('=== ' + fl);
  const j = JSON.parse(fs.readFileSync(path.join(ROOT, fl), 'utf8'));
  const raw = j.spec || j;
  line('raw', raw);
  try { line('loaded', LB.loadBuild(fl).spec); } catch (e) { console.log('  loaded threw: ' + e.message); }
}

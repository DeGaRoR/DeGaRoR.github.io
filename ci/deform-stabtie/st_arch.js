// st_arch.js - deform-stabtie (2) + (4): the Archaeopteryx (builds/archaeopteryx_2026-11-10.json as the side has it) - its stab tip ties 535/536/581/582:
// k, A, c, L, the mass billed to their end nodes (node masses of HTL/HTR and S6TL/BL/TR/BR), the def's mass and machineSheet's; then the certificate
// (genCertAttach: verdict / limit / ult), the ties' fu / fy0 / fc0 on the sim and cert Ft/Fc, and genFicheDestroy (verdict, breakAt, brokeAt, first break).
// node <dir>/st_arch.js [--nocert]   (from flyDiy/ of the side)
'use strict';
const path = require('path'), fs = require('fs'), T = path.join(process.cwd(), 'tools');
const C = require(path.join(T, 'flight_core.js')), LB = require(path.join(T, '_load_build.js')), f = (x, n = 3) => (x == null || !isFinite(x)) ? String(x) : (+x).toFixed(n);
const FILE = 'builds/archaeopteryx_2026-11-10.json', spec = LB.gameSpec(JSON.parse(fs.readFileSync(FILE, 'utf8')));
const def = C.buildGen(C.genMigrateSpec(spec)), tag = i => def.nodes[i].tag || '', TIES = [535, 536, 581, 582];
const S = def.spec || {}; console.log('card cage stTieK ' + (spec.cage && spec.cage.stTieK) + ', spec.tail.tieK ' + (S.tail && S.tail.tieK) + '; nodes ' + def.nodes.length + ', beams ' + def.beams.length);
const ends = new Set(); TIES.forEach(i => { ends.add(def.beams[i].a); ends.add(def.beams[i].b); });
TIES.forEach(i => { const b = def.beams[i]; console.log('  ' + i + ' ' + tag(b.a) + '-' + tag(b.b) + ': k ' + f(b.k, 1) + ' N/m, A ' + (b.A || 0).toExponential(4) + ' m2, c ' + f(b.c, 3) + ', L ' + f(b.L, 4) + ', ' + b.mat + ' ' + b.sec + ' ' + b.seam); });
console.log('  end-node masses: ' + [...ends].map(i => i + ' ' + tag(i) + ' ' + f(def.nodes[i].m, 5)).join(', ') + ' kg');
const mass = def.nodes.reduce((s, q) => s + q.m, 0), sh = C.machineSheet(def);
console.log('  def node mass ' + f(mass, 3) + ' kg; machineSheet mass ' + f(sh.mass, 3) + (sh.empty != null ? ', empty ' + f(sh.empty, 3) : '') + (sh.mEmpty != null ? ', mEmpty ' + f(sh.mEmpty, 3) : ''));
const res = { file: FILE, ties: TIES.map(i => ({ b: i, tags: tag(def.beams[i].a) + '-' + tag(def.beams[i].b), k: def.beams[i].k, A: def.beams[i].A, c: def.beams[i].c })), ends: [...ends].map(i => ({ n: i, tag: tag(i), m: def.nodes[i].m })), mass, sheetMass: sh.mass, nodeM: def.nodes.map(q => q.m) };
if (!process.argv.includes('--nocert')) {
  const d2 = Object.assign({}, def, { params: Object.assign({}, def.params, { damage: true }) });
  let t = Date.now(); C.genCertAttach(d2, { world: null }); t = (Date.now() - t) / 1000;
  const ce = d2.cert || {}; console.log('  certificate (' + f(t, 1) + ' s): verdict ' + JSON.stringify(ce.verdict) + ', limit ' + ce.limit + ', ult ' + ce.ult + (ce.unconv ? ', unconverged ' + JSON.stringify(ce.unconv).slice(0, 120) : ''));
  const sim = C.makeSim(d2, null);
  TIES.forEach(i => { const b = sim.beams[i]; console.log('    ' + i + ' ' + tag(def.beams[i].a) + '-' + tag(def.beams[i].b) + ': fu ' + f(b.fu / 1e3) + ' kN, fy0 ' + f(b.fy0 / 1e3) + ', fc0 ' + f(b.fc0 / 1e3) + ' kN; cert Ft ' + f(ce.Ft && ce.Ft[i] / 1e3) + ' Fc ' + f(ce.Fc && ce.Fc[i] / 1e3) + ' kN (by ' + (ce.byT && ce.names ? ce.names[ce.byT[i]] : '-') + ' / ' + (ce.byC && ce.names ? ce.names[ce.byC[i]] : '-') + ')'); });
  const D = C.genFicheDestroy(def, {});
  console.log('  genFicheDestroy: verdict "' + D.verdict + '", yieldAt ' + f(D.yieldAt, 2) + ', breakAt ' + f(D.breakAt, 2) + ', brokeAt ' + f(D.brokeAt, 2) + ', first ' + JSON.stringify(D.firstBreak) + (D.firstBreak && D.firstBreak.beam != null ? ' = ' + tag(def.beams[D.firstBreak.beam].a) + '-' + tag(def.beams[D.firstBreak.beam].b) : ''));
  Object.assign(res, { cert: { verdict: ce.verdict, limit: ce.limit, ult: ce.ult, unconv: ce.unconv || null }, tiesCap: TIES.map(i => ({ b: i, fu: sim.beams[i].fu, fy0: sim.beams[i].fy0, fc0: sim.beams[i].fc0, Ft: ce.Ft && ce.Ft[i], Fc: ce.Fc && ce.Fc[i] })), destroy: { verdict: D.verdict, yieldAt: D.yieldAt, breakAt: D.breakAt, brokeAt: D.brokeAt, firstBreak: D.firstBreak } });
}
console.log('RESULT ' + JSON.stringify(res));

// _plane_dump.js (scratch, * Planes 25 Dec): one card -> full JSON of what flies: the spec it is built from (validated /
// loadBuild AND the game's load door gameSpec), the def, the mass, the shakedown sheet, and the state at steps 1,10,60,300.
//   node tools/_plane_dump.js <build.json> <out.json>     (run from flyDiy; a process per card)
'use strict';
const path = require('path'), fs = require('fs');
const T = __dirname, C = require(path.join(T, 'flight_core.js')), LB = require(path.join(T, '_load_build.js'));
const safe = o => { const seen = new WeakSet(); return JSON.parse(JSON.stringify(o, (k, x) => {
  if (x && typeof x === 'object') { if (seen.has(x)) return '~'; seen.add(x); if (ArrayBuffer.isView(x)) return Array.from(x); }
  return typeof x === 'function' ? undefined : x; })); };
const [file, out] = process.argv.slice(2);
const v = Object.values(LB.VALIDATED).find(x => x.build === file);
const specV = v ? LB.loadValidated(Object.keys(LB.VALIDATED).find(k => LB.VALIDATED[k] === v)).spec : LB.loadBuild(file).spec;
let specG = null; try { if (typeof LB.gameSpec === 'function') specG = LB.gameSpec(JSON.parse(fs.readFileSync(path.join(T, '..', file), 'utf8'))); } catch (e) { specG = { error: String(e) }; }
const fly = spec => { const def = C.buildGen(C.genMigrateSpec(JSON.parse(JSON.stringify(spec))));
  const sh = C.genShakedown(def, { corners: false, slim: true });
  const sim = C.makeSim(def, C.makeWorld()); sim.reset(0); if (sim.stance) sim.stance();
  const steps = {}; for (let k = 1; k <= 300; k++) { sim.step(1 / 60); if ([1, 10, 60, 300].includes(k)) steps[k] = Array.from(sim.p, x => +x.toPrecision(15)); }
  return { def: safe(def), sh: safe(sh), steps, nodes: def.nodes.length }; };
const R = { file, validated: !!v, spec: safe(specV), flown: fly(specV) };
if (specG && !specG.error) { R.gameSpec = safe(specG); R.gameFlown = fly(specG); } else R.gameSpecError = specG && specG.error;
fs.writeFileSync(out, JSON.stringify(R));
console.log(file, 'ok', R.flown.nodes, 'nodes', specG ? (specG.error ? 'gameSpec ERROR' : 'gameSpec ok') : 'no gameSpec');

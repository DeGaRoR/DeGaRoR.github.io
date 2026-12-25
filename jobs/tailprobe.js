// tailprobe.js (* Livery, WS-626): the trimotor's 1-ulp stSpan/stChord/elevator.chord. stSpan = sqrt(R.Sh / rows.Sh)
// (_cage_design.js designTailSeed: R = resolveSpec(spec0).spec.tail, rows = _tail_headless tailRows).
// v2: no wrapping of anything (v1's global traps broke the cage layers' loading). It PATCHES the tree's own
// _cage_design.js - the job's disposable worktree, restored by the job's checkout - with ONE log line after
// `const rows = TH.tailRows(t);`, behind env TAILPROBE, then bakes the layout and prints every logged R, rows and the
// resolved spec's mass / CG / wing figures at full precision, as one JSON line.
//   node tailprobe.js <tree>/flyDiy [key]
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = process.argv[2], KEY = process.argv[3] || 'trimotor', T = path.join(ROOT, 'tools');
const F = path.join(T, '_cage_design.js');
const ANCHOR = '  const rows = TH.tailRows(t);\n';
let src = fs.readFileSync(F, 'utf8');
if (src.split(ANCHOR).length !== 2) { console.log(JSON.stringify({ err: 'anchor not found once in _cage_design.js' })); process.exit(2); }
const LINE = "  if (typeof process !== 'undefined' && process.env.TAILPROBE) { let Z = null; try { Z = RS(JSON.parse(JSON.stringify(spec0))).spec; } catch (e) {}\n" +
  "    process.stderr.write('TAILPROBE ' + JSON.stringify({ R: R, rows: rows, mass: Z && Z.mass, cg: Z && Z.cg, wing: Z && Z.wing, massTotal: Z && Z.massTotal, engines: Z && Z.engines }) + '\\n'); }\n";
if (!src.includes('process.env.TAILPROBE')) { src = src.replace(ANCHOR, () => ANCHOR + LINE); fs.writeFileSync(F, src); }
process.env.TAILPROBE = '1';
const got = [];
const w0 = process.stderr.write.bind(process.stderr);
process.stderr.write = (s, ...a) => { const t = String(s); if (t.startsWith('TAILPROBE ')) { try { got.push(JSON.parse(t.slice(10))); } catch (e) { got.push({ bad: t.slice(0, 200) }); } return true; } return w0(s, ...a); };
const EF = require(path.join(T, 'engconfig_fixtures.js'));
const b = EF.bake(KEY);
process.stderr.write = w0;
const c = (b.spec && b.spec.cage) || {};
console.log(JSON.stringify({ probes: got, n: got.length,
  out: { stSpan: c.stSpan, stChord: c.stChord, elevChord: b.spec && b.spec.controls && b.spec.controls.elevator && b.spec.controls.elevator.chord } }));

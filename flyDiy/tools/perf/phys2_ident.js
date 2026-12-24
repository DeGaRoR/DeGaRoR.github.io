#!/usr/bin/env node
// PHYS2 IDENTITY (Perf Lead 23 Dec): the same flights on two cores (and worker hosts), to the bit.
//   node tools/perf/phys2_ident.js <coreA.js> <hostA.js> [<coreB.js> <hostB.js>]   (B: this tree's tools/flight_core.js, src/viewer/sim_host.js)
// For the Cub, the LS4, the DC-3 and the Cessna on floats:
//   TRACE  tools/pilot_trace.js <build> --world jolene --quiet (its JSON summary, the wall clock taken out) on A and on B
//   HOST   tools/perf/phys2_prof.js --hash --nometa (the worker's host on the test field - the analytic world for the floats -
//          every frame's p, v and readouts into one FNV line) on A and on B
// Prints IDENT or DIFF per line, and "PHYS2 IDENT: ALL n SAME" / "PHYS2 IDENT: n DIFFER" last.
'use strict';
const path = require('path'), cp = require('child_process');
const T = path.join(__dirname, '..'), ROOT = path.join(T, '..');
const [cA, hA, cB0, hB0] = process.argv.slice(2);
const cB = cB0 || path.join(T, 'flight_core.js'), hB = hB0 || path.join(ROOT, 'src', 'viewer', 'sim_host.js');
const BUILDS = [['cub', 'builds/cub_2026-09-20_corrected.json', 'flat'], ['ls4', 'builds/candidates/ls4_2026-11.json', 'flat'],
  ['dc3', 'builds/candidates/dc3_2026-10.json', 'flat'], ['floats', 'bugReports/cessnaFloatsWOrks.json', 'none']];
const run = (args, env) => { try { return cp.execFileSync(process.execPath, args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 28, env: Object.assign({}, process.env, env || {}) }); }
  catch (e) { return 'ERROR ' + String(e.stdout || '') + String(e.stderr || e.message).slice(-600); } };
const last = s => s.trim().split('\n').pop();
let diff = 0, n = 0;
for (const [key, file, world] of BUILDS) {
  const tr = core => last(run([path.join(T, 'pilot_trace.js'), file, '--world', 'jolene', '--quiet', '--core', core])).replace(/"wall":[0-9.eE+-]+,?/, '');
  const a = tr(cA), b = tr(cB); n++;
  const same = a === b && !a.startsWith('ERROR');
  if (!same) diff++;
  console.log(`${same ? 'IDENT' : 'DIFF '} TRACE ${key.padEnd(6)} ${same ? a.length + ' chars' : '\n  A ' + a.slice(0, 400) + '\n  B ' + b.slice(0, 400)}`);
  const ho = (core, host) => (run([path.join(T, 'perf', 'phys2_prof.js'), '--build', file, '--world', world, '--secs', '120', '--warm', '0', '--hash', '--nometa', '--core', core, '--host', host]).match(/HASH .*/) || ['no hash'])[0];
  const x = ho(cA, hA), y = ho(cB, hB); n++;
  const s2 = x === y && x !== 'no hash';
  if (!s2) diff++;
  console.log(`${s2 ? 'IDENT' : 'DIFF '} HOST  ${key.padEnd(6)} A ${x} | B ${y}`);
}
console.log('PHYS2 IDENT: ' + (diff ? diff + ' DIFFER' : 'ALL ' + n + ' SAME'));
process.exit(diff ? 1 : 0);

// eye_lamp_run.js <flyDiy> [build...] : WS-157 - each build through the page's load door with eye_lamp_probe.js
'use strict';
const path = require('path');
const ROOT = path.resolve(process.argv[2] || '.');
process.env.FLYDIY_JOIN_PROBE = path.join(__dirname, 'eye_lamp_probe.js');
process.env.FLYDIY_HEADLESS_MS = '1';
process.chdir(ROOT);
const LB = require(path.join(ROOT, 'tools/_load_build.js'));
const list = process.argv.slice(3).length ? process.argv.slice(3) : ['builds/candidates/dc3_2026-10.json', 'v:metal', 'v:cub'];
for (const b of list) {
  let r;
  try { r = b.startsWith('v:') ? LB.loadValidated(b.slice(2)) : LB.loadBuild(b); }
  catch (e) { console.log(b, 'LOAD FAILED', String(e.message).slice(0, 200)); continue; }
  const p = r.probe;
  if (!p || !p.lamps) { console.log(b, 'NO PROBE', JSON.stringify(p).slice(0, 300)); continue; }
  console.log(`== ${b}  level ${JSON.stringify(p.level)}  sheet ${p.nMS} / eye ${p.nEye}`);
  for (const l of p.lamps) console.log('  ' + JSON.stringify(l));
}

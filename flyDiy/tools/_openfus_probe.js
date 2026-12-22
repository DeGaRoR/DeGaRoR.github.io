// WS-009 probe (WIP, not for landing): the round body's front rings against the reference section, on the five open-pit
// cards. Each reference row moved by a step; each named ring's width (max |x|), top and bottom (max / min y) shift printed.
//   node tools/_openfus_probe.js
const path = require('path'), fs = require('fs'), R = path.resolve(__dirname, '..'); process.chdir(R);
const BJ = require('./_bake_joined.js'), LB = require('./_load_build.js'); BJ.loadPanel(); const C2 = global.window.CAGE2;
const spec = rel => { const d = JSON.parse(fs.readFileSync(path.join(R, rel), 'utf8')); const s0 = d.spec || d; return LB.gameSpecFull({ v: s0.v, birth: 1, spec: s0 }).spec; };
const CARDS = ['builds/candidates/tigermoth_2026-10.json', 'builds/candidates/stearman_2026-10.json', 'builds/candidates/camel_2026-10.json',
  'builds/candidates/roadster_2026-11.json', 'builds/player/minimax_2026-12-04.json'];
const ringsOf = P => { const r = C2.cageResolve(C2.cageSpec(Object.assign({}, P))), out = {};
  for (const g of (r.rings || [])) { const lv = g.lv || {}; let w = 0, t = -9, b = 9;
    for (const k in lv) { const v = lv[k]; if (!v) continue; w = Math.max(w, Math.abs(v.x)); t = Math.max(t, v.y); b = Math.min(b, v.y); }
    out[g.name] = { z: g.z != null ? g.z : (lv.roof && lv.roof.z), w, t, b }; }
  return out; };
const STEPS = [['halfW', 0.08], ['roofHalfW', 0.06], ['roofY', 0.08], ['keelY', -0.08], ['waistY', 0.05]];
for (const c of CARDS) { const cage = C2.cageFromSpec(spec(c)); const r0 = ringsOf(cage), names = Object.keys(r0);
  console.log('\n== ' + path.basename(c) + '  rings nose->tail by z: ' + names.slice().sort((a, b) => r0[b].z - r0[a].z).join(' '));
  for (const [k, d] of STEPS) { const P = Object.assign({}, cage); P[k] = +P[k] + d; const r1 = ringsOf(P);
    const row = names.slice().sort((a, b) => r0[b].z - r0[a].z).filter(n => r1[n]).slice(0, 9)
      .map(n => n + ' ' + [r1[n].w - r0[n].w, r1[n].t - r0[n].t, r1[n].b - r0[n].b].map(x => (x >= 0 ? '+' : '') + x.toFixed(3)).join('/'));
    console.log('  ' + k + (d > 0 ? ' +' : ' ') + d + ' (dW/dTop/dBot): ' + row.join(' | ')); } }

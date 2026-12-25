// [CLOUD] DEFORM: Seaplanes' absurd-tension list (WS-642, A0 25 Dec) on this head - members with Ft > 1000 kN, no world and
// (a float build) the game's makeWorld() as bench_worker passes it
const path = require('path'), R = process.cwd(), C = require(path.join(R, 'tools/flight_core.js')), LB = require(path.join(R, 'tools/_load_build.js'));
for (const f of ['builds/boatlab/fourBare.json', 'builds/chinook_2026-09-21_corrected.json', 'builds/candidates/superpetrel_V4_2.json', 'builds/candidates/ls4_2026-11.json', 'builds/candidates/electric_trainer.json', 'builds/candidates/pc6_drafting_2026-11-11.json']) {
  try {
    const d = C.buildGen(JSON.parse(JSON.stringify(LB.loadBuild(path.join(R, f)).spec)));
    const one = w => { const c = C.genCertify(d, { world: w }); let n = 0, mx = 0; for (let i = 0; i < d.beams.length; i++) { if (c.Ft[i] > 1e6) n++; if (isFinite(c.Ft[i])) mx = Math.max(mx, c.Ft[i]); } return n + ' of ' + d.beams.length + ' over 1000 kN (max ' + (mx / 1000).toFixed(1) + ' kN)'; };
    const fl = !!(d.parts && d.parts.floats);
    console.log(f.padEnd(48), 'floats', fl, '| no world:', one(null), fl ? '| makeWorld: ' + one(C.makeWorld()) : '');
  } catch (e) { console.log(f, 'ERR', e.message); }
}

// WORKER-9 scratch (planes-skisbis-1): node dump.js <flyDiy dir> [--json <dir>]  - _skis_bytes.js's exact path for 3 builds,
// prints one JSON line each: def/sh/sim digests + the slim sheet's top-level scalars + the stance after 300 steps.
'use strict';
const path = require('path'), crypto = require('crypto'), fs = require('fs');
const FLY = path.resolve(process.argv[2]), T = path.join(FLY, 'tools'); process.chdir(FLY);
const JD = process.argv.includes('--json') ? process.argv[process.argv.indexOf('--json') + 1] : null;
const C = require(path.join(T, 'flight_core.js')), LB = require(path.join(T, '_load_build.js'));
const dig = s => crypto.createHash('sha1').update(s).digest('hex').slice(0, 12);
const safe = o => { const seen = new WeakSet(); return JSON.stringify(o, (k, x) => {
  if (x && typeof x === 'object') { if (seen.has(x)) return '~'; seen.add(x); if (ArrayBuffer.isView(x)) return Array.from(x); }
  return typeof x === 'function' ? undefined : x; }); };
const B = { cub: 'builds/cub_2026-09-20_corrected.json', jodel: 'builds/jodel_2026-09-20_corrected.json', carbon: 'builds/candidates/carbon_cub_ss.json', metal: 'tools/fixtures/test_copies/cessnaMetal (1).json', floats: 'bugReports/cessnaFloatsWOrks.json' };
for (const [k, file] of Object.entries(B)) {
  try {
    const v = Object.values(LB.VALIDATED).find(x => x.build === file);
    const spec = v ? LB.loadValidated(Object.keys(LB.VALIDATED).find(kk => LB.VALIDATED[kk] === v)).spec : LB.loadBuild(file).spec;
    const def = C.buildGen(C.genMigrateSpec(JSON.parse(JSON.stringify(spec))));
    const sh = C.genShakedown(def, { corners: false, slim: true });
    const sim = C.makeSim(def, C.makeWorld()); sim.reset(0); if (sim.stance) sim.stance();
    for (let i = 0; i < 300; i++) sim.step(1 / 60);
    const round = a => Array.from(a, x => +x.toPrecision(15));
    const sdef = safe(def), ssh = safe(sh);
    const shs = {}; for (const [kk, x] of Object.entries(sh || {})) if (typeof x === 'number' || typeof x === 'string' || typeof x === 'boolean') shs[kk] = typeof x === 'number' ? +x.toPrecision(6) : x;
    // stance: the mass-weighted CG height and the pitch from the body's nodes (p = flat xyz per node)
    let st = null;
    try { const p = sim.p, N = def.nodes; let m = 0, cy = 0, cx = 0; N.forEach((nd, i) => { const mm = nd.m || 0; m += mm; cx += mm * p[3 * i]; cy += mm * p[3 * i + 1]; });
      st = { cgX: +(cx / m).toFixed(4), cgY: +(cy / m).toFixed(4) };
      // the pitch: the mass-weighted best rotation in the x-y plane (x along, y up) from the def's rest nodes to the flown ones
      let m0 = 0, ax = 0, ay = 0; N.forEach((nd, i) => { const mm = nd.m || 0; m0 += mm; ax += mm * nd.p[0]; ay += mm * nd.p[1]; }); ax /= m0; ay /= m0;
      let sn = 0, cs = 0; N.forEach((nd, i) => { const mm = nd.m || 0, x0 = nd.p[0] - ax, y0 = nd.p[1] - ay, x1 = p[3 * i] - cx / m, y1 = p[3 * i + 1] - cy / m;
        sn += mm * (x0 * y1 - y0 * x1); cs += mm * (x0 * x1 + y0 * y1); });
      st.pitchDeg_xy = +(Math.atan2(sn, cs) * 180 / Math.PI).toFixed(3);
      for (const kk of ['pitch', 'theta', 'att']) if (sim[kk] != null && typeof sim[kk] === 'number') st[kk] = +sim[kk].toFixed(5);
      if (typeof sim.pitch === 'function') st.pitch = +sim.pitch().toFixed(5);
      if (sim.state && typeof sim.state === 'object') for (const kk of ['pitch', 'theta']) if (typeof sim.state[kk] === 'number') st[kk] = +sim.state[kk].toFixed(5);
    } catch (e) { st = { err: e.message }; }
    console.log(JSON.stringify({ k, def: dig(sdef), sh: dig(ssh), sim: dig(JSON.stringify(round(sim.p))), nodes: def.nodes.length, sheet: shs, stance: st }));
    if (JD) { fs.mkdirSync(JD, { recursive: true }); fs.writeFileSync(path.join(JD, k + '_def.json'), sdef); fs.writeFileSync(path.join(JD, k + '_sh.json'), ssh); }
  } catch (e) { console.log(JSON.stringify({ k, err: String(e.message).slice(0, 200) })); }
}

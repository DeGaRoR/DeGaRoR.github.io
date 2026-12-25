// DIAG (Deform 25 Dec, SKIS row 1): the no-ski builds' def as _skis_bytes digests it, written whole, plus its digests
const path = require('path'), fs = require('fs'), crypto = require('crypto');
const R = process.cwd(), C = require(path.join(R, 'tools/flight_core.js')), LB = require(path.join(R, 'tools/_load_build.js'));
const out = process.argv[2]; fs.mkdirSync(out, { recursive: true });
const dig = s => crypto.createHash('sha1').update(s).digest('hex').slice(0, 12);
const safe = o => { const seen = new WeakSet(); return JSON.stringify(o, (k, x) => {
  if (x && typeof x === 'object') { if (seen.has(x)) return '~'; seen.add(x); if (ArrayBuffer.isView(x)) return Array.from(x); }
  return typeof x === 'function' ? undefined : x; }); };
const FILES = ['builds/cub_2026-09-20_corrected.json', 'builds/jodel_2026-09-20_corrected.json', 'tools/fixtures/test_copies/cessnaMetal (1).json',
  'bugReports/cessnaFloatsWOrks.json', 'tools/fixtures/build_v7_ultralight_2026-09-05.json', 'tools/fixtures/test_copies/superpetrel_V4_1.json', 'builds/candidates/carbon_cub_ss.json'];
for (const file of FILES) {
  try {
    const v = Object.values(LB.VALIDATED).find(x => x.build === file);
    const spec = v ? LB.loadValidated(Object.keys(LB.VALIDATED).find(k => LB.VALIDATED[k] === v)).spec : LB.loadBuild(file).spec;
    const def = C.buildGen(C.genMigrateSpec(JSON.parse(JSON.stringify(spec))));
    const s = safe(def); fs.writeFileSync(path.join(out, path.basename(file) + '.def.json'), s);
    const sh = C.genShakedown(def, { corners: false, slim: true });
    const sim = C.makeSim(def, C.makeWorld()); sim.reset(0); if (sim.stance) sim.stance();
    for (let k = 0; k < 300; k++) sim.step(1 / 60);
    const round = a => Array.from(a, x => +x.toPrecision(15));
    console.log(path.basename(file).padEnd(40), 'def', dig(s), 'sheet', dig(safe(sh)), 'steps', dig(JSON.stringify(round(sim.p))), 'sized', !!(def.parts && def.parts.sizing && def.parts.sizing.applied));
  } catch (e) { console.log(path.basename(file).padEnd(40), 'ERR', e.message.slice(0, 150)); }
}

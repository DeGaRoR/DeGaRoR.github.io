// [CLOUD] DEFORM deform-podwhy podwhy.js (never a gate): GATE POD's "300 flown steps" (tools/_pod_bytes.js: makeSim on the analytic
// world, reset at HOME, 300 steps, FNV of p and v) for its six builds, on the core given - with the damage model as built (on by
// default, GEN_DAMAGE_DEFAULT) AND with params.damage false; per step the FNV, the yields, the first yield's member. A0 28 Dec:
// does MOUNT-2 (deform-mount-1) fly twinf differently, or only move its caps?   node podwhy.js <core.js> > out.json
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = process.cwd();   // flyDiy/
const C = require(path.resolve(process.argv[2]));
const BUILDS = { cub: ['builds/cub_2026-09-20_corrected.json'], jodel: ['builds/jodel_2026-09-20_corrected.json'], c172: ['builds/cessna172r_2026-11-08.json'],
  floats: ['bugReports/cessnaFloatsWOrks.json'], twinf: ['tools/fixtures/build_v7_ultralight_2026-09-05.json', 1], metal: ['builds/cessna172r_2026-11-08.json'] };
const fnv = (...arrs) => { let h = 0x811c9dc5; for (const a of arrs) { const b = new Uint8Array(a.buffer, a.byteOffset, a.byteLength); for (let i = 0; i < b.length; i++) h = Math.imul(h ^ b[i], 16777619) >>> 0; } return h.toString(16); };
const out = {};
for (const [k, [file, fl]] of Object.entries(BUILDS)) {
  let j = JSON.parse(fs.readFileSync(path.join(ROOT, file), 'utf8'));
  if (fl) { j.spec.gear.type = 'floats'; j.spec.cage = Object.assign({}, j.spec.cage, { gearFloats: 1 }); }
  const def = C.buildGen(C.genMigrateSpec(JSON.parse(JSON.stringify(j.spec || j))));
  const tag = i => (def.nodes[i] && def.nodes[i].tag) || i;
  const lump = def.parts && def.parts.dmg && def.parts.dmg.lump ? def.parts.dmg.lump.slice() : [];
  const fly = dmg => {
    const df = dmg === null ? def : Object.assign({}, def, { params: Object.assign({}, def.params, { damage: dmg }) });
    const sim = C.makeSim(df, C.makeWorld()); sim.reset(0);
    const H = [], Y = [];
    for (let i = 0; i < 300; i++) { sim.step(1 / 60); H.push(fnv(sim.p, sim.v)); const D = sim.damage ? sim.damage() : null; Y.push(D ? D.yields || 0 : 0); }
    const D = sim.damage ? sim.damage() : null, fy = D && D.firstYield;
    return { sim: H[299], H, Y, yields: D ? D.yields || 0 : 0, breaks: D ? D.breaks || 0 : 0, first: fy ? { m: tag(sim.beams[fy.beam].a) + '-' + tag(sim.beams[fy.beam].b), cls: fy.cls, t: +(+fy.t).toFixed(3), lumped: lump.indexOf(fy.beam) >= 0 } : null,
      yielded: D && sim.beams ? sim.beams.map((b, bi) => b.yielded ? tag(b.a) + '-' + tag(b.b) + (lump.indexOf(bi) >= 0 ? '*' : '') : null).filter(Boolean).slice(0, 20) : null };
  };
  out[k] = { nodes: def.nodes.length, beams: def.beams ? def.beams.length : null, lumpN: lump.length, lump: lump.map(bi => def.beams && def.beams[bi] ? tag(def.beams[bi].a) + '-' + tag(def.beams[bi].b) : bi).slice(0, 40), asBuilt: fly(null), dmgOff: fly(false) };
}
console.log(JSON.stringify(out));

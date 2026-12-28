// [CLOUD] DEFORM deform-stoldef stoldef.js (never a gate): GATE STOL's da62 and twinBush (the fixture's specs) on the core given - every
// beam of the def (STOL's fpDef reads def.beams) and its damage caps as the solver sets them (makeSim's sim.beams fy0 / fc0, damage as
// built), written whole for a leaf-by-leaf comparison. A0 / REDS 28 Dec: da62's base first yield MNTL-WB#274 is not lumped by MOUNT-2
// - is it a bearer member whose section MOUNT-2 scales (aMul), i.e. a strength change and nothing else?   node stoldef.js <core> <out>
'use strict';
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const C = require(path.resolve(process.argv[2]));
const FIX = JSON.parse(zlib.gunzipSync(fs.readFileSync('tools/fixtures/stol_baseline.json.gz')));
const out = {};
for (const k of ['da62', 'twinBush']) {
  const def = C.buildGen(JSON.parse(JSON.stringify(FIX.cards[k].spec)));
  const sim = C.makeSim(def, null); sim.reset(0);
  const tag = i => (def.nodes[i] && def.nodes[i].tag) || i;
  out[k] = { beams: def.beams.map((b, i) => Object.assign({ _m: tag(b.a) + '-' + tag(b.b) + '#' + i }, b)),
    caps: sim.beams.map((b, i) => ({ m: tag(b.a) + '-' + tag(b.b) + '#' + i, fy0: b.fy0, fc0: b.fc0, k: b.k, c: b.c, L0: b.L0 })),
    lump: def.parts && def.parts.dmg && def.parts.dmg.lump ? def.parts.dmg.lump.slice() : [], nodesSame: JSON.stringify(def.nodes).length, strips: JSON.stringify(def.strips).length };
}
fs.writeFileSync(process.argv[3], JSON.stringify(out));
console.log('ok');

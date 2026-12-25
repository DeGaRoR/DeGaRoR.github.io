#!/usr/bin/env node
// WS-553: GATE STOL's three build records re-taken for the dash's layout key (a one-off tool, kept for the record).
//
//   node tools/ws553_stol_rec.js          -> says what it would write, writes nothing
//   node tools/ws553_stol_rec.js --write  -> re-takes builds cub, jodel, metal's stored spec in fixtures/stol_baseline.json.gz
//
// WHY: WS-553 Part A moved the roster's cards to systems.layoutV 2 (the dash's v2 layout: where the instruments stand on
// the plate, nothing fitted, built or flown changes - A0, 23 Dec: "a layout-only release"; ws553_roster_v2.js --digest:
// buildGen the same with and without the key). Three of STOL section 1's validated builds read those card files (cub,
// jodel, metal), so the load door now writes the key and "joined here to master's spec" DIFFERS by it alone. The record
// says what the join writes, so it takes the key; def, flight, drawing and check are hashed from the record's own spec
// and are not re-taken here (the gate itself proves them unchanged on the new record).
//
// SAFE BY CONSTRUCTION: the build is loaded through the gate's own door and stripped by the gate's own steps (copied
// from _stol_check.js section 1, G2821); the new spec is written ONLY if it equals the old record to the bit once its
// systems.layoutV 2 is taken out. Any other difference refuses the whole write. The other builds (floats, twinFloats,
// rufus) must already be the record's (their cards carry no key); every card record is kept as it is.
'use strict';
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const T = __dirname;
const C = require(path.join(T, 'flight_core.js'));
const FP = require(path.join(T, '_stol_fp.js'));
const WRITE = process.argv.includes('--write');
const clone = o => JSON.parse(JSON.stringify(o));
const FILE = path.join(T, 'fixtures', 'stol_baseline.json.gz');
const FIX = JSON.parse(zlib.gunzipSync(fs.readFileSync(FILE)));
const LB = require(path.join(T, '_load_build.js'));
const BJ = require(path.join(T, '_bake_joined.js'));
BJ.loadPanel();
const MOVED = ['cub', 'jodel', 'metal'];

// the gate's section 1, the join and its strip (_stol_check.js: keep in step)
function joined(B) {
  const J = (B.load.validated ? LB.loadValidated(B.load.validated) : LB.loadBuild(B.load.file)).spec;
  for (const w of J.wings || []) if (w && w.stol === null) delete w.stol;
  for (const w of J.wings || []) if (w && w.tipShape === null) delete w.tipShape;
  if (J.tail) for (const k of ['ctl', 'stabUp', 'stabDn']) if (J.tail[k] === null) delete J.tail[k];
  const J2 = clone(J);
  for (const r of Object.keys(FP.STOL_ROW_DEFAULTS)) if (J2.cage) delete J2.cage[r];
  for (const r of Object.keys(FP.HULL_ROW_OFF)) if (J2.cage && J2.cage[r] === FP.HULL_ROW_OFF[r]) delete J2.cage[r];
  const NEU = C.GEN_CAGE_ROW_NEUTRAL || {};
  for (const r of Object.keys(NEU)) if (J2.cage && J2.cage[r] === NEU[r]) delete J2.cage[r];
  return J2;
}

let bad = 0;
const out = clone(FIX);
for (const [k, B] of Object.entries(FIX.builds)) {
  const J2 = joined(B), old = JSON.stringify(B.spec);
  if (!MOVED.includes(k)) {
    const same = JSON.stringify(J2) === old;
    console.log((same ? '  same ' : '  BAD  ') + k + ': not a moved card - the join is the record' + (same ? '' : ' - DIFFERS'));
    if (!same) bad++;
    continue;
  }
  const key = J2.systems && J2.systems.layoutV;
  const minus = clone(J2); if (minus.systems) delete minus.systems.layoutV;
  const ok = key === 2 && JSON.stringify(minus) === old && !(B.spec.systems && 'layoutV' in B.spec.systems);
  console.log((ok ? '  take ' : '  BAD  ') + k + ' (' + B.file + '): the join carries systems.layoutV ' + key +
    (ok ? ', and is the old record to the bit without it' : ' - NOT the old record plus the key alone'));
  if (!ok) { bad++; continue; }
  out.builds[k].spec = J2;
}
if (bad) { console.log('WS553 STOL REC: REFUSED (' + bad + ') - nothing written'); process.exit(1); }
if (WRITE) { fs.writeFileSync(FILE, zlib.gzipSync(Buffer.from(JSON.stringify(out)), { level: 9 })); console.log('WS553 STOL REC: WROTE ' + MOVED.join(', ')); }
else console.log('WS553 STOL REC: OK (dry run; --write to take ' + MOVED.join(', ') + ')');

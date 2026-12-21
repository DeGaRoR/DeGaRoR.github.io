'use strict';
// GATE WORKSHOP (WS-457, Perf Lead, 22 Dec 2026): THE WORKSHOP'S TEST FLIGHT HOLDS NOTHING OF THE FULL WORLD.
// The user, 22 Dec, on the Workshop's test flight: "the camera still 'sees' a hangar hitbox, and avoids that zone. That's also
// proof that a hangar 'ghost' remains loaded". The chase camera's one obstacle (app.js keepOutOfShed, through flShedBox) is
// worldShedBox(): HOME's hangar from the site table and the save, never from anything drawn - so the eye was clipped against an
// invisible box on the test field, and the reveal chose its side by it. This gate holds, without a browser:
//   1. worldShedBox (extracted from app.js, run on stubs): none where render_field.js draws the world (FIELD_VIEW.on), HOME's
//      box everywhere else, as before;
//   2. its callers all go through it (the roll-out's flShedBox, the reveal's eyes): no other reader of the site's hangar box
//      in the camera's code.
// usage: node tools/_workshop_check.js
const fs = require('fs'), path = require('path');
const app = fs.readFileSync(path.join(__dirname, '../src/viewer/app.js'), 'utf8');
let bad = 0;
const ok = (c, what, more) => { console.log((c ? '  ok   ' : '  FAIL ') + what + (more ? '  (' + more + ')' : '')); if (!c) bad++; };

// ---- 1. worldShedBox on stubs ----
{
  const m = /\n  function worldShedBox\(\) \{\n[\s\S]*?\n  \}\n/.exec(app);
  ok(!!m, '1. worldShedBox found in app.js');
  if (m) {
    const run = fieldOn => new Function('FIELD_VIEW', 'world', 'siteOf', 'siteHangarBox', 'playerShedDims', 'playerLoad', m[0] + '\nreturn worldShedBox();')(
      { on: w => fieldOn && !!(w && w.flat) }, { flat: fieldOn },
      () => ({ hangar: { x: 10, z: 20, HW: 9, HD: 12, EAVE: 5 } }), b => ({ x0: b.x - b.HW, x1: b.x + b.HW, z0: b.z - b.HD, z1: b.z + b.HD }),
      () => ({ HW: 9, HD: 12, EAVE: 5 }), () => ({}));
    const field = run(true), island = run(false);
    ok(field === null, '1a on the test field (render_field.js draws the world: no hangar) the camera has no shed box', JSON.stringify(field));
    ok(!!island && island.x0 === 1 && island.z1 === 32 && island.y1 === 7.6, '1b everywhere else HOME\'s hangar box as before (its ridge EAVE + 2.6)', JSON.stringify(island));
  }
}
// ---- 2. the callers ----
const readers = (app.match(/siteHangarBox\(/g) || []).length, calls = (app.match(/worldShedBox\(\)/g) || []).length;
ok(/flShedBox = worldShedBox\(\);/.test(app) && /keepOutOfShed/.test(app),
   '2a the roll-out sets the camera\'s box from worldShedBox (keepOutOfShed reads only that)');
ok(readers === 1, '2b worldShedBox is the camera code\'s one reader of the site\'s hangar box (siteHangarBox calls in app.js: ' + readers + ')', calls + ' callers');

console.log('GATE WORKSHOP: ' + (bad ? 'FAIL (' + bad + ')' : 'PASS'));
process.exit(bad ? 1 : 0);

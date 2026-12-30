#!/usr/bin/env node
// GATE GDPRE (Game, 30 Dec 2026, WS-859) - THE DIRT GRID IS MADE UNDER THE ROLL-OUT'S SCREEN, NOT IN THE FIRST STANDING PICTURE.
//
// The rows of SMOOTH-BRUTUS-5 (row 4): 0.55-0.73 s at the start of every flight, the plane standing. A home C172's CPU profile
// (30 Dec, picture 2978, 734 ms): 301 ms of it gdFrame -> gdBuild (gdGather's walk of every vertex of the model, 187 ms, and the
// voxels), made in ONE picture once the plane had stood 0.5 s. app.js gdPrebuild makes the same grid in the 'frames' step, after
// its two frames under the screen, and sends its two textures there; gdFrame then finds the grid made and its park clock spent.
// The page's own measure (the longest picture in the first 15 s after world up, the prebuilt grid against one built at
// gdFrame's moment, cell for cell) is a counted row of the after-flight (af_dump: 'gdpre' event, FLYDIY_GD), not this file's.
//
//   node tools/_gdpre_check.js          -> "GATE GDPRE: PASS|FAIL"
//   (every run also runs five broken copies of the source: each must be caught, a break that no longer applies is a FAIL)
//
// 1. gdPrebuild exists and does what gdFrame's build does to GDX: the key line (def !== GDX.key -> key, dispose, clocks 0, rain 0),
//    the park clocks spent (-1e9) BEFORE gdBuild, gdBuild itself, both textures through renderer.initTexture, a 'gdpre' event.
// 2. It refuses what gdFrame refuses: a grid already made, the garage, no model / sim / def, no cell size; and ?gdpre=0.
// 3. The 'frames' step's FLIGHT branch calls it after framesRendered(2) (the frames under the screen first), and only there:
//    not in the garage branches (the shed's warm draws), not anywhere before the frames.
// 4. gdFrame's own build is untouched (a plane changed in the world, a repair: the old moment).
'use strict';
const fs = require('fs'), path = require('path');
const SRC0 = fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'app.js'), 'utf8');
const run = SRC => { const out = []; let fails = 0; const ok = (c, s) => { if (!c) fails++; out.push((c ? 'PASS ' : 'FAIL ') + s); };
  const i = SRC.indexOf('function gdPrebuild('), j = i >= 0 ? SRC.indexOf('\n  }\n', i) : -1, F = i >= 0 && j > i ? SRC.slice(i, j) : '';
  ok(!!F, '1 gdPrebuild found in app.js');
  const at = s => F.indexOf(s);
  ok(at("if (def !== GDX.key) { GDX.key = def; gdDispose(); GDX.parkT = GDX.mudT = 0; GDX.rainW = 0; }") > 0, "1 the key line as gdFrame's");
  const spent = at('GDX.parkT = GDX.mudT = -1e9'), b = at('gdBuild()');
  ok(spent > 0 && b > spent, '1 the park clocks spent (-1e9) before gdBuild, as gdFrame');
  ok(/renderer\.initTexture\(GDX\.tMud\)/.test(F) && /renderer\.initTexture\(GDX\.tFw\)/.test(F), '1 both textures sent under the screen (initTexture)');
  ok(/FLIGHT_REC\.event\('gdpre'/.test(F), "1 a 'gdpre' event (the after-flight's row)");
  const guard = F.split('\n').find(l => /if \(GDX\.G \|\| inGarage/.test(l)) || '';
  ok(['GDX.G', 'inGarage', '!model', '!sim', '!def', 'gdCell() > 0'].every(k => guard.indexOf(k) >= 0), '2 refuses a made grid, the garage, no model / sim / def / cell');
  ok(/gdpre=0/.test(F), '2 ?gdpre=0: the old moment');
  // 3. the 'frames' step
  const fi = SRC.indexOf("{ id: 'frames', part: 'world'"), fj = fi >= 0 ? SRC.indexOf('\n    } },', fi) : -1, FR = fi >= 0 && fj > fi ? SRC.slice(fi, fj) : '';
  ok(!!FR, "3 the 'frames' step found");
  const lines = FR.split('\n'), calls = lines.filter(l => l.indexOf('gdPrebuild(') >= 0);
  ok(calls.length === 1, "3 gdPrebuild called once in 'frames' (" + calls.length + ')');
  const L = calls[0] || '';
  ok(/^\s*return shadowWarm\(\)\.then\(\(\) => \{ cloudsWarm\(\); holdRender = false; return framesRendered\(2\); \}\)\.then\(\(\) => \{ gdPrebuild\(\); \}\)/.test(L), '3 in the flight branch, after framesRendered(2)');
  ok(!/inGarage/.test(L.split('gdPrebuild')[0]), '3 not in a garage branch');
  ok((SRC.match(/gdPrebuild\(/g) || []).length === 2, '3 nowhere else (definition + one call)');
  // 4. gdFrame's build untouched
  ok(SRC.indexOf('if (GDX.parkT > 0.5 || GDX.mudT > 1.5) { GDX.parkT = GDX.mudT = -1e9; gdBuild(); }') > 0, "4 gdFrame's own build kept");
  return { out, fails }; };
// THE BREAKS run in EVERY run (REDS 30 Dec: a selftest run_gates never calls is CABINFOLD's blind spot): each must be caught, and a
// break that no longer applies to the source (s === SRC0) counts as a FAIL the day it dies
const selftest = () => {
  const breaks = [
    ['no initTexture', s => s.replace('renderer.initTexture(GDX.tFw)', 'void 0')],
    ['clocks after the build', s => s.replace('    GDX.parkT = GDX.mudT = -1e9;   // (gdFrame\'s own, at its build)\n', '')],
    ['called before the frames', s => s.replace('return framesRendered(2); }).then(() => { gdPrebuild(); });', 'gdPrebuild(); return framesRendered(2); });')],
    ['no garage refusal', s => s.replace('if (GDX.G || inGarage || ', 'if (GDX.G || ')],
    ['gdFrame build gone', s => s.replace('if (GDX.parkT > 0.5 || GDX.mudT > 1.5) { GDX.parkT = GDX.mudT = -1e9; gdBuild(); }', 'if (false) {}')],
  ];
  let bad = 0; for (const [n, f] of breaks) { const s = f(SRC0); const r = run(s); const caught = s !== SRC0 && r.fails > 0; if (!caught) bad++; console.log((caught ? 'PASS ' : 'FAIL ') + 'selftest: ' + n + (s === SRC0 ? ' (break did not apply)' : ' caught by ' + r.fails + ' check(s)')); }
  return bad; };
const r = run(SRC0); for (const l of r.out) console.log(l);
const bad = selftest();
console.log('GATE GDPRE: ' + (r.fails || bad ? 'FAIL' : 'PASS'));
process.exit(r.fails || bad ? 1 : 0);

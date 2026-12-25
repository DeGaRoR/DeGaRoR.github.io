// tailprobe.js (* Livery, WS-626): the trimotor's 1-ulp stSpan/stChord/elevator.chord. stSpan = sqrt(R.Sh / rows.Sh)
// (_cage_design.js designTailSeed: R = resolveSpec(spec0).spec.tail, rows = _tail_headless tailRows). This records, at full
// precision, every R (the resolved tail block) and every rows a designTailSeed call sees during engconfig_fixtures.js's bake
// of one layout, plus the resolved mass/CG/wing figures beside it, so two trees can be compared input by input.
//   node tailprobe.js <tree>/flyDiy [key]     (prints one JSON line)
'use strict';
const path = require('path');
const ROOT = process.argv[2], KEY = process.argv[3] || 'trimotor', T = path.join(ROOT, 'tools');
const FC = require(path.join(T, 'flight_core.js'));
const TH = require(path.join(T, '_tail_headless.js'));
const rec = { R: [], rows: [], other: [] };
const fromSeed = () => /designTailSeed/.test(new Error().stack);
const pick = s => s && { tail: s.tail, mass: s.mass, cg: s.cg, wing: s.wing && { S: s.wing.S, span: s.wing.span, mac: s.wing.mac, chord: s.wing.chord },
                         massTotal: s.massTotal, emptyMass: s.emptyMass, xcg: s.xcg };
const wrapRS = (o, name) => { const f = o && o[name]; if (typeof f !== 'function' || f.__tp) return;
  const w = function () { const r = f.apply(this, arguments); try { if (fromSeed()) rec.R.push(pick(r && r.spec)); } catch (e) {} return r; };
  w.__tp = 1; o[name] = w; };
wrapRS(FC, 'resolveSpec'); wrapRS(globalThis, 'resolveSpec');
// (a global set LATER by the headless scene - resolveSpec, or a TAIL_HEADLESS other than the module above - is wrapped on
// assignment, on globalThis and on a window object if one appears)
const trap = (obj, name, wrapFn) => { let v = obj[name];
  try { Object.defineProperty(obj, name, { configurable: true, enumerable: true, get: () => v, set: x => { v = x; try { wrapFn(x); } catch (e) {} } }); } catch (e) {} };
const wrapTH = G => { if (!G || G === TH || typeof G.tailRows !== 'function' || G.tailRows.__tp) return; const f = G.tailRows;
  G.tailRows = function () { const r = f.apply(this, arguments); try { if (fromSeed()) rec.rows.push(r); } catch (e) {} return r; }; G.tailRows.__tp = 1; };
const trapAll = obj => { trap(obj, 'resolveSpec', () => wrapRS(obj, 'resolveSpec')); trap(obj, 'TAIL_HEADLESS', x => wrapTH(x)); };
trapAll(globalThis);
trap(globalThis, 'window', w => { if (w && w !== globalThis) trapAll(w); });
{ const f = TH.tailRows; TH.tailRows = function () { const r = f.apply(this, arguments); try { if (fromSeed()) rec.rows.push(r); } catch (e) {} return r; }; }
if (globalThis.TAIL_HEADLESS && globalThis.TAIL_HEADLESS !== TH) { const G = globalThis.TAIL_HEADLESS, f = G.tailRows;
  G.tailRows = function () { const r = f.apply(this, arguments); try { if (fromSeed()) rec.rows.push(r); } catch (e) {} return r; }; }
const EF = require(path.join(T, 'engconfig_fixtures.js'));
const b = EF.bake(KEY);
rec.out = { stSpan: b.spec && b.spec.cage && b.spec.cage.stSpan, stChord: b.spec && b.spec.cage && b.spec.cage.stChord,
            elevChord: b.spec && b.spec.controls && b.spec.controls.elevator && b.spec.controls.elevator.chord };
rec.n = { R: rec.R.length, rows: rec.rows.length };
console.log(JSON.stringify(rec));

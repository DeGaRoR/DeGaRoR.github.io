#!/usr/bin/env node
//   node tools/_livery_reach_check.js   -> "GATE LIVERYREACH: PASS|FAIL"
//
// GATE LIVERYREACH (G1320, the user: "changing the aircraft's global colour
// leaves the Cub's rudder in its old colour").
//
// The bench's `base colour` pick runs AEROSKIN's aeroBaseReach over the
// build's tint map. For every stock build (the Cub, the Jodel, the Cessna)
// and every section the spec can paint — the cage's exterior sections, every
// AERO_SEC layer section, every section the spec's finish names — this
// resolves the colour each section WEARS before and after a pick, the way
// the layers resolve it (aeroSecResolve for a layer, the override for a cage
// section), and requires:
//   rule 1  a section that wore the old base wears the new one — an
//           override equal to it, or no override anywhere up a chain that
//           ends at the body (a strut wearing the fuselage's paint);
//   rule 2  a layer section OUTSIDE the airframe's livery family (the
//           propeller, the spinner, the engine: its chain never reaches the
//           body) whose override gave it a colour of its own keeps it;
//   rule 3  (G2750, the user: "changing the global paint again should just
//           plain repaint the aircraft") every exterior CAGE section (skin,
//           rail bands, frame bands), every part that wears the body and (the
//           user: "include wings and tail too") every layer section whose
//           chain reaches the body - the wings, the tail, the booms, the
//           floats - takes the new base WHATEVER it wore: a hand colour, the
//           stock Cub's black waist stripe on a bubble's sill band.
// NEGATIVE-VERIFIED: the pre-G1320 reach (the layer step dropped) must FAIL
// rule 1 on the Cub's rudder, or the check proves nothing.
'use strict';
const path = require('path');
const ROOT = path.join(__dirname, '..');
global.window = {};
require(path.join(__dirname, '_cage_page5.js'));
const A = require(path.join(ROOT, 'src', 'viewer', 'aeroskin.js'));

let fails = 0, passes = 0;
const ok = (c, msg) => { if (c) passes++; else { fails++; console.log('FAIL ' + msg); } };
const hex = v => v == null ? 'none' : '#' + (v >>> 0).toString(16).padStart(6, '0');
const EQ = (a, b) => (a >>> 0) === (b >>> 0);

// the pre-G1320 reach, kept here only to prove the check bites
function oldReach(map, prev, next, neutral, eq, names) {
  const same = (a, b) => a == null ? b == null : (b != null && eq(a, b));
  const following = k => map[k] == null || same(map[k], prev);
  const put = k => { if (!following(k)) return;
    if (next == null || (neutral != null && eq(next, neutral))) delete map[k]; else map[k] = next; };
  for (const nm of names) if (['skin', 'rail', 'pillar'].includes(A.AERO_ROLE[nm])) put(nm);
  put('body');
  for (const k in A.AERO_SEC)
    if ((A.AERO_SEC[k].wears === 'parent' || A.AERO_SEC[k].finFollows) && map[k] != null && same(map[k], prev))
      delete map[k];
  return map;
}

const CAGE = Object.keys(A.AERO_ROLE).filter(k => ['skin', 'rail', 'pillar'].includes(A.AERO_ROLE[k]));
function chainOf(sec) {
  // a row that keeps its own colour (G451's tintOwn: the float's deck)
  // walks its own name only, as the resolver does
  if (A.AERO_SEC[sec] && A.AERO_SEC[sec].tintOwn) return [sec];
  const ch = [];
  for (let s = sec; s != null && ch.length < 9; s = A.AERO_SEC[s] ? A.AERO_SEC[s].parent : null) ch.push(s);
  return ch;
}
const overridden = (map, sec) => chainOf(sec).some(s => map[s] != null);
function wears(map, sec, cons) {
  if (A.AERO_SEC[sec]) return A.aeroSecResolve(sec, { tint: map }, { cons }).tint;
  return map[sec] != null ? map[sec] : null;
}
// one pick on one build; returns the list of rule breaks
function pick(spec, reach, NEW, cons) {
  const secs = (spec.finish && spec.finish.sections) || {};
  const map = {};
  for (const k in secs) if (secs[k] && secs[k].tint != null) map[k] = secs[k].tint;
  const prev = map.body != null ? map.body : A.AERO_FINISH[A.aeroFinishFor('body', cons)].base;
  const all = Array.from(new Set([].concat(CAGE, Object.keys(A.AERO_SEC), Object.keys(secs))));
  const before = {}, own = {}, follows = {};
  for (const s of all) {
    before[s] = wears(map, s, cons);
    own[s] = overridden(map, s);
    const row = A.AERO_SEC[s];
    const plain = CAGE.includes(s) || !!(row && (row.wears === 'parent' || row.finFollows)) || chainOf(s).slice(1).includes('body');   // rule 3
    follows[s] = plain || (own[s] ? (before[s] != null && EQ(before[s], prev))
                                  : chainOf(s).includes('body'));
  }
  reach(map, prev, NEW, null, EQ, CAGE);
  map.body = NEW;
  const bad = [];
  for (const s of all) {
    const b = before[s], a = wears(map, s, cons);
    if (follows[s] && !(a != null && EQ(a, NEW)))
      bad.push(s + ' wore the base ' + hex(prev) + ', still ' + hex(a) + ' (rule 1)');
    else if (own[s] && !follows[s] && !(a != null && EQ(a, b)))
      bad.push(s + ' wore its own ' + hex(b) + ', now ' + hex(a) + ' (rule 2)');
  }
  return { bad, n: all.length, prev };
}

const B = window.CAGE_PAGE.builds;
// the construction each stock build is drawn in (its finish bottom-out)
const STOCK = { cub: ['piper cub', 'tubeFabric'], jodel: ['jodel D112', 'wood'],
                cessna: ['cessna 172', 'alloy'] };
const NEW = 0x2255cc;
for (const [tag, [key0, cons]] of Object.entries(STOCK)) {
  const key = Object.keys(B).find(k => k.toLowerCase() === key0.toLowerCase());
  ok(!!key, tag + ': stock build "' + key0 + '" found');
  if (!key) continue;
  const r = pick(B[key], A.aeroBaseReach, NEW, cons);
  for (const m of r.bad) ok(false, tag + ': ' + m);
  if (!r.bad.length) passes++;
  console.log(tag + ': base ' + hex(r.prev) + ' -> ' + hex(NEW) + ' over ' + r.n +
              ' sections: ' + (r.bad.length ? r.bad.length + ' wrong' : 'every section right'));
}
// rule 3 on the user's own case: the Mosquito's sill band (waistband 0x262626, inherited from the Cub) and a band set
// by hand both take the new paint; the wing's own colour, set by hand, holds
{
  const M = require(path.join(__dirname, 'fixtures', 'test_copies', 'mosquito_3.json'));
  const spec = JSON.parse(JSON.stringify(M.spec));
  spec.finish.sections.floorLoop = { tint: 0xaa0000 };       // a band painted by hand
  spec.finish.sections.wingSkin = { tint: 0x00aa00 };        // the wing, its own colour by hand
  const map = {}; for (const k in spec.finish.sections) if (spec.finish.sections[k].tint != null) map[k] = spec.finish.sections[k].tint;
  A.aeroBaseReach(map, map.body, NEW, null, EQ, CAGE); map.body = NEW;
  ok(EQ(map.waistband, NEW), 'rule 3: the Mosquito sill band (waistband ' + hex(0x262626) + ') takes the global paint, got ' + hex(map.waistband));
  ok(EQ(map.floorLoop, NEW), 'rule 3: a band set by hand takes the global paint, got ' + hex(map.floorLoop));
  const wing = A.aeroSecResolve('wingSkin', { tint: map }, { cons: 'carbon' }).tint, rud = A.aeroSecResolve('finRud', { tint: map }, { cons: 'carbon' }).tint;
  ok(wing != null && EQ(wing, NEW), 'rule 3: the wing set by hand wears the global paint, got ' + hex(wing));
  ok(rud != null && EQ(rud, NEW), 'rule 3: the rudder wears the global paint, got ' + hex(rud));
  ok(EQ(map.spinner, 0x383838), 'rule 2: the spinner (not the airframe paint) keeps its own colour, got ' + hex(map.spinner));
  console.log('mosquito: waistband ' + hex(0x262626) + ' -> ' + hex(map.waistband) + ', hand band -> ' + hex(map.floorLoop) + ', hand wing -> ' + hex(wing) + ', rudder -> ' + hex(rud) + ', spinner ' + hex(map.spinner));
}
// G3549 (the user, 27 Oct: "the global livery does not reach the second wing"), the MAP half: a biplane's second
// plane (wingSkin2 and its tips, ailerons, flaps), its own colours set by hand, wears the global paint after a pick
{
  const map = { body: 0xcc2222, wingSkin2: 0x00aa00, wingTip2: 0x111111, wingAil2: 0xcc2222 };
  A.aeroBaseReach(map, map.body, NEW, null, EQ, CAGE); map.body = NEW;
  for (const k of ['wingSkin2', 'wingTip2', 'wingAil2', 'wingFlap2']) {
    const t = A.aeroSecResolve(k, { tint: map }, { cons: 'fabric' }).tint;
    ok(t != null && EQ(t, NEW), 'G3549: the second plane\'s ' + k + ' wears the global paint, got ' + hex(t));
  }
}
// WS-638 (25 Dec, the Twin Otter v2's card: pillarFront kept an old tint and no roughness): the garage passes the MESH's material
// names, and a section this build does not draw today (pillarFront, the nose aperture's band, with no nose engine) takes the pick
// all the same - colour and roughness - so it never comes back in an old paint with the next nose
{
  const drawn = CAGE.filter(k => k !== 'pillarFront');
  const map = { body: 0xcc2222, pillarFront: 0xf4f0ea, pillarCabin: 0xcc2222 };
  A.aeroBaseReach(map, map.body, NEW, null, EQ, drawn); map.body = NEW;
  ok(EQ(map.pillarFront, NEW) && EQ(map.pillarCabin, NEW), 'WS-638: a cage section the build does not draw (pillarFront) takes the pick too, got ' + hex(map.pillarFront));
  const rough = { body: 1.2, pillarFront: undefined };
  A.aeroBaseReach(rough, 1.2, 1.75, 1, (x, y) => Math.abs(x - y) < 1e-6, drawn);
  ok(rough.pillarFront === 1.75, 'WS-638: ...and the base roughness, got ' + rough.pillarFront);
}
// ...and the REPAINT half, the user's bug: the second plane wears a COPY of the pooled material (_cage_wing.js
// wingMat, aeroPlane 2); the garage's repaint swaps only the materials the requests handed out (_cage_ui.js), so
// the copy kept the old paint. aeroPlaneRepaint (a PAGE.repaint hook) hands it the copy of the replacement.
{
  class FM { constructor(id) { this.id = id; this.userData = {}; }
             clone() { const c = new FM(this.id + "'"); c.userData = Object.assign({}, this.userData); return c; }
             copy(s) { this.id = s.id + "'"; return this; } }     // G3872: aeroDupe copies the way three does (new + copy)
  const old = new FM('wing'), nu = new FM('wing-new'), other = new FM('cowl');
  const copy = A.aeroPlaneClone(old, 2);
  ok(copy !== old && copy.userData.aeroPlane === 2 && !old.userData.aeroPlane,
     'G3549: the second plane\'s copy is its own object, tagged aeroPlane 2, the source untouched');
  const w1 = { isMesh: true, material: old }, w2a = { isMesh: true, material: copy }, w2b = { isMesh: true, material: copy };
  const und = new FM('understudy'); und.userData.cageUniOf = copy;         // the game's understudy of the copy
  const w2u = { isMesh: true, material: und }, cw = { isMesh: true, material: other };
  const meshes = [w1, w2a, w2b, w2u, cw], scene = { traverse: f => meshes.forEach(f) };
  const swap = new Map([[old, nu]]);
  // _cage_ui.js repaint's own pass: a mesh on a swapped material takes its replacement
  for (const o of meshes) if (swap.has(o.material)) o.material = swap.get(o.material);
  ok(w1.material === nu, 'G3549: the first wing takes the repaint');
  ok(w2a.material === copy, 'G3549 NEGATIVE: the swap alone leaves the second wing on its old copy (the bug)');
  const n = A.aeroPlaneRepaint(swap, scene);
  const c2 = w2a.material;
  ok(n === 3 && c2 !== copy && c2 !== nu && c2.id === "wing-new'" && c2.userData.aeroPlane === 2,
     'G3549: the hook hands the second wing a copy of the replacement, aeroPlane 2 (moved ' + n + ', wears ' + c2.id + ')');
  ok(w2b.material === c2 && w2u.material === c2, 'G3549: every mesh on the old copy (and its understudy) takes ONE new copy');
  ok(cw.material === other, 'G3549: a mesh on a material the swap did not move is untouched');
  const nu2 = new FM('wing-newer');
  w1.material = nu2;
  A.aeroPlaneRepaint(new Map([[nu, nu2]]), scene);
  ok(w2a.material.id === "wing-newer'" && w2a.material.userData.aeroPlane === 2, 'G3549: the next repaint follows again');
  const WS = require('fs').readFileSync(path.join(__dirname, '_cage_wing.js'), 'utf8');
  ok(/A\.aeroPlaneClone\(m, 2\)/.test(WS) && /\(PAGE\.repaint = PAGE\.repaint \|\| \[\]\)\.push\(\(swap, scene\) => \{[^}]*aeroPlaneRepaint\(swap, scene\)/.test(WS),
     'G3549: the wing layer dresses its second plane with aeroPlaneClone and hooks aeroPlaneRepaint on the repaint');
  console.log('second plane: map + repaint (' + n + ' meshes moved, the swap alone left the copy)');
}
// the negative: the old reach leaves the Cub's rudder behind
{
  const key = Object.keys(B).find(k => k.toLowerCase() === 'piper cub');
  const r = key ? pick(B[key], oldReach, NEW, 'tubeFabric') : { bad: [] };
  ok(r.bad.some(m => m.startsWith('finRud ')),
     'NEGATIVE: the pre-G1320 reach must leave the Cub\'s rudder in the old colour (got: ' +
     (r.bad.join('; ') || 'nothing') + ')');
}

console.log('LIVERYREACH: ' + passes + ' pass, ' + fails + ' fail');
console.log('GATE LIVERYREACH: ' + (fails ? 'FAIL' : 'PASS'));
process.exit(fails ? 1 : 0);

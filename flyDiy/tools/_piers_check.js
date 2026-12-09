#!/usr/bin/env node
// GATE PIERS (WS-190, the user 6 Dec: the float piers "pro level of modeling, use existing materials only, pro 3d models,
// shading, materials and weathering"; every placed pier keeps its spot and its docking role).
// The marine kit (tools/_marine_gen.js) builds the trestle piers and the floats with its PRO KIT. This gate holds, headless:
//   1 WHAT DOCKS NEVER MOVES  per preset and per Jolene placement with its own P: plan() (L, w, the footprint), the deck's
//                             top (deckY, floorY), the head / root / tip, the float's x0 / x1 / width / slips are the
//                             pre-WS-190 builders' (PINS, read off master 953b88f07 on a sloping bed, water at 0.5); the
//                             gangway's two ends (stats.gang) are the old builder's own expression; the deck bag's top
//                             is deckY (never above it, at most 4 mm under it: the boards' own unevenness)
//   2 THE COST                the same bags (so the same draws a pier); lod 0 within its cap; lod 1 (the far pier) never
//                             more than the old pier; the island's totals (lod 0 / lod 1 / before) printed
//   3 THE REST AS IT WAS      the wharves (not piers) build as before to the triangle; P.pro = 0 gives a pier its old build
//   4 CLEAN                   no NaN, every bag's indices in range; the finish dresses the piers' bags with the library's
//                             sets (PRO_LOOK: rough, darkwood, galv, concretec) and leaves a wharf flat
// On master: 1 passes (it is master's own numbers), 2 FAILS (no lod 1 lighter than lod 0), 3 FAILS (no P.pro), 4 FAILS (no PRO_LOOK).
//   node tools/_piers_check.js
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const T = __dirname;
let bad = 0;
const check = (ok, label, note) => { console.log((ok ? '  ok   ' : '  FAIL ') + label + (note != null ? '  (' + note + ')' : '')); if (!ok) bad++; return ok; };
const PINS = {"preset trestle pier":{"preset":"trestle pier","P":{},
  "L":70,"w":6,"foot":[[-35,-3],[35,-3],[35,3],[-35,3]],"dock":{"deckY":3.3,"floorY":3.3,"head":[23,35,-3,3],"root":[-35,3.3,0],"tip":[35,3.3,0]},
  "tris0":4100,"bags":["deck","pile","beam","steel","glass"]},
  "preset trestle pier, long":{"preset":"trestle pier, long","P":{},
  "L":130,"w":8,"foot":[[-65,-4],[65,-4],[65,4],[-65,4]],"dock":{"deckY":3.5,"floorY":3.5,"head":[49,65,-4,4],"root":[-65,3.5,0],"tip":[65,3.5,0]},
  "tris0":6264,"bags":["deck","pile","beam","steel","glass"]},
  "preset seaplane float":{"preset":"seaplane float","P":{},
  "L":40,"w":27.2,"foot":[[-20,-13.6],[20,-13.6],[20,13.6],[-20,13.6]],"dock":{"deckY":0.92,"floorY":0.92,"x0":-13,"x1":13,"fw":3.2,"slips":2},
  "tris0":3396,"bags":["deck","pile","beam","steel","body","glass"]},
  "preset landing float":{"preset":"landing float","P":{},
  "L":34,"w":2.6,"foot":[[-17,-1.3],[17,-1.3],[17,1.3],[-17,1.3]],"dock":{"deckY":0.92,"floorY":0.92,"x0":-10,"x1":10,"fw":2.6,"slips":0},
  "tris0":1268,"bags":["deck","pile","beam","steel","body","glass"]},
  "preset boat harbour floats":{"preset":"boat harbour floats","P":{},
  "L":76,"w":22.6,"foot":[[-38,-11.3],[38,-11.3],[38,11.3],[-38,11.3]],"dock":{"deckY":0.92,"floorY":0.92,"x0":-30,"x1":30,"fw":2.6,"slips":8},
  "tris0":8536,"bags":["deck","pile","beam","steel","body","glass"]},
  "mk_mp_west trestle pier, long":{"preset":"trestle pier, long","P":{"L":71.7,"w":3.6,"head":1,"headL":20,"headW":13,"deck":3.4},
  "L":71.7,"w":13,"foot":[[-35.85,-6.5],[35.85,-6.5],[35.85,6.5],[-35.85,6.5]],"dock":{"deckY":3.9,"floorY":3.9,"head":[15.85,35.85,-6.5,6.5],"root":[-35.85,3.9,0],"tip":[35.85,3.9,0]},
  "tris0":4728,"bags":["deck","pile","beam","steel","glass"]},
  "mk_mp_air trestle pier":{"preset":"trestle pier","P":{"L":87.4,"w":2.6,"head":0,"deck":2.6,"lampSpc":22},
  "L":87.4,"w":2.6,"foot":[[-43.7,-1.3],[43.7,-1.3],[43.7,1.3],[-43.7,1.3]],"dock":{"deckY":3.1,"floorY":3.1,"root":[-43.7,3.1,0],"tip":[43.7,3.1,0]},
  "tris0":3800,"bags":["deck","pile","beam","steel","glass"]},
  "mk_mf_air seaplane float":{"preset":"seaplane float","P":{"gangway":0,"fingers":2,"fingerL":13,"floatL":26},
  "L":26,"w":29.2,"foot":[[-13,-14.6],[13,-14.6],[13,14.6],[-13,14.6]],"dock":{"deckY":0.92,"floorY":0.92,"x0":-13,"x1":13,"fw":3.2,"slips":2},
  "tris0":2768,"bags":["deck","pile","beam","steel","body","glass"]},
  "mk_mf_harb_a boat harbour floats":{"preset":"boat harbour floats","P":{"floatL":110,"fingers":12,"fingerL":13,"pitch":8.5,"gangL":18},
  "L":128,"w":28.6,"foot":[[-64,-14.3],[64,-14.3],[64,14.3],[-64,14.3]],"dock":{"deckY":0.92,"floorY":0.92,"x0":-55,"x1":55,"fw":2.6,"slips":12},
  "tris0":14812,"bags":["deck","pile","beam","steel","body","glass"]},
  "mk_mf_harb_b boat harbour floats":{"preset":"boat harbour floats","P":{"floatL":80,"fingers":9,"fingerL":12,"pitch":8.5,"gangway":0},
  "L":80,"w":26.6,"foot":[[-40,-13.3],[40,-13.3],[40,13.3],[-40,13.3]],"dock":{"deckY":0.92,"floorY":0.92,"x0":-40,"x1":40,"fw":2.6,"slips":9},
  "tris0":9856,"bags":["deck","pile","beam","steel","body","glass"]},
  "mk_mf_small boat harbour floats":{"preset":"boat harbour floats","P":{"floatL":56,"fingers":6,"fingerL":9,"pitch":8,"gangL":12},
  "L":68,"w":20.6,"foot":[[-34,-10.3],[34,-10.3],[34,10.3],[-34,10.3]],"dock":{"deckY":0.92,"floorY":0.92,"x0":-28,"x1":28,"fw":2.6,"slips":6},
  "tris0":6040,"bags":["deck","pile","beam","steel","body","glass"]},
  "mk_mp_bayside trestle pier":{"preset":"trestle pier","P":{"L":55,"w":3.2,"head":1,"headL":14,"headW":8},
  "L":55,"w":8,"foot":[[-27.5,-4],[27.5,-4],[27.5,4],[-27.5,4]],"dock":{"deckY":3.3,"floorY":3.3,"head":[13.5,27.5,-4,4],"root":[-27.5,3.3,0],"tip":[27.5,3.3,0]},
  "tris0":3720,"bags":["deck","pile","beam","steel","glass"]}};
const WHARF = { 'wharf deck': 5692, 'wharf deck, small': 2960 };   // master's tris (same bed, same water)
// lod 0 caps (the pro build's tris + ~5-10 %: a rise past them is a cost to name, not to wave through). 8 Dec, NAMED: the
// user's 7 Dec contact buoys, fenders and concrete guide piles (round buoy fenders, float buoys on their lines) - the
// placed harb_a 62116, the seaplane float 15734, the island 461476 near / 29428 far (104976 before WS-190); the caps
// were 16000 / 25000 / 11000 / 6400 / 46000, and a boat harbour's cap is its biggest PLACED float's (harb_a), not the preset's
const CAP0 = { 'trestle pier': 17000, 'trestle pier, long': 27000, 'seaplane float': 16500, 'landing float': 9700, 'boat harbour floats': 65000 };

// ---- the kit, headless, with a stub THREE for the finish ------------------------------------------------------------
function makeTHREE() {
  function Col(c) { this.hex = c; }
  Col.prototype.setHex = function (h) { this.hex = h; }; Col.prototype.setScalar = function () {};
  function Mat(o) { Object.assign(this, { isMat: 1, userData: {} }, o || {}); this.color = new Col((o && o.color) || 0); this.normalScale = { set() {} }; }
  class Vec2 { constructor(x, y) { this.x = x; this.y = y; } set(x, y) { this.x = x; this.y = y; } }
  class Texture { constructor(img) { this.image = img; this.repeat = new Vec2(1, 1); } }
  return { Texture, Vector2: Vec2, Color: Col, MeshStandardMaterial: Mat, MeshLambertMaterial: Mat, MeshBasicMaterial: Mat, DoubleSide: 2, FrontSide: 0, RepeatWrapping: 1000, SRGBColorSpace: 'srgb' };
}
const ctx = { console, Math, JSON, Float32Array, Object, Array, Set, Map, Number, String, isFinite, parseInt, parseFloat };
ctx.window = ctx; ctx.globalThis = ctx; ctx.THREE = makeTHREE();
// the library's sets, as stubs: each map a 1x1 flat (the shape house_tex.js hands out for a flat map)
const SETS = {}; for (const k of ['rough', 'darkwood', 'galv', 'concretec', 'concrete', 'deckwood']) SETS[k] = { name: k, tile: 2, metal: k === 'galv' ? 0.85 : 0, diff: [128, 128, 128], nor: [128, 128, 255], rough: [200, 200, 200], paint: null };
ctx.HOUSE_TEX_SETS = SETS; ctx.TEX_FLAT = () => ({ flat: 1 });
vm.createContext(ctx);
for (const f of ['_house_kit.js', '_house_gen.js', '../src/viewer/sign_tex.js', '_marine_gen.js']) vm.runInContext(fs.readFileSync(path.join(T, f), 'utf8'), ctx, { filename: f });
const M = ctx.MARINE_GEN;
const r3 = v => +(+v).toFixed(3);
const g = (lx, lz) => -6 + 0.08 * lx;
const mk = (preset, ov, extra) => Object.assign({}, M.DEF, M.PRESETS[preset], ov, { waterY: 0.5, ground: g }, extra || {});
// the walking deck only: a float's gangway treads (in the deck bag too) climb ashore from x0 and are held by stats.gang
const deckTop = (b, xMin) => { const p = b.bags.deck.data().pos; let y = -Infinity; for (let i = 1; i < p.length; i += 3) if (!(p[i - 1] < xMin - 1e-6)) y = Math.max(y, p[i]); return y; };

console.log('1 WHAT DOCKS NEVER MOVES');
for (const id in PINS) {
  const pin = PINS[id], P = mk(pin.preset, pin.P), b = M.build(P, 0), s = b.stats, pl = M.plan(P);
  const dock = {}; for (const k of ['deckY', 'floorY', 'x0', 'x1', 'fw', 'slips']) if (s[k] !== undefined) dock[k] = r3(s[k]);
  if (s.head) dock.head = [s.head.x0, s.head.x1, s.head.z0, s.head.z1].map(r3); if (s.root) dock.root = s.root.map(r3); if (s.tip) dock.tip = s.tip.map(r3);
  const same = JSON.stringify([r3(pl.L), r3(pl.w), pl.foot.map(q => q.map(r3)), dock]) === JSON.stringify([pin.L, pin.w, pin.foot, pin.dock]);
  check(same, id + ': plan, footprint, deck and its ends as before', same ? 'deck ' + dock.deckY : JSON.stringify(dock) + ' vs ' + JSON.stringify(pin.dock));
  const top = deckTop(b, s.x0 !== undefined ? s.x0 : -Infinity);
  check(top <= s.deckY + 1e-6 && top >= s.deckY - 0.004, id + ': the boards\' top is the deck', r3(top) + ' vs ' + r3(s.deckY));
  if (Math.round(P.kind) === 1 && P.gangway) {
    // the old builder's gangway: hinged at x0 - gangL on max(water + tide + 0.6, bed + 0.4), resting on the float at deck + 0.18
    const gx0 = -P.floatL / 2 - P.gangL, want = [gx0, Math.max(0.5 + P.tide + 0.6, g(gx0, 0) + 0.4), -P.floatL / 2, s.deckY + 0.18].map(r3);
    const got = s.gang ? [s.gang.x0, s.gang.y0, s.gang.x1, s.gang.y1].map(r3) : null;
    check(JSON.stringify(got) === JSON.stringify(want), id + ': the gangway\'s ends as before', JSON.stringify(got));
  }
}

console.log('2 THE COST');
const tot = { before: 0, lod0: 0, lod1: 0 };
const J = JSON.parse(fs.readFileSync(path.join(T, 'fixtures/island_jolene.json'), 'utf8'));
const placed = [];
J.layers.sites.forEach(st => (st.items || []).forEach(it => { const n = String(it.key).replace('marine/', ''); if (CAP0[n]) { const a = st.at || { x: 0, z: 0, yaw: 0 }, c = Math.cos(a.yaw || 0), sn = Math.sin(a.yaw || 0); placed.push([st.id, n, it.P || {}, a.x + (it.x || 0) * c + (it.z || 0) * sn, a.z - (it.x || 0) * sn + (it.z || 0) * c]); } }));
for (const id in PINS) {
  const pin = PINS[id], P = mk(pin.preset, pin.P), b0 = M.build(P, 0), b1 = M.build(P, 1);
  const bags = Object.keys(b0.stats.per).filter(k => b0.stats.per[k] > 0), bags1 = Object.keys(b1.stats.per).filter(k => b1.stats.per[k] > 0);
  // (the user 7 Dec: "include contact buoys") lod 0 adds ONE bag, the buoy's (the fenders and the float buoys: one draw a
  // pier, named to Perf Lead); lod 1 drops them and is the old set
  // (8 Dec: a float's guide piles are precast concrete now, in the body bag - its creosoted pile bag goes EMPTY: one draw
  //  FEWER. So: no bag beyond the old ones and the buoy's, and the buoy's there; a bag dropped is named, and is a saving)
  const want0 = M.BAGS.filter(k => pin.bags.includes(k) || k === 'buoy'), gone = want0.filter(k => !bags.includes(k) && k !== 'buoy');
  check(bags.every(k => want0.includes(k)) && bags.includes('buoy') && bags1.every(k => pin.bags.includes(k)), id + ': the old bags + the buoys, nothing else (draws)',
        bags.join(' ') + (gone.length ? ' (dropped: ' + gone.join(' ') + ')' : ''));
  check(b0.stats.tris <= CAP0[pin.preset], id + ': lod 0 within its cap', b0.stats.tris + ' <= ' + CAP0[pin.preset] + ', was ' + pin.tris0);
  check(b1.stats.tris <= pin.tris0, id + ': lod 1 no heavier than the old pier', b1.stats.tris + ' <= ' + pin.tris0);
}
const near0 = [];
for (const [sid, n, ov, wx, wz] of placed) {
  const P = mk(n, ov), was = M.build(Object.assign({}, P, { pro: 0 }), 0).stats.tris, b0 = M.build(P, 0).stats, t0 = b0.tris, t1 = M.build(P, 1).stats.tris;
  tot.before += was; tot.lod0 += t0; tot.lod1 += t1;
  const bb = b0.bbox, R = Math.hypot((bb.x1 - bb.x0) / 2, (bb.z1 - bb.z0) / 2);
  near0.push({ sid, n, x: wx, z: wz, t0, t1, was, R, lodR: b0.lodR });
}
// FROM A REAL EYE (Perf Lead 8 Dec: '461k all at lod 0 never happens - what matters is how many are at lod 0 at once';
// the user via A0, 8 Dec 18:40: "no more expensive than today's"). An item leaves lod 0 where its edge radius stands
// HLOD.swapPx (48) px tall at the game's view (F: hMax 1440 rows, 46 deg), clamped to LOD_E = [60, 600] m
// (render_premises.js). A pro pier's edge comes off its own lodR (WS-190 (A)), not its length; the rest of it, and every
// pier past the edge, is at lod 1. So, standing at each pier: what the piers and floats within 600 m draw - lod 0 where
// any of it is inside its edge (its centre less its half length), lod 1 past it - against master's (their old builds,
// one rung) - the far ones capped at master's, the near ones reported (below), and the busiest printed.
const F_GAME = 720 / Math.tan(23 * Math.PI / 180), SWAP = 48, LOD_E = [60, 600];
const edgeOf = r => Math.min(LOD_E[1], Math.max(LOD_E[0], r * F_GAME / SWAP));
// (A0 8 Dec, on the user's 19:30 "a detailed pier close by should be acceptable": the piers PAST the near edge are
//  capped at master's, stand by stand; the detailed one(s) inside it are REPORTED, not capped - with the whole stand)
let worst = { t: 0, was: 0, at: '' }, over = [], nearMax = { t: 0, at: '' };
for (const a of near0) {
  let t = 0, was = 0, far = 0, farWas = 0, nearT = 0; const who = [];
  for (const b of near0) {
    const d = Math.hypot(a.x - b.x, a.z - b.z); if (d > LOD_E[1]) continue;
    const e = edgeOf(b.lodR > 0 ? b.lodR : b.R), in0 = d - b.R <= e;
    t += in0 ? b.t0 : b.t1; was += b.was; who.push(b.sid + (in0 ? '*' : ''));
    if (in0) nearT += b.t0; else { far += b.t1; farWas += b.was; }
  }
  if (far > farWas) over.push(a.sid + ' ' + far + ' > ' + farWas);
  if (nearT > nearMax.t) nearMax = { t: nearT, at: a.sid };
  if (t > worst.t) worst = { t, was, at: a.sid + ' (' + a.n + '): ' + who.join(' ') };
}
check(!over.length, 'every dock stand: the piers past the near edge at or under master (within ' + LOD_E[1] + ' m, lod 1 vs the old builds)', over.length ? over.join('; ') : 'all ' + near0.length + ' stands');
console.log('     REPORTED (not capped): the detailed pier(s) inside the near edge, at most ' + nearMax.t + ' tris (' + nearMax.at + '); the busiest whole stand ' + worst.t + ' vs master ' + worst.was + ' at ' + worst.at + ' (* at lod 0)');
check(near0.every(b => b.lodR > 0), 'every pro pier and float carries its near edge (lodR: ' + edgeOf(near0[0] && near0[0].lodR || 0).toFixed(0) + ' m at the game view)', near0.filter(b => !(b.lodR > 0)).map(b => b.sid).join(' ') || 'all ' + near0.length);
check(placed.length >= 20, 'the island\'s piers and floats', placed.length + ' placed: ' + tot.before + ' tris before, ' + tot.lod0 + ' near (lod 0), ' + tot.lod1 + ' far (lod 1)');
check(tot.lod1 <= tot.before, 'the far island no heavier than before', tot.lod1 + ' <= ' + tot.before);

console.log('5 THE PIECES (the user 7 Dec: "realistic collision boxes")');
{
  globalThis.CORE_MATH = globalThis.CORE_MATH || { sin: Math.sin, cos: Math.cos };
  const OB = require(path.join(T, '../src/core/29_obstacles.js')).OBSTACLES;
  const rec = sh => ({ x: 0, z: 0, yaw: 0, c: 1, s: 0, y0: 0, shape: sh });
  for (const id in PINS) {
    const pin = PINS[id], P = mk(pin.preset, pin.P), b = M.build(P, 0), list = b.stats.hit || [];
    const sh = list.length ? OB.pieces(list) : null;
    check(!!sh && sh.pieces.length === list.length, id + ': every piece stands (a hull)', list.length + ' pieces');
    if (!sh) continue;
    const walk = list.filter(q => q.tag === 'deck' || q.tag === 'float'), top = Math.max(...walk.map(q => Math.max(...q.pts.map(p => p[1]))));
    check(walk.length && Math.abs(top - b.stats.deckY) < 1e-3, id + ': the walk pieces top out at the deck', r3(top) + ' vs ' + r3(b.stats.deckY));
    // a fender, exactly: inside at its axis, free 5 cm past its skin (the 1 m raster held a whole metre there)
    const fd = list.filter(q => q.tag === 'fender');
    check(fd.length >= 4, id + ': contact buoys hung', fd.length + ' fenders, ' + list.filter(q => q.tag === 'buoy').length + ' float buoys');
    let exact = 0;
    for (const q of fd) {
      const cx = q.pts.reduce((a, p) => a + p[0], 0) / q.pts.length, cz = q.pts.reduce((a, p) => a + p[2], 0) / q.pts.length;
      const r = Math.hypot(q.pts[0][0] - cx, q.pts[0][2] - cz), ym = (Math.min(...q.pts.map(p => p[1])) + Math.max(...q.pts.map(p => p[1]))) / 2;
      const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(d => !list.some(o => o !== q && o.tag !== 'fender' && OB.sdist(OB.pieces([o]).pieces[0], cx + d[0] * (r + 0.05), ym, cz + d[1] * (r + 0.05)) <= 0));
      if (OB.penetration(rec(sh), cx, ym, cz) && dirs.some(d => !OB.penetration(rec(sh), cx + d[0] * (r + 0.05), ym, cz + d[1] * (r + 0.05)))) exact++;
    }
    check(exact === fd.length, id + ': each fender hits at its axis, misses 5 cm off its skin', exact + ' / ' + fd.length);
    // (the user 9 Dec via A0, "Ok with the default suggestions": the gaps closed, the round buoys balls)
    // 5b NOTHING YOU CAN SEE STANDS OUTSIDE THE PIECES: every vertex of every bag (the glass is inside its lamp) above the
    // water's skin less a float's draught lies in a piece within 3 cm - the lines (a fender's, a buoy's tie) excepted,
    // stats.hitSoft. (Before: a cleat, the head ladder, the caps' ends, the braces (the bar's width and depth swapped),
    // the top rail (10 cm over its piece), the gangway's walk (4 cm low its whole slope) stood out; the buoys' belts 3-4 cm.)
    {
      const TOL = 0.03, inside = (x, y, z) => sh.pieces.some(pc => { const B = pc.bb; return x >= B[0] - TOL && x <= B[3] + TOL && y >= B[1] - TOL && y <= B[4] + TOL && z >= B[2] - TOL && z <= B[5] + TOL && OB.sdist(pc, x, y, z) <= TOL; });
      const out = [];
      for (const k of M.BAGS) {
        if (k === 'glass') continue;
        const d = b.bags[k].data(), soft = new Uint8Array(d.pos.length / 3);
        for (const q of b.stats.hitSoft || []) if (q.bag === k) soft.fill(1, q.v0, q.v1);
        let n = 0, o = 0, at = '';
        for (let i = 0; i < d.pos.length; i += 3) {
          if (soft[i / 3] || d.pos[i + 1] < 0.5 - 0.6) continue;
          n++; if (!inside(d.pos[i], d.pos[i + 1], d.pos[i + 2])) { o++; if (!at) at = [d.pos[i], d.pos[i + 1], d.pos[i + 2]].map(v => v.toFixed(2)).join(','); }
        }
        if (o) out.push(k + ' ' + o + ' of ' + n + ' out, at ' + at);
      }
      check(!out.length, id + ': every visible part inside a piece (within 3 cm; the lines excepted)', out.join('; ') || 'all in');
    }
    // 5c A ROUND BUOY'S PIECE IS A BALL: every face tangent to its round (it holds the round exactly) and no corner more than
    // 2 cm off it (the octagonal post stood 3-4 cm proud of a belt and square at its rims)
    {
      const balls = list.filter(q => q.ball), bad5 = [];
      let worst = 0;
      for (const q of balls) {
        const [cx, cy, cz, R] = q.ball, P = q.planes;
        for (let i = 0; i < P.length; i += 4) if (Math.abs(P[i + 3] - (P[i] * cx + P[i + 1] * cy + P[i + 2] * cz) - R) > 1e-6) { bad5.push(q.tag + ' a face not on its round'); break; }
        for (let a = 0; a < 600; a++) {   // the farthest the piece reaches along a direction (a golden-spiral sweep)
          const u = 1 - 2 * (a + 0.5) / 600, c = Math.sqrt(1 - u * u), ph = a * 2.39996, dx = c * Math.cos(ph), dz = c * Math.sin(ph);
          let t = Infinity; for (let i = 0; i < P.length; i += 4) { const k = P[i] * dx + P[i + 1] * u + P[i + 2] * dz; if (k > 1e-9) t = Math.min(t, R / k); }
          worst = Math.max(worst, t - R);
        }
      }
      const nRound = list.filter(q => q.tag === 'fender' || q.tag === 'buoy').length;
      check(balls.length && balls.length === nRound && !bad5.length && worst <= 0.02, id + ': each round buoy\'s piece a ball - holds its round, no corner past 2 cm',
            balls.length + ' balls of ' + nRound + ', the farthest corner ' + (worst * 100).toFixed(1) + ' cm' + (bad5.length ? '; ' + bad5[0] : ''));
    }
    // 5d THE FACES COME WITH THE PIECE (no hull at the placing: 18-26 ms a pier before, under 1 ms now) and they are its
    // points' own hull: every box, bar and rod's given faces are the brute-force hull's, face for face
    {
      const given = list.filter(q => q.planes && !q.ball), mism = [];
      for (const q of given) {
        const H = OB.hull(q.pts), G = q.planes;
        const has = (A, i) => { for (let j = 0; j < H.length; j += 4) if (A[i] * H[j] + A[i + 1] * H[j + 1] + A[i + 2] * H[j + 2] > 1 - 1e-6 && Math.abs(A[i + 3] - H[j + 3]) < 1e-5) return true; return false; };
        let ok = H && H.length === G.length; for (let i = 0; ok && i < G.length; i += 4) ok = has(G, i);
        if (!ok) mism.push(q.tag);
      }
      const cut = list.filter(q => !q.planes).map(q => q.tag), HAND = ['stairs', 'fence', 'plate'];   // (hitPts: hulled at the placing, a few a pier)
      check(cut.every(t => HAND.includes(t)) && !mism.length, id + ': each prism\'s given faces are its hull\'s', given.length + ' of ' + list.length + ' pieces bring their faces, ' + cut.length + ' hand-cut (' + [...new Set(cut)].join(' ') + ')' + (mism.length ? '; differ: ' + mism.slice(0, 4).join(' ') : ''));
    }
    // the far build and the old look publish none (they stand as the raster)
    check(!M.build(P, 1).stats.hit && !M.build(Object.assign({}, P, { pro: 0 }), 0).stats.hit, id + ': lod 1 and P.pro = 0 keep the raster');
  }
}

console.log('3 THE REST AS IT WAS');
for (const n in WHARF) { const b = M.build(mk(n, {}), 0); check(b.stats.tris === WHARF[n], n + ': the wharf\'s build unchanged', b.stats.tris + ' vs ' + WHARF[n]); }
for (const id of ['preset trestle pier', 'preset seaplane float']) { const pin = PINS[id], b = M.build(mk(pin.preset, pin.P, { pro: 0 }), 0); check(b.stats.tris === pin.tris0, id + ': P.pro = 0 is the old build', b.stats.tris + ' vs ' + pin.tris0); }

console.log('4 CLEAN');
for (const id in PINS) {
  const pin = PINS[id];
  for (const lod of [0, 1]) {
    const b = M.build(mk(pin.preset, pin.P), lod); let okI = true;
    for (const k of M.BAGS) { const d = b.bags[k].data(), nv = d.pos.length / 3; for (const i of d.idx) if (i >= nv) { okI = false; break; } }
    check(b.stats.nan === 0 && okI, id + ' lod ' + lod + ': no NaN, indices in range');
  }
}
{
  const F = M.makeFinish(); M.applyFinish(mk('seaplane float', {}), F);
  const dressed = ['deck', 'beam', 'pile', 'steel', 'body'].every(k => F.MAT[k].map && F.MAT[k].roughnessMap);
  check(dressed, 'a float wears the library\'s sets (deck, beam, pile, steel, body)');
  const F2 = M.makeFinish(); M.applyFinish(mk('wharf deck', {}), F2);
  check(!F2.MAT.deck.map && !F2.MAT.pile.map, 'a wharf keeps its flat look');
}
console.log('GATE PIERS: ' + (bad ? 'FAIL (' + bad + ')' : 'PASS'));
process.exit(bad ? 1 : 0);

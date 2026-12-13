// _pier_fixture.js - WS-193 (* World · piers for * Planes · seaplanes, 6 Dec; GATE OBSTACLE section 6): Jolene's placed
// seaplane float (and the trestle walk), as the game registers it, headless. It reads only the repo.
//   const F = require('./_pier_fixture.js')(FLYDIY_DIR, OBSTACLES_or_null, which);   // OBSTACLES: pass the gate's own (else 29_obstacles.js is loaded here)
//   F.rec       the registry record { shape, x, z, y0, c, s } (world frame: the item's world x/z, y0 = 0 = the water there)
//   which       'float' (default) or 'trestle' (mk_mp_air: the seaplane base's trestle walk; flank(y) = a mid-length pile's centre)
//   F.site      the site row from tools/fixtures/island_jolene.json (mk_mf_air: the Cedar Harbour seaplane base's float)
//   F.flank(y)  a world point 5 cm inside the main float's open flank (the side away from the guide piles), at height y
//   F.out       the outward horizontal unit normal of that flank (world), the push a bump should have
//   F.shape     OBSTACLES.pieces(stats.hit) for a pro build (shape.pieces), else the 1 m raster; F.toW(lx, lz) local -> world
// How the game builds it (render_premises.js buildItem -> hitAdd(grp, 'item', 1.0) -> shapeOf): MARINE_GEN.build at lod 0,
// every bag but glass, a bag flatter than 0.15 m skipped (shapeOf's "a flat thing is the ground's"), OBSTACLES.rasterise at
// 1.0 m, the group at the site's (x, z), yaw = the site's yaw + PI (placeSite's turn) + the item's own. Water at 0 here; the game's is the
// world's water there (the composer's P.waterY) - only y0 moves.
// MEASURED ON MASTER 953b88f07 (and on the reworked float, the same): flank, y -0.3 -> [0, +0.77, 0]; y 0 -> [0, +0.47, 0];
// y +0.2 -> [0, +0.27, 0]: straight up at every waterline height.
'use strict';
const fs = require('fs'), vm = require('vm'), path = require('path');
module.exports = (FLY, OBS, which) => {
  const ctx = { console, Math, JSON, Object, Array, Map, Set, Float32Array, Float64Array, Int32Array, Int16Array, Uint8Array, Uint16Array, isFinite, Number, String, CORE_MATH: Math };
  ctx.window = ctx; vm.createContext(ctx);
  const files = ['tools/_house_kit.js', 'tools/_marine_gen.js'].concat(OBS ? [] : ['src/core/29_obstacles.js']);
  for (const f of files) vm.runInContext(fs.readFileSync(path.join(FLY, f), 'utf8') + (f.includes('29_') ? '\nwindow.OBSTACLES = OBSTACLES;' : ''), ctx, { filename: f });
  const O = OBS || ctx.OBSTACLES, M = ctx.MARINE_GEN;
  const J = JSON.parse(fs.readFileSync(path.join(FLY, 'tools/fixtures/island_jolene.json'), 'utf8'));
  const site = J.layers.sites.find(s => s.id === (which === 'trestle' ? 'mk_mp_air' : 'mk_mf_air'));
  const it = site.items[0], preset = it.key.replace('marine/', '');
  const P = Object.assign({}, M.DEF, M.PRESETS[preset], it.P || {}, { waterY: 0, ground: () => -6 });
  const b = M.build(P, 0), pos = [], idx = [];
  for (const k of M.BAGS) {
    if (k === 'glass') continue;
    const d = b.bags[k].data(); if (!d.idx.length) continue;
    let y0 = Infinity, y1 = -Infinity; for (let i = 1; i < d.pos.length; i += 3) { y0 = Math.min(y0, d.pos[i]); y1 = Math.max(y1, d.pos[i]); }
    if (y1 - y0 < 0.15) continue;
    const base = pos.length / 3; for (const v of d.pos) pos.push(v); for (const i of d.idx) idx.push(base + i);
  }
  // (WS-190: a pro pier or float publishes its own convex pieces, stats.hit - the game registers THOSE (render_premises
  //  piecesOf -> OBSTACLES.pieces) in place of the 1 m raster; the raster only for a build without them, P.pro = 0)
  const hit = b.stats.hit, shape = hit && hit.length && O.pieces ? O.pieces(hit) : O.rasterise(pos, idx, 1.0);
  // (9 Dec, WS-258: the dock still's luggage stood on the water) THE ITEM IS DRAWN TURNED HALF ROUND: placeSite
  // (src/core/27_premises.js) stands a site's item at at.yaw + PI + item.yaw - this fixture had at.yaw + item.yaw, the float
  // 180 degrees about its site from the game's (its fingers and its guide piles on the wrong sides)
  const yaw = site.at.yaw + Math.PI + (it.yaw || 0), c = Math.cos(yaw), s = Math.sin(yaw);
  // the registry's convention (29_obstacles penetration): local = (dx c - dz s, dx s + dz c); world = (lx c + lz s, -lx s + lz c)
  const rec = { shape, x: site.at.x, z: site.at.z, y0: 0, c, s, tag: 'item' };
  const toW = (lx, lz) => [site.at.x + lx * c + lz * s, site.at.z - lx * s + lz * c];
  // a float: its open flank; a trestle (which = 'trestle', mk_mp_air, the seaplane base's walk): the first pile of the bent
  // nearest mid-length, on the -z side, 5 cm inside the pile's skin, facing out across the pier
  const fw = P.floatW || P.w;
  let fl = [0, -fw / 2 + 0.05];
  if (which === 'trestle') { const x0 = -M.plan(P).L / 2, nB = Math.max(2, Math.round(P.L / P.bay)), i = Math.round(nB / 2); fl = [x0 + P.L * i / nB, -P.w / 2 + 0.35]; }   // the pile's centre: at 1 m cells its skin can fall in the next row, its column is the centre's
  const flank = y => { const w = toW(fl[0], fl[1]); return [w[0], y, w[1]]; };
  const o = toW(0, -1), w0 = toW(0, 0), out = [o[0] - w0[0], o[1] - w0[1]];
  return { rec, site, P, shape, hit: shape.pieces ? hit : null, flank, out, toW, deckY: b.stats.deckY, keelY: -0.45 };
};

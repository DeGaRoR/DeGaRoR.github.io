#!/usr/bin/env node
// water_phantom.js - PHANTOM WATER (BOX-LIVE, 25 Dec): the water a lake record's RECTANGLE floods on dry land, measured on
// Jolene. waterH / waterHBuild are the build read (today's), world.waterHLive the live read (the box's level kept to 30 m of
// a lake line, 20_world.js waterAt). Five reports, each on its own switch (none: all but --takeoff):
//   --census    the phantom: build-wet ground over 30 m from every lake line, where the live read is dry - hectares, the
//               deepest, 200 m clusters, every strip and its approach corridors within 300 m (10 m grid)
//   --lost      the drawn water the live read loses: lake field over -3 m (render_world's quad edge) where waterHLive differs
//               from waterH, over every lake box (10 m grid) - must be 0
//   --walls     Seaplanes' water walls (tools/w26/walls.js's rule: a 2 m step where the water's depth jumps >= 1 m and the
//               ground under half of it), on the build read (before) and the live read (after)
//   --hash      sha1 of waterH(x, z) and waterHBuild(x, z) on a 20 m grid over the island: equal on both refs = the builds
//               read the same water (split A changes no plant, no cook)
//   --takeoff   one take-off per water lane: the float Cessna (the tour's), a leg to the nearest other water lane, its
//               departure verdict, the lift-off, the faults
//   node tools/water_phantom.js [--census] [--lost] [--walls] [--hash] [--takeoff]
'use strict';
const path = require('path'), fs = require('fs'), crypto = require('crypto');
const argv = process.argv.slice(2), has = k => argv.includes('--' + k);
const ALL = !['census', 'lost', 'walls', 'hash', 'takeoff'].some(has);
const T = __dirname; process.chdir(T);
const C = require(path.join(T, 'flight_core.js')), IN = require(path.join(T, 'island_node.js')), TR = require(path.join(T, '_tour_lib.js'));
const t00 = Date.now(), el = () => ((Date.now() - t00) / 1000).toFixed(0) + ' s';
const W = TR.tourWorld(C, IN, fs).W, B = W.bounds;
const LIVE = typeof W.waterHLive === 'function' ? W.waterHLive : null, LA = W.island && W.island.lakeAt;
console.log('PHANTOM: waterHLive ' + (LIVE ? 'present' : 'ABSENT (a tree before BOX-LIVE: the live read is waterH)') + ', lakeAt ' + (LA ? 'present' : 'absent'));
const live = LIVE || W.waterH;
const lakes = (W.island.lakes || []).filter(L => L.level > 0.2 && L.cells >= 3);
const wetA = a => a && (typeof C.stripSurface === 'function' ? C.stripSurface(a).cls === 'water' : (a.water || a.kind === 'water'));
const strips = W.aerodromes.filter(a => Number.isFinite(a.hdg));
const lakeField = (x, z) => {   // the field from the island's bytes, when the world does not export it (a tree before BOX-LIVE)
  if (LA) return LA(x, z);
  const G = W.island.grid, Lf = W.island.lake; if (!Lf) return -1e9;
  const u = (x - G.x0) / G.cell - 0.5, v = (z - G.z0) / G.cell - 0.5, Wd = G.w, Hd = G.h;
  const i = Math.max(0, Math.min(Wd - 2, Math.floor(u))), j = Math.max(0, Math.min(Hd - 2, Math.floor(v)));
  const fu = Math.max(0, Math.min(1, u - i)), fv = Math.max(0, Math.min(1, v - j)), p = j * Wd + i;
  return (((Lf[p] * (1 - fu) + Lf[p + 1] * fu) * (1 - fv) + (Lf[p + Wd] * (1 - fu) + Lf[p + Wd + 1] * fu) * fv) - 128) * 4;
};
const near = (x, z) => { let b = null, bd = 1e9; for (const a of W.aerodromes) { const d = Math.hypot(a.x - x, a.z - z); if (d < bd) { bd = d; b = a; } } return [b ? b.id : '-', bd]; };

if (ALL || has('census')) {
  // every cell of every lake box (the phantom can only be in one), each counted once
  const seen = new Set(), cl = new Map(), pts = []; let n = 0, deep = 0, deepAt = null;
  for (const L of lakes) for (let x = Math.floor(L.x0 / 10) * 10 + 5; x <= L.x1; x += 10) for (let z = Math.floor(L.z0 / 10) * 10 + 5; z <= L.z1; z += 10) {
    const k = x + ',' + z; if (seen.has(k)) continue; seen.add(k);
    const t = W.terrainH(x, z), b = W.waterH(x, z); if (!(b > t + 0.05) || b === 0) continue;
    const v = live(x, z); if (v === b) continue;   // still wet live: not the phantom
    n++; const d = b - t; if (d > deep) { deep = d; deepAt = [x, z, b]; } pts.push([x, z, d]);
    const ck = Math.floor(x / 200) + ',' + Math.floor(z / 200); const c = cl.get(ck) || { n: 0, max: 0, x, z, lvl: b }; c.n++; if (d > c.max) { c.max = d; c.x = x; c.z = z; c.lvl = b; } cl.set(ck, c);
  }
  console.log(`CENSUS phantom water (build-wet, dry live, 10 m cells): ${n} cells = ${(n * 0.01).toFixed(1)} ha in ${cl.size} clusters of 200 m; deepest ${deep.toFixed(2)} m at ${deepAt ? deepAt[0] + ',' + deepAt[1] + ' (level ' + deepAt[2].toFixed(2) + ')' : '-'}  [${el()}]`);
  console.log('CENSUS depth: ' + [0.3, 1, 2, 5, 10].map(q => `>= ${q} m ${(pts.filter(p => p[2] >= q).length * 0.01).toFixed(1)} ha`).join(', '));
  for (const c of [...cl.values()].sort((a, b) => b.max - a.max).slice(0, 15)) { const [id, d] = near(c.x, c.z); console.log(`CLUSTER max ${c.max.toFixed(2)} m, ${(c.n * 0.01).toFixed(2)} ha, level ${c.lvl.toFixed(2)} at ${c.x},${c.z}, nearest ${id} ${d.toFixed(0)} m`); }
  // strips: the strip's box + 300 m all round; the approach corridors (3 km out each end on a water lane, 500 m on land, 150 m wide)
  let withIn = 0, withApp = 0;
  for (const a of strips) {
    const F = TR.stripFrame(a), L = (a.len || 600) / 2, wd = (a.wid || 30) / 2, wl = wetA(a), out = wl ? 3000 : 500;
    let bx = null, bd = 1e9, ap = null, ad = 1e9;
    for (const p of pts) { const al = F.s(p[0], p[1]), si = Math.abs(F.c(p[0], p[1])), dl = Math.hypot(Math.max(0, Math.abs(al) - L), Math.max(0, si - wd));
      if (dl <= 300 && (!bx || p[2] > bx[2])) { bx = p; bd = dl; }
      if (Math.abs(al) > L && Math.abs(al) <= L + out && si <= 150 && (!ap || p[2] > ap[2])) { ap = p; ad = Math.abs(al) - L; } }
    if (bx) withIn++; if (ap) withApp++;
    if (bx || ap) console.log(`STRIP ${(wl ? 'water ' : 'land  ') + String(a.id).padEnd(12)} ${bx ? 'within 300 m: ' + bx[2].toFixed(2) + ' m deep at ' + bx[0] + ',' + bx[1] + ', ' + bd.toFixed(0) + ' m off the strip' : 'within 300 m: none'}; ${ap ? 'approach: ' + ap[2].toFixed(2) + ' m deep ' + ad.toFixed(0) + ' m past the end' : 'approach: none'}`);
  }
  console.log(`CENSUS strips: ${withIn} of ${strips.length} have phantom water within 300 m, ${withApp} in an approach corridor  [${el()}]`);
}

if (ALL || has('lost')) {
  const seen = new Set(); let drawn = 0, lost = 0, diff = 0; const ex = [];
  for (const L of lakes) for (let x = Math.floor(L.x0 / 10) * 10 + 5; x <= L.x1; x += 10) for (let z = Math.floor(L.z0 / 10) * 10 + 5; z <= L.z1; z += 10) {
    const k = x + ',' + z; if (seen.has(k)) continue; seen.add(k);
    if (lakeField(x, z) <= -3) continue; drawn++;
    const b = W.waterH(x, z), v = live(x, z); if (b === v) continue;
    diff++; if (Number.isFinite(b) && !(Number.isFinite(v) && v >= b - 1e-9)) { lost++; if (ex.length < 10) ex.push([x, z, b, v]); }
  }
  console.log(`LOST drawn water cells (lake field > -3 m, 10 m cells in every box): ${drawn} drawn, ${diff} where the live read differs, ${lost} lost${ex.length ? ' e.g. ' + JSON.stringify(ex) : ''}  [${el()}]`);
}

if (ALL || has('walls')) {
  const walls = (fn, MIN) => {
    const d = (x, z) => { const g = W.terrainH(x, z), w = fn(x, z); return [Number.isFinite(w) && w > g ? w - g : 0, g]; };
    const S = 20, cl = new Map(), nx = Math.floor((B.x1 - B.x0) / S), nz = Math.floor((B.z1 - B.z0) / S); let pairs = 0;
    let prev = new Uint8Array(nx + 1), cur = new Uint8Array(nx + 1);
    for (let j = 0; j <= nz; j++) { for (let i = 0; i <= nx; i++) cur[i] = d(B.x0 + i * S, B.z0 + j * S)[0] > 0.001 ? 1 : 0;
      if (j) for (let i = 0; i < nx; i++) { const s = prev[i] + prev[i + 1] + cur[i] + cur[i + 1]; if (!(s > 0 && s < 4)) continue;
        const cx = B.x0 + i * S, cz = B.z0 + (j - 1) * S;
        for (let b = 0; b <= 10; b++) for (let a = 0; a <= 10; a++) { const x = cx + 2 * a, z = cz + 2 * b, p = d(x, z);
          for (const [dx, dz] of [[2, 0], [0, 2]]) { if (a === 10 && dx || b === 10 && dz) continue; const q = d(x + dx, z + dz);
            const jump = Math.abs(q[0] - p[0]), gj = Math.abs(q[1] - p[1]); if (jump < MIN || gj > 0.5 * jump) continue;
            pairs++; const key = Math.floor(x / 200) + ',' + Math.floor(z / 200); const c = cl.get(key) || { n: 0, max: 0, x, z }; c.n++; if (jump > c.max) { c.max = jump; c.x = x; c.z = z; } cl.set(key, c); } } }
      [prev, cur] = [cur, prev]; }
    return { pairs, clusters: [...cl.values()].sort((a, b) => b.max - a.max) };
  };
  for (const [tag, fn] of [['before (build read)', W.waterH], ['after (live read)', live]]) {
    const r = walls(fn, 1), c = r.clusters;
    console.log(`WALLS ${tag}: ${c.length} clusters of 200 m, ${r.pairs} pairs >= 1 m, largest ${c.length ? c[0].max.toFixed(2) : 0} m  [${el()}]`);
    for (const k of c.slice(0, 8)) { const [id, dd] = near(k.x, k.z); console.log(`  WALL ${k.max.toFixed(2)} m, ${k.n} pairs at ${k.x},${k.z}, field ${lakeField(k.x, k.z).toFixed(0)} m, nearest ${id} ${dd.toFixed(0)} m`); }
  }
}

if (ALL || has('hash')) {
  const hw = crypto.createHash('sha1'), hb = crypto.createHash('sha1'), buf = Buffer.alloc(8); let n = 0;
  for (let z = B.z0 + 10; z < B.z1; z += 20) for (let x = B.x0 + 10; x < B.x1; x += 20) {
    buf.writeDoubleLE(W.waterH(x, z)); hw.update(buf); buf.writeDoubleLE(W.waterHBuild(x, z)); hb.update(buf); n++; }
  console.log(`HASH ${n} points (20 m): waterH ${hw.digest('hex')} waterHBuild ${hb.digest('hex')}  [${el()}]`);
}

if (has('takeoff')) {
  const PT = require(path.join(T, 'pilot_trace.js'));
  const lanes = strips.filter(wetA);
  console.log('TAKEOFF ' + lanes.length + ' water lanes: ' + lanes.map(a => a.id).join(', '));
  for (const a of lanes) {
    const others = lanes.filter(q => q !== a).sort((p, q) => Math.hypot(p.x - a.x, p.z - a.z) - Math.hypot(q.x - a.x, q.z - a.z));
    if (!others.length) { console.log('TAKEOFF ' + a.id + ': no other water lane'); continue; }
    const def = TR.defOf(C, PT, TR.BUILDS.floats.key);
    let R = null, err = null; const t0 = Date.now();
    try { R = TR.flyTour(C, W, def, [a.id, others[0].id], {}); } catch (e) { err = String(e && e.message || e).slice(0, 160); }
    const L = R && R.legs[0];
    const dep = L ? 'outcome ' + L.outcome + ', landed on ' + L.landedOn + ', dep ' + JSON.stringify(L.dep) + ', damage ' + JSON.stringify(L.damage && { y: L.damage.yields, b: L.damage.breaks, crashed: L.damage.crashed }) : '';
    console.log(`TAKEOFF ${String(a.id).padEnd(8)} -> ${String(others[0].id).padEnd(8)} ${err ? 'THREW ' + err : (L.ok ? 'ok' : 'NOT ok') + (L.declined ? ' declined ' + L.declined : '') + (L.heldOff ? ' heldOff ' + L.heldOff : '') + ', take-off run ' + (L.dep && L.dep.toDist != null ? L.dep.toDist + ' m' : 'none') + ', faults ' + JSON.stringify((L.faults || []).slice(0, 4)) + ', ' + L.t.toFixed(0) + ' s sim'} [${((Date.now() - t0) / 1000).toFixed(0)} s]${dep ? ' ' + dep : ''}`);
  }
}
console.log('PHANTOM done ' + el());

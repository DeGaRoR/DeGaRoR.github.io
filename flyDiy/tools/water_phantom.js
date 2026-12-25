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
//   --w5        the flown case: a C172 rolling 30 m past w5's end over the phantom pool (old wet, new dry)
//   --crashtrace the arrivals that crashed (SEA->w22, w19->w22, w22->w19): first touch, the crash, the 4 s before (place, sink, speed, attitude);
//               the pilot at FLARE (phase before, heights, the To's ground and water, rpm, status) and its says from DOWNWIND / the last 60 s
//   --takeoff   one take-off per water lane: the float Cessna (the tour's), a leg to the nearest other water lane, its
//               departure verdict, the lift-off, the faults
//   node tools/water_phantom.js [--census] [--lost] [--walls] [--hash] [--takeoff] [--w5] [--crashtrace [--legs=SEA:w22,...]]
'use strict';
const path = require('path'), fs = require('fs'), crypto = require('crypto');
const argv = process.argv.slice(2), has = k => argv.includes('--' + k);
const ALL = !['census', 'lost', 'walls', 'hash', 'takeoff', 'w5', 'crashtrace'].some(has);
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
if (has('w5')) {
  // THE FLOWN CASE (A0 25 Dec): w5 (the Cannery Runway, 310 x 17 m). The phantom pool on the build read lies BESIDE the runway (its lake box's corner,
  // z <= -2836, cuts the strip's south side): 7.9 m deep 17 m off the edge, and past the east end only 54 m and more off the extended centreline. So:
  //   OVERRUN   the straight case asked for - the metal C172 25 m short of each end, idle, pushed so it rolls 30 m past the end (8 .. 17 m/s in turn)
  //   EXCURSION a wheel off the south edge - from the centreline 60 m short of the pool's station, 25 deg off the runway toward it, until 15 m past it
  // stepped at 1/60 s. Wet = a node under the water the SOLVER reads (waterHLive where the world has it, else waterH - the base tree's)
  const a = W.aerodromes.find(q => q.id === 'w5'), F = TR.stripFrame(a), L = (a.len || 600) / 2;
  const at = (s, cc) => [a.x + F.ux * s - F.uz * cc, a.z + F.uz * s + F.ux * cc];
  let best = null;
  for (let s = -L - 60; s <= L + 60; s += 2) for (let cc = -60; cc <= 60; cc += 2) { const [x, z] = at(s, cc), t = W.terrainH(x, z), b = W.waterH(x, z);
    if (b > t + 0.3 && lakeField(x, z) < -30 && (!best || b - t > best.d)) best = { s, c: cc, x, z, d: b - t, lvl: b }; }
  console.log('W5 the deepest phantom water within 60 m of the strip (build read): ' + (best ? JSON.stringify({ s: best.s, c: best.c, x: best.x, z: best.z, depth: +best.d.toFixed(2), level: +best.lvl.toFixed(2) }) : 'none'));
  const PT = require(path.join(T, 'pilot_trace.js')), def = TR.defOf(C, PT, TR.BUILDS.c172.key), wl = W.waterHLive || W.waterH;
  const roll = (tag, s0, c0, hdg, v0, doneAt) => {
    const sim = C.makeSim(def, W); sim.reset(0); const [x0, z0] = at(s0, c0);
    C.placeAtLineup(sim, a, { hdg, x: x0, z: z0 }, W, def.refs);
    for (let i = 0; i < 60; i++) sim.step(1 / 60);
    const ux = Math.cos(hdg), uz = Math.sin(hdg); for (let i = 0; i < sim.n; i++) { sim.v[i * 3] += ux * v0; sim.v[i * 3 + 2] += uz * v0; }
    let wet = null, maxIn = 0, t = 0, end = '', cg = null; const p = sim.p, r = sim.r;
    for (; t < 30; t += 1 / 60) { sim.step(1 / 60);
      for (let i = 0; i < sim.n; i++) { const x = p[i * 3], z = p[i * 3 + 2], w = wl(x, z), g = W.terrainH(x, z); if (!(w > g)) continue; const imm = w - (p[i * 3 + 1] - (r[i] || 0));
        if (imm > 0) { if (imm > maxIn) maxIn = imm; if (!wet) wet = { t: +t.toFixed(2), s: +F.s(x, z).toFixed(1), c: +F.c(x, z).toFixed(1), depth: +(w - g).toFixed(2) }; } }
      cg = sim.cgPos(); const d = doneAt(cg); if (d) { end = d; break; } if (t > 2 && Math.hypot(sim.v[0], sim.v[2]) < 0.3) { end = 'stopped'; break; } }
    const gH = W.terrainH(cg[0], cg[2]);
    console.log(`W5 ${tag} v0 ${v0} m/s: ${end || 'timed out'} at s ${F.s(cg[0], cg[2]).toFixed(1)} c ${F.c(cg[0], cg[2]).toFixed(1)} in ${t.toFixed(1)} s; ${wet ? 'WET first at ' + JSON.stringify(wet) + ', deepest immersion ' + maxIn.toFixed(2) + ' m' : 'DRY (no node under the water the solver reads)'}; CG ${(cg[1] - gH).toFixed(2)} m over the ground`);
    return { end, wet };
  };
  for (const sg of [1, -1]) {   // OVERRUN at each end
    const hdg = sg > 0 ? a.hdg : a.hdg + Math.PI;
    for (const v0 of [8, 11, 14, 17]) { const r = roll('overrun ' + (sg > 0 ? '+s end' : '-s end'), sg * (L - 25), 0, hdg, v0, cg => (sg * F.s(cg[0], cg[2]) - L >= 30 ? '30 m past the end' : ''));
      if (r.end !== 'stopped' || r.wet) break; }
  }
  if (best) {   // EXCURSION toward the pool
    const sg = Math.sign(best.c) || 1, dir = best.s >= 0 ? 1 : -1, ang = 25 * Math.PI / 180;
    const hdgRun = dir > 0 ? a.hdg : a.hdg + Math.PI, hdg = hdgRun + (dir > 0 ? sg : -sg) * ang;   // (+c is to the left of +s: a turn toward +c from +s is +angle)
    const s0 = best.s - dir * Math.abs(best.c) / Math.tan(ang);
    for (const v0 of [8, 11, 14]) { const r = roll('excursion toward the pool', s0, 0, hdg, v0, cg => (dir * (F.s(cg[0], cg[2]) - best.s) >= 15 ? '15 m past the pool\'s station' : ''));
      if (r.end !== 'stopped' || r.wet) break; }
  }
}
if (has('crashtrace')) {
  // THE ARRIVAL TRACES (A0 25 Dec): the three water-lane legs whose arrival crashed in boxlive-2 (SEA->w22, w19->w22, w22->w19), flown again with a recorder
  // on the sim (C.makeSim wrapped: flyTour builds its sim there). Printed: the FIRST TOUCH (the first step, after flying 20 m up, a node reaches the surface the
  // solver reads - max(ground, waterHLive || waterH)) and the CRASH (damage crashed, or the g peak past 8): the place (the To strip's s / c, ground, water,
  // the signed lake field), the sink, the speed, pitch, roll, the heading off the strip's; and the 4 s before the crash every 0.5 s
  const PT = require(path.join(T, 'pilot_trace.js')), wl = W.waterHLive || W.waterH, deg = v => +(v * 57.2958).toFixed(1);
  const legs = (argv.find(s => s.startsWith('--legs=')) || '--legs=SEA:w22,w19:w22,w22:w19').slice(7).split(',').map(s => s.split(':'));
  const mk0 = C.makeSim;
  const mp0 = C.makePilot;   // (the pilot, for its says and its state at FLARE: * Pilot, 25 Dec)
  for (const [from, to] of legs) {
    const b = W.aerodromes.find(q => q.id === to), FB = TR.stripFrame(b); let rec = null;
    C.makeSim = (d, w) => { const sim = mk0(d, w), st = sim.step.bind(sim); let t = 0, up = false;
      const R = rec = { ring: [], touch: null, crash: null };
      const snap = () => { const cg = sim.cgPos(), v = sim.cgVel ? sim.cgVel() : [0, 0, 0], g = W.terrainH(cg[0], cg[2]), ww = wl(cg[0], cg[2]), o = sim.out || {};
        return { t: +t.toFixed(2), s: +FB.s(cg[0], cg[2]).toFixed(1), c: +FB.c(cg[0], cg[2]).toFixed(1), x: +cg[0].toFixed(1), z: +cg[2].toFixed(1), hOver: +(cg[1] - Math.max(g, ww)).toFixed(2),
          ground: +g.toFixed(2), water: ww > -1e9 ? +ww.toFixed(2) : null, lake: +lakeField(cg[0], cg[2]).toFixed(1), sink: +(-v[1]).toFixed(2), speed: +Math.hypot(v[0], v[2]).toFixed(2),
          pitch: deg(o.pitch || 0), roll: deg(o.roll || 0), hdgOff: deg(Math.atan2(Math.sin((o.hdg || 0) - b.hdg), Math.cos((o.hdg || 0) - b.hdg))) }; };
      sim.step = dt => { st(dt); t += dt;
        const cg = sim.cgPos(), sf = Math.max(W.terrainH(cg[0], cg[2]), wl(cg[0], cg[2]));
        if (!up && cg[1] - sf > 20) up = true;
        if (up && !R.touch && cg[1] - sf < 6) { const p = sim.p, r = sim.r; for (let i = 0; i < sim.n; i++) { const x = p[i * 3], z = p[i * 3 + 2];
          if (p[i * 3 + 1] - (r[i] || 0) <= Math.max(W.terrainH(x, z), wl(x, z))) { R.touch = Object.assign(snap(), { node: i }); break; } } }
        if (!R.crash && (Math.round(t * 60) % 3 === 0)) { R.ring.push(snap()); if (R.ring.length > 40) R.ring.shift();
          const D = sim.damage ? sim.damage() : null; if (D && (D.crashed || (D.gPeak || 0) > 8)) R.crash = Object.assign(snap(), { gPeak: +(D.gPeak || 0).toFixed(1), before: R.ring.filter((q, k) => k % 10 === 0 || k === R.ring.length - 1) }); }
      }; return sim; };
    let PA = null, simR = null; C.makePilot = (sm, d, w, o) => { const ap = mp0(sm, d, w, o); PA = { ap, sim: sm, prev: null, flare: null }; simR = sm; return ap; };
    { const mk1 = C.makeSim; C.makeSim = (d, w) => { const sm = mk1(d, w), st = sm.step; sm.step = dt => { st.call(sm, dt); const P = PA; if (!P || P.sim !== sm) return; const ph = P.ap.phase;
      if (ph === 'FLARE' && !P.flare) { const cg = sm.cgPos(), p = sm.p, r = sm.r; let lo = Infinity; for (let i = 0; i < sm.n; i++) lo = Math.min(lo, p[i * 3 + 1] - (r[i] || 0));
        const pick = q => { try { return JSON.parse(JSON.stringify(q, (k, v) => typeof v === 'number' ? +v.toFixed(2) : v)); } catch (e) { return String(e && e.message); } };
        P.flare = { t: +P.ap.t.toFixed(2), before: P.prev, cgY: +cg[1].toFixed(2), cgOverLowest: +(cg[1] - lo).toFixed(2), groundUnder: +W.terrainH(cg[0], cg[2]).toFixed(2), waterUnder: +wl(cg[0], cg[2]).toFixed(2),
          toElev: b.elev, toGround: +W.terrainH(b.x, b.z).toFixed(2), toWater: +wl(b.x, b.z).toFixed(2), s: +FB.s(cg[0], cg[2]).toFixed(1), c: +FB.c(cg[0], cg[2]).toFixed(1),
          rpm: sm.out && sm.out.rpm, status: pick(P.ap.status), tdInfo: pick(P.ap.tdInfo), restAlt: P.ap.restAlt, refAlt: P.ap.refAlt, altRef: P.ap.altRef, dbg: JSON.stringify(pick(P.ap.dbg)).slice(0, 600) }; }
      if (ph === 'DOWNWIND' && P.dw == null) P.dw = P.ap.t; if (ph !== 'FLARE') P.prev = ph; }; return sm; }; }
    let Rr = null, err = null; const t0 = Date.now();
    try { Rr = TR.flyTour(C, W, TR.defOf(C, PT, TR.BUILDS.floats.key), [from, to], {}); } catch (e) { err = String(e && e.message || e).slice(0, 160); }
    C.makeSim = mk0; C.makePilot = mp0;
    const L = Rr && Rr.legs[0];
    console.log(`CRASH ${from} -> ${to}: ${err ? 'THREW ' + err : (L.ok ? 'ok' : 'NOT ok') + ', outcome ' + L.outcome + ', landed on ' + L.landedOn + ', phases ' + (L.phases || []).join('>') + ', arr ' + JSON.stringify(L.arr) + ', damage ' + JSON.stringify(L.damage)} [${((Date.now() - t0) / 1000).toFixed(0)} s]`);
    console.log(`CRASH ${from} -> ${to} FIRST TOUCH ${JSON.stringify(rec && rec.touch)}`);
    console.log(`CRASH ${from} -> ${to} AT FLARE ${JSON.stringify(PA && PA.flare)}`);
    if (PA) { const V = PA.ap.report.verdicts, tE = PA.ap.t, iD = (PA.ap.report.phases || []).indexOf('DOWNWIND'); const mo = V.filter(v => /motor-off|engine|glide|flare-guard|starv/.test(v.code + ' ' + (v.note || '')));
      console.log(`CRASH ${from} -> ${to} SAYS ${V.length} in all, motor-off/engine/glide/flare-guard/starved: ${mo.length ? JSON.stringify(mo) : 'none'}`);
      for (const v of V.filter(v => v.t >= Math.min(tE - 60, PA.dw == null ? Infinity : PA.dw))) console.log(`CRASH ${from} -> ${to}   say ${JSON.stringify(v)}`); }
    console.log(`CRASH ${from} -> ${to} AT THE CRASH ${JSON.stringify(rec && rec.crash && Object.assign({}, rec.crash, { before: undefined }))}`);
    if (rec && rec.crash) for (const q of rec.crash.before) console.log(`CRASH ${from} -> ${to}   before ${JSON.stringify(q)}`);
  }
}
console.log('PHANTOM done ' + el());

#!/usr/bin/env node
// _micro_check.js - GATE MICRO (DIRT-STRIP, 2026-11-09): THE BUSH STRIP'S MICRO-HEIGHT (src/core/26b_strip_micro.js and
// the `micro` modifier 27_premises composes from a runway record's `micro`).
//
//   1 OFF IS OFF: Jolene as shipped composes no micro modifier and publishes nothing; a strip given `micro: { chaos: 0 }`
//     composes the same ground, bit for bit (Object.is), at 3000 points on and around it.
//   2 THE FIELD: deterministic; exactly 0 outside the box, at the ends and on the last half metre inside the edges; under
//     its declared ceiling everywhere sampled; the roughness's standard deviation inside ISO 8608's class for its chaos
//     (C 0.4: 0.5-2 cm, E 0.8: 2.5-7 cm); potholes only inside the edge taper, more of them in the wheel lanes.
//   3 THE WORLD CARRIES IT (WYSIWYG's one source): Jolene with strip 12 (w7) at chaos 0.8 - terrainH there minus the
//     shipped terrainH is STRIP_MICRO.at to the raster's lattice (1.5 cm, the bilinear 0.25 m cell on a 1 m octave),
//     the premises' analytic path to 1e-9; nothing moves off the strip's box.
//   4 THE CEILING: the premises' hMaxRect over 400 small rectangles on the bumpy strip is >= every terrainH sampled in
//     them (the solver's ground skip stays exact).
//   5 PUDDLES: none with `puddles` 0 or a dry soil; with puddles 1 and wet 0.9 on a flat strip some, each no deeper than
//     its hole; none on a 5 % strip (water runs off).
//   6 THE GEAR RIDES IT: the user's Cub taxied at ~10 m/s down a straight strip (the flat field + the field), chaos
//     0 (the flat), 0.4, 0.8, 1.0: upright, undamaged, no node under the ground; the CG's vertical acceleration grows with
//     chaos (the bumps are felt) and the flat run feels none.
//
// node tools/_micro_check.js [--verbose]        -> GATE MICRO: PASS|FAIL
'use strict';
const fs = require('fs'), path = require('path');
const T = __dirname, ROOT = path.join(T, '..');
const C = require(path.join(T, 'flight_core.js'));
const SM = C.STRIP_MICRO;
const VERB = process.argv.includes('--verbose');
let fails = 0;
const verdict = (ok, line) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + line); };
const rng = (s => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; })(12345);
if (!SM) { console.log('FAIL STRIP_MICRO is not exported'); console.log('GATE MICRO: FAIL'); process.exit(1); }

// ---- 1. OFF IS OFF -------------------------------------------------------------------------------------------------
const IN = require('./island_node.js');
const FIX = JSON.parse(fs.readFileSync(path.join(T, 'fixtures', 'island_jolene.json'), 'utf8'));
// THE SHIPPED RECORD IS BUMPY WHERE THE PILOT VETTED IT (DIRT-STRIP chaos-on: w3 0.20, w8 0.40, the user's 9 Nov; every other
// strip flat, the mine strip above all): checked here, then every strip's micro taken out (FIX0) - the sections below judge
// the field on w7 against the bare island, as before
const world = J => IN.islandWorld('jolene', { premises: JSON.stringify(J) });
{
  // (AFB-0220, 13 Nov, Pilot via A0: xw_rough - Jolene 02/20's rough lane, firm mud - at 0.55 VETTED "for the stock build, Cub, C172
  //  (list:50) and Jodel only (the four tools/afb0220_ap_probe.js flew); a card that hasn't flown it isn't vetted")
  //  (A0's RULING, 13 Nov: on its firm mud the C172 REJECTS a take-off off the lane - ROLL > ABORT > STOPPED, no damage - and lands
  //  there fine off w2: correct behaviour for the STOL-practice side, the same rule as the TAIL / TOUR refusals; GATE AFB0220 10)
  // (BUMPINESS, the user 16 Nov ~23:00 - the owner's re-pin, DIRT-STRIP: red marks on the Jolene Airstrips table, a dot = 0.2 chaos,
  //  "dirt runways come with a default 2 as base bumpiness"; then 17 Nov: "test the strips with the new settings, especially the
  //  harshest ones" - flown on flight_script.js 17 Nov 01:00-02:30, Cub / Jodel / C172 refit / Carbon Cub SS on w4 0.2, w7 0.4,
  //  w1 0.6, w6 0.8: the Cub clears 0.2-0.6, the Carbon Cub SS clears 0.8, the Jodel and the C172 fail some - the user's wish: "we
  //  just measure, and we hope that some can't"; page SvVC49X8qU65hMUy1Gixah). HOME stays flat; xw_rough keeps its 0.55
  // (RE-PINNED 30 Nov, SCENERY-SHIP-23: the user's Jolene AFB (23) save adds three grass strips at the editor's default, the user's
  //  own rule of 16 Nov - "dirt runways come with a default 2 as base bumpiness": w11 strip 20, w12 The Ridge, w13 Bear Hilltop 0.4,
  //  the user's numbers, not flown yet; its paved w9 / w14 and the lane w10 flat - the editor's rule, the manifest's fieldPatches)
  // (RE-PINNED 15 Dec for map rev 39, hotfix 168 - the user's Jolene AFB (39) save, fixtures/scenery_user_jolene_afb39.json, value for value:
  //  tw_ski 0.2 -> 0.55, w2 0.4 -> 0.6, w15 0.25 -> 0.6, and six strips new to the list: w9 0.45, w14 0.25, w20 0.05, w21 0.4, w22 0.4, w23
  //  0.25. HOME stays off it: the save has 0.05 there, the user, 10 Dec via A0: 'Leave the home runway flat' (scenery_ship_afb39.json). w22
  //  Long Lake is WATER (surface 4): its bumps are in the record and none is built - so the published list is the record's less the water strips)
  // (w15 Plateau Wild Strip: the user's AFB (24) export; RE-PINNED 1 Dec - the user's AFB (30) export, merged on (24): 'give them all various bumpiness, the larger and longer ones being the least bumpy, the shorter, narrower ones being less [read: more] bumpy' - the new unpaved strips graded by size, scenery_ship_afb19.json fieldPatchesWhyMerge30)
  // (THE LIST IS READ FROM THE USER'S SAVES since 20 Dec, A0's map-save pins step 1 - it was typed here and went red on every save: rev 40's
  //  w24 Deer's Bar, 0.75, AFB (41), 79d33e265. From rev 39 on, every ship manifest (fixtures/scenery_ship_afb<N>.json, in order) is laid
  //  over the one before: the runways of the save it names, under the names it gives them (renames), then its fieldPatches, each of which
  //  has its reason written beside it (HOME: micro null, 'Leave the home runway flat'). A strip a save does not have keeps its value from
  //  the save before ('kept'). The record must say exactly that; a bump nobody saved, or one lost on the way, is red)
  const VET = {}, WET = [];
  { const D = path.join(T, 'fixtures'), surf = {};
    const ships = fs.readdirSync(D).map(n => /^scenery_ship_afb(\d+)\.json$/.exec(n)).filter(m => m && +m[1] >= 39).sort((a, b) => a[1] - b[1]);
    for (const m of ships) {
      const man = JSON.parse(fs.readFileSync(path.join(D, m[0]), 'utf8')), save = JSON.parse(fs.readFileSync(path.join(D, 'scenery_user_jolene_afb' + m[1] + '.json'), 'utf8'));
      const put = (id, q) => { if ('micro' in q) { if (q.micro) VET[id] = q.micro.chaos; else delete VET[id]; } if ('surface' in q) surf[id] = +q.surface; };
      for (const q of save.premises.layers.runways) { const id = (man.renames || {})[q.id] || q.id; put(id, { micro: q.micro || null, surface: q.surface }); }
      const ids = new Set(FIX.layers.runways.map(q => q.id));
      for (const id in man.fieldPatches || {}) if (ids.has(id)) put(id, man.fieldPatches[id]);
    }
    for (const id in VET) if (surf[id] === 4) WET.push(id);
    console.log('  the saves read: ' + ships.map(m => 'AFB (' + m[1] + ')').join(', '));
  }
  const recs = FIX.layers.runways.filter(r => r.micro).map(r => r.id + ':' + r.micro.chaos).sort().join(', ');
  world(FIX); const pub = [...SM.live.values()].flat().map(s => s.id).sort().join(', ');
  // (the pairs sorted as the record's are - 'w11:0.4' sorts before 'w1:0.6' as text, as w11 before w1 never does by id)
  const want = Object.keys(VET).map(k => k + ':' + VET[k]).sort().join(', ');
  const wet = FIX.layers.runways.filter(r => r.micro && +r.surface === 4).map(r => r.id).sort().join(', ');
  verdict(recs === want && wet === WET.join(', ') && pub === Object.keys(VET).filter(k => !WET.includes(k)).sort().join(', '), `Jolene as shipped is bumpy at the user's marks (the saves) only: ${recs || 'none'} in the record (want ${want}), ${pub || 'none'} published, none on the water (${wet || 'none'}); the mine strip and the rest flat`);
}
const FIX0 = JSON.parse(JSON.stringify(FIX)); for (const r of FIX0.layers.runways) delete r.micro;
const withMicro = (id, micro) => { const J = JSON.parse(JSON.stringify(FIX0)); const r = J.layers.runways.find(q => q.id === id); r.micro = micro; return J; };
const W0 = world(FIX0);
const A7 = W0.aerodromes.find(a => a.id === 'w7');
const live0 = SM.live.size;
verdict(live0 === 0, `Jolene with every strip's micro taken out publishes none (${live0})`);
const pts = [];
{ const d = [Math.cos(A7.hdg), Math.sin(A7.hdg)], n = [-d[1], d[0]];
  for (let i = 0; i < 3000; i++) { const u = (rng() - 0.5) * (A7.len + 60), v = (rng() - 0.5) * (A7.wid + 40); pts.push([A7.x + d[0] * u + n[0] * v, A7.z + d[1] * u + n[1] * v, u, v]); } }
const H0 = pts.map(p => W0.terrainH(p[0], p[1]));
{
  const Wz = world(withMicro('w7', { chaos: 0, crown: 3, rut: 10 }));
  let diff = 0; pts.forEach((p, i) => { if (!Object.is(Wz.terrainH(p[0], p[1]), H0[i])) diff++; });
  verdict(diff === 0 && SM.live.size === 0, `chaos 0 is off whatever the other knobs say: ${diff} of ${pts.length} points moved, ${SM.live.size} published`);
}

// ---- 2. THE FIELD --------------------------------------------------------------------------------------------------
{
  const S = { c: [100, 50], hdg: 0.7, len: 400, wid: 18 };
  const f8 = SM.field(S, { chaos: 0.8, seed: 3 }, 0), f8b = SM.field(S, { chaos: 0.8, seed: 3 }, 0);
  let det = 0, out = 0, edge = 0, over = 0, nIn = 0;
  for (let i = 0; i < 20000; i++) {
    const u = -20 + rng() * 440, v = (rng() - 0.5) * 30, h = f8.atUV(u, v);
    if (!Object.is(h, f8b.atUV(u, v))) det++;
    const inside = u > 0 && u < S.len && Math.abs(v) < S.wid / 2;
    if (!inside && h !== 0) out++;
    if (inside && S.wid / 2 - Math.abs(v) < 0.5 && Math.abs(h - SM.resolve({ chaos: 0.8 }).crown / 100 * (S.wid * S.wid / 4 - v * v) / S.wid * Math.min(1, 1)) > 0.02) edge++;
    if (h > f8.bound) over++;
    if (inside) nIn++;
  }
  verdict(det === 0, `deterministic: two fields of one record agree bit for bit (${det} differ)`);
  verdict(out === 0, `0 outside the strip's box (${out} of the outside points not 0)`);
  verdict(edge === 0, `on the last half metre inside an edge only the crown (0 at the edge itself): ${edge} points carry bumps`);
  verdict(over === 0, `never over its ceiling ${f8.bound.toFixed(3)} m (${over} over, ${nIn} inside)`);
  const sd = c => { const f = SM.field(S, { chaos: c, crown: 0, rut: 0, holes: 0, hazards: 0, swell: 0, lumps: 0, ruts: 0, seed: 1 }, 0); let a = 0, a2 = 0, k = 0;
    for (let i = 0; i < 20000; i++) { const h = f.atUV(10 + rng() * 380, (rng() - 0.5) * 8); a += h; a2 += h * h; k++; } return Math.sqrt(a2 / k - (a / k) ** 2); };
  const s4 = sd(0.4), s8 = sd(0.8);
  verdict(s4 > 0.005 && s4 < 0.02 && s8 > 0.025 && s8 < 0.07, `ISO 8608 roughness: chaos 0.4 sd ${(s4 * 100).toFixed(2)} cm (class C 0.5-2), 0.8 sd ${(s8 * 100).toFixed(2)} cm (class E 2.5-7)`);
  // the holes: inside the taper, and in the lanes more than not
  const fh = SM.field(S, { chaos: 0.8, seed: 5 }, 0); let nh = 0, lane = 0, badH = 0;
  for (let i = -2; i < S.len / SM.CELL + 2; i++) for (let m = 0; m < 2; m++) { const H = fh.hole(i, m); if (!H) continue; nh++;
    if (Math.abs(Math.abs(H[1]) - 1.098) < 1.0) lane++;
    if (S.wid / 2 - Math.abs(H[1]) - H[7] < SM.EDGE_IN[1] - 1e-9 || H[0] - H[8] < SM.END_IN - 1e-9 || H[0] + H[8] > S.len - SM.END_IN + 1e-9) badH++; }   // (H[7], H[8]: the stretched hole's reach across / along)
  const expect = fh.K.holes * S.len / 100;
  verdict(nh > expect * 0.5 && nh < expect * 1.6 && lane > nh * 0.5 && badH === 0, `potholes: ${nh} on 400 m (expected ~${expect.toFixed(0)}), ${lane} in the wheel lanes, ${badH} reaching the edge taper or the ends`);
}

// ---- 3. THE WORLD CARRIES IT ---------------------------------------------------------------------------------------
const MICRO8 = { chaos: 0.8, seed: 2 };
const W8 = world(withMicro('w7', MICRO8));
{
  const pub = SM.live.size;
  let worst = 0, offBox = 0, nOn = 0, maxDh = 0;
  pts.forEach((p, i) => {
    const h = W8.terrainH(p[0], p[1]), m = SM.at(p[0], p[1]), dh = h - H0[i];
    const inBox = Math.abs(p[2]) < A7.len / 2 && Math.abs(p[3]) < A7.wid / 2;
    if (!inBox && dh !== 0) offBox++;
    if (inBox) { nOn++; worst = Math.max(worst, Math.abs(dh - m - SM.stoneAt(p[0], p[1]))); maxDh = Math.max(maxDh, Math.abs(dh)); }
  });
  verdict(pub === 1, `the bumpy strip is published (${pub})`);
  verdict(worst < 0.015 && maxDh > 0.03, `terrainH on w7 = the shipped ground + STRIP_MICRO.at + the stones' bodies to ${(worst * 1000).toFixed(1)} mm (the raster's lattice; ${nOn} points, bumps to ${(maxDh * 100).toFixed(1)} cm)`);
  verdict(offBox === 0, `off the strip's box nothing moved (${offBox} points)`);
  const P8 = W8.premises && W8.premises.overlay, P0b = W0.premises && W0.premises.overlay;
  if (P8 && P0b && P8.terrainAt) {
    let w2 = 0; pts.forEach(p => { const a = P8.terrainAt(p[0], p[1]); const inBox = Math.abs(p[2]) < A7.len / 2 && Math.abs(p[3]) < A7.wid / 2; if (inBox) { const b = P0b.terrainAt(p[0], p[1]); w2 = Math.max(w2, Math.abs(a - b - SM.at(p[0], p[1]))); } });
    verdict(w2 < 1e-9, `the analytic path: the premises' terrainAt carries the field exactly (${w2.toExponential(1)} m)`);
  } else console.log('NOTE the world exposes no premises object here: the analytic check is skipped');
  // ---- 4. THE CEILING
  const GM = W8.groundMaxRect;
  if (GM) {
    let bad = 0;
    for (let i = 0; i < 400; i++) {
      const p = pts[(i * 7) % pts.length], s = 0.5 + rng() * 3;
      const H = GM(p[0] - s, p[1] - s, p[0] + s, p[1] + s);
      for (let k = 0; k < 12; k++) { const x = p[0] - s + rng() * 2 * s, z = p[1] - s + rng() * 2 * s; if (W8.terrainH(x, z) > H) { bad++; break; } }
    }
    verdict(bad === 0, `the ground's ceiling holds over the bumps: ${bad} of 400 rectangles have a point above groundMaxRect`);
  } else console.log('NOTE the island world declares no groundMaxRect: the ceiling check is skipped');
}

// ---- 3b. THE STONES' BODIES (the user, 9 Nov 21:55: "on the collision model ... any very simple volume that will collide
// nicely ... you shouldn't have like 10 centimeters difference") ------------------------------------------------------
{
  let S7 = null; for (const L of SM.live.values()) for (const s of L) if (s.id === 'w7') S7 = s;
  const R7 = SM.rocksOf('w7'), f7 = S7 && S7.f, hw = A7.wid / 2;
  const bad = R7.filter(r => r[2] < 0.069 || r[2] > 0.271 || Math.abs(r[1]) + r[2] > hw - 0.15 || (f7.ways.length && f7.waysAt(r[0], r[1])[1] > 0.3)).length;
  // the stones grow with chaos (the Pilot's bar, 10 Nov): x 0.35 at 0 .. 1 from 0.8 - on an 18 m strip at 0.2 none wider than 2 x 0.27 x 0.51
  { const sz = c => { const F = SM.field({ c: [0, 0], hdg: 0, len: 400, wid: 18 }, { chaos: c, seed: 3 }, 0); return F.bigRocks().reduce((m, r) => Math.max(m, r[2]), 0); };
    const k2 = 0.35 + 0.65 * 0.2 / 0.8, m2 = sz(0.2), m8 = sz(0.8);
    verdict(m2 > 0 && m2 <= 0.27 * k2 + 1e-9 && m8 > m2, `the stones grow with chaos: the widest ${(2 * m2 * 100).toFixed(0)} cm at 0.2 (cap ${(2 * 0.27 * k2 * 100).toFixed(0)}), ${(2 * m8 * 100).toFixed(0)} cm at 0.8`); }
  // the clear band (the Pilot's bar, 10 Nov): at any chaos, on a narrow and a wide strip, no stone reaching within BAND_V of the
  // centreline stands over BAND_H; outside it the full sizes stay
  { let inMax = 0, inN = 0, outMax = 0;
    for (const c of [0.2, 0.8, 1.0]) for (const wid of [9, 18]) for (const seed of [3, 7, 11]) {
      for (const len of [600, 250]) { const F = SM.field({ c: [0, 0], hdg: 0, len, wid }, { chaos: c, seed }, 0), pad = 66 * (len < 300 ? Math.max(0.3, len / 440) : 1) + 4;
        if (Math.abs(F.PAD_L - pad) > 1e-9) { inMax = Infinity; continue; }
        for (const r of F.bigRocks()) { const h = SM.STONE_H * r[2];   // (and the turnaround pads, the Pilot 10 Nov: each end to 66 kIn + 4 m in)
          if (Math.abs(r[1]) - r[2] < SM.BAND_V || r[0] - r[2] < pad || r[0] + r[2] > len - pad) { inN++; inMax = Math.max(inMax, h); } else outMax = Math.max(outMax, h); } } }
    verdict(inMax <= SM.BAND_H + 1e-9 && outMax > SM.BAND_H, `the clear band and the end pads: ${inN} stones reach within ${SM.BAND_V} m of the centreline or into a pad (70 m on a 600 m strip, 41 m on 250 m), the tallest ${(inMax * 100).toFixed(1)} cm proud (cap ${(SM.BAND_H * 100).toFixed(1)} cm); outside, up to ${(outMax * 100).toFixed(1)} cm`); }
  verdict(R7.length > 200 && bad === 0, `the stones on w7 at chaos 0.8: ${R7.length}, 14-54 cm across, whole inside the strip, none in a rut (${bad} not)`);
  // the wheels' ground carries each body EXACTLY (not the raster's 0.25 m lattice); the drawn ground carries none
  const d = [Math.cos(A7.hdg), Math.sin(A7.hdg)], n = [-d[1], d[0]];
  let hits = 0, top = 0, worstW = 0, worstD = 0, own = 0, ceil = 0;
  for (let i = 0; i < 20000; i++) {
    const u = (rng() - 0.5) * (A7.len - 10), v = (rng() - 0.5) * (A7.wid - 0.4), x = A7.x + d[0] * u + n[0] * v, z = A7.z + d[1] * u + n[1] * v;
    const st = SM.stoneAt(x, z); if (!(st > 0.02)) continue;
    hits++; top = Math.max(top, st);
    const h = W8.terrainH(x, z), g = W0.terrainH(x, z) + SM.at(x, z);
    worstW = Math.max(worstW, Math.abs(h - g - st)); worstD = Math.max(worstD, Math.abs(h - W8.stoneH(x, z) - g));
    if (W8.stoneH(x, z) !== st) own++;
    if (W8.groundMaxRect(x - 0.1, z - 0.1, x + 0.1, z + 0.1) < h) ceil++;
  }
  // (SCENERY-SHIP-30, 1 Dec: the user's AFB (30) made w7, the strip these sections judge, 5 m wide - inside the 3 m clear band each side a
  //  stone stands at most its cap (6 cm), so on a strip that narrow the tallest body asked is the cap; the wheels-carry-it law unchanged)
  const topNeed = A7.wid / 2 > SM.BAND_V + 0.3 ? 0.1 : 0.9 * SM.BAND_H;   // (the samples' tallest: 90 % of the cap)
  verdict(hits > 30 && worstW < 0.015 && top >= topNeed, `the wheels feel them: terrainH = the ground + the stone's body to ${(worstW * 1000).toFixed(1)} mm at ${hits} points on stones (bodies to ${(top * 100).toFixed(1)} cm)`);
  verdict(worstD < 0.015 && own === 0, `the drawn ground (terrainH - stoneH) carries none of them: ${(worstD * 1000).toFixed(1)} mm (${own} where stoneH is not the field's)`);
  verdict(ceil === 0, `the ground's ceiling holds over the stones (${ceil} under)`);
}

// ---- 5. PUDDLES ----------------------------------------------------------------------------------------------------
{
  const S = { c: [0, 0], hdg: 0, len: 300, wid: 14 };
  const scan = (f, wet) => { let n = 0, bad = 0; for (let i = 0; i < 30000; i++) { const x = -150 + rng() * 300, z = (rng() - 0.5) * 14, w = f.puddleAt(x, z, wet); if (w > 0) n++; if (w > f.K.holeDepth / 100 + 1e-9 || w < 0) bad++; } return [n, bad]; };
  const f0 = SM.field(S, { chaos: 0.8, seed: 4 }, 0), f1 = SM.field(S, { chaos: 0.8, puddles: 1, seed: 4 }, 0), fs5 = SM.field(S, { chaos: 0.8, puddles: 1, seed: 4 }, 0.05);
  const a = scan(f0, 0.9), b = scan(f1, 0), c = scan(f1, 0.9), d = scan(fs5, 0.9);
  verdict(a[0] === 0 && b[0] === 0, `no puddle with puddles 0 (${a[0]}) or a dry soil (${b[0]})`);
  verdict(c[0] > 30 && c[1] === 0, `puddles 1, wet 0.9: water in ${c[0]} of 30000 points, never deeper than its hole (${c[1]})`);
  verdict(d[0] === 0, `none on a 5 % strip (${d[0]})`);
}

// ---- 6. THE GEAR RIDES IT ------------------------------------------------------------------------------------------
{
  const LB = require('./_load_build.js');
  const SPEC = LB.loadBuild('builds/cub_2026-09-20_corrected.json').spec;
  const hdgOf = sim => { const a = sim.axes()[0]; return Math.atan2(-a[2], -a[0]); };
  const wrap = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
  function taxi(chaos, ground) {
    const def = C.buildGen(JSON.parse(JSON.stringify(SPEC)));
    const W = { f: null, terrainH(x, z) { return this.f ? this.f.at(x, z) + this.f.stoneAt(x, z) : 0; }, waterH: () => -1e9, surface: () => 6, trees: [], treesNear: (x, z, q) => { q.length = 0; return q; } };
    W.terrainH = W.terrainH.bind(W);
    const sim = C.makeSim(def, W);
    sim.reset(0); if (sim.stance) sim.stance();
    if (sim.setEngine && sim.eng) for (let i = 0; i < sim.eng.length; i++) sim.setEngine(i, { key: 'both', running: true });
    for (let f = 0; f < 180; f++) sim.step(1 / 60);
    const h0 = hdgOf(sim), cg0 = sim.cgPos(), ux = Math.cos(h0), uz = Math.sin(h0);
    // the strip ahead: from 5 m behind the CG, 400 m long, 14 m wide, along the heading
    if (ground) W.f = ground(cg0, ux, uz); else if (chaos > 0) W.f = C.STRIP_MICRO.field({ c: [cg0[0] + ux * 195, cg0[2] + uz * 195], hdg: h0, len: 400, wid: 14 }, { chaos, seed: 9 }, 0);
    let eP = 0, vy = sim.cgVel()[1], a2 = 0, aMax = 0, n = 0, under = 0, roll = 0, air = 0, dist = 0;
    for (let k = 0; k < 60 * 50; k++) {
      const e = wrap(hdgOf(sim) - h0), de = (e - eP) * 60; eP = e;
      const v = sim.cgVel(), V = Math.hypot(v[0], v[2]);
      Object.assign(sim.ctl, { thr: Math.max(0, Math.min(1, 0.25 + 0.4 * (10 - V))), brake: 0, brakeD: 0, dr: Math.max(-1, Math.min(1, 3 * e + 1.2 * de)), de: 0.3, da: 0 });
      sim.step(1 / 60);
      const cg = sim.cgPos(); dist = (cg[0] - cg0[0]) * ux + (cg[2] - cg0[2]) * uz;
      if (k > 240 && dist > 20 && dist < 360) {
        const vy1 = sim.cgVel()[1], ay = (vy1 - vy) * 60; a2 += ay * ay; aMax = Math.max(aMax, Math.abs(ay)); n++;
        if (sim.wheelsOnGround() === 0) air++;
        const ax = sim.axes(); roll = Math.max(roll, Math.abs(Math.asin(Math.max(-1, Math.min(1, ax[2][1])))));   // axes(): [aft, up, right]
      }
      vy = sim.cgVel()[1];
      for (let i = 0; i < sim.n; i++) { const y = sim.p[i * 3 + 1], g = W.terrainH(sim.p[i * 3], sim.p[i * 3 + 2]); if (y < g - 0.15) { under++; break; } }
      if (dist > 380) break;
    }
    const D = sim.damage ? sim.damage() : null;
    const broke = D ? D.breaks : 0, yields = D ? D.yields : 0;
    return { chaos, rms: Math.sqrt(a2 / Math.max(1, n)), aMax, air: air / 60, roll: roll * 57.3, under, broke, yields, dist };
  }
  const R = [0, 0.4, 0.8, 1.0].map(c => taxi(c));   // (not .map(taxi): its index is no ground)
  for (const r of R) console.log(`  taxi chaos ${r.chaos}: ${r.dist.toFixed(0)} m, vertical accel rms ${r.rms.toFixed(2)} m/s2 (peak ${r.aMax.toFixed(1)}), airborne ${r.air.toFixed(2)} s, roll ${r.roll.toFixed(1)} deg, under-ground frames ${r.under}, breaks ${r.broke}, yields ${r.yields}`);
  verdict(R.every(r => r.dist > 300 && r.under === 0 && !r.broke && r.roll < 25), `the Cub taxies 300 m+ over every chaos upright, undamaged, never under the ground`);
  // 6b THE STONES HIT (the user, 9 Nov 21:55): a row of 40 cm stones (R 0.2, 15 cm of body) across the way 40 m ahead, every
  // 45 cm from 2.5 m left to 2.5 m right - a wheel meets one: upright, undamaged, nothing under the ground, the jolt felt
  const rowOf = (cg0, ux, uz) => { const c = [cg0[0] + ux * 40, cg0[2] + uz * 40], SH = C.STRIP_MICRO.STONE_H, Rs = 0.2;
    return { at: () => 0, stoneAt(x, z) { const a = (x - c[0]) * ux + (z - c[1]) * uz, b = -(x - c[0]) * uz + (z - c[1]) * ux;
      if (Math.abs(a) > Rs) return 0; const k = Math.round(b / 0.45); if (Math.abs(k) > 5) return 0; const q2 = (a * a + (b - k * 0.45) * (b - k * 0.45)) / (Rs * Rs); return q2 < 1 ? SH * Rs * (1 - q2) : 0; } }; };
  const RS = taxi(0, rowOf);
  console.log(`  taxi through a row of stones: ${RS.dist.toFixed(0)} m, vertical accel peak ${RS.aMax.toFixed(1)} m/s2 (the flat's ${R[0].aMax.toFixed(1)}), roll ${RS.roll.toFixed(1)} deg, under ${RS.under}, breaks ${RS.broke}, yields ${RS.yields}`);
  verdict(RS.dist > 300 && RS.under === 0 && !RS.broke && RS.roll < 25 && RS.aMax > R[0].aMax + 1.5, `the Cub through a row of 40 cm stones: upright, undamaged, never under, the jolt felt (${RS.aMax.toFixed(1)} against ${R[0].aMax.toFixed(1)} m/s2 flat)`);
  verdict(R[0].rms < 0.3 && R[1].rms > R[0].rms * 2 && R[2].rms > R[1].rms && R[3].rms > R[2].rms, `the bumps are felt and grow with chaos: rms ${R.map(r => r.rms.toFixed(2)).join(' < ')} m/s2`);
}

// ---- 7. THE DRAWN RIBBON IS THE WHEELS' GROUND ---------------------------------------------------------------------
{
  const THREE = require('../vendor/three.min.js'), PAV = require('../src/viewer/pavement.js');
  const G8 = (x, z) => W8.terrainH(x, z) - W8.stoneH(x, z);   // the drawn ground: the wheels' less the stones' bodies (render_world's heightAt)
  const ribbon = (rmin, rminV) => {
    const g = PAV.stripGeometry(THREE, { len: A7.len, wid: A7.wid, hdg: A7.hdg, cx: A7.x, cz: A7.z, shoulderW: 3, cls: 'dirt', seed: 1, heightAt: G8, lift: 0.07, resU: 6, resV: 3, sinkD0: 0.8, refineMin: rmin, refineMinV: rminV });
    const pos = g.attributes.position.array, pav = g.attributes.aPav.array, nV = g.userData.pav.rows, nU = g.userData.pav.cols;
    const U = [], V = []; for (let i = 0; i < nU; i++) U.push(pav[(i * nV) * 4]); for (let j = 0; j < nV; j++) V.push(pav[j * 4 + 1]);
    const find = (A, x) => { let lo = 0, hi = A.length - 2; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (A[m] <= x) lo = m; else hi = m - 1; } return lo; };
    // its OWN sample (DIRT-STRIP 10 Nov): the shared rng moved with every section added before this one, and the 6000 points' worst
    // with it (17 -> 33 mm, the same ribbon)
    const errs = [], rng7 = (s => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; })(70707);
    for (let k = 0; k < 6000; k++) {
      const u = 6 + rng7() * (A7.len - 12), v = (rng7() - 0.5) * (A7.wid - 5);
      const i = find(U, u), j = find(V, v), fu = (u - U[i]) / (U[i + 1] - U[i]), fv = (v - V[j]) / (V[j + 1] - V[j]);
      const y = (a) => pos[a * 3 + 1], a = i * nV + j, b = a + nV;
      // the builder's split: (a, b, a + 1) and (a + 1, b, b + 1)
      const yi = fu + fv <= 1 ? y(a) + (y(b) - y(a)) * fu + (y(a + 1) - y(a)) * fv : y(b + 1) + (y(a + 1) - y(b + 1)) * (1 - fu) + (y(b) - y(b + 1)) * (1 - fv);
      const xw = (pos[a * 3] + (pos[b * 3] - pos[a * 3]) * fu + (pos[(a + 1) * 3] - pos[a * 3]) * fv), zw = (pos[a * 3 + 2] + (pos[b * 3 + 2] - pos[a * 3 + 2]) * fu + (pos[(a + 1) * 3 + 2] - pos[a * 3 + 2]) * fv);
      errs.push(Math.abs(yi - G8(xw, zw)));
    }
    errs.sort((p, q) => p - q);
    return { verts: nU * nV, p50: errs[errs.length >> 1], p99: errs[Math.floor(errs.length * 0.99)], max: errs[errs.length - 1] };
  };
  const r0 = ribbon(0), r1 = ribbon(C.STRIP_MICRO.REFINE_MIN, C.STRIP_MICRO.REFINE_MIN_V);
  console.log(`  the ribbon over w7 at chaos 0.8 (1020 x 9 m): rows as before ${r0.verts} vertices, drawn - wheels p50 ${(r0.p50 * 1000).toFixed(1)} p99 ${(r0.p99 * 1000).toFixed(1)} max ${(r0.max * 1000).toFixed(1)} mm; refined to ${C.STRIP_MICRO.REFINE_MIN} m ${r1.verts} vertices, p50 ${(r1.p50 * 1000).toFixed(1)} p99 ${(r1.p99 * 1000).toFixed(1)} max ${(r1.max * 1000).toFixed(1)} mm`);
  // the worst (10 Nov, 3 x 60 000 points on the 5 cm rows: 22, 29, 31 mm; the gate's 6000 read 17-33 by the sample) is a ruts' 10 cm
  // wall between two rows - 40 mm bounds it with room; p99 (8 mm, steady) is the ribbon's measure
  verdict(r1.p99 < 0.01 && r1.max < 0.04 && r1.verts < 300000, `the drawn ribbon is the wheels' ground: p99 ${(r1.p99 * 1000).toFixed(1)} mm (< 10), max ${(r1.max * 1000).toFixed(1)} mm (< 40: a rut's wall between two rows), ${r1.verts} vertices (< 300 k: the rut walls' 5 cm rows, DIRT-STRIP 9 Nov)`);
  // 7b. BUMP-DETAIL (WS-298; THE USER 14 Dec via A0: the bump detail ladder): the graphics row 'bumps' widens the rows x2 (current) or x4
  // (retro / laptop / phone); visual only - the wheels read terrainH. The gap drawn vs felt per rung is pinned. The limits come from the
  // drift study (D:/Dev/_tmp/world/rf32/drift.js, a w2-like strip at chaos 0.6 on a grid: p99 / max 0.2 / 0.9 cm today, 0.6 / 1.9 at x2,
  // 1.8 / 5.5 at x4): the same growth over today's ceiling above (p99 < 10 mm, max < 40 mm), so p99 x3 / max x2.1 at x2 and p99 x9 / max x6.1
  // at x4, on this w7 at chaos 0.8. Every rung stays refined: x4 has more rows than the plain form (pavement refineAxis caps a rung's spacing at REFINE.min 0.75 m: x4 along is 0.75, not 1.2)
  {
    const rg = [2, 4].map(k => Object.assign({ k }, ribbon(C.STRIP_MICRO.REFINE_MIN * k, C.STRIP_MICRO.REFINE_MIN_V * k)));
    const lim = { 2: [0.030, 0.085], 4: [0.090, 0.245] }, mm = x => (x * 1000).toFixed(1);
    for (const r of rg) console.log(`  rung x${r.k} (${Math.min(C.STRIP_MICRO.REFINE_MIN * r.k, 0.75).toFixed(2)} m x ${(C.STRIP_MICRO.REFINE_MIN_V * r.k * 100).toFixed(0)} cm): ${r.verts} vertices, drawn - wheels p50 ${mm(r.p50)} p99 ${mm(r.p99)} max ${mm(r.max)} mm`);
    const ok7b = rg.every(r => r.p99 < lim[r.k][0] && r.max < lim[r.k][1]) && r1.verts > rg[0].verts && rg[0].verts > rg[1].verts && rg[1].verts > r0.verts;
    verdict(ok7b, `the bump ladder: the drawn-vs-felt gap per rung within the drift study's growth - x2 p99 ${mm(rg[0].p99)} (< 30) max ${mm(rg[0].max)} (< 85) mm, x4 p99 ${mm(rg[1].p99)} (< 90) max ${mm(rg[1].max)} (< 245) mm; vertices x1 ${r1.verts} > x2 ${rg[0].verts} > x4 ${rg[1].verts} > the plain form ${r0.verts} (every rung refined)`);
  }
}

// ---- 8. THE HAZARDS: avoidable, never across --------------------------------------------------------------------------
{
  let bad = [], n = 0, counts = [];
  for (const c of [0.1, 0.3, 0.6, 0.9]) for (const [len, wid] of [[150, 12], [216, 8], [1020, 9], [543, 18]]) for (let seed = 0; seed < 6; seed++) {
    const f = SM.field({ c: [0, 0], hdg: 0.4, len, wid }, { chaos: c, seed }, 0), hw = wid / 2;
    counts.push(f.hazards.length);
    for (const H of f.hazards) {
      n++;
      const side = Math.sign(H[1]), inner = Math.abs(H[1]) - H[2], outer = Math.abs(H[1]) + H[2];
      if (inner < 0.3 - 1e-9 || outer > hw - 0.5 + 1e-9) bad.push(`len ${len} wid ${wid} chaos ${c}: |v| ${inner.toFixed(2)}..${outer.toFixed(2)}`);
      if (H[0] - H[2] * H[4] < SM.END_IN - 1e-9 || H[0] + H[2] * H[4] > len - SM.END_IN + 1e-9) bad.push(`len ${len}: u ${H[0].toFixed(1)} R ${H[2].toFixed(2)} past the ends`);
      // the clean line: on the other side, from the centreline to the edge taper, no hazard height at all
      for (let k = 0; k <= 20; k++) { const v = -side * (hw - 0.5) * k / 20; for (let du = -H[2]; du <= H[2]; du += 0.25) { const q = f.atUV(H[0] + du, v); const qn = SM.field({ c: [0, 0], hdg: 0.4, len, wid }, { chaos: c, seed, hazards: 0 }, 0).atUV(H[0] + du, v); if (q !== qn) { bad.push(`clean side moved at u ${(H[0] + du).toFixed(1)} v ${v.toFixed(2)}`); k = 99; break; } } }
    }
  }
  const byC = c => counts.slice({ 0.1: 0, 0.3: 24, 0.6: 48, 0.9: 72 }[c], { 0.1: 24, 0.3: 48, 0.6: 72, 0.9: 96 }[c]);
  verdict(bad.length === 0 && n > 50, `${n} hazards over 4 chaos x 4 strips x 6 seeds: inside 0.3 m of the centreline to 0.5 m of the edge on ONE side, clear of the ends, the other half untouched${bad.length ? ': ' + bad.slice(0, 3).join(' | ') : ''}`);
  verdict(byC(0.1).every(k => k === 0) && byC(0.3).every(k => k <= 1) && byC(0.9).some(k => k === 3), `how many: none at chaos 0.1, at most 1 at 0.3, 3 at 0.9 where they fit (${[0.1, 0.3, 0.6, 0.9].map(c => byC(c).join('')).join(' / ')})`);
  // a hazard hole holds water
  let wet = 0; for (let seed = 0; seed < 12; seed++) { const f = SM.field({ c: [0, 0], hdg: 0, len: 600, wid: 18 }, { chaos: 0.9, puddles: 1, holes: 0, seed }, 0); for (const H of f.hazards) if (H[3] < 0 && f.puddleAt(H[0] - 300, H[1], 0.9) > 0) wet++; }
  verdict(wet > 0, `a hazard's hole holds water when the soil is wet (${wet} of the holes tried, no potholes on)`);
}

// ---- 9. THE SHADER READS THE SAME FIELD --------------------------------------------------------------------------------
{
  const PAV = require('../src/viewer/pavement.js'), G = PAV.GLSL.common + PAV.GLSL.map;
  const need = ['0x27d4eb2du', '0x165667b1u', '0x2f6b4c13u', '0x2c1b3c6du', '0x297a2d39u', 'float(h >> 8u) / 16777216.0',
    'pmH(i, m, sd + 11) >= uMicro.y', 'float R = 0.5 + 0.6 * pmH(i, m, sd + 12), hu = (float(i) + 0.15 + 0.7 * pmH(i, m, sd + 13)) * 6.0;',
    'float lim = halfW - 2.5 - eV;', 'float ea = 1.0 + 1.2 * pmH(i, m, sd + 18), th = (pmH(i, m, sd + 19) - 0.5) * 1.05, cth = cos(th), sth = sin(th);', 'float eV = R * sqrt(ea * ea * sth * sth + cth * cth), eU = R * sqrt(ea * ea * cth * cth + sth * sth);',
    'float r = length(vec2(xy.x / ea, xy.y)) * (1.0 + 0.32 * (0.5 + 0.5 * pmNoise(dd / R * 1.7 + vec2(float(i) * 7.3, float(m) * 3.1), sd + 21)));', 'float aH = 1.0 + 0.6 * pmH(j, 0, sd + 37);', 'max(0.0, max(-wy.x, 0.0) - uMicro3.x * (1.0 - 0.35 * fillM))', 'pmH(i, m, sd + 14) < 0.667 ? (pmH(i, m, sd + 15) < 0.5 ? -1.0 : 1.0) * 1.098 + (pmH(i, m, sd + 16) - 0.5) * 2.0 * sig : (pmH(i, m, sd + 16) - 0.5) * 2.0 * lim;',
    'float D = uMicro.z * (0.5 + 0.5 * pmH(i, m, sd + 17));', 'float R = 1.5 + 1.5 * pmH(j, 0, sd + 32);', 'r += swA * (0.7 * pmNoise(vec2(u, v) / 25.0, sd + 201) + 0.3 * pmNoise(vec2(u, v) / 12.0, sd + 202));', 'float room = halfW - 0.5 - 0.3 - 2.0 * R;',
    'len * (0.05 + 0.9 * (float(j) + 0.2 + 0.6 * pmH(j, 0, sd + 31)) / uMicro2.y)', '(pmH(j, 0, sd + 35) < 0.5 ? -1.0 : 1.0) * (0.3 + R + max(0.0, room) * pmH(j, 0, sd + 36))',
    'uMicro2.z * (0.7 + 0.3 * pmH(j, 0, sd + 34)) * (pmH(j, 0, sd + 33) < 0.6 ? 1.0 : -1.0)', 'r += uMicro2.x * sqrt(lam) * pmNoise(vec2(u, v) / lam, sd + 101 + k);',
    'gMicH = pvHoles(u, -v, halfW, 2.0 * halfL, fillM);',
    // (RUTS FIRST, 9 Nov) the ways, the lumps and the stones
    'float vc = (pmH(0, 0, sd + 401) - 0.5) * 2.0 * room * 0.35;', 'W = vec4(0.78 + 0.10 * pmH(0, 1, sd + 401), 0.15, rutsD, 0.35);', 'W = vec4(0.68, 0.10, 0.35 * rutsD, 0.25);', 'W = vec4(0.0, 0.18, 0.22 * rutsD, 0.0);', 'W = vec4(0.0, 0.17, 0.35 * rutsD, 0.2);',
    'float c = c0 + a1 * pmNoise(vec2(u / 60.0, float(key)), sd + 411) + a2 * pmNoise(vec2(u / 15.0, float(key)), sd + 421);', 'float dep = W.z * (0.75 + 0.25 * pmNoise(vec2(u / 9.0, float(key + 3)), sd + 431));',
    'float x = v - c - float(s) * W.x + 0.03 * pmNoise(vec2(u / 0.7, float(key * 2 + s)), sd + 441), q = x / W.y, t = exp(-q * q * q * q);', 'float bq = (abs(x) - 1.7 * W.y - 0.06) / (0.6 * W.y + 0.05);',
    'r += uMicro3.y * (0.65 * pmNoise(vec2(u, v) / 3.5, sd + 301) + 0.35 * pmNoise(vec2(u, v) / 1.8, sd + 302));',
    'float p = big ? uMicro3.w * edge * edge : min(0.6, 0.1 + 0.9 * uMicro3.w) * (0.6 + 0.4 * edge);', 'float R = big ? 0.07 + 0.2 * e * e : 0.015 + 0.05 * e * e;', 'vec2 C = vec2((float(i) + 0.25 + 0.5 * a) * M, (float(j) + 0.25 + 0.5 * b) * M);'];
  const miss = need.filter(l => G.indexOf(l) < 0);
  const src = fs.readFileSync(path.join(T, '..', 'src', 'core', '26b_strip_micro.js'), 'utf8');
  const jsNeed = ['ih(i, m, seed + 11) >= pHole', 'const R = 0.5 + 0.6 * ih(i, m, seed + 12), u = (i + 0.15 + 0.7 * ih(i, m, seed + 13)) * CELL;', 'ih(i, m, seed + 14) < 0.667',
    'holeD * (0.5 + 0.5 * ih(i, m, seed + 17))', 'let R = 1.5 + 1.5 * ih(j, 0, seed + 32);', 'r += swA * (0.7 * vnoise(u / 25, v / 25, seed + 201) + 0.3 * vnoise(u / 12, v / 12, seed + 202));', 'const room = halfW - 0.5 - 0.3 - 2 * R;', 'len * (0.05 + 0.9 * (j + 0.2 + 0.6 * ih(j, 0, seed + 31)) / K.hazards)',
    'side * (0.3 + R + Math.max(0, room) * ih(j, 0, seed + 36))', 'const a = 1 + 1.2 * ih(i, m, seed + 18), th = (ih(i, m, seed + 19) - 0.5) * 1.05, cth = CORE_MATH.cos(th), sth = CORE_MATH.sin(th);'   /* (MASTER-GREEN 23 Nov: the hole's cos / sin on CORE_MATH - GATE DMGDETERMINISM's census; the shader's line, cos(th) / sin(th), is unchanged) */, 'const lim = halfW - EDGE_IN[1] - eV;',
    'return Math.sqrt(x * x / (H[4] * H[4]) + y * y) / H[2] * (1 + 0.32 * (0.5 + 0.5 * vnoise(du / H[2] * 1.7 + i * 7.3, dv / H[2] * 1.7 + m * 3.1, seed + 21)));', 'const aH = 1 + 0.6 * ih(j, 0, seed + 37);', 'Math.max(0, w[3] - WAYS[w[2]][2] * (1 - 0.35 * fill))', 'K.hazardSize / 100 * (0.7 + 0.3 * ih(j, 0, seed + 34)) * (ih(j, 0, seed + 33) < 0.6 ? 1 : -1)', 'amp[k] * vnoise(u / OCT[k], v / OCT[k], seed + 101 + k)',
    'const vc = (ih(0, 0, seed + 401) - 0.5) * 2 * room * 0.35;', 'WAYS.push([0.78 + 0.10 * ih(0, 1, seed + 401), 0.15, rutsD, BERM, vc, 0.30, 0.08, 0]);', 'WAYS.push([0.68, 0.10, 0.35 * rutsD, 0.25, cc, 0.25, 0.06, 1]);', 'WAYS.push([0, 0.18, 0.22 * rutsD, 0, cc, 0.25, 0.06, 1]);', 'WAYS.push([0, 0.17, 0.35 * rutsD, 0.2, side * pv, 0.30, 0.10, 2]);',
    'const wayC = (W, u) => W[4] + W[5] * vnoise(u / 60, W[7], seed + 411) + W[6] * vnoise(u / 15, W[7], seed + 421);', 'const dep = W[2] * (0.75 + 0.25 * vnoise(u / 9, W[7] + 3, seed + 431));',
    'const x = v - c - s * W[0] + 0.03 * vnoise(u / 0.7, W[7] * 2 + s, seed + 441), q = x / W[1], t = Math.exp(-q * q * q * q);', 'const bq = (Math.abs(x) - 1.7 * W[1] - 0.06) / (0.6 * W[1] + 0.05);',
    'lA * (0.65 * vnoise(u / 3.5, v / 3.5, seed + 301) + 0.35 * vnoise(u / 1.8, v / 1.8, seed + 302))',
    'const p = big ? K.rocks * edge * edge : Math.min(0.6, 0.1 + 0.9 * K.rocks) * (0.6 + 0.4 * edge);', 'return [(i + 0.25 + 0.5 * a) * M, (j + 0.25 + 0.5 * b) * M, big ? 0.07 + 0.2 * e * e : 0.015 + 0.05 * e * e];'];
  const jmiss = jsNeed.filter(l => src.indexOf(l) < 0);
  verdict(!miss.length && !jmiss.length, `the shader's holes, hazards and relief are the field's, line for line (${need.length} GLSL lines, ${jsNeed.length} JS lines${miss.length ? '; GLSL MISSING ' + miss[0] : ''}${jmiss.length ? '; JS MISSING ' + jmiss[0] : ''}), on the field's v (the ribbon's flipped)`);
  // the ribbon's v is the field's flipped: a world point's pavement (u, v) against the field's toUV
  const g = PAV.stripGeometry(require('../vendor/three.min.js'), { len: A7.len, wid: A7.wid, hdg: A7.hdg, cx: A7.x, cz: A7.z, shoulderW: 3, cls: 'dirt', seed: 1, heightAt: () => 0, lift: 0, resU: 30, resV: 2 });
  const L = [...SM.live.values()].flat().find(s => s.id === 'w7');
  let flip = 0, nn = 0; const pos = g.attributes.position.array, pav = g.attributes.aPav.array;
  if (L) for (let i = 0; i < pav.length / 4; i += 7) { const q = L.toLocal(pos[i * 3], pos[i * 3 + 2]), uv = L.f.toUV(q[0], q[1]); nn++; if (Math.abs(uv[0] - pav[i * 4]) > 0.01 || Math.abs(uv[1] + pav[i * 4 + 1]) > 0.01) flip++; }
  verdict(L && nn > 20 && flip === 0, `the ribbon's (u, v) is the field's (u, -v) at ${nn} vertices of w7 (${flip} off by more than 1 cm)`);
}
// ---- 9b. THE DETAIL RUNG (PAVE-MIN, A0 for the user, 15 Dec) -----------------------------------------------------------
// Section 9 above reads PAVEMENT.GLSL, the FULL rung's text: the drawn = felt twin holds on 'full'. The graphics row 'road and runway
// detail' (min by default) cuts whole functions out of what the two hooks hand to the compiler, so on low / min the wheels feel ruts and holes that
// are not drawn - said here, in the row's text and in GATE GFX, never hidden. Pinned: full is the shader's text byte for byte; low and min
// differ from it in exactly their own functions, each a bare "nothing here" return, the signatures and every other line the same; the
// program key tells the rungs apart (two rungs under one key would draw whichever compiled first)
{
  const file = require.resolve('../src/viewer/pavement.js'), was = require.cache[file], hadLoc = 'location' in global, loc = global.location;
  const CUT = { full: [], low: ['pvTread', 'pvBand', 'pvRuts2', 'pvHoles'], min: ['pvTread', 'pvBand', 'pvRuts2', 'pvHoles', 'pvWays'] };
  const blank = (t, names) => { let o = t; const bodies = {}; for (const n of names) { const m = new RegExp('\\n(?:float|vec4) ' + n + '\\([^)]*\\) *\\{').exec(o); if (!m) return { o: n + ' missing', bodies };
    let b = m.index + m[0].length, d = 1; const a0 = b; for (; d && b < o.length; b++) d += o[b] === '{' ? 1 : o[b] === '}' ? -1 : 0; bodies[n] = o.slice(a0, b - 1).trim(); o = o.slice(0, a0) + o.slice(b - 1); } return { o, bodies }; };
  const inc = ['begin_vertex', 'map_fragment', 'roughnessmap_fragment', 'normal_fragment_maps', 'lights_fragment_end', 'dithering_fragment'].map(x => '#include <' + x + '>').join('\n');
  const bad = [], keys = {}, sizes = {};
  for (const rung of ['full', 'low', 'min']) {
    delete require.cache[file]; global.location = { search: '?pavdetail=' + rung };
    const P = require(file), THREE = require('../vendor/three.min.js');
    if (P.detail() !== rung) bad.push(rung + ': the rig gives ' + P.detail());
    for (const [nm, hk, base] of [['table', P.hookT, P.tableGLSL().common], ['per strip', P.hook, P.GLSL.common]]) {
      const sh = { uniforms: {}, _pavU: {}, vertexShader: inc, fragmentShader: inc }; hk(sh);
      const end = sh.fragmentShader.indexOf('\n#include <begin_vertex>'), got = sh.fragmentShader.slice(0, end);
      if (nm === 'table') sizes[rung] = got.length;
      if (rung === 'full') { if (got !== base) bad.push('full (' + nm + ') is not the shader\'s text'); continue; }
      const g = blank(got, CUT[rung]), b = blank(base, CUT[rung]);
      if (g.o !== b.o) bad.push(rung + ' (' + nm + ') moved more than its functions');
      for (const n of CUT[rung]) if (!/^return [^;]*;$/.test(g.bodies[n] || '') || !((b.bodies[n] || '').length > 20)) bad.push(rung + ' (' + nm + '): ' + n + ' is ' + g.bodies[n]);
    }
    keys[rung] = P.tableMat(THREE).customProgramCacheKey();
  }
  delete require.cache[file]; if (was) require.cache[file] = was; if (hadLoc) global.location = loc; else delete global.location;
  verdict(!bad.length && new Set(Object.values(keys)).size === 3, `the detail rung: full is the shader's text byte for byte, low cuts ${CUT.low.join(', ')}, min those and pvWays, nothing else moves (the table's text ${sizes.full} / ${sizes.low} / ${sizes.min} characters), three program keys${bad.length ? '; ' + bad.slice(0, 3).join(' | ') : ''} - on low / min the wheels feel what is not drawn`);
}
// ---- 9c. EXIT AND LEAN (PAVE-EXIT, World, 16 Dec) ---------------------------------------------------------------------
// Two cuts of work that shows nowhere (pavement.js CUTS_DEF), constants of the program's text. Pinned: both on by default; ?pavexit=0 / ?pavlean=0
// take one out and nothing else of the text moves; off, the early leave is not in the program (PV_EXIT_IN 0) and no uniform is declared; the uniform
// only under ?pavcuts=live; a program key per text (two texts under one key would draw whichever compiled first). And the early leave's own law: the
// bound is tested with its change across the 2 x 2 quad, outside every branch, before the first texture read - a pixel that left beside one that
// stayed gave it a garbage texture level (6-7 pixels at w15)
{
  const file = require.resolve('../src/viewer/pavement.js'), was = require.cache[file], hadLoc = 'location' in global, loc = global.location, THREE = require('../vendor/three.min.js');
  const inc = ['begin_vertex', 'map_fragment', 'roughnessmap_fragment', 'normal_fragment_maps', 'lights_fragment_end', 'dithering_fragment'].map(x => '#include <' + x + '>').join('\n');
  const WANT = { '': [1, 1], '?pavexit=0': [0, 1], '?pavlean=0': [1, 0], '?pavexit=0&pavlean=0': [0, 0], '?pavcuts=live': 'live' }, bad = [], keys = new Set(), rest = { table: new Set(), strip: new Set() };
  for (const [q, w] of Object.entries(WANT)) {
    delete require.cache[file]; global.location = { search: q }; const P = require(file);
    keys.add(P.tableMat(THREE).customProgramCacheKey());
    for (const [nm, hk] of [['table', P.hookT], ['strip', P.hook]]) {
      const sh = { uniforms: {}, _pavU: {}, vertexShader: inc, fragmentShader: inc }; hk(sh); const t = sh.fragmentShader;
      const d = k => { const m = new RegExp('^#define ' + k + ' (.*)$', 'gm'), a = [...t.matchAll(m)]; return a.length === 1 ? a[0][1].trim() : a.length + ' times'; };
      const got = [d('PV_EXIT_IN'), d('PV_EXIT'), d('PV_LEAN')].join(' | '), uni = /uniform vec2 uPavCut;/.test(t), at = q || 'default';
      const exp = w === 'live' ? '1 | (uPavCut.x > 0.5) | (uPavCut.y > 0.5)' : [w[0], !!w[0], !!w[1]].join(' | ');
      if (got !== exp) bad.push(at + ' (' + nm + '): ' + got); if (uni !== (w === 'live')) bad.push(at + ' (' + nm + '): the uniform ' + (uni ? 'declared' : 'missing'));
      rest[nm].add(t.replace(/^#define PV_(EXIT_IN|EXIT|LEAN) .*$/gm, '').replace(/uniform vec2 uPavCut;\n/, ''));
      const a = t.indexOf('#if PV_EXIT_IN'), b = t.indexOf('#endif', a), blk = t.slice(a, b).replace(/\/\/.*$/gm, '');
      if (a < 0 || !/\n    out0 = most \+ 1\.5 \* fwidth\(most\) < 0\.299;/.test(blk) || /texture|pvSet\(/.test(blk)) bad.push(at + ' (' + nm + '): the early leave is not the quad law');
      // (EDGE-EXIT, 20 Dec 2026: the second leave, past the edge - its change across the quad taken outside every branch as well, its distance the edge zone's, the snow wash left out)
      if (!/\n    bool edge0 = past - 1\.5 \* fwidth\(past\) > 0\.0;\n    if \(PV_EXIT && uPavDbg < 0\.5 && sideFade && !\(cls > 5\.5 && cls < 6\.5 && uMacro\.w > 0\.0\)\) out0 = out0 \|\| edge0;/.test(blk)
        || blk.indexOf('float past = -dEb - (paved ? uEdge.x + fwm + 0.05 : max(max(uEdge.x, 0.1), 3.05 * clamp(min(uSide.y, halfW * 0.6), 0.3, 6.0)));') < 0 || blk.indexOf('if (uSide.z > 0.0) past = min(past, -dEb - uSide.y - uEdge.x);') < 0) bad.push(at + ' (' + nm + '): the leave past the edge is not the edge zone\'s law');
      if (t.indexOf('Smp base = pvSet(0, uvS);') < b) bad.push(at + ' (' + nm + '): a texture is read before the early leave');
    }
  }
  delete require.cache[file]; if (was) require.cache[file] = was; if (hadLoc) global.location = loc; else delete global.location;
  verdict(!bad.length && keys.size === 5 && rest.table.size === 1 && rest.strip.size === 1, `exit and lean: on by default, each taken out by its own ?pav...=0 with nothing else of the text moved (${rest.table.size} / ${rest.strip.size} texts without the switches), ${keys.size} program keys of 5, the uniform under ?pavcuts=live alone, whole quads leave or none${bad.length ? '; ' + bad.slice(0, 3).join(' | ') : ''}`);
}
// ---- 9d. PAV-PASS (WS-579, 23 Dec: the 1060 at Plateau, w15 15 ms; the passes' loop made up to ~128 sin() a pixel) ---------------------
// A soft strip's 16 passes' hashes made once per strip on the CPU (pavement.js passHashes, pack) and read from the row - ON BY DEFAULT (USER 23 Dec:
// "yes reshuffle the grass tracks"; the 1060 retro MSAA4 w15: 19.0 -> 15.7 ms). Pinned: under ?pavpass=0 the table's text is the shipped one, byte for byte; on, the loop reads the two texels of its pass and makes no hash, its own
// program key, and nothing else of the text moves; the old per-strip path (?pave=old's hook) never changes; the CPU's values are the shader's
// formula fract(sin(x 127.1 + y 311.7) 43758.5453) in the loop's order, 128 of them in [0, 1)
{
  const file = require.resolve('../src/viewer/pavement.js'), was = require.cache[file], hadLoc = 'location' in global, loc = global.location, THREE = require('../vendor/three.min.js');
  const inc = ['begin_vertex', 'map_fragment', 'roughnessmap_fragment', 'normal_fragment_maps', 'lights_fragment_end', 'dithering_fragment'].map(x => '#include <' + x + '>').join('\n');
  const got = {}, bad = [];
  for (const q of ['?pavpass=0', '?pavmask=0']) {   // (the pass change alone: PAV-MASK, on by default on top of it, is row 9h's)
    delete require.cache[file]; global.location = { search: q }; const P = require(file);
    const tx = hk => { const sh = { uniforms: {}, _pavU: {}, vertexShader: inc, fragmentShader: inc }; hk(sh); return sh.fragmentShader; };
    got[q] = { key: P.tableMat(THREE).customProgramCacheKey(), t: tx(P.hookT), s: tx(P.hook), P };
  }
  delete require.cache[file]; if (was) require.cache[file] = was; if (hadLoc) global.location = loc; else delete global.location;
  const D = got['?pavpass=0'], O = got['?pavmask=0'], loop = t => { const a = t.indexOf('for (int ka = 0; ka < 4; ka++) for (int kb = 0; kb < 4; kb++) {'), b = t.indexOf('// THE LANES:', a); return a < 0 || b < 0 ? null : [a, b]; };
  const LD = loop(D.t), LO = loop(O.t);
  if (!LD || !LO) bad.push('the passes loop not found');
  else {
    const inD = D.t.slice(LD[0], LD[1]), inO = O.t.slice(LO[0], LO[1]);
    if (!/vec4 h = vec4\(pvHash\(vec2\(fk, sd \+ 1\.0\)\)/.test(inD) || /PAV-PASS/.test(D.t)) bad.push('off: the loop is not the shipped one');
    if (/pvHash\(/.test(inO)) bad.push('on: the loop still makes a hash');
    if (!/vec4 h = PVT\(\d+ \+ 2 \* int\(fk\)\), h2 = PVT\(\d+ \+ 2 \* int\(fk\) \+ 1\);/.test(inO)) bad.push('on: the loop does not read its two texels');
    if (D.t.slice(0, LD[0]) !== O.t.slice(0, LO[0]) || D.t.slice(LD[1]) !== O.t.slice(LO[1])) bad.push('on: the text moved outside the loop');
  }
  if (/:pass/.test(D.key) || !/:pass/.test(O.key) || D.key === O.key) bad.push('the program keys: ' + D.key.slice(-24) + ' / ' + O.key.slice(-24));
  if (D.s !== O.s) bad.push('the old per-strip path changed');
  const H = D.P.passHashes ? D.P.passHashes(0.42) : null, fr = x => x - Math.floor(x), h = (x, y) => fr(Math.sin(x * 127.1 + y * 311.7) * 43758.5453), sd = Math.floor(0.42 * 37 + 0.5);
  const want = []; for (let fk = 0; fk < 16; fk++) want.push(h(fk, sd + 1), h(fk + 0.37, sd + 2), h(fk + 0.61, sd + 3), h(fk + 0.13, sd + 4), h(fk + 0.83, sd + 5), h(fk + 0.29, sd + 6), h(fk + 0.71, sd + 7), h(fk + 0.47, sd + 8));
  if (!H || H.length !== 128 || want.some((w, i) => Math.abs(H[i] - Math.fround(w)) > 0) || [...H].some(x => !(x >= 0 && x < 1))) bad.push('passHashes is not the shader formula in the loop\'s order');
  if (D.P.PASS() || !O.P.PASS()) bad.push('the switch: on by default, off under ?pavpass=0');
  verdict(!bad.length, 'pav-pass (USER 23 Dec): on by default, reading each pass from its two texels (no hash in the loop), its own key, nothing else moved, the old path unchanged, the CPU hashes the shader formula' + (bad.length ? ' - ' + bad.join('; ') : ''));
}
// ---- 9e. PAV-ZERO (WS-579, 23 Dec: 72 % of w15's pixels end at alpha 0, and MSAA doubled the strip's cost) ---------------------------
// ?pavzero=1: a pixel whose final alpha is exactly 0 is discarded where its alpha is set, before the lights and the samples. Pinned: off by default
// with no such line; on, the one line right after the alpha (both paths), not under a debug view, a key of its own on both materials, nothing else
// of either text moved; and its exactness: the material blends normally, not premultiplied (a 0 alpha left the target as it was)
{
  const file = require.resolve('../src/viewer/pavement.js'), was = require.cache[file], hadLoc = 'location' in global, loc = global.location, THREE = require('../vendor/three.min.js');
  const inc = ['begin_vertex', 'map_fragment', 'roughnessmap_fragment', 'normal_fragment_maps', 'lights_fragment_end', 'dithering_fragment'].map(x => '#include <' + x + '>').join('\n');
  const got = {}, bad = [], LINE = '    if (gPavA <= 0.0 && uPavDbg < 0.5) discard;   // PAV-ZERO: nothing to blend - no lights, no samples\n', A = '    diffuseColor.rgb = col; diffuseColor.a = gPavA;\n';
  for (const q of ['', '?pavzero=1']) {
    delete require.cache[file]; global.location = { search: q }; const P = require(file);
    const tx = hk => { const sh = { uniforms: {}, _pavU: {}, vertexShader: inc, fragmentShader: inc }; hk(sh); return sh.fragmentShader; };
    const tm = P.tableMat(THREE);
    got[q] = { kt: tm.customProgramCacheKey(), t: tx(P.hookT), s: tx(P.hook), P, tm };
  }
  delete require.cache[file]; if (was) require.cache[file] = was; if (hadLoc) global.location = loc; else delete global.location;
  const D = got[''], O = got['?pavzero=1'];
  for (const k of ['t', 's']) {
    if (D[k].indexOf('PAV-ZERO') >= 0) bad.push(k + ' off: the line is there');
    if (O[k].split(A + LINE).length !== 2) bad.push(k + ' on: not one line right after the alpha');
    if (O[k].replace(LINE, '') !== D[k]) bad.push(k + ' on: the text moved elsewhere');
  }
  if (/:zero/.test(D.kt) || !/:zero/.test(O.kt)) bad.push('the table key');
  if (O.tm.blending !== THREE.NormalBlending || O.tm.premultipliedAlpha || !O.tm.transparent) bad.push('the blend is not normal and straight (blending ' + O.tm.blending + ', premultiplied ' + O.tm.premultipliedAlpha + ')');
  if (D.P.ZERO() || !O.P.ZERO()) bad.push('the switch');
  verdict(!bad.length, 'pav-zero: off by default with no line; ?pavzero=1 discards an exact-0 alpha right where it is set (both paths, never under a debug view), its own key, nothing else moved, the blend normal and straight' + (bad.length ? ' - ' + bad.join('; ') : ''));
}
// ---- 9f. PAV-CEIL (WS-579, 23 Dec: a measurement - the most a mesh trim could save) -------------------------------------------------
// ?pavceil=1 sends every grass pixel out at the early exit. Pinned: never in the default text; on, that one condition on both paths, a key of its own
{
  const file = require.resolve('../src/viewer/pavement.js'), was = require.cache[file], hadLoc = 'location' in global, loc = global.location, THREE = require('../vendor/three.min.js');
  const inc = ['begin_vertex', 'map_fragment', 'roughnessmap_fragment', 'normal_fragment_maps', 'lights_fragment_end', 'dithering_fragment'].map(x => '#include <' + x + '>').join('\n');
  const got = {}, bad = [], A = '    if (out0) { diffuseColor = vec4(0.0);', B = '    if (out0 || grassy) { diffuseColor = vec4(0.0);';
  for (const q of ['', '?pavceil=1']) {
    delete require.cache[file]; global.location = { search: q }; const P = require(file);
    const tx = hk => { const sh = { uniforms: {}, _pavU: {}, vertexShader: inc, fragmentShader: inc }; hk(sh); return sh.fragmentShader; };
    got[q] = { k: P.tableMat(THREE).customProgramCacheKey(), t: tx(P.hookT), s: tx(P.hook) };
  }
  delete require.cache[file]; if (was) require.cache[file] = was; if (hadLoc) global.location = loc; else delete global.location;
  const D = got[''], O = got['?pavceil=1'];
  for (const k of ['t', 's']) {
    if (D[k].indexOf(B) >= 0 || D[k].split(A).length !== 2) bad.push(k + ' off: not the shipped exit');
    if (O[k].split(B).length !== 2 || O[k].replace(B, A) !== D[k]) bad.push(k + ' on: not the one condition');
  }
  if (/:ceil/.test(D.k) || !/:ceil/.test(O.k)) bad.push('the key');
  verdict(!bad.length, 'pav-ceil: never in the default text; ?pavceil=1 sends every grass pixel out at the exit (both paths), its own key, nothing else moved' + (bad.length ? ' - ' + bad.join('; ') : ''));
}
// ---- 9h. PAV-MASK (WS-579, 23 Dec: the 1060 w15, the passes' loop ~2 ms of GPU time, all of it the visit) -----------------------------------
// ON BY DEFAULT (A0 24 Dec, the 1060 A/B: w15 ~1-1.5 ms, the strip's pixels unmoved; ?pavmask=0 the A/B): per strip, 32 bins across v, a 16-bit mask of the passes whose LEAN reach can touch the bin; a clear bit skips
// the pass before its read. Pinned: under ?pavmask=0 the text is the shipped one, no trace; by default, the mask read once before the loop and the skip right after the count test (LEAN only),
// its own key, the old path unchanged; and EXACTNESS: on 400 strips (seeds, widths, rut bands, counts) x 400 v each, every pass the shader's own
// LEAN test would keep (its line for line, at the row's float32 hashes, the pass turned or not) has its bit set in that v's bin - so a skipped
// pass is one the loop would have dropped anyway, and the pixels cannot move
{
  const file = require.resolve('../src/viewer/pavement.js'), was = require.cache[file], hadLoc = 'location' in global, loc = global.location, THREE = require('../vendor/three.min.js');
  const inc = ['begin_vertex', 'map_fragment', 'roughnessmap_fragment', 'normal_fragment_maps', 'lights_fragment_end', 'dithering_fragment'].map(x => '#include <' + x + '>').join('\n');
  const got = {}, bad = [];
  for (const q of ['?pavmask=0', '']) {
    delete require.cache[file]; global.location = { search: q }; const P = require(file);
    const tx = hk => { const sh = { uniforms: {}, _pavU: {}, vertexShader: inc, fragmentShader: inc }; hk(sh); return sh.fragmentShader; };
    got[q] = { k: P.tableMat(THREE).customProgramCacheKey(), t: tx(P.hookT), s: tx(P.hook), P };
  }
  delete require.cache[file]; if (was) require.cache[file] = was; if (hadLoc) global.location = loc; else delete global.location;
  const D = got['?pavmask=0'], O = got[''];
  if (/pvMask|PAV-MASK/.test(D.t) || /:mask/.test(D.k) || D.P.MASK()) bad.push('off: a trace of it');
  if (!O.P.MASK()) bad.push('on: the switch');
  const a = O.t.indexOf('for (int ka = 0; ka < 4; ka++)'), m = O.t.indexOf('int pvMask = 65535;');
  if (m < 0 || a < 0 || m > a || O.t.split('int pvMask = 65535;').length !== 2) bad.push('on: the mask not read once before the loop');
  if (!/if \(fk >= uRoad\.x\) continue;\n\s+if \(PV_LEAN && \(\(pvMask >> int\(fk\)\) & 1\) == 0\) continue;/.test(O.t)) bad.push('on: the skip not right after the count test');
  if (O.t.replace(/\n[^\n]*PAV-MASK[^\n]*/g, '') !== D.t) bad.push('on: the text moved elsewhere');
  if (!/:mask/.test(O.k) || D.k === O.k) bad.push('the key');
  if (D.s !== O.s) bad.push('the old per-strip path changed');
  // exactness: the shader's LEAN test in float32 (Math.fround at each step), the row's hashes; every kept pass's bit set
  const f = Math.fround, cl = (x, lo, hi) => Math.min(Math.max(x, lo), hi), FL = [[0.89, 0.10], [0.98, 0.09], [1.27, 0.085]];
  let rnd = 12345; const r = () => (rnd = (rnd * 1103515245 + 12345) % 2147483648) / 2147483648;
  let checks = 0, miss = 0, firstMiss = '';
  for (let s = 0; s < 400 && !miss; s++) {
    const seed = Math.floor(r() * 37 * 20) / 37, halfW = f(3 + r() * 20), band = r() < 0.3 ? f(2 + r() * 12) : 0, n = 4 + Math.floor(r() * 13);
    const H = O.P.passHashes(seed), M = O.P.passMask(seed, halfW, band, n);
    const sig = f(0.35 + 0.05 * halfW), base = f(1.098 + sig), hb = Math.min(band * 0.5, halfW);
    const RL = band > 0 ? [hb < base ? f(base / Math.max(hb, 0.05)) : 1, Math.max(f(hb - base), 0), hb] : [1, 0, base];
    const vb = f(halfW + 6);
    for (let i = 0; i < 400; i++) {
      const v = f((r() * 2 - 1) * (halfW + 8)); if (!(Math.abs(v) < vb)) continue;
      const b = Math.min(Math.max(Math.floor(f(f(f(v + vb) / f(2 * vb)) * 32)), 0), 31), mask = M[b];
      for (let fk = 0; fk < n; fk++) {
        const k = fk * 8, hx = H[k], hy = H[k + 1], hz = H[k + 2], h2z = H[k + 6], Fl = FL[h2z < 0.3 ? 0 : (h2z < 0.5 ? 1 : 2)], ht = Fl[0];
        let lim = Math.max(f(f(halfW - ht) - Fl[1] - 0.5), 0); if (band > 0) lim = Math.min(lim, Math.max(f(RL[2] - ht - Fl[1]), 0));
        const cb = f((hx - 0.5) * f(f(halfW * (hy < 0.7 ? 0.35 : 0.8)) / RL[0] + 2 * RL[1]));
        const kept = hz < 0.3 || !(v < f(cl(f(cb - 0.66), -lim, lim) - ht - 1.01) || v > f(cl(f(cb + 0.66), -lim, lim) + ht + 1.01));
        checks++; if (kept && !((mask >> fk) & 1)) { miss++; if (!firstMiss) firstMiss = 'seed ' + seed + ' halfW ' + halfW + ' band ' + band + ' v ' + v + ' pass ' + fk; }
      }
    }
  }
  if (miss) bad.push('NOT EXACT: ' + miss + ' kept passes with a clear bit (first: ' + firstMiss + ')');
  verdict(!bad.length, 'pav-mask (A0 24 Dec): on by default, ?pavmask=0 the shipped text with no trace; on, it reads its bin\'s mask once and skips a clear pass before its read (LEAN only), its own key, nothing else moved, the old path unchanged; exact - ' + checks + ' pass x pixel checks, every pass the LEAN test keeps has its bit' + (bad.length ? ' - ' + bad.join('; ') : ''));
}
// ---- 6. THE EDITOR'S BUMP ROWS (WS-133, the user 30 Nov 13:10: "I can't set the bumpiness through the editor, I should be able") --
// the inspector writes the strip's micro through PG.microSet; an edited knob moves the ground under a wheel (world.terrainH, what the
// solver's wheels stand on) and survives the editor's save -> load with the same ground; bumpiness 0 takes the field away
{
  const PG = C.PREMISES_GEN;   // (the core's own: its STRIP_MICRO resolves the knobs)
  const UI = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'premises_ui.js'), 'utf8');
  verdict(typeof PG.microSet === 'function' && Array.isArray(PG.MICRO_ROWS) && /PG\.microSet\(x, 'chaos', v\)/.test(UI) && /for \(const \[k, label, lo, hi, st, unit\] of PG\.MICRO_ROWS\)/.test(UI),
    'the strip inspector carries the bumps: the bumpiness and every knob row (' + (Array.isArray(PG.MICRO_ROWS) ? PG.MICRO_ROWS.map(q => q[0]).join(', ') : 'none') + ') through PG.microSet');
  if (typeof PG.microSet === 'function') {
    const J1 = JSON.parse(JSON.stringify(FIX)), w = J1.layers.runways.find(r => r.id === 'w5');
    const W0 = world(FIX), A = W0.aerodromes.find(a => a.id === 'w5'), d = [Math.cos(A.hdg), Math.sin(A.hdg)], n = [-d[1], d[0]];
    const wheel = []; for (let i = 0; i < 60; i++) { const u = (i / 59 - 0.5) * (A.len - 20), v = (i % 2 ? 1 : -1) * 1.1; wheel.push([A.x + d[0] * u + n[0] * v, A.z + d[1] * u + n[1] * v]); }
    const H = Wx => wheel.map(p => Wx.terrainH(p[0], p[1]));
    const h0 = H(W0); PG.microSet(w, 'lumps', 25); PG.microSet(w, 'swell', 50);
    const W1 = world(J1), h1 = H(W1), dmax = Math.max(...h1.map((h, i) => Math.abs(h - h0[i])));
    verdict(w.micro.lumps === 25 && w.micro.swell === 50 && w.micro.chaos === 0.4 && dmax > 0.02, 'w5 Cannery Runway: lumps 25 cm and swell 50 cm set through the editor\'s setter move the ground under the wheels (' + (dmax * 100).toFixed(1) + ' cm at most over ' + wheel.length + ' points of its lanes)');
    const back = PG.unwrap(PG.envelope('jolene', PG.unwrap(JSON.stringify(J1)).rec)).rec, wb = back.layers.runways.find(r => r.id === 'w5');
    const W2 = world(back), h2 = H(W2);
    verdict(!!wb.micro && wb.micro.lumps === 25 && wb.micro.swell === 50 && h2.every((h, i) => h === h1[i]), 'the editor\'s save -> load keeps them: lumps ' + (wb.micro && wb.micro.lumps) + ', swell ' + (wb.micro && wb.micro.swell) + ', the same ground bit for bit');
    PG.microSet(w, 'chaos', 0); const W3 = world(J1);
    verdict(!('micro' in w) && ![...SM.live.values()].flat().some(s => s.id === 'w5'), 'bumpiness 0 takes the field away (no micro key, w5 published no more)');
  }
}
console.log(fails ? 'GATE MICRO: FAIL' : 'GATE MICRO: PASS');
process.exitCode = fails ? 1 : 0;

// ============================================================
// WORLD — deterministic procedural terrain + trees, shared by
// physics and renderer. Integer-hash noise: identical across JS engines.
// v1 contract (futureDesigns/WORLD-CONTRACT.md) + v0 shim on one object.
// Seed 0 (or no argument) is the VALIDATED world, bit-identical to the
// pre-contract makeWorld(); nonzero seeds are coherent but unvalidated.
// GATE WORLD freezes seed-0 data with golden hashes — intentional terrain
// changes must re-capture goldens in the same commit.
// ============================================================
function makeWorld(seed, opts) {
  const SEED = seed | 0;                     // undefined -> 0: no-arg callers get the validated world
  // GRASS-ON-GREEN (16 Nov): the premises' grass law as the page has it (the worker's world - sim_link worldMsg opts.grassSides),
  // set before anything asks the surface: `hard` is the look AND the wheels' ground (giveWay below), the two threads must agree
  if (opts && opts.grassSides && typeof PREMISES_GEN !== 'undefined' && PREMISES_GEN.grassSides) PREMISES_GEN.grassSides(opts.grassSides);
  // THE ISLAND (W2, 2026-09-14): a world source from data (28_island.js). With
  // it, the data's ground stands in for the noise, its cover grid for the
  // classifier, its canopy for the trees' size, its square for the domain;
  // settlements and the sea lane are not sited (nothing is reproduced - the
  // premise). Without it every line below is the analytic world, byte for
  // byte (GATE WORLD's goldens).
  const ISL = (opts && opts.island) || null;
  // THE TEST FIELD (G3790, PHONE-TESTFLIGHT; the user, 27 Oct: "1 building, 1 runway, and some infinite thing"):
  // opts.flat is the analytic world with every stage subtracted - the ground 0 everywhere, HOME alone (the same strip,
  // heading and site: its hangar is the one building), no water (but the Lab's water lane, WS-476 below), no towns or roads, no generated strips, no trees. The
  // stages below short-circuit on it; without it every line is the analytic world byte for byte (GATE WORLD's goldens)
  const FLAT = !ISL && !!(opts && opts.flat);
  // WS-476 THE LAB'S WATER LANE (the user 22 Dec: "we also have a blind spot; what about floats? What does the lab do with that? I'd be OK
  // with a simple blue surface and markers, and proper physics as always"): on the test field ONLY, one water body beside the strip, on the
  // side away from the apron and beyond the painted name (the name stands 55-110 m off the centreline, -z; the water's near edge 214 m off),
  // and a water aerodrome on it (SEA, below: the record the floats' roll-out, the pilot's water circuit and the certificate already read).
  // The water is the analytic world's own kind of water: the ground dips under 0 inside the box (a 3 m bed, its bank 0.3 m a metre), and
  // the bake's water() answers 0 over it - so waterAt / waterH, the floats and the drawn sheet read the one surface, no new physics path.
  // The box is the lane's registry box (2000 x 200 m) with its 20 m ends and 6 m sides (regSurf's margin): its WATER surface is the water's.
  // Axis-aligned (the strip's heading, PI), its near end 100 m short of the strip's apron end; nothing of it outside FLAT
  const LABW = FLAT ? { x: -1100, z: -320, hdg: Math.PI, len: 2000, wid: 200, hl: 1020, hw: 106, depth: 3, bank: 0.3 } : null;
  const labIn = (x, z) => Math.min(LABW.hl - Math.abs(x - LABW.x), LABW.hw - Math.abs(z - LABW.z));   // metres inside its edge (> 0 = in the water)
  const labBed = (x, z) => { const d = labIn(x, z); return d > 0 ? -Math.min(LABW.depth, d * LABW.bank) : 0; };
  const BOUNDS = ISL ? { x0: ISL.bounds.x0, z0: ISL.bounds.z0, x1: ISL.bounds.x1, z1: ISL.bounds.z1 }
                     : { x0: -12000, z0: -12000, x1: 12000, z1: 12000 };
  // WHERE THE WORLD STANDS (SKY S1): the island declares its own geo (28_island.js:
  // the origin's lat/lon, the grid's convergence, the time zone); the analytic
  // world stands at Jolene's latitude with its -z as TRUE north (convergence 0).
  const GEO = (ISL && ISL.geo) || DAY.GEO_DEFAULT;

  // (IT IS BUILT HERE, not beside waterAt: the world calls its own waterH while
  // it is still being made - the premises stage does, in the game - and a `const`
  // declared further down is in its temporal dead zone at that moment. The game
  // threw "Cannot access 'lakeLevelAt' before initialization" and never rolled out;
  // every node gate had passed, because a gate calls waterH after makeWorld returns.)
  // A DATA LAKE'S SURFACE IS THE DATA'S (2026-09-23, reported by the Metlakatla
  // session on Jolene's Skaters Lake: "waterH returns 16.19 while terrainH
  // returns 10.09 and the lake declares level 10.1"). The island's lakes come
  // from the DEM with a level each; the hydrology is HANDED them (cfg.lakeOf)
  // so its reaches end at them, but its water surface for those cells stayed
  // the priority flood's `filled` - the RIM of the basin where the outlet is
  // narrower than a bake cell. Over 317 lakes that was a median of 1.10 m of
  // error and 96 OF THEM (30 %) more than 3 m, up to 23.15 m. The renderer had
  // already grown a guard against it (G460.11.7 discards a waterH sample more
  // than 3 m off the declared level), so the lake was DRAWN right and the
  // PHYSICS rode the rim: a floatplane on Skaters Lake floated 6.09 m over the
  // water it was drawn on, and 23 m over the worst. The guard treated the
  // symptom; this is the cause. Ruling ap stands - ONE surface, and it is the
  // record's `level`.
  //   THE WATERLINE IS WHERE THE BED CROSSES THE LEVEL, not where a rectangle
  // ends: a record is a bounding box, so a point inside one is water only if
  // the ground there is under the level. That also settles what a premises
  // grade does near a bank - dig below the level and the cut is under water,
  // honestly, because the lake does not follow the spade.
  // (G1335: the island's carved lakebed, read by terrainH - here for the same reason: terrainH runs while the world is made)
  const LAKE_BED = ISL && ISL.lakeBed ? ISL.lakeBed : null;
  const lakeLevelAt = (() => {
    const recs = (ISL && ISL.lakes || []).filter(L => L.level > 0.2 && L.cells >= 3);
    if (!recs.length) return null;
    const CELL = 256, grid = new Map();
    for (const L of recs)
      for (let ix = Math.floor(L.x0 / CELL); ix <= Math.floor(L.x1 / CELL); ix++)
        for (let iz = Math.floor(L.z0 / CELL); iz <= Math.floor(L.z1 / CELL); iz++) {
          const k = ix + ',' + iz; let a = grid.get(k); if (!a) grid.set(k, a = []); a.push(L);
        }
    // WHICH lake: the SMALLEST box that covers this point and whose level
    // still stands over the ground here. A record is a bounding box, so a big
    // low lake's box reaches across ponds on the hillside above it; the
    // smallest box is the water you are actually standing in, and the bed test
    // throws out the ones whose surface would be underground. (Measured on
    // Jolene: taking the lowest level instead put 78 of 285 lakes on a
    // neighbour's surface - a pond at 5.51 answered 2.67, the big lake below.)
    // Returns the level, or -Infinity for dry ground; `covered` says whether a
    // record reached this point at all, which is what tells a lake's BANK from
    // ordinary land (see waterAt: on a bank the cover grid's WATER class must
    // not be believed).
    const out = { level: -Infinity, covered: false };
    return (x, z, t) => {
      out.level = -Infinity; out.covered = false;
      const a = grid.get(Math.floor(x / CELL) + ',' + Math.floor(z / CELL));
      if (!a) return out;
      let bestA = Infinity;
      for (let i = 0; i < a.length; i++) {
        const L = a[i];
        if (x < L.x0 || x > L.x1 || z < L.z0 || z > L.z1) continue;
        out.covered = true;
        if (L.level < t) continue;
        const area = (L.x1 - L.x0) * (L.z1 - L.z0);
        if (area < bestA) { bestA = area; out.level = L.level; }
      }
      return out;
    };
  })();
  const SALT = Math.imul(SEED, 0x9E3779B9);  // 0 for seed 0 — exact identity in hash2/LCG below
  const smf = t => t * t * (3 - 2 * t);
  const sstep = (a, b, t) => smf(Math.min(1, Math.max(0, (t - a) / (b - a))));
  const hash2 = (ix, iz) => {
    let h = (ix * 374761393 + iz * 668265263 + 1013904223 + SALT) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  function vnoise(x, z, cell) {
    const fx = x / cell, fz = z / cell;
    const ix = Math.floor(fx), iz = Math.floor(fz);
    const tx = smf(fx - ix), tz = smf(fz - iz);
    const a = hash2(ix, iz), b = hash2(ix + 1, iz),
          c = hash2(ix, iz + 1), d = hash2(ix + 1, iz + 1);
    return (a * (1 - tx) + b * tx) * (1 - tz) + (c * (1 - tx) + d * tx) * tz;
  }
  // W7: 5th octave (65 m) sharpens detail; the warp channels below are
  // deliberately 2-octave — h0 is the physics hot path (per node per
  // substep), full-fbm warp would double it
  const fbm = (x, z) =>
    vnoise(x, z, 1400) * 0.43 + vnoise(x + 91, z + 37, 650) * 0.29 +
    vnoise(x + 7, z + 211, 300) * 0.16 + vnoise(x + 313, z + 97, 140) * 0.08 +
    vnoise(x + 173, z + 419, 65) * 0.04;
  const ridge = (x, z, cell) => 1 - Math.abs(2 * vnoise(x + 555, z + 777, cell) - 1);
  const wnoise = (x, z) =>
    vnoise(x, z, 1400) * 0.65 + vnoise(x + 47, z + 61, 650) * 0.35;

  // THE ISLAND'S GROUND. HOME's strip is CUT into it at the field's own
  // height (the premise: carve, never reproduce) through the same pad ramp
  // the analytic flatten uses; the approach-corridor damping does not apply
  // (the field sits on a flat lobe, and the DEM is the truth).
  // ...unless the island brings its own premises: then its field IS the
  // premises' (G404: Jolene's 13/31 is HOME), no analytic cut at the origin
  const ISL_CUT = ISL && !(opts && opts.premises);
  const PADH = ISL ? ISL.terrainH(-520, 0) : 0;
  const EXACT_GROUND = !!(opts && opts.exactGround);
  // THE SLOPE BOUND the solver's clearance cone stands on (30_solver.js): a
  // Lipschitz constant on terrainH, metres of rise per metre. Measured on the
  // analytic world: 4.46 at the steepest 0.25 m probe of the whole domain,
  // 0.33 in the home corridor; 12 is the bound, and GATE GE re-measures and
  // pins measured <= bound/2. The island's raster and a premises layer
  // declare none yet, so a sim over them samples the ground the old way.
  const SLOPE_MAX = ISL ? undefined : 12;
  function h0(x, z) {
    if (!ISL) return h0a(x, z);
    const h = ISL.terrainH(x, z);
    if (!ISL_CUT) return h;
    const r = padRamp(x, z);
    return r >= 1 ? h : PADH + (h - PADH) * r;
  }
  function h0a(x, z) {
    // THE PAD IS ZERO (2026-09-14, the gate rationalization): every term below
    // is multiplied by sstep(0, 260, distance-to-the-pad-box) at the end, which
    // is exactly 0 inside x in [-1180, 130], |z| <= 90 — so the whole noise
    // stack was computed for a runway that reads 0. Measured +0 at every
    // point of a 1 m grid over the box; GATE GE pins the identity. The island
    // never reaches here (h0 routes it to its raster) and the premises layer
    // composes on top. opts.exactGround keeps the long path for the proof.
    if (FLAT) return labBed(x, z);   // (the test field: 0 everywhere but the Lab's water lane's bed, WS-476)
    if (!EXACT_GROUND && x >= -1180 && x <= 130 && z >= -90 && z <= 90) return 0;
    // IQ-style domain warp (W7): displace the sampling point by two noise
    // channels before the main field — ridges curve, valleys wind, the
    // value-noise blobbiness dies. ⚙ WARP 320 m; the continental masks
    // get their own gentler warp (bays/headlands on the coast, a winding
    // mountain-belt edge) at ⚙ 700 m.
    const wq1 = wnoise(x + 1309, z + 3557), wq2 = wnoise(x - 911, z + 2129);
    const wx = x + 320 * (wq1 - 0.5), wz = z + 320 * (wq2 - 0.5);
    const n = fbm(wx, wz);
    // 24 km domain (W6): the mountain belt FALLS OFF beyond z~-6500 into
    // northern highlands/plains instead of extending as an endless plateau
    const mzw = z + 700 * (wq2 - 0.5);
    const mount = sstep(700, 3200, -mzw) * (1 - sstep(6500, 10500, -mzw));
    const sea = sstep(500, 2400, z + 700 * (wq1 - 0.5));
    const rid = ridge(wx, wz, 1100) * 0.6 + ridge(wx, wz, 520) * 0.4;
    let hm = (0.55 * (n - 0.3) + 0.65 * (rid - 0.35)) * 620 * mount;
    // W12 stage-5 cliffs: terrace the mountain component into strata
    // where it is high — flat treads + smoothstepped risers (C1 both
    // ends), band planes tilted by a coarse noise so strata dip like
    // real beds. Cheap amplitude gate instead of a slope probe: slope
    // cannot be computed inside the physics hot path. Risers steepen
    // locally and classify ROCK/SCREE through the existing slope rules.
    if (hm > 120) {
      const ST = 22, RW = 0.34;
      const t = (hm + (vnoise(wx + 888, wz + 1444, 700) - 0.5) * 16) / ST;
      const f = Math.floor(t), r = t - f;
      const terr = (f + smf(Math.min(1, Math.max(0, (r - (1 - RW) * 0.5) / RW)))) * ST;
      hm += (terr - hm) * 0.55 * sstep(120, 220, hm);
    }
    let h = (n - 0.35) * 45 + hm - 95 * sea;
    // far-field additions, EXACTLY zero inside the home box + 1.5 km
    // (box covers every validated circuit incl. the DC-3 turnback at
    // x=-5800 and its clearance mountains): long-wave continental relief
    // on land + an archipelago in the far sea. Validated trajectories fly
    // bit-identical base terrain.
    const bdx = Math.max(0, Math.max(-6300 - x, x - 600));
    const bdz = Math.max(0, Math.max(-3300 - z, z - 2600));
    const far = sstep(1500, 4000, Math.hypot(bdx, bdz));
    if (far > 0) {
      const big = vnoise(x + 4013, z + 1717, 5200);
      h += far * (big - 0.5) * 130 * (1 - sea);
      const isl = ridge(wx + 2222, wz + 4444, 2600);
      const islMask = sstep(3800, 5200, z);
      h += far * islMask * Math.max(0, isl - 0.62) * 520;
    }
    const dxC = Math.max(0, Math.max(-3400 - x, x - 400));
    const dzC = Math.max(0, Math.abs(z) - 750);
    h *= 0.06 + 0.94 * sstep(0, 700, Math.hypot(dxC, dzC));
    const dxR = Math.max(0, Math.max(-1180 - x, x - 130));
    const dzR = Math.max(0, Math.abs(z) - 90);
    h *= sstep(0, 260, Math.hypot(dxR, dzR));
    return h;
  }

  // surface enum — reserved classes included (PAVED/GRAVEL/... arrive with
  // WORLD-GEN-PROC stages); the classifier below is the honest v1 minimum.
  // SNOW-MUD (13 Nov): 8-12 the soft rows (00_registry GROUND_SURF / GROUND_SOFT) - placed only where a record says so
const SURFACE = { GRASS: 0, ROCK: 1, SCREE: 2, FOREST_FLOOR: 3, WATER: 4, PAVED: 5, GRAVEL: 6, SAND: 7, SNOW_PACKED: 8, SNOW_POWDER: 9, SNOW_WET: 10, MUD_FIRM: 11, MUD_SOFT: 12, GRASS_WET: 13, SAND_WET: 14,
                  DIRT_WX: 20, GRASS_WX: 21, SAND_WX: 22 };   // (SNOW-MUD LADDER, 15 Nov: the wet rungs; 20-22 a weather look's code, resolved by 07f GROUND_WX)

  // aerodrome registry — DESCRIPTIVE for now: the AP still flies the
  // def.params.ap constants (contract rule 6 deferred), and the h0 runway
  // carve box / renderer decals are not yet driven from these records.
  // hdg in radians from +x toward +z; the main strip's takeoff run is
  // along -x (hdg PI). tdz = touchdown-zone target point. elev for
  // meadows is filled from h0 below.
  const aerodromes = [
    { id: 'HOME', name: 'Home Strip', kind: 'main', x: -520, z: 0, hdg: Math.PI,
      // G381: the touchdown target sits 20 % of the strip in from the threshold
      // it is landed over (thr1 at x = -1065, + 220 m) — it was at -450, 56 %
      // of the way along, "placed stupid" (the user); 24_world_aero.js puts
      // the other strips on the same rule
      len: 1100, wid: 30, surface: SURFACE.GRASS, elev: 0, tdz: [-845, 0],
      spawn: [0, 0] },   // the def-geometry rest position — W10 spawn identity
    { id: 'M1', name: 'Meadow 1', kind: 'meadow', x: -2200, z: -1500, r: 230,
      hdg: 0, len: 460, wid: 460, surface: SURFACE.GRASS, elev: 0, tdz: [-2200, -1500] },
    { id: 'M2', name: 'Meadow 2', kind: 'meadow', x: 1800, z: 1500, r: 260,
      hdg: 0, len: 520, wid: 520, surface: SURFACE.GRASS, elev: 0, tdz: [1800, 1500] },
    { id: 'M3', name: 'Meadow 3', kind: 'meadow', x: -3400, z: 650, r: 240,
      hdg: 0, len: 480, wid: 480, surface: SURFACE.GRASS, elev: 0, tdz: [-3400, 650] },
    // THE SEA LANE (H4, G393): a water aerodrome south of HOME for the
    // seaplanes — 1.5 km of open sea 15-95 m deep, along +z from the shore
    // (measured: every point of the lane 60 m either side is deeper than
    // 15 m). HOME's own conventions: the spawn identity at the near end
    // facing down the lane (hdg pi/2 -> nose +z), landed over the far end
    // with the touchdown target 20 % in. `kind: 'water'` — no site, no taxi
    // graph; the pilot flies it as it flies a meadow, on the water rudder.
    { id: 'SEA', name: 'The Sound', kind: 'water', x: 0, z: 2000, hdg: Math.PI / 2,
      len: 1500, wid: 200, surface: SURFACE.WATER, elev: 0, tdz: [0, 2530],
      // S1 (G451.1, playtest item 100): the spawn 35 m INSIDE the lane's end
      // (the premises rule) — at [0, 1250] it was the end line itself, where
      // G396.2 moored the centre white buoy, and the seaplane spawned on it
      spawn: [0, 1285] },
  ];
  // the island keeps HOME alone - at the field's height; no meadows, no
  // sea lane (the analytic coordinates mean nothing on it)
  if (ISL) { aerodromes.splice(1); aerodromes[0].elev = PADH; }
  if (FLAT) { aerodromes.splice(1); aerodromes[0].surface = SURFACE.PAVED; }   // (the test field: HOME alone, at 0 - paved, WS-391: the user, 19 Dec)
  // (the user 22 Dec: "give the test runway the same length as 13/31"): Jolene's 13/31 is 2325 m; the test strip keeps its heading, and its
  // touchdown target stays 20 % in from the threshold it is landed over (G381), the same rule as before
  // (then: "the apron is not at the start of the runway anymore... Should be at the start"): the end beside the apron and the hangar (x = x + len/2)
  // stays where it was, the strip grows the other way
  if (FLAT) { const h = aerodromes[0], e = h.x + h.len / 2; h.len = 2325; h.x = e - h.len / 2; h.tdz = [h.x - h.len / 2 + 0.2 * h.len, h.z]; }
  // WS-476: the Lab's water lane (LABW above) - the analytic SEA's shape (kind 'water', no site, no taxi graph: the pilot flies it as a
  // meadow, on the water rudder), its touchdown target 20 % in from the end it is landed over (HOME's rule), its spawn 35 m inside the
  // near end (S1's premises rule: not on the end line), where a float build's roll-out puts it
  if (FLAT) aerodromes.push({ id: 'SEA', name: 'The Lab water lane', kind: 'water', x: LABW.x, z: LABW.z, hdg: LABW.hdg,
    len: LABW.len, wid: LABW.wid, surface: SURFACE.WATER, elev: 0, tdz: [LABW.x - LABW.len / 2 + 0.2 * LABW.len, LABW.z],
    spawn: [LABW.x + LABW.len / 2 - 35, LABW.z] });
  // an island with premises: the analytic HOME record goes the moment the
  // premises declare one (setPremises below); the shim record stays until then
  // landing meadows: blend terrain toward the height at each meadow centre.
  // v0 shim member, derived from the registry — same literals, same order,
  // same {x,z,r,h} shape as the pre-contract array.
  const meadows = aerodromes.filter(a => a.kind === 'meadow').map(a => ({ x: a.x, z: a.z, r: a.r }));
  for (const m of meadows) m.h = h0(m.x, m.z);
  aerodromes.filter(a => a.kind === 'meadow').forEach((a, i) => { a.elev = meadows[i].h; });
  // meadow blend, factored: used by the pre-hydro base and final terrainH.
  // Applied AFTER the river carve so meadow interiors stay exactly flat.
  // (G611: past the radius by a hair of the squared distance, no Math.hypot - it was per ground read; the same
  // bits: hypot >= r there, and the branch was not taken)
  function blendM(x, z, h) {
    for (const m of meadows) {
      const ex = x - m.x, ez = z - m.z;
      if (ex * ex + ez * ez >= m.r * m.r * (1 + 1e-9)) continue;
      const d = Math.hypot(ex, ez);
      if (d < m.r) { const w = sstep(m.r * 0.45, m.r, d); h = m.h * (1 - w) + h * w; }
    }
    return h;
  }
  // runway-pad ramp: 0 inside the pad box, 1 past 260 m out — the same box
  // the h0 flatten uses; masks the river carve so the pad stays exactly 0.
  // (G611: past 260 m by a hair of the squared distance the ramp is smf(1) = 1 without the Math.hypot - the
  // island's every ground read is far from this analytic box; the same bits)
  function padRamp(x, z) {
    const dxR = Math.max(0, Math.max(-1180 - x, x - 130));
    const dzR = Math.max(0, Math.abs(z) - 90);
    if (dxR * dxR + dzR * dzR >= 67600 * (1 + 1e-9)) return smf(1);
    return sstep(0, 260, Math.hypot(dxR, dzR));
  }
  // ---- stage 1 hydrology (WORLD-GEN-PROC): baked on the pre-hydro base
  // plus bake-only "drainage domes" over the runway pad and meadows so
  // rivers route AROUND aerodromes (stage 4 grades them properly later).
  // Domes never touch the real terrain; river water surfaces are
  // dome-corrected back via wsAdjust.
  const DOME = 3;
  // ...and over the PREMISES' strips (G413): the bake runs before the layer is
  // composed, so the strips are read off the raw record - a river had crossed
  // Jolene's 02/20 the moment the blend gave the island rivers
  const pmStrips = (opts && opts.premises && typeof PREMISES_GEN !== 'undefined')
    ? (((PREMISES_GEN.unwrap(opts.premises).rec || {}).layers || {}).runways || []).filter(r => r.c && r.len > 0)
        .map(r => ({ x: r.c[0], z: r.c[1], ca: CORE_MATH.cos(r.hdg || 0), sa: CORE_MATH.sin(r.hdg || 0), hl: r.len / 2 + 150, hw: (r.wid || 30) / 2 + 150 }))
    : [];
  function domes(x, z) {
    let s = DOME * (1 - padRamp(x, z));
    for (const m of meadows) {
      const d = Math.hypot(x - m.x, z - m.z);
      if (d < m.r * 1.6) s += DOME * (1 - sstep(0, m.r * 1.6, d));
    }
    for (const r of pmStrips) {
      const dx = x - r.x, dz = z - r.z, u = dx * r.ca + dz * r.sa, v = -dx * r.sa + dz * r.ca;
      const d = Math.hypot(Math.max(0, Math.abs(u) - r.hl), Math.max(0, Math.abs(v) - r.hw));
      if (d < 260) s += DOME * (1 - sstep(0, 260, d));
    }
    return s;
  }
  // the island's water (28_island hydro): 'map' (the default since G2990) the map's lakes, no rivers; 'blend' (G413)
  // the map's lakes and the bake's rivers between them; 'proc' (G405) the analytic bake's lakes and rivers
  const HM = ISL ? ISL.hydro : 'proc';
  // (the test field bakes nothing: dry everywhere, no reach, no lake - the bake's own shape, empty)
  const HYD = FLAT ? { rivers: [], lakeCount: 0, lakeCells: 0, riverCells: 0, segCount: 0, lakeSurf: [],
    carve: (x, z, h) => h, water: (x, z) => (labIn(x, z) > 0 ? 0 : -Infinity), riverWater: () => -Infinity, seaAt: () => false, distW: () => 1e9,
    grids: null, stats: { bakeMs: 0, N: 0, maxAcc: 0, cellW: (BOUNDS.x1 - BOUNDS.x0) / 512 } } : bakeHydrology(
    (x, z) => blendM(x, z, h0(x, z)) + domes(x, z),
    // 24 km domain at 46.9 m cells; A0m2 = physical drainage threshold
    // (river widths/depths are normalized to drainage AREA inside the
    // bake, so the same physical rivers emerge at any grid resolution)
    // the island: the DEM already holds its river beds (no carve to add) and
    // its lakes are the cover's water class (waterAt), not flooded sinks
    { x0: BOUNDS.x0, z0: BOUNDS.z0, x1: BOUNDS.x1, z1: BOUNDS.z1, N: HM === 'blend' || HM === 'map' ? 1024 : 512,
      // ...and no rivers either, for now (the user, 2026-09-14: "I hold my
      // judgment on procedural hydrology - maps first, procedural on top")
      // (G405: ?hydro=proc boots the analytic bake's water on the island, to compare with the map's)
      // THE BLEND (G413, the user: "lakes from the data correspond better to the
      // terrain, the procedural generation does the rivers - narrow the rivers"):
      // the map's lakes handed to the bake as its lakes (no flooded sinks of its
      // own), its rivers from 1.2 km2 of drainage (4x the mainland's threshold:
      // the real creeks, not every gully), 0.22 kW and 28 m at most (the
      // mainland's 0.35 / 45), at 1024 cells over the island (its 5 m DEM has
      // the beds; 76 m cells put a ribbon on the bank)
      // RIVERS OFF (G2990, the user 11 Oct: "drop the procedural rivers. They're bad now that we reach higher levels
      // of fidelity"): 'map' hands the bake the map's lakes as the blend does (its lake carve, the trees kept out of
      // them, the distance to water the biomes and the riparian woodland read) and traces no river (A0m2 1e12, and
      // rivers: false skips the flow and the accumulation that only feed the reaches). 1024 cells still: at 512 the
      // handed-in lakes lost three cells in four (12 266 -> 3 081, 206 lakes -> 157) and their carved shores moved by
      // up to 17 m; at 1024 the lakes are the blend's (the same 12 266 cells; only a reach's carve by a shore goes).
      // ?hydro=blend keeps the rivers, to compare
      lakeMin: HM !== 'proc' ? 1e9 : 1.5,
      A0m2: HM === 'proc' ? 274650 : HM === 'blend' ? 1.2e6 : 1e12,
      kW: HM === 'blend' ? 0.22 : 0.35, kD: ISL ? 0.12 : 0.4, maxW: HM === 'blend' ? 28 : 45, dLake: 2,
      lakeOf: ISL && HM !== 'proc' ? ISL.lakeAt : null, lakeSurf: HM === 'proc', rivers: HM !== 'map',
      dpEps: 25, bankFrac: 1.4, qCell: 96, wsAdjust: domes,
      // G1562 (REVIEW D8): the analytic world's sea is the below-0 ground that reaches the domain's edge; a basin under
      // 0 inland is a lake. The island's sea is its data's (28_island's coast field), as it was.
      seaConnected: !ISL });
  // stage 0+1 terrain: carved + meadow-blended, PRE-road (the settle bake
  // scores sites and derives grading targets on this)
  function tV1(x, z) {
    let h = h0(x, z);
    const r = padRamp(x, z);
    if (r > 0) h += (HYD.carve(x, z, h) - h) * r;
    return blendM(x, z, h);
  }

  // ---- stage 3 settlements & roads (WORLD-GEN-PROC): sites scored on
  // the stage-1 grids, organic road network grown from the home airfield,
  // bridges across water runs, building footprints. Roads add a shallow
  // grading term to terrainH below.
  const SET = ISL || FLAT
    ? { settlements: [], roads: [], buildings: [], roadNear: () => 1e9, roadDelta: (x, z, h) => h,
        inCore: () => false, stats: { bakeMs: 0 } }
    : bakeSettlements({ grids: HYD.grids, terrain: tV1, water: HYD.water, distW: HYD.distW, meadows, salt: SALT });

  // stage 0-3 terrain: tV1 + road grading, masked off the runway pad
  // (padRamp) and faded inside meadows (same blend weight — meadow
  // centres stay EXACTLY at m.h, the WORLD gate pins that). Stage-4
  // aerodrome grading composes on top in terrainH below.
  let _cd = 0;   // carve depth at the last tV2 call — read by terrainH below
  function tV2(x, z) {
    let h = h0(x, z);
    const r = padRamp(x, z);
    _cd = 0;
    if (r > 0) {
      const hRaw = h;
      h += (HYD.carve(x, z, h) - h) * r;
      const carveDepth = hRaw - h;             // >0 inside river beds / lakes
      _cd = carveDepth;
      h = blendM(x, z, h);
      const g = SET.roadDelta(x, z, h) - h;
      if (g !== 0) {
        let mw = 1;
        for (const m of meadows) {
          const dd = Math.hypot(x - m.x, z - m.z);
          if (dd < m.r) { mw = sstep(m.r * 0.45, m.r, dd); break; }
        }
        // roads must never grade a carved bed back up — beds stay wet,
        // crossings are bridges (the deck spans, terrain keeps the carve)
        h += g * r * mw * (1 - Math.min(1, carveDepth / 1.5));
      }
      return h;
    }
    return blendM(x, z, h);
  }

  // ---- stage 4 aerodromes (WORLD-GEN-PROC): a main field per sizeable
  // town + fly-in backcountry strips, sited on the stage 0-3 terrain;
  // their grading composes into the final terrainH, records join the
  // W.aerodromes registry (still DESCRIPTIVE — AP integration pending).
  // G1253 NO GENERATED STRIPS ON AN ISLAND (QUICK-BYTES): the island never took them (below, and baseH grades none),
  // and its search found none on Jolene - so AERO.surfaceAt / inBox / grade (the biomes' aeroSurf, the trees' box
  // and treeGround) already answered -1 / false / h. The stub says so without the 1 587-candidate scan (14-20 ms)
  const AERO = ISL || FLAT
    ? { strips: [], grade: (x, z, h) => h, surfaceAt: () => -1, inBox: () => false, stats: { bakeMs: 0 } }
    : bakeAerodromes({
      terrain: tV2, water: HYD.water, carved: (x, z) => { tV2(x, z); return _cd; }, settlements: SET.settlements,
      meadows, roadNear: SET.roadNear, SURFACE, salt: SALT, buildings: SET.buildings });
  // the island takes no generated strips (maps first: its field is a premises record)
  if (!ISL && !FLAT) for (const st of AERO.strips) aerodromes.push(st);

  // stage 0-4 terrain: the world as the generator makes it
  // THE GROUND'S CEILING OVER A RECTANGLE (PHYSICS PERF 2026-09-24): an upper bound of terrainH at
  // every point of [ax, bx] x [az, bz] - the solver's ground skip (30_solver.js) reads it once a frame
  // over the aeroplane's footprint. The island's raster is not continuous (a coarse leaf beside a
  // fine one steps by up to 2 m), so no SLOPE bound is true there; a ceiling is, stage by stage:
  // the mesh's highest vertex (19_terrain_codec maxRect; the coast's min only lowers it), the
  // analytic pad's level where its blend applies, the carve (it only lowers: a depth >= 0, then a
  // min), a meadow's level (a convex blend), the island's settlements have no road delta, and the
  // premises' modifiers (27_premises hMaxRect: every one a blend toward a target). Infinity where
  // it cannot say (the analytic world: its cone stands on slopeMax instead).
  // SURF-COST 2 (28 Dec, surfid-4c): A BOX PAST GM_SPAN m A SIDE ANSWERS Infinity - a true bound (the solver then reads every
  // node, as before GROUND-CEIL: its skip only ever lets go of nodes the ground pass would let go, so the same flight). A burst
  // airframe's parts 1-2.6 km apart cost the premises' lattice walk below 10-250 ms a frame (the island's part < 3.5 ms); an
  // aeroplane's own box, its margin and a tow rope stay far under it (a 200 m box: < 1 ms)
  // WS-862 (30 Dec, REDS: GATE SUNHZ red on TV2b / TV3): THE WORLD'S OWN BOUNDS are the one box past the span that still answers -
  // the glare's horizon cap (sky_glare hzCap, once per ground version) asks the ceiling over them - and from a KEPT answer
  // (groundMaxWorld below): the walk over the whole world cost 137 ms cold, 67-71 warm on Jolene (REDS' probe, W5 x2), a hitch
  // in any frame. No aeroplane's box is the world's: the solver's calls, and the flight, stand to the bit
  const GM_SPAN = 300;
  function gmIslandMax(ax, az, bx, bz) {
    let B = ISL.hMaxRect(ax, az, bx, bz);
    if (ISL_CUT) B = Math.max(B, PADH);
    for (const m of meadows) {
      const dx = Math.max(ax - m.x, 0, m.x - bx), dz = Math.max(az - m.z, 0, m.z - bz);
      if (dx * dx + dz * dz < m.r * m.r) B = Math.max(B, Number.isFinite(m.h) ? m.h : Infinity);
    }
    return B;
  }
  // (SNOW-MUD LADDER: a weather strip's worn relief may stand up to |wear - 1| x its bound over the raster's: 0.35 covers every rung)
  // (GROUND-CEIL, Astra's review 26 Dec: the rung's scale runs 0.3-2.5 - the margin the live scales' own, never under the ladder's 0.35)
  function gmWear(ax, az, bx, bz) {
    let dev = 0.35; for (const c of [20, 21, 22]) { const d = Math.abs(wearScale(c) - 1); if (d > dev) dev = d; }
    return PM.wearBoundRect(ax, az, bx, bz, dev);
  }
  function groundMaxRect(ax, az, bx, bz) {
    if (!ISL || !ISL.hMaxRect) return Infinity;
    if (bx - ax > GM_SPAN || bz - az > GM_SPAN) return ax === BOUNDS.x0 && az === BOUNDS.z0 && bx === BOUNDS.x1 && bz === BOUNDS.z1 ? groundMaxWorld() : Infinity;
    const B = gmIslandMax(ax, az, bx, bz);
    const H = PM && PM.hMaxRect ? PM.hMaxRect(ax, az, bx, bz, B) : B;
    if (!(PM && PM.wearBoundRect)) return H;
    return H + gmWear(ax, az, bx, bz);
  }
  // THE WORLD-WIDE CEILING, KEPT (WS-862, A0 30 Dec): the island's part walked ONCE for the world's life (the raster never changes),
  // the premises' part once per record (premisesTake refreshes it inside the set - the load, a roll-out's recompose, an edit: never
  // a flight frame - once anything has asked; a world nobody asks, the physics and house workers', never walks it), the weather
  // strips' worn relief live (a loop over the strips), and GM_WORLD_MARGIN on top: a true bound with room for what moves the ground
  // by centimetres without a new record (a cook's 0.1 mm, deposits). The page asks it while the world loads (world_boot.js).
  // groundMaxRect.world counts: walks (island + premises), asks
  const GM_WORLD_MARGIN = 3;
  const gmW = { isl: NaN, pm: undefined, pmH: NaN, want: false, walks: 0, asks: 0 };
  function gmWorldPM() {
    gmW.walks++; gmW.pm = PM;
    gmW.pmH = PM && PM.hMaxRect ? PM.hMaxRect(BOUNDS.x0, BOUNDS.z0, BOUNDS.x1, BOUNDS.z1, gmW.isl) : gmW.isl;
  }
  function groundMaxWorld() {
    gmW.asks++; gmW.want = true;
    if (gmW.isl !== gmW.isl) { gmW.walks++; gmW.isl = gmIslandMax(BOUNDS.x0, BOUNDS.z0, BOUNDS.x1, BOUNDS.z1); }
    if (gmW.pm !== PM) gmWorldPM();
    const H = Math.max(gmW.isl, gmW.pmH) + GM_WORLD_MARGIN;
    return PM && PM.wearBoundRect ? H + gmWear(BOUNDS.x0, BOUNDS.z0, BOUNDS.x1, BOUNDS.z1) : H;
  }
  groundMaxRect.world = gmW;
  // the terrainH it bounds: a world re-wrapped with another ground (HOTHIGH's tilt, pilot_trace --slope)
  // keeps this function but not its ground, and the solver reads it only where the two still agree
  groundMaxRect.of = terrainH;
  function baseH(x, z) {
    // strip grading must never fill a carved river bed (same rule as
    // roads) — fade it out by carve depth, sampled in the tV2 call
    const h = tV2(x, z);
    if (ISL) return h;                     // no generated strip grades an island
    const g = AERO.grade(x, z, h) - h;
    return g !== 0 ? h + g * (1 - Math.min(1, _cd / 1.5)) : h;
  }
  // ---- THE PREMISES (G385, PREMISES-CONTRACT §5, WORLD-V2 §6): the world
  // editor's record composed over THIS world as a layer of typed modifiers -
  // the ground it grades, the surfaces it answers, the trees it keeps out,
  // the strips it adds to the registry with their sites for the pilot. With
  // nothing loaded every hook below is a dead branch and the world is the
  // bare world byte for byte (GATE WORLD's goldens; GATE PREMISES 5b). The
  // layer composes on the stage 0-4 ground, so the strips the generator
  // sites keep their grading under it.
  let PM = null, PMrec = null;
  // (PERF-WORLDBUILD, 23 Nov: > 0 WHILE A STEP OF THE STEPPED COMPOSITION RUNS - setPremisesSteps. The one-task setPremises
  //  drops the standing premises BEFORE it composes, so the composer's reads of the base world's water see none: waterAt's
  //  "ground the premises declare dry" rule is off for it. The stepped form keeps them standing for every other reader and
  //  veils them for the composer's own steps: the same water, the same placement - GATE COMPSTEPS, the items' waterY.)
  let PMveil = 0;
  // the base world's water (what the premises compose against): the hydrology's alone on the analytic
  // world (Skarvik's plots are sown on it - byte for byte); on an island THE SEA TOO (G434.1: the
  // composer read -Infinity over the whole coast, a harbour zone's water level came from a pond up the
  // hill and the harbour never sowed a plot)
  const baseWorld = { id: ISL ? 'ISLAND-' + ISL.id : 'W-24km', terrainH: baseH, waterH: ISL ? ((x, z) => waterAt(baseH(x, z), x, z)) : ((x, z) => HYD.water(x, z)) };
  // coverAt (v1.17): the analytic roads by roadNear's distance (the road's own index), the analytic
  // strips by their box; the premises' answer wins where it has one
  const COV_FADE = 6, COV_BAND = 1.2;
  function coverAt(x, z, pave) {
    if (PM && PM.coverAt) { const c = PM.coverAt(x, z, pave); if (c) return c; }
    let kill = 0, boost = 0, cls = null;
    // the strips: a box test per aerodrome (fourteen at most; the bbox reject first)
    for (const a of aerodromes) {
      if (a.premises || a.kind === 'meadow' || a.kind === 'water') continue;
      // REVIEW 2026-10-04 (B16): the L1 reject |dx|+|dz| > len/2 + wid/2 + 40 dropped in-box points of a ROTATED strip
      // (the outer ~29 % of each end at 45 deg: A2, A4 grew grass on their ends); the circumscribed circle bounds every heading
      const dx = x - a.x, dz = z - a.z, rr = a.len / 2 + a.wid / 2 + 40; if (dx * dx + dz * dz > rr * rr) continue;
      const c = CORE_MATH.cos(a.hdg), s = CORE_MATH.sin(a.hdg), u = dx * c + dz * s, v = -dx * s + dz * c;
      const du = Math.abs(u) - a.len / 2, dv = Math.abs(v) - a.wid / 2;
      const out = Math.hypot(Math.max(du, 0), Math.max(dv, 0)) + Math.min(Math.max(du, dv), 0);
      const aCls = a.surface === SURFACE.PAVED ? 'asphalt' : a.surface === SURFACE.GRAVEL ? 'gravel' : 'grass';
      const band = aCls === 'asphalt' ? 1.5 : aCls === 'gravel' ? 2.5 : 1.5;
      if (out > band + COV_FADE + 6) continue;
      let k = out <= band ? 1 : Math.max(0, 1 - (out - band) / COV_FADE);
      if (aCls === 'grass') k *= 0.6;                       // a grass strip is the world's grass, mown: thinned, not bare
      const bump = out <= band ? 0 : CORE_MATH.sin(Math.PI * Math.min(1, (out - band) / (COV_FADE + 6))) * 0.7;
      if (k > kill) kill = k; boost = Math.max(boost, bump); if (!cls || out <= 0) cls = aCls;
    }
    // the roads: the settlement bake's nearest road and its class - a 'road' is 5 m of gravel, a
    // 'track' 3 m of the world's grass with wheel ruts (the pavement's grass class draws only the
    // wear), so a track THINS the cover (0.6) rather than killing it
    if (SET.roadNearCls) {
      const q = SET.roadNearCls(x, z), track = q.cls === 'track', halfW = track ? 1.5 : 2.5, out = q.d - halfW;
      if (out <= COV_BAND + COV_FADE + 6) {
        let k = out <= COV_BAND ? 1 : Math.max(0, 1 - (out - COV_BAND) / COV_FADE);
        if (track) k *= 0.6;
        const bump = out <= COV_BAND ? 0 : CORE_MATH.sin(Math.PI * Math.min(1, (out - COV_BAND) / (COV_FADE + 6))) * 0.7;
        if (k > kill) kill = k; boost = Math.max(boost, bump); if (out <= 0) cls = track ? 'grass' : 'gravel';
      }
    }
    if (!kill && !boost) return null;
    return { kill, boost: Math.min(1, boost * (1 - kill)), kind: null, cls, grass: null };
  }
  let ttypeUndo = null;
  function groundRasterFlag() {
    if (typeof window !== 'undefined' && window.FLYDIY_GROUND_RASTER !== undefined) return !!window.FLYDIY_GROUND_RASTER;
    return typeof process !== 'undefined' && !!process.env && process.env.FLYDIY_GROUND_RASTER === '1';
  }
  // (PERF-WORLDBUILD, 22 Nov: setPremises in three pieces - the standing premises dropped, the composition's arguments, the
  //  new overlay taken - so that its stepped form below runs the SAME statements round a composition spread over slices)
  function premisesDrop() {
    for (let i = aerodromes.length - 1; i >= 0; i--) if (aerodromes[i].premises) aerodromes.splice(i, 1);
    REG_VER++;   // (REG-GRID: the registry changed - its grid is re-made at the next query)
    PM = null; PMrec = null;
    aeroTreeBox = null; aeroBushRect = null;   // G1091: the aerodromes change with the premises
    if (typeof terrainClear === 'function') terrainClear();   // the ground moved (G407: the height memo)
  }
  function premisesArgs(rec0, extra) {
    const rec = PREMISES_GEN.unwrap(rec0).rec;
    const globals = typeof window !== 'undefined' ? window : {};
    const cat = (opts && opts.catalogue) || PREMISES_GEN.collect(globals);
    // G614: the height raster, opt-in. G835 (the architecture queue's C2b): the flag also reads the environment -
    // FLYDIY_GROUND_RASTER=1 in node, window.FLYDIY_GROUND_RASTER in the page (the island loader sets it from
    // ?raster=1 or localStorage flydiy.raster) - and, when on, the island's COOKED raster cells (tools/
    // premises_cook.js; the loader fetched them onto the boot object) are loaded: a cell whose signature is this
    // composition's is read off the cook, the rest bake lazily as before. OFF BY DEFAULT: it moves flight
    // numbers (the ground within 0.04 mm of the lattice, the lattice within G614's tolerance of the analytic)
    const rasterOn = !!(opts && opts.groundRaster) || groundRasterFlag();
    return { rec, o: Object.assign({ catalogue: cat, globals, raster: rasterOn }, opts && opts.rwyTrees ? { rwyTrees: opts.rwyTrees } : {}, extra || {}) };   // the renderer hands its builder (the cable's phase B) and the tree pool
  }
  function premisesTake(rec) {
    if (PM.rasterLoad && ISL && ISL.premCook && ISL.premCook.raster && PM.raster.on) PM.rasterCooked = PM.rasterLoad(ISL.premCook.raster);
    // (v1.33, G2300 STAGES: a record carrying stages is composed AS IT STANDS - the sandbox's view unless the caller
    // names the career's tracks - and that view is the record the renderer and the house worker read)
    PMrec = PM.stage ? PM.rec : rec;
    // THE TTYPE STAMP (contract v1.20): a `ttype` polygon writes its terrain-type
    // code into the island's own ttype grid, which the ground's packed texture, the
    // tree walk and the cover ring all read - one array, one writer. The previous
    // stamp is undone first so a live edit in the world editor never compounds.
    if (ttypeUndo) { ttypeUndo(); ttypeUndo = null; }
    if (ISL && PM.stampTtype) ttypeUndo = PM.stampTtype(ISL);
    // the strips join the registry as the generator's do; a strip's site (its stand, its way out,
    // an authored pattern) is what siteOf answers the pilot with
    // a premises runway named HOME REPLACES the world's own (an island's field is its premises')
    if (ISL && PM.aerodromes.some(a => a.id === 'HOME')) { const i = aerodromes.findIndex(a => a.id === 'HOME' && !a.premises); if (i >= 0) aerodromes.splice(i, 1); }
    PM.aerodromes.forEach((a, i) => { aerodromes.push(a); if (typeof AIRFIELD_SITES !== 'undefined') { const st = PM.runways[i] && PM.runways[i].site; if (st) AIRFIELD_SITES[a.id] = st; else delete AIRFIELD_SITES[a.id]; } });
    if (gmW.want && ISL && ISL.hMaxRect) gmWorldPM();   // (WS-862: the world-wide ceiling's premises part, here in the set - never in a frame)
    REG_VER++;   // (REG-GRID: the registry changed)
    return PM;
  }
  function setPremises(rec0, extra) {
    premisesDrop();
    if (!rec0 || typeof PREMISES_GEN === 'undefined') return null;
    const a = premisesArgs(rec0, extra);
    PM = PREMISES_GEN.compose(a.rec, baseWorld, a.o);
    return premisesTake(a.rec);
  }
  // THE STEPPED FORM (PERF-WORLDBUILD, 22 Nov; the world build under ?compsteps=1): the new overlay is composed FIRST, a
  // step a call (PREMISES_GEN.composeSteps: it reads the base world, the record and the caller's builder and pool - nothing
  // of the premises that stand), and the STANDING premises stay in force meanwhile: a reader between two steps (a frame,
  // the settle) sees a whole world, the one before. Then the swap, in one step: the drop and the take, as setPremises.
  // The generator returns what setPremises returns.
  function* setPremisesSteps(rec0, extra) {
    if (!rec0 || typeof PREMISES_GEN === 'undefined' || !PREMISES_GEN.composeSteps) return setPremises(rec0, extra);
    const a = premisesArgs(rec0, extra);
    // (a step at a time, the standing premises veiled for the step alone - PMveil above; never across a yield)
    const g = PREMISES_GEN.composeSteps(a.rec, baseWorld, a.o, true); let r;
    for (;;) { PMveil++; try { r = g.next(); } finally { PMveil--; } if (r.done) break; yield r.value; }
    const PMn = r.value;
    yield 'premises: the swap';
    premisesDrop(); PM = PMn;
    return premisesTake(a.rec);
  }
  if (opts && opts.premises) setPremises(opts.premises);

  // THE HEIGHT IS MEMOISED (LOADING S2, G407). One ground texel of the
  // colour bake asked for the same (x, z) up to sixteen times - colorAt's
  // own sample, the biome classifier's (once from colorAt, once again from
  // forestHere), each with its slope taps - and the tree walks ask twice per
  // point; measured 2.5 s of the boot in h0a/vnoise. A direct-mapped cache
  // keyed on the EXACT doubles (a hit is the same x and the same z, so the
  // answer is the same bits: every golden holds) folds the repeats. `var`,
  // not const: terrainH is a hoisted declaration called before this line
  // runs, and a const would be in its dead zone. Cleared when the premises
  // change (setPremises), the one thing that moves the ground after make.
  var thX, thZ, thH, groundVer;
  const TH_N = 16384;
  // Grid coordinates need high-bit mixing BEFORE the power-of-two mask.
  // With the old low-bit mask, a 2 m mesh used only two of 16,384 slots.
  var terrainHashLegacy = typeof location !== 'undefined' && /[?&]terrainhash=legacy(?:&|$)/.test(location.search || '');
  var terrainWearMemo = typeof location !== 'undefined' && /[?&]terrainwearmemo=1(?:&|$)/.test(location.search || '');
  var thWear = null;
  var terrainMemoStats = { hits: 0, misses: 0, wearReads: 0, cachedWearHits: 0 };
  function terrainMemoIndex(x, z) {
    let h = Math.imul((x * 4096) | 0, 73856093) ^ Math.imul((z * 4096) | 0, 19349663);
    if (!terrainHashLegacy) {
      h ^= h >>> 16; h = Math.imul(h, 0x7feb352d);
      h ^= h >>> 15; h = Math.imul(h, 0x846ca68b); h ^= h >>> 16;
    }
    return h & (TH_N - 1);
  }
  // (G611: and the ground's version - the climate's lattice of the solver's ground reads it)
  function terrainClear() { if (thX) thX.fill(NaN); groundVer = (groundVer | 0) + 1; }
  // G1436 (METLA-TAXI): A SCOPE OF BUILD READS - while buildReads(+1)..(-1) is open, a read that would bake a raster tile
  // lazily answers terrainHBuild's way (the analytic composer, not memoised - so the memo keeps the raster's bits), and
  // every other read is terrainH as ever. For a walk that reads through world functions it does not own (the forest
  // fill's surface, slope and pool taps): with the town on, the fill's 9 km ring crosses Metlakatla's uncooked cells at
  // run time and its rows baked ~300 tiles a 20 s taxi at HOME (the 21-87 ms 'fill' frames) - METLA-LOAD's boot used to
  // have baked them. `var`: terrainH is hoisted and called before this line runs.
  var buildDepth;
  function buildReads(d) { buildDepth = Math.max(0, (buildDepth | 0) + d); }
  function terrainH(x, z) {
    if (buildDepth && PM && PM.rasterLazyAt && PM.rasterLazyAt(x, z)) return PM.terrainH(x, z, baseH(x, z));
    if (!thX) { thX = new Float64Array(TH_N).fill(NaN); thZ = new Float64Array(TH_N); thH = new Float64Array(TH_N); if (terrainWearMemo) thWear = new Uint8Array(TH_N); }
    const i = terrainMemoIndex(x, z);
    if (thX[i] === x && thZ[i] === z) {
      if (terrainMemoStats) terrainMemoStats.hits++;
      if (terrainWearMemo && thWear[i] && PM && PM.wearDelta) {
        if (terrainMemoStats) { terrainMemoStats.cachedWearHits++; terrainMemoStats.wearReads++; }
        const d = PM.wearDelta(x, z, wearScale);
        return d === null ? thH[i] : thH[i] + d;
      }
      return thH[i];
    }
    if (terrainMemoStats) terrainMemoStats.misses++;
    const h0 = baseH(x, z);
    // (G614: the premises' raster - the composed ground baked lazily off the same modifiers, 27_premises.js)
    let h = PM ? (PM.terrainFast ? PM.terrainFast(x, z, h0) : PM.terrainH(x, z, h0)) : h0;
    // THE CARVED LAKEBED (LAKE-HOLES G1335, 28_island.js lakeBed): under every lake the ground lies under the water,
    // continuous with its bank - the renderer no longer cuts it away, and the floats, the wheels and the drawn ground
    // all read this one surface. On the composed ground: where no premises modifier acts the bed is min(h, bed); where
    // one does, a FILL stays a fill (G753: 02/20's pond is the runway's) - the modifiers are blends, affine in the
    // ground under them, so composing on the bed as well says how much of the ground they keep (1 - w); a modifier
    // that holds half or more of it (w >= 0.5) is the old composition on the raw ground, fading to the bed's as w -> 0
    // (continuous at the modifier's rim, where w is 0). The memo above holds the answer.
    if (LAKE_BED) h = lakeCarve(x, z, h0, h, hb => (PM.terrainFast ? PM.terrainFast(x, z, hb) : PM.terrainH(x, z, hb)));
    // THE STONES' BODIES (DIRT-STRIP, 27_premises stonesAt): a bumpy strip's stones on the composed ground, exact (not the
    // raster's) - the wheels and every node feel them; the DRAWN ground is this less stoneH (the stone's mesh stands there)
    if (PM && PM.stonesAt) { const s = PM.stonesAt(x, z); if (s > 0) h += s; }
    // SNOW-MUD LADDER (15 Nov): a weather strip's worn relief at its rung (27_premises wearDelta; 0 at the record's own) -
    // on its box the answer is never memoised (the rung moves with the soil; the memo would hold the last one)
    let wear = null;
    if (PM && PM.wearDelta) { wear = PM.wearDelta(x, z, wearScale); if (wear !== null) { if (terrainMemoStats) terrainMemoStats.wearReads++; if (!terrainWearMemo) return h + wear; } }
    // Store only the static composed base. Weather relief is re-read on EVERY
    // hit inside a weather strip; a changing soil rung is never frozen here.
    if (terrainWearMemo) thWear[i] = wear === null ? 0 : 1;
    thX[i] = x; thZ[i] = z; thH[i] = h;
    return wear === null ? h : h + wear;
  }
  // a weather code's worn-relief scale now (07f GROUND_WX's rung off this world's soil)
  // PERF-WORLDBUILD (22 Nov): THE SCALES HELD - a thread that builds a weather strip's geometry for the page (the house worker,
  // house_worker.js 'strips') is handed the page's scales for the job: its own day is not the page's. null = this world's soil
  let wearHold = null;
  function wearScale(code) { if (wearHold) { const v = wearHold[code]; return v === undefined ? 1 : v; } return typeof GROUND_WX !== 'undefined' ? GROUND_WX.state(code, soilNow()).wear : 1; }
  const wearOf = (x, z) => { if (!(PM && PM.wearDelta)) return 0; const d = PM.wearDelta(x, z, wearScale); return d === null ? 0 : d; };

  // G1406 (METLA-LOAD): THE BUILD READ - the composed ground for a ONE-OFF read (a mesh's vertices, a road's samples, a
  // placement's test): terrainH where the premises' raster is cooked or absent (the same bits), the ANALYTIC composer
  // where terrainH would bake a raster tile lazily (27_premises.js rasterLazyAt) - the raster is that composer to GR_TOL
  // (1 cm). The town's premises build read ~11 000 uncooked tiles 9-10 km from HOME at every town-on boot (~10 s of
  // main-thread bakes); the wheels, the wind and every repeated read keep terrainH. Not memoised: the memo is terrainH's
  function terrainHBuild(x, z) {
    if (!(PM && PM.rasterLazyAt && PM.rasterLazyAt(x, z))) return terrainH(x, z);
    const h0 = baseH(x, z), h = PM.terrainH(x, z, h0);
    return (LAKE_BED ? lakeCarve(x, z, h0, h, hb => PM.terrainH(x, z, hb)) : h) + wearOf(x, z);   // (the bed, as terrainH carves it; LADDER: the worn relief's rung)
  }
  // THE EXACT GROUND (COLD-LINKS x LAKE-HOLES, lakes-2): the ANALYTIC composer everywhere, carved as terrainH carves - the
  // source the premises' raster approximates (GATE PREMRASTER / PREMCOOK hold the raster and the cook to it). The raster
  // world's terrainH carves AFTER composing, so the composer alone is no longer its reference: under a lake's bank the two
  // differ by the carve itself (up to 5.6 m beside r_airport's grade), not by the raster. Not memoised, never on a hot path.
  function terrainHExact(x, z) {
    const h0 = baseH(x, z);
    if (!PM) return LAKE_BED ? lakeCarve(x, z, h0, h0, null) : h0;
    const h = PM.terrainH(x, z, h0);
    return (LAKE_BED ? lakeCarve(x, z, h0, h, hb => PM.terrainH(x, z, hb)) : h) + wearOf(x, z);   // (LADDER: as terrainH)
  }
  // the carve as one function (A0, train 28): terrainH and METLA-LOAD's build read (terrainHBuild) BOTH carve - the build
  // read composed the uncooked town cells on the raw ground and skipped the bed (GATE LAKEBED: a ring over a lake there)
  function lakeCarve(x, z, h0, h, compose) {
    if (LAKE_BED) {
      const b = LAKE_BED(x, z, h0);   // (SHORES G1500: the raw ground - the bank's cap: no deeper than LAKE-HOLES' bank + `cap`)
      if (b < h) {
        if (!PM || h === h0) h = b;
        else {
          const hb = Math.min(h0, b), hc = compose(hb);
          const w = h0 > hb ? 1 - (h - hc) / (h0 - hb) : 1, t = Math.max(0, Math.min(1, w / 0.5));
          h = hc + (h - hc) * t * t * (3 - 2 * t);
        }
      }
    }
    return h;
  }

  // ---- stage 2 biomes: analytic classifier + tree placement plan ----
  // (waterAt/terrainH are function declarations — hoisted, safe to bind)
  //
  // THE REGISTRY'S DECLARED SURFACE IS READ HERE (G130). Every hand-written
  // aerodrome record carries `surface:` — and until now nothing consumed it:
  // only stage-4 generated strips answered through AERO.surfaceAt, so the
  // forestness field was free to claim the first 158 m of HOME's own takeoff
  // run as FOREST_FLOOR. The moment G121.3 priced that class (CRR 0.10 vs
  // the grass datum's 0.05), every roll off HOME paid double rolling
  // resistance over most of its length — the +4 s unstick the user felt as
  // "struggles to climb inside 90 s". The declaration wins inside the
  // strip's own footprint (strips: the hdg-rotated box with the same kind of
  // margin the pad carve uses; meadows: their radius), and everything
  // outside it still belongs to the classifier.
  //
  // THE REGISTRY'S GRID - CONTRACT, READ BEFORE CHANGING AN AERODROME RECORD (REG-GRID, * Engines · heat, 29 Dec 2026; A0):
  // the registry (`aerodromes`) changes ONLY in this world - its build, and premisesDrop / premisesTake (setPremises and its
  // stepped form: the editor's moves and a career's stages recompose through them) - and each bumps REG_VER. A caller that
  // changes a record IN PLACE (a.x, a.z, a.hdg, a.len, a.wid, a.r, a.kind, a.surface) MUST call world.registryChanged() after
  // it, or the three queries below answer for the record where it was. GATE REGGRID walks those paths and holds the grid to
  // the full scan (regSurfScan / regMarginScan / inRunBoxScan), so a future in-place move without the call turns it red.
  // Why (the w8 profile, w8probe-2 / surf3c-1): off every premises surface each wheel query walked EVERY record here - regSurf
  // twice, regMargin, inRunBox - ~0.7 ms a step at the Hiking Strip on the cloud's core. THE SAME ANSWERS BY CONSTRUCTION:
  // each record with a surface is filed, in the registry's order, in every RG_C cell its REACH meets - a strip: the circle
  // round its margin box's corners (no rotation brings a point past it into the box), a meadow: its radius, each grown by
  // 1 ppm + 1 m - and a query walks its own cell's records in that order with the scan's own per-record tests (regSurfHit,
  // regMarginOf, inRunBoxHit: one copy of each, shared). A point outside a record's reach passes none of its tests, so the
  // records the cell leaves out answer nothing the scan would. A record with a non-finite centre, size or heading, a reach
  // over 4096 cells, or a query at a non-finite point: the scan answers. Re-made when REG_VER or the registry's length moves.
  const RG_C = 256, RG_NONE = Object.freeze([]);
  var REG_VER = 0, regGrid = null;   // (`var`, as aeroTreeBox: setPremises bumps it during the build, before this line - which then starts both afresh)
  const registryChanged = () => { REG_VER++; };
  function regCells() {
    const n = aerodromes.length;
    if (regGrid && regGrid.ver === REG_VER && regGrid.n === n) return regGrid.cells;
    let cells = new Map();
    for (let i = 0; i < n && cells; i++) {
      const a = aerodromes[i]; if (a.surface == null) continue;
      const mead = a.kind === 'meadow';
      if (!(isFinite(a.x) && isFinite(a.z) && (mead ? isFinite(a.r) : isFinite(a.len) && isFinite(a.wid) && isFinite(a.hdg)))) { cells = null; break; }
      const hl = a.len / 2 + 20, hw = a.wid / 2 + 6, R = (mead ? Math.abs(a.r) : Math.sqrt(hl * hl + hw * hw)) * (1 + 1e-6) + 1;
      const i0 = Math.floor((a.x - R) / RG_C), i1 = Math.floor((a.x + R) / RG_C), j0 = Math.floor((a.z - R) / RG_C), j1 = Math.floor((a.z + R) / RG_C);
      if ((i1 - i0 + 1) * (j1 - j0 + 1) > 4096) { cells = null; break; }
      for (let ci = i0; ci <= i1; ci++) for (let cj = j0; cj <= j1; cj++) { const k = ci * 65536 + cj; let l = cells.get(k); if (!l) cells.set(k, l = []); l.push(i); }
    }
    regGrid = { ver: REG_VER, n, cells };
    return cells;
  }
  // the record indices to walk for (x, z), in the registry's order; null = walk them all (the scan)
  const regList = (x, z) => { if (!(isFinite(x) && isFinite(z))) return null; const cells = regCells(); return cells ? (cells.get(Math.floor(x / RG_C) * 65536 + Math.floor(z / RG_C)) || RG_NONE) : null; };
  // (the scan's own per-record test, unchanged: does the point fall in this record's declared box - margin included - or circle)
  const regSurfHit = (a, x, z) => {
    if (a.kind === 'meadow') {
      const dx = x - a.x, dz = z - a.z;
      return dx * dx + dz * dz <= a.r * a.r;
    }
    // (G614: past the box's corner radius no rotation can bring the point inside it - no trig; the same answer)
    const ex = x - a.x, ez = z - a.z, hl = a.len / 2 + 20, hw = a.wid / 2 + 6;
    if (ex * ex + ez * ez > (hl * hl + hw * hw) * (1 + 1e-9)) return false;
    const c = CORE_MATH.cos(a.hdg), s = CORE_MATH.sin(a.hdg);
    const u = (x - a.x) * c + (z - a.z) * s,
          v = -(x - a.x) * s + (z - a.z) * c;
    return Math.abs(u) <= a.len / 2 + 20 && Math.abs(v) <= a.wid / 2 + 6;
  };
  const regSurfScan = (x, z) => {
    for (const a of aerodromes) { if (a.surface == null) continue; if (regSurfHit(a, x, z)) return a.surface; }
    return -1;
  };
  const regSurf = (x, z) => {
    const L = regList(x, z); if (L === null) return regSurfScan(x, z);
    for (let k = 0; k < L.length; k++) { const a = aerodromes[L[k]]; if (a.surface == null) continue; if (regSurfHit(a, x, z)) return a.surface; }
    return -1;
  };
  // GRASS-ON-GREEN (LOOK-1 with DIRT-STRIP, 16 Nov; the user: "green ground without grass looks bad"; WYSIWYG): THE MARGIN GIVES WAY.
  // The registry box's MARGIN past the declared strip (its 20 m ends and 6 m sides - the overrun included, on purpose) and a
  // premises gravel SHOULDER are the wheels' gravel but are drawn as the island's own ground. Under the premises' grass law
  // `hard` (27_premises GRASS_SIDES - ONE dial for the look and the surface, so they never disagree) such a point with nothing
  // DRAWN on it (no pavement's kill - a drawn running surface of any class, mud and sand included, a road's band - and not a
  // grass strip's own running surface) answers the island's ground: grass where the island is grass, and the grass field grows
  // there. The declared running box itself keeps its surface (G130: the registry's declaration wins on the strip).
  const hardOn = () => typeof PREMISES_GEN !== 'undefined' && !!PREMISES_GEN.grassHard && PREMISES_GEN.grassHard();   // (27_premises is its own scope: through its API)
  const drawnAt = (x, z) => { const c = coverAt(x, z); return !!(c && (c.kill >= 1 || c.surf)); };
  // the point is in SOME strip box's margin AND in NO strip's declared running box (DIRT-STRIP's review: where boxes overlap or abut,
  // a point on strip B's own running box may sit in A's margin - a declared, undrawn B has no kill to save it)
  // (the scan's own per-record test: 2 = on its declared running box or in its meadow (the answer is false), 1 = in its margin, 0 = neither)
  const regMarginOf = (a, x, z) => {
    if (a.kind === 'meadow') { const dx = x - a.x, dz = z - a.z; return dx * dx + dz * dz <= a.r * a.r ? 2 : 0; }
    const c = CORE_MATH.cos(a.hdg), s = CORE_MATH.sin(a.hdg), u = (x - a.x) * c + (z - a.z) * s, v = -(x - a.x) * s + (z - a.z) * c;
    if (Math.abs(u) <= a.len / 2 && Math.abs(v) <= a.wid / 2) return 2;
    return Math.abs(u) <= a.len / 2 + 20 && Math.abs(v) <= a.wid / 2 + 6 ? 1 : 0;
  };
  const regMarginScan = (x, z) => {
    let inMargin = false;
    for (const a of aerodromes) { if (a.surface == null) continue; const m = regMarginOf(a, x, z); if (m === 2) return false; if (m === 1) inMargin = true; }
    return inMargin;
  };
  const regMargin = (x, z) => {
    const L = regList(x, z); if (L === null) return regMarginScan(x, z);
    let inMargin = false;
    for (let k = 0; k < L.length; k++) { const a = aerodromes[L[k]]; if (a.surface == null) continue; const m = regMarginOf(a, x, z); if (m === 2) return false; if (m === 1) inMargin = true; }
    return inMargin;
  };
  // SURF-COST (* Engines · heat, 27 Dec 2026; the 1060's physics on home's taxi: the wheels' surface query, ~3 a substep, cost
  // ~8 ms a frame off the strips - this cos/sin per aerodrome per call, PM.shoulderAt's walk of every exclusion, PM.surfaceAt
  // read twice). The SAME answers in the same order, by construction: (a) an aerodrome farther than (len + wid) / 2 + 1 m on
  // either axis cannot hold the point in its box (the half-diagonal <= (len + wid) / 2; 1 m dwarfs any rounding) - skipped
  // before the trig; (b) the trig of a.hdg is kept per record in a WeakMap (never on the record: aerodromes are serialised)
  // and recomputed whenever a.hdg is not the value it was made from - a moved or re-aimed record answers live; x, z, len,
  // wid are read live every call. A NaN size skips no test (NaN compares false), as before
  const RUNBOX_TRIG = new WeakMap();
  const runBoxTrig = a => { let t = RUNBOX_TRIG.get(a); if (!t || t.h !== a.hdg) { t = { h: a.hdg, c: CORE_MATH.cos(a.hdg), s: CORE_MATH.sin(a.hdg) }; RUNBOX_TRIG.set(a, t); } return t; };
  // (the scan's own per-record test, unchanged; a running box lies inside its margin box, so inside the grid's reach)
  const inRunBoxHit = (a, x, z) => {
    const R = (a.len + a.wid) / 2 + 1, dx = x - a.x, dz = z - a.z; if (dx > R || dx < -R || dz > R || dz < -R) return false;
    const t = runBoxTrig(a), c = t.c, s = t.s, u = (x - a.x) * c + (z - a.z) * s, v = -(x - a.x) * s + (z - a.z) * c;
    return Math.abs(u) <= a.len / 2 && Math.abs(v) <= a.wid / 2; };
  const inRunBoxScan = (x, z) => { for (const a of aerodromes) { if (a.surface == null || a.kind === 'meadow') continue; if (inRunBoxHit(a, x, z)) return true; } return false; };
  const inRunBox = (x, z) => {
    const L = regList(x, z); if (L === null) return inRunBoxScan(x, z);
    for (let k = 0; k < L.length; k++) { const a = aerodromes[L[k]]; if (a.surface == null || a.kind === 'meadow') continue; if (inRunBoxHit(a, x, z)) return true; }
    return false; };
  // -> the island's own class where the margin / a shoulder gives way, else -1. Only a NATURAL class takes over (grass, the forest
  // floor, scree, rock): where the island calls the airfield built-up (HOME, w2: PAVED) the declared gravel stays
  // (SURF-COST: `ps` = PM.surfaceAt(x, z) when the caller has read it already - aeroSurfRaw - else it is read here, as before)
  function giveWay(x, z, ps) {
    if (!ISL || !hardOn()) return -1;
    if (inRunBox(x, z)) return -1;   // (never on any strip's declared running box - the shoulders' branch too)
    let cand;
    if (PM) { const s = ps === undefined ? PM.surfaceAt(x, z) : ps; cand = s >= 0 ? !!(PM.shoulderAt && PM.shoulderAt(x, z)) : (regSurf(x, z) >= 0 && regMargin(x, z)); }
    else cand = regSurf(x, z) >= 0 && regMargin(x, z);
    if (!cand || drawnAt(x, z)) return -1;
    let g; try { g = islandGround(x, z); } catch (e) { return -1; }   // (a query during the world's own build: the declared surface)
    return (g === SURFACE.GRASS || g === SURFACE.FOREST_FLOOR || g === SURFACE.SCREE || g === SURFACE.ROCK) ? g : -1;
  }
  const marginGrassAt = (x, z) => giveWay(x, z) >= 0;
  const aeroSurfRaw = (x, z) => {
    const ps = PM ? PM.surfaceAt(x, z) : undefined;   // (SURF-COST: read once - giveWay and the line below both had it; it is pure)
    if (giveWay(x, z, ps) >= 0) return -1;   // (the margin gives way: the island's ground - islandSurface answers it)
    if (PM) { const s = ps; if (s >= 0) return s; }   // a premises surface (an apron, a strip, a road) answers first
    const r = regSurf(x, z);
    return r >= 0 ? r : AERO.surfaceAt(x, z);
  };
  // SNOW-MUD LADDER (15 Nov): a WEATHER look's code (20-22: dirt, grass, sand (weather)) is resolved here, where every reader of
  // the ground asks - the wheels, the pilot, the dust, the HUD - to the rung the soil's water puts it on (07f GROUND_WX off
  // SOIL_WET at this world's day, or the dev override world.setGround). A fixed code passes through (one compare).
  const aeroSurfAll = (x, z) => { const s = aeroSurfRaw(x, z); return s >= 20 && s <= 22 ? surfaceNow(s) : s; };
  // THE SOIL THIS WORLD STANDS ON (one read for every consumer: the rung, the drawn ground's tint, the dust, the puddles):
  // SOIL_WET at the day (pure in the instant: the page and the physics worker read the same), or the override's held water.
  // Memoised on what SOIL_WET reads (the instant, the sandbox's rain and humidity, the plan's id, its force)
  let groundForce = null, dayRef = null;   // (dayRef: the day once made - the composer reads the ground before it exists: the dry rung)
  const soilMemo = { k0: NaN, k1: NaN, k2: NaN, k3: NaN, k4: null, k5: null, R: null };
  function soilNow() {
    if (typeof GROUND_WX === 'undefined' || typeof SOIL_WET === 'undefined') return null;
    if (groundForce) return GROUND_WX.forced(groundForce);
    if (!dayRef) return null;
    const d = dayRef, k0 = d.jdn * 86400 + d.utc, k1 = +d.rain || 0, k2 = +d.rh || 0, k3 = d.planSpec ? 1 : 0, k4 = d.planSpec || null, k5 = SOIL_WET.force;
    const M = soilMemo;
    if (M.R && M.k0 === k0 && M.k1 === k1 && M.k2 === k2 && M.k3 === k3 && M.k4 === k4 && M.k5 === k5) return M.R;
    M.k0 = k0; M.k1 = k1; M.k2 = k2; M.k3 = k3; M.k4 = k4; M.k5 = k5; M.R = SOIL_WET.at(d);
    return M.R;
  }
  // a code -> the code the ground has now (a weather code's rung; any other itself)
  function surfaceNow(code) { return code >= 20 && code <= 22 && typeof GROUND_WX !== 'undefined' ? GROUND_WX.resolve(code, soilNow()) : code; }
  // the dev override: 'dry' | 'firm' | 'soft' (the soil's water held for every reader), null = the weather's. sim_link replays it
  // on the physics worker's world (as setDay)
  // the ladder's numbers (07f GROUND_WX.ladder: the rungs' thresholds, the wear, the darkening, the film, the override's water) -
  // the world rail's 'weather ladder' rows; through the world so the physics worker's takes the same (sim_link replays it)
  function setGroundLadder(o) { return typeof GROUND_WX !== 'undefined' ? GROUND_WX.ladder(o === undefined ? {} : o) : null; }
  function setGround(level) { groundForce = level && typeof GROUND_WX !== 'undefined' && GROUND_WX.FORCE[level] !== undefined ? level : null; }
  const B = makeBiomes({ terrainH, waterOf: waterAt, distW: HYD.distW, SURFACE, salt: SALT, roadNear: SET.roadNear, aeroSurf: aeroSurfAll });

  // G1091: THE TREES BY THE RUNWAYS - ONE RULE FOR THE TREE YOU SEE AND THE TREE YOU HIT (POLISH-2). On an island
  // the collidable woodland below and the renderer's fill (render_world.js forestHere / openHere, the colour bake,
  // the far stands) ask THIS, where the renderer used to carry clearances of its own: the analytic world's
  // corridor (|z| < 90, -3400 < x < 200 - a 180 m lane through Jolene's woods west of 13/31, a leftover: the
  // island's field is not there) and the aerodrome box (len/2 + 150, wid/2 + 60), which the woodland never had - a
  // collidable tree stood unseen from 47.5 m and the fill began at 60. Now the corridor is gone on an island in
  // every variant (it never belonged there), the box is 'today's alone (27_premises.js RWY_TREES), and the
  // pavement is PM.treePaveAt's by the variant ('today': coverAt's kill, as it was). The premises' excludes stay
  // excludeAt(.., 'trees')'s, which drops the runway clearances by the same variant.
  // (the box: THE AERODROME'S CLEARING, 2026-09-22 - a strip along the runway, the length + 150 m each end for the
  // approach, the width + 60 m each side; a record without a heading keeps the circle of len/2 + 70; treeBox false
  // (G527.3, East Point) leaves the clearing to the premises' own excludes)
  var aeroTreeBox = null;   // (`var`: setPremises clears it and runs before this line)
  const rwyTrees = () => (ISL && PM && PM.rwyTrees) || 'today';
  // G1385 (EDITOR-VEG): a strip's own `clear` (27_premises.js runwayClearOf: side, beyond, taper, bushes) replaces the
  // generic box for that strip and stands in every variant; past the ends the half-width grows by taper a metre.
  // Without one, the box is today's to the bit (taper 0: |al| < hl && |ac| < hw).
  const aeroBoxes = () => aeroTreeBox || (aeroTreeBox = aerodromes.filter(a => a.treeClear || a.treeBox !== false).map(a => {
    const cl = a.treeClear || null;
    return (typeof a.hdg === 'number' && a.wid)
      ? { x: a.x, z: a.z, cx: CORE_MATH.cos(a.hdg), sz: CORE_MATH.sin(a.hdg), rl: a.len / 2, hl: a.len / 2 + (cl ? cl.beyond : 150), hw: a.wid / 2 + (cl ? cl.side : 60), tp: cl ? cl.taper : 0, strip: true, own: !!cl, bushes: !!(cl && cl.bushes) }
      : { x: a.x, z: a.z, r2: (a.len / 2 + 70) ** 2, own: false, bushes: false };
  }));
  const inAeroBox = (e, x, z) => {
    const dx = x - e.x, dz = z - e.z;
    if (!e.strip) return dx * dx + dz * dz < e.r2;
    const al = Math.abs(dx * e.cx + dz * e.sz), ac = Math.abs(-dx * e.sz + dz * e.cx);
    return al < e.hl && ac < (e.tp && al > e.rl ? Math.max(0, e.hw + e.tp * (al - e.rl)) : e.hw);
  };
  function treeAeroBlocked(x, z) {
    const today = rwyTrees() === 'today';
    for (const e of aeroBoxes()) if ((today || e.own) && inAeroBox(e, x, z)) return true;
    if (today) { const c = coverAt(x, z, 1); return !!(c && c.kill > 0); }
    return !!(PM && PM.treePaveAt && PM.treePaveAt(x, z));
  }
  // the tall vegetation (the cover ring's shrubs) a strip's own clearance keeps out when it says `bushes`
  // and, whatever the clearance says, a strip's OWN outline (WS-117, the user 30 Nov: the red bushes stood inside a mountain strip's
  // outline, on the shoulders by the track): no bush within len/2 along and wid/2 + 1 m across (a bush's half reach) - every land
  // strip with a heading and a width, the sea lanes and the analytic meadows aside
  var aeroBushRect = null;   // (`var`: premisesDrop clears it and runs before this line)
  const bushRects = () => aeroBushRect || (aeroBushRect = aerodromes.filter(a => typeof a.hdg === 'number' && a.wid > 0 && a.len > 0 && a.kind !== 'meadow' && a.kind !== 'water' && a.surface !== SURFACE.WATER)
    .map(a => ({ x: a.x, z: a.z, cx: CORE_MATH.cos(a.hdg), sz: CORE_MATH.sin(a.hdg), rl: a.len / 2, rw: a.wid / 2 + 1 })));
  // `reach` (m, the user 19 Dec: "ferns are not properly cleared of the runway"): a wide plant's own half width - the fern's fronds spread
  // 2.7 m, past the 1 m a bush is given; absent = a bush, as before
  function bushAeroBlocked(x, z, reach) {
    const ex = reach > 1 ? reach - 1 : 0;
    for (const e of aeroBoxes()) if (e.bushes && inAeroBox(e, x, z)) return true;
    for (const e of bushRects()) { const dx = x - e.x, dz = z - e.z; if (Math.abs(dx * e.cx + dz * e.sz) < e.rl + ex && Math.abs(-dx * e.sz + dz * e.cx) < e.rw + ex) return true; }
    return false;
  }

  // ANY plant, flowers too (the user 19 Dec: "check all vegetation the ground strip ignores ... it should go through everything"): nothing
  // within a strip's own outline, the plant's own reach included (m)
  function stripPlantBlocked(x, z, reach) {
    const r = reach || 0;
    for (const e of bushRects()) { const dx = x - e.x, dz = z - e.z; if (Math.abs(dx * e.cx + dz * e.sz) < e.rl + r && Math.abs(-dx * e.sz + dz * e.cx) < e.rw - 1 + r) return true; }
    return false;
  }

  // trees: stage-2 biome placement — deterministic jittered 64 m grid,
  // order-independent per point (replaces the v0 sequential LCG loop);
  // density + species from the biome module, clustered by stand noise.
  // v0 exclusions kept verbatim (battery safety): corridor box, meadows
  // 0.8r; the runway pad self-rejects via h<2 (carve-masked flat at 0).
  // Records {x,z,h,s,sp}: h = GROUND height at base, s scale in the v0
  // envelope (solver radius/canopy formulas unchanged), sp = species.
  const trees = [], CELL = 64, grid = new Map();
  if (!FLAT) {   // (the test field stands no tree)
    const GS = 64, G0x = BOUNDS.x0, G0z = BOUNDS.z0;   // ±12000 m (24 km domain, W6): GN 375
    const GNx = Math.ceil((BOUNDS.x1 - BOUNDS.x0) / GS), GNz = Math.ceil((BOUNDS.z1 - BOUNDS.z0) / GS);
    for (let gz = 0; gz < GNz; gz++) for (let gx = 0; gx < GNx; gx++) {
      const j1 = hash2(gx + 9173, gz - 2417), j2 = hash2(gx - 5807, gz + 7919),
            j3 = hash2(gx + 1229, gz + 4051);
      const x = G0x + (gx + 0.15 + 0.70 * j1) * GS;
      const z = G0z + (gz + 0.15 + 0.70 * j2) * GS;
      const h = terrainHBuild(x, z);   // (G1406: the build read - a placement, read once)
      // THE TREELINE IS THE ANALYTIC WORLD'S (G1112, TREES-NEAR): 165 m is its biome model's number. On a data island
      // the tree map decides (effClass TREE below, the same map the renderer's fill stands on): Jolene's woods run to
      // ~600 m, and 48 % of its TREE ground lies above 165 m - drawn forest nothing could hit
      if (h < 2 || (!ISL && h > B.TREELINE)) continue;
      // the island: the collidable woodland stands where the effective class
      // is tree cover, at the canopy's height (the v0 scale envelope)
      let islS = 0;
      if (ISL) {
        if (ISL.effClass(x, z) !== ISL.WC.TREE) continue;
        islS = Math.max(0.65, Math.min(1.75, ISL.canopyAt(x, z) / 16));
      }
      if (ISL) { if (treeAeroBlocked(x, z)) continue; }   // G1091: the runways' clearances, the fill's own rule
      else if (Math.abs(z) < 60 && x < 150 && x > -3300) continue;
      let nearMeadow = false;
      for (const m of meadows)
        if (Math.hypot(x - m.x, z - m.z) < m.r * 0.8) { nearMeadow = true; break; }
      if (nearMeadow) continue;
      if (HYD.water(x, z) > h) continue;
      if (SET.roadNear(x, z) < 12) continue;   // clear of roads (the ANALYTIC world's; SET is a stub on an island)
      if (SET.inCore(x, z)) continue;          // clear of settlement cores
      if (AERO.inBox(x, z, 30)) continue;      // clear of strips + margin
      if (PM && PM.vegAt && PM.vegAt(x, z) === null) continue;   // G1385: a cover polygon whose vegetation is none
      if (PM && (PM.excludeAt(x, z, 'trees') || PM.excludeAt(x, z, 'lot'))) continue;   // clear of the premises' excludes: its plots, its strips' boxes, its sites, its clear zones; and every building's lot (LOT-CLEAR)
      // ...and clear of the premises' PAVEMENTS and their bands (2026-09-22, the user: "we have a lot
      // of trees on the roads"). On an island SET is stubbed, so this is the only thing that keeps a
      // collidable tree off a village street - the same law the grass obeys (contract v1.17)
      if (!ISL && PM && PM.coverAt) { const cv = PM.coverAt(x, z, 1); if (cv && cv.kill > 0) continue; }   // (on an island: treeAeroBlocked's)
      const tp = B.treeAt(x, z, h);
      if (!tp || j3 > (ISL ? 0.85 : tp.p)) continue;
      const idx = trees.length;
      trees.push({ x, z, h, s: ISL ? islS : tp.s, sp: tp.sp });
      const key = `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`;
      if (!grid.has(key)) grid.set(key, []);
      grid.get(key).push(idx);
    }
  }
  const obstacles = (typeof OBSTACLES !== 'undefined') ? OBSTACLES.make() : null;
  // G1330 (TREE-HITBOX): the trunks of the trees the viewer DRAWS (29_obstacles.js TREE_HITS) - empty in a world no
  // viewer stands on; the woodland above keeps its own cylinders, so a headless world collides as it always did
  const treeHits = (typeof TREE_HITS !== 'undefined') ? TREE_HITS.make() : null;
  if (obstacles && SET && SET.buildings) {
    // the analytic world's settlement boxes (23_world_settle.js): w along the row, l across it,
    // stood on the ground at their centre; a box shape per size class, shared
    const shapes = new Map();
    for (const b of SET.buildings) {
      const k = b.w.toFixed(1) + 'x' + b.l.toFixed(1) + 'x' + b.hgt.toFixed(1);
      let sh = shapes.get(k); if (!sh) { sh = OBSTACLES.box(b.l, b.w, b.hgt, 1.0); shapes.set(k, sh); }
      // REVIEW 2026-10-04 (A6): the renderer places the house with setFromAxisAngle(up, -b.rot) (render_world.js), and
      // OBSTACLES' local->world frame turns the other way (29_obstacles.js penetration: local x -> (cos, -sin)), so the
      // registered yaw is the NEGATED rotation; `yaw: b.rot` mirrored every house's box against its drawing
      obstacles.add({ x: b.x, z: b.z, yaw: -b.rot, y0: terrainH(b.x, b.z), shape: sh, tag: 'settle' });
    }
  }
  // PHYS-FAST (Perf Lead, 22 Dec): the solver asks this every substep (75 a frame on the Cub) - nine keys built as strings and nine
  // Map lookups each time. The grid is filled once above and never changes, so the same cell gives the same list in the same order:
  // the last cell's answer is kept and handed out again while the aeroplane stays in it (the same numbers, the same order)
  let tnCx = NaN, tnCz = NaN; const tnLast = [];
  function treesNear(x, z, out) {
    const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
    if (cx === tnCx && cz === tnCz) { out.length = 0; for (let i = 0; i < tnLast.length; i++) out.push(tnLast[i]); return out; }
    out.length = 0;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      const cell = grid.get(`${cx + a},${cz + b}`);
      if (cell) for (const i of cell) out.push(i);
    }
    tnCx = cx; tnCz = cz; tnLast.length = 0; for (let i = 0; i < out.length; i++) tnLast.push(out[i]);
    return out;
  }

  // ---- v1 continuous fields. waterH: stage-1 rivers at their monotone
  // reach surfaces + lakes at spill height + sea (level 0) where the
  // PRE-CARVE base is below 0 — a riverbed carved under sea level inland
  // is a dry trench, not sea. surface is still the pre-biome minimum
  // (stages 2/5 refine ROCK/SCREE/etc.).
  function waterAt(t, x, z) {
    if (ISL) {
      // the island: the sea is the DEM at 0 (sea level does the edges), a lake
      // is its own record, a river is the hydrology's reach - and the fill's
      // lake level is not asked for at all (21_world_hydro riverWater)
      // (G1335: INSIDE A LAKE'S LINE the water is the lake that owns the carved bed there - 28_island lakeBed.levelAt, one
      // lake a texel - before the sea's rule: the carve takes a lake's middle under 0.05 (the East Point lens, 2.67 m, its
      // DEM 0.83, carved to -0.3), and the sea is not there. A lagoon at the sea's own level owns a level of 0: the sea.)
      if (LAKE_BED) { const lo = LAKE_BED.levelAt(x, z); if (lo > 0.05 && lo >= t) return lo; }
      if (t <= 0.05) return 0;
      let onBank = false;
      if (lakeLevelAt) { const L = lakeLevelAt(x, z, t); if (L.level > -Infinity) return L.level; onBank = L.covered; }
      const ws = ISL.hydro === 'proc' ? HYD.water(x, z) : HYD.riverWater(x, z);
      if (ws > t) return ws;
      // the cover's water class with no record behind it (a tidal flat, a pond
      // the lake pass dropped): the DEM holds it flat, as it always did. NOT on
      // a lake's bank, though - the cover grid is 10 m and the DEM is finer, so
      // it calls a strip of bank WATER round most lakes, and believing it there
      // floated 30 cm of water over ground the record itself says is dry land.
      // Measured on Jolene: 78 of 285 lakes had every one of the renderer's five
      // sample points on such a cell (2026-09-23).
      // ...and NOT on ground the premises declare dry (ISLAND-TOUR G1971): a strip, a pad, an apron, a road - a land
      // surface of the record. The cover grid calls 13 patches of 02/20's old concrete and one of 13/31's WATER (a 10 m
      // cell over a wet, dark slab), and 0.30 m of water stood on the runway: the C172 rolling across it at 16 m/s
      // nosed into it and rejected the take-off (GEAR-WATER's wheel in the water). Only a cover-water cell asks.
      if (!onBank && ISL.classAt(x, z) === ISL.WC.WATER) {
        // (a pavement's edge and its first 10 m too - the strip's shoulder, where a wheel that runs off the edge rolls)
        if (PM && !PMveil) { const ps = PM.surfaceAt(x, z); if ((ps >= 0 && ps !== SURFACE.WATER) || (PM.pavedAt && PM.pavedAt(x, z, 10))) return -Infinity; }
        return t + 0.3;
      }
      return -Infinity;
    }
    const ws = HYD.water(x, z);
    if (ws > t) return ws;
    // (G1562, REVIEW D8: the sea is the below-0 ground that REACHES the open water - a landlocked basin under 0 is the
    // bake's lake, answered above, and dry on its rim, not sea-level water with nothing joining it to the sea)
    if (t < 0 && blendM(x, z, h0(x, z)) < 0 && HYD.seaAt(x, z)) return 0;
    return -Infinity;
  }
  // (G1406) waterH's build read (the two-argument call, on terrainHBuild)
  function waterHBuild(x, z) { return waterAt(terrainHBuild(x, z), x, z); }
  function waterH(x, z, t) {
    const h = waterAt(terrainH(x, z), x, z);
    // THE SEA HAS WAVES (H4, G393; ruling ap: ONE surface, physics and
    // renderer sampling the same closed form). Only with a time argument,
    // only on the SEA (level 0 — lakes and rivers stay glassy), only when
    // the day has a sea state: the two-argument call is byte-identical to
    // what every gate and every bake reads. Gerstner heights (the design's
    // 3.1: analytic, cheap enough to sample per hull vertex per substep),
    // two octaves — the wind's own swell and a shorter cross chop.
    if (t == null || h !== 0 || !SEA.A) return h;
    // BAY-MIRROR (2026-11-03): a sheltered bay is calmer - the felt trains scaled by the island's shelter (28_island.js
    // waveK: 1 on all open water, so the open sea is byte-for-byte what it was; the wind's ripple, 0.25, deep in a bay). The
    // water shader lifts the near patch by the SAME factor from the same bytes (WATER.setCalm), so the hull sits in the wave
    // it is drawn in
    const k = WAVEK ? WAVEK(x, z) : 1;
    let y = 0;
    for (const w of SEA.W) if (w.felt !== false) y += w.A * CORE_MATH.cos(w.k * (w.dx * x + w.dz * z) - w.om * t + w.ph);
    return k < 1 ? y * k : y;
  }
  // the island's shelter (null on the analytic world and the flat field: no bay, the sea everywhere as it was)
  const CALM = ISL && typeof ISL.calmAt === 'function' ? ISL.calmAt : null, WAVEK = ISL && typeof ISL.waveK === 'function' ? ISL.waveK : null;
  // SEA STATE FROM THE WIND (ruling ar: sea state belongs to THE DAY, one
  // more consumer of setWeather's wind, never a second model). Amplitude
  // 0.018 m per m/s of wind (5 m/s: 0.09 m; 10: 0.18 - see setWind), wavelength 3 + 1.4 W
  // (5 m/s: 10 m), the swell down-wind, a 40 % chop 35 deg off it at half
  // the length. Calm air is glassy — no waves — which is the harder
  // landing (§2.5), for free. `world.sea` reads it; `setSea` overrides it
  // (the bench, a test) until the next setWind.
  // THE SPECTRUM (G460.3, the user: "your waves keep being a clearly visible grid
  // with repetition ... look at the state of the art for that issue"): a sum of
  // a FEW cosines is periodic by construction - one swell cosine lays parallel
  // ridges across the whole sea, and a handful of fixed chop trains weave over
  // it. The classical answer (Tessendorf's summed sinusoids, Crest's batched
  // Gerstner: dozens of components DRAWN FROM THE SPECTRUM) is 32 trains here:
  //   - the SWELL BAND, 8 components at wavelengths 0.78..1.28 L round the
  //     peak, +-9 deg of the wind, JONSWAP-shaped amplitudes; components a
  //     little apart in wavelength BEAT - the sea comes in groups, the ridges
  //     lose their period;
  //   - the WIND SEA, 24 components from L/1.4 to L/7 (geometric), spread
  //     narrowing toward the peak (+-12 deg long, +-55 deg short: Hasselmann)
  //     with a cos^2 weight, equilibrium amplitudes (A_i proportional to L_i)
  //     - short-crested up close, lines with groups from altitude.
  // Each band is normalised to the variance the two old trains carried (the
  // swell A^2/2, the chop (0.4 A)^2/2), so a slider's A means what it meant
  // and the floats feel the same energy. Directions and phases come from a
  // seeded generator: a day is the same day twice. The trains are WORLD DATA
  // (ruling ap): the shader draws these 32 (water.js holds 32; GATE WATER's
  // parity walks them). THE FELT BAND (G460.6): the floats are pushed by the
  // SWELL BAND (the 8 trains round L) and the wind sea (24 trains under L/1.4,
  // spread across the wind) is drawn as a slope only, like the ripple tile:
  // the hydro (G451's held forces and chine air law) water-looped the
  // crosswind take-off when it felt the long wind sea, and rides the swell
  // clean; `felt` marks the band, waterH sums it, the vertex displacement
  // follows waterH exactly (the hull sits in the wave it is drawn in). Cost:
  // waterH 0.9 -> ~1 us a call. setSea({ n: 2 }) gives the old pair.
  const SEA = { A: 0, L: 0, dir: 0, W: [] };
  const SEA_TRAINS = 32;
  // THE FELT BAND'S EDGE: the swell band (0.78..1.28 L) is felt, the wind sea (under L/1.4) is drawn
  // as a slope only. Bisected on GATE SEAPLANE's crosswind take-off (2026-09-21): the hull looping
  // on the long wind sea (5-9 m, spread across the wind) at 0.45 L, clean at 0.75 L. SEA_FELT=<f>
  // in the environment moves it for a test.
  const SEA_FELT = (typeof process !== 'undefined' && process.env && process.env.SEA_FELT) ? +process.env.SEA_FELT : 0.75;
  function seaFrom(A, L, dir, n) {
    SEA.A = A; SEA.L = L; SEA.dir = dir; SEA.W.length = 0;
    if (!(A > 0) || !(L > 0)) return;
    const N = Math.max(2, Math.min(SEA_TRAINS, n || SEA_TRAINS));
    const rows = [];
    if (N === 2) { rows.push([A, L, dir, 0], [0.4 * A, 0.5 * L, dir + 35 * Math.PI / 180, 1.7]); }
    else {
      let seed = 0x5EA5; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
      const D2R = Math.PI / 180;
      const nS = Math.max(1, Math.round(N / 4)), nW = N - nS;
      // the swell band: JONSWAP-shaped weights round L, normalised to A^2/2
      const sw = [];
      for (let i = 0; i < nS; i++) { const r = 0.78 + 0.5 * (nS === 1 ? 0.44 : i / (nS - 1)) + (rnd() - 0.5) * 0.04; const w = Math.exp(-Math.pow((r - 1) / 0.18, 2));
        sw.push({ l: L * r, w, d: dir + (rnd() - 0.5) * 18 * D2R, ph: rnd() * 2 * Math.PI }); }   // +-9 deg: a swell is long-crested (Hasselmann s ~ 10 at the peak)
      const cS = A / Math.sqrt(sw.reduce((q, t) => q + t.w * t.w, 0));
      for (const t of sw) rows.push([cS * t.w, t.l, t.d, t.ph]);
      // the wind sea: geometric wavelengths L/1.4 .. L/7, cos^2 spread, equilibrium amplitudes, normalised to (0.4 A)^2/2
      const ws = [];
      // the spread NARROWS toward the peak (Hasselmann): a long wind-sea component runs with the wind
      // (+-12 deg at L/1.4), the short chop spreads wide (+-55 deg at L/7) - from altitude the sea is
      // lines with groups, not a weave; up close the chop is short-crested
      for (let i = 0; i < nW; i++) { const u = nW === 1 ? 0 : i / (nW - 1), f = 1.4 * CORE_MATH.pow(5, u); const th = (rnd() - 0.5) * (24 + 86 * u) * D2R;
        ws.push({ l: L / f * (0.94 + 0.12 * rnd()), w: (L / f / L) * Math.pow(CORE_MATH.cos(th), 2), d: dir + th, ph: rnd() * 2 * Math.PI }); }
      const cW = 0.4 * A / Math.sqrt(ws.reduce((q, t) => q + t.w * t.w, 0));
      for (const t of ws) rows.push([cW * t.w, t.l, t.d, t.ph]);
    }
    for (const [a, l, d, ph] of rows) {
      const k = 2 * Math.PI / l;
      SEA.W.push({ A: a, k, om: Math.sqrt(9.81 * k), dx: CORE_MATH.cos(d), dz: CORE_MATH.sin(d), ph, felt: N === 2 || l >= SEA_FELT * L });   // the old pair is felt whole
    }
    // ---- WHAT THE DRAW ACTUALLY WAS (CLIMATE K4) --------------------------
    // Every row above is A, L and dir times something the seed drew: the
    // amplitude is a coefficient times A, the wavelength a RATIO times L, the
    // direction an offset from dir. Recording those three lets the sea be
    // re-applied at a new (A, L, dir) without redrawing - which is what lets it
    // follow a wind that moves instead of jumping every time one does.
    //
    // THE FELT FLAG IS THE RATIO'S, never an absolute wavelength, and that is
    // load-bearing: waterH sums the felt band ALONE, so a train crossing the
    // threshold mid-front would STEP the surface a float is riding. Decided
    // once here, invariant under any later L. (The longest wind-sea component
    // sits at ratio 0.671..0.757 against SEA_FELT 0.75 - right on the line.)
    DRAW.n = N; DRAW.rows.length = 0;
    for (let i = 0; i < rows.length; i++) {
      const [a, l, d] = rows[i];
      DRAW.rows.push({ ca: A > 0 ? a / A : 0, ratio: l / L, dth: d - dir, felt: SEA.W[i].felt });
    }
  }
  // the draw, kept so the sea can be re-applied without being redrawn
  const DRAW = { n: 0, rows: [] };
  // seaApply(A, L, dir, t0): the same draw at a new state. The temporal phase is
  // held at t0 - phi' = phi + (om' - om) t0 - so the surface is CONTINUOUS IN
  // TIME everywhere: at t0 every train reads exactly what it read a moment ago.
  // It cannot also be continuous in SPACE, because k and the directions have
  // moved; the far field slides at D x d(k.d)/dt along the ridge normal, which
  // is ~0.17 rad/s at the near patch's edge and ~0.9 at a kilometre for a front
  // relaxed over five minutes. The water's own LOD eats it: since G460.7 a
  // wind-sea train fades out of the slope between 12 and 3 px of its own
  // wavelength (the swell 6 to 2), so by a kilometre those ridges are drawn as
  // roughness, and roughness has no phase to slide. If it ever shows at the
  // hull, the remedy is an anchored phase - add (k' - k)(d . x_cg) - which makes
  // it continuous AT THE AEROPLANE and pushes the slide outward.
  function seaApply(A, L, dir, t0, ax, az) {
    if (!DRAW.rows.length || !(A > 0) || !(L > 0)) { seaFrom(A, L, dir, DRAW.n || undefined); return; }
    SEA.A = A; SEA.L = L; SEA.dir = dir;
    ax = ax || 0; az = az || 0;
    for (let i = 0; i < DRAW.rows.length; i++) {
      const r = DRAW.rows[i], w = SEA.W[i];
      const l = r.ratio * L, d = dir + r.dth, k = 2 * Math.PI / l, om = Math.sqrt(9.81 * k);
      const dx = CORE_MATH.cos(d), dz = CORE_MATH.sin(d);
      // THE PHASE IS ANCHORED AT THE AEROPLANE, not at the world's origin.
      // Holding only the TIME term leaves the SPACE term free, and the space
      // term is k times a distance: at four kilometres out, a wavelength moving
      // by a percent turns the phase through several radians IN ONE TICK - a
      // bigger step than the jump this was meant to remove (measured: 0.69 m
      // against 0.28). Anchoring both terms at (ax, az) makes the surface
      // continuous WHERE THE AEROPLANE IS - which is the only place a float can
      // feel it - and pushes the slide outward, where the water's own LOD has
      // already turned those ridges into roughness.
      w.ph += (om - w.om) * (t0 || 0) + (w.k * (w.dx * ax + w.dz * az) - k * (dx * ax + dz * az));
      w.A = r.ca * A; w.k = k; w.om = om;
      w.dx = dx; w.dz = dz;
      w.felt = r.felt;                                  // decided at the draw, never re-decided
    }
  }
  function setSea(spec) {
    if (!spec) { seaFrom(0, 0, 0); return; }
    seaFrom(spec.A || 0, spec.L || (3 + 1.4 * 5), spec.dir || 0, spec.n);
  }
  // surface: stage-2 biome classifier (WATER/SAND/ROCK/SCREE/FOREST_FLOOR/
  // GRASS from altitude+slope+moisture+distance-to-water; PAVED/GRAVEL
  // still reserved for stage 4)
  // THE ISLAND'S CLASSIFIER: the registry and the premises answer first (a
  // strip, an apron), then the sea, then the cover's effective class - tree
  // cover is the forest floor, the built-up class (the WWII cross, the town's
  // lots) is paved, bare ground is rock on a slope and scree below it, water
  // is a lake, everything green and short is grass (the muskeg included).
  const islandSurface = (x, z) => {
    const a = aeroSurfAll(x, z); if (a >= 0) return a;
    return islandGround(x, z);
  };
  // the island's own ground at a point, under whatever a strip or a premises surface says there
  const islandGround = (x, z) => {
    const h = terrainH(x, z);
    if (h <= 0.05) return SURFACE.WATER;
    const c = ISL.effClass(x, z);
    if (c === ISL.WC.WATER) return SURFACE.WATER;
    if (c === ISL.WC.TREE) return SURFACE.FOREST_FLOOR;
    if (c === ISL.WC.BUILT || c === ISL.WC.CROP) return SURFACE.PAVED;
    if (c === ISL.WC.BARE || c === ISL.WC.SNOW) {
      const d = 8, g = Math.hypot(terrainH(x + d, z) - terrainH(x - d, z), terrainH(x, z + d) - terrainH(x, z - d)) / (2 * d);
      return g > 0.7 ? SURFACE.ROCK : SURFACE.SCREE;
    }
    return SURFACE.GRASS;
  };
  // (the test field: grass, under whatever a strip or a premises surface says there)
  const flatSurface = (x, z) => { const a = aeroSurfAll(x, z); return a >= 0 ? a : SURFACE.GRASS; };
  const surface = ISL ? islandSurface : FLAT ? flatSurface : B.surface;
  // G1091: THE TREES' GROUND - the class a tree's placement reads (the fill's FOREST_FLOOR / GRASS test). 'today': the
  // surface, as it was (`sc` the caller's own reading of it). 'map' / 'mapx': a premises surface still answers (an
  // apron, a road, a yard - and in 'mapx' the shoulders), but the registry's strip box past the paving (its
  // wid/2 + 6 m margin is the wheels' ground, not the trees') and, in 'map', a runway's gravel shoulder give way
  // to the island's own class: the map. world.surface is untouched - the wheels roll on what they rolled on.
  function treeGround(x, z, sc) {
    const m = rwyTrees();
    if (m === 'today') return sc !== undefined ? sc : surface(x, z);
    let p = PM.surfaceAt(x, z);
    if (p >= 20 && p <= 22 && typeof GROUND_WX !== 'undefined') p = GROUND_WX.dryOf(p);   // (LADDER: a tree reads a weather strip's dry rung - never the day's)
    if (p >= 0 && !(m === 'map' && PM.shoulderAt(x, z))) return p;
    const a = AERO.surfaceAt(x, z); if (a >= 0) return a;
    return islandGround(x, z);
  }

  // ---- v1 tiled features: lazy bucketing of the eager tree array plus
  // stage-1 river reaches (a reach spanning several tiles appears in each
  // of them — reach records {pts, ws, w, d, acc, term} are shared refs).
  // trees stays ONE flat index-stable array — treesNear returns indices
  // into it and the solver depends on that; tiles hold the same objects.
  // roads/buildings are empty until WORLD-GEN-PROC stage 3.
  // tile() is never called during makeWorld: zero load-time cost.
  const TILE = 512;
  let tileIndex = null;
  function tile(ix, iz) {
    if (!tileIndex) {
      tileIndex = new Map();
      const rec0 = key => {
        let rec = tileIndex.get(key);
        if (!rec) tileIndex.set(key, rec = { trees: [], rivers: [], roads: [], buildings: [] });
        return rec;
      };
      for (const t of trees) rec0(Math.floor(t.x / TILE) + ',' + Math.floor(t.z / TILE)).trees.push(t);
      const bucketPoly = (obj, list) => {
        const keys = new Set();
        for (let i = 0; i + 1 < obj.pts.length; i++) {
          const tx0 = Math.floor(Math.min(obj.pts[i][0], obj.pts[i + 1][0]) / TILE);
          const tx1 = Math.floor(Math.max(obj.pts[i][0], obj.pts[i + 1][0]) / TILE);
          const tz0 = Math.floor(Math.min(obj.pts[i][1], obj.pts[i + 1][1]) / TILE);
          const tz1 = Math.floor(Math.max(obj.pts[i][1], obj.pts[i + 1][1]) / TILE);
          for (let a = tx0; a <= tx1; a++) for (let b = tz0; b <= tz1; b++) keys.add(a + ',' + b);
        }
        for (const key of keys) rec0(key)[list].push(obj);
      };
      for (const r of HYD.rivers) bucketPoly(r, 'rivers');
      for (const r of SET.roads) bucketPoly(r, 'roads');
      for (const b of SET.buildings) rec0(Math.floor(b.x / TILE) + ',' + Math.floor(b.z / TILE)).buildings.push(b);
    }
    const key = ix + ',' + iz;
    let rec = tileIndex.get(key);
    if (!rec) tileIndex.set(key, rec = { trees: [], rivers: [], roads: [], buildings: [] });
    return rec;
  }

  // ---- THE WIND: the climate's (09_climate.js, K0 2026-09-22) -------------
  // The field the fleet was calibrated in (G72: base x power-law shear + the
  // four gust sines, the exact zero W0 when nothing is set) moved there
  // VERBATIM and is the whole field whenever the spec names no rich term; the
  // terrain-following flow, the breeze, the thermals and the winds aloft are
  // its rich terms. The day is made first: the climate's slow terms read it.
  const day = DAY.makeDay((opts && opts.day) || null, GEO);
  dayRef = day;   // (SNOW-MUD LADDER: soilNow reads it from here on)
  const climate = CLIMATE.make({
    terrainH, surface, SURFACE, bounds: BOUNDS, day, geo: GEO, seed: SEED,
    atmos: () => airNow(),                    // the column, live (K2)
    groundVer: () => groundVer | 0,           // G611: the ground's version (setPremises bumps it)
    typeAt: ISL && ISL.ttype ? (x, z) => { const k = ISL.cellAt(x, z); return k < 0 ? -1 : ISL.ttype[k]; } : null,
    coastAt: ISL ? ISL.coastAt : null,
  });
  const wind = climate.wind;
  function setWind(spec) {
    const r = climate.setWind(spec);
    // ...and the sea follows the wind (H4, G393)
    const b = r.base;
    const Wv = Math.hypot(b[0], b[2]);
    seaTarget.A = Wv > 0.5 ? 0.018 * Wv : 0; seaTarget.L = 3 + 1.4 * Wv; seaTarget.dir = Math.atan2(b[2], b[0]);
    // A SEA TAKES TIME (CLIMATE K4). With `seaTau` declared on the day the state
    // is relaxed toward this target by the world's own tick instead of being
    // rebuilt on the spot; at the default 0 it is rebuilt on the spot, which is
    // exactly the line below and exactly what every gate has measured.
    if (day.seaTau > 0 && SEA.A > 0) return;
    // THE WIND -> SEA LAW (G460.6): 0.018 m of amplitude per m/s, calibrated to the SMB fetch-limited
    // sea of a 10 km sound (H_s 0.26 m at 5 m/s, 0.5 at 10; A_equiv = H_s / 2.8) - G393's 0.04 was a
    // guess that put a 0.57 m significant sea under a 5 m/s breeze, and with a real spectrum (groups
    // twice the single amplitude) the crosswind take-off of GATE SEAPLANE water-looped in it
    seaFrom(Wv > 0.5 ? 0.018 * Wv : 0, 3 + 1.4 * Wv, Math.atan2(b[2], b[0]));
  }

  const seaTarget = { A: 0, L: 10, dir: 0 };
  // seaRelax(dtDay, simT): the sea walks toward the wind's target on the DAY's
  // clock - the sea state is WEATHER, and weather is the slow clock's (the wave
  // PHASE is the sim's, which is why t0 here is the sim time). A sea builds over
  // tens of minutes and lies down more slowly still, so growth runs at tau and
  // decay at 1.5 tau.
  // HOW FAST A SEA MAY BUILD, and what it costs. A wave field whose wavelength
  // is changing cannot be continuous everywhere at once - only at the anchor -
  // so the residual motion near the craft is set by how fast L moves. MEASURED
  // (a 5 -> 16 m/s step, the worst second within 150 m of the anchor):
  //     tau  120 s   built in 15 min of day time   0.22 m/s   a visible wobble
  //     tau  300 s   38 min                        0.10 m/s
  //     tau  900 s   an hour+                      0.035 m/s  a smooth build
  //     tau 1800 s                                 0.018 m/s
  // So 900 is the honest default for a day that wants one: a sea that takes the
  // better part of an hour to get up, which is what a sea does.
  // The residual scales with the DAY's rate, as it must: at 60x the weather is
  // moving sixty times faster, so the sea builds sixty times faster and the
  // surface near the craft moves with it (0.30 m a frame at 600x against
  // 0.035 at 1x). Sub-stepping the relaxation was tried and bought nothing
  // measurable - the total change over a frame is the total change - so it is
  // not here.
  function seaRelax(dtDay, simT, ax, az) {
    const tau = day.seaTau;
    if (!(tau > 0) || !(dtDay > 0)) return false;
    const gk = 1 - Math.exp(-dtDay / tau), dk = 1 - Math.exp(-dtDay / (1.5 * tau));
    const k = seaTarget.A >= SEA.A ? gk : dk;
    const A0 = SEA.A, L0 = SEA.L, d0 = SEA.dir;
    let dd = seaTarget.dir - SEA.dir;                   // the shortest way round
    while (dd > Math.PI) dd -= 2 * Math.PI;
    while (dd < -Math.PI) dd += 2 * Math.PI;
    const A = SEA.A + (seaTarget.A - SEA.A) * k;
    const L = SEA.L + (seaTarget.L - SEA.L) * k;
    const dir = SEA.dir + dd * k;
    if (Math.abs(A - A0) < 1e-6 && Math.abs(L - L0) < 1e-5 && Math.abs(dir - d0) < 1e-6) return false;
    if (!(A > 0)) { SEA.A = A; SEA.L = L; SEA.dir = dir; return true; }
    if (!DRAW.rows.length || A0 <= 0) seaFrom(A, L, dir);   // the first sea of a calm day is a fresh draw
    else seaApply(A, L, dir, simT || 0, ax, az);
    return true;
  }
  // ---- the day: ONE weather state, air and wind together (G72) ------------
  // setWeather({ oatC, qnhPa, wind: { base, gust } }) — everything a day is.
  // They are one object rather than two setters because a hot gusty afternoon
  // is ONE thing a player picks, and because the solver has to be able to ask
  // "what is the air here" without knowing which preset put it there.
  //
  // `atmos` is read through a GETTER on the returned world so the sim sees a
  // change live, exactly as it already does for wind — no reset, mid-flight.
  // Absent weather is the standard day and the zero wind vector, so every
  // existing gate is untouched by the mere existence of this.
  //
  // THE DAY (SKY S1, 2026-09-14) extends this rather than standing beside it:
  // `day` (07_day.js) holds WHEN and WHERE and WATER and AEROSOL as well as
  // the air, and `atmos` is rebuilt ONLY when an air field moved — the same
  // object otherwise, so a consumer holding it (and GATE DAY) can tell. The
  // clock advances through day.advance(), which only the viewer calls.
  let weather = null;
  let atmos = ATMOS_ISA;
  // THE AIR IS REBUILT LAZILY ON THE DAY'S OWN KEY (CLIMATE K2). It used to be
  // rebuilt when `set` reported an air field had moved, which is still true and
  // still enough for a declared change — but the clock can now MAKE weather
  // (the diurnal swing, a front's temperature and pressure), and `advance()`
  // deliberately never bumps the version. So the getter compares the day's
  // `airKey` — one number over everything makeAtmos reads — and rebuilds only
  // when it has moved. A day with neither a swing nor a front has a constant
  // key, so `atmos` stays the SAME OBJECT and GATE DAY's identity check holds.
  let atmosKey = null;
  function airNow() {
    const k = day.hasAir ? day.airKey : null;
    if (k !== atmosKey) { atmosKey = k; atmos = k == null ? ATMOS_ISA : makeAtmos(day.air()); }
    return atmos;
  }
  // THE PLAN'S WIND (WEATHER-SEASON): under a weather plan the day's wind is the plan's (day.wind is the EFFECTIVE spec),
  // so a set naming `plan` or `wind` takes it, and the tick re-resolves the climate whenever the plan's quantised wind
  // moves (`day.plan.windKey`: 0.1 kt, 1 deg, 0.01 of gust - a few re-resolves an hour). The sea walks after it (the
  // plan's seaTau). Without a plan every line is as it was.
  let planWindKey = null;
  function planWind() {
    const k = day.plan ? day.plan.windKey : null;
    if (k === planWindKey) return false;
    planWindKey = k;
    setWind(day.wind || null);
    return true;
  }
  function setDay(spec) {
    day.set(spec);
    airNow();
    if (day.plan || (spec && 'plan' in spec)) { planWindKey = NaN; planWind(); }   // NaN: equal to no key, so this set always takes the wind (a plan lifted gives the declared one back)
    else if (spec && 'wind' in spec) setWind(spec.wind || null);
    else climate.refresh();                   // a front or a swing moved: re-resolve the column (K2)
  }
  // dayTick(dt): the VIEWER's clock step - the day advances and the wind
  // follows the front through it. The solver never calls this (a gate's day is
  // frozen and its air is constant), which is the two-clocks rule (09_climate).
  function dayTick(dt, simT, ax, az) {
    if (!(dt > 0)) return;
    const st0 = day.storm ? day.storm.I : 0, sw = day.diurnalC > 0;
    const u0 = day.utc;
    day.advance(dt);
    const st1 = day.storm ? day.storm.I : 0;
    if (day.plan && planWind()) { /* the plan's wind moved: setWind re-resolved the column, the front's hand with it */ }
    else if (st0 !== st1 || (sw && day.storm)) climate.refresh();
    else if (st1 > 0) climate.refresh();
    airNow();
    // the sea walks after the wind, on the same clock the wind moved on
    // REVIEW 2026-10-04 (B15): day.advance wraps utc at 86400, so the first tick across midnight read ~86380 s and the
    // sea snapped to its target in one tick; the elapsed day-time is the wrapped difference
    // (G1567: wrapped into +-half a day and taken absolute - the positive modulo would read a BACKWARD step of the day
    // (-20 s) as ~86 380 s and snap the sea; forward steps under 12 h read the same either way. NOT the cause of the
    // FRAMECOST reds it was first suspected of: those are the parked cook's build-id key, see HANDOVER G1560-G1569)
    let dU = day.utc - u0; dU -= 86400 * Math.round(dU / 86400);
    seaRelax(Math.abs(dU), simT, ax, az);
  }
  // setWeather({ oatC, qnhPa, wind }) — the AIR + WIND subset, as it always was:
  // absent fields are CLEARED (the standard day, the zero wind), so the
  // CONDITIONS presets and every gate read exactly what they read before.
  function setWeather(spec) {
    weather = spec || null;
    const p = { wind: spec ? (spec.wind || null) : null };
    for (const k of ['oatC', 'dISA', 'qnhPa', 'dewC', 'rh']) p[k] = spec && spec[k] != null ? spec[k] : null;   // the AIR, and the WATER when a preset names it
    setDay(p);
  }

  // P1.A (PILOT-ROADMAP §3.2): THE CANOPY — the top of the vegetation over
  // (x, z): the tallest tree within `r` (40 m by default) of the point, at
  // 16 m per unit of its placed scale — a stand-in for the packs' own
  // heights (13-20 m at size 1, trees_pack.js; the viewer draws the pack,
  // not `s`) until the placement publishes them. 0 in the clear. The
  // runway model's obstacle cone reads it (25_airfield.js); the viewer's
  // canopy map is a different thing (a shadow).
  const _cnr = [];
  function canopyH(x, z, r) {
    r = r || 40;
    treesNear(x, z, _cnr);
    let top = 0;
    for (const i of _cnr) {
      const t = trees[i], d2 = (t.x - x) * (t.x - x) + (t.z - z) * (t.z - z);
      if (d2 <= r * r) top = Math.max(top, 16 * t.s);
    }
    return top;
  }
  return {
    // ---- v1 contract (futureDesigns/WORLD-CONTRACT.md) ----
    v: 1, seed: SEED,
    flat: FLAT,   // G3790: the test field (opts.flat) - the physics worker makes its own with the same switch
    bounds: BOUNDS,
    island: ISL ? { id: ISL.id, canopyAt: ISL.canopyAt, effClass: ISL.effClass, classAt: ISL.classAt, coastAt: ISL.coastAt, seaFloor: ISL.seaFloor,
                    lakeBed: ISL.lakeBed || null, LAKE_BED: ISL.LAKE_BED || null,   // G1335: the carved lakebed (the far terrain's patches take it)
                    WC: ISL.WC, hMax: ISL.hMax, grid: ISL.grid, albedo: ISL.albedo,
                    tint: ISL.tint, ori1: ISL.ori1, coast: ISL.coastU8 || null, canopy: ISL.canopyU8 || null, canopyP90: ISL.canopyP90,
                    cover: ISL.coverU8 || null, ndvi: ISL.ndvi || null, lake: ISL.lake || null, ttype: ISL.ttype || null, lakes: ISL.lakes || null, hydro: ISL.hydro, cellAt: ISL.cellAt,
                    farHeader: ISL.farHeader, farRoot: ISL.farRoot,
                    places: (ISL.premCook && ISL.premCook.places) || null } : null,   // G841: the premises cook's places (the tallies render_premises dresses on)
    terrainH, waterH, terrainHBuild, terrainHExact, waterHBuild, buildReads, surface, SURFACE, groundMaxRect,
    // WS-140 (snow on the buildings): is the ground at a point snow - a snow surface the record laid (SNOW-MUD's
    // packed / powder / wet, the wheels' ground), or the island's own ground drawn white: its TERRAIN TYPE 9 'snow'
    // (island_prep's ttype byte, the code the splat paints and 28c_biomes names - what the user sees on Mount Ardent's
    // summit; the wheels read it as scree or rock) or the cover class SNOW. 1 or 0; the buildings read it round their foot.
    snowAt: (x, z) => {
      const s = surface(x, z);
      if (s === SURFACE.SNOW_PACKED || s === SURFACE.SNOW_POWDER || s === SURFACE.SNOW_WET) return 1;
      if (!ISL) return 0;
      if (ISL.ttype && ISL.cellAt) { const k = ISL.cellAt(x, z); if (k >= 0 && ISL.ttype[k] === 9) return 1; }
      return (ISL.effClass && ISL.WC && ISL.WC.SNOW !== undefined && ISL.effClass(x, z) === ISL.WC.SNOW) ? 1 : 0;
    },
    terrainMemo: () => ({ ...terrainMemoStats, legacy: !!terrainHashLegacy, wearBase: !!terrainWearMemo, slots: TH_N }),
    stoneH: (x, z) => (PM && PM.stonesAt ? PM.stonesAt(x, z) : 0),   // (DIRT-STRIP: what of terrainH is a stone's body)
    // ROCK-STUDY (17 Nov, the user: "a runway there with terraforming ... should follow the terraforming rules"): how much of the
    // NATURAL ground the premises keep at (x, z) - 1 untouched, 0 graded flat - read off the composer itself: its modifiers are
    // blends, affine in the ground under them (terrainH's lakebed note), so a metre more of base ground comes through as (1 - w).
    // Exact to every modifier's own falloff; the rock (its exposure, relief, boulders - rock_ring) is multiplied by it
    terrainKeep: (x, z) => { if (!PM) return 1; const h0 = baseH(x, z), f = h => (PM.terrainFast ? PM.terrainFast(x, z, h) : PM.terrainH(x, z, h)); const k = f(h0 + 1) - f(h0); return k >= 1 ? 1 : (k <= 0 ? 0 : k); },
    roughAt: (x, z) => !!(PM && PM.roughAt && PM.roughAt(x, z)),   // (SNOW-MUD: on a bumpy strip's box - the wheel's envelope, 30_solver)
    // (SNOW-MUD LADDER: the soil's water this world reads, a weather code's rung now, the dev override - 07f GROUND_WX)
    soilNow, surfaceNow, setGround, setGroundLadder, get groundForce() { return groundForce; },
    // (PERF-WORLDBUILD: the weather codes' worn-relief scales now; held for a job - wearHold above)
    wearScales: () => ({ 20: wearScale(20), 21: wearScale(21), 22: wearScale(22) }), setWearScales: o => { wearHold = o || null; },
    wxAt: (x, z) => { const s = aeroSurfRaw(x, z); return s >= 20 && s <= 22 && typeof GROUND_WX !== 'undefined' ? GROUND_WX.state(s, soilNow()) : null; },   // a weather strip's rung here (null off one)
    get slopeMax() { return PM ? undefined : SLOPE_MAX; },   // the cone's bound (30_solver.js); none under a premises layer
    // REG-GRID (29 Dec): registryChanged() after any IN-PLACE edit of an aerodrome record (the contract above regSurf); the three
    // registry queries through the grid and as the full scan, for GATE REGGRID and the probes
    registryChanged, registryQueries: { regSurf, regMargin, inRunBox, regSurfScan, regMarginScan, inRunBoxScan },
    TILE, tile, aerodromes, marginGrassAt, settlements: SET.settlements,   // marginGrassAt: GRASS-ON-GREEN (16 Nov) the margin gives way
    treesNear, canopyH,
    // G1481 (WOODLAND): whether the solver tests the woodland's cylinders (world.trees). True in a world no viewer
    // stands on (the gates, a replay); the game's viewer draws the fill in their place and turns them off - the
    // page's world and the worker's (sim_link 'wsolid') - so nothing the aeroplane can hit goes undrawn
    woodSolid: true,
    setWoodSolid(on) { this.woodSolid = !!on; return this.woodSolid; },
    // GRASS-ON-GREEN (16 Nov): the premises' grass law, live - the editor's rows call THIS, so sim_link replays it on the worker's
    // world (WORLD_FNS): `hard` and the clears move the wheels' ground (giveWay), not only the look. () reads
    setGrassSides(o) { return typeof PREMISES_GEN !== 'undefined' && PREMISES_GEN.grassSides ? PREMISES_GEN.grassSides(o) : null; },
    // THE OBSTACLES (G433): the registry of solid things the solver pushes out of (29_obstacles.js) -
    // the settlements' own buildings stand in it from the start as plain boxes; the viewer adds what
    // it stands (houses, props, cars, parked aeroplanes) and moves the traffic
    obstacles,
    // informative stage-3 block (not contract surface): road/building
    // records and queries for gates, renderer and debug.
    // inCore / settlements published 2026-09-22: what stands beside a road (the guardrail) asks
    // whether a point is inside a settlement's core - the user's "nothing but forest"
    // G1253: the old world's generated strips - how many, and what their search cost (none on an island)
    genStrips: { n: AERO.strips.length, bakeMs: AERO.stats.bakeMs },
    roadNet: { roads: SET.roads, buildings: SET.buildings, roadNear: SET.roadNear, inCore: SET.inCore, settlements: SET.settlements, bakeMs: SET.stats.bakeMs },
    // informative stage-1 block (not contract surface): gates/debug read
    // reach records and bake stats here without walking every tile.
    hydro: { grids: HYD.grids, rivers: HYD.rivers, lakeCount: HYD.lakeCount, lakeCells: HYD.lakeCells, bakeMs: HYD.stats.bakeMs, water: HYD.water, lakeSurf: HYD.lakeSurf, cellW: HYD.stats.cellW, distW: HYD.distW },
    // ---- the day (G72): the air is a getter so it is read LIVE ----
    get atmos() { return airNow(); },
    get weather() { return weather; },
    setWeather,
    // ---- THE DAY (SKY S1): the whole day, read live; the sun in its sky ----
    day, setDay, dayTick, geo: GEO,
    // H4 (G393): the sea state (read live) and its override
    get sea() { return SEA; }, setSea,
    // BAY-MIRROR: the sea's calm factor (0 a sheltered bay .. 1 the open sea) and its field, the bytes the water shader samples
    calmAt: CALM ? (x, z) => CALM(x, z) : () => 1,
    waveK: WAVEK ? (x, z) => WAVEK(x, z) : () => 1,   // the factor waterH puts on the sea's waves (the shelter with the wind's ripple kept)
    calmField: () => ISL && typeof ISL.shelter === 'function' ? ISL.shelter() : null,
    // K4: the state the sea is walking toward, and the walk itself (the viewer
    // pushes world.sea at the shader when `seaChanged` says the trains moved)
    get seaTarget() { return seaTarget; }, seaRelax,
    // ---- v0 shim: same live objects, byte-identical values ----
    trees, meadows, CELL, wind, setWind, treeHits,
    // ---- THE CLIMATE (K0): the field's keeper — sample(), the relief raster, the stats
    climate,
    // ---- THE PREMISES (G385): the layer, its record, and the setter that recomposes it live
    // (terrainH and the surface read PM at call time; the trees were placed once, at the make)
    premises: { get overlay() { return PM; }, get rec() { return PMrec; }, set: setPremises, setSteps: setPremisesSteps, base: baseWorld },
    // THE COVER'S QUERY (contract v1.17, 2026-09-22): what the cover ring may plant at a world point -
    // null (the biome's own) or { kill, boost, kind, cls, grass }: the premises' answer where it has
    // one (its strips, roads, aprons, plots - 27_premises.js coverAt), else the analytic world's
    // own roads (a 'road' 5 m of gravel, a 'track' 3 m of worn grass, band 1.2) and its strips (by
    // their surface class). The viewer adds `col`, the drawn ground's colour (render_world.js).
    coverAt,
    // G1091: the trees by the runways - the variant ('today' | 'map' | 'mapx', a data island's; 'today' elsewhere),
    // the runways' clearance at a point (the box in 'today', the pavement by the variant) and the class a tree's
    // placement reads; the woodland above and the renderer's fill ask the same three
    rwyTrees, treeAeroBlocked, bushAeroBlocked, stripPlantBlocked, treeGround,
  };
}

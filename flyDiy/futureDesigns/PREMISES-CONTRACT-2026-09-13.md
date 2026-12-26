# PREMISES-CONTRACT — the record the world editor writes, and the entry every asset session delivers
### (2026-09-13, from the user's brief: "the asset detail sessions will provide their assets through a contract")

STATUS: **v1 — FROZEN at commit.** The cable-car, factory (the Kennecott mill extended) and
totems/props sessions build against this; the editor session consumes it. Changes after the freeze
are APPENDED as `v1.x` amendments in §9, never edits to the tables above them. The bench that reads
it: `tools/_premises.html` (PREMISES-EDITOR-2026-09-13.md).

THE USER'S ASK (2026-09-13): *"We'll need a structure for invoking these in game, an editor prototype,
where zones can be defined, and specific buildings placed, basic roads traced. […] decide a way we
can control the sowing of these accurately (the idea of dual system zoning with auto construction,
and dedicated buildings sounds good. Yet dedicated buildings are complex, since they involve
connected separate buildings, connected through conveyors in the case of the factory, and cables for
the cable car. This will need to be dynamic. […] the asset detail sessions will provide their assets
through a contract. Let's do first a bench of the editor, into its own session, and a contract
proposal."*

WHAT IT RELATES TO:
- `WORLD-CONTRACT.md` — the world is a pure, deterministic data API with no THREE types; this document
  keeps that rule for everything the editor writes.
- `WORLD-V2.md` §6 (the modifier layer: flatten / grade / ramp / surface / material / exclude /
  objects, live and baked modes that must agree) and §7 (zones are data) — the record's terrain layers
  ARE §6's typed list; §6.3's agreement is GATE PREMISES rule 12.
- `ROADMAP.md` Phase 4 (LITTLE AIRPORTS) items 1-3b — "the editor may only ever write modifier
  records; physics and renderer must agree in the same frame".
- `TRAM-MOTION-2026-09-13.md` (village-tram branch) — the first LINK solver, `tramLine`, and the
  `stats.station.hooks` it reads.
- `tools/_village_gen.js` — `THEMES` / `placeSite` (the seed of a SITE), `makePlots` (the seed of
  SOWING), `polyRoad` (the road frame), `mulberry32`; `tools/_totem_gen.js` — `totemPlan.footprint`
  ("the park publishes the shape; the world owns the height", the ruling every `flatten` entry follows).
- `src/core/25_airfield.js` — `AIRFIELD_SITES` (the null slots M1..M3 = the granting hook),
  `sitePattern` (an authored `site.pattern` returned verbatim = the editor's write slot),
  `sitePatternIssues` (the validator).
- `src/viewer/garage.js` `envelope`/`unwrap` and `src/core/60_gen_spec.js` `GEN_MIGRATORS` — the
  save/migrate pattern mirrored here.

---

## 0. THE PRINCIPLE, IN FIVE RULES

1. **The record is data.** No function, no THREE type, no mesh. Every height is RELATIVE to the base
   ground at the premises' anchor. A record is what the editor saves, what the game loads, what a
   gate composes headless.
2. **The editor writes records; it never mutates terrain.** Terrain, surface, trees, roads and
   runways are all reached through modifiers composed at ONE seam in `20_world.js`, dead when no
   premises is loaded — so GATE WORLD's goldens do not move (ROADMAP Phase 4 §3).
3. **A generator publishes; the world places.** A generator draws its building in its OWN frame from
   `P` and `P.ground(lx, lz)`; it publishes its footprint, its ground need, its hooks, its lights /
   smoke / people. Where it stands, what is flattened under it and what connects to it are the
   record's business, never the generator's.
4. **Connections are LINKS, and links are solved.** A link names two hooks by (item, hook name) and a
   kind; a solver per kind turns them into geometry and `P` patches; moving either end re-solves.
   `tramLine` (the cable) and the mill's `tramTo` (the conveyor) are the first two solvers, taken
   verbatim from the village.
5. **Everything is seeded per element**, so adding, moving or reordering one thing never reshuffles
   another — the author's hand is never undone by a re-sow.

---

## 1. THE PREMISES RECORD

### 1.1 The envelope (the garage's, verbatim in shape)

```js
{ what: 'flydiy-premises', v: PREMISES_V /* 1 */, name: 'kennecott' | null,
  premises: { ...the record... },
  plaque: null | { tris: [lod0, lod1, lod2, lod3], lights, smoke, people, plots, links, measuredV },
  log: { built: null, tests: [], flights: [] } }
```

Rulings carried over from the aeroplane's store (`garage.js` `envelope`/`unwrap`, G63, G190):
what is saved is the record, nulls and all (a null is "derived — keep deriving"); `plaque` and `log`
ride BESIDE the record, never inside it (a measurement is not a design decision); `name` is `null`
when there is no slot, never a placeholder; `unwrap` accepts a bare record; a load REPLACES.
`PREMISES_MIGRATORS = { fromVersion: rec => rec }` lifts one version each, runs before normalise, on
the raw shape the old bench actually saved (`60_gen_spec.js` `genMigrateSpec`'s walk).

### 1.2 The record

```js
premises = {
  v: 1, id: 'kennecott', name: 'Kennecott - the mine', seed: 3,

  frame: {
    kind: 'road' | 'free',
    // 'road' = placeSite's frame verbatim: x is arclength along the anchor road from the anchor,
    //          z is inland along the road's normal THERE (a bend bends the premises with it)
    // 'free' = a rigid frame (x, z, yaw): airfields, harbours, anything that brings its own roads
    extent: { x0, x1, z0, z1 },            // the premises' box in its own frame: the spatial index, the settle exclusion
    anchors: {                             // per WORLD id; the anchor dies with a world, the premises does not
      'W-24km': { x, z, yaw, road: { net: 'stage3', near: [x, z] } | null },
      'ursoy':  null,
    },
  },

  layers: {
    terrain: [                              // WORLD-V2 §6.2, authored; composition order = array order
      { id, kind: 'flatten', poly, level, falloff, abs: false, order },
      { id, kind: 'grade',   pts: [[x, z, y], ...], width, crossfall, falloff },
      { id, kind: 'ramp',    poly, plane: [a, b, c], falloff } ],
    surface:  [ { id, poly, surface: SURFACE.GRAVEL } ],                    // reaches physics (GROUND_SURF row)
    material: [ { id, poly, splat: { gravel: 0.8, grass: 0.2 } } ],         // paint only, never moves anything
    exclude:  [ { id, poly, what: ['trees', 'rocks', 'settle'] } ],
    roads:    [ { id, pts: [[x, z], ...], w: 3.6, cls: 'gravel', graded: true } ],
    runways:  [ { id, name, c: [x, z], hdg, len, wid, surface, elev, kind: 'strip',
                  profile: [[t, y], ...] | null,                            // longitudinal; null = flat (the strip is a PROFILE, ROADMAP P4 §2)
                  site: { hangar, apron, taxiway, fence, stand, taxiOut, ... } | null,  // AIRFIELD_SITES' shape (25_airfield.js)
                  pattern: null | { nodes, arcs, routes, stops, runway, approaches } } ],  // sitePattern's verbatim slot
    zones:    [ { id, kind, poly, density, seed: null, palette: null, rules: {} } ],   // §4
    sites:    [ { id, name, at: { x, z, yaw },
                  items: [ { id, key, x, z, yaw, P: {}, onRoad, bottomOnRoad } ],      // THEMES generalised: an item is a CATALOGUE KEY
                  yard: { x0, x1, z0, z1 } | null } ],
    links:    [ { id, kind, from: { item, hook }, to: { item, hook }, P: {}, dynamic: true } ],   // §3
    objects:  [ { id, key, x, z, yaw, y: null, P: {} },                     // one placed building / prop by hand
                { id, kind: 'tree', x, z, key, size, yaw } ],               // TREE_PLACE's own record (render_world.js)
  },

  budget: { tris: 400000, lights: 24, smoke: 6, people: 40 },               // declared targets; the plaque MEASURES
}
```

Field notes:
- `id`s are stable strings assigned at creation (`z3`, `s1`, `k2`), never re-indexed. Array order is
  composition precedence only.
- A site's `items[].x/z/yaw` are in the SITE's frame (`at`), which is in the premises' frame — two
  nesting levels, no more. Links refer to `(item, hook)`, never to coordinates.
- `runways[]` carries the `W.aerodromes` fields by their existing names so the pilot, `regSurf`,
  `sitePattern` and `placeAtAerodrome` read the composed record untouched.
- `surface` uses the `SURFACE` enum of `20_world.js` (GRASS 0 · ROCK 1 · SCREE 2 · FOREST_FLOOR 3 ·
  WATER 4 · PAVED 5 · GRAVEL 6 · SAND 7); the friction row is `GROUND_SURF[surface]`
  (`00_registry.js`).

### 1.3 The composition order (fixed; a later stage never feeds an earlier one)

```
T0   the host terrain (world.terrainH; on the bench the adapter { terrainH: T.h, waterH: () => T.waterY })
     y0 = T0(anchor); every relative height adds y0
1    AUTHORED terrain modifiers, in array order
2    roads      -> each `graded` road contributes a DERIVED grade (node heights = T1 at its points) + a surface strip of width w
3    runways    -> a DERIVED grade from the profile, a DERIVED surface, a DERIVED exclude(trees, 30 m), an aerodrome record
     = T1
4    surface / exclude polygons registered (queries, not heights)
5    PLACEMENT on T1: sites (placeItem = placeSite's item body, generalised to a catalogue entry)
                      -> zones sown (§4) -> objects
     every placed item whose entry says ground.need:'flatten' appends a DERIVED flatten (level by the entry's rule) + a DERIVED keepOut exclude
     = T2
6    one RE-GROUND pass: every record's y = T2(x, z); ground = T2(toWorld) - y; floorY by the entry's standing rule
     (no iteration: a flatten makes its footprint exactly `level`; two overlapping flattens at different levels are a VALIDATOR error, not a fixed point)
7    LINKS phase A  (needs:'placed'): conveyor, path, pier, roadThrough — they patch P before any build
8    BUILDS         (the caller's build(entry, P, lod): the bench's with a finish, the gate's plain)
9    LINKS phase B  (needs:'built'):  cable — reads built.stats hooks, rebuilds <= 3 passes (tramLine verbatim)
10   MATERIAL last (paint never moves anything)
```

DERIVED modifiers live in the overlay, never in the record. The editor writes ONLY authored records.

### 1.4 Seeding

`seedOf(premises.seed, layer, id) = hash32(seed, fnv(layer + ':' + id))`; each element gets its own
`mulberry32` stream (the village's, `_village_gen.js` ~:518, moved). Per plot:
`hash32(zoneSeed, road.id, plotIndex)`; per house: `1000 + plotSeed` into `placeHouse`'s `seed`.
Consequence: adding a zone or reordering layers never reshuffles another zone's houses (today's
`makeVillage` shares one `rnd`; the sower does not).

### 1.5 The local frame and the anchor — sound, with two constraints

`placeSite` already is it: THEMES items are authored in the road frame and stood on the world by
`road.at(S.t + it.x)`. Generalising that to the whole record answers ROADMAP Phase 4's honest cost
("coordinates authored on the 24 km world die at W5"): only `frame.anchors['W-24km']` dies; the
relative heights and the local coordinates survive; the island gets its own anchor entry.

Constraints: (a) the `'road'` frame shears on bends — it is injective only while `max|z|` over the
extent is below the anchor road's minimum bend radius; `premisesIssues` computes that radius and
REFUSES `'road'` when it is violated (use `'free'`). (b) `y0` is the BASE terrain at the anchor (`T0`,
before any premises modifier), so grading the anchor road later does not move the datum.

---

## 2. THE CATALOGUE ENTRY — what a generator exports

Each generator exports its own catalogue ON ITS EXISTING API OBJECT, so no file is shared between
parallel sessions: `HOUSE_GEN.CATALOGUE`, `BIG_GEN.CATALOGUE`, `SHED_GEN.CATALOGUE`,
`TRAM_GEN.CATALOGUE`, `TOTEM_GEN.CATALOGUE`, `FACTORY_GEN.CATALOGUE` (if the mill's extension ever
outgrows the house composite), each with `CATALOGUE_V = 1` and `CATALOGUE_ALIASES = { 'old key':
'new key' }`. The edit each session makes to a hot file is ONE block, appended immediately before its
own export line (`window.HOUSE_GEN = {`, `window.BIG_GEN = {`, `window.TOTEM_GEN = API`, …), as
separate `X.CATALOGUE = […]` assignments after the export where the export literal must not be edited.

```js
CATALOGUE = [ {
  key: 'house/kennecott mill',        // '<ns>/<preset>' — unique by construction; ns = the generator's
  kind: 'building' | 'complex' | 'park' | 'prop' | 'strip',
  gen: 'HOUSE_GEN', preset: 'kennecott mill', P: {},          // P = overrides the entry always applies

  frame: 'house' | 'park' | 'prop',
  // house: datum at the origin, +z the front / road side, x along L, y up; the world hands in
  //        P.ground(lx, lz) (terrain in this frame, relative to the datum), P.floorY, P.waterY
  // park:  totemPlan's frame + a *Plot(plot, T, o) stand function (the park stands itself on a plot)
  // prop:  propPlace(THREE, key, x, z, ry, y) — the baked origin is where it meets the world

  foot: P => [[x, z], ...],           // CONVEX, CCW, in the item frame, from P ALONE (no build):
                                      // the sower, the flatten and the keepOut need it before anything is built
  keepOut: 3,                         // metres of tree margin round `foot` (placeSite's +3), or a polygon function
  ground: { need: 'none' | 'flatten' | 'level',   // none = stands on posts/plinth over whatever P.ground says (the house)
            level: 'median' | 'high' | 'water',    // flatten = the world owns the height; the entry publishes the shape (the park)
            falloff: 6, standing: 'plinth' | 'piles' | 'slab' },
  size: P => ({ L: P.L, w: P.w }),    // for plot fitting (placeHouse's test)

  hooks:   P => [ { name: 'portal', kind: 'conveyor', p: [x, y, z], dir: [0, 0, 1] } ],   // known from P
  hooksOf: built => [ { name: 'track0', kind: 'cable', p, dir }, ... ],                    // known only after the build (tram: stats.station.hooks)

  lod: { dist: [0, 150, 500, 1500] }, // 4 rungs = the `lod` arg 0..3; triangles per rung are MEASURED by the gate, not declared
  slots: { lights: 'stats.lit.lights', smoke: 'stats.smoke', people: 'stats.people', sign: 'stats.sign', ao: 'stats.groundAO' },
  tags: ['industrial', 'mine'],        // the zone pickers select by tag (§4)
  headless: true, gate: 'HOUSE',
} ]
```

### 2.1 The eight rules a generator must obey (GATE PREMISES rule 3 holds each)

1. **FRAME.** The house convention or one of the two named others. Nothing reads the world — only
   `P.ground`, `P.waterY`, `P.floorY`, `P.*`.
2. **BUILD.** `build(P, lod, F)` for all four `lod` values, under the vm THREE stub
   (`_village_check.js` `makeTHREE()`), returning `{ bags, stats }` with no NaN and no degenerate
   triangle. The same `P` twice gives the same bags (hash).
3. **PUBLISH.** `foot(P)` and `size(P)` from `P` alone; `stats.tris`, `stats.bbox`, `stats.groundAO`
   and every slot the entry names, at the named path. (`stats.footprint` in the house generator is an
   AREA number — hence the polygon is called `foot`.)
4. **HOOKS.** `{ name, kind, p, dir }` in the item frame, names unique and stable across versions. A
   hook that moves with the build (the tram's `lineDeg`) is published by `hooksOf(built)`, never guessed.
5. **GROUND NEED, honestly.** `'none'` stands over whatever the ground does; `'flatten'` means the
   world owns the height and the entry publishes the shape; `'level'` is a flatten to one measured
   corner (a slab).
6. **LOD LADDER.** Four distances, ascending. The gate measures tris per rung; the plaque sums them
   against `budget`.
7. **LIGHTS / SMOKE / PEOPLE are published, not drawn.** `stats.lit.lights[] { p, col, reach }`,
   `stats.smoke { p, ... }`, `stats.people[] { key, x, z, ry }` — the viewer stands them, the budget
   counts them, one switch turns them all.
8. **KEYS NEVER DISAPPEAR.** A renamed preset adds a `CATALOGUE_ALIASES` line. An unresolved key in a
   record skips the item with a ghost box and an issue — never a crash.

### 2.2 Collection, and the derived entry

`PREMISES_GEN.collect(globals)` walks a FIXED generator list `['HOUSE_GEN', 'BIG_GEN', 'SHED_GEN',
'TRAM_GEN', 'TOTEM_GEN', 'FACTORY_GEN']`, reads `CATALOGUE` + aliases, throws on a key collision and
returns `{ entries: Map, byTag, aliases, issues }`. In the browser `globals = window`; in node the
gate's vm context. `catalogueIssues(entry)` validates the shape (convex CCW foot, unique hook names,
four ascending lod distances). The core never imports a generator: `composePremises` takes `cat` and
a `build` callback as parameters.

A generator WITHOUT a `CATALOGUE` yet gets a DERIVED entry per preset (`derived: true`: `foot` =
`P.L × P.w`, no hooks, `ground.need:'none'`, tris from a lod-3 headless build) — so the editor is
never blocked on a session, and a session's first real entry simply replaces the derived one.

---

## 3. LINKS

### 3.1 The solver interface (core, no THREE)

```js
LINK_SOLVERS[kind] = {
  needs: 'placed' | 'built',
  band: { minDeg, maxDeg, maxLen },                                  // where the solver is valid
  solve(link, A, B, ctx) => ({ ok, geom, patch: { [itemId]: { ...P overrides } }, issues: [] }),
  validate(link, sol, ctx) => issues[],
};
// A, B = { rec (the placed record), entry, hook (resolved: p, dir in the item frame), built? }
// ctx  = { T: the overlay terrain, frame: the premises frame, build, roads }
```

### 3.2 The kinds

| kind | needs | taken from | solve | band |
|---|---|---|---|---|
| **cable** | built | `VILLAGE_GEN.tramLine` (village-tram branch) | ≤ 3 passes: read `hooksOf(built)` `track0` of both in the world, take the angle, `patch.A.lineDeg = patch.B.lineDeg = angle`, rebuild; `geom = { angle, ropes: [{a, b, kind}], docks: [{p, yaw, dx, station}] }` — `vil.tram`'s shape verbatim, so `TRAM_RUN.make(geom, cabinsByDock)` (TRAM-MOTION §7) reads it unchanged | 15-45° |
| **conveyor** | placed | `placeSite` (the mill's `tramTo`) | `patch.A.tramTo = toLocalOf(A)(worldOf(B.hook))` with the target height `B.rec.y + B.P.floorY + (B.P.eaveH ‖ 5)`; the mill draws its gallery from `P.tramTo` at build | `|dx| ≤ 60`, `dy ∈ [-30, 40]` |
| **path** | placed | `planPath` | from A's `stair` / `door` hook to a road point (or B's hook); `geom.pts`; no patch | — |
| **roadThrough** | placed | `onRoad` / `bottomOnRoad` | the ROAD record (by id) is re-routed through the item's `in` / `out` hooks (derived pts; the authored road keeps its own) | — |
| **pier** | placed | `pierPlan` | from the stair-landing hook to `shoreDepth` along the item's +z; `geom` = the deck polyline | needs water |

### 3.3 Dynamic

Re-solve on move: the editor marks dirty every link whose `from.item` / `to.item` (or road) moved;
compose re-runs stage 7 for `placed` links (microseconds) and stage 9 for `built` links on drag END
(cable = 2 stations × 3 headless builds, ~100-200 ms, debounced). In the game links are solved once
at compose; nothing per frame except the cabins' motion. Out of band → `ok: false`, the last valid
`geom` kept and drawn greyed with the link red, `premisesIssues` non-empty → the record saves as a
draft, cannot publish, and GATE PREMISES refuses the fixture.

---

## 4. ZONES AND THE SOWING ENGINE

```js
zone = { id, kind: 'residential' | 'commercial' | 'industrial' | 'harbour' | 'park' | 'airfield' | 'forest' | 'clear',
         poly: [[x, z], ...] /* authored, may be concave */, density: 0..1, seed: null,
         palette: ['house/*', 'shed/*'] | null,
         rules: { plotMin: 20, plotMax: 34, plotDepth: 30, gapOdds: 0.18, sides: 'both' | 'left' | 'right' } }
```

`sowPlots(zone, roads, T, cat)` generalises `makePlots` from "one road, arclength" to "every road
inside a polygon":

1. `convexParts(zone.poly)` once (ear-clip → triangles → greedy merge); `inZone = parts.some(inPoly)`.
2. For each road (the premises' roads + the anchor road for a `'road'` frame): `clipPolylineToPoly` →
   arclength intervals `[t0, t1]` inside the zone.
3. Walk each interval EXACTLY as `makePlots` does (frontage `w ∈ [plotMin, plotMax]`, gap odds,
   `t += w + gap`), both sides; `side = 'water'` when `shoreDepth` finds water within `plotDepth`
   (the riparian rule kept), else `'land'`; the fold test, the `|be| < 9` test and the back-in loop verbatim.
4. Reject additionally: any corner outside the zone; inside any exclude / keepOut / runway box;
   overlapping ANY plot sown so far (all zones, in composition order).
5. Emit `makePlots`' record `{ id, side, s0, s1, poly, depth, n, front, tg, w }` + `{ zone, road, seed }`.

Auto-construction: `PICKERS[zone.kind](plots, cat, rnd)` returns `plot.id → catalogue key |
'sampler'`. residential = `HG.randomHouse(seed)` (the sampler, as today) + outbuilding / car / boat
odds; commercial = `civicPlots` + the G312 rule (store / workshop on the land plots nearest the
centroid, the cannery on the widest water plot) reading entries by TAG; industrial = warehouse /
workshop / mine shop / sheds by tag; harbour = water plots first (cannery, net loft, fish shack, over
the water, boat shed) with automatic `pier` links; park = `totemPlot(plot, T, o)`; airfield = no
plots — the runway's `site` items; forest = a DERIVED tree-density modifier; clear = a DERIVED
`exclude(trees)`. **A new generator joins a zone by TAGGING its entries, never by editing a picker.**
Density: `p(build) = density`, `gapOdds = rules.gapOdds + 0.6 · (1 − density)`. Determinism:
`zoneSeed = zone.seed ?? seedOf(premises.seed, 'zone', zone.id)`; per plot
`hash32(zoneSeed, road.id, k)`; per house its own stream into `placeHouse(T, V, plot, seed, rnd)`.

---

## 5. HOW THE RECORD REACHES PHYSICS

`makeWorld(seed, { premises: [rec...], catalogue })` composes an OVERLAY and wires three hooks in
`src/core/20_world.js`:

```js
overlay = { n, terrainH(x, z, h) /* h in, h out */, surfaceAt(x, z) /* -1 | SURFACE */,
            excludeAt(x, z, what), inExtent(x, z), aerodromes: [...], sites: { id: site },
            records: { plots, items, links, trees }, index: SpatialIndex, extents: [...] }
```

- **terrainH** (today `h = tV2(x,z); g = AERO.grade(x,z,h) − h; return h + g·(1 − min(1, _cd/1.5))`):
  becomes `... ; return PM.n ? PM.terrainH(x, z, h) : h;` — with no premises the branch is dead and
  GATE WORLD's goldens hold bit for bit. Modifier maths is C¹ by construction: flatten
  `h += (y0 + level − h) · (1 − smf01(max(0, sdPoly) / falloff))`; grade = `AERO.grade`'s oriented-SDF
  feather per segment with a per-node target height; ramp = a plane target. The spatial index is a
  `Map` keyed `${cx},${cz}` on 256 m cells (`treesNear`'s idiom), each cell listing the modifiers
  whose AABB + falloff touches it: one string key, one `Map.get`, AABB rejects; an empty cell costs
  ~50 ns. WORLD-CONTRACT rule 4 stands (10⁶ calls < 2500 ms), measured half inside, half outside.
- **surface**: `aeroSurfAll` becomes `PM.surfaceAt ?? regSurf ?? AERO.surfaceAt` — a declared polygon
  wins inside itself (the G130 ruling extended). Runways answer through `regSurf` unchanged because
  their record joins `aerodromes`. **Aprons and taxiways stop being decals**: as surface polygons they
  reach `GROUND_SURF`.
- **exclude**: the tree loop gains `if (PM.excludeAt(x, z, 'trees')) continue;`; stage-3 settlement
  boxes inside `PM.inExtent` are dropped from `roadNet.buildings`.
- **runways** → `W.aerodromes` in `24_world_aero.js`'s push shape (`id, name, kind, x, z, hdg, len,
  wid, surface, elev, tdz, spawn, flyIn, dx, dz, feather, bx0..bz1`), so `regSurf`, the decal loop,
  `sitePattern`, `placeAtAerodrome` and the pilots read them untouched; `site` → `AIRFIELD_SITES[id]`
  (the null-slot granting hook); `pattern` → `site.pattern`, checked by `sitePatternIssues` at compose.
- **buildings: NO collision** — the honest cut stays. The solver reads only `terrainH`; a height spike
  under a house would break C¹ and every landing near it. A future `collide` layer is the door.

---

## 6. GATE PREMISES (`tools/_premises_check.js`, headless, `--selftest` turns each red)

1. **ROUND TRIP** — `normalise(unwrap(envelope(rec)))` deep-equals `normalise(rec)`; nulls preserved;
   a bare record accepted.
2. **MIGRATION** — every vintage fixture under `tools/fixtures/premises_v*.json` walks to `PREMISES_V`
   and composes to its frozen record hash.
3. **CATALOGUE** — every listed generator exports `CATALOGUE`; keys unique across generators; aliases
   resolve; each entry's `foot` convex CCW; hook names unique; each entry builds at lod 0 and 3 on
   flat ground and on a 10° slope with no NaN / degenerate triangle and publishes its named slots;
   the same `P` builds to the same hash.
4. **DETERMINISM** — the fixture composes twice to the same records (mm); with the layer arrays
   permuted, each zone's plots and houses are unchanged.
5. **IDENTITY** — with no premises, GATE WORLD's `GOLDEN_GRID` / `GOLDEN_TREES` / `GOLDEN_MEADOWS`
   hold; with the fixture stood far from HOME, the 101² grid hash still holds outside the premises'
   extent and `terrainH` inside HOME's pad is 0.
6. **C¹ AND BUDGET** — finite-difference slope across every falloff band bounded; 10⁶ `terrainH` calls
   < 2500 ms with three premises loaded.
7. **FLATTEN** — every `'flatten'` item has `terrainH` within 1 cm of its level over its `foot`; every
   floor clears its corners.
8. **PLOTS** — no overlap, no fold, inside their zone, outside excludes / keepOuts / runway boxes;
   every item inside its plot (GATE VILLAGE 2-3 restated).
9. **LINKS** — every link `ok`; cable angle in band and rope ends within 1 cm of the hooks after the
   last pass; conveyor endpoint within 1 cm of the target hook in the mill's frame.
10. **RUNWAYS** — `W.surface` answers the runway's surface inside the strip;
    `sitePatternIssues(sitePattern(aero, site))` empty; `placeAtAerodrome(id)` finds it.
11. **EXCLUDE** — no `W.trees` entry inside an exclude / keepOut; no settlement box inside the extent.
12. **BAKED VS LIVE** (WORLD-V2 §6.3) — `bakePremises(overlay, extent, cell = 1 m)` rasters the extent
    to int16 at 1 cm; 10⁴ random points: `|live − bilinear(baked)| ≤ 0.02 + slope · cell / 2`. Today
    both meshes sample the live function; the gate exists now so the future quadtree bake can never
    diverge from it.
13. **THE CONTRACT HELD** (mechanical) — no catalogue key appears as a string literal in any
    `_premises_*` file (the MEDIA orphan-check idiom): the editor accepts a new asset without an edit.
17. **THE STAGES** (v1.33) — a stageless record composes untouched; the sandbox (no tracks) stands the stageless record
    key for key; an entry below its band is cut, inside it stands; a vary holds while its band does; a zone below its
    band sows and builds nothing; a kit expands only while it stands; the envelope and stageRestore round-trip;
    `issues()` refuses a bad band, a vary outside its band, a kit with no stage; the sandbox's law with the maxes. On
    the island's own record: GATE STAGES (`tools/_stages_check.js`).

---

## 7. THE WORKED EXAMPLE — Kennecott and the tram, as one record

The village's `THEMES.kennecott` + the branch's tram pair, rewritten in the record's words (the
numbers are the theme's own; `x` is arclength along the spur from the anchor, `z` inland):

```js
{ v: 1, id: 'kennecott', name: 'Kennecott - the mine', seed: 3,
  frame: { kind: 'road', extent: { x0: -60, x1: 60, z0: -20, z1: 130 },
           anchors: { 'village-bench': { x: 0, z: 0, yaw: 0, road: { net: 'shore', near: [0, 0] } } } },
  layers: {
    terrain: [ { id: 'f1', kind: 'flatten', poly: [[-48, -18], [48, -18], [48, 118], [-48, 118]], level: 0, falloff: 12, order: 0 } ],   // the works flat; the theme's `foot: 14` pin becomes this
    surface: [ { id: 'y1', poly: [[-48, -18], [48, -18], [48, 118], [-48, 118]], surface: 6 /* GRAVEL: the yard */ } ],
    roads:   [ { id: 'spur', pts: [[0, 0], [0, 68], [-60, 68], [46, 68]], w: 3.6, cls: 'gravel', graded: true } ],   // spur { in: 68, before: 60, after: 46 }
    sites: [ { id: 's1', name: 'the works', at: { x: 0, z: 0, yaw: 0 },
      items: [
        { id: 'mill',   key: 'house/kennecott mill',    x: -4,  z: 24,  yaw: 0, bottomOnRoad: true },
        { id: 'shop',   key: 'big/mine shop',           x: -34, z: 12,  yaw: 0 },
        { id: 'office', key: 'house/mine office',       x: 22,  z: 9,   yaw: -0.08 },
        { id: 'cot1',   key: 'house/mine cottage',      x: -22, z: 5,   yaw: 0.2 },
        { id: 'shed',   key: 'house/storage shed',      x: 8,   z: 7,   yaw: 0.4 },
        { id: 'bunk',   key: 'house/mine bunkhouse',    x: -32, z: -10, yaw: 3.20 },
        { id: 'hall',   key: 'house/mine dormer hall',  x: -4,  z: -11, yaw: 3.14 },
        { id: 'mess',   key: 'house/mine mess hall',    x: 24,  z: -10, yaw: 3.06 },
        { id: 'cot2',   key: 'house/mine cottage',      x: 40,  z: -9,  yaw: 3.24 },
        { id: 'rcv',    key: 'big/tram shed',           x: 0,   z: 0,   yaw: 0, onRoad: true },
        { id: 'base',   key: 'house/tram base station', x: 20,  z: -30, yaw: 3.14 },
        { id: 'top',    key: 'house/tram top station',  x: 20,  z: 110, yaw: 0 } ],
      yard: { x0: -48, x1: 48, z0: -18, z1: 118 } } ],
    links: [
      { id: 'l1', kind: 'conveyor',    from: { item: 'mill', hook: 'headframe' }, to: { item: 'rcv',  hook: 'gallery' } },
      { id: 'l2', kind: 'roadThrough', from: { item: 'rcv',  hook: 'in' },        to: { item: 'rcv',  hook: 'out' }, P: { road: 'spur' } },
      { id: 'l3', kind: 'cable',       from: { item: 'base', hook: 'track0' },    to: { item: 'top',  hook: 'track0' } } ],
    zones: [], objects: [], exclude: [], material: [], runways: [] },
  budget: { tris: 600000, lights: 40, smoke: 8, people: 30 } }
```

Through the stages: T0 the bench terrain → `f1` flattens the works (the theme's `foot` pin was a
terrain hack; here it is a modifier) → the spur is graded and gravelled → items placed in the site's
road frame (placeItem = placeSite's body) → the mill's entry says `ground.need:'none'` (it climbs the
hill by design) so no derived flatten → re-ground → `l1` patches `mill.P.tramTo` from the shed's
`gallery` hook (phase A), `l2` re-routes the spur through the shed → builds → `l3` reads both
stations' `hooksOf(built).track0`, solves the angle, sets `lineDeg`, rebuilds (phase B) → the plaque
counts. The mill session's extension (power house, crusher, ore bins, the tramway to the adit) is
new ITEMS with new hooks and new LINKS on this same record — the contract's proof.

---

## 8. WHAT EACH SESSION DELIVERS

| session | catalogue entries | hooks | link solver | gate rule |
|---|---|---|---|---|
| cable car (the house session now; a dedicated one after its landing) | `house/tram top station`, `house/tram base station` (kind `complex`) | `hooksOf(built)`: `track0/1`, `haul0..3`, `anchor0/1`, `dock` (from `stats.station.hooks`) | `cable` = `tramLine` moved into `LINK_SOLVERS` (a 4-line wrapper stays in the village) | VILLAGE 18 (the cabins on the ropes) + PREMISES 9 |
| factory = the mill extended (the house session now; a dedicated one after) | `house/kennecott mill` + its new parts (power house, crusher, ore bins, head frame, the adit terminal) as items of ONE site | `hooks(P)`: `headframe`, `powerhouse`, `bins`, `adit`; the receiving shed's `gallery`, `in`, `out` | `conveyor` (from `placeSite`'s `tramTo`) and `roadThrough`; the tramway to the adit is a second `cable` | HOUSE 37 (the staircase) + PREMISES 9 |
| totems + props | `totem/park` (kind `park`, `frame:'park'`, `ground.need:'flatten'`, `level:'median'`), every prop of the three tables as kind `prop` with its LOD ladder from `prop_lod.js` LEVELS, billboards | none (props have no links) | none | TOTEM 7-8 + PROPS + PREMISES 3 |
| editor | `PREMISES_GEN` (the record, compose, sow, links, validator), the bench, GATE PREMISES, the fixtures | — | the registry and the two generic kinds (`path`, `pier`) | PREMISES 1-13 |

Delivery = the block appended before the generator's export line + the gate green from a clean
worktree + a HANDOVER entry naming the keys added. Sessions write their `CATALOGUE` blocks LAST,
after the freeze, against this document.

---

## 9. AMENDMENTS (append-only; each dated, each a `v1.x`)

- **v1.1 (2026-09-13, at the first run of GATE PREMISES on the golden).** Rule 12's tolerance
  is `0.02 m + cell² / 8 · (|h_xx| + |h_zz| + 2 |h_xz|)`, the second differences taken at the cell
  spacing — bilinear interpolation is exact on a plane, so its error is CURVATURE, and a smoothstep
  feather has its maximum curvature exactly where its slope is zero; the `slope · cell / 2` term
  written in v1 was the wrong bound for a lattice-aligned raster. A genuine step still fails (its
  second difference is the step itself, and the bilinear error across it is half the step). Measured
  on the golden: the worst point is a graded road's shoulder (4 m wide, 6 m feather) at 0.12 m
  live-vs-baked at a 1 m cell — a number W2's baker must remember when it decides a road's depth.
- **v1.2 (2026-09-13, at the first strip with a taxi road).** §1.3 stages 2 and 3 swap: the RUNWAYS
  grade first and the ROADS after, with a road's node heights read from the ground the strip already
  graded. Written the other way, a road inside a strip's shoulder (its feather runs 40 m + 6 % of the
  length) was re-graded across by the strip and GATE PREMISES rule 9 found it 2.3 cm off flat; a taxi
  road is on the airfield's ground, not the other way round. The surface strips, the excludes and the
  aerodrome record are unchanged.
- **v1.3 (2026-09-13, from the village session's catalogue blocks on its branch).** Rule 5's
  'flatten' may PUBLISH THE SHAPE beyond the foot: `ground.shelf(P) -> { rect: [x0, zBack, x1, zFront],
  zLevel, marginF, marginB }` in the item's frame (the mill's pad from `millPlan`); the world cuts it with
  `withShelf`'s law - level inside the rect, the base beyond a front margin (front and sides) or a back
  margin, smoothstepped - at the ground `zLevel` ahead along the item's own z, BEFORE the item is placed
  (stage 5 -> T2), so the item's `P.ground` sees the pad. Without a shelf, 'flatten' is the foot at its
  median and 'level' the foot at its high corner (a slab), both with `ground.falloff` as the margin. The
  composer holds these as a derived `shelf` modifier (`makeModifier` kind 'shelf'); GATE PREMISES rule 5.
  A `link.cable = 'VILLAGE_GEN.tramLine'` on the stations names the phase-B solver the composer will call
  with a build callback once the branch lands.
- **v1.4 (2026-09-13, the user: "polygons do not mean squares").** A `foot(P)` is any SIMPLE
  polygon, as many corners as the building needs, concave allowed (an L-shaped house, a mill with its
  wing); "convex CCW" in §2 was the first draft's caution, not a rule. Containment is even-odd everywhere
  (`inPoly`), the keep-out is the foot's bbox + the margin, and GATE PREMISES rule 3 asks only
  `polySimple`. The same holds for every authored polygon: a zone, a flatten, an exclude, an apron are
  free shapes drawn corner by corner; only a sown PLOT is a quad, because a frontage is.
- **v1.5 (2026-09-13, at the village's landing - G366-G369.1 on master).** Three things the landed
  catalogue taught. (a) An entry's `P` is the COMPLETE parameter table `build()` takes - the generator's
  defaults merged with the preset's own - not `{}` with the name left on `preset`: the composer reads
  `P.station`, `P.mill`, `P.stance`, `P.L` before it builds, and a cable's first pass needs a finite
  `lineDeg` (an undefined one overrides the default in build's merge and every hook comes back NaN; the
  solver seeds the band's middle when the entry carries none). (b) A `park` entry does not build, it
  STANDS: `stand` names the function on its generator `(plot, T, o) -> plan` (totemPlot's shape: the
  plan's `lawn` polygon (else its `footprint`) and `level` in the frame T was given, its `house` slot, `centre`, `yaw`); the
  composer sows a park zone's plots at the kind's size (36-44 m, a 16 m gap between them), cuts the
  lawn as a DERIVED flatten at the plan's level whose falloff widens with the lawn's drop (never past
  3:1, never into the next lawn) and refuses a plot past a 10 m bank with the reason, then re-stands
  the park on the cut ground. (c) `fill: { <slot>: '<key>' }` names what stands in an entry's slot
  (`slots.<slot>` is the path in the plan to its place: x, z, ry, w, d); the composer places it as an
  ITEM in placeSite's shape, under the park's id, so the renderer builds it like a site's. The mill's
  standing follows the village's own law at G367: `floorY = ground(0, shelf.zLevel) + 0.5` from the
  entry's published `ground.shelf`. GATE PREMISES rules 3 (every landed entry built), 8c and 9c.
- **v1.6 (2026-09-13, the bench's dressing, v5).** Two more object kinds in `layers.objects`, both ONE
  record in the premises frame: `{ kind:'prop', key, x, z, yaw, dy, on:'ground'|'flat' }` stands a prop
  registry key on the composed ground (`y = ground + dy`, tilted to the ground when `on` is 'ground');
  `{ kind:'billboard', key, x, z, yaw, w }` stands a painted sign's key on its posts at width `w`. The
  composer publishes them as `records.objects` with `y` resolved; a keyless one is an issue. The pickers
  read the prop registry (floor-standing props by group) and the sign painter's roadside keys at call
  time, so a pack loaded later is offered - the editor names no key. The DRESSING of a sown plot (the
  garden path, the fences with a neighbour's fence shared, the outbuilding, the car, the boat, the lot's
  ground patch) is the renderer's, on the BUILT house, through the village's own plan functions
  (`finishPlot`, `buildFence`, `gateLeaf`, `clipToLand`, `lotGround`); the lot material is ONE keeper in
  `src/viewer/lot_tex.js` (`LOT_GROUND.material / mesh`) for both benches. A park's dressing (the
  footpath from the road's verge to the lawn, the rail fence with its gate where the path comes in) is
  the composer's, on `records.parks[].path / fences`. The lights every build publishes into its lights
  slot are COUNTED on the plaque (not drawn); GATE PREMISES rule 14.
- **v1.7 (2026-09-13, the bench's v6: the stand, the harbour, the showcase).** (a) A runway record may
  carry `stand: { x, z, hdg|null }` and `taxiOut: [[x, z], ...]` in the premises frame: the aeroplane's
  stand and its way out, the taxi points stated in order from the stand to the centreline, the last one
  AT it. The composer hands them to the pattern in the world frame on the runway's `site` (merged over an
  authored pattern), the stand's heading derived toward its first taxi point when the record gives none;
  the CORE's `sitePattern` gained its third branch for a declared stand with a way out and no apron row
  (`stand -> tx0.. -> c0 -> hold0`, out[1] onto the lane), so the pilot flies it untouched (G772,
  2026-09-27: an optional `taxiOut1` in the same shape is the way out for a departure ALONG -hdg, off end1 -
  out[1] walks it to its own entry, then the lane; absent, `taxiOut` serves both; Jolene's HOME carries
  one, the E arm of its taxiway V); the aerodrome
  record's `spawn` is the stand; its `flat` is the graded box OR any authored flatten (an apron cut beside
  the strip is flat ground). (b) A HARBOUR zone sows only the plots whose ground reaches the water (the
  village's water house with its pier on each); a harbour whose road never nears the water sows nothing
  and says so. (c) THE BANK LAW, one for every level the composer cuts: a shelf's margins (the entry's are
  the least), a park's lawn, a tool's flatten - the falloff is `max(least, drop / 1.8)` with the drop
  measured WHERE THE BANK RUNS (the boundary offset outward by the margin, iterated), so no bank passes
  3:1 on any flank. (d) A ROAD FOLLOWS THE GROUND: its grade is read every 6 m along the traced line (a
  straight grade between two far points cut a 3.5:1 step through a flatten's bank), smoothed, its first
  and last 7 m held level (a spur off a road must not lift the road's edge); rule 9's across bar is 8 cm
  at a bend. (e) A FIXTURE NAMES ITS WORLD by an anchor keyed `village-bench` (with `size`, `seed`): the
  gate composes it on the village's own terrain, headless; every other fixture composes on synth. (f)
  Baked-vs-live compares the composed height with a tolerance of the modifiers' bilinear bound over the
  cell's worst corner PLUS the world's own raster miss at the point (a crease of the world's is the
  world's). The showcase record `premises_v1_showcase.json` is the acceptance place: a shore road with
  its village, a harbour on its own road, a totem park, the mine on the spur with its tram to the ridge,
  a lakeside strip with its apron and stand, two signs and a junk car - 186 checks over four fixtures.
- **v1.8 (2026-09-14, the user: runways with elevation profiles, MSFS style; polygons imposing a constant
  slope with the middle at a set altitude).** (a) A runway record may carry `profile: [[t, dy], ...]` -
  control points along the length, `t` 0..1 from end 0, `dy` relative to the strip's elevation (the ground at
  its centre before it is graded); the ends are always control points. The centreline between them is a
  MONOTONE cubic (Fritsch-Carlson: the ground never overshoots a point), sampled every 6 m into the grade;
  `slope` alone is a two-point profile. The pilot's limits are the record's issues, not the editor's taste:
  under 5 % anywhere, under 2.5 % over a fifth of the run from each threshold (the touchdown zone), and no
  crest changing the slope more than 1.5 % over 30 m (a flare must not meet a hump it cannot see over).
  (b) A `ramp` terrain polygon reads `level` (at the polygon's centroid, relative to y0 unless `abs`),
  `slope` (a fraction) and `hdg` (degrees, 0 = +z, 90 = +x: the direction of the rise); the old `plane`
  [a, b, c] form still reads. GATE PREMISES rules 10c and 7b. In the game the premises' strips are painted
  again after a live edit (their decal, sock and far patch stood again from the registry as it is).
- **v1.9 (2026-09-14, the user: "these polygons should allow for a PBR texture to be projected on the
  ground, their contour should fade over a parameter in metres into the underlying layers, and have a
  form of z-index").** `layers.material` is live: `{ poly, set, tile|null, fade, z }` - `set` is a key of
  the page's PBR texture sets (the lot's and the site's, read at call time: the editor names none), `tile`
  the projection's period in world metres (null = the set's own), `fade` the width in metres of the band
  across the contour (half inside, half outside) over which the set fades into what lies under it, `z` the
  priority: polygons composite in z order (ties by the record's order), the higher painting over the
  lower. The composer publishes `materials` in that order and `materialAt(x, z)`; the renderer composites
  them into a MATERIAL MAP over the extent (a data texture, four slots in its four bytes - a premises
  wears up to four sets) that the ground shader mixes in after the base map, on the bench's ground and on
  the game's patch alike. `surface` polygons take the same `z` for the physics class where two overlap.
  A material without a set is an issue. GATE PREMISES rule 15.
- **v1.10 (2026-09-14, the user: "take these new categories, under the global Alaska theme - the only
  one for a long time, but let's have a data model like it. Also allow for transparent runways, yet the
  marking can show, only it would not feature a ground texture. Give a couple of possible materials").**
  THE THEME: the record carries `theme` (default `'alaska'`; an unknown word normalises to it). The
  composer's `THEMES` table is the model: `{ name, blurb, categories, plots: { <zone kind>: { cats,
  sampler } | { tag } }, plotGens }` - what a sown plot of each kind draws from among the seven
  CATEGORIES the generators answer (`catOf`, G393: residential, shed, commercial, industrial, official,
  landmark, sports), how often the house generator's own random house stands instead (`sampler`), and
  which generators' entries a plot may stand (`plotGens`: the house frame today; the rest of the
  catalogue is for SITES). A zone overrides with `rules.cats`. Every catalogue entry carries `cat`
  (collect() derives it from the generator's `catOf` when the entry is derived); the catalogue answers
  `byCat(word)`. The picker: `pickFor(plot, cat, rnd, theme, zone)`. THE LOOK: a runway carries
  `look` (default `'grass'`), one of `RUNWAY_LOOKS`: grass (the painted strip), none (the markings
  alone on the composed ground - a transparent sheet; what shows is the terrain, or a surface / material
  polygon under it), asphalt, concrete, worn (old concrete), gravel - each with the PBR set the renderer
  reads at call time (site_tex / lot_tex; the editor names none) and the surface CLASS it proposes
  (`surface` on the record stays the physics' own fact: the wheels feel the class, the eye sees the
  look; the editor sets the class when a look is picked, the row below may overrule). The aerodrome record
  carries `look`; an unknown look is an issue. THE SHOULDER: `runwayShoulder(r)` is the one keeper of
  the strip's radius of terraforming (the falloff, or 40 m + 6 % of the length, at most 120 m); the
  renderer outlines it around the selected strip. GATE PREMISES rule 16.
- **v1.11 (2026-09-14, the official premises).** A world may ship an OFFICIAL premises: the analytic
  world's is `tools/fixtures/premises_v1_official.json` (Skarvik, id `skarvik`, `rev`), composed at every
  boot of that world; an island's is `tools/fixtures/island_<id>.json`. A saved WIP of the same id wins
  unless its `rev` is older than the fixture's. A premises' strip is a W.aerodromes entry, so it is a
  departure and a destination with no list of its own. The gate composes a W-24km fixture at its anchor
  on the flight world (the world id on the gate's world). The renderer stands a solved cable as ropes
  and two cabins (tram_run) and ticks them (`R.tick(dt)`, `R.trams()`, `stats.trams`).
- **v1.12 (2026-09-14, G411, the user: "builds as props ... place in the scenery and automatically
  manage the LOD levels ... rough hitbox").** A third object kind in `layers.objects`, ONE record in the
  premises frame: `{ kind:'aircraft', key, x, z, yaw }` parks a BUILD on its wheels on the composed ground,
  nose along its yaw (rotation.y; the object's frame is nose +x, up +y, right +z). `key` names the build:
  `arch:<key>` an archetype of the design table, `stock:<name>` a stock design, `mine:<slot>` a saved
  build of the player's. The composer publishes it in `records.objects` like a prop (`y` the ground);
  a keyless one is an issue. The RENDERER (src/viewer/parked.js) captures the build through the editor
  (the snapshot the game flies), stands a five-rung THREE.LOD (interior off past 30 m, decimated past 120
  and 450 m, gone past 2.5 km) and carries a hitbox by identity (fuselage / wing / tail / engine / gear /
  floats) on `userData.hitbox`. The picker reads `PARKED.keys()` at call time. GATE PARKED.
- **v1.13 (2026-09-15, G432, the user: "real everyday cars ... possibly generate some proto
  traffic").** A road may carry `traffic` (a number, vehicles per km; absent or 0 = none). The
  composer publishes it on the road (`roads[].traffic`); the RENDERER runs that many everyday vehicles
  (the pier table's `auto` group, `HOUSE_GEN.AUTO_KEYS`) up and down the road on the right-hand side
  of their direction of travel at a quarter of the width off the centreline, 35-55 km/h, turning at
  the ends, keeping their distance, on the composed ground, deterministic from the road's id;
  `R.tick(dt)` moves them beside the trams, `R.traffic()` reports them, `stats.traffic` counts them.
  The editor's road rows carry `traffic (per km)`. Nothing in the record moves: the traffic is a
  rendering of the road, like its wear.
- **v1.14 (2026-09-16, G434, the user: "make Jolene the new starting terrain ... a proper airport
  ... a club hangar ... emulating the garage ... a proper roll out phase ... VASI ... seaplanes at
  the Annette Dock ... a small strip using the new profile feature").** Four additions to the RUNWAY
  record and two to a ROAD. (a) `hangar` `{ x, z, hdg }` in the premises frame stands the GARAGE'S
  OWN SHELL (genHangarBuild's exterior at the player's dims, the room the aeroplane was built in) at
  the field, its door facing `hdg`; `runwaySite` carries it into the world as the site's `hangar`
  (25_airfield.js's shape: x, z, ry = pi - hdg, HW/HD/EAVE hangar.js's defaults, `y` the composed
  ground) - the roll-out's reveal shot and its shed clamp read it, the world stands the shed on it
  and NOTHING ELSE of the analytic base furniture (an island's apron, fence, windsock and paving are
  the record's own polygons and sites). The editor's runway inspector stands it behind the stand,
  turns it, and its disc moves it. (b) `papi[k]` is `true` (a four-unit PAPI), `'vasi'` (a two-bar
  VASI: the downwind bar abeam the aim, the upwind bar 210 m on; red over white on the slope) or
  `false` at end k; the approach that lands over end k reads it; both systems are set to the
  approach's own slope (the pilot's planned gs), never a number of their own. (c) A runway whose
  `surface` is WATER (4) is a SEA LANE: nothing graded, painted or excluded; it registers a `kind:
  'water'` aerodrome in the analytic SEA's shape (spawn at end 0 on the water's level, `water: true`)
  and the seaplanes spawn on it when its id is `SEA`. (d) A runway's `flat` (the ground a pattern may
  walk on) includes every GRADED ROAD's bed - a taxiway traced as a road is flat by construction.
  ROADS: `grade` (a fraction; absent = follows the ground) is the steepest the road may run: the
  smoothed bed's humps are cut to it and its dips filled (a lower then an upper envelope of that
  slope, both ways, the ends held); `ribbon: false` draws no ribbon over it (a taxiway under its own
  material polygon). THE ZONES' WATER: a harbour or forest zone reads the level of the water that
  TOUCHES IT (sampled over its own box), not the anchor's - an anchor 4 km inland read -Infinity and
  no harbour ever sowed a plot. THE RENDERER (game): the fine patch is built in 64 m chunks only where
  the record touches the ground (a modifier, a polygon, a road's segment, a strip and its shoulder, a
  zone, a site, an object; the border tucks 2.2 m under the ring at every unbuilt neighbour), 4 cm
  over the ground; the material map is 1024 px over the UNION of the material polygons, mixed in
  AFTER the ground's own stack (the island's albedo hook had overwritten every material at
  map_fragment: no polygon had ever shown on Jolene). GATE WORLD composes the island's fixture when
  the island's files are on the machine.
- **v1.16 (2026-09-22, the PAVEMENT chantier, the user: "full PBR ... roads and runways ... integrate
  these new settings in the world editor ... all runways and all roads").** A LOOK is now a pavement
  CLASS (`src/viewer/pavement.js`: concrete / asphalt / gravel / dirt / sand / grass) plus a recipe
  PRESET: `RUNWAY_LOOKS[k] = { name, surface, set, cls, preset }`, two new looks `dirt` and `sand`
  (both propose GRAVEL's friction: there is no DIRT in the SURFACE enum). A RUNWAY gains `band`
  (metres of drawn band beside the strip - the cleared ground, the gravel shoulder; null = the
  class's own) and `pav` (its own knobs among `PAVEMENT.ENTRY_KNOBS`: paintAge, crackK, rubberK,
  laneW, wet, mossK, patchK, + `marks`). A ROAD gains `look` (null = derived from `cls` by
  `ROAD_LOOK`: gravel -> gravel, paved -> asphalt, track / path -> grass, which draws worn wheel
  tracks in the world's own grass and nothing else), `band` and `pav`. A MATERIAL polygon may carry a
  `look` INSTEAD of a `set` (+ `band`, `pav`, `yaw`: the lanes' direction): it is a PAVED POLYGON - an
  apron, a turnaround, a pad - drawn by the pavement module as `O.pavePolys[]`, never by the map. The
  record gains `pavement` (a partial `PAVEMENT.RECIPE`, the premises' character). THE RESOLUTION is
  ONE function, `PAVEMENT.resolve(entry, rec, look)`: the module's defaults, the look's preset, the
  premises' `pavement`, the entry's `pav`, in that order. THE MESH is the pavement + its band + a
  fade (`PAVEMENT.shoulderFor`), never the terraforming `falloff` - which the editor now calls
  "terraformed to" so the two shoulders never share a word. The renderers (render_premises.js
  buildRoads / buildPolys, render_world.js standStrip) stand PAVEMENT meshes; `mkLook` and the
  tone ribbons retire; the analytic world's `roadNet` roads and stage-4 strips take the same
  meshes (road -> gravel, track -> grass, a strip by its surface). Jolene: the `m_sh13 / m_sh02 /
  m_taxi_* / m_turn_* / m_pad` material polygons become paved polygons or bands; the `y_*`
  surface polygons stay (the wheels' class is not the pavement's business). GATE PREMISES: a look
  names a class, a band is >= 0, a `pav` is an object.
- **v1.17 (2026-09-22, the user: "grass should be excluded from the main pathway, but maybe even
  encouraged on the borders ... land plots should override the default biome settings, and come
  with their own grass definition ... small and dense").** THE COVER'S QUERY: `world.coverAt(x, z)`
  -> null (the biome's own) | `{ kill, boost, kind, cls, grass }` (+ `col` when the viewer wraps it):
  `kill` 0..1 is 1 on every pavement and across its drawn band, 1 -> 0 over the 6 m fade past the
  band (a GRASS pavement - a track, a grass strip - thins to 0.6 instead: it IS the world's grass
  with the wear drawn on it); `boost` 0..1 a bump in the border past a band and in a soft road's
  last metre (the grass encouraged there); `kind` 'lawn' | 'meadow' | 'none' inside a PLOT (the
  zone's grass rule: `ZONE_GRASS[kind]` - residential/commercial/park a lawn, industrial/harbour
  none, the rest the meadow - overridden by `rules.grass { kind, h, density }`; a lawn is mown to
  the road's band, no fade thins it); `cls` the nearest pavement's class; `col` the linear rgb the
  pavement draws there (`PAVEMENT.groundColor(cls, rec.pavement)`: the band set's mean, graded).
  The premises answers where it has one (27_premises.js coverAt: a 64 m cell index of every strip,
  road and paved polygon with its reach, the plots by polygon; O(1), ~1 us); the analytic world's
  own roads (23_world_settle's roadNearCls: 'road' 5 m gravel, 'track' 3 m grass) and strips
  answer else (20_world.js). The cover ring (the vegetation session's) reads it: density x
  (1 - kill) x (1 + boost), a lawn species row for `kind: 'lawn'`, the tint from `col`. The
  editor's zone inspector: `plot grass` pills, the lawn's height and density. The band table the
  core carries (PAVE_BAND) is the viewer's CLASS_DEF.band; GATE PAVEMENT holds them equal.
- **v1.18 (2026-09-22, the user: "could add metal guardrails on the large road sections with
  nothing but forest, in the bends").** A road entry may carry `rail`: `'on'` (the whole road,
  both sides), `'off'` (none), absent or `'auto'` (the rule decides). The rule is
  `src/viewer/guardrail.js`'s and reads the ground, not the record: the fall past the shoulder
  (3 / 7 / 14 m out, and to the water where that is higher), the bend's outside, and a `keep`
  the renderer supplies - no rail over a plot or within 8 m of one, in a junction, or on a strip.
  Nothing is stored about where the rails actually stand: they are rebuilt with the road. The
  player's GRAPHICS > guardrails switch hides them whatever a road says.
- **v1.19 (2026-09-22, the user: "do we have the electric poles? ... allow roads to have it
  optionally, on by default").** A road entry may carry `poles`: `'off'` (none), absent or
  `'auto'` (the rule decides, which is ON). The rule is `src/viewer/powerline.js`'s: the poles
  stand every ~34 m along ONE verge — whichever takes more of them once the renderer's `keep` has
  refused the plots' interiors, the junctions and the strips, and never the verge a guardrail took
  — with three conductors and a service cable strung between consecutive poles, and the village's
  street lamp on every second one. `polesSide` (-1 | 1) forces the verge. Nothing is stored about
  where a pole actually stands: they are rebuilt with the road. The player's GRAPHICS > power
  lines switch hides them whatever a road says.
- **v1.17.1 (2026-09-22).** `coverAt(x, z, pave)`: a truthy third argument answers the PAVEMENT half
  only — `kill`, `boost`, `cls` — and skips the plot walk, so `kind`/`grass` come back null. It is
  0.19 µs against the full query's 1.34, and it is what the TREE fill asks on every lattice point
  (`render_world.js` forestHere/openHere reject where `kill > 0`: the pavement, its band and the 6 m
  fade, about 7 m of clearance from a road's edge). The full query is still the cover ring's.
- **v1.20 (2026-09-23).** A `pav` is VALIDATED now. `issues()` reports a key that is not one of the
  seven knobs plus `marks` (`PAV_KEYS`, the core's mirror of `pavement.js`'s `ENTRY_KNOBS`, which
  GATE PAVEMENT holds equal), and a `marks` that is not `auto | none | edges | centre`. A misspelt
  key used to be read by `resolve()`, ignored, and never reported — `pav: { mark: 'none' }` did
  nothing and said nothing. While fixing it: the loop that carried the `band`, `pav` and `look`
  checks for roads and runways **only ever ran over the polygon layers**, so none of those three has
  been checked on a road or a runway since v1.16. They are checked now, in their own loop.
- **v1.21 (2026-09-23).** A material polygon may carry **`stands`** — the aircraft parking stands
  painted on it. `{ n, pitch, lead, bar, u0, vOff }`: `n` stands (1–24) `pitch` metres apart, each a
  `lead` metre lead-in line with a `bar` metre nose-stop across its far end, painted yellow in the
  POLYGON'S OWN frame (centred on it, turned by its `yaw`), drawn by `PAVEMENT.standMarks`. The row
  is validated exactly as `pav` is — `STAND_KEYS` in the core, held equal to the knobs
  `standMarks` reads by GATE PAVEMENT §10 — so a misspelt key names itself instead of being
  silently ignored. Jolene AFB's `af_m_park` is the first: six stands on 22 x 66 m of worn concrete
  north of the hangars, with `pav: { paintAge: 0.45 }` so the lines stay legible under the `worn`
  look (which fades paint to 0.9, the WWII runway's wear).

- **v1.22 (2026-09-23, SCENERY LIFE, the user: "people in the streets, driving cars, props and rubbish
  disposed next to walls and corners ... controls in the world editor ... including turning off").** The
  record may carry ONE block `life`: `{ on, dist, seed, people, clutter, rubbish, cars, traffic, small,
  antennas }`, every key optional (absent = `SCENERY_LIFE.DEF`: on, the multipliers 1, seed 1; the editor
  writes only the keys moved off their default, and deletes the block at "back to the defaults"). The
  composer never reads it: nothing it stands is a feature, a height, an exclude or a surface - the life is
  DERIVED by the renderer (`src/viewer/scenery_life.js`) from what the premises BUILT (the houses' own
  generator reports, the plots, the roads, the aprons, the zones, the parked aeroplanes), deterministic in
  `hash(rec.seed, life.seed)` and one stream per law per thing. `traffic` is the vehicles a km on a road
  that carries no `traffic` of its own (never a taxiway, a track or a stub under 150 m); a road's own
  `traffic` (v1.13) always wins. The masts and the parked cars it stands are world obstacles.
  futureDesigns/SCENERY-LIFE-2026-09-23.md.
- **v1.23 (2026-09-23, GTRAM - the tramway session).** A runway may be an **`altiport`** (boolean,
  default false): a mountain strip the Alpine way - landed UPHILL over the end `approach` names and
  left downhill, whatever the wind (Courchevel 537 m at 18.5 %, Meribel 406 m with an 11 % middle,
  La Salette 180 m at 20 %). Its profile is judged by the altiport's limits instead of the pilot's
  (`ALTIPORT` in the core): the slope anywhere under 20 %, no touchdown-zone rule (the touchdown IS on
  the slope), a crest under 5 % change of slope over 30 m, `approach` required, and the far end higher
  than the threshold. The aerodrome record carries `altiport` and 43_pilot flies it: the round-out is
  asked over the slope's LINE through the aim, one second of the rising ground early, the sink
  relative to that ground (grade x ground speed added) and on power; the take-off direction is the
  landing's reversed. Every other strip flies exactly as before (the branch is `altiport`-gated).
  `runwayProfile().slopeAt` reads a metre INSIDE the strip at its ends (a clamped half metre read a
  10 % threshold as 5 % and the crest test saw a change of slope that is not in the ground).
  A **cable link** may carry **`speed`** (m/s, the cabins' cruise; 6 without one, the village's) -
  an aerial tramway runs 8-12. The cabins are built lit and their lamps join the premises' night
  pool as moving lamps. Editor rows: `altiport` on the runway, the cabin speed under a station's link.
- **v1.24 (2026-09-23, the native-area session).** A site ITEM may refuse its lot: **`P.lot: false`**
  stands the building on the ground it is given, without the synthetic plot a hand-placed item was
  dressed with since G401 (a lawn, a drive, a car, a fence, by its category). A clan house on a
  ceremonial ground, a station on a summit. It rides in the item's own `P` (the editor's parameter
  table), so it is per placement, not per catalogue entry - the Metlakatla branch's entry-level
  `lot: false` (a pier, a float) is the other half and the two compose. Rendering rules that are not
  record changes, stated here because an author meets them: past the inner ring (+-4440 m) a
  material polygon's PBR `set` is NOT drawn (the far ground's material has no texture units left for
  the material map); use a `look` (a paved polygon: grass / dirt / gravel / sand / asphalt / concrete),
  which is the pavement's own mesh. A strip under 300 m gets its derived pattern's hold and U-turn
  closed in on the threshold (25_airfield sitePattern, the hold a quarter in); 300 m and more keep
  110 m. The island's tree fill now obeys every tree exclude (authored, `clear` zones, strip boxes,
  hard surfaces) - it never had.
- **v1.22.1 (2026-09-23, asked by the native-area session: "a 30 m lattice mast ... right at the native ceremonial
  grounds ... the people are welcome, the mast and the cars are not").** A **zone**, a **site**, a **runway** or a
  **road** may carry its own `life`: `false` (none of the life there) or a partial block merged over `rec.life`
  (`SCENERY_LIFE.QUIET` = `{ clutter: 0, rubbish: 0, cars: 0, traffic: 0, small: 0, antennas: 0 }`, people only).
  It is the LAW for that entry's own things (a zone's houses, a site's items, the aerodrome mast of a site and of
  its runway, a road's parked cars and traffic) and a PLACE for everything else: inside a zone's polygon, a site's
  footprint (its items' feet and its anchor, 40 m round), a runway's box (120 m round) or a road's band (12 m past
  its edge) a category set to 0 is refused and one set lower is thinned. The editor's inspector offers it as `life
  here`: as the premises / people only / none (a hand-written block shows as its own and is kept).

- **v1.25 (2026-09-23, the native-area session).** A runway may carry **`treeBox: false`**: the renderer's
  generic tree box round every aerodrome (len/2 + 150 m along, wid/2 + 60 m across) is not cut, and the
  strip's trees are the record's alone - its own box + 30 m (the derived exclude) and whatever `exclude`
  polygons and `clear` zones the author draws (the approach wedges). And **`departure`** (0 | 1): the end
  a one-way strip's take-off leaves OVER, so a strip landed over one end may be left back out over the same
  end (East Point: landed from the sea, left to the sea, the trees close in at the other end); without it
  a one-way strip is left the way it is landed (the altiport reverses on its own). The aerodrome record
  carries `treeBox` and `takeoffHdg`; 43_pilot's dirAt honours `takeoffHdg` in calm air.
- **v1.26 (2026-09-22, METLAKATLA, the user: "maybe we need smooth roads too").** A road entry may
  carry `smooth`: a fillet RADIUS in metres (`true` means 25). A road has always been VERTICALLY
  smooth — its grade is re-densified every 6 m and run through four 3-tap passes — and horizontally
  POLYGONAL: `polyRoad`'s tangent is per segment and jumps at every vertex, so `PAVEMENT.roadGeometry`
  lays its cross-rows on a normal that jumps with it and the ribbon pinches inside a bend and gapes
  outside. `smooth` rounds the corner: a circular fillet at each interior vertex, its tangent length
  cut back to 45 % of the shorter neighbouring segment where the radius will not fit, the two ends
  held. It is applied ONCE, in `compose` (`smoothPath`, 27_premises.js), before anything reads `pts`,
  so the ribbon, the grade, the surface strip, the cover query, the traffic and the guardrails all see
  the same line — and the RECORD keeps the polyline the editor drew, which is what the editor edits.
  Absent, the polyline is passed through unchanged and nothing that exists moves.

- **v1.27 (2026-09-22, METLAKATLA, the user: "you will notice some more lush vegetation. We should
  identify this as new terrain type and give them the border biome for now").** A new LAYER, `ttype`:
  `{ id, poly, code }`, the eleventh, and the only one that writes into the world's own data rather
  than over it. At composition the overlay publishes `stampTtype(island)`, which writes `code` into
  the island's `ttype` grid for every cell whose centre falls inside the polygon and returns the
  function that puts the old bytes back; `20_world.js setPremises` undoes the previous stamp and
  applies the new one, so a live edit never compounds. That one grid is read by the ground's packed
  texture, by the tree fill's `ttypeAt` and by the cover ring, which is why one polygon moves
  the ground and the vegetation together with no second path.
  Rules: the code must be 2..15; 0 sea and 1 lake are skipped UNLESS this premises has raised that
  cell clear of the water (a breakwater is the case — the rubble has to say `rock`, or the ground is
  drawn as sea four metres up in the air); 12, 13 and 14 may not be stamped at all, because they are
  DERIVED from slope and canopy, not from a polygon. It is NOT called `cover`: `coverAt` on the overlay already means what the COVER
  RING may plant at a point, and two unrelated things may not share that word.
  15 `lush` was added with this amendment
  (28b_ground_fields RECIPE.codes[15], 28c_biomes NAMES, the `borders` mix in `_trees_tuning.json`);
  it needed the shader's raster clamp lifted from 11 to 15 and `NCODE` widened to 16.

- **v1.28 (2026-09-22, METLAKATLA).** Two fixes the harbour kit forced, both in `placeItem`:
  - `P.waterY` is the water AT THE ITEM. It was one number read at the premises' ANCHOR, and on an
    island that anchor is inland, so it read `-Infinity` — the same trap that had stopped a harbour
    zone sowing (G434) — and every pier, float and wharf was built at minus infinity. `ctx.waterAt`
    ring-samples outward (0/18/40/90/160 m, eight ways) and takes the nearest finite level: the
    nearest water IS the water a thing floats in, and a mole whose middle has been raised out of the
    sea still finds the sea beside it.
  - `P.floorOverWater` stands a building on a DECK. An item's floor is otherwise the ground under its
    footprint, and a warehouse on a wharf has no ground under it — the seabed is five metres down.
    Given `floorOverWater`, the composer sets `P.floorY = P.waterY + floorOverWater`. Metlakatla's
    packing plant is four BIG_GEN sheds on one `marine/wharf deck`, in one site.
  And a new generator namespace: `MARINE_GEN` -> `marine` (`GENERATORS` / `GEN_NS`), the harbour kit —
  `marine/trestle pier`, `float dock`, `breakwater`, `wharf deck`, `net pens`. Every entry's
  `ground.need` is `'none'`: it stands in the water on its own piles or floats on it, and cutting a
  shelf under a pier would flatten the seabed into a table.

- **v1.29 (2026-09-23, METLAKATLA, the second and third passes).** Four amendments, each of them a
  defect the user found from the air before any gate saw it.

  - **`ttype` entries take `from` and `clear`.** A stamp was flat: it painted the bog, the rock and
    the beach the same as the wood. `from: [codes]` names the codes this stamp may REPLACE, so a
    belt of `forest` thickens the scrub and the stale `built` classification and leaves a muskeg a
    muskeg. `clear: true` stamps only the cells this premises leaves OPEN — no plot, no road ribbon,
    no site footprint, no paved polygon — which is what lets a terrain type mean *the ground between
    the buildings*. At the 10 m grid a plot is two to three cells wide, so the rule resolves; it is
    also the only way a residential wood can fill a town's gaps, because the island's own tree fill
    knows nothing whatever about a premises and would stand a conifer on a roof.
  - **The stamp's undo unwinds BACKWARD.** Two stamps may cover one cell, and the second one saved
    what the FIRST had written; unwound forwards the cell keeps the first stamp's code for ever. The
    bug was invisible until two `ttype` polygons first overlapped.
  - **A catalogue entry may refuse a lot: `lot: false`.** `render_premises.buildItem` dresses every
    hand-placed item like a plot — lot ground, a drive, a car and a FENCE — for every category but
    `sports` and `landmark`. The user found a fence round a pier. Every `MARINE_GEN` entry now
    refuses one, and so does anything standing on a deck (`P.floorOverWater`), whose lot would
    otherwise be laid on the seabed five metres below it.
  - **Garden trees (`compose` stage 5e) — ADDED AND THEN REMOVED, 2026-09-23.** Plots were given their
    own trees so a sown quarter was not bare roofs on bare ground. The user's ruling retired them:
    "never any tree as fixture without its lod system, we take the normal ones, maybe alter the terrain
    type, let the game do the work." The stage is gone; a town's trees come from `planForest` (which
    steps round every plot, road, site and exclude by construction) or, where the island's fill can
    deliver it, from a painted terrain type. `rules.trees` and `rules.gardens` are retired with it.

  **And one thing that is not the contract's but belongs beside it.** The inner ring is a fixed 9 km
  square about the ORIGIN, and it is the only ground tier that has ever heard of a premises: its
  vertices are `world.terrainH` (composed, so a road's cut is in them) and `groundSink` drops it 4 m
  wherever the premises' own 2 m patch covers. Everything past 4.5 km is the baked quadtree at its
  raw DEM height — and Metlakatla is 9.4 km out. So the town's road cuts were carved into a ground
  nothing drew, and the un-cut mesh stood through every ribbon and every lot patch. `sinkFar` now
  applies the ring's own rule to the far tier after the patch stands (30 369 vertices at Metlakatla).
  **Any premises more than 4.5 km from the origin depended on this and nobody had put one there.**

- **v1.30 (2026-09-23, METLAKATLA).** A `ttype` entry may carry **`cover`**: the WORLD-COVER class to
  write beside the terrain type. **This is the piece without which a painted biome plants nothing over
  a town, and it fails silently.** The island's tree fill is gated on `world.surface`, which comes from
  the COVER raster and not from `ttype` at all — and over a settlement that raster says `BUILT`, which
  maps to `PAVED`, which both `forestHere` and `openHere` refuse. So a `ttype` stamp over a town could
  move the ground's texture and could not put one tree on it. The stamp writes the cover class as well,
  with the same exact undo, and **only over `BUILT` and `CROP`** — writing it everywhere turned 391
  cells of the island's own forest floor inside Metlakatla's envelope into grassland. Two traps: the
  WORLD's island handle renames the array (`cover`, not `coverU8`), so a write to the wrong name lands
  on `undefined` and nothing moves; and `clear` must skip only a PICKED plot, because an empty lot is
  ground and is exactly what a town wants planted.

  **Metlakatla uses none of this today.** The paint is correct and cannot be delivered at a settlement:
  the island's fill had 13 465 trees built with 55 576 chunks still queued after 61 s, so the town's own
  chunks never come up. The town places its conifers through `planForest` instead. The mechanism stays
  because it is right and the next tree pack makes it live — and GATE PREMISES 14p holds it by source
  check while no record paints one, so it cannot rot while it is unused.
- **v1.31 (2026-10-03, EDITOR-VEG G1385).** Two additions, both optional, both kept by the round trip.
  A **`ttype` entry may carry `veg`** — what grows inside it, whatever the terrain type says:
  `{ mode: 'none' }` (no tree, no tuft, no bush of a biome; the collidable woodland too), `{ mode: 'biome',
  mix: '<name>' }` (any mix of `tools/_trees_tuning.json`, as the payload ships it), or `{ mode: 'new',
  species: { name: { proportion, density?, size? } }, density: trees/ha, under: bushes/1000 m2, cover:
  the grass factor }` (a biome defined in place: the composer's `vegMixes['@' + id]`, in the bench's
  `{ species, forest }` shape, the count in a 220 m stand). With `veg`, `code` may be **null**: the polygon
  stamps no terrain type and only says what grows. The last polygon over a point speaks (`vegAt`); the
  planters ask `BIOMES.mixHere(code, x, z)`. A **runway may carry `clear`** `{ side, beyond, taper, bushes }`:
  its own tree clearance — `side` metres past each edge, `beyond` past each end, the half-width growing by
  `taper` m/m past the ends, `bushes` keeping the cover ring's shrubs out too. Absent, today's generic box
  (60 m, 150 m, no taper) stands as before, in 'today' only; present, it stands in every `rwytrees`
  variant, wins over `treeBox: false`, and the strip's derived box + 30 m then keeps only the plots and
  the settlements off (the trees are the clearance's).
- **v1.33 (2026-10-07, G2300 STAGES; GAME-2026-10-06.md §11; v1.32 is ISLAND-TOUR's `runway.turn` on its own
  branches).** THE BUILDINGS THAT MISSIONS PUT UP. Any entry of any layer, and any ITEM of a site, may carry
  **`stage: { track, show: [lo, hi | null], vary?: [ { show: [lo, hi], ...what changes } ] }`** and stands only while
  the career's world progress `tracks[track]` (74_career.js; a contract's `unlock: { stage: '<track>:<n>' }`) lies in
  `[lo, hi]` (`hi` null or absent: no upper bound; `show` absent: always). `vary` (the first band holding the value)
  changes the entry while it stands: a **runway's** `len`, `c`, `wid`, `surface`, `look`, `profile`, and `sock: false` /
  `ties: false` (no windsock: render_world; no tie-down spots: 25_airfield fleetSpots) - the strip's ground and surface
  are physics, so a stage applies at COMPOSITION only (the load and a roll-out; never in flight: 76_stages.js
  stageHost); an item's or an object's **`P`** (merged). A **construction kit** is an object
  `{ kind: 'kit', kit: <STAGE_KITS name>, x, z, yaw, w, d, fence?, frame? }` and must carry a stage: where it stands it
  expands into its props (the pier pack's old fence round the plot with a gate gap, pallets, cement, crates, drums,
  trestles, a ladder - existing props only), a PARTIAL FRAME (an existing generator's preset: the shed generator's lean-to
  with a third of its boards missing, sized to the plot) and its own tree exclude (`<id>:clear`); ids `<kit id>:<n>` /
  `:frame`. A **zone** below its band still SOWS (its land stays reserved: a later zone sows the same plots at every
  stage) and builds nothing - compose drops its plots after the sowing and keeps their ground clear of trees.
  **THE SANDBOX IS EVERY TRACK AT ITS MAX**: `compose(rec, world, { tracks })` with no `tracks` stands what has no
  upper bound, the `stage` fields taken off (27_premises.js `stageView(rec, null)`) - today's record, key for key, so the
  island cook's hash holds with no re-cook. **The law that makes it so** (`stageIssues(rec, maxes)`, GATE STAGES with
  CONTRACT_TRACKS' maxes): a band that reaches a track's max is OPEN (`null`), a vary ends below the max, a link never
  names a staged item without a stage of its own - so nothing the sandbox lacks stands at the max, and the max is the
  sandbox. `issues()` checks every stage's shape (a word track, integer bands, a vary inside its band, a runway varying
  only its own fields and still a strip within the pilot's / the altiport's limits, a kit naming a kit and carrying a
  stage). `stageRestore(edited, view)` puts an edit made on a staged record back into the whole one (the cut entries,
  the stage fields, the varied fields the edit left, the kits) - the page's editor save goes through it, after the town
  switch's restorePlaces' own.
  - **The page:** world_boot.js composes the staged record at load (the sandbox's view; under `?career=1` the dev
    career document's tracks, `?stages=t:n,...` over them for a still) and hands THAT text to makeWorld, the physics
    worker and the house worker; app.js's `'stages'` trip step recomposes at a roll-out when a stage advanced (the world
    editor's path: the renderer's setRecord + rebuild, world.premises.set reaching both workers) and leaves the reveal
    (stageReveal: the camera target, the caption) for the roll-out's first frame.
  - **The authoring:** Jolene's stages live in `tools/jolene_stages.json`, applied by `jolene_author.py apply_stages()`
    after the parts (a band set on a named entry or item, the kits and the clearances appended with `sg_` ids); the
    fixture stays output.
  - **GATE PREMISES 17a-17g** hold the mechanism on a record of its own (synth); GATE STAGES holds Jolene's.
- **v1.34 (2026-10-07, PREM-S3 G2310; numbered v1.33 on its branch - the GAME COORDINATOR's integration put it after STAGES' v1.33).** A **runway
  may carry `plots`**: `[{ id, x, z, hdg, stand?, taxiOut?, taxiOut1?, slip? }]` in the premises frame - where a
  player's hangar MAY stand on this field. A plot id is the HANGAR id its holder gets (71_player_bases.js BASE_OFFERS
  names them), so it is unique in the record (issues() refuses a second, across runways too). **The record's `hangar`
  is the field's first plot, its id the runway's own**: `runwayPlots(r)` reads it as plot `<runway id>` verbatim
  (`main: true`) - nothing at a field that had a hangar moves, and the site's `hangar` is still the record's `hangar`
  alone (a field with plots and no hangar gains none). A plot's `stand` / `taxiOut` / `taxiOut1` are its OWN way out
  (the roll-out from that hangar's door: the stand's heading derived toward its first taxi point, as the field's;
  `taxiOut` needs its `stand`); absent, the field's stand and pattern serve. `runwaySite` carries every plot into the
  site in the world frame as `site.plots` (`{ id, x, z, hdg, ry = pi - hdg, y, stand?, taxiOut?, main? }`, y and
  the stand's `elev` the composed ground) - ONLY when the record authors `plots`, so a field without them composes to
  the very site it did. **A plot on a WATER field is a slipway**: its shed on the shore, its `stand` on the water off
  the slip (no way out: the lane is the field); a lane's site is then its plots alone (`{ plots }`; null as before
  without them). **A plot is a place, not a building**: the world stands a shed on it only while the player holds it
  (GAME §R GQ8; render_world.js setPlayerSheds), and a plot adds no modifier - the ground is the same to the
  millimetre (GATE GAMEPREM's identity rows). Jolene's plots: tools/prem_plots_author.py (HOME.2, w3, mn_strip - no
  way of its own: the street's authored pattern is MILL-TAXI's -, SEA, mk_sea; none for tw_ski: the summit has no free
  flat ground). Held by GATE PREMISES 18, SITE (THE PLOTS), TAXICLEAR 11, GAMEPREM (THE WORLD). The editor's handle per
  plot (the runway inspector's hangar handle, once per plot) is owed.
- **v1.35 (2026-10-11, SCENERY-ED-1 G2890; the user's notes on the scenery editor).** Four additions, all optional, all
  kept by the round trip; a record that uses none of them composes to the bit as before.
  (a) **A road may carry `curve: 'spline'`** (and then `tan: [null | [dx, dz], ...]`, one slot per point): it is drawn
  THROUGH its points on the C2 interpolating cubic (chord-length knots, parabolic run-out ends) instead of straight
  between them with the corners filleted (`roadCurve`; `roadLine(r)` is the one place the line is chosen - spline,
  `smooth` (v1.19) or the points). `tan[i]` is point i's outgoing Bezier handle in metres (the incoming one mirrored):
  the spline is clamped to it there. Applied once in compose, so the ribbon, the grade, the surface strip, coverAt,
  the plots and the traffic read one line; the record keeps the clicked points. `normalise` lays `tan` beside `pts`
  (padded with null, cut to length). The editor writes `curve: 'spline'` on every NEW road.
  (b) **A paved (`material` + `look`) polygon may carry `round: { c: [x, z], r, n? }`** - a ROUND PAD: its `poly` is
  the circle's n-gon (48 by default), rewritten by `normalise` from `round` whatever the file says; and its wheels feel
  its look's class (`RUNWAY_LOOKS[look].surface`), as a surface polygon after every authored one of its priority.
  (c) **The plots' ground**: a zone's `rules.ground === false` takes the lot patch and the lawn off every plot it sows;
  `rules.noGround: [plot ids]` off those plots alone (compose stamps `plot.noGround`); a site item's
  `P.plotGround === false` off its own lot. And BY DEFAULT no lot patch is drawn under the water line (feathered over
  the 15 cm above it), and a water-side plot mows no lawn within 30 cm of its zone's water.
  (d) **`treeExRegions()`** on the composed object: every region that keeps trees out (each exclude naming trees and
  not lifted by the trees' variant, each land strip's generic or own clearing) as `{ k, x0, z0, x1, z1 }` in world
  metres - the renderer's tree streamer diffs two compositions' lists and regrows only the chunks under a changed one.
  Held by GATE PREMISES 19 and GATE SCENERYED (the editor's hand); GATE VILLAGE 10d (the lot at the shore).
- **v1.36 (2026-10-11, SCENERY-ED-2 G2910-G2914; record v2; futureDesigns/SCENERY-POLYGON-2026-10.md).** ONE polygon,
  its effects attached. The record's `v` is **2**; a new layer **`areas`**:
  `{ id, name?, poly, round?: { c, r, n? }, rect?: { c: [x, z], hw, hd, yaw, radius }, props: { terraform?, wheels?,
  draw?, marks?, exclude?, cover? }, src?: { <layer>: [id, index] } }`. Each property is the v1 entry it stands for,
  less its id and poly: `terraform` a terrain modifier (flatten / raise / ramp - a grade stays a terrain line),
  `wheels` a surface entry (`surface`, `z`, `apron`, ...), `draw` a material entry (a `set`, or a pavement `look` with
  `band`, `pav`, `yaw`, `stands`), `exclude` an exclude entry (`what`: trees / plots / settle / rocks; `zone` = a clear
  zone's own fields when it came from one), `cover` a ttype entry (`code`, `from`, `clear`, `cover`, `veg`).
  `marks: { kind: 'parking' | 'dock' | 'hatch', colour: 'white' | 'yellow', inset, ... }` (parking: `bay`, `depth`,
  `aisle`, `rows`; dock: `bollard`, `line`, `edge`; hatch: `pitch`, `bar`) is weathered paint on a pavement draw, laid
  in the pavement's frame (`draw.yaw`) by `areaMarks` and worn by its `pav.paintAge`; a dock's line goes on the edge
  whose outside is water (compose measures it: `pavePolys[].waterEdges`). `normalise` writes a round's or a rectangle's
  `poly` and gives every area its `props`.
  **Composition**: `expandAreas(rec)` turns each area back into its v1 entries - ids from `src` (a migrated area's
  sources), else `<area id>~t | ~w | ~d | ~x | ~c`; each at its source's place in its layer (`src` index), a new one
  after every v1 entry in the areas' order; a round's `round` rides on its draw only when the area names no wheels -
  and compose, `issues` and `checks` read that record (`O.rec` is it). Nothing past compose knows areas exist.
  **Migration** (`PREMISES_MIGRATORS[1]`, run by `unwrap`): every polygon entry of terrain (flatten / raise / ramp),
  surface, material, exclude, ttype and zones (`clear` only) that carries no `stage` folds into an area, the same
  `poly` exactly into one area (one entry of a layer each); the area takes its surface's id, else its draw's, else its
  first source's (a place's prefix rides on it: `dropPlaces` cuts it). `foldAreas(rec)` does the same to a record
  that already has areas (the editor's load of a hand edit), pinning every area entry's place first so every layer
  keeps its order. A v1 record still composes as it is (compose does not migrate). The prop object (`objects[]` kind
  `prop`) may carry **`s`** (a scale, 0.25 to 4; absent = 1) - the model placer's. Held by GATE PREMISES 20 (the
  migration round trip on every fixture, Jolene and her parts; the same world sample for sample; the places; the
  order; the shapes; the marks inside their shapes), GATE SCENERYED 6-8 (the editor), GATE PAVEMENT 6 (the concrete's
  hex tiling never repeats under 300 m).
- **v1.37 (2026-10-12, ROAD-GRAPH + ROAD-BED G2950-G2954; record v2 unchanged; futureDesigns/SCENERY-POLYGON-2026-10.md
  §8-§9).** Roads JOIN ONLY AT WAYPOINTS, and a road can stand on a bed. A road may carry **`nodes: [id | null, ...]`**
  beside `pts` (one slot a point, as `tan`; `normalise` pads a short list with null): a waypoint carrying an id IS that
  junction - every road whose waypoint carries the same id meets there. A new layer **`junctions`**:
  `[{ id, name?, conn? }]` names a junction and marks a CONNECTION POINT (`conn: true` - a place's edge waypoint other
  roads are meant to join; a junction of one road is kept while the layer names it). Ids are free strings, `j<n>` by
  the editor (`newJunctionId`), a place's prefix for a place's (`mk_j<n>`: `dropPlaces` cuts them with the place). **No
  step of the composer, a migrator or the graph writes `pts`**: a junction is where its roads' waypoints are; the editor
  keeps them on one spot (a snap copies the target's point exactly, a junction's drag moves every road's waypoint of
  the id, Alt+drag or 'take out' leaves it, one undo step each). **The junction's level** (compose, the record's order):
  a road that ENDS at a junction takes the junction's height; a road passing THROUGH takes it from a road crossing it
  earlier, never from a spur's end (the through road grades as it is and sets the height for the roads after it); held
  7 m either side of the waypoint, eased back over 7 more. **A junction on a straight span is no corner**
  (`straightOf`): a waypoint with an id lying on the line between its neighbours (1 cm) is not read by the composition
  - the grade samples, the plots, the pavement are the road's without it (a crossing's waypoints change nothing but
  the level). A road without ids composes as before, to the bit.
  **`bed: true | { fill, grade, bank, shoulder, on }`** (`bedOf`, defaults `BED_DEF` { fill 0.15, grade 0.12, bank 10,
  shoulder 0.5 }; `on: false` keeps the settings, off): the road's grade line is never under the ground across its
  paved width (the centre and both edges read, + `fill`), its dips filled to `grade` both ways (an embankment, never a
  cut), the grade's flat width `w + 2 shoulder`, its banks `bank` metres back to the terrain. Absent (every shipped
  road): today's road, to the bit; the editor's new roads carry `bed: true`. **Areas**: a property **`roadside: {
  node, use: ['turn', 'stop'] }`** - a ROADSIDE APRON, the junction a vehicle turns or stops from (the editor makes it a
  round gravel area off the waypoint, the waypoint given an id if it had none). **The graph**: `O.roadGraph()` (made on
  its first ask) - nodes: every junction, every road end without one (`<road>:0` / `<road>:1`), each `{ id, x, z, lx, lz,
  y, roads, name?, conn?, aprons: [{ area, use, poly, centre, r }] }`; edges: each road's spans between its nodes on
  its drawn line (`<road>#k`, world `pts`, `len`, `w`, `cls`, `surface`, `look`, `grade` the steepest along).
  **`graphMake(nodes, edges)`** is the one router (the taxi pattern's `graphOfPattern(P)`, a ground vehicle's route,
  GROUND-VEHICLE G2940): `node`, `edge`, `adj`, `path(a, b, weight?)` (Dijkstra; a weight of Infinity closes an edge),
  `components()`, `nodeAt(x, z, r)`, `edgeAt(x, z, maxD)`. `issues`: a junction id not a string; a junction's
  waypoints apart (> 5 cm); a roadside apron naming no road's junction. Tools: `tools/road_review.js` (a place's
  network read as a graph - joins to make, Ts, crossings, gaps, dead ends - and `--join`: waypoints inserted at the
  crossings and the Ts, one id a shared spot; an end is moved only with `--move`, a place's plots being sown along its
  streets), `tools/road_patch.py` (its patch into the fixture, every other byte kept). **Metlakatla** (the fixture):
  its 56-street grid one graph of 129 junctions (`mk_j<n>`), its three ways out named connection points (`mk_c_east`
  the Walden road, `mk_c_north` the axis to the old airport road, `mk_c_south` the shore road), the same 391 plots;
  six streets the data draws 17-130 m apart and eight ends 1.5-3.6 m short of a street are left to the user (the
  review lists them). Held by GATE SCENERYED 11 (the user's own island road r1 bit for bit through a snap, a
  junction's drag, Alt, a connection point, an apron, the bed on and off) and GATE PREMISES 21 (the router, the
  junction's level, the bed, Metlakatla's grid, its plots).
- **v1.38 (2026-10-12, PLACER-FAST G3000-G3002).** A placed prop's `s` (v1.36, the model placer's scale) is on its
  composed record (`records.objects[].s`, only when it is not 1 - `objScale`): the renderer builds the prop from that
  record, and the scale had been dropped there (a placed prop stood at x1 after the first rebuild). `roadBuildKeys(O)`
  -> Map(road id -> key) and `roadBoxTouch(rd, box, pad)`: a road's drawn things (its pavement row, power line,
  guardrail) are a function of the road (composed and recorded), the record's pavement settings and theme, the strips,
  and the other roads, plots and paved polygons near it - the renderer's editor keeps a road whose key is unchanged and
  whose box no ground edit touched. Nothing else of the record or the composition changes.
- **v1.39 (2026-10-12, SCENERY-SHIP G3010-G3014).** Nothing of the record changes form. Three functions: `roadLoneSegs(rec,
  runways?)` -> Map(road id -> per segment 1 / 0): a segment is LONE when nothing of the record (another road, a polygon,
  a strip's box + shoulder + 30, a site's 80 m, an object's 30 m) lies within `LONE_R` (120 m); `roadPatchChunks(rec, F,
  PCH, bounds, opts)` -> the 64 m chunks the roads mark for the fine ground patch - a lone segment the chunks whose
  centre lies within its band (half width + falloff + 6), every other the band + half a chunk's diagonal as before (the
  renderer's activeChunks reads it; `opts.lone: false` the old rule); `roadCutAtPoly(road, poly)` -> the road stopped
  where its line first meets the polygon (a strip's box), its own points and handles (`tan`, `nodes`) kept to the cut,
  the longer outside side. Shipping a save (tools/scenery_ship.js): A SAVE IS THE SANDBOX'S STAGE VIEW (no `stage` on any
  entry or site item, no entry standing only below a track's max) - the ship compares with `stage` and `src` taken away,
  restages what it ships, never removes a staged entry, takes removals and record settings only when named; the
  fixture stays record v1. Numbers reserved after this one: v1.40 RUNWAY-ED, v1.41 BIOME-PAINT, v1.42 WATERFRONT.
- **v1.43 (2026-12-23, WS-541 ZONES; record v2 unchanged).** A PLACE is an area whose props carry **`zone`**
  `{ type, cat?, hangar?, spots? }`: type `car_park | plane_park | pax | freight | fuel | hangar_spawn`; `cat` the menu's group
  `airfield | town | harbour | utilities | landmark` (an aerodrome's park or spawn airfield when unsaid); a hangar spawn names its
  hangar (`hangar`: a runway plot id or a hangar site's id, `zoneHangars`); `spots` `[{ x, z, yaw }]` are optional stands
  inside it. Its NAME is the area's top-level `name` (the menus' name for the place; one name a type); its shape the
  area's `round` / `rect`; its markings the area's own `marks` on its `draw` (none = an invisible circle). A zone
  COMPOSES NOTHING (areaEntries reads no `zone`) and the cooks hash the record without it (`recordForCook`: `zone` and
  the name of a zone's area left out, a zone-only area dropped), so placing, moving or naming one never stales a cook.
  Readers go through `zonesOf(record, type?)`; a lot from before zones (`marks.kind` parking, no zone) reads as a
  car_park. The island record's zones: a plane_park at every runway (its stand or slip; a land strip without a stand gets a
  small drawn patch beside its runway - dirt, concrete or gravel by its surface - with the runway's own `stand` at its middle
  and a `taxiOut` to the centreline), a car_park by every land runway a road reaches and by every car place, a hangar
  spawn at each of the game's three hangars (the club at HOME, the works HOME.2, the Shed at w1).
  The editor's AREAS tab places one (`parkzone`: centre, then rim) and inspects it. Held by GATE ZONES.

- **v1.44 (23 Dec 2026, WS-546, * World): THE APPROACH PER RUNWAY END.** A runway's `fly.ends` = [e0, e1], k the end flown
  OVER when landing (as papiGs[k], disp[k], `approach`), each null or `{ aim, base, faf, ga }`, every field optional: `aim` m
  past runway END k along the landing direction (the end, not the displaced threshold; 0 to len/2), `base` [x, z] the base
  point where final begins (a drawn `fly.appr` still wins over it), `faf` m out on the extended centreline (300-6000; read only
  without a base), `ga` the go-around, [x, z] or degrees in the runway's heading convention. THE SLOPE is `kit.papiGs[k]`, the
  one stored value, now 2-12 deg (was 2-8; the user: the steep slope is flown). No `use`: `approach` / `departure` stay the
  only truth for which end is used. Flight only: `recordForCook` leaves `fly.ends` out of the cooks' hash. In the world
  (flyWorld): aerodrome.fly.ends[k] = { aim, base? (world), faf?, ga? (world) | gaHdg? (rad, the aerodrome's hdg convention),
  gs? }. `approachPath(runway, k)` is the record's line (the editor's). The runway inspector edits it per end (aim, straight
  in or a clicked base point, go-around heading or point) and draws the line with its profile. Held by GATE APPROACH.

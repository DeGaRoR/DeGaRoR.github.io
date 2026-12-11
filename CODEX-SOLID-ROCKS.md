# C3 · Scattered rock collisions on Jolene

Step 1 source audit at `46388ff18` (GitHub `master`). The 0.30 m rule refers to the height **above the ground**, and the unit of count is one scattered rock, regardless of how many cylinders its hitbox needs.

## How many rocks?

| Question | Result |
| --- | --- |
| Registered procedural rock hitboxes in an ordinary game | **0** per cell and within 400 m, by source inspection. The only registration branch for scattered rocks requires `?alprocks=1`. Authored rock props use their own path. |
| Rocks that would qualify per 32 × 32 m cell | **Actual counts pending.** The table below gives per-biome ceilings from the shipped placement inputs. |
| Rocks that would qualify within 400 m of the plane | **Actual count pending.** The count needs a position and the deterministic placement replay on Jolene. Use the HOME 13/31 parking stand as the first reproducible position (authored coordinates x = −152.07 m, z = 617.56 m), then a shoreline and a mountain start to expose the density variation. |

The default rock amount is ×1 and the style is Classic. For each cell's centre biome, sum the rock rows' `Math.round(forest.rocks * proportion * 32² / 1000)` trials. For the last column, discard rows whose tallest prototype at maximum scale cannot clear 0.30 m after burial. These are ceilings before the biome, slope, shore, land, pavement and instance filters remove candidates. A single cell uses one centre mix for rock placement. The separate lake-shore band pass skips rocks. The two rings partition the same placement stream, so their candidates must be counted only once.

| Shipped centre mix | Candidate trials per cell | Trials that could reach 0.30 m |
| --- | ---: | ---: |
| Grassland, lakeshore | 0 | 0 |
| Village, city trees | 1 each | 1 each |
| Shore | 2 | 2 |
| Conifer scrub | 4 | 2 |
| Deciduous | 3 | 3 |
| Muskeg | 6 | 3 |
| Borders | 5 | 5 |
| Scree | 8 | 8 |
| Conifer steep | 13 | 9 |
| Conifer | 10 | 10 |
| Conifer young | 12 | 12 |
| Subalpine | 230 | 230 |
| Shingle | 288 | 288 |

For actual counts, read each accepted `kind === 'rock'` instance's prototype height, scale and burial in an in-memory replay of `cellGen` and `placeRocks` over the shipped Jolene world and premises. Include the two default visual partitions at 0.60 m full model height. A 0.58 m model buried by the default 45% sticks out 0.319 m and qualifies in the main ring. A 0.60 m model buried by 45% sticks out 0.33 m and qualifies in the dedicated rock ring. Use the row's burial override wherever present. Report the full count per intersecting cell and sum only rock centres inside the horizontal 400 m circle for the plane total. Keep a separate live-set count for each camera position. `rockPlan(cx, cz, true)` skips biome mixes without `forest.rockMap`, so a census based solely on that public method can miss instances.

Sources: [placement, burial and ring split](flyDiy/src/viewer/cover_ring.js#L832), [cell generator](flyDiy/src/viewer/cover_ring.js#L1429), [pack data](flyDiy/src/core/trees_pack.json#L10496), [graphics defaults](flyDiy/src/viewer/gfx_settings.js#L222), [Jolene fixture](flyDiy/tools/fixtures/island_jolene.json).

## Camera and collision lifetime

Both rings already draw in ordinary play. The main cover ring's base full reach is 220 m and the dedicated large-rock ring ships at 300 m. The existing hit registration is gated by `ROCKS && ALP_ON`, which is false by default. With `?alprocks=1`, the rock layer reaches 420 m and registers its qualifying rocks using a **0.50 m full scaled model height** check. The render-world split remains 0.60 m, so a shorter model never enters that layer's collision branch.

Both rings follow the **camera**. Horizontal cell-centre scheduling starts within reach + 32 m and eviction happens past reach + 64 m. At full base reach that is 252/284 m for the main ring, 332/364 m for the normal rock layer, and 452/484 m for the optional alpine layer. Camera height above the ground under the camera can also clear the ring beyond its pre-grow limit. New cells populate over a frame budget. A free camera or a tower camera can therefore leave the plane outside the planted cells. The old sets are dropped and any rebuilt sets follow the camera. The sim worker receives those same set/drop operations. With this lifetime reused for collisions, switching camera can remove an obstacle near an aircraft that has stayed in place.

There is also a graphics dependency to resolve before implementation. The rock amount slider and Classic/New style affect the population sent to both rings, and the main ring's reach depends on the cover setting. Decide whether collisions should remain consistent across camera and graphics changes before using render-cell lifetime to own them. A plane-centred collision search would allow that consistency, provided it uses the intended rock population and the same placement rules.

Sources: [alpine flag](flyDiy/src/viewer/cover_ring.js#L212), [shipped rock layer settings](flyDiy/src/viewer/render_world.js#L7188), [hit registration and removal](flyDiy/src/viewer/cover_ring.js#L1492), [camera scheduling and eviction](flyDiy/src/viewer/cover_ring.js#L1948), [tower camera](flyDiy/src/viewer/app.js#L22000), [worker forwarding](flyDiy/src/viewer/sim_link.js#L164).

## Runways, taxiways, aprons and parking

| Surface | What the source establishes |
| --- | --- |
| Indexed land runway | **Zero scattered rock centres inside its footprint.** The per-piece query returns a kill of 1, including on an indexed grass runway's running surface. Water runways are outside this conclusion. |
| Indexed taxiway or apron | **Zero scattered rock centres inside its footprint.** Taxiways represented by road ribbons and aprons represented by material polygons with a pavement look enter the same index. A hard surface gives a kill of 1. The 0.6 on classified grass roads and polygons also exceeds the per-piece rejection threshold of 0.5. |
| Parking inside one of those indexed polygons | **Zero scattered rock centres inside the polygon.** Same exclusion. |
| Surface-only PAVED apron or parking | The cover index omits generic surface polygons, but the normal land test rejects PAVED at the sampled node. That node test alone gives no point-level guarantee at the edge for a polygon without an indexed pavement counterpart. |
| Unpaved stand, terrain-only stand pad, or taxi route without a paved footprint | **Unverified.** Stand grading and taxi routing give no general per-piece exclusion. A qualifying rock may also have its centre outside a protected footprint and overlap its edge. |

The pavement conclusion is about **centres** of procedural rocks. The exact Jolene overlap result for rock footprints, unpaved stands and surface-only areas needs the same placement replay. Check each resulting footprint against the composed runway, taxiway, apron and parking geometry. Authored rock props and intentionally placed shoulder stones are outside the procedural scatter count.

Sources: [per-piece pavement rejection](flyDiy/src/viewer/cover_ring.js#L897), [cover index](flyDiy/src/core/27_premises.js#L4194), [per-point kill query](flyDiy/src/core/27_premises.js#L4286), [normal ring land test](flyDiy/src/viewer/render_world.js#L7146), [stand pads](flyDiy/src/core/27_premises.js#L1991).

## Verification status

GitHub confirmed the reference was current `master`. The ROCKS gate was requested through `cpu_token.sh` with `--only=ROCKS --jobs=2`. Both available Bash launchers failed before the queue started. The Windows Bash launcher returned `Bash/E_ACCESSDENIED`, and Git Bash failed creating its MSYS named object with `0xC0000022`.

## Step 2a · Jolene census

[The census script](flyDiy/tools/rock_census.js) uses the Node page harness to load the shipped world, premises, and rock assets. It replays the rock-placement phase of both rings' `cellGen` and `placeRocks` with Classic placement and rock amount ×1. The script captures each accepted rock after the normal placement filters and 0.60 m visual split. It applies the 0.30 m exposed-height threshold using that row's own burial, then counts the cylinders from `TREE_HITS.lying`.

The script searches every 32 m cell centre within the shipped DEM bounds for the shingle and subalpine peaks. Density is the number of qualifying rocks in the cell. It breaks ties by lowest cell z, then lowest cell x. For each of the three positions, it prints every cell intersecting the 400 m circle and totals at 100, 150, 200 and 400 m using the rocks' horizontal centre positions. Replay times include both cold cell-grid evaluations and cylinder generation with the assets already loaded. They exclude boot, drawing and the physics step.

| Census position | Cell rocks / cylinders | ≤100 m | ≤150 m | ≤200 m | ≤400 m | Replay time per cell |
| --- | --- | --- | --- | --- | --- | --- |
| HOME 13/31 parking stand | Pending | Pending | Pending | Pending | Pending | Pending |
| Densest shingle cell | Pending | Pending | Pending | Pending | Pending | Pending |
| Densest subalpine cell | Pending | Pending | Pending | Pending | Pending | Pending |

Both launchers again failed before the queue could start the Jolene replay. A synthetic placement check passed for the two ring partitions, the default burial, row-specific burial on both sides of the threshold, and repeatability. The Jolene counts and timings require the queued run below. The per-biome ceilings above are static bounds.

```bash
bash D:/Dev/flydiy-notes/cpu_token.sh run CODEX -- node --max-old-space-size=6144 flyDiy/tools/rock_census.js
```

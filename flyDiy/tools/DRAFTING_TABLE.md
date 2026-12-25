# DRAFTING TABLE — spec (design, 11 Nov 2026)

The design of the light tool for MATCHED planes, from the FIT-PROCEDURE session with the user (11 Nov 2026). Design
only: nothing here is built yet. A snapshot of the user's editable spec doc; that doc is the master until the build
starts. It sits beside `tools/REF_MATCH.md` (the old 3D-model method) and `tools/FIT_AND_VALIDATE.md` (REAL-FIGURES'
method, on its own branch until it lands).

## What it is

The Drafting Table is a light page that takes a real aeroplane from its references to a matched shape and a balanced
plane file, then hands that file to the garage. It is a tech app, not a game: it opens in under a second on a phone,
and nothing heavy loads unless a step needs it.

The lines it holds:

- **A matching tool, not a light garage.** It covers references, architecture, sections, wings, drivetrain, a 3D
  check, light checks and save. The finish (lamps, seats, interior, controls, livery, cowl openings) is done in the
  real garage.
- **One file, one generator.** It writes the same plane file the garage loads, through the garage's own body
  generator, wing loft, join and engine model. It never has its own geometry or physics.
- **Visual at every step.** The three views with our live outline over the blueprint are always on screen; the quick
  3D is a tap away.
- **Same tool for the user and Claude.** Its logic is a plain module that runs in the browser and in node, so a cloud
  session drives the same steps headless.
- **Anything heavy for a cloud session is not fit for this tool.** Flight tests, the structural certificate and
  REAL-FIGURES' full runs stay outside it.

## What we learned from the old tools

The old tool's method is right; it broke on the start, the architecture and on being cloud-only. The Drafting Table
keeps the method and fixes those three.

| Keep (REF_MATCH, FIT_AND_VALIDATE) | Broke, and the fix here |
| --- | --- |
| The user's order: side proportions, then the plan, then the parts. Each step finished before the next. | The Spitfire started from a card too far from the type; the fit turned into building features (elliptic wing, radiators, Merlin) and stopped at step 1. **Fix:** the architecture step before any fitting, with the 2 closest presets drawn over the blueprint. Missing controls are logged as gaps, the closest option is taken, and the gaps are built after the plane. |
| Sources prevail over the model: each axis scaled on a published figure, the datum checked on two markers. | The Spitfire GLB was one mesh, its parts cut out by hand with boxes. Most types have no good model. **Fix:** blueprints first; a GLB or photos are optional overlays. |
| Every change is a garage row. | The body type is make-or-break and no tool helped (two drawn for the Spitfire; the Archaeopteryx's cabin "dramatic" despite a good score). **Fix:** the architecture is chosen by the user, by eye, over the blueprint. |
| Measured station by station, fitters kept to the rows of the step in hand. | IoU searches over rows that move each other drifted (0.173 to 0.164 on the Spitfire) on drawing lines ~4 cm thick. **Fix:** the key-measurements table and outline features (windows, seams) to match points, not silhouettes. |
| QuickShot: a true picture in 3 s. | Everything ran in the cloud; the user saw PNGs and corrected by text, a day per plane. **Fix:** the same steps on the phone, live. |
| References carry their conditions; unknown weights become ranges; CG computed with the pilot in (FIT_AND_VALIDATE). | Shape and numbers lived in separate tools; the Spitfire was never balanced or flown. **Fix:** mass, CG and the light checks beside the shape at every step. |
| The in-game blueprint desk (`src/viewer/blueprint.js`): scale, views, orient, ground, place. | It lives in the 17 MB game and by rule never writes the plane. **Fix:** the same five steps in the light page, writing the cage rows. |

## The steps

Eight steps in the tool, then the garage and REAL-FIGURES. Each step is finished before the next starts, and a later
step never moves an earlier step's rows without re-measuring them. The step order is the user's, with the architecture
placed after the references and before the sections, because which sections exist depends on it.

1. **New reference plane.** The plane file is born at once and holds a reference block from the first tap.
   - The name, then the exact variant and its engine, locked before any figure is entered ("LS is not XP").
   - Optional start: an earlier matched plane.
2. **References.** Published figures in three groups, each with its conditions and source:
   - geometry: span, length, height, wing area, chords, track;
   - specs: empty and gross mass, fuel, engine power and mass, seats;
   - performance: stall, cruise, top speed, climb, take-off and landing runs.
   - Images: a blueprint sheet or three separate views; a GLB and photos are optional overlays.
   - Done when the variant is locked and at least span and length are entered.
3. **Sanitise and scale.** One standard set of views from whatever came in.
   - Cut a sheet into views (box or lasso), or take the three images; rotate, mirror, level.
   - Scale each view on its own figure: side by length, top and front by span. A second figure checks each one.
   - The datum: the nose and the fuselage reference line set level. We design in flying stance; the side view's
     ground line is kept for the parked check.
   - Each view shows its span or length dimensioned, as a visual reference.
   - Done when every view's check figure is within 1 %.
4. **Architecture.** Only the choices that change the cage or the mass:
   - the fuselage architecture: open cockpit, car (windshield and fastback), full bubble, hanging nacelle, pod and
     rod, twin boom;
   - the engine: a catalogue pick, or the auto-fit from type, power and mass (it says what it could not reach); its
     mount and count;
   - the wings: how many, where, braced or not;
   - the gear layout; the seats (tandem, side by side, 1+2); the structure materials; land, floats or hull.
   - The 2 closest presets are drawn over the blueprint before the user picks.
   - Left for later: doors, window sills, struts, float details.
5. **Sections and pillars.** The fuselage first.
   - Drag each station on the side and top views: nose, cabin, pax, taper, boom, tail post.
   - Per pillar: top, bottom, half-width, roundness top and bottom, the waistline height and its softness.
   - The drawn windows are placed here. Their outlines, with the seams, are the best match points on a blueprint.
   - Only the short list of rows shows; the hacky ones stay in the garage.
6. **Wings and tail.**
   - Span, root and tip chords, the LE station and height, the crank's station and chord (its own view shows the
     crank line), sweep, dihedral, incidence, twist, tip type.
   - Fin and stabs from the presets plus a global scale and a station.
7. **Drivetrain, cowl and gear.**
   - The engine placed by its outline; the prop's plane and diameter; the thrust line.
   - The cowl from its preset: the front face's station and size, the taper over the length.
   - The wheels at their exact place: mains, nose or tail wheel, track.
8. **Check and save.** The quick 3D (true geometry, flat shading), the key-measurements table, the light checks. Save
   the plane file.

Then, outside the tool:

- **The garage** opens the same file: the finish (lamps, seats, interior, controls, livery, cowl openings, aero nose),
  and flight.
- **REAL-FIGURES** scores it against the reference block, run by a cloud session (section "Handover").

## The screens, phone first

It is the garage's own interface with its 3D scene swapped for the 2D views: the garage's controls, sliders and
panels, organised as steps. On the phone the drawing sits on top, the step's panel below, the numbers in a strip
between them; the desktop uses the same parts in the garage's desktop layout.

- **The drawing (top, about 60 % of the height).** One large view and two thumbnails: side, top, front. Tap a
  thumbnail to swap it in. Pinch to zoom, one finger to drag a mark, two fingers to pan.
- **The live outline over the blueprint.** Not one silhouette but its parts, each in its own colour and each
  switchable:
  - the fuselage outline;
  - the wing outlines, with the crank line;
  - the tail outlines;
  - the engine, prop disc and cowl;
  - the windows;
  - the important seams: the pillars, the waistline, the cowl's back edge.
  - Blueprint opacity is one slider; the paper can be made transparent.
- **The marks.** The step's handles sit on the drawing: a pillar's top, bottom and width, a wing's LE and TE, a
  wheel. Dragging one moves its garage row; the outline follows within a frame.
- **The numbers strip.** The step's key measurements: ours, the reference's, and the difference, green inside
  tolerance. Plus mass and CG, always visible.
- **The step panel (bottom).** The step's short list of rows as sliders and pickers, with garage labels and ranges. A
  step bar shows where you are; Next is enabled when the step is done.
- **The quick 3D (one tap).** Replaces the drawing until tapped away. True geometry, flat shading, no textures or
  detail shaders; drag to turn.
- **Pictures for Claude sessions.** The same screen renders headless to a PNG, so a session sends the user what they
  would see.

```
+------------------------------+
| 1 2 3 4 [5 Sections] 6 7 8   |   step bar
+------------------------------+
|  ours / blueprint / windows  |
|    ___====___                |   the drawing: one large view, the blueprint under
|   /  [] []   \_______/|      |   our outline in parts (body, windows, wings, seams);
|   \__o_______o_______|       |   drag a handle (o): its garage row moves
|      O          [top][front] |   thumbnails: tap to swap
+------------------------------+
| pillar 2 top ours 1.42 ref 1.44 -2 cm |   numbers: ours, reference, difference;
| mass 1 220 kg  CG 24 % MAC   |   mass and CG always shown
+------------------------------+
| pillar 2 top   ----o-----    |   the step panel: the step's short list
| half-width     ------o---    |   of garage rows
| waist softness --o-------    |
+------------------------------+
| [3D]                  [Next] |   3D on one tap
+------------------------------+
```

## The reference block

The reference lives in the plane file as a `ref` block, beside `spec`. The game's join never reads it. The garage
shows it in its reference plane section, display only, under the same rule the reference plane and blueprint desk keep
today: it never writes the plane.

| Part | Holds | Notes |
| --- | --- | --- |
| identity | name, maker, exact variant, engine variant, year | locked before figures; a sister type's figure is a note, never a row |
| figures | geometry, specs, performance rows | REAL-FIGURES' row format (`tools/real_refs.js`): value or range, tolerance, weight, flaps, surface, which distance or speed, source URL, date read, confidence |
| views | each view's cut, rotation, mirror, scale, extent, datum, ground line | the blueprint desk's state format, so the garage desk reads it too |
| images | content hashes and file names only | the images stay on the device (IndexedDB), never in git; a session gets them from the user, never from the file |
| silhouettes | optional, per view, 1 cm | the extracted measurement, not the drawing, as the Archaeopteryx committed |
| marks | the reference's own key measurements (next section) | measured once on the blueprint, kept for every later check |
| architecture | the choices of step 4 and the preset started from | so a later session knows why |
| gaps | controls the shape needed and the garage lacked | the closest option taken, each logged for REF_MATCH section 7 |
| history | step, date, who (the user or a session), a short line | append only |

With only a three-view and a span, every step still runs: a missing figure is a row left empty, never a guess.

## The key-measurements table

This table is the backbone: what the user checks, what Claude fits to, and what scores the geometry. It is measured
once on the reference and every time on our plane, through the generator. Our value minus the reference's is the
score; there is no silhouette search. The tolerances below are proposals taken from REF_MATCH's done-when column, to be
tuned on the first plane.

| Group | Measurements | Tolerance (proposed) | Step |
| --- | --- | --- | --- |
| whole | span, length, height (flying stance) | 1 % | 3 |
| sections | station of each section's ends: nose, firewall, cabin, pax, taper, boom, tail post | 2 cm; tail post 1 cm | 5 |
| pillars | per pillar: top, bottom, half-width; roundness top and bottom; waist height | 2 cm; roundness 0.05 | 5 |
| openings and windows | each window's corners; each cockpit's fore and aft edge | 3 cm | 5 |
| wings | per wing: span, root and tip chord, LE station and height at root, crank and tip, sweep, dihedral, incidence, twist | 2 cm; angles 0.5 deg | 6 |
| tail | fin height and chord, stab span and chord, their stations | 3 cm | 6 |
| drivetrain | thrust line height, prop plane station and diameter, engine station | 2 cm | 7 |
| cowl | front face station, width and height; back edge station | 2 cm | 7 |
| gear | each wheel's centre station and height, track, wheel diameter | 1 cm | 7 |
| areas | wing area, tail areas (as computed vs published) | 2 % | 6 |

On the reference, each value comes from a mark the user or Claude places on the blueprint, or from a published figure
when one exists (sources prevail). On our plane, each value is read off the generator's output, never off the row: a
clamp that silently moved a row shows up here.

## The light checks

Static checks only: numbers and positions, no physics engine and no flight. They use the garage's own mass bookkeeping
(the join's billing and the lattice's CG), not copies, so they agree with the garage by construction. The structural
certificate (`src/core/66_gen_cert.js`, 8-24 s a build), the design check's wind-tunnel probe and every flight stay
outside the tool.

| Check | What it computes | Passes when (proposed) |
| --- | --- | --- |
| mass | empty mass against the published figure | inside the reference's range, or flagged with the difference |
| CG with the pilot | CG at min, typical and MTOW loads (REAL-FIGURES' three loads), in % of the mean chord | all three inside the type's published CG range, or 15-35 % MAC when none is published |
| standing, nose and tail | the angle from the main axle to the CG, against the vertical | taildragger: CG ahead of the axle by 15-25 deg; tricycle: CG ahead of the mains, 5-15 % of the weight on the nose wheel |
| standing, sideways | the overturn angle from the track and the CG height | under 63 deg |
| margin (estimate) | the neutral point from the tail volume and the wing; the static margin | 5-20 % MAC; labelled ESTIMATE |
| water | buoyancy of the floats or hull against the weight; CG over the centre of buoyancy; tip floats clear | 80 % reserve buoyancy (FAR 23.751, from memory: to confirm); CG within the float's middle third |

One figure needs a guard: the margin. The game measures the neutral point in its virtual wind tunnel
(`src/core/64b_gen_design.js`), and a formula can drift from it. A new gate compares the light estimate with the full
design check on every plane in the fleet and goes red past a set gap (proposed: 3 % MAC).

The standing and water checks are new to the game too. The user wants them in the certificates themselves; the tool
then calls the same function.

## Loading budget

The first screen is up in under a second on a phone; everything else loads behind it, in tiers, and is cached after
the first visit. The whole tool is about 1.4 MB gzipped against the game's 17 MB page. Sizes below are today's
modules, gzipped, measured 11 Nov.

| Tier | When | What | Size |
| --- | --- | --- | --- |
| 0 | first paint | the page, the 2D canvas, the reference block, the numbers table | 100 KB target |
| 1 | right after, in the background | the body generator with its window cutter and shoulders (`_cage_gen`, `_knife_gen`, `_shoulder_gen`): the live body outline, windows and seams | 250 KB |
| 2 | right after tier 1 | the wing loft, the join, the core's generator files (60-64), the engine model: wing outlines, mass, CG, light checks | about 550 KB |
| 3 | first tap on the 3D view | the 3D geometry library and the part meshes: cowl, gear, fin, stab, engine | about 500 KB |

- A body rebuild takes about 2 ms (`buildCage2(CAGE_DEFAULT)` in node), so the outline follows a finger. The full
  rebuild with the join is to be measured before the build starts; the target is under 50 ms.
- The page never loads the game's world, flight core, audio, characters or career. The controls are the garage's own
  (`_cage_ui`, 116 KB): reused, not rewritten; if they are too heavy for tier 0, the step panel arrives with tier 1.
- The 2D view and the 3D view draw on a plain canvas: no shaders, no textures.
- To be proven first: that these modules run in a page without the garage around them. QuickShot already runs them
  headless in node, which is a good sign.

## The headless API for Claude sessions

A session drives the same module as the page, one command per step, on the plane file. Every command prints the step's
key-measurements table and can write the screen as a PNG, so the user sees exactly what they would see on the phone.

```bash
node tools/drafting/table.js new <plane.json> --name "Pilatus PC-6/B2-H4" --variant "B2-H4, PT6A-27"
node tools/drafting/table.js ref <plane.json> --add geometry.span=15.87 --src "<url>" --cond "..."
node tools/drafting/table.js views <plane.json> --sheet <image> --cut side:x0,y0,x1,y1 --scale side=length
node tools/drafting/table.js arch <plane.json> --pick fuselage=car,engine=pt6a-27,gear=tail,...
node tools/drafting/table.js step sections <plane.json> --set pilot.top=1.42,... --png <out>
node tools/drafting/table.js check <plane.json> [--json]
```

- **One module, two front ends.** The page and the command call the same functions. The command line is a thin layer
  that only parses arguments.
- **Marks, not search, by default.** A session places marks on the blueprint from what it reads off the image and the
  figures, and the rows follow from the marks. A search over a step's rows (the old `fit_body` way) stays available as
  `--fit`, limited to that step's rows.
- **Images are passed by path.** They come from the user in the session; the file only carries their hashes.
- **Every command appends a line to the reference block's history**, so the user sees on the phone what a session did
  and can undo it.
- **Names above are placeholders** (and the figures in the example are illustrative) for the build session to settle.

## Handover to the garage and to REAL-FIGURES

The tool's output is one plane file: `spec` (the cage rows and what the join made of them) plus the `ref` block.
Nothing else moves between the tools.

- **To the garage.** Open the file as any saved build. The garage flies `spec` and shows `ref` in its reference plane
  section: the blueprint views pinned around the plane, the figures, the key-measurements table. The finish happens
  there. Coming back to the Drafting Table after a garage edit is allowed: the tool re-measures and shows what the
  garage moved.
- **To REAL-FIGURES.** A cloud session runs its command on the file. It exists today on the practical-cerf branch, not
  yet on master:

```bash
node tools/real_check.js --build=plane.json --ref=<row> --quick
```

- `--quick` takes about 20 s: geometry, specs and analytic performance bands. Without it, the full flights take
  10-45 min a plane.
- One addition is wanted: `--ref` should accept the plane file's own `ref` block, so the reference is never typed
  twice.
- The score comes back into the `ref` block's history, so the phone shows it next to the plane.

## What it needs, build order, decisions

The tool is mostly new screens over existing code. What it needs from the game:

| Need | Where it lives | Status |
| --- | --- | --- |
| the outline from the generator, in parts: body, windows (the window cutter's own loops), seams (the pillars, the waist), wings, tail, engine, cowl | a projection function beside the generator | new, small |
| the short row list per step | a table beside the garage's row definitions | new; also gives the garage a "basic mode" |
| the `ref` block carried through save and load, and shown in the reference plane section | plane file, garage | new |
| the engine auto-fit from type, power and mass | a garage function over the engine model (`ENG_GEN.engResolve`, the ENGINE-GAP scaling from a catalogue engine) | new, about a day |
| the standing and water checks | the certificates / design check | new, game-side |
| the margin consistency gate | gates | new |
| `real_check --ref` reading the file's `ref` block | REAL-FIGURES | small, after it lands on master |
| the fuselage architecture revamp (open cockpit, car, bubble, hanging nacelle, pod and rod, twin boom) | garage | separate project; the picker maps onto today's rows until then |

Build order:

1. **Proof (go / no-go).** The tier 1 and 2 modules load in a bare page with the garage's step panel; rebuild time
   measured; the parted outline with windows of an existing build drawn over a blueprint (the C172: high wing, struts
   and windows, the stock plane nearest the PC-6).
2. **References, sanitise and scale**, the `ref` block, the headless `new`, `ref` and `views` commands.
3. **Architecture** from today's archetype cards, then **sections and pillars** with the key-measurements table.
4. **Wings and tail, drivetrain, cowl and gear.**
5. **The light checks and their gate; save; the garage shows `ref`; the main-menu button.**
6. **The quick 3D**, then the engine auto-fit.
7. **First run: the PC-6 Porter, from blueprints only**, with the user; the tolerances tuned on it.

Decided with the user, 11 Nov:

- **Where it lives:** its own page on the same site, opened instantly from a "New reference plane" button in the main
  menu.
- **Players:** no gating; it goes straight into the menu.
- **The interface:** the garage's own controls and panels, organised as steps; only the 3D scene is replaced, by the
  2D views and the quick 3D. The desktop works the same way.
- **Tolerances:** the proposals above, tuned on the PC-6.
- **Windows:** every window the generator cuts is outlined in its own colour, rectangles and quads alike.
- **First run:** the PC-6 Porter, blueprints only. The DC-3 stays manual (re-injecting it into the tool is a later
  test); the Archaeopteryx waits for its new architecture; the Tiger Moth is not re-run.
- **This spec in the repo:** this file, branch `claude/fit-procedure-drafting-table`.

## BUILT (11 Nov 2026, session FIT-PROCEDURE, branch claude/fit-procedure-drafting-table)

The first cut, run end to end on the PC-6 (below). What exists:

| file | what |
|---|---|
| `flyDiy/drafting.html` | the page: one file, no game, no 3D engine. Steps, the view (side / top / front over the sheet, the outline in parts, the marks), the numbers strip, the step's garage rows, the quick 3D, save. The sheet image stays in the browser's IndexedDB (by its SHA-256). Opened from the main menu ("New reference plane"). |
| `tools/drafting/dt_worker.js` | the page's worker: loads `dt_manifest.js` (the core's generator files + the editor's layers, minus crew, panel, characters, energy, lamps, hinges, fittings, the UI and the join) and answers init / birth / build (rasters of the outline per view, the measurements, the 3D picture). |
| `tools/drafting/dt_build.js` | a plane file through the garage's generator: triangles tagged by part (body, glass, screen, pillar, waist, wing, strut, fin, stab, cowl, engine, gear, float), in the table frame. Two passes by default (some layers read what a later layer published). |
| `tools/drafting/dt_core.js` | pure: the views, the raster and its edges, slices, our key measurements, the probes, the comparison (`KM`). |
| `tools/drafting/dt_steps.js` | each step's garage rows (labels and ranges come from the garage at run time) and its key measurements. |
| `tools/drafting/table.js` | the CLI: `new`, `check` (+ overlays), `set`, `fit` (scoped search), `weigh` (the light checks), `rows`, `compare`. |
| `tools/drafting/refs/pc6.json` | the PC-6/B2-H4 reference block. |
| `builds/candidates/pc6_drafting_2026-11-11.json` | the PC-6, the garage's save format with its `ref` block. |

Measured (headless Chromium, local server): first paint 0.13 s; the garage ready in the worker 0.5 s; a build 0.33 s;
a slider round trip 0.66 s. In node a build is ~0.8 s (two passes); `weigh` ~20 s (the garage's whole load door).

### Lessons the first run taught (fold into the steps)

- **Two passes.** The garage's layers read what a later layer published on the previous build: the first build in a
  fresh context is one pass stale (the Caravan read 11.29 m long, then 11.03). Headless checks build twice.
- **The coupling (REF_MATCH section 4) bites the fitter.** The cowl's axis rise moves the thrust line, and every height
  is measured from it: a cowl fit scored on the nose alone moved the whole aeroplane 4 cm. Score every profile, and
  carry `engY` in the cowl's search.
- **Follow rows.** A frame row that follows the reference section is `null`: the fitter now leaves it out (it read as
  0 and collapsed the nose).
- **Measure what the garage draws.** The body sheet starts at the firewall (the cowl is its own layer); a 3-blade
  prop's box is 13 % short of its disc (read the tip radius); a tyre measured top to bottom catches the legs (read its
  chord near the ground); a window crossed by a strut splits in two (measure the fuselage alone); the windscreen
  touches the cockpit window (its own part).
- **Points on the outline (probes).** Where no row has a number (the fin's edges, the strut), mark a point on the
  drawing's outline and compare ours at the same height. General, and it gives the fitter something true to aim at.
- **A drawing is not consistent with itself.** The Commons PC-6 sheet's front view puts the wheels ~5 cm lower than
  its side view: heights are read on the side view, and the views are scaled each on its own figure.
- **The variant trap is real.** Three of the sources were for other PC-6 models or another aeroplane altogether (the
  15.2 m span of the pre-H4 tips, a 2.67 m propeller, the Marabu's type certificate): the reference step locks the
  variant first.

### The PC-6 log (11 Nov 2026)

Reference: FOCA TCDS F 56-10 (the B2-H4 column), the Pilatus factsheet, NZ CAA TAR 1/21B/14; the Commons sheet
(Kaboldy, CC BY-SA 4.0, kept off git) scaled per view, 36 marks. Started from the Caravan-alike with a tail wheel
(`--sel gearLayout:tail`): the Beaver-alike read 3/48, the Caravan 8/52.

| step | rows (how) | result |
|---|---|---|
| wing | `wgSpan 15.87 wgChord 1.93 wgChordTip 1.93 wgCrankChord 1.93 wgDihedral 1 wgDihedralOut 1 wgDy 0.08` (figures, the front view) | span, chord, LE (1 mm), top, dihedral in |
| nose | `eng_mountGap 4.85 cw_cowlLen 1.815 cw_lidLen 0.325` (arithmetic: the PT6 sits forward) | cowl face 3 mm, firewall 3 mm |
| sections | `noseLen 0.77 boomLen 4.114` (arithmetic) | wing LE, cockpit, tail post exact |
| body heights | `fit`: `engY roofY keelY aftRoofY aftKeelY tailRoofY tailKeelY halfW tailHalfW`, then `frPaxTopY frPaxBotY` | the boom's profiles within 1-3 cm |
| tail | `stSpan 1.935 stZ -0.153 stChord 1.06 stSweep 0 stChordTip 1 finHeight 1.57`; `fit` on the fin's corners against two probes | stab span exact, fin top 1 cm, fin LE / TE at 2.15 m within 2-4 cm |
| gear | `s1Z 2.652 s1Drop 0.832 s1X 1.5 s1R 0.335 s2_twLegDrop 0.087` | wheel, track, tail wheel height exact |
| windows | `paxWin*` (two door windows), `win2*` (the round one), by arithmetic from the marks | door 2 and the round window within 3 cm |
| struts | `wgStruts 1 wgStrutZ 0.1` | the strut at the door post, 1.5 cm |
| cowl | `cw_taperW 0.7 cw_taperH 1.0 engY -0.115` (`fit` with the coupling; taperH held at 1: never the inverted cone) | nose profiles within ~5 cm |

**40 / 60 key measurements inside tolerance.** Light checks (`weigh`): CG 30.1 % MAC (3572 mm, inside the TCDS
envelope 11-38 % at 1219 kg), static margin 19.3 %, wing area 30.6 m2 (30.15), chord 1.93; empty mass 1035 kg
against the factsheet's 1250 (-17 %, the mass model, as REAL-FIGURES found on the DC-3); main axle to CG 36 deg (the
game's taildragger band is 12-25: the PC-6 carries its mains far forward); prop clearance 0.15 m.

**Open on the PC-6 (next round):** door 1's front 20 cm behind the cabin pillar (the cabin frame's station); the cockpit
door window's shape (the native pilot window, not a drawn one); the nose profiles (the firewall section, the chin);
the max half-width; the engine (below).

### Garage gaps the PC-6 found (also REF_MATCH section 7)

| gap | what was done |
|---|---|
| the flown tail envelope: a 5.13 m stab and a 2.5 m fin on a 15.9 m span fly clamped (hSpan 1.5-4.5, vHeight 0.6-2.2; the big envelope is for spans past 18 m) | drawn true, flies clamped: the join says so |
| a fin station: the fin cannot stand ahead of the tail post (the DC-3's gap again) | the fin's corners at their forward limits; the rudder's foot 0.3 m aft |
| the tail wheel's station is held at the tail post (`s2Z` does nothing) | 0.21 m forward of the sheet's |
| the stab's station `stZ` stops at -0.6 | reached by the chord instead |
| the engine auto-fit: no PT6A-27 in the catalogue (550 shp, 149 kg) | flies the Caravan's PT6A-114A (675 hp, 160 kg) |
| the empty mass of an all-metal utility type reads 17 % light | flagged, not fixed |

### Still to build (in order)

1. The light checks in the page: the join and the solver in the worker at the check step (today `table.js weigh`).
2. Editing in the page: marks are placed; rows change by slider; the views' boxes and origins are placed by tap. Not
   yet: dragging a mark ON the outline to set a row (the handles), the sheet cut by lasso, a re-scale by two points.
3. The architecture step's `sel` choices in the page (today a re-birth from a candidate card).
4. The engine auto-fit (a garage function).
5. `real_check --ref` reading the plane file's own `ref` block.

## ROUND 2 (11 Nov, evening): the user's critique, turned into what the table looks for

The user's verdict on round 1: "you miss real big trends, important key data points". Their comments were taken "not
so much to match the PC-6, but to sharpen what you look for automatically". Each became a check every plane gets:

| the user saw | the check now | where |
|---|---|---|
| "not enough reference points ... it's clearly a slope downward on top" | **traced lines**: the drawing's outline followed densely off the sheet (`table.js trace`, `dt_core.trace`), top / bottom / plan / the windscreen, every 2-5 cm; per named stretch the mean offset, the worst point and **the slope** (the cowl read 3.6 deg where the drawing rises 9.8) | `ref.lines`, `lineRows` |
| "the bottom ... is broken where the wheel anchors, you have a bump" | **the sharpest turn** along a line, ours against the drawing's (a kink the drawing does not have); **folds**: a depth jump inside the fuselage's own side view (a frame pulled through its neighbours dents the skin while the outline stays straight) - also a penalty in the fitter | `lineRows` kink, `folds` |
| "the fin is actually incredibly straight ... the stabilizer/elevator assembly is super straight" | **the bow** of each stretch (its largest departure from its own chord), ours against the drawing's; lines may run UP the sheet (a fin edge: traced on the transposed sheet, compared by slicing at heights) or ALONG the span (a stab edge, top view) | `trace` vertical, `lineCompare` along / read |
| "your windows are upside down in shape" | **the window's shape**: the fullness of its top and bottom quarters, off the sheet (the window's interior filled from its centre) and off ours | `shapeFill`, `window.*.shape` |
| "you need finer sampling at the base of the windshield" | the windscreen and the cowl-to-windscreen line traced every 2-3 px (2.5-4 cm) | trace `step` |
| "you should adopt a brand new cowl and fit only the side profile" | `table.js unset '^cw_' --keep ...`: the cowl back to the garage's own, its details off, only its taper and droop fitted on the lines | `unset` |
| "why is your plane showing through?" | a bug of the table's: the skin's sheet-metal panels (`toele`) had been taken for the inside | `dt_build` INSIDE |
| "in the UI, we don't need the table with the numbers" | the page draws the sheet, our outline, the marks and the traced lines; the numbers stay in `table.js` | `drafting.html` |

Also learned: the fitter is a coordinate search and gets stuck when two rows must move together (the fin forward AND
its corners): start it from a geometric guess (the fin moved to the rudder's line first), then let it search.
Follow rows (frames that follow the reference section) now start from the generator's own value
(`dt_node.followValue`), and a row the plane never set starts at 0.

### Found in the garage this round

| finding | done |
|---|---|
| a fin station: the fin could not stand ahead of the tail cone (the PC-6's rudder ends 0.1 m ahead of it; the DC-3's hinge 0.5 m) | **built: `finZ`** "fore / aft (on the deck, + forward)" (`_fin_gen.js` buildFin2's anchor, `_cage_fin.js`, the part tree); absent = 0, every saved fin to the bit (GATE FIN, GATE PARTS pass) |
| the drawn windows' corner radii: R1 / R2 ("fwd top", "aft top") round the window's BOTTOM corners as measured (and as the user saw), R3 / R4 the top | OPEN: flagged; the PC-6 uses R3 / R4 for its rounded tops |
| the stab's height `stY` stops at 0.8: the PC-6's sits 7.6 cm higher | OPEN |
| the dorsal: `finRootFwd` reaches 1.5 m ahead of the fin's LE; the PC-6's starts 1.9 m ahead | OPEN |

## ROUND 3 (11 Nov, night): the square cabin and the nose

The user: "you have a blind spot ... on the front view ... the cabin is actually totally squared, and yours is a
narrower roof ... It's a square so that you can load square boxes in it", and asked for the nose in good definition
("there seems to be a complex assembly there"). What the table looks for now, on every plane:

| the user saw | the check now | where |
|---|---|---|
| a narrow, pitched roof the table never noticed: it read the front view's outline only as an extent | **front-view lines**: the cabin's walls traced on the front view (`ref.lines` `front.wall`, upper and lower wall) and scored like every other line; where the tracer veers off at a strut, the points are set by hand on the sheet | `refs/pc6.json`, `lineRows` |
| "a complex assembly" at the nose: a round cowl in a square cabin front left an open ring with the frames inside showing | **the inside shows**: the inside faces (`dt_build` part `inside`: bulkheads, the firewall, tubes, the dash, the seats...) kept in the raster as their own part, and any of them seen from outside in any view is reported with its area and place (`table.js check`), penalised in `fit` (`--noinside` to drop) and failed by GATE DRAFTING | `dt_core.insideShows` |
| | **the fitter walks the garage's steps**: it rounded its result to each row's step AFTER the search, and one roof fit ended on 89.5 deg, written as 90, which folded the roof (a value never scored); every trial is now on the row's step | `table.js fit` |

### Garage lessons this round (REF_MATCH section 7)

- **A square cabin**: the cabin rows (`halfW`, `roofHalfW`, every frame's top / waist / bottom widths) at one width,
  `topAngRoof` ~88, `topAngCeil` ~70, and `topRound` 0.05 - **`topRound` 0 is not a sharp corner but the PITCHED
  roof mode**.
- **A cowl on a square fuselage**: `fitNose` 1 (fitted) rounds the section and leaves a ring at the firewall;
  `fitNose` 2 (sealed: the size from the body, the section the cowl's own) with `cw_sqAftTop` / `cw_sqAftBot` ~0.9
  closes it.
- **A square cowl's split line**: in its default mode (`cw_partLevel` 0) the groove is a width in the section's own
  parameter, which on a boxy section opens to centimetres near the waist - a dark wedge along the side (the inside
  check does not see it: it is the strip, not the inside). `cw_partLevel` 1 (level, a fixed width in metres) is the
  garage's own answer.
- **The spinner** of a turbine card is small (the Caravan's 0.20 m): sized from the drawing (the PC-6's 0.40 m across,
  0.45 m long), its base sunk into the nose bowl by the same length (`cw_noseOff`), so the spinner tip - the table's
  datum - and every station stay put.
- **Squaring the roof moves the windscreen's side outline** (3 deg steeper here): `wsRun` and `noseLen` moved
  together (+0.08 / -0.08 m) bring it back without moving the wing, the gear or the tail.

The PC-6 after round 3: 122 / 175 (floor raised to 120), no fold, the inside never shows, the walls within 5 mm.
Still open: the chin intake, the cockpit door window, the tail wheel's station, the engine (-114A, not -27) and the
empty mass, the static margin.

## ROUND 4 (11 Nov, late): the turbine inside its cowl; the windows' flank bug fixed in the garage

- **The turbine poked out of its cowl** (the user: "the turbine is longer than the cowl"): the Caravan card's PT6 stood
  4.85 case radii (0.98 m) off the firewall, its reduction gearbox ahead of the nose bowl. The propeller rides the
  engine's flange plus `cw_noseOff` (the shaft), so the fix moves nothing the drawing fixed: `eng_mountGap` 4.85 ->
  3.35 (the turbine 0.30 m aft; one unit = the case radius, 0.203 m) and `cw_noseOff` -0.24 -> +0.065 (the shaft
  0.30 m longer). The spinner tip, the cowl front and every station stay put. Lesson: **moving an engine fore / aft
  without moving its propeller is the stand-off and the shaft moved together.**
- **A clean, straight nose** (the user: "just something straight", no chin): the nose ring's bottom stood proud of the
  bowl - `cw_keelSweep` 0 and `cw_lidRBot` 0.15 take it away; the bowl squared to the barrel (`cw_lidSqTop` /
  `cw_lidSqBot` 0.8, `cw_lidShoulder` 0.9, `cw_lidRound` 0.6).
- **The windows' "top" radii rounded the bottom**: not a label but a garage bug - `_knife_gen.js` knifeCut cut a window
  that is not symmetric top to bottom upside down on the starboard flank only. Fixed on its own branch for A0
  (`claude/fit-procedure-garage-windows`, with rows 4-6 of drawn windows), merged here; the PC-6's radii now sit on
  their own labels (R1 / R2 the tops).
- **A sliver is not a window**: `dt_core.windows` leaves out glazed patches under 6 cm; the cockpit window had been
  paired with a 3 cm strip. The PC-6 reads 119 / 175 (its two cockpit-edge passes were that pairing's luck); the floor
  follows.

## ROUND 5 (11 Nov, night): the user's look over the drawing - wing, windscreen, door, sill, a straight tail

The user, on the renders (their word over the drawing where the two differ):

| asked | done | rows |
|---|---|---|
| "the wing needs to go down, without touching the cabin height; the centre section top only, so the cabin fits below it" | the wing 0.13 m down (its lower skin now 0.13 m under the roof), the centre section `open` (the upper skin alone, the Cub's); the windscreen frame's top brought down to the roof (it had been lifted to 1.24 m, into the old wing) | `wgDy` 0.08 -> -0.05, `wgCentre` 2, `frWinTopY` 1.155 -> 0.95 |
| "the run of the windshield is longer, so the A pillar is about 45 degrees in side view" | 61.5 -> 44.9 deg; the nose shorter by the same so no station moves | `wsRun` 0.75 -> 0.99, `noseLen` 0.97 -> 0.73 |
| "the door is much thinner, so it does not intersect with the back window" | the pilot door is the quarter bay PLUS the pilot bay; 0.92 m -> 0.77 m, its aft edge 3.995 (the window at 4.06); the pilot bay below the slider's old 0.30 (garage gap -> `claude/fit-procedure-garage-windows` dc87d793, A0 told), the length given to the pax bays so the tail stays | `pilotLen` 0.10, `paxLen` 1.0767 |
| "decrease the sill, so it dips below the waistline" | the pilot's glass carried down past the waistband (the drawing's cockpit door window) | `winSillPilot` 0.14 |
| "the fin has an ugly little wave at the top" | the template's LE SHOULDER sat 0.35 forward of the tip and 0.10 ABOVE it (the earlier fit's way of standing the LE upright): the shoulder back on its template offsets, the top pair's bulge 0, the rudder's TE bulges 0; the tip and the LE refitted (`finTipZ` 0.44) and both top corners raised together (the top had hung on the hump) | `finShoulderZ/Y` 0.035 / 0.0205, `finTopY` 0, `finTE*` 0, `finTipY` = `finAftY` -0.29 |
| "same for the stabs from top view, and the elevators; full straight" | the same shoulder hump at the tips, and -3 deg of sweep bending the hinge line: shoulder on template, sweep 0, the LE / tips refitted on the drawing's straight edges | `stShoulderZ` 0.075, `stSweep` 0, `stLEZ` -0.355, `stTipZ` 0.335, `stChordTip` 0.99 |
| "do some 3/4 views" | quickshot gained `qr` (behind, above) and `qp` (ahead, port, above) | `tools/quickshot.js` |

Lessons for the table: **a corner the fitter moves to satisfy a line can make a bump the line does not see** (the fin's
shoulder stood the LE upright and humped the top): a straight surface is fitted with its shoulder ON the template and
the line rows scored; and the table's lines are the drawing's, but **the user's eye wins where they differ** - GATE
DRAFTING now holds the user's 45 deg A-pillar instead of the drawing's windscreen line, and its floor follows (118).

## ROUND 6 (12 Nov): the base geometry to the drawing's own lines; the chin scoop; the doors

| the user | done | rows |
|---|---|---|
| "fore of this [the cabin's end], everything at the bottom is straight and horizontal ... aft straight, at an angle ... no break, no curving of the boom, no annular thing" | the pod ring off, the taper section off (the boom longer by its length, the tail held); every frame's bottom set to the drawing's flat line (-0.484 m) - each frame moves its own stretch about 1:1, measured, then set; the boom's root bottom on the straight line to the tail | `boomMidOn` 0, `taperOn` 0, `fr*BotY`, `aftKeelY`, `tailKeelY`, `frPaxTopY` / `aftRoofY` / `tailRoofY` |
| "3 pax sections, like I drew them ... exactly from and to where I pointed" | the drawing's own pillar lines read off the sheet (column darkness: 3.911, 4.82, 5.58, 6.207); the bays are counted from the AFT one; the cabin 7 cm forward of the nose (the cockpit bay already at 0.02) with the wing, the mains, the tail and the drawn windows held | `paxLen` / `paxLen2` / `paxLen3` (garage: per-bay lengths), `noseLen`, `wgDx`, `s1Z`, `boomLen`, `paxWinZ` / `win3Z` |
| "your round window is placed too much aft" | the reference's own marks were 0.17 m aft of the circle (re-read off the sheet: 5.761-6.071); the window put on it | `refs/pc6.json` `window.round`, `win2Z` |
| "an ugly break between the pax section and the boom ... 'Match to cabin size'" | garage: `boomMatch` - with no taper, the boom root is the cabin's aft frame itself | `boomMatch` 1 |
| "the waistline shows in the boom ... top, waist and bottom widths exactly the same" | the cabin's three widths equal (0.77), the tail section's too | `frTailTopW` = `tailHalfW` = `frTailBotW` 0.204 |
| the chin scoop "very square and large, runs all along the cowl ... follow the cowl's taper seen from below" | garage: `scoopHold` (the full section held along the length) and `scoopWFit` (the half-width a share of the cowl's own); the scoop straight and level (`scoopFollow` 0, `scoopRake` 0) at the fuselage's bottom (`scoopDrop` 0.9) | `cw_scoop*` |
| "the bottom of the door further up, 20 cm, the blueprint's line" | the door no longer to the floor; the floor line lowered so its bottom is at -0.27 (20 cm above the keel) | `doorDeep` 0, `floorY` -0.97 |
| "pax doors only for the 2 first sections" | garage: `doorPaxFront` (doors on the N bays nearest the cockpit) | `doorPax` 1, `doorPaxFront` 2 |
| "the anchor point of the strut on the wing further aft; control both ends" | they exist: the foot on a picked pillar (`pilSnap`, `wgStrutPil`) and in/out (`wgStrutX`); the wing fittings fore/aft (`wgStrutZ`), clamped by the wing's structural band (the rear fitting not behind the aileron hinge) - at -0.2 it is at the band's limit and on the drawing's strut | `pilSnap` 1, `wgStrutPil` 2, `wgStrutZ` -0.2 |

Gaps still open: the main gear's shock strut up the fuselage side (no leg kind draws it); a bubble for the cabin's own
glazing band (bubbles are the drawn windows'); the tail wheel's station. The PC-6: 121 / 175, no fold, no inside showing.

## ROUND 7 (12 Nov): the chin scoop's taper and station, the PT6 stacks, the Cub-style main gear

| the user | done | rows |
|---|---|---|
| the chin scoop "would need a taper ... more options ... goes a little too far forward" | garage: `scoopTaperH` / `scoopTaperW`, the aft end's height / width as a share of the mouth's (1 / absent: none); the mouth back to the drawing's (0.88 m behind the spinner tip): the scoop ends at the firewall (`scoopZ` 1) and is shorter by the difference | `cw_scoopLen` 1.756, `cw_scoopZ` 1, `cw_scoopTaperH` 0.85 |
| "these pipes going out of the turboprop ... stick a bit more ... flat at the end ... an option in the engine generator" | the PT6's stacks were hard-coded: five installation rows (_eng_page.js turbine group; _cage_eng.js INSTALL_ROWS, never the maker's): reach out, run aft, thickness, outlet drop, flattened outlet (the tube sweep's section an ellipse over the last third); 1 / 1 / 1 / 0 / 0 draw them bit for bit as before | `eng_stackOut` 2.2, `eng_stackLen` 1.4, `eng_stackR` 1.5, `eng_stackDrop` 0.6, `eng_stackFlat` 0.55 |
| the gear "like the Cub ... two leg supports ... a little triangle, and on top the shock ... anchored much further up, almost below the windshield" | it was the OLEO leg (`s1Leg` 2) - whose shock rows do nothing; the LINK leg (1) with the V (`linkVee`), the shocks on their own side (`linkX` 0 - the Cub's crossed X off), the shock's top fitting at 125 deg round the section from the keel (up the flank, under the wing); the slider to 170 (garage, a range); the wheel back on its mark through the axle's offset | `s1Leg` 1, `s1_linkVee` 1, `s1_linkX` 0, `s1_shockKind` 0, `s1_shockAng` 125, `s1_shockZ` 0.1, `s1AxZ` -0.19 |

Lesson: **a row that moves nothing is often the row of another mode** (the shock rows belong to the link leg, not the
oleo): read the mode first (`s1Leg`), then the rows. The PC-6: 123 / 175.

### The garage branch and A0's trains (12 Nov)

Garage changes the table needs go on their own branch, `claude/fit-procedure-garage-windows`, for A0 (the coordinator)
to train in; the drafting branch merges it. A0's rules for it (12 Nov): L39a takes the branch as it stands at Thu 12 Nov
11:30; L39b (Thu 19:00) is the last feature train before the perf round - push nothing to it after Thu 17:30; later
garage work waits for the week of 16 Nov, on a NEW branch. Keep it rebased on master (a fast merge), LF line endings
only. L38c already took it at dc87d793 (rebased since: 31bd4c47).

## ROUND 8 (12 Nov): the PC-6's own cockpit window, drawn

The user: "the option of having drawn window for the pilot window is not possible, right? ... make it a full panel
where the window part is actually just a panel and we cut through". It was not: the cockpit's side glass is the pilot
bay's glazed band. Garage (`claude/fit-procedure-garage-windows` fc4bb9ed): `winPilotPanel` turns that band into skin
before the knife (the passengers' band already turns when a drawn window exists), and every drawn-window row gained
a FIFTH corner (`Q5On`, `Q5Z`, `Q5Y`, radius `R5`) between the fwd-bottom and fwd-top ones. The PC-6's window read off
the sheet's overlay (the first try traced the sliding vent inside it - check the drawing's OUTER line): a vertical
front, the top along the A-pillar, a big arc from the aft-top corner down to the bottom (`win4R3` 0.45), on row 4, cut
through the door. The PC-6: 125 / 175.

## ROUND 9 (12 Nov): the firewall joint, exact

The user: "you're really trying to have something which is round and too small fit into the cowl ... the firewall
would need to fit perfectly with the cowl". Measured as half-widths at heights, the cowl's aft section against the
body's 5 cm aft of it (a new instrument, worth keeping: a radial gap hides WHICH corner is off): the cowl a box
(0.57 m), the body a rounded octagon - 0.17-0.33 at the bottom, 0.20-0.44 at the top. Three causes:
- the nose ring's KEEL point stood 0.21 inboard of its floor point (a bottom chamfer no row reached) -> garage
  `noseKeelSq` (98d5e781), 1;
- the deck and keel lines unsharpened -> `crSillNose` 3, `crKeel` 3 (the existing creases);
- the cowl's aft section a superellipse 0.9 -> `cw_sqAftTop` / `cw_sqAftBot` 1.
`frNoseTopW` / `frNoseBotW` were NOT the answer: on the nose frame they scale the face (and the sealed cowl with it).
The crown stays (0.16): at 0 the windscreen base folds. Result: the two sections within 1 cm on every side; 125 / 175.
The chin scoop's width 0.95 of the cowl's (it read narrow at its aft end at 0.8).

## ROUND 10 (12 Nov): the window retraced, a piston shock, the cabin dead square, the stacks split

- The cockpit window had traced the DOOR's outline (the drawing has both). The user traced the glass in blue; the
  five corners now follow it, the front-top edge parallel to the A-pillar (h = 0.565 + (a - 3.218), 0.11 inboard).
  Lesson: on a drawing with a door and a window in the same bay, ask which line is the glass before tracing.
- The front view showed the roof and the passenger bays narrower than the cabin: `frPax*W` were 0.77 against 0.85
  (the boom, matched to the aft bay, followed), and `topRound` 0.05 rounded the roof's edges. Now 0.85 everywhere
  and `topRound` 0.02 - at 0 the skin folds at the windscreen top (3.62 m aft, 1.07 up). 134 / 175.
  The half-widths-at-heights instrument (round 9) read the roof too: run it over the cabin and bays, not just the joint.
- Garage (44ceb38e, for A0): the link leg's `shockKind` 3, a piston (the Wilga strut's shapes, an oleo in the
  physics), and the engine's `stackSplit` (one stack mirrored under the can). The PC-6: piston, `s1_shockAng` 118
  (the tops 7 cm lower), `eng_stackSplit` 1 with `eng_stackDrop` -0.4 (the right one rises, the left one dips).

## ROUND 11 (12 Nov): the stacks settled; a livery; does it fly

- Stacks: the split one mirrors about its OWN root (garage 910398e7, both stem from the same point); the PC-6 at
  `eng_stackDrop` -0.2, `eng_stackLen` 1.15.
- THE LIVERY ("Gipfelstürmer", HB-FDY), the existing livery system only; its author script is
  `tools/drafting/refs/pc6_livery.py` (python3 pc6_livery.py <in> <out>): turquoise body and wing, a mango swoosh with a
  fat cream keyline (two stacked sweeps, 8 cm apart), a turquoise streak 28 cm under it and parallel (a sweep with its
  fill cleared on a 4.4 m page so its own line is 7 cm), a star trail, the name on the cowl, the slogan, the Swiss flag
  on a turquoise fin with an orange rudder, orange stab / elevators / ailerons, the wing registration.
  LESSONS for any livery (worth a REF_MATCH / livery note):
  * the side box (Mode 1) frame is the CRAFT's: calibrate it once with text markers (+A at L -4 ...) and a profile still;
    on the PC-6: spinner L -5.31, firewall -3.15, tail end 4.59; window sills C -0.05, belly -0.83, roof 0.65.
  * the sweep's bezier is NOT flat at the front - compute the line (curve.py in the round's scratch: the cubic
    (0,y0) (0.46,y0) (0.60,y1) (1,y1) solved for x) before placing anything between two sweeps.
  * the sweep's line is 1.6 % of the layer's height: a fat keyline is two stacked sweeps; a parallel streak is the same
    curve on a taller page (q*H kept) with Clr 1.
  * a text piece is 24 characters at most ("land shorter" became "land short" - kept, it is the STOL's word).
  * a section tint and the same colour in a decal do not render alike (the tint reads redder): match by eye.
  * plane_shot's hero portraits level the model by turning it, and the side-box paint does not follow: the paint slides.
    Judge a livery on `profile`, `orbit:` and `close:` views only (the camera moves, the model does not).
- DOES IT FLY - SUPERSEDED BY ROUND 12 (the first comparison used web figures, not the locked reference).

## ROUND 12 (12 Nov): the comparison against the LOCKED reference, done rigorously

The user: "at the beginning of this session, we spent a few messages just gathering really good reference data for the
PC6 ... be cautious and be rigorous". Round 11 compared against a web search (an empty mass of 1270, a 197 m ground roll,
232 km/h read as a top speed) - none of which is in `refs/pc6.json`. RULE: the reference block is the only truth a
comparison may use; a figure it does not state is not compared (printed "-"), never filled from elsewhere.
- perf_study's `pc6` row now READS refs/pc6.json (no retyped number). Null where the block is silent: no sea-level
  level speed (232 km/h is max cruise at an unstated altitude; VNE 280 is the hard check), no ground roll (only the
  distances over 15 m: TO 440, LDG 315, STOL, mass unknown); `empty` = the factsheet's basic operating 1250 kg.
- Two geometry reds the table had and round 11 did not report: the chord 1.922 vs the TCDS 1.900 (fixed: wgChord 1.91,
  measures 1.906) and the section - the TCDS says NACA 64-514, the build flew a 2412; the garage has the 4-digit family
  only, so the nearest: CLi 0.5 on the a=1.0 mean line = 2.8 % camber, 14 % thick -> NACA 3414 (an approximation,
  said as one). Score 135 / 175.
- Static height measured the TCDS way (tail down, the ground line under the wheels, the propeller excluded): 3.10 vs
  3.20 m (-3 %). perf_study's "height" is the flight model's node cloud in the body frame - a different measure.
- THE ENGINE: the registry has no PT6A-27 (550 shp); the join flies the PT6A-114A (675 hp, 2.69 m propeller). A scratch
  row (the -114A scaled to 410 kW, 149 kg, 2.54 m, T0 by (P*D)^(2/3)) is VALID FOR THE PROBES ONLY: any powerplant row
  added at runtime flies ZERO thrust in the flown circuit (an unchanged copy of the -114A under a new key does too; the
  stock key through the same --engine path flies) - a bench gap, so no flown 550 shp figure exists yet.
- Results (MTOW 2800, ISA SL; probe = the bench's sweeps, flown = the test pilot's circuit):
  empty 1293 / 1250 (+3 %; 1272 with the -27's 149 kg); S 30.3 / 30.15; Vs1 107 / 107 (0 %, both engines);
  ROC 7.9 probe, 8.0 flown (-114A) and 6.0 probe (550 shp) / 5.13 (+54 % / +17 %);
  TO over 15 m 314 (-114A) / 382 (550 shp) vs 440 STOL (-29 % / -13 %);
  top speed 292 (-114A) ABOVE VNE 280 - impossible for the real aeroplane; 271 (550 shp) under it;
  flown landing ROLL 382 m vs the reference's 315 m TOTAL over 15 m (STOL) - our ground roll alone is longer: a red
  (the pilot's landing is not a STOL technique; braking and approach speed to examine).
  Not measured by the bench: Vs0 (96 km/h, full flaps), the distances over 15 m on landing.
- Garage gaps (REF_MATCH section 7): a PT6A-27 registry row (550 shp, 149 kg, HC-B3TN-3D 2.54 m); a runtime-added
  powerplant flies no thrust (benches cannot try an engine); 6-series sections; the flown tail envelope (hSpan <= 4.5,
  vHeight <= 2.2 clamps the 5.13 m stab and the 2.51 m fin); the bench has no Vs0 and no landing-over-15 m.

## ROUND 14 (12 Nov): the colour fix, the PC-6's own engine, the bench's landing

The user: "do the color fix and create your engine and do all the other fixes that you have seen". On a new branch for
A0, `claude/fit-procedure-fixes` (off the garage branch's tip; the 11:30 train keeps the garage branch alone):
- THE COLOUR: r186's MANAGED Color(hex) already decodes sRGB; aeroskin.js aeroLinear decoded again (every section tint
  twice: the PC-6's rudder redder than its decal-painted fuselage, measured (242,71,23) against (237,155,56) for one
  hex). Fixed there and at the four other sites of the r128 pattern (freight_load, freight_strap, editor's pin,
  render_world's C): convert only when management is OFF. GATE SKINMAT holds it on the real vendor build, both modes
  (negative-verified: the old code fails 'decodes TWICE').
- THE ENGINE: `pt6a27_hartzell3`, off refs/pc6.json - 550 shp (TCDS), 680 thermodynamic (flatK 1.236), 149 kg, the
  HC-B3TN-3D 2.54 m (genPropSynth alu/standard: T0 6432 N), 2 200 rpm, P&WC's 2026 flat rate ($372-450k -> 410k);
  the garage preset 'P&W PT6A-27' at saved index 46 (after the custom engine: no index moves), its can FITTED to the
  rating (0.3592 m -> 410.1 kW at 1.236, ruling 2). On the PC-6 the smaller engine moves the spinner 11 cm aft and
  deforms the fitted nose: `eng_mountGap` 3.35 -> 3.96 keeps the propeller-to-firewall distance - 135 / 175 again,
  every measure within 2 mm.
- FLOWN on the -27 (engine-matched now): the pilot's circuit completes; Vs1 107 / 107, Vs0 93 / 96 (-3 %), climb 6.0
  probe / 6.1 flown vs 5.13 (+17-19 %), TO over 15 m 382 / 440 (-13 %), Vmax 271 under VNE 280.
- THE LANDING, diagnosed (a second-by-second log): the default test pilot flies a NORMAL approach on the bench's long
  runway - 1.20 Vs0, 75 % flap, a 3.4 deg path, then 9 s rolling with no brake and the brakes capped at 30 %: roll
  379 m, 657 m over 15 m. The short-field technique (perf_study --field=short: the expert with technique.field 'short')
  brakes fully from the touch: roll 175 m, 434 m over 15 m vs 315 (+38 %) - the rest is the approach ANGLE (3.4 deg
  where a STOL approach is ~6: 15 m / tan 6 = 143 m + 175 = 318). The aeroplane's stall and roll are right; what is
  left is the pilot's approach - not changed today (it moves every card's gates).
- The bench (perf_study) gained: Vs0 (the shakedown's VsFlap at the sheet's mass), the landing over 15 m (the flown
  path from 15 m over the touchdown to the stop), --field=short, and the line 'Vmax ... ABOVE/under VNE'.

### Round 14, afterwards (12 Nov): the agents' fixes and the delivery
- A runtime-added registry row flew ZERO thrust (the bench could not try an engine): GEN_ENG_CG had no entry for its key,
  so the frame hung the engine on the front mount nodes - the CG 5 cm forward, the PC-6's propeller struck the ground in
  the settle and seized. genEngineRowKey: a row the per-key tables do not know reads its twin's entry, or a CG estimated
  from the measured rows (all 44 existing rows bit-identical).
- PC6-TAIL: the flown tail envelope 1.5-6.0 m / 0.6-3.0 m (was 4.5 / 2.2 - sanity bounds, nothing in the physics needs
  them; 159 of 160 builds bit-identical, the twinBush archetype's derived fin 2.2 -> 2.35, its circuit flown).
- plane_shot's portraits set the craft frame of the root they draw: side / plan-box liveries no longer slide in hero
  stills (a rig bug only - the game sets the frame every frame).
- A0 dropped the garage branch from L39a: the six PT6 stack keys sat in every default dict (STOL's MOVED keys, PROCURE's
  applyEngPreset dicts). Now LATENT (ENG_PAGE.LATENT, absent at default; ENGID asserts it). Re-pushed e964d3bc for L39b.
- DELIVERY on claude/fit-procedure-fixes: the drafting table (drafting.html, tools/drafting, this file), the PC-6 on its
  PT6A-27 (catalogue 46, eng_mountGap 3.96: 135 / 175), the bench's pc6 row; the welcome menu's 'New reference plane'.

## ROUND 15 (12 Nov): take-off and landing are judged at +-10 %; the strip-decides pilot on its own ref

The user: "for all planes that have an ambition of STOL, they will try to push the official figures ... quite aggressive
pilots", then: "the pilot should be able to decide what technique to use, at least for the expert and the STOL ...
based on the length of the runway that they anticipate ... otherwise it's going to be again an option that we're going
to forget". A first cut (a declared `wgStolFly` row) was dropped for exactly that reason.
- THE STRIP DECIDES (its own ref, claude/fit-procedure-strip-decides, NOT in this one): a landing the pilot plans
  short-field (under 450 m or under 1.6 x the sheet's landing run - the existing test) is flown with the WHOLE STOL-PILOT
  technique (aim 10 m in, gsStol, the power-on flare, the stick's whole travel, the brakes at once) by a STOL-qualified
  pilot (the expert, the bush pilot), devices or none. A0 held it from L40a: it moves EVERY canon plane's short-strip
  landings (East Point 150 m, tw_ski 245 m ...), and validated planes do not move without numbers. It rides L40b/L40c
  only with old-vs-new on the canon (PILOT, STOL, ACCEPT, PROFILE, PILOTACT, TOUR) and go-around / divert counts not
  worse; else the backlog. The user's intent stands; the evidence is what is owed.
- The PC-6 on a strip it plans short (perf_study --field=short), the expert: WITHOUT the strip rule (this ref) 452 m
  over 15 m against the factsheet's 315 (+44 %), roll 181 m; WITH it 334 m (+6 %: a match), roll 124 m, 6 deg, the
  brakes from the touch (-4.2 m/s2). The PC-6's STOL comes from its wing and flaps, not from devices, so on master's
  rule its pilot never flies STOL.
- perf_study: a take-off or landing distance within +-10 % of the sheet is marked a match (the tick) and leaves the
  ranked discrepancies (DIST_TOL) - a REPORT on all cards, never a gate tolerance; GATE STOL's published-figures bench
  already reads its sheets at +-10 %.
- THE TOOL FOR EVERY SESSION: CLAUDE.md now points at this file; tools/drafting/KICKOFF.md is the message to paste with
  a new plane's blueprint; GATE DRAFTING (tools/drafting/dt_check.js, 4 s) joins the core battery.

## ROUND 16 (13 Nov): the PC-6 on Wipline 6100 amphibians; three liveries

The user: "a bigger task. Let's do the Pilatus on floats ... mounted on Wipaire floats ... the Wipline 6100", with the
float figures (length 7.49 / 7.75 m amphibian, hull 0.86 x 0.99 m, displacement 2,503 kg amphibian / 2,569 kg seaplane
EACH, maximum flotation 2,781 / 2,854 kg for the pair, FAR 23.751), a three-view (N908PL, 500 px) and photographs.
- THE REFERENCE: refs/pc6_floats.json - the land PC-6's airframe figures, the 6100's own (src wipaire-6100), the
  sheet's side view scaled by the length (10.90 m = 456 px; the x3 upscale is the working sheet). The sheet places the
  floats, Wipaire sizes them: its hull reads 6.9 m against 7.49 (-8 %), its depth 0.77 against the row's 0.78.
- THE CARD: builds/candidates/pc6_floats_2026-11-13.json, the land card + `gearFloats`, the catalogue's 6100 row
  (`fltPreset` 9, the rows applied as the starter does), `fltAmph` 1 (Wipline), keel 1.75 m below the belly, the step
  +0.25 m off the 12-deg rule (the drawn step: the rule's own station moves aft 0.28 m with the deeper keel), the front
  strut upright over its deck fitting (`fltFrontRing` 1), the sheet's ventral lobe (`finVentral*`).
- THE ANGLE (the user, three steps: "the plane is tilted ... 2 degrees ... anchored from your nose point", "+1/2", "+1/2
  again, and use that same angular value as the angle between the floats and the plane fuselage"): 3.0 deg. The sheet
  is registered turned 3.0 deg about the spinner tip, and `fltInc` 3.0 - POSITIVE is the bow DOWN against the airframe
  (the sign was found by trying both). With it the fin, the tail cone, the ventral, the deck and the keel all sit on
  the drawing.
- THE TABLE LEARNED TWO THINGS: (1) it loaded no hydro core, so the float layer saw no Wipline catalogue and drew
  NOTHING, silently - dt_manifest now loads src/core/32_hydro.js, and GATE DRAFTING asserts a float card draws its
  floats (negative-verified: 0 triangles without it); (2) a view turned only by quarter turns (rotM rounded) - any angle
  now, a quarter turn still exact, GATE DRAFTING asserts a 3-deg turn.
- WHAT THE FIT FOUND IN THE GAME (reported to A0, not changed here): 32_hydro calibrates each Wipline hull's volume to
  the catalogue's `flot`, but `flot` = disp / 0.9 on every row - Wipaire's maximum flotation for the PAIR (FAR 23.751),
  not one hull: every Wipline floats on ~11 % too much volume (the 6100: 2.854 m3 each against 2.569). The amphibian's
  gear weight (Wipaire +190 kg on the 6100) does not appear in the joined spec (the card weighs +306 kg over the land
  one: the seaplane installation).
- GARAGE GAPS (REF_MATCH section 7): the front strut's station; no Brazil flag.
- THE LIVERIES (the livery kit only; the tints authored under the colour fix, claude/fit-procedure-colour):
  the floats card wears the photographs' yellow (green-over-blue cheat lines, a green tailplane, the script on the
  cowl; tools/drafting/refs/pc6_livery_floats_yellow.py); two red-and-white land liveries ride as cards of their own
  (builds/candidates/pc6_livery_alpengluehn / _nordwind - since 18 Nov the PC-6 cards' own liveries "Alpengluehn" and
  "Nordwind" in the livery manager, the two card files retired; tools/drafting/refs/pc6_liveries_redwhite.py): a Swiss alpine
  sweep with a flash, a cross trail and the flag, and a German jump ship with twin cheat lines and red tips. A
  side-projected text set high on a cowl smears over its top (seen from above): keep a cowl's lettering on the flat
  flank.
- THE USER'S CORRECTIONS, same day: (1) "check the spacing between the floats, that's where you make a big mistake ...
  do a projection": the sheet's PLAN view registered at 135 deg (the any-angle turn) - the drawn floats sit under ours
  at `fltTrack` 1.40 (the garage's 0.80 gave a 1.6 m stance); the cramped stance had also BENT the forward fuselage on
  the water take-off (1516 members yielded at 19 m/s on the step; at 1.40, none). (2) The tail end 5 cm wide
  (`frTailTopW` / `tailHalfW` / `frTailBotW` 0.0336: 0.050 m measured). (3) "reinforcements on the floats struts ...
  doubling as a ladder": `fltLadder` (new row, 0-3 rails a side, front strut to rear strut; drawn, not flown). (4) The
  struts drawn on the sheet by the user (marks float.frontStrut / vApex / vRoots / rails): an upright front strut
  further forward and a V to ONE aft fitting, the rails tying them; measured with the 3-deg registration: the step at
  4.59 m (ours was 4.93: `fltZ` 0.59), the V apex 4.98 (`fltSpreadAft` 0.24), the front fitting 3.36 (`fltRigFwd` 0.50,
  new row: the drawing, gear.floats.rigFwd and 61_gen_frame's station together). The main wheel then sits on the
  drawn main wheel. LESSON: re-measure a station after a turn of the sheet - the 3 deg moved the drawn step 0.34 m in
  our frame, and an earlier "aligned by eye" was off by that much.

## Two sheet scales and the tricycle reader (FIT-PROCEDURE 6e89f590a, 13 Nov; taken without the Skymaster)

- A view's optional **`ky`**: the sheet's vertical pixels per metre (absent = `k`). A scanned sheet is often stretched
  one way (the 337's by 2.9 %). `toPx` / `fromPx` apply `k` across the sheet and `ky` down it, after the view's turn.
  Every renderer that maps sheet pixels goes through `toPx` / `fromPx`, never `V.k` alone.
- **The tricycle reader** in `measure()`: the mains are the gear off the centreline; the wheel on it is a tail wheel
  when it is aft of the mains, a nose wheel when ahead. The KM table gains `nosewheel.a` / `nosewheel.bottom` (marks
  `nosewheel`, `nosewheel.bottom`).
- GATE DRAFTING checks both: `ky` round-trips every turn and mirror, and the KM table carries both third-wheel rows.

## The free tilt (15 Nov, A0 for FLAGSHIP's Cessna fit)

Real brochure sheets are drawn tilted (the 172's side view is 4.8 deg off, along its 26'11" line). A view's `rot` is
now any angle in degrees: its nearest quarter turn is applied exactly, as before, and the rest tilts the view about its
pivot, clockwise on the sheet like `rot`.
- `rotAt` absent: the pivot is the view's origin (ox, oy).
- `rotAt: [px, py]`: a sheet pixel.
- `rotAt: { mark: 'wheel', at: [px, py] }`: a named mark. `DT_CORE.setTilt(ref, view, deg, mark)` sets the angle about the
  mark, copies its pixel into `at` (so the page's worker maps the view from the view alone) and re-places the untilted
  origin so the mark keeps its metres. With a pivot off the origin, (ox, oy) is the origin's place BEFORE the tilt;
  `DT_CORE.placeOrigin(V, px, py)` (the page's "place the origin") turns the click back.
- The tilt acts in the drawing's own metres, inside the sheet's two scales: p = P + K Rf K^-1 (p0 - P), K = diag(k, ky).

It lives inside `toPx` / `fromPx`, so the table, `quickshot.js --sheet` and the in-game page all honour it. GATE DRAFTING:
every pivot form round-trips with a mirror and two scales, a view's X axis runs at the angle on the sheet, `setTilt`
keeps its mark, and the PC-6's sheet turned 4.8 deg (its side marks and lines turned with it) scores what the level
sheet scores (136 / 175 both).

## One projector: quickshot --sheet (QUICKSHOT-ONE, 15 Nov)

A0's call on the user's "Unify it, not 3 modes ... Decide for the outline projection tool": one renderer (quickshot's,
the garage's own layers) and one projection (this table's sheet logic). `quickshot.js <plane.json> <prefix> --sheet
<img>` draws each view's drawing scaled by `dt_core.toPx`, quickshot's render over it, the red veil (our parts outside
the drawing's lines), the parts' outline, the marks, the score table and the dimensions diff, stacked in one PNG
(`tools/drafting/dt_sheet.js`). `table.js check --png` and `compare --png` call it (`--parts`, at the table's level), so
`--png` now writes `<prefix>_sheet.png` instead of three files. Quickshot measures its own scene with the table's rules
(`dt_build.collect`, split out of `build`). GATE QSPARITY: at level 0 the frame and every key measurement agree (the
largest gap strut.at, 12 mm: the table's cut core and context against the garage's; the layers it leaves out are not
the cause) and the score is the same 136 / 175; at the garage's level 2 the PC-6 scores 122, and the load door's
clamps move no row on it.

## ONE REFERENCE: the build carries it, the garage draws through it (REF-WIZARD, WS-101, 28 Nov)

The user (28 Nov): "Blueprints loaded from new plane from ref, or loaded via the reference section should be the same
thing. The reference section on the part list should also hold the reference numbers, editable", and "we'll need the
ability to switch to blueprint view, straight from the garage, as it is often simpler matching the outline than the full
plane". Ready `claude/ready/ref-wizard-1`:

- **The `ref` block rides the build** (garage.js envelope, beside the spec like the plaque and the liveries; absent when
  none: a build without one writes the bytes it always wrote). BUG FIXED: `unwrap` used to drop it, so a drafting
  table file (`builds/candidates/pc6_drafting_*.json`) lost its reference on its first garage save. GATE SAVE `REF:` rows.
- **`src/viewer/ref_block.js` (window.REF_BLOCK)** owns the current build's block: `get / set / edit / on`, the figures
  form (`FIGS`: the drafting keys - `geometry.span`, `specs.mtow`, `perf.Vs1` ...; a number, a range or words; an empty
  box is an absent figure, never a guess), the sheet store (ONE IndexedDB store by SHA-256, 'drafting-table' / 'sheets',
  shared with drafting.html; the images never leave the device), and the two converters below.
- **The desk writes the block.** blueprint.js's state (`ref.desk`) and the sheet's hash (`ref.image`) belong to the
  build; every desk save also writes `ref.views`, the table's projection of each desk view (`deskToViews`). A block
  with views and no desk (this table's) seeds the desk (`viewsToDesk`; the table's origin kept exactly as the view's
  `anchor`, a stretched sheet's `ky` as `kyR`). The conversion is FOUND numerically (every turn and mirror tried on
  three sheet points), not derived by hand: the desk turns about its crop's centre before its mirror, the table about
  its origin after. GATE REFBLOCK holds both ways at 1e-9 m. MIGRATION: the old one-per-device desk ('flydiy-blueprint'
  cfg / img) is adopted once into the working build when it has no blueprint; the old store is never deleted.
- **The origin of a desk view** (`deskAnchor`): the side view's nose at the middle of its extent's leading edge, the
  plan's on its centreline, the front view's hub at the side origin's height over the ground line. `bvX` / `bvY`
  (metres) nudge the drawing; the blueprint view's SNAP sets them from the build's own extent (nose, ground line or
  bottom, centreline).
- **The reference section's Figures** (parts list: Reference plane > Figures): the identity and the published numbers,
  editable, partial.
- **The blueprint view** (`src/viewer/bp_view.js`, the garage top bar's Blueprint button, the Blueprint section's
  pill): a flat layer over the 3D view - side / top / front - the sheet through `ref.views` under the build's parted
  OUTLINE (dt_build.collect over the editor's live scene, read in the mount's frame - its new `root` argument - then
  dt_core raster + edges), redrawn after every editor build; snap, arrows (1 cm, shift 10 cm), opacity, parts colours.
  dt_core.js and dt_build.js ride the game's editor list (build.js MANIFEST.editor; GATE DRAFTING's manifest rule
  knows them). First look (28 Nov, the Chinook build over the Chinook library sheet): after one snap the nose, the
  wing, the fin and the tail wheel lie on the drawing, and the main wheel's 5 cm is a real difference.
- Next (ref-wizard-2): the wizard (the form, the desk, the guided steps in this view, the build into the garage with
  its screenshots) and the plaque's comparison against the figures.

- **Instant both ways, a button on the top bar, the phone too** (the user 28 Nov: "swap the garage 3d view and the
  blueprint views without any loading or freeze, and a button should be available on the main interface. The
  functionality should also be available for mobile"): the swap is a layer shown or hidden over the 3D view, which
  keeps drawing underneath - nothing is built or read on it. The two costly things are JOBS a few milliseconds a frame
  (bp_view.js BUDGET: 6 ms while up, 3 ms behind the 3D view, the clock read every 64 triangles): the READ of the live aeroplane (`dt_build.collectJob`,
  the table's collect in resumable slices; `collect` runs it to the end) and the RASTER of its outline for the screen
  (`dt_core.raster` in slices of 64 triangles, `edges` in bands of 16 rows; both whole by default). The read starts 0.6 s
  after a build settles while the view is shut, when the build has a blueprint, so the first open is ready; a pan or a
  zoom moves the last outline until the next lands. GATE REFBLOCK holds the slices byte for byte against the whole.
  The button: the garage's top bar (editor.js QUICK `bpview`, beside Indicators), lit while the view is up. Touch: drag
  pans, two fingers zoom (pointer events, `touch-action: none`).

## LITTLE UI: the view replaces the 3D view, the guide is the sliders (REF-WIZARD 4, 29 Nov)

The user (29 Nov), on the first guide (a card over the view with its own form and buttons, ready-2 and ready-3, never
landed): "there's too much UI. In my mind, it's simply the blueprint view replacing the 3d view in most cases, and for
the new plane wizard, it should probably just present selected controls only, but using the normal slider interface.
Like a slider sub selection to help newbies."

- **The blueprint view** has only its three tabs (side / top / front) over it, and its message when there is nothing to
  draw. The top bar's Blueprint button is the swap both ways (Esc too); a double click or a double tap fits the view;
  a desk view never snapped nor nudged (no bvX / bvY) is snapped by itself the first time it shows. Its opacity, the
  shown view's drawing fore / aft and up / down (the desk's bvX / bvY) and a re-snap are rows of Reference plane >
  Blueprint ("blueprint view" fold). The outline is one colour; the part selected in the tree draws brighter (a map
  from the garage's parts to the table's part classes, bp_view.js HI_OF).
- **The guide** ("new from ref" on the shelf, `src/viewer/ref_wizard.js`) builds no controls: one line at the head of
  the properties column (the step, back / next, "all controls" to leave it) and, per step, what the column shows -
  1 start (the stand, or the garage's new-plane chooser), 2 Reference plane > Figures cut to the 9 quick figures
  (REF_BLOCK.only), 3 Reference plane > Blueprint, 4-6 the blueprint view on side / top / front with the column cut to
  that step's rows (ref_wizard.js ROWS; editor.js EDITOR_GUIDE, read by applyVis: inside the set a row shows even when
  it is an expert row, outside it nothing shows; the header, the view tabs and the design tiles step aside). The last
  step keeps the three views as matched (ref.shots) and presses the shelf's own Save. GATE REFBLOCK holds every row
  key to the part table and every quick figure to the form.
- The plaque's "against the reference" section (app.js, REF_BLOCK.compare) is unchanged from ready-2.
- tools/ref_wizard_rig.js walks it in a headed Chrome (desktop, `--mode phone`; `--base` takes the page before).

## Garage gaps (the log; moved here from REF_MATCH.md section 7 on 24 Dec 2026, word for word)

The rule for every card fitted on this table: every value is a garage row in the card; a shape the garage cannot make is a
GARAGE GAP, logged below and then built as a row ABSENT at its default, on its own garage branch. The 3D-reference fitting
tools that started this log (tools/ref_match/, REF_MATCH.md) were retired on 24 Dec 2026 (the user: "The method is now: do a
new plane, then import blueprints, and that's it") and are in archive/2026-12-24-retired/; the log goes on here.

### (REF_MATCH section 7) Garage gaps found (flag them; the garage gets the control)

| gap | status |
|---|---|
| the round body's front had no bottom roundness of its own | added: `aeroRound` ("front roundness (bottom)") |
| a gear leg could not root on the fuselage under a low plane | added: `s1Root` / `s2Root` ("legs root on") |
| the cross axle had no bracing | added: `s1_linkAxleX` ("cross-bracing wires (X)") |
| the boom's pinch could not differ in plan and in side view | added: `boomMidPinchW` ("pod pinch (plan)") |
| the wing envelope: the upper LE held 0.20 m ahead of the datum, the second plane's size and placement bound | opened (the user, 27 Oct) |
| selecting each wing on its own in the garage (the user, 27 Oct) | OPEN: a garage UI task |
| no tip rounded on its trailing corner only (the DH.82's, the PT-17's): the tip types round the leading corner or both | OPEN: the closest taken by measurement |
| a leg cannot root ahead of the body's face (the DH.82's front legs on the engine bearers) | OPEN |
| the DH.82's split axle hinges on a bracket under the belly centreline: ours is the split axle with its shock strut, or one straight bar | OPEN: the closest taken |
| an inverted in-line's induction is drawn on top of the crankcase only (the DH.82's bonnet has no room for it) | OPEN: an induction-side row on the engine page |
| the cowl's front section has no waist of its own (the DH.82's tombstone face, widest at the thrust line) | OPEN: a nose-ring waist row |
| the prop check's body test samples past the body's end ("through the body" on a deep bonnet) | OPEN: a check fix |
| a truly elliptic planform (the Spitfire's): the tip types only rounded the last metre | added: `wgPlan` / `w2Plan` ("planform": elliptic) and `wgPlanAxis` (the straight chord line, 0.10-0.50 of the chord) - the chord c0 sqrt(1 - (z/s)^2), area, MAC and xAC integrated |
| cooling radiators under the wing (the Spitfire's coolant and oil radiators) | added: the `radiators` part (`radMode` none / one / a pair, `radX` `radAt` `radLen` `radW` `radH` `radFlap` `radOilK`; section `radSkin`) |
| the propeller held on the engine's face: no shaft extension (a long nose, an extension shaft) | added: `cw_noseOff` ("shaft length (prop off the engine)", 0-1.5 m) |
| side ejector exhausts (the Merlin's) | added: exhaust style 4 "ejector stubs" (`eng_exStyle 4`, `eng_exPair` in pairs) |
| the split flap on the design tile | added |
| a liquid-cooled V-12's long stand-off from the firewall | `eng_mountGap` opened to 8 case radii |
| retractable gear (the Spitfire's outward-retracting legs) | OPEN |
| a wing-root fillet (the low wing's fairing into the body) | OPEN |
| a sliding hood on rails (a canopy that slides aft) | OPEN: the cabin's skylight + bubble glass is the closest |
| the supercharger casing and the long intake under the nose | OPEN |
| a waist row along the body (the line where a fighter's sides turn under) | OPEN |
| the induction's side (as for the DH.82, above) | OPEN |
| a twin's datum: no nose engine, the propellers on the nacelles (the DC-3) | added: `"datum": "nose"` (stations aft of the fuselage's nose tip) and `"level": "body"` (heights above its deepest section's centre), both sides; `refmatch.py --dump-ref` (the match frame, every role and marker, for slicing by hand) |
| a big wing's taper under 0.45 and a crank chord over 2.10 m (the DC-3's 4.63 m centre section, 0.30 taper) | added: the big envelope's `taper` 0.25-1 and `crankChord` to 5 m (spans past 18 m only); the editor's `wgCrankChord` to 5 m and `wgTipX` to 4 m |
| holding the user's shape choices while a fitter places the rest | added: `fit_tail.js ... --hold k=v,...` |
| a fin station: the hinge ahead of the tail post (the DC-3's rudder overhangs the cone 0.5 m, ours 1.9 m) | OPEN: reached by the Cub start's own rows this time |
| a dorsal fillet that curves CONCAVE into the spine (the DC-3's): ours stands convex above it | OPEN: the dorsal left off, the LE run to the spine |
| a nacelle role in the tool, and the nacelles / props' station (the DC-3's nacelle 2.98-6.88 m aft of the nose, ours 3.59-6.98) | OPEN: step 3 |
| a strut boot where a gear leg passes the skin (the 172's nose strut enters the lower cowl: GATE CLIP declares it, `DECLARED` in tools/_clip_check.js, C172-CLIP 9 Nov) | OPEN: the honest visual fix |
| a high wing sunk into its pod: the wing rides on the cabin roof, the Archaeopteryx's rod runs at the wing's mid-depth (section 12) | OPEN |
| a glider's centreline gear: a nose wheel and a main wheel in tandem, a tail skid (the Archaeopteryx; the tricycle's mains follow the CG onto the rod) | OPEN |
| a window with a kinked bottom edge (the Archaeopteryx's lower aft window, 12 Nov) | added: the free quad's fifth corner, `<row>Q5On` / `Q5Z` / `Q5Y` / `R5` |
| a rudder carried down over the boom's height, a fin slid along the boom (the Archaeopteryx's) | added: `finRudBelow`, `finShiftZ` |
| airbrake flaps: the Archaeopteryx's inner-span flaps double as airbrakes (deflecting far, drag over lift); the garage's flap types are all lift flaps | OPEN: plain flaps stand in (wgFlapType 1, the span the real one's) |
| the flown tail envelope on a mid-size type: the PC-6's 5.13 m stab and 2.5 m fin fly clamped (hSpan 1.5-4.5, vHeight 0.6-2.2; the big envelope is for spans past 18 m) (DRAFTING_TABLE.md, 11 Nov) | CLOSED 12 Nov (PC6-TAIL): 1.5-6.0 / 0.6-3.0, the PC-6 flies its drawn tail |
| the tail wheel's station held at the tail post (`s2Z` moves nothing; the PC-6's sits 0.21 m aft of ours) | OPEN |
| the stab's station `stZ` stops at -0.6 cage units | OPEN: reached by the chord |
| the engine auto-fit: a type's engine from its power, mass and kind (the PC-6's PT6A-27, 550 shp / 149 kg, is not in the catalogue) | the -27 itself CLOSED 12 Nov (pt6a27_hartzell3, catalogue 46); the auto-fit OPEN |
| `topRound` 0 is the PITCHED roof mode, not a sharp corner: a square cabin wants 0.05 (DRAFTING_TABLE.md round 3) | OPEN: label it in the row |
| a square cowl's split line opens to a dark wedge in its default mode (`cw_partLevel` 0: the width is in the section's parameter) | the answer exists: `cw_partLevel` 1; OPEN: make it the default for a boxy section |
| the float rigging's FRONT STRUT station: it rises from the float's front deck fitting (the Wipline 2350 parts-manual stations); the PC-6 float sheet draws it ~0.9 m further forward and no row moved it (`fltFrontRing` 1 only stands it upright) | CLOSED 13 Nov: `fltRigFwd` (the fitting moved forward: the drawing, gear.floats.rigFwd and the flown truss together), and `fltLadder` (the step rails) |
| the fin flag: no Brazil (or Bahamas) in AERO_FLAGS - the yellow PC-6 on Wiplines flies without its fin flag; a rhombus primitive draws Brazil | OPEN (13 Nov) |
| THE CANTILEVER BOX IS NOT SIZED TO ITS ROOT MOMENT (the Electric trainer, 17 Nov): a cantilever wing's box caps are the wing material's fixed section, whatever the span and the weight (the braced biplane spar IS sized by its moment, `trussSparK`), so a long or heavy cantilever buckles in the sandbag test (target 5.7 g): the Electric trainer 3.5 g (glass) / 4.2 g (carbon), Stearman 4.0, motorglider 5.25, Tiger Moth 5.3 (and the strut twinBush 4.9). Fix: size the caps from the root moment, held at today's section where it passes | OPEN (fleet-wide: moves mass / CG / handling of the long cantilevers; its own branch) |
| a continuous rpm limit below the rated (the Velis-type E-811: MTOP 2500 rpm 90 s, continuous 2300): `eng_rpmMax` is a 5-min MAXIMUM above the rated, so level speed runs 12 % over the manual's VH | OPEN |
| a fuel tank OUTSIDE a pod: behind its aft face (the Lazair's jug strapped behind the seat back, in the open frame between the pod and the boom), on the tail rod, inside the aero aft fairing, inside the aero nose (the user 24 Nov: "the software prevents me from putting it there") | added (TANK-BAYS, 24 Nov): the energy page's bays `podAft` "Behind the pod (on its aft face)", `boom` "On the boom" (slung under a rod on two clamps; inside a lofted boom), `aeroAft` "Inside the aft fairing", `aeroNose` "Inside the aero nose" - each offered only where the drawing has the thing, the tank put by the first place that clears and weighed where it is drawn (GATE TANKBAYS) |
| a clean plastic tank: the moulded finish wears a scanned grunge that no row takes off | added (TANK-BAYS): the finish "clean plastic (translucent)" (`cleanPoly`: natural HDPE, the tint row its colour, the fuel level showing through); the moulded one is kept as it was |

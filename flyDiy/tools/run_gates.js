#!/usr/bin/env node
// run_gates.js — full gate battery. ALWAYS rebuilds generated files first so
// gates can never test a stale flight_core.js. Exits non-zero on any FAIL.
// Verdict contract: every gate prints exactly one final line
//   GATE <ID>: PASS   or   GATE <ID>: FAIL[ (reason)]
// and sets a non-zero exit code on failure. The runner requires BOTH signals.
// Flags: --only=ID[,ID]   run a subset (e.g. --only=GEN,TREE)
//        --verbose        full output for passing gates too
//        --no-build       skip the rebuild (escape hatch)
//        --all            the full tier too (the delivery verdict)
//        --jobs=N         gates in parallel (default 4, env GATES_JOBS; 1 = the
//                         old sequential run, byte for byte)
//
// THE POOL (2026-09-14, the gate rationalization). The battery ran one gate
// at a time on a 24-thread machine and the core tier measured 2 h 15 min under
// peers' load; the work is the same, the waiting was not. With --jobs=N the
// runner keeps N gates running, longest first (from the wall each gate took
// last time, tools/perf/gate_wall.json, gitignored; a row's `wall:` hint seeds
// a fresh clone), buffers every gate's output and prints it IN TABLE ORDER so
// the log diffs against an old one. A row declared `shards: N` is spawned as
// N processes of its file with --shard=i/N (tools/_shard.js partitions the
// heavy loop round-robin); the gate passes only when every shard passed and
// the shards' partition lines agree. A row's `weight` is the slots it takes
// (PILOTMATRIX runs its own 4-job pool). --jobs=1 sorts nothing and shards
// nothing: the sequential battery, in this order, as before - BUT a row
// declared `shardAlone: true` is still run as its N shards, one after the
// other, each with its own timeout: a gate whose whole run is longer than the
// 1800 s cut gives a verdict per shard, never a CUT (REDS 14 Dec, A0: TAXICLEAR
// run alone on the cloud was cut at 1800 s on both sides, hotfix 173).
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

// TIERS (2026-08-11; the fleet retired 2026-09-05). The project is a GARAGE:
// the generated aeroplane is the product, and every gate below flies or
// measures a generated build. The full battery is too slow to iterate a
// generator change against, so gates carry a tier:
//   core  — the generator, the structural instruments, the editor's gates
//           and everything cheap (world, skin, codec).
//   full  — the slow sweeps on top: ARCHETYPES (every live card flown),
//           PILOTMATRIX (the ratchet), SEAPLANE and HOTHIGH.
// `node tools/run_gates.js` runs CORE. `--all` runs everything, and the summary
// says loudly which it did: a core pass is NOT a delivery verdict, and the
// session ritual's "never deliver on a non-zero exit" now reads "never deliver
// without a green --all".
// (The hand-written fleet's own gates — WIND, M3, DRONE, DC3, JODEL, C172,
// CHINOOK, PA18, C172M, MODEL, CTRL, XCTY/2/3/4/5 — went with the fiches.)
const GATES = [
  { id: 'COVERIDLE', file: '_coveridle_check.js', tier: 'core' },
  { id: 'EDITFAST', file: '_editfast_check.js', tier: 'core' },   // EDIT-FAST (23 Dec): no flight-screen layout in the shed; the station buckets in place, switchable, self-checking
  { id: 'NIGHTVISIBILITY', file: '_nightvisibility_check.js', tier: 'core' },
  { id: 'NIGHTEXPOSURE', file: '_nightexposure_check.js', tier: 'core' },
  { id: 'INTROSCENE', file: '_introscene_check.js', tier: 'core' },
  { id: 'INTROSTATE', file: '_introstate_check.js', tier: 'core' },
  { id: 'PACKINPUTS', file: '_packinputs_check.js', tier: 'core' },
  { id: 'TARRPACE', file: '_tarrpace_check.js', tier: 'core' },   // Game 30 Dec, WS-866: the town pack's page draws one a frame while the flight is seen (live control: today's all-at-once fails)
  { id: 'HULLWARM', file: '_hullwarm_check.js', tier: 'core' },
  { id: 'COOKWAIT', file: '_cookwait_check.js', tier: 'core' },   // CDP deadlines are cancelled after settled cook requests
  { id: 'FLIGHTEVIDENCE', file: '_flightevidence_check.js', tier: 'core' },
  { id: 'WINDRASTER', file: '_windraster_check.js', tier: 'core' },
  { id: 'SCENEDETAIL', file: '_scenedetail_check.js', tier: 'core' },
  { id: 'GROUNDQUERY', file: '_groundquery_check.js', tier: 'core' },   // visual pavement end-query parity and operation count
  { id: 'PLOTQUERY', file: '_plotquery_check.js', tier: 'core' },
  { id: 'PATCHBOUNDS', file: '_patchbounds_check.js', tier: 'core' },
  { id: 'PACECADENCE', file: '_pacecadence_check.js', tier: 'core' },
  // EVEN-WAIT (perf lead, 16 Dec): under the 30 cap a 17-31 ms frame is followed by one on time (?evenwait=1, off by default)
  { id: 'EVENWAIT', file: '_evenwait_check.js', tier: 'core' },
  // STEADY-20 (the user 14 Dec): the even 20 under the 30 cap when most frames miss 33 ms - app.js PACE in a vm on a modelled 60 Hz screen
  { id: 'STEADY20', file: '_steady20_check.js', tier: 'core' },
  { id: 'SCENERYLIGHTS', file: '_scenerylights_check.js', tier: 'core' },
  // THE ATMOSPHERE (G72). Pure model, under a second: the ISA tables, the
  // exact sea-level identity every other gate's anchors depend on, and the
  // powerplant scalings re-derived against 60_gen_spec's own prop synthesis.
  // THE RESOLVE PASS (G144). Pure source-and-stub, instant: it cannot see a
  // pixel, so it holds the things that broke instead — the headless degrade,
  // and the ACES coefficients against the ones in vendor/three.min.js, which
  // are now duplicated and would otherwise re-grade the game on a three bump.
  { id: 'AA', file: 'test_aa.js', tier: 'core' },
  // THE POST PASSES (POST-FX study, 2026-09-21): off is off - no hook, no target, every preset
  { id: 'POSTFX', file: 'test_postfx.js', tier: 'core' },
  // MANUAL CONTROLS (G200). Pure model, instant: the action table, the
  // keyboard shaping, the gamepad mapping and listen inference, the profile
  // round trip — and the one thing that flew wrong in W14's notes, the
  // re-engage after hand flying, flown headless on both pilots.
  { id: 'INPUT', file: 'test_input.js', tier: 'core', wall: 160 },
  { id: 'ATMOS', file: 'test_atmos.js', tier: 'core' },
  // PHYSICS PERF (2026-09-24): hyp2 / hyp3 are Math.hypot to the bit - the solver's hot loops call
  // them, and the trajectory is the same bits only while they are; seconds
  { id: 'HYPOT', file: '_hypot_check.js', tier: 'core' },
  // WS-391: the members' loop two at a time (WebAssembly) and the flat loop are the plain loop to the bit, flown and crashed; ~2.5 min
  { id: 'BEAMSIMD', file: '_beamsimd_check.js', tier: 'core', wall: 150 },
  { id: 'FLATPOST', file: '_flatpost_check.js', tier: 'core', wall: 240 },   // WS-681: the flat members' loop after a break, to the bit
  { id: 'ARMLOAD', file: '_armload_check.js', tier: 'core', wall: 600 },   // WS-681 part 2: a damaged airframe armed by its members' own caps, every member's state to the bit
  { id: 'RESTCAREFUL', file: '_restcareful_check.js', tier: 'core', wall: 900 },   // WS-733's guard (WS-681): three hard crashes' wrecks lying still are never flown careful
  { id: 'OBSTARM', file: '_obstarm_check.js', tier: 'core', wall: 420 },   // WS-768's guard (Deform's rule, the rows by Engines): an obstacle arms the frame only in reach - the car abeam, the DC-3, the narrow and wide hangars, the 20 m/s roll, the wing tip at 0.3 m, the turning roll, each against params.obstArmOld; the no-margin mutant
  // G580: the integrator's step on the springs, the dampers it can carry - never above the old rule,
  // every cut damper overdamped, the network inside the stability margin (4 000-pass eigenvalues); ~15 s
  { id: 'SUBSTEP', file: '_substep_check.js', tier: 'core' },
  // G586: the frame clock - the game's time on the wall clock, the frame capped at auto / 60 / 30 / off; the
  // app.js block driven with synthetic refreshes (steps per frame, auto's drop and trials, the rigs' old clock); <1 s
  { id: 'PACE', file: '_pace_check.js', tier: 'core' },
  // G620: the flight recorder and its reader - the loop's hooks split the frame exactly, the wrappers change nothing,
  // a freeze is kept, the GPU query yields to another's, the ring and the chunks, analyze_log.js scoring two
  // scripted sessions, the recorder's own cost (time and allocation a frame) and its wiring; ~10 s
  { id: 'FLIGHTREC', file: '_flightrec_check.js', tier: 'core' },
  // WS-160b (SEAPLANES 2 Dec): a flight that diverges in its first frame is in the log - 'flight' then 'diverged' (the build,
  // the solver's fault and its node). The page in node, simw=0, the stock Cub kicked past the velocity guard on its first
  // flying frame. RED on master ec3d6db38's app.js by construction (the frame hook never saw it running)
  { id: 'RECDIVERGE', file: '_recdiverge_check.js', tier: 'full', weight: 2, wall: 400 },
  // THE SOUND (G1604, SOUND-2026-10-04 §8): audio_params.js on six validated builds (firing, BPF, tip Mach off the
  // solver's rpm), AUDIO.update's budget (no heap, < 0.3 ms), nothing before a gesture, ?audio=0 builds nothing, the
  // silence, the settings, the sources, the wiring - and every check mutated red (--selftest alone); ~3 s
  { id: 'AUDIO', file: 'audio/_audio_check.js', tier: 'core', wall: 160 },
  // THE BOOMBOX (G1713, SND-BOOMBOX): the shed's radio - the quick bar's `sound` and `radio` (AUDIO.enable, stepStation,
  // music in the garage on), the boombox's hit (its own turned box, never over a nearer aeroplane part), the panel's
  // controls on the page's DOM, MY MUSIC (blob: URLs made and revoked, the handle alone kept, nothing before a gesture)
  // with the picker stubbed - and every check mutated red; < 1 s
  { id: 'BOOMBOX', file: 'audio/_boombox_check.js', tier: 'core' },
  // THE ENGINE LEADS (G1727, SND-MIX-2): mix_render.js's own numbers on the Jodel - cockpit cruise (the radio on), chase
  // idle, taxi on the brakes, a chase touchdown, the engine slider at 200 % into the limiter - against the Coordinator's
  // targets, every assertion mutated red (the sources held in memory, the files untouched); ~1-2 min
  { id: 'MIXLEAD', file: 'audio/_mixlead_check.js', tier: 'core', wall: 240 },
  // SKY S1/S2 (2026-09-14): the day object and the almanac, headless
  { id: 'DAY', file: 'test_day.js', tier: 'core' },
  // SIM-CLOCK G2650-G2659 (GAME-2026-10-06 §R.3): the one clock acted on - the tick never bumps the version (the re-bakes'
  // trigger), midnight moves the date, a wait lands on the solved hour (the next day's when passed), the next full moon,
  // dayMoonAt against 06_solar, the career's day forward-only and round-tripping (v1 -> v2), every `when` window
  // validated and judged, day_clock.js's ONE jump door counted; --selftest breaks each rule in its own source
  { id: 'CLOCK', file: '_clock_check.js', tier: 'core', wall: 30 },
  // G2664 (SIM-CLOCK-GPU): a Wait re-shoots the shed's room probe a slice a frame, once, never skipped (the page in node)
  { id: 'CLOCKBAKE', file: '_clockbake_check.js', tier: 'core', wall: 120 },
  // THE CLIMATE (K0, 2026-09-22): the one wind field - the G72 column bit-identical against a
  // verbatim copy, the shared zero, the relief raster, the linearised sampler; pure, seconds
  { id: 'CLIMATE', file: 'test_climate.js', tier: 'core' },
  // WEATHER-SEASON (2026-11-03): the career's weather plan - the pack, the blocks, the 42 days' rules, one source, the
  // season walked, the world's air and wind under it, the forecast, the winter layup (a small gate: ~12 s)
  { id: 'WEATHERPLAN', file: '_weatherplan_check.js', tier: 'core', wall: 15 },
  // WX-MENU (23 Dec): the weather menu - presets round-trip through the sliders, a slider moves only its own fields and reads
  // custom, a preset gives its day and hour, a reload gives the same day, export -> import round-trips, a story day taken over
  { id: 'WXMENU', file: '_wxmenu_check.js', tier: 'core', wall: 120 },
  // DIRT-DUST (2026-11-09): the soil's wetness off the plan's last 96 h (07e_soil_wet.js) - the dust and the strip's puddles read it
  { id: 'SOILWET', file: '_soilwet_check.js', tier: 'core' },
  // SKY S3: the atmosphere's model against its numpy mirror, the calibration, the schedule
  { id: 'FOG', file: 'test_fog.js', tier: 'core' },
  { id: 'ATMO', file: '_atmo_check.js', tier: 'core' },
  { id: 'SUNHZ', file: '_sunhz_check.js', tier: 'core' },   // SUN-HORIZON (b23, the user 26 Dec 22:31: the sun not hidden behind the Plateau's hill, a flicker): one exact horizon walk, the glare and the halo share it
  { id: 'FMIST', file: '_fmist_check.js', tier: 'core' },   // FOREST-MIST (2026-11-10): off is identical, the map, the weather's law, the row
  { id: 'CLOUD', file: '_cloud_check.js', tier: 'core' },
  // WS-224 (World, 6 Dec): the world boots and flies at ZERO samples on software GL (SwiftShader, no GPU slot, potato + the player's AA off - gamer and retro by hand: --cases all) without one page exception - the clouds' depth copy ran
  { id: 'CLOUDSOFT', file: '_cloudsoft_check.js', tier: 'core', wall: 1200 },
  { id: 'CLOUDGHOST', file: '_cloudghost_check.js', tier: 'core' },   // WS-149 (1 Dec): the clouds' depth read where the ray was last frame; the box's fast-turn record <= 1 px
  { id: 'SMALLSKIN', file: '_smallskin_check.js', tier: 'core' },   // b04 (A0 26 Dec, the user's demo: the co-pilot's face jitters, worse with flight time): the crew's skin sent small to the GPU; a flight at 10 km in float32
  { id: 'FARSLOTS', file: '_farslots_check.js', tier: 'core' },   // PERF-LEAD 29 Nov: the far terrain's slot rows draw exactly their cut (the transparent mountains of L40N)
  { id: 'RAIN', file: '_rain_check.js', tier: 'core' },   // RAIN step 1 (LOOK-1, 16 Nov): the rain field - the weather map's A channel, rainAt, a dry day dry
  { id: 'SWAY', file: '_sway_check.js', tier: 'core' },   // LOOK-1, the user 2 Dec: the trees' sway is ONE law (trees.js SWAY_DECL), continuous across the phase wrap and a block rebuild, the mesh and its card together at the LOD edge (1 cm)
  { id: 'GE', file: 'test_ground_effect.js', tier: 'core' },
  { id: 'FLAPS', file: 'test_flaps.js', tier: 'core' },
  // G2820 (STOL-WING): slats / slots, VGs, fences, cuffs, endplates, drooped tips, drooping ailerons, Fowler area
  // growth - every card off the STOL wing is its pre-G2820 bits (def, 4 s of flight, the drawn wing); each device
  // measured in the tunnel and drawn where it flies; Savannah / Super Cub / Highlander against their sheets
  // G2821-G2824 (STOL-WING-2): the six validated builds (as the game ships and loads them) benched to master's bits too (the fixture is
  // tools/_stol_samebits.js --capture's, on an untouched master); each device against its published range, the
  // design check / Vref / damage on the STOL wing, the user's Cub with a STOL kit FLOWN (one circuit, ~2 min)
  { id: 'STOL', file: '_stol_check.js', argv: ['--selftest'], tier: 'core', wall: 480 },
  { id: 'STRESS', file: 'test_stress.js', tier: 'core' },
  // FLIGHTSCRIPT (PILOT, 15 Nov; the user via A0: scripted flights in steps with a deep log, for the perf round and the tests):
  // tools/flight_script.js's node runner - the library well formed, a bad scenario refused, a capped step failing with its
  // WHY and stopping the run, the home circuit (the Cessna 172 F-HCSN off HOME's stand, the game's day) flown step by step
  // and its JSONL read back. ~6 min, one process
  { id: 'FLIGHTSCRIPT', file: '_flightscript_check.js', tier: 'core', wall: 720 },
  // G384: under core, GEN builds every configuration but flies four of the
  // sixteen circuits (test_gen.js CORE_FLY); --all flies them all
  { id: 'GEN', file: 'test_gen.js', tier: 'core', shards: 4, wall: 1500 },
  // THE TEST PILOT (G107): the second autopilot's own battery, negative-first —
  // a build that cannot fly must come back SAYING SO in bounded time. Carries
  // --selftest (doctored reports; every check proven able to go red).
  { id: 'PILOT', file: 'test_pilot.js', tier: 'core', shards: 3, wall: 1200 },
  // G3760 (HIRE): pilotCanFly - the pilot's own laws asked before the flight (the hire card, routeSign). The expert's
  // refusal IS makePilot departFrom's (every validated land build x every strip under 700 m); the gear; a contract row
  // = the aerodrome record; a normal-approach person refuses at least the expert's; the wind only on a one-way strip,
  // never a headwind's credit; the boundary; the card's words; pure. Then the roster's table (information)
  { id: 'PILOTCANFLY', file: '_canfly_check.js', tier: 'core' },
  // THE NAV (G202.1): the navigator and the units, pure and fast
  { id: 'NAV', file: 'test_nav.js', tier: 'core' },
  // G1375 STRIP-SURFACE: every aerodrome of both worlds says its surface, the gear rule (wheels / floats / amphibian /
  // skis) holds for the stock Cub, the float Cessna and an amphibian, and the three pilots never plan a landing on the
  // wrong surface (~10 s; --selftest)
  { id: 'STRIPSURF', file: '_surface_check.js', tier: 'core', wall: 15 },
  // SNOW-MUD (13 Nov): the five soft rows (packed / powder / wet snow, firm / soft mud) and their layer - the eight hard
  // rows frozen and 16 legacy rolls bit-identical to master; the sinking with pressure (load, width, diameter, the
  // carcass, the layer's depth; the ski's plate); the take-off runs and braked rolls of the stock, tundra and tricycle
  // builds on each; the looks and the gear rule (~100 s; --selftest, --show)
  { id: 'SOFTGROUND', file: '_softground_check.js', tier: 'core', wall: 230 },
  // G193: the user's ultralight off the stand through the declared pattern —
  // the stop, the straight roll, in calm air and in wind (~3 min)
  { id: 'TAKEOFF', file: '_takeoff_check.js', tier: 'core', wall: 300 },
  // G2630 (RADIAL-DIVERGE): the user's Mosquito, both builds (a radial on a carbon taildragger whose oleo dampers the
  // 200-substep cap could not carry: it turned in circles / went NaN on the first frame) + a synthetic stiff-damper
  // build: the network inside the integrator's margin, at rest without ringing or turning, flown from the stand
  // through the take-off and 60 s, then 20 s hands off against the Cub flown the same way
  { id: 'RADIALDIV', file: '_radialdiv_check.js', tier: 'core', wall: 700 },
  // G630: the pilot's control activity - aileron / rudder reversals per minute per phase,
  // stock + C172 + the user's aluminium C172 off HOME's stand (pilot_matrix --set activity; ~4 min)
  { id: 'PILOTACT', file: '_pilotact_check.js', tier: 'core', weight: 3, wall: 300 },
  // G710: the way out of every Jolene stand bent round the parked aeroplanes (planned, for the stock
  // build's and the aluminium C172's span, and flown off HOME's stand past the Cub); ~40 s
  { id: 'TAXICLEAR', file: '_taxiclear_check.js', tier: 'core', shards: 4, shardAlone: true, wall: 400 },   // MILL-TAXI G1925-G1929: + every stand and route against every solid thing (the cook's grids, props, cars, trunks), the procedural seeds, the mill flown; G2490 ALTIPORT-TAXI: + 11 the turn-around from where a landing stopped (sections 1-10 one job in shard 0)
  // G1965-G1974 ISLAND-TOUR: the strips (the approach census against the forest the fill plants, the turn pads, the
  // mine's apron; ~1 min, shard 0) and THE TOUR - the user's Cub, the aluminium C172 and the float Cessna round every
  // location they may use, damage ON, landing, turning round on the pad, taking off, back at HOME (one tour a shard,
  // ~10-20 min each)
  // G1970 ISLAND-TOUR-2: the game's flight (the worker's host, the game's day, the load door's aeroplane), East Point a fourth job
  // (G2520: the row and its tools taken from claude/island-tour-2-g1975x 4bf4bd37 - tools only; the turn pads and the
  // load door's src are not on this base, so the strips' block and the load-door check carry their known reds)
  { id: 'TOUR', file: '_tour_check.js', tier: 'full', shards: 4, timeout: 3600_000, wall: 1500 },
  // G2520 ALTIPORT-ARRIVAL: a field above the aeroplane, as the game flies it (the game's flight, damage on) - the Jodel
  // and the Cub HOME > Skyline Altiport (stopped, no fault; the final begun at the circuit height; every flare armed over
  // the strip and at most FLARE_ARM_MAX above it) and the flare guard's own row (a doctored arrival 250 m low is caught)
  { id: 'ALTIPORT', file: '_altiport_check.js', tier: 'core', shards: 4, timeout: 3600_000, wall: 900 },   // G2530: + 4 the metal Cessna (a fourth job, a fourth shard)
  // TOW-LAUNCH GLIDE: unpowered flight, from the air - the motorglider (key off) and the Archaeopteryx on a glider's
  // circuit at Jolene, Skyline Altiport > Jolene (the route's To first), a To out of reach (the nearest field), and the
  // C172-alike's engine failures (300 m, 1000 m, the tanks dry: the nearest field its glide reaches, the circuit, landed)
  { id: 'GLIDE', file: '_glide_check.js', tier: 'core', shards: 4, timeout: 3600_000, wall: 900 },
  // PILOT-UNIFY (13 Nov, the user: one coherent pilot, abilities it triggers itself, declined into the story's persons): the
  // ability table, the strip deciding the technique (feel / STOL / the short law by person and airframe), the glider rating
  // deciding glide-to-goal or emergency, every person gliding an engine failure, the Archaeopteryx card when the tree has it
  { id: 'UNIFY', file: '_unify_check.js', tier: 'core', shards: 4, timeout: 3600_000, wall: 1200 },
  // G2500 CESSNA-VREF: the metal Cessna as the game loads it into Tamgas Hill's 520 m in the game's flight, damage on -
  // stopped on the strip, or the strip refused with its reason said and the diversion landed; the C172 file build the control
  { id: 'CESSNAVREF', file: '_cessnavref_check.js', tier: 'full', shards: 2, timeout: 2400_000, wall: 700 },
  // G710: the plan published (ap.intent) - the legs' planned heights over the ground, the live target
  // and the TECS limits the law used, the path; a stock HOME circuit and a Jolene circuit (~7 min)
  { id: 'PLAN', file: '_plan_check.js', tier: 'core', wall: 420 },
  // G771: SKIP TO LINE-UP - the pose the taxi would end on, placed on the true ground, the pilot straight
  // onto the hold, at every land aerodrome of both worlds; the take-off roll completes (the Cub default and
  // the user's aluminium C172 at Jolene HOME); the skip's roll begins where the taxi's did (~4.5 min)
  { id: 'LINEUP', file: '_lineup_check.js', tier: 'core', wall: 270 },
  // TOW-LAUNCH SLOPE: the ground pushes along its normal - the motorglider at Skyline Altiport (tw_ski, ~9 % grass),
  // engine off: it rolls downhill at g (sin - Crr cos), pushed uphill it slows at g (sin + Crr cos) and rolls back,
  // parked under Crr (3 %) it holds, braked on 9 % it holds, across 9 % its side grip holds (~1 min)
  { id: 'SLOPE', file: '_slope_check.js', tier: 'core', wall: 60 },
  // SPAWN-SEAT (14 Dec, the user's 1660 log: a Cub started at w6 stood 2.07 m up through the load and fell 1.3 m at the
  // reveal): every land start in applyRoute is seated (seatOnGround); the cub and the c172 at w6 (no stand), w3 (sloped)
  // and w15 stand 0-2 cm over their ground, on the strip's heading, and do not move in the first second (~30 s)
  { id: 'SPAWNSEAT', file: '_spawnseat_check.js', tier: 'core', wall: 90 },
  // 182c (15 Dec, the user's 1660 logs): the page and the physics worker put the aeroplane in the same place to the bit - every
  // land strip x (spawn, stand, parking, line-up) x (cub, c172, ls4, etrainer), the amphibian on the water; else the flight
  // drops to the main thread (181 did, at every start at another strip). The page's, the link's and the host's own text
  { id: 'SIMWORKER-START', file: '_simworker_start_check.js', tier: 'core', wall: 45 },
  { id: 'ONEWAYLAND', file: '_onewayland_check.js', tier: 'core', wall: 60 },
  // G3800 TAILWHEELS: the tail contact's four laws (the steerable Scott kind's pivot and re-lock, a brake-free 180 deg,
  // no breakout on the autopilot's runway; the lockable DC-3 locked straight and pivoting unlocked; the skid's stop; the
  // fixed wheel), a twin boom's wheel a boom, the inverted V on its tip wheels flying HOME's circuit, its controls'
  // signs and volumes, the old saves' migration (~10 min, four probes at a time)
  { id: 'TAILWHEEL', file: '_tailwheel_check.js', tier: 'core', weight: 4, wall: 900 },
  { id: 'LEAVES', file: '_leaves_check.js', tier: 'core', weight: 1, wall: 120 },   // WS-237: the tail spring's leaf pack is physics
  // MONOWHEEL (the Archaeopteryx study's stage 1): the single wheel on the centreline (gear.mono: the spec's flag, one axle
  // node, one wheel billed, the cert's ground loads on it), the wingtip skid under any tip (its shoe's node and the drawn
  // hoop on one contact), the nose skid; the motor glider on one wheel and a tail skid parks on one wingtip skid, rolls to
  // 25 m/s and flies HOME's circuit; the tile's Monowheel parks on its nose skid (~8 min, one probe in parallel)
  { id: 'MONOWHEEL', file: '_monowheel_check.js', tier: 'core', weight: 2, wall: 900 },
  // HUB (the Archaeopteryx study's stage 2): the rod slotted into the wing's centre section - the spec's key, the root bay
  // in the rod's rigid cluster and tied to its root ring, the socket's mass, the tail held off the wing alone, the drawn
  // collar (~1 min)
  { id: 'HUB', file: '_hub_check.js', tier: 'core', wall: 300 },
  { id: 'NACELLE', file: '_nacelle_check.js', tier: 'core', wall: 200 },   // the Archaeopteryx study's stage 3: the hanging nacelle's mast
  // WEIGHT STUDY (2026-11-12): the foot-launch D-tube wing - light, built for ~250 kg, certified there; on a Cub, a C172 and a
  // Caravan it breaks under the 3.8 g limit at its root, and without its build weight the exploit reopens (negative control)
  { id: 'LIGHTWING', file: '_lightwing_check.js', tier: 'core', wall: 320 },
  // WEIGHT STUDY L2b (2026-11-12): the rod row - the rod's material and wall, latent; its stiffness and its breaking follow the
  // section (the solver's tube cut): the Archaeopteryx holds on carbon 0.8 mm, a 0.5 mm rod on the pusher pod parts at its root
  { id: 'RODROW', file: '_rodrow_check.js', tier: 'core', wall: 300 },
  { id: 'ULTRALIGHT', file: '_ultralight_check.js', tier: 'core', wall: 420 },   // (WEIGHT STUDY L4-L6: the soft shell, the hub, the ultralight monowheel)
  { id: 'ENGINELESS', file: '_engineless_check.js', tier: 'core', wall: 90 },   // (the LS4: the sailplane - engines[0].none, no powerplant, no propeller, no tank)
  { id: 'WATERTANK', file: '_watertank_check.js', tier: 'core', wall: 300 },   // (the user 15 Nov: water tanks - spec.water, the blue tank, the fill, the dump valve, the outlet's checked run)
  { id: 'FLIGHTQ', file: '_flightq_check.js', tier: 'core', wall: 400 },   // (WS-088, 28 Nov: the test flight's own measure; the rudder row's sideslip)
  { id: 'SAILPLANE', file: '_sailplane_check.js', tier: 'core', wall: 300 },   // (the user 15 Nov: the category's load factor, the airbrakes, the LS4-alike card)
  // G2125 PILOT-PROFILE: the climb on speed (>= 1.3 Vs, the attitude under the type's cap) on the Jodel, the user's Cub
  // and metal Cessna; the planned vertical profile over Jolene's ridge to Jumbo Mine (reversals near zero, the clearance
  // kept); East Point's approach over the 'map' trees (no contact, 10 m over the tops on final) (~8 min, 3 cases in parallel)
  { id: 'PROFILE', file: '_profile_check.js', tier: 'core', weight: 3, wall: 600 },
  // G1945 DEST-TO: ONE "TO" - the From derived (the field under the aeroplane), never a reset. On Jolene, the validated
  // builds, the damage ON: land at HOME, pick another field, the next leg taxis from the landing stop, takes off and
  // lands there (Cub, Jodel, metal Cessna; the floats and the twin on floats lane to lane); a To changed mid-way down
  // the enroute leg re-plans from here inside the turn law and arrives (Cub, metal Cessna); the base, the picker's
  // surface rule and the pref's migration (no flight). Seven real flights, dealt over three shards
  { id: 'DESTTO', file: '_destto_check.js', tier: 'core', shards: 3, wall: 1500 },
  // APPROACH-LEAST: THE FINAL THE PILOT PLANS STANDS OVER THE GROUND, every land strip x eight cards x five winds x eight bearings
  // (ap.finalFrom, no flight); never the way into the ground while the other is clear
  { id: 'FINALCLEAR', file: '_finalclear_check.js', tier: 'core', wall: 900 },
  // G2120 ROUTE-DRAW: THE DRAWN ROUTE IS THE ONE FLOWN - the record and its profile (the hill red, the steep point
  // flagged, the climb-out no conflict; no flight), then the user's Cub, the Jodel and the metal Cessna lined up at
  // Jolene HOME fly one 5-point route with its altitude changes: every point inside its capture radius and +-15 m of
  // its altitude, the vertical speed inside TECS's limits, no terrain conflict, PILOTACT's reversal limit, the plan
  // published; then the end as drawn (home / hold / the nearest strip). Three flights over three shards; --selftest
  { id: 'ROUTE', file: '_route_check.js', tier: 'core', shards: 3, wall: 340 },
  // G2940 GROUND-VEHICLE: the driveable car's physics spike, node only (src/vehicle/, not in the bundle) - the
  // Conquer's sheet as a generic vehicle, flat / brake / reverse / airborne / turn / 10 % hill, a 300 m traced road
  // followed, U-turns at a gravel apron off a re-route, one of the world's roads out and back, the path traps; ~15 s
  { id: 'VEHICLE', file: '_vehicle_check.js', tier: 'core', wall: 15 },
  // TOW-LAUNCH phase 1: THE CAR DRIVES FROM HOME TO CEDAR HARBOUR on Jolene as shipped - the island's road graph as the
  // driver's (drawn crossings joined vehicle-side, no scenery edited), facing away at the start, two re-routes behind,
  // three U-turns at a road's end and at junctions (no drawn apron on Jolene), the body on the road; ~20 s
  { id: 'DRIVE-TRIP', file: '_drive_trip_check.js', tier: 'core', wall: 25 },
  // WS-533 (the user 22 Dec: "there is no awareness of other AI traffic"): the van follows a car ahead (2 s + 6 m), stops for
  // one standing, ignores the other lane, yields at a junction, squeezes past on a single-track road; the AI traffic follows
  // and stops for the van (render_premises.js's guest); ~5 s
  { id: 'DRIVETRAFFIC', file: '_drive_traffic_check.js', tier: 'core', wall: 30 },
  // TOW-LAUNCH phase 3: THE GLIDER AUTO-TOW - the motorglider (engine off) on 400 m of line behind the Conquer down Jolene
  // AFB's 13/31 (src/vehicle/tow.js: the line through sim.onSubstep + sim.impulse, no solver change): lift-off, the climb,
  // the release at the top, the glide; the pilot's key; a weak link that breaks; the line's cost a frame; ~1 min
  { id: 'TOW', file: '_tow_check.js', tier: 'core', shards: 3, shardAlone: true, wall: 1800 },   // REDS 13 Dec: ~1790 s whole on the box (cut at 1800 s) - three shards, the longest ~1020 s (CIRCUIT archaeopteryx)
  { id: 'TRAILER', file: '_trailer_check.js', tier: 'core', wall: 140 },
  // STABILATOR (1 Dec, the user: "another option as a stab type" - the PA-28's and the Jodel D112's all-moving tailplane):
  // absent = the elevator to the bit; a stabilator on the elevator's footing (its travel x K, matched = the default
  // elevator), its down travel apart, its hardware billed, the join's statement, the drawn panel about its quarter chord
  { id: 'STABILATOR', file: '_stabilator_check.js', tier: 'core', wall: 150 },
  // WINCH (2026-11-13): THE GLIDER WINCH LAUNCH - the motorglider (motor off) on 1000 m of cable to a fixed drum at the far
  // end of Jolene AFB 13/31 (src/vehicle/winch.js: tow.js's line with the far end fixed and its rest length reeled in, the
  // drum's engine and driver, the CG hook): lift-off, the climb at the speed the driver holds, the back-release at the
  // top; the glide; the pilot's key; the weak link; the guillotine; 600 m; the autopilot's handover; the circuit to a
  // landing; the line's cost; the page's wiring (winch_mode.js, the start chooser); ~6 min
  { id: 'WINCH', file: '_winch_check.js', tier: 'core', wall: 600 },
  // G770: the player's default is the Cub (the artifact's own garage bridge, against the design rows),
  // GEN_DEFAULT is still the old stock every gate flies, and the browser rigs carry the old stock's pin
  { id: 'DEFAULT', file: '_default_check.js', tier: 'core' },
  // THE SIM DOES NOT LIE (G115): gear/strut drag as a delta from the
  // calibration's reference gear, the ground's surface table, the fin's own
  // polar + the measured weathervane, and the plaque agreeing with itself.
  // Carries --selftest.
  { id: 'HONEST', file: 'test_honest.js', tier: 'core' },
  // THE WEIGHT (PERF STUDY chantier 1, 2026-09-15): eleven recreation cards
  // built as the game flies them (the joined bake) and their empty weight
  // held in declared bands around the POH's — the gauge's ratchet. ~50 s
  // (a headless scene per card). Carries --selftest.
  { id: 'WEIGHT', file: '_weight_check.js', tier: 'core', wall: 120 },
  // THE DRAG (PERF STUDY chantier 2, 2026-09-15): six cards' parasite drag
  // area off the probe sweep against their types, and the wetted build-up's
  // directions on the stock aeroplane. ~2 min. Carries --selftest.
  { id: 'DRAG', file: '_drag_check.js', tier: 'core', wall: 240 },
  // THE BIPLANE (G185): the truss (rigidity rank, the wire-cut negative),
  // the parasol's cabane, the tension-only wire, and — from G185.5 — the
  // vortex kernel against Prandtl's sigma, Munk's stagger theorem and the
  // tail-downwash window. Carries --selftest.
  { id: 'BIPLANE', file: 'test_biplane.js', tier: 'core', wall: 160 },
  // MASS CAN CHANGE NOW (G121): the P-4 solver proofing, landed before the
  // energy arc's burn — the setNodeMass door, live totalM, dry-mass substeps,
  // the fuel record, the live taxi feedforward, the sheet at reserves, and
  // the twin clamp. Carries --selftest.
  { id: 'MASS', file: 'test_massproof.js', tier: 'core' },
  { id: 'TREE', file: 'test_tree.js', tier: 'core' },
  // flexbody skin (appended: keeps the physics battery log prefix diffable)
  { id: 'SKIN', file: 'test_skin.js', tier: 'core' },
  { id: 'UISMOKE', file: 'test_ui_smoke.js', tier: 'core', wall: 220 },
  // G2104 (MOBILE-GARAGE 1): THE SAME SMOKE ON THE PHONE PROFILE (?profile=phone): the garage-only boot's steps in order,
  // no world, no sim worker, no roll-out, the lightest preset; phone.css scoped to html.phone selector by selector
  { id: 'UISMOKE-PHONE', file: 'test_ui_smoke.js', argv: ['--phone'], tier: 'core', wall: 60 },
  // G3791 (PHONE-TESTFLIGHT): the phone's test-flight page (?profile=phone&testflight=1): the world's rows on the test
  // field, out on the pilot as the boot lifts, armed, the hand refused, the shed's button reloads the garage page
  { id: 'UISMOKE-PHONEFLY', file: 'test_ui_smoke.js', argv: ['--phonefly'], tier: 'core', wall: 120 },
  // WS-051 (MOBILE-LOOP, 28 Nov 2026): THE GARAGE SURVIVES A PHONE'S TAB SWITCH - a lost and restored WebGL context re-bakes
  // the studio's reflections (they came back black: every metal panel and pane of glass), and an edit still waiting out
  // the autosave's 400 ms is written when the page goes (pagehide / hidden), with a negative control (_ctxrestore_check.js)
  { id: 'CTXRESTORE', file: '_ctxrestore_check.js', tier: 'core', wall: 240 },
  // GL-LOSS (* World, 10 Dec): a lost graphics card is never hidden - the flight log names it, the message stays until the player reloads (_glloss_check.js)
  { id: 'GLLOSS', file: '_glloss_check.js', tier: 'core', wall: 5 },
  // MOBILE-LOOP 2 (WS-052 + WS-091): the phone's studio raises the panes' reflection alone, its particles are few (the dust's
  // few tier, no rain streaks, the spray halved), its render scale the preset's until the S20 times a step; the switches
  // (?studioglass ?fx ?pscale) and the desktop untouched. Three pages in node
  { id: 'PHONEFX', file: '_phonefx_check.js', tier: 'core', wall: 360 },
  // PHONEBENCH (GARAGE-PHONE-2, A0 8 Dec): the one-tap phone bench (src/viewer/phone_bench.js, ?phonebench=1|quick) in a
  // vm page: nothing without the flag; the stats; a run waits for the flight, flies 1 / .75 / .5 / 1 with the cap and the
  // auto scale off, then puts the player's scale, auto and cap back - also after a thrown phase; the card's Share/Save/Close
  { id: 'PHONEBENCH', file: '_phonebench_check.js', tier: 'core', wall: 30 },
  // MOBILE-LOOP 3 (WS-086 + WS-096): the phone's one-page trip (?phtrip=1) - the garage page on the test field, two Tests
  // and two ways back in the page, nothing reloaded; the default (reload) trip unchanged
  { id: 'PHONETRIP', file: '_phonetrip_check.js', tier: 'core', wall: 900 },
  // WS-822 (A0 29 Dec, a weak phone went to sleep in the garage): the screen kept on, on phones and tablets - held in the garage, Lab and
  // flight, let go behind / in the menu / after the garage's idle minutes, taken again on a touch, nothing when refused, never on a desktop
  { id: 'WAKELOCK', file: '_wakelock_check.js', argv: ['--selftest'], tier: 'full', timeout: 7200_000, weight: 2, wall: 3600 },
  // WS-827 / WS-833 (the user's iPhone 16e 29 Dec: the top under the address bar in flight, the main menu cut at the top): the page never scrolls (pinned back with no field focused, and when the keyboard goes); the menu's card centred by its own margins - its top reachable at 320x532 and 240x399
  { id: 'PAGEPIN', file: '_pagepin_check.js', argv: ['--selftest'], tier: 'full', timeout: 3600_000, wall: 600 },
  // WS-832 (the user 29 Dec: back from another tab, most of the time a reload): a context lost while away is mended by the game (the studio made whole, a world reloaded by itself, never given back -> reloaded); a page thrown away opens where the player was (no menu, the same eye, aeroplane and tab); a test flight flies again; the log says which
  { id: 'TABBACK', file: '_tabback_check.js', argv: ['--selftest'], tier: 'full', timeout: 3600_000, wall: 900 },
  // WS-823 (A0 29 Dec, a weak phone's garage at 3-4 fps): no blur behind the buttons on the two lightest presets and the phone; ?pblur=0/1 the A/B switch
  { id: 'PBLUR', file: '_pblur_check.js', argv: ['--selftest'], tier: 'full', timeout: 3600_000, wall: 900 },
  // WS-823 (A0 29 Dec, a weak phone's garage at 3-4 fps): the garage writes no flight readout (hud() returns there, the open flyout's rows kept); flight writes them again
  { id: 'HUDQUIET', file: '_hudquiet_check.js', argv: ['--selftest'], tier: 'full', timeout: 7200_000, weight: 2, wall: 2400 },
  // WS-823 (A0 29 Dec, a weak phone's idle garage: 100-ms blocks with nothing drawn): the idle garage reads no layout without a change (menu row, warning bar, placed cards); 30 idle s counted
  { id: 'IDLELAYOUT', file: '_idlelayout_check.js', argv: ['--selftest'], tier: 'full', timeout: 3600_000, wall: 1200 },
  // MOBILE-LOOP 6 (the user via A0, 30 Nov): the garage at full resolution on the desktop too - every preset's scale the flight's only
  { id: 'GARAGERES', file: '_garageres_check.js', tier: 'full', wall: 600 },
  // WS-097 (MOBILE-LOOP 4, 29 Nov, the user: landscape is the phone's way): the manifest asks for landscape; the portrait hint lets
  // taps through but its x, goes on a turn, an x keeps it away; the lock only installed / fullscreen, a refusal silent
  { id: 'PHONELAND', file: '_phoneland_check.js', tier: 'core', wall: 30 },
  // PHONETAP (WS-239, * Garage · phone UI, 7 Dec; the user 6 Dec: "There is a feedback about the click, but no action"): the
  // phone garage (375 x 812, touch) on the T-RUEX and the Cub, tapped with REAL touch (CDP touch events: the browser makes
  // the click a finger makes, so a preventDefault or a capture that swallows it shows) - the sheet's tabs, the views, a
  // Finish control that changes the aeroplane, a knob dragged in Wear and in Shape, EDITOR_SET_VIEW, the top bar; and the
  // floating cards in portrait and landscape: the bench's in the sheet, the music line and the update pill in the view,
  // none over the tab bar. GARAGETAPS (* Garage) is the other half: every kind of control acts, phone and desktop
  { id: 'PHONETAP', file: '_phonetap_check.js', tier: 'core', wall: 600 },
  // HANDBOOK-7 (23 Dec): the real phone garage never stays on the loading screen - the handbook's file on time, missing, held
  // past the loading, throwing, and the lessons hidden; each: the screen lifts, nothing of it over the garage, a real touch reaches it
  { id: 'HBPHONE', file: '_hbphone_check.js', tier: 'core', wall: 900 },
  // WS-775 part 2 (A0 28 Dec): a lesson slider's two end words never print on each other (every chapter; 1920x806, 1366x768, a phone)
  { id: 'HBENDS', file: '_hbends_check.js', argv: ['--selftest'], tier: 'full', wall: 300 },
  // G3790-G3794 (PHONE-TESTFLIGHT): THE TEST FIELD - makeWorld's opts.flat (the ground 0, HOME alone, no water, town or
  // tree; small), the page's switches (the loader's pill, the boot, the worker, the phone's flight variant), and the Cub,
  // the Jodel and the Cessna each flying the pilot's circuit on it and arriving (the Cub's also on the analytic world: the
  // same circuit). Four flights in their own processes
  { id: 'TESTFIELD', file: '_testfield_check.js', tier: 'core', wall: 180 },
  // LAB-NEAREST-END (A0 22 Dec): on the test field, from the stand, a wind under 1.5 m/s leaves the take-off to the way out -
  // from the end beside the parking, no backtrack of the 2325 m strip; from 1.5 m/s up into the wind as before. Six rows
  { id: 'LABEND', file: '_labend_check.js', tier: 'core', wall: 420 },
  // the loading screen's brain alone (LOADING S1): the step chain, the
  // readiness aggregator, the watchdogs, in the harness's synchronous shape
  { id: 'BOOT', file: 'test_boot.js', tier: 'core' },
  { id: 'HBCLEAR', file: '_hbclear_check.js', tier: 'full', timeout: 900_000, wall: 300 },   // WS-775 (A0 28 Dec): the loading screen's lesson never falls on the progress panel (the HP's 1280 x 593: the legend over the ticker); the panel measured (boot_hb --hbPanelH); --selftest the fixed 112 px is red
  // G2251 (MAP-MENU): THE 2-D ISLAND MAP (tools/map_bake.js) - the committed picture and projection re-bake byte for byte,
  // every runway's pixels inside its footprint in the projection (and every footprint drawn), the 2 MB / 4096 px budget;
  // G2435 (MAP-INFRA): + the infrastructure (roads, zones, houses, site footprints, the tramway) against the record, which
  // composes the town (premises_cook's headless compose, ~20 s); ~35 s
  { id: 'MAPBAKE', file: '_mapbake_check.js', argv: ['--selftest'], tier: 'core', wall: 40 },
  // G1995-G1997 (HW-COVERAGE, the user's GTX 1660 Ti laptop: a 128 s garage load, 3-4 fps for 15 min, NO REVEAL): on a virtual
  // clock - the boot watchdog never lifts a chain that still lands steps (keys alone are not progress; 5x hard the last
  // resort); the runtime step-down (gfx_settings.js GFX.hw: one rung under 15 fps in the shed / on the ground, once a state,
  // never an explicit pick, never a rig / localhost / ?gfx=); the recorder's reveal with no roll-out screen. ~2 s
  { id: 'HWCOV', file: '_hwcov_check.js', tier: 'core', wall: 5 },
  // G1996 (HW-COVERAGE): A LOADING SCREEN LIFTED BEFORE ITS CHAIN ENDED, on the page in node (_page_node.js, ROUNDTRIP's harness):
  // fly (lifted at 'compile', Fly at once: the roll-out lands, the world drawn, a reveal - RED on train 35: 0 frames), stay (the
  // shed drawn while the lifted chain ends, then Fly: lands with no screen, a reveal - RED on train 36: no reveal), hard (hard
  // = 1 ms: never lifted while steps land), diag (?diag=quick to its report, the graphics restored). Four page runs ONE AT A
  // TIME (~4 GB each), ~2 min each and the diag ~6 min
  { id: 'BOOTLIFT', file: '_bootlift_check.js', tier: 'full', timeout: 3600_000, weight: 2, wall: 720 },
  { id: 'BOOTSTALL', file: '_bootstall_check.js', tier: 'full', timeout: 1800_000, weight: 2, wall: 900 },   // WS-770 (A0 28 Dec): a loading that has stopped before run() says so in plain words (the HP's 18 % in 'vendor'); the parser held on purpose, two pages; --selftest three mutants
  { id: 'WORLDRENDER', file: 'test_world_render.js', tier: 'core' },
  // the hangar prop library: baked payload vs the declared table
  { id: 'PROPS', file: '_prop_check.js', tier: 'core' },
  // THE FREIGHT LOADS (FREIGHT-ASSETS, G2405): tools/load_table.py = the baked loads + camp dressing, the in-cabin
  // ≤ ~2k level of every load, the catalogue's dims = the baked props' (props, pier, loads), credits. ~1 s.
  { id: 'LOADS', file: '_load_check.js', tier: 'core' },
  // THE TOTEM POLES (2026-09-13): the declared table = the shipped pack (a
  // cut of a staged photoscan, base + three levels) = the park generator's
  // mirror, and the park plan is a park over twenty seeds. ~1 s.
  { id: 'TOTEM', file: '_totem_check.js', tier: 'core' },
  // THE OCTOBER SCENERY (ASSETS-OCT, G2907): tools/scenery_table.py = the baked kit (landmarks, vessels, wrecks,
  // the crowd, the ALMA assembly), the cut rows within their budgets, the levels, CC BY credits, the VotV rip out
  { id: 'SCENERY', file: '_scenery_check.js', tier: 'core' },
  // THE DRIVEABLE CARS (ASSETS-OCT, G2908): tools/car_table.py = the baked parts, the data sheet's wheels /
  // wheelbase / level / steering axis / collision boxes measured and consistent, the estimates named, CC BY
  { id: 'CARS', file: '_car_check.js', tier: 'core' },
  // THE NAVAIDS AND THE SMALL UTILITIES (ASSETS-OCT, G2909): NAVAID_GEN (lazy) - the ANN DVOR/DME and the hydro
  // powerhouses build headless within budget, the FAA dimensions, the red beacon, the two-tone roof, the yard; the sites
  // at their real points with their tree-clear areas; the generator stays out of index.html
  { id: 'NAVAID', file: '_navaid_check.js', tier: 'core' },
  // THE ASSET PIPELINE'S BUDGET GATE (ASSETS-OCT, G3140-G3149): the spine's first families - the user's tents (camp,
  // CC BY, as-is + levels + KTX2) and the high-voltage pylons (infra, procedural: levels, attach points, fresh) - held
  // to their category budgets; every other prop family reported (the baseline the spine migrates)
  { id: 'ASSETBUDGET', file: '_asset_budget_check.js', tier: 'core' },
  // THE ANIMALS (2026-09-22): the declared table = the shipped skins, their
  // clip libraries and the cut levels; and the behaviours run headless
  // against the real vendor three (a herd, a pod and a flock, 900 steps).
  { id: 'ANIMALS', file: '_animal_check.js', tier: 'core' },
  // THE ANIMALS' MOTION (ANIMALS-MOTION, 15 Nov 2026; the user: "no walking animation when they turn, harsh transition
  // when they bend their heads"): a turn only ever on a gait clip, at the ground speed over a radius of the body, on the
  // spot at the stepping rate; the head never over 5 deg in a 30 fps frame through every transition the machine makes;
  // a negative control with the rules off. ~20 s.
  { id: 'ANIMOTION', file: '_animal_motion_check.js', tier: 'core', wall: 40 },
  // THE CROWD (CHARACTERS G2970): the passengers' cast and clips round-trip from media/, the run walks, queues and
  // boards them (spacing, order, the door, the fade summing to one, the seat's own pose at the end), the fade twins,
  // the wire budget, and nothing of it in index.html (~1 s)
  { id: 'CHARS', file: '_chars_check.js', tier: 'core' },
  // THE TRAM CABIN (G343): the user's cable car baked as a prop and dressed
  // from the house library - roles, metric uvs, the gasket round every
  // window, the livery on both flanks, the liveries published
  { id: 'CABIN', file: '_cabin_check.js', tier: 'core' },
  // SEATS (2026-11-02): the seat library - one order across its four tables, honest mass, every preset at every level
  { id: 'SEATS', file: '_seats_check.js', tier: 'core' },
  // THE TREE PAYLOAD (W0b). Not "does the file exist" — every fault this
  // pipeline met in the bench presented as "the tree is missing or wrong"
  // and was something else entirely, so this asserts what comes back OUT is
  // a tree: standing on y = 0, inside its own box and filling it, with an AO
  // channel that carries information and rungs that share one frame.
  { id: 'TREES', file: '_tree_check.js', tier: 'core' },
  // G1112 (TREES-NEAR): the collidable woodland on the island (no analytic treeline, the tree map's TREE class) and the
  // solver meeting a trunk at any elevation (it tested trees under y = 24 m only: never at Jolene's 31.7 m HOME)
  { id: 'TREEHIT', file: '_treehit_check.js', tier: 'core' },
  // G1470 (TREE-CRASH): the airframe yields, breaks and crashes against a trunk and never in what it was built for - the
  // load test to 5.7 g, a flown 3.8 g pull, a drop at FAR 23.473's sink and its cap, a circuit (no yield on the five validated
  // builds); a taxi into a trunk dents, a 30 m/s flight into one crashes with a wing broken; reset heals. Three builds at once.
  // G1833 (DMG-D2a): flown on THE CERTIFICATE's limits (the game's, with the layer on): the load test clean to its limit and
  // held at its ultimate, the pull read to the limit; `--physics` flies D1a's physics limits as before
  { id: 'TREECRASH', file: '_treecrash_check.js', tier: 'core', weight: 3, shards: 3, shardAlone: true, wall: 1300 },   // REDS 13 Dec: three shards (the 1800 s wall on both sides; the gate's header)   // (G2354: + the 30 m/s ensembles)
  // G1810-G1817 (DMG-D1a MEMBERS): the seams and the break groups (closed sets, in the generator and in the solver), Euler on
  // the tube members, the seam rules, spruce's ragged break, the kink floor, nothing armed parked, and the break order on
  // the bench to destruction and in the trunk flights (the first group to let go is a fitting's). Three builds at once
  { id: 'DMGMEMBERS', file: '_dmg_members_check.js', tier: 'core', weight: 3, wall: 120 },
  // G1830-G1834 (DMG-D2a CERTIFICATE): the members anchored to the loads the aeroplane is certified for (66_gen_cert.js): the
  // cases, the stamp (the gear kept, off = nothing); on the bench to limit x 1.0 no set, x 1.2 a set (a ductile wing), to
  // ultimate held, to ultimate x 1.1 broken at a joint; to destruction BROKE AT within [1.5, 1.5 m] x limit, a joint first;
  // the flown pull to the limit clean; a bad design (struts / root at half the section asked) BROKE UP. Three builds at once
  { id: 'DMGCERT', file: '_dmg_cert_check.js', tier: 'core', weight: 3, wall: 240 },
  // G1835-G1838 (DMG-D2b GEAR): the gear's own calibration (the bracket: no set at the 23.473 sink, the gear yields and
  // nothing breaks at 1.2 x, NASA 172 Test 1 breaks it, the gear first), the headroom of normal operations (the circuit,
  // a crosswind circuit, taxis on grass / a rough field / the water / a chop, touchdowns at 1.0 and 1.5 m/s: at most
  // 2/3 of the certified yield) and §7.4's gear rows (the ground loop, the porpoise, the float dig-in). Three at once
  { id: 'DMGGEAR', file: '_dmg_gear_check.js', tier: 'core', weight: 3, wall: 1800 },
  // STANDYIELD (A0 + the user's demo, 26 Dec: 'no plane may yield or break by standing'): EVERY LISTED PLANE (the player
  // lists), loaded the game's way, raw and with its certificate stamped: parked 12 s from its spawn and one normal landing
  // (1.0 m/s at V_S0), zero yields and breaks; its NEG every run (at frame 240 every node 8x its mass: the row must see a plane
  // overloaded at rest). Brutus-3 shipped five taildraggers yielding at the spawn touchdown and no gate saw it: the damage
  // gates flew the validated five only (back with the gear-only SPAWN-GRACE, 27 Dec)
  { id: 'STANDYIELD', file: '_standyield_check.js', tier: 'core', shards: 4, weight: 2, wall: 900 },
  { id: 'GEARFALL', file: '_gear_fall_check.js', tier: 'core', weight: 1, wall: 120 },
  // WILGA-GEAR (futureDesigns/WILGA-GEAR-STUDY-2026-11.md): the trailing-link oleo leg - the researched geometry, the
  // static deflection at gross, a 23.725-style limit drop with no bottoming and the reserve drop, no pogo, the trailing
  // arc, a broken leg drops, the drawn leg = the physics leg through the game's load chain, nothing else moved
  { id: 'WILGAGEAR', file: '_wilga_gear_check.js', tier: 'core', weight: 1, wall: 150 },
  // SKIS (13 Nov): the generic ski gear - absent is as today (the core before the skis, to the bit), the spec, mass /
  // price / drag, what is drawn flies, the area sets the pressure, no brakes on straight skis, the wheel-ski's selector, the
  // belly pod on the Carbon Cub end to end (tools/_skis_check.js; futureDesigns/SKIS-2026-11-13.md); SKISFLY the two
  // validation planes' circuits on the powder layer (and the PC-6 on its wheels)
  { id: 'SKIS', file: '_skis_check.js', tier: 'core', wall: 240 },
  { id: 'SKISFLY', file: '_skis_check.js', argv: ['--fly'], tier: 'full', wall: 900 },
  { id: 'SKISARDENT', file: '_skis_ardent.js', argv: ['--gate'], tier: 'full', wall: 1500 },   // SKIS-PC6: the PC-6 on its wheel-skis at the Ardent altiport (needs OBSERVATORY-SITE's mt_strip)
  // WS-252 (the user via A0, 7 Dec: the battery placed by hand, "on structure the frame can bill, never floating"): absent is
  // master to the bit (the Cub and the C172 archetypes: spec, node masses, CG); each row moves the billing on its ring's
  // four nodes, the CG by the battery's moment and the starter cable's change (1 mm); the drawn battBox within 2 cm of the
  // billed place on the firewall (its forward face) and on an aft ring, inside the ring's section (the headless cage, the join re-run)
  { id: 'BATTPLACE', file: '_battplace_check.js', tier: 'full', weight: 1, wall: 900 },
  // WS-247 (the user 7 Dec): THE WHEEL-SKIS MOVE WHEN ASKED - a garage-built wheel-ski Cub in the page, the key (Digit0) and
  // the cockpit's selector each put the skis down and up, under the physics worker (the default) and inline
  { id: 'SKISEL', file: '_skisel_check.js', tier: 'full', timeout: 3600_000, weight: 2, wall: 900 },
  // G1890-G1892 (DMG-CERTCOST): the certificate's cost - its frames (exact) and its node time per build against a budget,
  // the target (~5 s) and what is left printed; its envelope against the UNCUT certificate (the stored reference while it
  // is still this physics' answer, else computed again) to the bit; the store (IndexedDB) - a record's checks, the round
  // trip (in headless Chromium when Playwright is here: a second page load stamps from it in under 50 ms). Two at once
  { id: 'DMGCERTCOST', file: '_dmg_certcost_check.js', tier: 'core', weight: 2, wall: 300 },
  // WS-457 (the user 22 Dec: "the camera still 'sees' a hangar hitbox"): the Workshop's test flight holds nothing of the full world
  { id: 'WORKSHOP', file: '_workshop_check.js', tier: 'core', wall: 20 },
  // WS-455 (the user 22 Dec: "the phone experience is not a graphic setting, but the whole experience"): the light experience
  // offered on the welcome below the full game's minimum, switched either way from GRAPHICS, out of the full game's rungs
  { id: 'EXPERIENCE', file: '_experience_check.js', tier: 'core', wall: 20 },
  // WS-453 (the user's EliteBook, 22 Dec: the first flight at 27 % of real time while the certificate ran 270 s beside it):
  // the certificate held between its cases while the flight is behind real time (app.js certPace, bench_worker.js 'pace')
  { id: 'CERTPACE', file: '_certpace_check.js', tier: 'core', wall: 20 },
  // G1883-G1884 (DMG-WINDBREAK): the 3 m/s taxi into a trunk IN A WIND breaks no engine mount - the page's staging (settled in
  // the wind, 3 m/s, the throttle shut, a trunk 6 m ahead) in steady winds 0-10 m/s from 12 directions on the Cub, the Jodel
  // and the metal Cessna, the page's own wind (steady and the climate's gust field), the floatplanes on the water; the
  // per-substep reader changes nothing; REPORTs the page's impact speed and the trunk's offset. Three at once
  { id: 'DMGWIND', file: '_dmg_wind_check.js', tier: 'core', weight: 3, wall: 1500 },
  // G2013-G2015 (DMG-NOSE): the crushable nose (the spinner, the propeller at its hub, the nose bowl ahead of the engine's
  // nodes) and the nose's 9 g at either corner on the certificate - the stack's numbers, the corner cases and the mount's
  // mirror pairs (no limit lowered), the 3 m/s taxi into a trunk at the page's impact speed in 49 winds and 19 offsets on
  // the Cub, the Jodel and the metal Cessna (no mount comes off), one physics with DMG-DRIVE's strike, nothing in the nose's
  // reach in a circuit, the 30 m/s trunks still crash. Three at once
  { id: 'DMGNOSE', file: '_dmg_nose_check.js', tier: 'core', weight: 3, wall: 1500 },
  // DMG-FALL: every separated piece down before the flight ends - the watch waits for the solver's pieces (DMG.rest / DMG.fall), a break-up in the air
  { id: 'DMGFALL', file: '_dmg_fall_check.js', tier: 'core', weight: 3, wall: 600 },
  // G1840-G1843 (DMG-D3 CLUSTERS): a shape-matched cluster is one breakable part - the fin, the twin's rod, the floats (and
  // the twin-boom fixture, reported): its root load read off the cut equals the statics; nothing parts in normal
  // operations (the load test, the pull, the drops, a circuit, parked, the ordinary water cases); a scripted pull takes
  // each part off cleanly (its own group, rigid), the rod splits at its mid-span station, tears in twist; the water's
  // nose-ins reported. Three builds at once
  { id: 'DMGCLUSTERS', file: '_dmg_clusters_check.js', tier: 'core', weight: 3, wall: 900 },
  // G1800-G1804 (DMG-D0 INSTRUMENTS): the NaN ending is 'sim-diverged' ('broke-up' the structure's); the velocity guard (150 m/s
  // off the CG: a blown lattice that never goes NaN trips it, 200 m/s true does not; the census of what the validated builds
  // fly never near it); the per-beam plastic work sums to the total; every beam of the five builds carries its ledger
  // section; the damage view's colours (dmg_overlay.js, pure) and its switch
  { id: 'DMGINST', file: '_dmg_instruments_check.js', tier: 'core', wall: 240 },
  // G1805 (DMG-D0): A LOW FRAME RATE NEVER FAKES A YIELD OR A CRASH - TREE-CRASH's trunk crashes, three legal hard landings and
  // two water cases batched as the page batches them at 2 / 5 / 10 / 30 fps (the brief's 30 / 12 / 6 / 2 steps, and the PACE
  // block lifted out of app.js at caps 30 / 60, 1x / 2x) and through the worker host: bitwise the 60 fps run. Four at once
  { id: 'DMGFPS', file: '_dmgfps_check.js', tier: 'core', weight: 4, wall: 400 },
  // G1820-G1823 (DMG-D1b WRECK INTEGRITY): the strip component test (no live strip on two pieces after any break; one
  // broken diagonal no longer silences a bay), the refs-core (one group-free core; a fuselage cut across breaks up), the
  // SUPPORT limiters (only with damage on, slack in normal operations, the engine kept off the cabin in a severe
  // nose-in). Three builds at once
  { id: 'DMGINTEGRITY', file: '_dmg_integrity_check.js', tier: 'core', weight: 3, wall: 180 },
  // G1850-G1853 (DMG-D4a SKIN): the broken list over the worker on change (inline = worker at every step; no byte with
  // nothing broken), and the skin over a break - no live triangle on two pieces or across a broken member, none stretched
  // past 1.15 x its rest + 1 cm, on TREECRASH / DMGINTEGRITY's crash cases; damage off = the base's skin bit for bit. Three at once
  { id: 'DMGSKIN', file: '_dmg_skin_check.js', tier: 'core', weight: 3, wall: 240 },
  // DMG-D4b: what the GPU holds after a wreck is what the CPU holds (the page in node, the worker: crash -> the shed ->
  // roll-out; every drawn buffer of the flown model shadowed off the GL, GPU copy = CPU array; damage off: no extra upload).
  // The hybrid bake's folds are not made in node (no GPU bake): their heal upload is box-proved, not gated here
  { id: 'DMGUPLOAD', file: '_dmg_upload_check.js', tier: 'full', weight: 3, shards: 3, shardAlone: true, wall: 900 },   // REDS 13 Dec: three shards (the 1800 s wall on both sides; the gate's header)   // FULL since 8 Dec (the user's yes, REDS' passing-gates audit): 29.6 min a core run for a narrow check; the nightly --all runs it
  // GATE DMGCRASHUI (DMG-D4b, train 41): after a crash the crew is never drawn outside the wreck, a damaged aeroplane is not
  // certified (sim.damage().structural, the same inline and under the worker), and the card names it - worker and inline
  { id: 'DMGCRASHUI', file: '_dmg_crash_ui_check.js', tier: 'full', weight: 3, wall: 900 },   // FULL since 8 Dec (the user's yes, REDS' passing-gates audit): 10.4 min a core run for a narrow check; the nightly --all runs it
  { id: 'CRASHCAM', file: '_crashcam_check.js', argv: ['--selftest'], tier: 'core', wall: 5 },   // B22 (26 Dec): the camera after a crash - any camera input of the player's stops the wreck's drift (one row per input kind)
  // G2044-G2046 (DMG-SETTLE): a wreck's pieces lie ON the ground at rest (the user: "the pieces hover") - on the Cub, the
  // Jodel and the metal Cessna's 30 m/s trunk break-ups, 15 s: every detached piece's lowest node within +1 / -6 cm of
  // the ground (the boxes' third chords meet it at the drawn surface: 61_gen_frame `so`, 30_solver rC), its flown-snapshot
  // covering within +2 / -25 cm, the islands on a loose node released as bodies, every debris body resting HELD on its
  // drawn support points (stand-ins, 20 seeded drops each). --selftest: the bug as found goes red. Three builds at once
  { id: 'DMGSETTLE', file: '_dmg_settle_check.js', tier: 'core', weight: 3, wall: 400 },
  // G1824-G1827 (DMG-DRIVE): the drivetrain against the real numbers (reports/evidence/DMG-DRIVE/real_numbers.json, every
  // row's source printed with its 'as recalled - A0 to open' flag): Lycoming SB 369's overspeed bands in the dives (V_NE and
  // 1.1 V_D at full throttle), the graded prop strike (SB 533: nose-overs, a brush, a trunk, the bow in the water, a tip lost
  // at power and its imbalance tearing the mount), the 582's gearbox, FAR 23.361 / .363 / .371 on the mount's certificate,
  // and the negatives (the circuit, a 3.8 g pull, the brakes: nothing). Three children at once
  { id: 'DMGDRIVE', file: '_dmg_drive_check.js', tier: 'core', weight: 3, wall: 1500 },
  // NOSE-STRIKE (9 Nov, the user's report): the held brake's nose-over on the Cub and the STOL strikes the prop and reads
  // DAMAGED (DMG.noseAt names the prop for Pilot), the strike allowance by surface (10 cm grass / trees, 1 cm hard), parked
  // builds and the stick-back / nosewheel negatives untouched. One process
  { id: 'DMGNOSEOVER', file: '_dmg_noseover_check.js', tier: 'core', weight: 1, wall: 300 },
  // G1818-G1819 (DMG-SKINGPU): the wreck's skin ridden on the GPU - the shader's JS mirror on the packed data against the
  // CPU's riding (0.1 mm in the world, 1 deg) on the crash cases, the tear on read-back places against the full tear, and
  // the page's code: the GPU path only past the damage guard, no material or program touched. Three at once
  { id: 'DMGSKINGPU', file: '_dmg_skingpu_check.js', tier: 'core', weight: 3, wall: 240 },
  // G1819 (DMG-SKINGPU, the coordinator's page-level row; A0: DMG rigs run the default mode): THE PAGE in node under the
  // physics worker (dev.html?simw=1&damage=1, sim_host in a real thread, the user's Cub) - a trunk crash's breaks reach the
  // page (its dmgState), the skin break and the debris run there; --selftest: the mirror's dmgState taken away goes red.
  // One page process (~3.8 GB)
  { id: 'DMGPAGEW', file: '_dmg_page_worker_check.js', tier: 'core', weight: 4, wall: 150 },
  // G1865 (DMG-D4b WRECK DRAWN): the wreck's non-member parts (src/viewer/wreck_debris.js) on the crash cases - which leave
  // and why, every body at rest on the ground or the water, the prop strike's bend or break, the clip against the live
  // cabin, the cockpit rule; damage off (and nothing broken) = no release, the crash's bits unread. Three at once
  { id: 'DMGWRECK', file: '_dmg_wreck_check.js', tier: 'core', weight: 3, wall: 150 },
  // G1855-G1859 (DMG-WALL): one wall, no stretch - the flown snapshot's lining / beads / glazing stay on their covering
  // (out past 1 mm in at most 1 % of the place-frames), no compact part triangle past 1 %, on the validated builds' crashes
  // with the binding inherited (the old binding beside it for the report). Three builds at once
  { id: 'DMGWALL', file: '_dmg_wall_check.js', tier: 'core', weight: 3, wall: 1200 },   // (G2354: the 30 m/s rows' ensembles)
  // G3770-G3773 (DMG-LOOKS, ?dmglook=1): the frame members by material - off = master's skin bytes, the parting rule
  // (released members whole, unparted kinks), the member pool's plan and its pose (the vertex shader's JS mirror) on the
  // validated land builds' crashes. Three builds at once
  { id: 'DMGLOOK', file: '_dmg_look_check.js', tier: 'core', weight: 3, wall: 900 },
  { id: 'DMGHEAL', file: '_dmg_heal_check.js', tier: 'core', weight: 4, wall: 900 },   // G1859.8 (DMG-WALL): a wreck's tears never reach the next flight (node page); b12 (27 Dec): + the cowl's case C (three nose strikes, Fly again, the shed) ~4 min more on a worker: wall 300 -> 900
  // G1886 (DMG-DAMP): the deformation damper takes deformation, not rotation - in vacuum the five validated builds spun
  // about roll, pitch and yaw keep L about the CG (<= 1e-3 over 10 s, the damper's own share <= 1e-5), the pre-G1885
  // damper as the control reproduces exp(-0.5 t), and a plucked wingtip still rings down as before; ~3.5 min
  { id: 'DMGDAMP', file: '_dmgdamp_check.js', tier: 'core', wall: 220 },
  // G1849 (DMG-HULL): the hull's side force (G1847, slender body on the keel's draft): zero at rest and dry, linear in
  // U x v, the closed form on the step, Jones' sin b cos b into the base's cross-flow; GATE SEAPLANE's crosswind take-off
  // swept 0-5 m/s on the twin and the Cessna on floats, every failure classed (yaw loop / nose-over at the plough); a
  // 0.3 rad/s yaw kick at rest, the hump and the step against DMG-DAMP's before / after. 42 runs in its own children
  { id: 'DMGHULL', file: '_dmghull_check.js', tier: 'full', weight: 4, wall: 1800 },
  // G1809 (DMG-PLOUGH): the plough - the plough wave (G1807, shipped OFF) on the bench forced on: zero at rest and dry,
  // whole to Fn 0.5, gone by Fn 1 (on the step); the calm take-off's keel trim at the hump against the tank band (8-12
  // deg: the Cessna on floats asserted, the twin OWED), the twin with its thrust at the nose frame (an INSTRUMENT: its
  // floats trim it nose-up through the plough, so the nose-down is its thrust couple); GATE SEAPLANE's crosswind
  // take-off swept 0-5 m/s on both floatplanes and on the instrumented twin, every failure classed. 37 runs in children
  { id: 'DMGPLOUGH', file: '_dmgplough_check.js', tier: 'full', weight: 4, wall: 900 },
  // G1846 (DMG-TYRE): the tyre's side force is its slip angle's - measured in the solver per tyre class (zero at zero
  // slip, F = cN tan(beta) N linear, then the Coulomb mu N; the old law as the control), parked 30 s without jitter
  // (the old law's at-rest hold), the user's Cub's crosswind roll-out at 3 / 4 / 5 m/s held (three pilot_trace
  // children), the Jodel's and the metal Cessna's taxi turns within 0.80-1.10 of the old radius; ~6 min
  { id: 'DMGTYRE', file: '_dmgtyre_check.js', tier: 'core', weight: 4, wall: 420 },
  // G1882 (DMG-FLOATTO): the floatplanes' crosswind take-off in the chop the wind raises, flown as a high-thrust-line
  // seaplane is (G1880: the porpoise damped by both hands - the power off as the nose falls, the stick forward as it
  // rises; G1881: the into-wind bank afloat bounded) - the twin on floats and the Cessna on floats, THE PILOT, the SEA
  // lane, 0-5 m/s across in 0.5 steps: every run reaches CLIMB, no nose-over (pitch at every float contact >= -20 deg),
  // the run's swing and lane under 30; the technique never arms on a wheeled take-off. 24 runs in children, ~2.5 min
  { id: 'DMGFLOATTO', file: '_dmgfloatto_check.js', tier: 'full', weight: 4, wall: 300 },
  // G2040-G2043 (DMG-FABRIC): the covering holds the wreck until it tears - the covered panels per build, no cover tie on an
  // intact aeroplane (parked, the drop, a pull), in the crashes (the certificate stamped) every tie tension only, never past
  // its strain at break, torn by strain; the Cub's struck wing held; the page's batching changes no bit; damage off and the
  // ties off = the base's bytes; the hop carries the ties. --selftest: red with the ties disabled. Three children at once
  { id: 'DMGFABRIC', file: '_dmg_fabric_check.js', tier: 'core', weight: 3, wall: 600 },
  // G2047-G2049 (DMG-COMPOSITE): the composite build (tools/fixtures/test_copies/composite_jodel_2026-10-07.json: the Jodel in E-glass) certifies
  // (BROKE AT in the band, no set) and flies a circuit; it breaks brittle - no laminate member set in DMG-TUNE's standard
  // crashes, pieces off at 30 m/s, the shell cracked (never past 5 % + 1 cm) on more than one piece; damage OFF on the
  // base's bytes for the Cub, the Jodel and the metal Cessna. Three children at once. Carries --selftest
  { id: 'DMGCOMPOSITE', file: '_dmg_composite_check.js', tier: 'core', weight: 3, wall: 600 },
  // G2357-G2360 (DMG-SCAR): the ground's scar - nothing on an intact aircraft or with the layer off (the page's bytes); the
  // standard crashes scar the ground under their contacts (craters, gouges, the prop's slot, the sweep; at most 64), read
  // never pushed (the same bits), the hop through the worker = inline, reset restores; the grass cull exactly the footprint
  // and no program linked in a crash (the real cover ring and the decal on the real three over a fake GL). Three builds at once.
  // G2382 (DMG-SCAR2): + the join (a skipping slide one gouge, a crater only where a hard blow stopped), the resting wreck's
  // hull inside the cull, the runway's scuff readable from the chase camera, the floats' water crash scarless
  { id: 'DMGSCAR', file: '_dmg_scar_check.js', tier: 'core', weight: 3, wall: 950 },
  // G3623 (DMG-GLASS): the impact mark on the glazing - the GLSL copy in aeroskin.js = dmg_glass.js's, the rules (no mark
  // under 0.3 % set: no crazing on hard landings; never moved; at most 4), the GLSL against its JS mirror and the real
  // aeroGlass drawn in WebGL2 (headless Chromium, NOT RUN without it), the triggers on the Cub, the Jodel and the metal
  // Cessna (the taxi and FAR 23.473's drop unmarked, the 30 m/s centreline trunk marked). Three children at once
  { id: 'DMGGLASS', file: '_dmg_glass_check.js', tier: 'core', weight: 3, wall: 400 },
  // G2373-G2377 (DMG-OCCUPANT): each occupant's band after a crash (src/core/34_occupant.js) - one of five words, the
  // criteria behind it in the gate's output only: the bands by case on the validated builds (the taxi and FAR 23.473's
  // drop Unharmed, the 30 m/s centreline severe), damage off = no record, the recorder only reads, the hop once, the
  // crash card under the worker scanned for any injury word. Six builds and one page process (~4 GB)
  { id: 'DMGOCCUPANT', file: '_dmg_occupant_check.js', tier: 'core', weight: 4, wall: 900 },
  // G2353-G2356 (DMG-DETERMINISM): the same crash is the same bits everywhere - node refuses a stale generated core (the
  // "JIT" 154 / 204 was train 37's committed core); the standard crashes (taxi, nose-over, the 30 m/s trunks; damage OFF the
  // trunk and a 20 s flight) one hash under the interpreter, Sparkplug, Maglev, TurboFan; the certificate alike; and in a
  // page (headless Chromium, when present) the same hashes as node - the core's own sin / cos / pow (00_registry.js).
  // Three children at once
  { id: 'DMGDETERMINISM', file: '_dmg_determinism_check.js', tier: 'core', weight: 3, wall: 1800 },
  { id: 'DMGSCUFF', file: '_dmg_scuff_check.js', tier: 'core', weight: 2, wall: 120 },   // G2005 (DMG-SCUFF): the damage drawn where the physics put it
  // G286: the graphics settings menu - presets, the pref, the handles
  { id: 'GFX', file: '_gfx_check.js', tier: 'core' },
  // G3880-G3884 (GAME-MENUS): the browser's Back asks first - the guard armed at the first input, Back -> the box (the sim held),
  // Stay keeps the flight, Leave leaves, the tab's beforeunload; and NEVER on a rig (WELCOME.RIG, ?nogate, ?backguard=0, a frame)
  { id: 'BACKGUARD', file: '_backguard_check.js', tier: 'core' },
  // G584: the programs - the real three on a fake GL: the depth warm-up is the shadow pass's own set, two
  // boots key and link the same sources, a bake links each program once, the off-scene passes are listed
  { id: 'PROGRAMS', file: '_program_check.js', tier: 'core' },
  // WS-855 (A0 30 Dec, the take-off read): no program waited for once the world is up - a key change and the shadow pass's new depth
  // variant held at three's one wait (the new program's first getUniforms), the real three on a slow fake driver
  { id: 'KEYHOLD', file: '_keyhold_check.js', tier: 'core', wall: 60 },
  // FORK-LIGHTS lever B (23 Dec): a program whose text reads no light count is keyed without the counts (tools/three_light_key.js
  // in the vendor three): the light-free zoo links once over two light layouts, the lit ones and the traps again, every text ON = OFF
  // (?lightkey=0); its selftest's doctored twins go red. Real three on the fake GL, ~3 s
  { id: 'LIGHTKEY', file: '_lightkey_check.js', tier: 'core' },
  { id: 'CUTFOLD', file: '_cutfold_check.js', tier: 'core' },   // the crash's cut folded into the base program (its copy links nothing), ON by default (perf-lead-20); ?cutfold=0 = the old copy, byte for byte
  // G585: the cover ring's rocks and debris as batches - the same instances, reach and thresholds, a draw per batch
  { id: 'COVER', file: '_cover_check.js', tier: 'core' },   // G585 the batches; G2561 the count truncation (the picture to the pixel); G2563 the grass field (tufts, lengths, colour, tiers)
  { id: 'COVERGROW', file: '_covergrow_check.js', tier: 'core' },   // 10 Dec: plants that come late (a finer tier at take-off speed) grow in; a rebuilt block restarts no grow
  { id: 'COVERBLOCKS', file: '_coverblocks_check.js', tier: 'core' },   // COVER-BLOCKS (10 Dec): what the flown cover rings draw is a fresh planting's, at 5 / 20 / 40 m/s and on a descent; no rebuild for a cell that leaves
  { id: 'WORLDRAIL', file: '_world_rail_check.js', tier: 'core' },   // WORLD-RAIL-VEG: the world editor's vegetation rows move their settings, the look keeps them
  { id: 'TREEPACKJS', file: '_treepackjs_check.js', tier: 'core' },   // MOUNTAIN-VEG 17 Nov: the page's trees_pack.js = the json's (tools/tree_pack_js.py)
  { id: 'GRASSSIDES', file: '_grass_sides_check.js', tier: 'core' },   // GRASS-DENSE G2565: the premises' grass laws by the runways ('today' unchanged, the pave half never moves, 'sides' cut / bare / wild)
  // GRASS ON GREEN (LOOK-1 15 Nov; the user: 'everything green should get some grass'): the field grows on ground that draws green
  // (greenOf on the ground's colour), never on a runway's kill, mud, snow or the sea - on the real ring over the fake GL
  { id: 'GREENGRASS', file: '_greengrass_check.js', tier: 'core' },
  { id: 'LAWN', file: '_lawn_check.js', tier: 'core' },   // GRASS-CARDS (16 Nov): all mown grass as the bench's grass cards (cover_ring layer 'lawn'); the field steps aside, the wild grass untouched
  // G1010-G1014: the frame's WORK, counted and ratcheted - the page itself in node (dev.html's scripts, the real three on
  // a recording GL, a virtual clock): per-frame draws, uniform / buffer uploads, matrix updates, callbacks, frustum tests,
  // terrainH at the stand and the taxi (the Cub, the metal Cessna) and per boot step; tools/perf/framecost_baseline.json.
  // Two page runs in parallel child processes (weight 2; ~3 min and ~3.6 GB each on a 4-core cloud box)
  { id: 'FRAMECOST', file: '_framecost_check.js', tier: 'core', weight: 2, wall: 180 },
  // CABIN-FAR (WS-299): the cabin simplified outside the cockpit; the cockpit view draws what it did (node pages, on and ?cabinfar=0)
  { id: 'CABINFAR', file: '_cabinfar_check.js', tier: 'core', weight: 2, wall: 600 },
  // CABIN-FIRST (World 28 Dec): from the seat the aeroplane's plain opaque parts draw before the world (the depth test rejects what the cabin hides
  // before it is shaded); the sort in a vm + 4 mutants, the source, the C172's and the Cub's opaque lists in the page
  { id: 'CABINFIRST', file: '_cabinfirst_check.js', tier: 'core', weight: 2, wall: 2400, timeout: 3600_000 },   // (the fixed sample of seven, two pages at a time, A0 28 Dec)
  // SEAT-CULL (World 28 Dec, part A of the seat job): from the seat the aeroplane's rigid parts wholly outside the view are not drawn, nothing in view
  // ever left out (the fast turn); the rule in a vm + 5 mutants, the source, the C172's and the Cub's seats in the page
  { id: 'SEATCULL', file: '_seatcull_check.js', tier: 'core', weight: 2, wall: 2400, timeout: 3600_000 },   // (the fixed sample of seven, two pages at a time, A0 28 Dec)
  // GLARE-SEAT (A0 27 Dec, the user's first subject - performance): from the seat, and with the glare off, the glare casts no ray (its pair walked the cabin: +7 ms a cockpit frame); the module in a vm, a mutant, five aeroplanes' pages
  { id: 'GLARESEAT', file: '_glareseat_check.js', tier: 'core', weight: 2, wall: 900 },
  // PICK-HOVER ON (Astra's codex/cockpit-pick; World 28 Dec): the cockpit's hover pick casts the passive meshes only after a control is hit - the stock answer, the default, ?pickhover=0 the stock cast; two mutants
  { id: 'PICKHOVER', file: '_pickhover_check.js', tier: 'core' },
  // WS-299 GAUGECULL: the panel's moving parts under 4 px are not drawn outside the cockpit; the cockpit draws what it did (two node pages, ON and ?gaugecull=0, compared)
  { id: 'GAUGECULL', file: '_gaugecull_check.js', tier: 'core', weight: 2, wall: 600 },
  { id: 'ROUNDTRIP', file: '_roundtrip_check.js', tier: 'core', wall: 800 },
  { id: 'HOUSEWORKER', file: '_houseworker_check.js', tier: 'core', wall: 520 },   // C2a G830-G833: the houses generated in a worker, bit-identical to the inline build; no generation on the page's thread in the town step; a warm IndexedDB cache builds 0   // B8/B9 G1020-G1026: the one loading, the round trips keyed on their inputs, the setup screen from the rail's registry
  // PERF-WORLDBUILD (22 Nov 2026): Codex's two exact pavement short-cuts (the polygon bound, the refinement's height reuse) are
  // the default; the island built with them and without (?pavepolybound=0&pavereuse=0) is the same patch, strips, roads, aprons,
  // rails, poles and far terrain byte for byte. Two page processes one after the other
  { id: 'PAVEXACT', file: '_pavexact_check.js', tier: 'core', wall: 300 },
  // PERF-WORLDBUILD (22 Nov 2026): the strips' geometry built in the house worker (?stripw=1) is the inline build's, byte for
  // byte, on every pavement strip of Jolene and at two more soil rungs; none built on the page's thread; arrays transferred.
  // And NEAR FIRST (?nearfirst=1): the held strips stand coarse at the load, land one a task, each byte-equal to the inline
  // build, the end state one refined mesh a strip, unmerged. Two page processes one after the other
  { id: 'STRIPWORKER', file: '_stripworker_check.js', tier: 'core', wall: 480 },
  { id: 'ROADLOD', file: '_roadlod_check.js', tier: 'core' },   // ROAD-FAR-LOD (13 Dec): the merged road's index composed far/near under the far-strip law's three steps (full / coarse 450 m / auto 450 m x the view's factor); node only
  { id: 'MATONCE', file: '_matonce_check.js', tier: 'core' },   // MATONCE (23 Dec): the world's matrices walked once a frame (the mirror + the main pass; the shed's room after SHED_SHADOW.pre); node only
  { id: 'SMALLFAR', file: '_smallfar_check.js', tier: 'core' },   // SMALL-FAR (20 Dec): a guard rail, a house's trim, a yard's prop too small to be seen is not drawn (its layer, never visible); node only
  { id: 'STRIPINC', file: '_stripinc_check.js', tier: 'core', wall: 300 },   // WS-132: after a scenery edit, the strips stood again one by one = a full repaint, strip by strip; unmerged at load
  // PERF-WORLDBUILD (22 Nov 2026): the premises' patch sampled from the house worker's answers (?patchw=1) is the page's own,
  // byte for byte, every chunk read from the worker; the other families untouched. Two page processes one after the other
  { id: 'PATCHWORKER', file: '_patchworker_check.js', tier: 'core', wall: 300 },
  // GATE COMPSTEPS (PERF-WORLDBUILD, 22 Nov): the premises composed in steps (?compsteps=1) are the premises composed in one
  // task - the overlay's records, the world's aerodromes and every family built from them, byte for byte; the standing
  // premises in force until the swap. Two page processes in node, ~4 min.
  { id: 'COMPSTEPS', file: '_compsteps_check.js', tier: 'core', wall: 300 },
  // GATE TOWNSLICE (WS-857, SMOOTH-BRUTUS-5 row 6, 30 Dec): the town's late part (G2063) cut finer in flight (the slice's clock
  // asked inside a road's ribbon, a chunk's rows, a level's chunks) is the town's late part - every family byte for byte - and
  // its longest road and patch steps are half today's or less (?townslice=0). Two page processes in node, ~5 min.
  { id: 'TOWNSLICE', file: '_townslice_check.js', tier: 'core', wall: 600 },
  // PERF-LEAD (23 Nov): ?boot=garagefirst - the page without it boots as before; the background run's own logic on fakes
  { id: 'GARAGEFIRST', file: '_garagefirst_check.js', tier: 'core' },
  { id: 'XRAYLATE', file: '_xraylate_check.js', argv: ['--selftest'], tier: 'full', timeout: 3600_000, weight: 2, wall: 1500 },   // WS-774 c (the user 28 Dec via A0: "chopping off the 100 seconds"): potato and laptop link the see-through twins at the switch's first use, under a note, the garage live
  { id: 'FETCHQUIET', file: '_fetchquiet_check.js', tier: 'core', wall: 600 },   // WS-566 (23 Dec): the asset door fails a silent request (15 s, the door quiet too), never a slow one; 3 tries, then the failure; the service worker's answers and the phone garage's pilot
  // FLY-TANK (PERF-FLYLOAD, 23 Dec): the flown aeroplane carries its nose tank however slow the machine - the field page
  // shapes it at once under its screen, every snapshot waits for a pending shaping (a stale one is taken again); the
  // full game too; the tank identical to the unsliced shaping's; the still pair counts where the tank could be seen
  { id: 'FLYTANK', file: '_flytank_check.js', tier: 'core', wall: 3600 },
  { id: 'FLYPOSE', file: '_flypose_check.js', tier: 'core', wall: 600 },   // FLY-POSE (23 Dec): the flight's capture takes the crew's dressed pose, never a moment of the idle clip; the live pilot unchanged; the off switch's captures differ (teeth)
  { id: 'STAND', file: '_stand_check.js', tier: 'core' },   // A1-STAND G600-G604: the shed merged, the near registry, the exterior glass, the ring's keys
  // B10 G1035-G1039: the roll-out shot on the real three and every archetype - out past the door, the wheels at
  // distance / radius, no allocation a frame, the skip, the stand's first frame at the cut; ~40 s
  { id: 'ROLLANIM', file: '_rollanim_check.js', tier: 'core', wall: 45 },
  // SND-ROLLOUT G1715-G1717: the roll-out shot's sound - the start as the aeroplane starts (setEngine, the solver's crank, the
  // shaft law; a twin in turn, an electric powered, no engine silent), the drawn prop at the voice's rpm (against the worklet
  // offline), every field put back (the handover to the stand's idle), the shed heard where the aeroplane rolls (space.js
  // shotPose); 19 mutations
  { id: 'ROLLSND', file: '_rollsnd_check.js', tier: 'core', wall: 180 },
  { id: 'PWA', file: '_pwa_check.js', tier: 'core', wall: 5 },   // G3910 (PHONE-1b): the installed app - the manifest and its icons, the pages' link, the worker never answering the page, force sync (check / clean download: only flydiy* caches and this folder's worker, never localStorage), the menu rows, the installed-mode CSS
  { id: 'WINGSMITH', file: '_wingsmith_check.js', argv: ['--selftest'], tier: 'core', wall: 5 },   // WINGSMITH (9 Nov): the game's player-facing name from GAME_NAMES.game alone; the saves, the install's id and the storage keys untouched
  { id: 'UPDATE', file: '_update_check.js', tier: 'core', wall: 5 },   // UPDATE-NOW G1535-G1539: the "Update" pill on a differing version.json, nothing on the same build or a failed fetch, the cache-busting URL (params kept, stripped after load), the autosave before the navigation, the media worker's sweep across an update
  { id: 'UILAYER', file: '_ui_layer_check.js', tier: 'core', wall: 10 },   // G1370: the in-world helpers on the UI layer; the verbs off for the roll-out shot
  // CARDS-CORNER G3060-G3069 (the user, 12 Oct: "the certifications, the end of the flight, the crash, all of them should
  // appear in the bottom left, not hide the plane"): no result card centred in src/viewer's CSS (the scan, an allow-list of
  // the panels the player opens), the arrival / award / run cards anchored left + bottom; and Chrome (--disable-gpu, a bare
  // page with the real stylesheets) lays them in the lower-left quadrant (flight, workshop) / on the phone's sheet. ~5 s
  { id: 'CARDS', file: '_cards_check.js', tier: 'core', wall: 20 },
  // G3800 (the user's VIGNETTE): plane_thumb.js - the wiring (build order, the save / load / delete hooks, storeCard, the
  // shelves' redraw), the per-name cache by the build's hash, the baked index fetched once, draw() with no page. ~1 s
  { id: 'PLANETHUMB', file: '_plane_thumb_check.js', tier: 'core', wall: 2 },
  // PLANE-LISTS (the user 4 Nov: "so we have an exhaustive list"): builds/lists/plane_lists.json; PLANE-LIST (the user 10 Nov):
  // the classes (reproduction / story / original / wip for the player, next / legacy / archive for the dev), one row per plane, nothing deleted; the pool agrees, the Market's files stay; the All planes screen's source rows, internal for the dev only;
  // the empty stand's R1 and R2 (EMPTY-STAND-RELOOK). ~1 s
  { id: 'PLANELISTS', file: '_planelists_check.js', argv: ['--selftest'], tier: 'core', wall: 3 },
  // PICFRESH (b08, the user 26 Dec: "many planes in the picker have no picture"): sw.js answers every media file whose name carries
  // no content hash (the pictures index.json, thumbs/, heroes/, fiches/) from the network first, its cache only offline; every
  // player list row has its build file, its picture and its hero (reads the BUILT sw.js: after build.js)
  { id: 'PICFRESH', file: '_picfresh_check.js', argv: ['--selftest'], tier: 'core', wall: 10 },
  // PICADDR (A0 27 Dec, the returning player): the lists' pictures, indexes and plane lists at an address no older cache has
  // seen (PLANE_THUMB.addr: ?h=<content hash> from build.js's FLYDIY_MEDIA_H, else ?v=<build>) - an old cache-first worker heals on visit 1
  { id: 'PICADDR', file: '_picaddr_check.js', argv: ['--selftest'], tier: 'core', wall: 5 },
  // PICHEAL (A0 27 Dec, the pictures end to end): every way a plane picture goes missing closed or said - a failed index asked
  // again, a renamed plane's picture copied, storage full / a second save / a stale stand said, a broken tile healed; one 'thumb' line
  { id: 'PICHEAL', file: '_picheal_check.js', argv: ['--selftest'], tier: 'core', wall: 5 },
  // BOATLAB (the user 15 Dec, the boat lab's nine prototypes as dev cards, "they should not appear in the beta"): each card
  // loads and joins, is finite, floats level on the sea; the class 'boatlab' never reaches the beta or the player's lists
  { id: 'BOATLAB', file: '_boatlab_check.js', tier: 'core', wall: 300 },   // (A0-BOATHULL B4: a snapshot per card, each in its own process)
  // REALBAND (REAL-FIGURES made perennial, 12 Nov): the live set of tools/real_refs.js PLANES (the planes the REAL-CHECK
  // report stands behind) still flies its quick band - the airframe at MIN / TYP / MTOW, the shape, the empty mass - against
  // tools/realband_baseline.json. A meant move (physics, a refit) is accepted with `node tools/_realband_check.js --write --reason="..."`,
  // then the set re-flown for the report. Two children (weight 2), ~4 min
  // REALREFS: every reference figure states what it is, its conditions (weight, flaps, surface) and - for a reference made
  // from 12 Nov - its trail (variant, sources with url / date read / quality, each row's source); every PLANES row resolves.
  // Pure node, ~0.1 s
  { id: 'REALREFS', file: '_realrefs_lint.js', argv: ['--selftest'], tier: 'core', wall: 3 },
  { id: 'REALBAND', file: '_realband_check.js', argv: ['--selftest', '--jobs=2'], tier: 'core', weight: 2, wall: 300 },
  // G3526-G3529 (GAME-MENUS, the user 25 Oct: "any card you show in game should be draggable"): card_drag.js - the census
  // (every card-like id draggable or allow-listed with its reason), the manifest (before app.js), the gesture in a stub DOM
  // (threshold, save per key, buttons never drag, re-render / re-made cards put back, on screen, the double-click). ~1 s
  { id: 'CARDDRAG', file: '_carddrag_check.js', tier: 'core', wall: 5 },
  // G3449 FLOAT-DUP: one pair of floats in the shed along the builder's path (dev.html, headless Chrome, software GL)
  { id: 'FLOATDUP', file: '_floatdup_check.js', tier: 'full', timeout: 900_000, wall: 300 },
  { id: 'FADES', file: '_fades_check.js', tier: 'core' },   // A2-FADES G670-G673: the prop disc, the grass's grow / pre-grow / lead, the premises' rise
  { id: 'CONTACT', file: '_contact_check.js', tier: 'core' },   // A6-GROUND G1000-G1003: the pavement at terrainH where the wheels roll, the contact shadows, nothing loose on a pavement
  { id: 'TERRAINMATCH', file: '_terrainmatch_check.js', tier: 'core', wall: 240 },   // TERRAIN-MATCH G2115-G2119: the drawn ground the solver's at every stand / strip / lane / over-run (the 1 m tier under the aeroplane), the wheels on it, no budget's triangles grown
  { id: 'SHADOWSKY', file: '_shadowsky_check.js', tier: 'core' },   // A2-SHADOW-SKY G650-G655: the PCF bias under the reversed buffer + a still kernel, the craft's shadow at any height, the mirror's clip, cloud sync, the cover pass, the pause
  { id: 'BOXCRAFT', file: '_boxcraft_check.js', tier: 'core' },   // B2 BOX-CRAFT (* Garage 28 Dec 2026): the near map's 60 m box draws the craft only while a receiver deeper than the cascade's window can read it (the ground column walked down-sun to the box's depth or the world's floor; ?boxcraft=1 the old box); --selftest breaks each rule
  { id: 'FOLDWRITTEN', file: '_foldwritten_check.js', tier: 'core' },   // B4 (* Garage 28 Dec 2026): the rig-written casters in the shadow fold - folded last, a write copied bit for bit in one upload range, a replaced position attribute out of the fold, ?foldwritten=0 the old split; --selftest breaks each rule
  { id: 'CABINFOLD', file: '_cabinfold_check.js', tier: 'core' },   // B3 (* Garage 28 Dec 2026): the fold master's with CABIN-FAR's live cabin last; outside, a mesh on its buffers draws the prefix before it; ?cabinfold=0 none; --selftest breaks each rule
  { id: 'LOOKS', file: '_looks_check.js', tier: 'core' },   // B4a-LOOKS G750-G754: the patch's border (tuck + ring sink), the drawn lakes (filled / coastal), the sea's cut + grid + mouths, the texture libraries after a failed map, the cover ring's water
  { id: 'RWYKIT', file: '_rwykit_check.js', tier: 'core' },   // WS-138: the runway kit - the sock's model and its response to the wind, the pools' budget; (steps 3-5) the approach aids by the eye, the kit by class, the editor's rows
  { id: 'TURNPAD', file: '_turnpad_check.js', argv: ['--selftest'], tier: 'core', wall: 900 },   // b18 + b19 (the user 26 Dec): HOME 13/31's turning areas round and level with their ends; the Cub and the C172 taxied straight off each pad along five radials, to 40 m past the edge: no tip, no damage
  { id: 'RWYLIGHTS', file: '_rwylights_check.js', tier: 'core' },   // POLISH-1 G1066: no elevated runway light on another strip or a pavement (Jolene, the procedural world); G1415: the WWII-style fitting (elevated + flush in one geometry), the glow layer's law, one fixture + one glow draw a strip
  { id: 'LAKEBED', file: '_lakebed_check.js', tier: 'core' },   // LAKE-HOLES G1335-G1339: no lake edge has a gap - the ground is not cut under a lake (no lake discard, one far material), the bed carved under every drawn lake's water, continuous across every line, the physics' water over it
  // the external asset store (2026-09-01): referenced == present both ways,
  // no base64 creep, and index.html's size budget — mechanical at last
  { id: 'MEDIA', file: '_media_check.js', tier: 'core' },
  // THE ASSET CENSUS AS A RATCHET (G900, AS0a): no NEW flat map, byte-identical media copy, image
  // over 4096 px, JPEG normal map or material site outside the allowed files; the media writers
  // fold by content. The flat check needs python + Pillow and is skipped (never failed) without.
  // ~2 s + ~13 s of PIL decode. Carries --selftest.
  { id: 'ASSETS', file: '_asset_check.js', tier: 'core', wall: 20 },
  // THE MATERIAL LIBRARY (AS4a, G920-G924): the props / pier / animals, the trees and the strip stones drawn with
  // and without the library's sharing (and the stones' batches) on the recording GL - every part the same uniforms,
  // textures and program key, fewer materials and draws; the program keys carry no uniform value
  { id: 'MATLIB', file: '_matlib_check.js', tier: 'core', wall: 70 },   // AS4a-rest (G943): + check 6, the array shapes both ways
  // the geometry transport (G930, AS5a): every media/geo bin ONE gzip stream,
  // decoded, re-hashed against its name, its layout against every manifest
  // that names it. ~2 s. Negative-verified (its selftest runs every time).
  { id: 'GEO', file: '_geo_check.js', tier: 'core' },
  // THE SPLAT (TERRAIN FOLLOW-UP 3, 2026-09-21): RECIPE's shape, the manifest against the
  // store, the shader's ANGLE rules in node; --gpu (by hand) adds the sampler census and the fxc probe
  { id: 'SPLAT', file: '_splat_check.js', tier: 'core' },
  // THE ONE GROUND LIBRARY (G912, AS2): the table's files, the cooked layers = what the old canvas code packed in
  // Chrome (per library and key), the keys and their order, the cook re-run in memory (python + Pillow), no canvas
  { id: 'GROUNDLIB', file: '_groundlib_check.js', tier: 'core' },
  { id: 'KTX2', file: '_ktx2_check.js', tier: 'core', wall: 120 },   // AS3 G918: every KTX2 file decodes (the page's transcoder, in node) and is its raw plane within the role's PSNR; the page's KTX2 path and its fallback
  // THE BUILD FILE (G63): save -> load -> editor -> join -> resolved spec.
  // ruling 4 promised this battery a loading gate and it never had one.
  { id: 'BUILD', file: 'test_build.js', tier: 'core' },
  // AEROSKIN (G67): the declared finish + role tables against the cage's own
  // section list, and the r186 spellings the shader stands on (W0.5a)
  { id: 'SKINMAT', file: 'test_skinmat.js', tier: 'core' },
  { id: 'TAILSKIN', file: '_tailskin_check.js', tier: 'core', wall: 90 },
  // LIVERYREACH (G1320): the base-colour pick reaches every section of the
  // stock Cub, Jodel and Cessna that wore the old base, the rudder included
  { id: 'LIVERYREACH', file: '_livery_reach_check.js', tier: 'core' },
  // THE LIVERY STAYS WITH ITS AEROPLANE (G775): build A then build B (and
  // back) — B's finish, every section's material and the marking block equal
  // a clean load of B; the pool key covers every dial
  { id: 'LIVERY', file: '_livery_check.js', tier: 'core' },
  { id: 'LIVERYFRAME', file: '_livery_frame_check.js', tier: 'core' },   // WS-105: the garage's and the flown livery frame are one (the Chinook, the Carbon Cub, the Petrel)
  { id: 'STICKERFIT', file: '_stickerfit_check.js', tier: 'core', wall: 90 },   // WS-071: every certification sticker on the fin's marking faces, 1-7 worn, every bundled card (~80 s)
  // LIVERY-MANAGER (the user 13 Nov): a plane's saved liveries - the cert key blind to them and seeing the paint job, a swap
  // never moving the airframe or its masses, the library's operations, the envelope latent. ~10 s
  { id: 'LIVERYSET', file: '_liveryset_check.js', argv: ['--selftest'], tier: 'core', wall: 30 },
  // LIVERY-TEXT (9 Nov): six text pieces a plane in six faces fetched on first use - the slots, the pages, the stand-in
  // and the arrival, no synthesised style, the official builds unchanged, the files and their licences
  { id: 'LIVERYTEXT', file: '_livery_text_check.js', tier: 'core' },
  // THE LIVERY STICKERS (LIVERY-STICKERS, 9 Nov): the twelve Alaska marks - the cutter-ready art, the game's copy the
  // cutter's (raster-compared), every row absent at default, the official builds unchanged and saved back byte for
  // byte, the placement and the sides, the draw on a recording canvas, the lazy file; --selftest
  { id: 'LIVERYSTICKERS', file: '_liverystickers_check.js', tier: 'core', wall: 60 },
  // THE STROKE (LIVERY-STROKE, 14 Dec): the kit's line that narrows, turns a corner (sharp outside, rounded inside) and
  // widens until it swallows the cowl - its polygons, the corner, the mirrors, the whitelisted formula parser (a refuse
  // table), every saved build's kit layers byte-identical to pre-stroke master, the chequer's 64 x 64
  { id: 'LIVERYSTROKE', file: '_livery_stroke_check.js', tier: 'core', wall: 20 },
  // TEN LAYERS (LIVERY-10, 16 Dec): 22 slots of three vec4, where layers 6-10 are drawn (a page the aeroplane leaves unused, cut
  // in four when they run out) over every combination, nothing dropped, the packing, a page changing hands; eleven mutants
  { id: 'LIVERY10', file: '_livery10_check.js', tier: 'core', wall: 30 },
  // THE WEATHERING (G345): the module's GLSL rules, its tables, its load order
  { id: 'WEATHER', file: '_weather_check.js', tier: 'core' },
  // THE SURFACE FIELD (G66): the coordinate AEROSKIN tiles and structures on
  { id: 'SURF', file: '_surf_check.js', tier: 'core' },
  // THE LIGHT RIG (this chantier): the contract, the census, the switchboard,
  // and the specific lines whose removal brings back "the aeroplane is lit
  // from below" — which has been reported three times, each time by a
  // different KIND of source that no switch could reach.
  { id: 'LIGHT', file: '_light_check.js', tier: 'core' },
  // CABIN-CRAFT (2026-11-02): WHERE THE CABIN LAMPS SIT - the validated builds, a bubble, a skylight and the user's
  // twin through the load door: no lamp on, under or beside glass; each on its expected rung (roof / bulkhead /
  // shoulder) and on that rung's surface
  { id: 'CABINLAMP', file: '_cabinlamp_check.js', tier: 'core' },
  // EDITOR-BUGS (G2780-G2789, the user's slider review of 10 Oct): the glass centre wears the cabin's glazing, the
  // tundra is a torus, every tail cone has its zone (the mirrored pod's too), the Mosquito's whole-cabin shoulder,
  // and the comment strip the source-scan gates share is a lexer. Seconds.
  { id: 'EDBUGS', file: '_edbugs_check.js', tier: 'core' },
  { id: 'GARAGEBUGS', file: '_garagebugs_check.js', argv: ['--only=node'], tier: 'core', wall: 60 },   // WS-148 (1 Dec): the yoke's height row moves the collar and the wheel together; unset = today; a centre stick's `stick up` moves its floor fitting
  { id: 'GARAGEBUGS-PAGE', file: '_garagebugs_check.js', argv: ['--only=page'], tier: 'core', wall: 720 },   // (TANK-LOOP 2 Dec: + its own garage, ~4 min)   // WS-147 (1 Dec): in the real garage (plane_shot's page, SwiftShader) no view toggle moves on select / edit / livery tab / rebuild, all on and all off (~2-4 min)
  { id: 'BETA', file: '_beta_check.js', tier: 'core', wall: 900 },   // BETA (3 Dec; BETA-TRIAGE 3 Dec: the list's row 1 on a fresh profile in both modes, every picker, the beta rows' pictures current and resolving, the plaque's Retake picture): the beta testers' game (beta.html / ?beta=1) - the menu trimmed to Sandbox + Settings, the plane list = builds/lists/official_planes.json in order, no candidates, a fresh profile's canon Cub; the normal page unchanged (two real-garage boots, ~3-4 min)
  { id: 'HISTORY', file: '_history_check.js', argv: ['--selftest'], tier: 'core', wall: 2 },   // HISTORY (EDITOR-WINS 1a, the user 6 Dec): the garage's undo / redo / History - the 50-step cap, a group = one step, the merge, remove-middle keeps the later steps, a conflict asks, one build per undo / jump / removal, no timer; the wiring (build list, top bar, garage load / commit, Ctrl+Z)
  { id: 'HISTPENDING', file: '_history_pending_check.js', tier: 'core', wall: 2 },   // HISTPENDING (Astra, the Undo fix, 25 Dec): Undo right after an edit (before the recording timer), redo dropped by a new edit, the QUICK item's state; ONE toolbar repaint an edit (a 60-tick drag repaints once)
  { id: 'PRECISE', file: '_precise_check.js', tier: 'core', wall: 120 },   // PRECISE (EDITOR-WINS 1b, the user 6 Dec): Shift = a tenth of the drag, the arrow keys one step, a typed value past the range accepted amber + listed by the bench, the hard limits (no negative from 0, no 0 from above 0); one real-garage boot
  { id: 'BUGPILL', file: '_bugpill_check.js', argv: ['--selftest'], tier: 'core', wall: 2 },   // BUGPILL (EDITOR-WINS 1d, the user 6 Dec): the bug pill - zero cost until clicked, one mark a click + its note, the FPS meter, Export my log
  { id: 'GARAGETAPS', file: '_garagetaps_check.js', tier: 'core', wall: 300 },   // GARAGETAPS (WS-239, the user 6 Dec: 'the button issue is the case for all garage UI' - 1c's second setView shadowed the tabs'): two real-garage boots (phone with touch, desktop); every kind of control tapped at its centre acts, no page error, no layer over a control
  { id: 'REFLOCK', file: '_reflock_check.js', argv: ['--selftest'], tier: 'core', wall: 3 },   // REF-LOCK (the user 21 Nov): a locked row shows no slider
  // THE FITTINGS (G81-G85): GEN_ACCESS resolved against the built skin, and
  // the geometry that lands there. Every fitting on its own skin, one per
  // flank, snapped to real structure, standing OUT, no two in one place, and
  // still asking for the same fittings after a save. Placed over six SHAPES x
  // five SPECIFICATIONS, because the shapes alone never build an IFR
  // wing-tank aeroplane and that is where the collisions were.
  { id: 'FIT', file: '_fit_check.js', tier: 'core' },
  { id: 'HANDLE', file: '_handle_check.js', tier: 'core', wall: 400 },   // DOOR-HINGES-2: no handle on the glass, every build file and card
  { id: 'PILLAR', file: '_pillar_check.js', tier: 'core', wall: 300 },   // PILLAR-ANCHORS: the pillars are the anchors, the doors open (the swing sweep's ruler, snap-off identity, the snapped placements)
  // FITTINGS-MANUAL (2026-10-27): every fitting placeable BY HAND - on the Cub through the layers headless: no hand
  // row and every row reset to auto place identically (and the save carries none), each hand-placed fitting read
  // back off the sheet's own triangles (on the skin, at the asked fore/aft and height), 10 mm asked moves 10 mm (no
  // snap), a fitting the table does not fit here drawn only once placed, the rows in the normal panel (~10 s;
  // --selftest)
  { id: 'FITMANUAL', file: '_fit_manual_check.js', tier: 'core' },
  // THE RAY INDEX (G1281, GARAGE-LAG): three's Mesh raycast answered from a per-geometry hierarchy must give three's
  // own hit list - both ways on ~3 200 rays (random, axis-aligned, grazing at vertices and edges, inside, near/far)
  // over indexed, non-indexed, transformed, instanced meshes and a sliver soup; the meshes it must leave alone take
  // three's walk; an edited geometry is re-indexed. Under a second.
  { id: 'RAYINDEX', file: '_rayindex_check.js', tier: 'core' },
  // G1445 (GARAGE-INSTANT): a drag's previews end on the plain build's aeroplane (the page in node, the Cub and the
  // metal Cessna, twelve rows: a kept sheet's layer rows, the cage's deformed rows, the sheet's detail rows)
  { id: 'INSTANT', file: '_instant_check.js', tier: 'core', wall: 1400 },   // WS-554 A: + thrX, stickX (two rows, ~2 x 55 s)   // G2228: measured ALONE 13 Oct 1 078 s (the Cub 404 s: boot 89 + 13 rows ~20 s; the metal 674 s: boot 108 + 13 rows ~36 s) - no slow row, the old 480 was stale
  // DRAGPAUSE (A0 + Perf Lead 27 Dec, ASTRA-SLIDER run 1): no whole build under a held hand; the exact aeroplane on release, on
  // CAGE_UI.settle() (save / slot load / flight capture), after an undo; ?dragpause=1 the old pause (the Cessna, roof y)
  { id: 'DRAGPAUSE', file: '_dragpause_check.js', argv: ['--selftest'], tier: 'core', wall: 300 },
  // PERF-SLIDERS (23 Nov): GATE INSTANT's check where the Cub and the metal Cessna cannot see - a twin with its engines and
  // its retracting gear on the wing (the DC-3-alike: its wing span's release left the engines' layer one build behind)
  // a hull with a pylon engine (the Super Petrel) and the Cub; six rows each, the main gear's station along the fuselage
  // among them (a row that turns the sit: the Cub's tank, the limbs) - _instant_rel_check.js
  // (A0, 23 Nov: 1 405 s alone was the battery's longest chunk - one aeroplane a shard: the DC-3 ~7 min, the Petrel ~13, the Cub ~4)
  { id: 'EDITFASTEQ', file: '_editfast_eq_check.js', tier: 'full', shards: 4, shardAlone: true, wall: 1500 },   // EDIT-FAST (23 Dec): the station buckets answer as the full walks, bit for bit, on 40 sliders of each of four aeroplanes (--all: every slider); shardAlone (24 Dec): one aeroplane a shard, each with its own timeout - the four in one --jobs=1 process were cut at 1800 s (DC-3 alone ~1130 s)
  { id: 'INSTANTREL', file: '_instant_rel_check.js', tier: 'full', shards: 3, wall: 900 },   // FULL since 8 Dec (the user's yes, REDS' passing-gates audit): 12.2 min after reds-17 a core run for a narrow check; the nightly --all runs it
  // PERF-SLIDERS: A DERIVED READ GIVES THE AEROPLANE THE RAW READ GAVE (CAGE_CHAIN.derived: the dash's gear selector asks
  // "do the mains stand off the centreline", the crew layer no longer re-runs on every tick of the gear's station) - per
  // aeroplane and derived row, three walks from the same aeroplane (ON, OFF, OFF: the two OFF name the noise), the scene's
  // fingerprint and the resolved spec; core: the DC-3-alike and the Super Petrel, full: every aeroplane a player can open
  { id: 'DERIVED', file: '_derived_check.js', tier: 'core', shards: 18, shardAlone: true, wall: 2400 },   // REDS 16 Dec: an aeroplane a process, 18 shards (the gate's header) - one process for the list was killed by memory on 16 GB and overran 1800 s
  // PERF-SLIDERS: the dash's gear selector placed by the cheap search (_panel_gen.js placeGear: the plate's outline asked
  // once a column) stands where the plain search put it - 2 000 random dashes, the old function kept in the check
  { id: 'PANELGEAR', file: '_panel_gear_check.js', tier: 'core', wall: 120 },
  // WS-492 (the user 22 Dec: "all inside controls are clickable, appear when their counterpart is selected only"): the
  // picks (engines 2-4, the blue handle, the hand brake's grip) fire their actions and move the sim; no fuel selector on a
  // battery build, no parking brake where no wheel brakes; a full plate's gear selector under it (the Risen, the LS4-alike)
  { id: 'COCKPITCTL', file: '_cockpit_ctl_check.js', tier: 'core', wall: 600 },
  // G2071 (GARAGE-LAPTOP): the shed's shadow cache (shed_shadow.js) draws what the full pass draws - per light, the bake's
  // casters + the live pass's == the full pass's, each once (at rest, a prop moved, a prop hidden, a lamp moved, the key
  // held by the day's step); retro's shed frame under 40 % of the full pass's draws (the page in node, the Jodel)
  { id: 'SHEDSHADOW', file: '_shedshadow_check.js', tier: 'core', wall: 150 },
  // G2074 (GARAGE-LAPTOP): the garage room's shell merged by material (hangar.js mergeRoom, render_world mergeShell's rules)
  // is the same room - the same oriented world-space triangles per material, casts and order as its sources swapped back
  // live; >= 300 fewer draws; every dressable part still worn; the exterior and opts.merge false untouched
  { id: 'ROOMMERGE', file: '_roommerge_check.js', tier: 'core', wall: 150 },
  // G3630 (HANGAR-VIEW): the view out of the garage door is the world - the capture's faces and the lookup one convention,
  // the distance resolve inverts three's depth, the boot / return / lights / outdoors seams, no GPU readback
  { id: 'HANGARVIEW', file: '_hangarview_check.js', tier: 'core', wall: 30 },
  // GARAGE-VIEW (22 Nov): the cooked world out of a hangar's door is TODAY's world - every pack's sheds stand where the record
  // puts them and its signature is the record's rev (a miss names the pack to cook again), the scene whole and under its budget,
  // placed by the shed's true yaw, the room's hand-drawn outdoors down while it stands
  { id: 'GARAGEVIEW', file: '_garageview_check.js', tier: 'core', wall: 15 },
  // G2111 (GARAGE-LAPTOP): the flown model hidden behind the editor's cage is not deformed in the garage - two deterministic
  // pages (the skip, the old every-frame pose) hold bit-identical skins when it is shown for a call and on the stand after
  // the roll-out; the idle garage uploads no more skin than before
  { id: 'WALKSKIP', file: '_walkskip_check.js', tier: 'full', weight: 2, wall: 900 },   // walk-skip, ON by default (mwfix-2 28 Dec; ?mwfix=0 off; PERF-LEAD 15 Dec): the standing scenery out of the matrix walk; doors, trams, LOD swaps, late parts, a broken plane as before (node page)
  { id: 'POSEHIDDEN', file: '_posehidden_check.js', tier: 'full', wall: 300 },   // FULL since 8 Dec (the user's yes, REDS' passing-gates audit): 5.6 min a core run for a narrow check; the nightly --all runs it
  // WS-596 (A0 25 Dec): THE SKIN'S POSE TOLERANCE NEVER SHOWS - three node pages in lockstep (the game, ?posetol=0, the tolerance
  // widened x30 as the negative control) over a taxi, an orbit -> cockpit switch, a pause, photo mode and a hard landing
  { id: 'POSETOL', file: '_posetol_check.js', tier: 'full', wall: 1200 },
  // THE CONTROL HARDWARE (G241): every control surface's nose turns INSIDE
  // its cove instead of through the wing — measured off the emitted vertices,
  // station by station, which is the clearance at every deflection because a
  // rotation does not change a radius — plus the declared travel, the
  // Fowler's own translation, the hinge table's bounds and that every shape
  // in _hinge_gen draws. ~7 s (five headless scenes). Negative-verified (--selftest).
  { id: 'HINGE', file: '_hinge_check.js', tier: 'core' },
  // NO CLIPPING (the fitment study, P0, 2026-09-12): every drawing layer run
  // headless over four builds, every fitting vertex measured SIGNED against
  // the drawn skin triangles — at rest, at full control travel both ways,
  // under a wing-flex envelope and (twin booms) a tail-anchor throw — plus a
  // fitting inside another layer's solid. A baseline of known reds
  // (fixtures/clip_baseline.json) makes it a ratchet: red only for a NEW or
  // deeper finding; `--rebase` after a chantier clears some. ~9 s.
  { id: 'CLIP', file: '_clip_check.js', tier: 'core' },
  // THE WING'S SHAPE (G67.1): thirteen wings frozen as digests over every
  // position, uv and binding weight, so the wing could leave 63_gen_skin.js
  // without changing by a millimetre. Sub-second, and it stays in the battery
  // afterwards — the wing is the aeroplane's, and nothing should move it by
  // accident.
  { id: 'WINGSPLIT', file: '_wing_split.js', tier: 'core' },
  // ---- THE CAGE'S OWN CHECKERS (G67.1) ------------------------------------
  // These five have existed for chantiers and were never in the battery: each
  // was written as the verdict for its own bench and then left to be run by
  // hand, which means "green" has never included them. They come in now
  // because THE OLD GENERATED SKIN IS BEING DELETED, and GATE GEN's
  // assertions about the old aeroplane's fuselage, cowl, engine, tail and
  // wheels go with it — this is where that coverage actually lives, on the
  // geometry the aeroplane is built from today rather than on a mesh nobody
  // sees any more. Promoting them is the replacement; a quietly smaller GATE
  // GEN would have been the alternative, and it is not one.
  //
  // All five are under 3 s: they measure generators, not flights.
  { id: 'CAGEFIT', file: '_cage_fit.js', tier: 'core' },      // the cage vs its 3 reference OBJs
  { id: 'FRAMES', file: '_frames_check.js', tier: 'core' },   // T2.1: the frames — corpus identity, locality, follow, migration, profile
  { id: 'KNIFE', file: '_knife_check.js', tier: 'core' },     // T2.2: the drawn windows — corpus identity, watertight, shapes, rows, refusal, glazing
  { id: 'INTERIORCUT', file: '_interiorcut_check.js', tier: 'core', wall: 30 },   // WS-084/125 (EDITOR-WINS 8, 30 Nov): the cabin's lining meets every drawn window on its true outline (rays through the skin round the panes find the lining behind; list:50, list:61, list:8) and no headliner slab hangs under the glass (~18 s; --selftest)
  { id: 'BUGBATCH', file: '_bugbatch_check.js', tier: 'core', wall: 60 },   // EDITOR-WINS 9 (30 Nov, the user's bug batch): WS-008 the four open-pit cards draw a dash, at the PILOT's pit (the Tiger Moth's rear one); WS-058 a cabin tank saved as a strut pod bills the box it draws and a taller tank draws taller; WS-047 a half-width row reads the whole width (the Mini-Max: 0.52 m, not 35 cm)
  { id: 'HANDBOOK', file: '_handbook_check.js', tier: 'core', wall: 40 },   // BUILDERS-HANDBOOK-1 (16 Dec): the loading screen's 30 chapters - build list, ids, titles, legends, pictures named <-> present, plane outlines, the boot hooks, the stylesheet's reach; HANDBOOK-5: its own file in a browser - late, missing, offline, hidden = no request (~25 s; --fit: tools/handbook/hb_fit.js, every chapter at 13 screen sizes)
  { id: 'DRAFTING', file: 'drafting/dt_check.js', tier: 'core', wall: 6 },   // FIT-PROCEDURE: the drafting table's own checks and the PC-6 fitted to its reference (4 s)
  { id: 'QSPARITY', file: '_qsparity_check.js', tier: 'core', weight: 3, wall: 40 },   // QUICKSHOT-ONE 15 Nov: the table and quickshot measure the same PC-6 (frame, every key measurement, the score), --sheet writes the projection; the garage's level 2 and the load door's moves said (~15 s, three quickshot children)
  { id: 'QSCUT', file: '_qscut_check.js', tier: 'core', weight: 1, wall: 20 },   // 16 Nov, the user: "cut views with the pilot and the controls shown": quickshot --cut side on the Cub draws the pilot, seats, controls, panel and the sheet's dash whole, the rest clipped with a section line (~13 s, one quickshot child)
  { id: 'WORKBENCH', file: '_workbench_check.js', tier: 'core', wall: 1 },   // A0 15 Nov: the workbench's rows and skills name tools that exist
  { id: 'COMMITHYGIENE', file: '_commit_hygiene.js', tier: 'core', wall: 2 },   // A0 15 Nov: no built files in source commits, HANDOVER CRs, line endings, final newlines, index chunks, the exports union
  // WINDOWS-FREE (2026-10-27): the free quad window - an unplaced quad is its rectangle, the Cub's quad rear window cut
  // watertight with each corner where it was put (read off the cut loop), its fore part on the old window's, a concave
  // and a crossed quad refused with their reason, the corners saved exact and absent from every other save (~20 s; --selftest)
  { id: 'QUADWIN', file: '_quadwin_check.js', tier: 'core' },
  { id: 'FIN', file: '_fin_check.js', tier: 'core' },         // fin + stab vs the sketch
  { id: 'COWL', file: '_cowl_check.js', tier: 'core' },       // the cowl, and the engine inside it
  // G2880 (NACELLE-LAG): a wing-mounted engine stands on THIS build's wing - card A then card B equals card B fresh
  // (the engines, the cowls, the flown spec, CG and SM, to the bit) on three wing-engine pairs, the validated builds
  // register no early reader, the doctored tree (CAGE_WING_EARLY.publish stood down) must reproduce the lag; ~2 min
  // (8 headless processes, its own pool of 4: weight 4)
  { id: 'NACLAG', file: '_naclag_check.js', tier: 'core', weight: 4, wall: 120 },
  { id: 'ENGMESH', file: '_eng_mesh_check.js', tier: 'core' },// the engine's own health + ledger
  { id: 'ENGHEADS', file: '_engheads_check.js', argv: ['--selftest', '--no-page'], tier: 'full', timeout: 900_000, wall: 120 },   // the user 21 Dec: the flat engines' cylinder plates, sourced, on their axes, editor rows; the heads' finish row (1-7, A, selftest; heads-3: the page's 8 is ENGHEADS-PAGE)
  { id: 'ENGHEADS-PAGE', file: '_engheads_check.js', argv: ['--page-only'], tier: 'full', timeout: 2400_000, wall: 600 },   // heads-3 (A0 23 Dec): ENGHEADS's 8 alone - the heads' row in the Finish page and the build written back, two page boots in node (cut at 900 s inside ENGHEADS on a 4-core cloud box)
  { id: 'JOIN', file: '_join_check.js', tier: 'core' },       // editor -> spec -> a buildable aeroplane
  // G2640 DESIGN-TRUST: WHAT FLIES IS WHAT IS DRAWN - every flown aero strip (wing, stab, fin) against the drawn sheet
  // cut at its station, through the page's own join headless: the validated five, the user's mosquito repros (a
  // turtledeck pod) and synthetic variants on the cage dials (boom +-, fin swept, turtledeck, rod level/inclined); a
  // doctored fin and stab must go red. ~15 s.
  { id: 'GEOPARITY', file: '_geoparity_check.js', tier: 'core', wall: 20 },
  // G3050 GEOM-FIXES (CONFIGURATIONS §9, the user's WYSIWYG): THE WING ROW IS THE WING DRAWN AND FLOWN - the editor writes
  // every wing row back to the resolved wing (both planes; §9's tip, span, fore/aft + tip offset, crank, centre width,
  // flap span, up/down), the layer draws the station and root heights inside the flown envelope; a 400-build sweep, the
  // validated builds bit-identical in flight, the rows' ends through the page chain headless, a self-test. ~8 s.
  { id: 'WINGROWS', file: '_wingrows_check.js', tier: 'core', wall: 15 },
  { id: 'TIPROW', file: '_tiprow_check.js', tier: 'core', wall: 60 },   // WS-274: the tip row's write-back never outdates a certificate
  // G2640: THE DESIGN CHECK (64b_gen_design.js, genShakedown's `design`, the bench check's rows): no FAIL on the
  // validated five; doctored designs fail on their own row with a fix; fin / dihedral / tail-arm sweeps point the right
  // way; data + determinism + the bench renders it; the shell boom against the drawn shell. ~140 s. DESIGNSIM (full): the predicted spiral root against the sim
  // flown hands off (the Cub, the mosquito), ~3 min.
  { id: 'DESIGNCHECK', file: '_designcheck_check.js', tier: 'core', wall: 150 },
  { id: 'DESIGNSIM', file: '_designcheck_check.js', argv: ['--only=sim'], tier: 'full', wall: 200 },
  // WS-333: EVERY PROPELLER CLEARS THE GROUND AT REST (the joined Beaver's disc sat in the ground: a taxi's prop strike
  // shook its mount off); the known-short cards pinned by name to WS-335. ~2 min
  { id: 'PROPCLEAR', file: '_propclear_check.js', tier: 'core', wall: 180 },
  // THE RESOLVED SPEC IS A FIXED POINT AND THE CORNERS ARE THE STAND (SPEC-FIXPOINT G1550, the 2026-10-04
  // review's A2 / A3 / B8 / B9 / B13 / E1-E3): GEN_FIELDS against GEN_DEFAULT and clampSpec; clamp idempotent;
  // resolve(resolve(s)) == resolve(s); buildGen leaves its input alone and rebuilds def.spec; the six CG corners
  // the same lattice as the stand - on the five validated builds and an offset / envelope / null corpus; and the
  // page's join headless, on -> off -> commit through the garage's merge, back to never-on. ~70 s (the joins).
  { id: 'SPECFIX', file: '_specfix_check.js', tier: 'core', wall: 75 },
  // NODE FLIES THE GAME'S AEROPLANE (G1985-G1989, JOIN-PARITY): tools/_load_build.js - the page's load chain under node
  // (the join, the energy layer's tanks, the pilots' characters) - against the real page's spec for the five validated
  // builds (tools/fixtures/join_parity_page.json, tools/join_parity_page.js), def to def to 1e-9; the file as written
  // differs; the chain is pure; a save is a fixed point; every loader of a validated build goes through it. ~40 s cold.
  { id: 'JOINPARITY', file: '_joinparity_check.js', tier: 'core', wall: 60 },
  // OPEN-ORDER (REDS for seaplanes, 10 Dec): an aeroplane is the same whatever was open before it - the official list opened in
  // order and in reverse in one page (the LS4 kept the last engine: refused after the Petrel, flown 2.2 kg heavier and its CG 12 mm forward after the Cub)
  { id: 'OPENORDER', file: '_openorder_check.js', tier: 'full', shards: 4, shardAlone: true, timeout: 5400_000, wall: 1500 },   // REDS 28 Dec: --jobs=1 ran it whole and cut it at 1800 s (firstseed-4n NOT READ); whole it takes 2753-3258 s on the cloud (openorder-ab, openorder-shard-1b), so its 4 shards run one after the other, each with its own cap (5400 s, A0: workers differ by more than the 10 % of air 3600 left over the whole)
  // CREW-LOAD-BACKOFF (GPS-STALL, 2 Nov): a character that fails to load rebuilds the aeroplane ONCE (G1985's settle) and
  // then retries on a clock (2, 4 ... 60 s), not on every build - the old loop rebuilt it every ~280 ms in flight. The
  // page's crew + character layers headless, the user's Cub, an asset door that fails / lands late; a mutant self-test. ~20 s
  { id: 'CREWLOAD', file: '_crewload_check.js', tier: 'core', wall: 25 },
  // CREW-SEATS (G2715, the game): the crew layer seats an accepted job (its passengers live, the chairs it took out and
  // the build's occupants it leaves ashore off the layer) - the stand, the snapshot and the flown mesh follow, the spec
  // stays the build's. The page's load chain on the metal Cessna, four jobs, a probe; ~1-2 min
  { id: 'CREWSEATS', file: '_crewseats_check.js', tier: 'core', wall: 300 },
  { id: 'CREWSYM', file: '_crewsym_check.js', argv: ['--selftest'], tier: 'core', wall: 300 },   // KNEE-SYM (the user 23 Nov): the pilot's knees mirror, the aeroplane turned or not
  // G134: the custom engine — thermo laws over the registry, the clamp
  // door, and the row reaching the frame; ENGID is the identity ruling
  // (untouched preset = the certified row; deviated = modified/custom)
  { id: 'ENGINE', file: '_engcustom_check.js', tier: 'core' },
  { id: 'ENGID', file: '_engid_check.js', tier: 'core' },
  { id: 'GARAGEIDS', file: '_garageids_check.js', argv: ['--selftest'], tier: 'full', shards: 2, timeout: 2_700_000, wall: 1500 },   // ONE ID, ONE NAME (A0 + the user, 21 Dec; WS-417, WS-447): every garage page, piston + electric: no id twice, no shared section name twice, a heading folds its own section, the engine id on the family flown
  // ENGINE-DIALS (9 Nov): every registry engine a point on the custom engine's dials, to the bit; every official
  // propeller on the cowl page's rows; a custom engine inherits nothing from its fallback key
  { id: 'ENGINEDIALS', file: '_enginedials_check.js', tier: 'core', wall: 3 },
  // 2026-09-03: an "applies once" starter fires on a ROW change, never on a
  // LOAD — the engine preset and the cowl-for-architecture, and the three
  // doors that replace P
  { id: 'STARTER', file: '_starter_check.js', tier: 'core' },
  { id: 'FLOATKIT', file: '_floatkit_check.js', tier: 'core' },   // G3445: the float kit (the seaplane propeller in / out, the card)
  // FLOATCG-FIX (A0 25 Dec): a floatplane's station stands still - the PC-6 on Wiplines identical from its third plain build,
  // saved and opened again where it stood, a saved station (the PA-18) never moved; three editor pages (~5 GB each, alone)
  { id: 'FLOATCG', file: '_floatcg_check.js', tier: 'core', shardAlone: true, wall: 1800 },
  // WS-784 (A0 + * Planes 28 Dec): a floatplane built twice is the same bits - every floatplane of the plane list, as loaded
  // (the third and fourth builds) and after an edit reached three ways (the canon); one editor page a card (~5 GB, alone)
  { id: 'FLOATBITS', file: '_floatbits_check.js', tier: 'core', shards: 4, shardAlone: true, timeout: 7200_000, wall: 3600 },   // (11 pages, ~800 s each on the cloud: 4 shards one after the other under --jobs=1, each capped at 7200 s - REDS 28 Dec, the master column cut at 4000 s after 5 cards)
  // 2026-09-03: what you SAVE is what is on the stand. The shelf's spec was
  // a cache of the editor that only a roll-out refreshed.
  { id: 'SAVE', file: '_save_check.js', tier: 'core' },
  // THE CARD CONTRACT, phase 1 (A0 22 Dec; flydiy-notes/plans/CARD-CONTRACT-2026-12-22.md): a plane file from somebody else -
  // every file ever written still loads (CARDCORPUS: the frozen set, append only), a newer file or an unknown part is named
  // and Save asks (CARDFUTURE), a hostile file costs nothing (CARDFUZZ), an import never writes over a plane here (CARDNAME)
  { id: 'CARDCORPUS', file: '_cardcorpus_check.js', argv: ['--selftest'], tier: 'core', wall: 240 },
  { id: 'CARDFUTURE', file: '_cardfuture_check.js', argv: ['--selftest'], tier: 'core', wall: 60 },
  { id: 'CARDFUZZ', file: '_cardfuzz_check.js', argv: ['--selftest'], tier: 'core', wall: 300 },
  { id: 'CARDNAME', file: '_cardname_check.js', argv: ['--selftest'], tier: 'core', wall: 30 },
  { id: 'CARDESC', file: '_cardesc_check.js', argv: ['--selftest'], tier: 'core', wall: 20 },   // a card's text is text: the logbook, the plaque, the bench's stored results, the banner (plan 8.8)
  // G208: the test section explains itself (every plaque row has its
  // explanation, the band bar stays on the bar), keeps its word (the
  // fingerprint ignores paint/finish/meta and nothing else) and wears its
  // stickers (one roundel per test, page 6, the seventh decal slot).
  { id: 'BENCH', file: '_bench_check.js', tier: 'core', wall: 90 },
  { id: 'BENCHTORN', file: '_benchtorn_check.js', argv: ['--selftest'], tier: 'full', wall: 240 },   // WS-505 (A0 22 Dec): the bench check never tears a member below its own limit (the elastic answer first) - on the user's validated set
  // G3780 CERT-RULE (the user 26 Oct: "Everything should be as fast as the bench check and the altitude check"): no
  // watched test left, and the bench check, the density altitude and the computed wing loading each under a ceiling
  { id: 'BENCHTIME', file: '_benchtime_check.js', tier: 'core', wall: 120 },
  // WS-243 (the user 7 Dec): a PRESSED bench check ends on its report card, docked at the top of the view - the fixes are
  // exactly what withholds the certificate, each remedy the model's own words; ?shot=bench on a dev page only; ~1 s
  { id: 'BENCHREPORT', file: '_benchreport_check.js', argv: ['--selftest'], tier: 'core', wall: 3 },
  // G3450 P1 CG-COLOURS: the garage's CG / neutral-point indicators wear one band (red / orange / green from
  // genMarginBand, 0 / 5 % / 40 %), '!' on red and orange, a tooltip with the reasons on a hover and a tap.
  { id: 'CGBAND', file: '_cgband_check.js', tier: 'core', wall: 30 },
  // DESIGN-AIDS (the user 3 Nov): the garage's design aids and the certificate's tiers on the user's twin (_2): the
  // step ahead of the CG, the floats short, the margin's remedy sized by rebuilt levers; the corners against the
  // envelope; the tiers only relax; the indicators' menu replaces the reference-cut button; ~40 s
  { id: 'AIDS', file: '_aids_check.js', tier: 'core', wall: 45 },
  // ENGINE COOLING (ENGINE-COOLING, 12 Nov; futureDesigns/ENGINE-COOLING-2026-11.md): the drawn openings' facing, the
  // reference-fitted cowls' hot-day margins, the cowled pusher's remedy path, the momentum drag, the proposed rows and
  // the fingerprint, the turned scoop. ~75 s (six cards through the load door)
  { id: 'COOL', file: '_cool_check.js', tier: 'core', wall: 420 },
  { id: 'HEATNET', file: '_heatnet_check.js', tier: 'core', wall: 90 },   // H1 (* Engines · heat, 22 Dec): the engine bay's air network, GEN_RULES.heatNet
  // G810 (ARCH-2026-09-27 §2.4): the solver on its own thread - src/viewer/sim_host.js in a worker_threads Worker
  // (the core only, the trimmed boot) driven through sim_view.js flies the page's inline loop to the bit on Jolene
  // (stock + the metal Cessna, a scripted input list stamped by step), its real-time log replays inline to the bit,
  // the fetch path and the Blob's glue; the transport, the pose age and the dilation printed; G1365: the page's freeze
  // HOLDS the flight (60 s on a fake clock, 1.5 s on the real thread) and it goes on from there; ~60 s
  { id: 'SIMWORKER', file: '_simworker_check.js', tier: 'core', wall: 70 },
  // PHYS2-SNAP (Perf Lead 23 Dec): the pilot's paths (ap.intent's air path and taxi path) go to the page once - sim_host.js sends
  // SIM_HOST_SAME while the pilot holds the object it sent, sim_view.js puts its copy back; every snapshot of the Cub's and the
  // DC-3's circuits, a taxi, a reset and a new view: the view's ap.intent equals the full copy as cloned (same keys, order, numbers by Object.is); ~2 min
  { id: 'SNAPSAME', file: '_snapsame_check.js', tier: 'core', wall: 90 },
  // G2920 (GARAGE-SHEET): the performance sheet (genShakedown) on bench_worker.js's thread - the Blob's source in a real
  // thread answers the main thread's sheet TO THE BIT for the validated five + the metal Cessna + two synthetic builds
  // (and the design strip's ledger sheet); sheet_link.js on a fake clock (a 10-tick drag runs ONE sheet, a newer
  // aeroplane terminates the computing thread, dead links fall back to the page); app.js never runs the sheet in a
  // rebuild while the thread is up. --browser --udd <dir>: the same parity in Chrome (the box). ~1-2 min
  { id: 'SHEETWORKER', file: '_sheetworker_check.js', tier: 'core', wall: 150 },
  // G1530 (POSE-BACK; the user at ~2 fps: "as soon as it took off ... it went a little backward over a frame"): the drawn
  // pose through a take-off at a simulated 2 / 5 / 10 / 30 fps (steady, late, ragged pages, a CPU-starved worker) - the
  // worker's view against sim_host's own clock on a fake wall clock, and the inline PACE + POSE_LERP lifted from app.js,
  // both flying the real solver: monotonic along the motion, never a step ahead of the newest state, within a step of
  // the solver's own CG; the old clock caught going back; even 60 / 30 fps the same bits with and without; ~95 s
  { id: 'POSEBACK', file: '_poseback_check.js', tier: 'core', wall: 100, weight: 3 },
  // G816 (C1b): the PAGE flown through the worker - dev.html?simw=1 against dev.html in the page-in-node harness (its
  // Worker shim: node worker_threads, the same Blob source and messages), the Cub and the metal Cessna, the roll-out,
  // 40 s of the departure taxi at 2x: every step's p / v / CG / phase and every frame's page reads bit-identical, no
  // solver step on the page's thread. Four page runs ONE AT A TIME (~3.7-4.1 GB, ~4-5 min each on a 4-core cloud box)
  // G2630 (RADIAL-DIVERGE): a FORCED divergence on the page in node (the game's worker): the eye, the light ease and
  // the eye wind stay finite and lit, the card's Fly flies again, every saved record reads finite, the next load lit
  { id: 'SIMDIVERGE', file: '_simdiverge_check.js', tier: 'full', timeout: 2 * 3600_000, weight: 2, wall: 900 },
  { id: 'SIMWORKER-PAGE', file: '_simworker_page_check.js', tier: 'full', timeout: 3 * 3600_000, weight: 2, wall: 1100 },
  // G3560-G3569 (AP-HONEST): the autopilot's reasons in words (every go-around reason 43_pilot.js gives has a sentence);
  // the page under the physics worker (one page in node, ~4.8 GB, ~4.5 min): the worker pilot's route on the page's
  // ap.route, the toggle keeping the plan, a forced go-around and divert said in #apWhy; --selftest strips the route /
  // the report from the snapshots (red)
  { id: 'APHONEST', file: '_aphonest_check.js', tier: 'core', timeout: 2 * 3600_000, weight: 2, wall: 300 },
  { id: 'WS087', file: '_ws087_check.js', tier: 'core', timeout: 3600_000, weight: 2, wall: 300 },   // WS-087: the pause menu's Restart starts the new flight (the fl2 screen has no Go) and offers the autopilot
  { id: 'WS109', file: '_ws109_check.js', tier: 'core', shards: 4, timeout: 3600_000, wall: 1200 },   // WS-109/112: the Chinook flared onto 02/20 first time, the fleet's finals stabilised (30 s) and landed first time, the Jodel up Mountainside / Skyline / Ardent on power (Expert to the top, Student top or braked, never rolling back), the forced roll parked on the brakes
  // G3320 (PILOTPAGE, the user 18 Oct: "some actual browser-based flying ... in case the numerical simulations would not be
  // fully representative"): the validated builds' legs flown BY THE PAGE (tools/pilotpage_legs.json: the persona the user
  // flies, the student, beside the expert), the expert legs held to node's track; a GPU job on a quiet box, run when the
  // pilot, the servos, the nav or the core change
  { id: 'PILOTPAGE', file: '_pilotpage_check.js', tier: 'full', timeout: 2 * 3600_000, weight: 2, wall: 2400 },
  // G821 (C1c): EVERY EDGE through the worker - one scripted session per build and mode (dev.html?simw=0 against
  // ?simw=1, lockstep): the pause, the hand on and off (taxiing and in the air), the world editor's edit (the worker's
  // world probed against the page's), Fly on, the skip to line-up, the scenery mode, Restart, the shed and its control
  // sweep and the roll-out back, the divergence; every flight's steps and page reads bit-identical, every door at the
  // same session step. Four page runs ONE AT A TIME (~3.8-4.1 GB each)
  { id: 'SIMWORKER-EDGES', file: '_simworker_edges_check.js', tier: 'full', timeout: 4 * 3600_000, weight: 2, wall: 2400 },
  // G1096 (SIMW-BENCH): A RIG'S PLACEMENT AND THE PLAYER'S PAUSE under the worker - FLIGHT_PROBE.place (the rigs' hold /
  // carry, on the sim that flies) and the pause button, ?simw=0 against ?simw=1 (lockstep), the Cub and the metal Cessna:
  // the pause holds to the bit, the CG where it was asked, every read bit-identical across the two paths. Four page runs
  // ONE AT A TIME (~3.6-4 GB each)
  { id: 'SIMWORKER-PLACE', file: '_simworker_place_check.js', tier: 'full', timeout: 3 * 3600_000, weight: 2, wall: 900 },
  // WS-161 (SEAPLANES 2 Dec, the user: the float Cub from Greywater Dock, "the camera stayed in place from the start, just
  // like it does on the phone when starting taxiing"): a superseded init's `ready` reached the newest worker flight and the
  // page's sim read the dead view (t 0, the start's CG) while the drawn aeroplane flew. The float build through the start
  // chooser at SEA, simw=1, page in node: the start as flown, then THE RACE FORCED (the first init's ready held until a
  // second flight began, both released in order). sim.t runs, cgPos = the drawn nodes' CG (0.5 m), the stale ready
  // refused. RED on master f8ab3c65e by construction (t 0.00, gap 51.94 m). Two page runs ONE AT A TIME (~3.6 GB each)
  { id: 'SIMWORKER-FLOAT', file: '_simworker_float_check.js', tier: 'full', timeout: 3600_000, weight: 2, wall: 900 },
  // WS-188 (12 Dec 2026, Codex C2 + Pilot): THE AMPHIBIAN'S SKIP TO LINE-UP ON LAND - the Super Petrel at HOME on its wheels: the
  // button shown and pressed, the worker keeps the flight (no drop to the page, the placement to the bit), lined up; at SEA the
  // button hidden and the worker flies it. The page in node, ?simw=1, two processes (~3.6 GB each)
  { id: 'SKIP-AMPHIB', file: '_skipamphib_check.js', tier: 'full', timeout: 3600_000, weight: 2, wall: 600 },
  // THE UNDERCARRIAGE (G67.3), and it closes the one gap G67.2 declared: the
  // three leg families as three different drawings — the check GATE GEN lost
  // when the old skin's leg drawer went — plus the wheel turning on its own,
  // the tyre reading as a circle, and the leg mirroring vertex for vertex.
  // Runs headless on a THREE stub, which is the only reason it never existed.
  { id: 'GEAR', file: '_gear_check.js', tier: 'core' },
  // WS-241 (the user via A0, 7 Dec: "professional 3d models for the brake systems"): THE BRAKES AS DRAWN - per option
  // (disc, double, drum, the sailplane's hub drum; hydraulic or cable) its parts on the wheel (rotor, calipers astride it,
  // the torque plate; the drum, its backing plate, cam lever or wheel cylinder), the triangle budget, nothing fixed on a
  // spinning bag; in the cage no new draw call, the line up the leg, the cockpit's control (toe, heel, hand, the handle);
  // and its mutants (broken copies of _gear_gen.js) each red
  { id: 'BRAKEDRAW', file: '_brake_draw_check.js', tier: 'core', wall: 600 },
  // RETRACT-1 (futureDesigns/RETRACT-STUDY-2026-11.md §3.1): THE RETRACTABLE GEAR - the spec, the bill, the squat switch,
  // the expert's circuit (up in the climb, down for the circuit), the drag, the gear-up landing, the power and the
  // emergency, the forgetful person, the horn; on the metal Cessna fixture, with retract and without
  { id: 'RETRACT', file: '_retract_check.js', tier: 'core', wall: 600 },
  // THE WOODEN HOUSE (G229), the settlement's own generator: clean geometry
  // (no NaN, no zero-area triangle, every vertex with a UV in metres), no
  // wall standing through its own roof over four roof families x three
  // pitches x hip x a steep site, nothing buried in the hillside, every kept
  // opening clear of the roof line, and lod 1 a CONSTRUCTION rather than a
  // decimation (far cheaper AND the same silhouette). Under a second, and
  // negative-verified with --selftest. Since G232 it also holds the SECOND
  // generator (_shed_gen.js, plank by plank), the mechanical no-stretched-UV
  // rule (uv area over world area per triangle), the closed wall shell, and
  // sixty FUZZED builds — forty random houses and twenty random sheds, which
  // is where the buried-in-the-hillside sampler bugs came from.
  { id: 'HOUSE', file: '_house_check.js', tier: 'core' },
  // THE FAR RUNGS ARE BUILDINGS (LODS-2026-10, the user 27 Oct: "they don't even represent closed volumes ... Some
  // houses show without roof and black"): every far rung of every building the island places, made by the game's own
  // rules (tools/_lods_lib.js), roofed from above (>= 90 %), not looked INTO (leak, hole <= 3 %), the far colour's gain
  // unity-calibrated. A RATCHET until the fix lands: tools/_lods_known.json holds today's failures at their numbers,
  // anything new or worse is red; --strict is the fix's verdict, --selftest the negative verification, --fix the proposed ladder (~45 s, the whole catalogue)
  { id: 'LODS', file: '_lods_check.js', tier: 'core' },
  // THE VILLAGE (G275): the terrain, the road, the plots off it, a house on
  // every plot built by the house generator on the terrain under it, the
  // fences on the plot lines and the paths to the road - eight seeds, every
  // plot checked for overlap and frontage, every house for standing on its
  // plot and on the ground, every fence for the line and the water.
  { id: 'VILLAGE', file: '_village_check.js', tier: 'core', wall: 70 },
  { id: 'BAY', file: '_bay_check.js', tier: 'core' },
  { id: 'BEACON', file: '_beacon_check.js', tier: 'core' },
  // THE PART TABLE (G76): the declared assembly against the editor's own row
  // list and the sections real builds emit — every slider in exactly one part
  { id: 'PARTS', file: '_parts_check.js', tier: 'core' },
  // ENGUNITS E0 (CONFIG-GENERIC-STUDY v3): the engine units are a list (derived, never written in E0) and every official
  // card's spec is byte-identical to master's with E0's three layers at the base (the game's load chain, A/B)
  { id: 'ENGUNITS', file: '_engunits_check.js', tier: 'core', wall: 900 },
  // ENGUNITS-SELFTEST (MOUNT-2, A0 + REDS 27 Dec): the wing engine's bearer rows (check 6) proven able to go red - the BUILT core
  // broken three ways (G3501's 500 kg exemption back, a bearer that does not grow, a light engine under the class tube),
  // each must turn a row red, the core as built all green. A stale tools/flight_core.js (its body-sha256 not its src/core's)
  // is NO VERDICT, never a pass (REALBAND's trap). ~10 s
  { id: 'ENGUNITS-SELFTEST', file: '_engunits_check.js', argv: ['--selftest-bearer'], tier: 'core', wall: 120 },
  // ENGUNITS E1m: every leg of an engine mount the garage draws ends on the structure the flown frame hangs that engine on
  { id: 'MOUNTMATCH', file: '_mountmatch_check.js', tier: 'core', wall: 600 },
  // ENGUNITS E3: the cockpit's levers and dials, the lever keys and the engine voices for any number of engines; up to four = the
  // base's to the bit (the tandem's second lever apart)
  { id: 'ENGN', file: '_engn_check.js', tier: 'core', wall: 900 },
  // THE SHOULDER (G325): the sill trim closed on every configuration
  { id: 'SHOULDER', file: '_shoulder_check.js', tier: 'core' },
  // THE MACRO ROWS (NEW-AIRCRAFT): the birth flow's declaration — every
  // option writes something or carries a reason, every written key real,
  // live classes inside the wing clamps, archetypes resolvable. ~8 s (every
  // card's tail is drawn headless).
  { id: 'DESIGN', file: '_design_check.js', tier: 'core' },
  // SPIT-FIX (the user 1 Dec, the Spitfire): the wing's FIREWALL-REACH (-2.5 m), the prop shaft's offset over the crank
  // (engShaftDy -> engines[0].shaftDy: the flange pair, the thrust and the hub on it, the engine's mass on the crank) and
  // the mains' axle offset's CG (WHEELS)
  { id: 'SPITFIX', file: '_spitfix_check.js', tier: 'core', wall: 60 },
  // THE NEW-AEROPLANE GENERATOR (NEW-PLANE, 3 Nov): the small recurring gate the user asked for ("a test once,
  // then small recurring tests") - the rule units, the chooser's flow over a DOM stub (nothing built before
  // Generate, always reaches the editor), three fixed joined builds (one per gear kind) + the saved failure
  // fixtures, five seeded random pre-join builds. The once is tools/newplane_validate.js, NOT here.
  { id: 'NEWPLANE', file: '_newplane_check.js', tier: 'core' },
  // GATE FLEET (the user 13 Nov: 'load aircraft' full screen, a tile per aeroplane with Load and Fiche, ordered and filtered):
  // fleet_screen.js on a DOM stub - the render held, the tile asks (no browser pop-up), one load behind the spinner, the fiche's
  // own key, the list's classes in order; and the wiring (garage.js hands the hangar over, no #gFleet); --selftest: 7 reds
  { id: 'FLEET', file: '_fleet_check.js', argv: ['--selftest'], tier: 'core', wall: 10 },
  // GATE STARTCHOOSER (the user 13 Nov: the sandbox's Fly / Drive with where from and where to, on TOW-LAUNCH's FLYDIY_START):
  // start_chooser.js on a DOM stub - the story untouched, the remembered start, the greyed reasons, Surprise me only reachable
  { id: 'STARTCHOOSER', file: '_startchooser_check.js', argv: ['--selftest'], tier: 'core', wall: 10 },
  // ...its joined builds: one per gear kind + the saved failure fixtures (tools/fixtures/newplane/), ~3 min - full
  { id: 'NEWPLANE-BUILDS', file: '_newplane_check.js', argv: ['--builds'], tier: 'full' },
  // ...and the declared canonical builds actually FLY: designBake -> clamp
  // must not bite a declared value -> shakedown clears the circuit -> the
  // test pilot flies it to a full stop. Inactive archetypes are SKIPPED
  // WITH THEIR REASON PRINTED, so the gate log is also the backlog. Full
  // tier: it flies every active archetype's circuit, sharded four ways.
  // G185: 25 cards flown (five of them biplanes at 98 substeps and 536
  // beams, ~5 min of wall each) measured 1939 s uncapped, PASS, under five
  // peer sessions' load — the 1800 s cap below bit twice with no failed check
  // to point at, the exact false red its own paragraph describes. Doubled.
  { id: 'ARCHETYPES', file: '_arch_check.js', tier: 'full', timeout: 3600_000, shards: 4, wall: 1900 },
  // THE PILOT MATRIX as a ratchet (G399 / PILOT-ROADMAP P0.3): the quick set
  // against tools/pilot_baseline.json — no cell may get worse
  { id: 'PILOTMATRIX', file: '_pilotmatrix_check.js', tier: 'full', timeout: 3600_000, weight: 4, wall: 800 },
  // G3306 (AP-ADAPT): does a certified build look stable when the autopilot flies it - the user's Rufus B and the Mosquito
  // beside the validated set, the game's flight and the user's skip-to-line-up path: the roll from tail-up, the air after
  // the lift-off, the height against the plan, the hands, the touch (thresholds in the file's header)
  { id: 'APSMOOTH', file: '_apsmooth_check.js', tier: 'full', timeout: 1800_000, weight: 4, wall: 600 },
  { id: 'VIEW', file: '_view_check.js', tier: 'core' },
  // THE LIFT-STRUT FOOT (G86-G88): the site the fitting is built on — the
  // frame's own strut root snapped to the built skin — and the declared
  // fitting's own dimensions
  { id: 'STRUT', file: '_strut_check.js', tier: 'core' },
  { id: 'STRUTOPT', file: '_strutopt_check.js', tier: 'core' },   // STRUT-OPTIONS: the strut's section and jury strut
  // WIRES (PHYSICS-AUDIT step 2, 21 Nov): the bracing wires' drag is the wires the aeroplane has - a stressed-skin
  // tailplane pays no brace wires (by its skin, or as the row tail.brace states), a biplane's flying wires are round
  // cable or streamline wire (bracing.wireSection); the structure the same either way, the rows absent at 0.
  { id: 'WIRES', file: '_wires_check.js', tier: 'core', wall: 3 },
  // PROPFIT (PHYSICS-AUDIT step 3, 21 Nov): the fixed-pitch propeller cut for its aeroplane - the anchor's static thrust
  // to the bit and its curve within 5 %, the design point on the actuator disc at the blade's efficiency, the blade's
  // material, no propeller over its disc, the redline on the tachometer's own law, the pitch classes, a governed or
  // absent propeller untouched, the built spec a fixed point.
  { id: 'PROPFIT', file: '_propfit_check.js', tier: 'core', wall: 5 },
  // IDLEPROP (PHYSICS-AUDIT step 4, 21 Nov): the propeller that is not driven is a brake - nothing at full throttle or
  // standing, a share of the disc as drag with the throttle closed (by the engine's state: turning, dead, seized,
  // electric, governed), linear between; the trim's cruise and approach throttles on the same law; nothing diverges.
  { id: 'IDLEPROP', file: '_idleprop_check.js', tier: 'core', wall: 10 },
  // DRAGROWS (PHYSICS-AUDIT step 5, 22 Nov): a floatplane pays its floats and their struts (it paid a phantom wheeled
  // gear), a hull half again a fuselage's body row, a bare radial's fuselage less the form drag the engine pays; a
  // landplane, an inline engine and a measured cowl untouched.
  { id: 'DRAGROWS', file: '_dragrows_check.js', tier: 'core', wall: 60 },
  // THE REFERENCE PLANE (G89-G93): the two in-repo aeroplanes the garage can
  // stand beside your build, held to their PUBLISHED span and length — every
  // measurement taken against a reference is worth exactly what that check is
  // — and the display-only rule, read off refplane.js's own source
  { id: 'REF', file: '_ref_check.js', tier: 'core' },
  // THE BLUEPRINT (G573): the reference plane's second source, a three-view
  // cut into views and stood in 3D — its frames, its scale, its level tool,
  // its ink and its layout, on a fixture the desk itself produced
  { id: 'BLUEPRINT', file: '_blueprint_check.js', tier: 'core' },
  // REF-WIZARD (WS-101): ONE REFERENCE - the build's `ref` block, the desk's views and the drafting table's projection
  // as one map (both ways, every turn and mirror, the nudge), the figures form, collect in the mount's frame
  { id: 'REFBLOCK', file: '_ref_block_check.js', tier: 'core', wall: 2 },
  // THE SITE (G123): the base aerodrome as ONE declared place. Asserts that
  // neither scene restates the runway the HOME record already carries, that
  // the frame conversion between the world and the shed round-trips, and the
  // geometric claims a shared site has to keep — nothing paved under the
  // building, a taxiway that reaches the strip, a fence with a gate in it, and
  // everything inside the flat pad where y = 0 is exact.
  { id: 'SITE', file: '_site_check.js', tier: 'core' },
  // G700 (B3a, the Jolene playtest's honesty items): every Jolene stand places the wheels on their own ground (the
  // walked stand read the runway's elevation - a 1.08 m drop), applyRoute's wiring, the default day's breeze; ~25 s
  { id: 'HONESTY', file: '_honesty_check.js', tier: 'core', wall: 40 },
  // THE PREMISES (G353): the world editor's record, headless - the envelope
  // round-trips, the modifiers hold (a flatten flat to 1 cm, no step across a
  // falloff, a million terrainH calls under budget), an empty record changes
  // nothing (GATE WORLD's goldens are safe), surface/exclude polygons answer,
  // the baked raster agrees with the live composition (WORLD-V2 6.3), and no
  // catalogue key is a literal in the editor (the contract held).
  { id: 'PREMISES', file: '_premises_check.js', tier: 'core' },
  // WS-541 ZONES: the places' zones (an area's props.zone, 27_premises zonesOf): well made, every menu place has its named
  // zone (each runway a plane_park, each land runway a road reaches and each car place a car_park, the hangar spawns), a zone
  // composes nothing and stales no cook (recordForCook), the editor's parkzone tool; ~2 s. `--selftest`: nine breaks, each red
  { id: 'ZONES', file: '_zones_check.js', argv: ['--selftest'], tier: 'core', wall: 10 },
  // WS-140: the buildings take the light - every generator's preset over an albedo floor (the real three, the library's
  // own table), the ground's snow round the meteo station and not round HOME (world.snowAt), the house hook's snow term
  { id: 'BLDLIGHT', file: '_bldlight_check.js', tier: 'core' },
  { id: 'PARKING', file: '_parking_check.js', tier: 'core' },
  // WS-146 (the user 1 Dec): A SITE'S FENCES OFF - its runs and its items' lot fences, through the page's own placement code
  // (the cook's harness): as built, none, one lot alone, back; the save; the editor's rows
  { id: 'FENCES', file: '_fences_check.js', tier: 'core', wall: 120 },
  // WS-142 (the user 30 Nov): PLACEABLE ROCKS - the tree pack's rocks as AFB-0220's ground pieces from the editor's rock tool:
  // sink and lean through compose, the save round-trip, the seeded scatter, one instance list a kind a cell, the hit chain
  // (its lean's lift) and the stock aeroplane stopped by a placed boulder
  { id: 'ROCKS', file: '_rocks_check.js', tier: 'core', wall: 120 },
  // WS-131 (the user 30 Nov): THE SEAPLANE RAMP - the marine kit's row, its ground cut into world.terrainH = the drawn deck,
  // PAVED, the solver's ceiling, the obstacle rasters skipping it; the C172R on amphibious floats rolls from the platform
  // into the water and taxis back up onto it (analytic world, the Sound's shore)
  { id: 'WATERRAMP', file: '_ramp_check.js', tier: 'core', wall: 120 },
  // WS-190 (the user 6 Dec): THE PIERS' PRO KIT - what docks never moves (plan, footprint, deck, head, gangway ends: master's
  // numbers per preset and per Jolene placement), the same bags (draws), lod 0 capped, lod 1 no heavier than the old pier,
  // the wharves and P.pro = 0 as they were, the library's sets on the piers only (~2 s)
  { id: 'PIERS', file: '_piers_check.js', tier: 'core' },   // PARKING-AREA (13 Nov): an area the parked fleet fills (25_airfield fleetSpots)
  // G2890 (SCENERY-ED-1): the scenery editor's HAND, headless - premises_ui.js under a DOM stub on the real core: a polygon's
  // corner added on its edge / picked / removed / subdivided / undone, the round pad, the smooth road's handles, the plot pick (~1 s)
  { id: 'SCENERYED', file: '_scenery_ed_check.js', tier: 'core' },
  { id: 'PATCHFAR', file: '_patchfar_check.js', tier: 'core' },   // G3088: the far corridor's super-cell merge (render_premises' own helpers, lifted)
  { id: 'GROUNDBOX', file: '_groundbox_check.js', tier: 'core' },   // G3100: the ring's normals for an edit's box, bit for bit three's (render_world's own helpers, lifted)
  // G614: the premises' composed ground as an A h + B lattice (opt-in) against the analytic path, the ceiling over
  // it, and the surface / exclude cell indexes against the scans they replaced; ~40 s
  { id: 'PREMRASTER', file: '_premraster_check.js', tier: 'core' },
  // STEER-2 (A0 27 Dec, the user: the easier ground controls): ?steer=new - the steering wheel's angle from the design, less of it with speed;
  // the rule against the table, the curve, the garage row, live to the bit (shard 0) and the autopilot from HOME's stand live vs new,
  // one aeroplane a shard (~14 min each); shardAlone (steer3-1, 28 Dec: --jobs=1 ran it whole, 4 flights, cut at 1800 s)
  { id: 'STEERNEW', file: '_steernew_check.js', tier: 'core', shards: 4, shardAlone: true, wall: 900 },
  { id: 'GROUNDCEIL', file: '_groundceil_check.js', tier: 'core' },   // GROUND-CEIL (Perf Lead 26 Dec, the user's yes): the tight ceiling under the raster - a true bound on every strip and modifier (raster on/off), the 1 cm mutant red, never above the old, the C172 at w15 to the bit
  // G835: the premises' DATA COOK (tools/premises_cook.js) - the committed cook equals a fresh one (the fixture, the
  // generators, the page's placement code lifted from render_premises.js: a red here is a STALE cook - re-cook), the
  // cooked raster loads under the flag and reads the lazy raster to 0.05 mm, a stale cell is refused (~3 min)
  { id: 'PREMCOOK', file: '_premcook_check.js', tier: 'core', wall: 200 },
  // A REFUSED FILE COSTS THAT FILE (WS-402): the page's island loader and both workers over a scripted server (503, a cut body, 404, every
  // cell refused), and the ground with one cooked cell missing against the full cook and the ground without one (~2 min, reads the BUILT page)
  { id: 'COOKRETRY', file: '_cookretry_check.js', tier: 'core', wall: 200 },
  // THE TOWN ON TEXTURE ARRAYS (G574): house_tarr.js's shader edits on r186's own program after the house
  // generator's real hooks, the classify by hook identity, the merge (world, the sag baked, one slot a finish), the
  // host's wiring (~2 s)
  { id: 'TARR', file: '_tarr_check.js', tier: 'core' },
  { id: 'BC7', file: '_bc7_check.js', tier: 'core' },   // HOUSE-BC7 (Perf Lead 16 Dec): the houses' colours compressed in the pack worker - the blocks read back by a reader of the gate's own, flat paints within a level, the normals untouched
  // THE TOWN KIT (G850, QUEUE-C C3a): the archetypes tools/town_kit.js clusters out of Jolene's sown zones - each
  // through GATE HOUSE's own battery, its roles and its stance stretch, the quantized pack round-tripping, and a
  // fitting archetype on every plot of Metlakatla and the village from the 32 B records alone (~25 s)
  { id: 'TOWNKIT', file: '_townkit_check.js', tier: 'core' },
  // THE TOWN KIT, DRAWN (C3b, G855-G859): src/viewer/townkit.js against the tool's own decoder, byte for byte; the
  // mirrored copies; the shader edits on r186's programs; the stance stretch through the host's matrices onto the
  // TERRAIN at every footprint corner of every record; the LOD band complementary and the tick a superset; the looks;
  // both hosts (BatchedMesh, the InstancedMesh arm); render_premises' look-review wiring (~12 s)
  { id: 'KITHOST', file: '_kithost_check.js', tier: 'core' },
  // THE TOWN HOST'S RUNTIME (G3415-G3421, CITY-B; futureDesigns/CITY-2.0-PLAN-2026-10-20.md): the near ring against brute
  // force; the kit host's ring against its full walk (the same rungs, no house visited from 4 km); the town host on a city
  // pack cooked from the committed kit (tools/_cityhost_fixture.js) - its Object3D census (cells + archetypes, nothing a
  // plot), 0 visits on a far-only frame, 0 bytes a tick idle far and near, the near / far switch along a flight; the
  // recorder's town meter; render_premises' / scenery_life's walks on the ring (~8 s)
  { id: 'CITYHOST', file: '_cityhost_check.js', tier: 'core' },
  // METLAKATLA ON THE KIT (C3c, G860-G864): with the town composed, every plot Metlakatla sows is a kit plot of the
  // committed table (its seed) and nothing else is (the village, the landmarks); src/viewer/kit_lot.js places each lot's
  // house exactly where the kit's sowing did, keeps no house geometry (the pier's piles and the jetty alone), plans as
  // the lod-0 build; the zone's tide; the worker's wire; the outbuildings; the kit houses solid; the page's wiring (~55 s)
  { id: 'METKIT', file: '_metkit_check.js', tier: 'core' },
  // THE COOKED TOWN (CITY-A, G3400-G3414; futureDesigns/CITY-PACK-FORMAT.md): tools/city_cook.js's pack - deterministic, fresh
  // against the committed cells, every plot of the town record in exactly one 512 m cell (its anchor's), 2 far draws a cell,
  // the kit rows through townkit.js's own decoder with valid archetypes, TOWN_OFF's variant untouched, negative controls (~20 s)
  { id: 'CITYCOOK', file: '_citycook_check.js', tier: 'core', wall: 25 },
  // THE PARKED AEROPLANES (G411): builds as props, headless on a synthetic
  // snapshot - the record, the stance off the wheels, the hitbox by identity,
  // the ladder's membership, the cut (one bucket per triangle), the far rungs
  // on the same ground, the material dupe, the island's parked objects (~2 s)
  { id: 'PARKED', file: '_parked_check.js', tier: 'core', wall: 600 },   // G2220-G2224: + the page in node (11 the capture leak and its negative control, 12p the fleet); --pure: seconds
  // C4a (G870): the flown aeroplane's texture bake - what bakes, the atlas uv per vertex (and the split), the key,
  // the tangent frame riding the flex, the Toksvig mips, the dilation, the wiring (~1 s)
  { id: 'FLOWNBAKE', file: '_flown_bake_check.js', tier: 'core' },
  // THE OBSTACLES (G433): the column grids the solver pushes out of - the
  // shape and the push, the registry's bins, the discrepancy of every baked
  // prop's shape against its own mesh (a cell, 0.5 m), an aeroplane rolled at
  // a wall stops against it, the analytic world's settlements registered (~40 s)
  { id: 'OBSTACLE', file: '_obstacle_check.js', tier: 'core' },
  // G1060-G1062: a parked aeroplane's hitbox from its own spec (convex pieces off the physics frame, no grid) - the
  // pieces' push, every archetype stands one, then the page in node (one page, ~3 GB): the Jolene captures' wing
  // covered to 5 mm and overhung by <= 5 cm (the old raster's tip printed), a taxi past at 10 cm / into the wing, the cost
  { id: 'HITBOX', file: '_hitbox_check.js', tier: 'core', wall: 180 },
  // THE FLOAT IN WATER (G370): the H0 spike, headless — Archimedes against
  // the analytic sections and a Monte-Carlo volume, omega*dt / c*dt of the
  // water terms against the fleet's envelope, the hump on three tows, the
  // touchdown's drag climbing over frames (~30 s)
  { id: 'HYDRODYN', file: '_hydro_check.js', tier: 'core' },
  { id: 'WATER', file: '_water_check.js', tier: 'core' },   // H6 G460: the one water material - the felt band's parity with waterH, the hook rules, the laws, the tile
  { id: 'DRYHULL', file: '_dryhull_check.js', tier: 'core', wall: 20 },   // WS-181 (* World · water, 6 Dec): no water inside a flying boat - water.js setHullMask on the hydro's hull table + tetra, the Super Petrel V4.2 at rest and moved   // H6 G460: the one water material - the felt band's parity with waterH, the hook rules, the laws, the tile
  { id: 'DUST', file: '_dust_check.js', tier: 'core' },   // DIRT-DUST (2026-11-09): the strip's dust - the weather, the sources, the pools, the batch, the cost
  // SNOW-MUD FX (13 Nov): the snow's cloud and the mud's projection on the dust's one system - the dust's five classes
  // unchanged; powder clouds (>= 1.5 x dirt) and settles, packed snow drifts; mud and slush never cloud, throw clods and
  // drops no higher than 2 m, shed at speed not at a walk, plough with the sinkage, splat and lie (~1 s; --selftest, --show)
  { id: 'SNOWMUDFX', file: '_snowmud_fx_check.js', tier: 'core', wall: 10 },
  // SNOW-MUD FINISH (15 Nov): THE VISUAL SINK - the solver's per-wheel sinkage (out.softW, soft frames only), the plane through
  // the contacts (groundSinkPose), the drawn aeroplane's rigid motion (groundSinkMatrix): every drawn wheel stands its own
  // sinkage in the layer, the contact stays at the hard ground; the absent case one compare (~3 s; --selftest, --show)
  { id: 'SINKVIS', file: '_sinkvis_check.js', tier: 'core', wall: 10 },
  // SNOW-MUD FINISH (15 Nov): THE MUD COAT - mud builds on the gear, the belly and the flap undersides while the mains roll on
  // mud (faster deeper in, faster at speed), rain and water wash it; drawn through the wheel mud / belly / depression layers
  // over the macros', none at nought; app.js's wiring (~8 s; --selftest, --show)
  { id: 'MUDCOAT', file: '_mudcoat_check.js', tier: 'core', wall: 20 },
  // GROUND-FX (15 Nov): THE MUD ON THE AEROPLANE FROM ITS GEOMETRY - the drawn build voxelised (ground_deposit.js), dust.js's own
  // clods marched against it on a 20 s soft-mud run (tools/mud_roll.js): the stock Cub's legs, belly and tail-wheel fork and the
  // C172's legs and fairings hold mud, the wing tops, windscreen, cowl and fuselage tops none, a leg's lee under a third of its
  // front; rain and water wash it; seeded (~12 s; --selftest, --show)
  { id: 'DEPOSITCOST', file: '_depositcost_check.js', tier: 'core', wall: 10 },   // PERF-LEAD 10 Dec: the mud and dust blurred only where there can be any (22 ms every 0.25 s of a roll) - the old function's numbers to the bit
  { id: 'GDSLICE', file: '_gdslice_check.js', tier: 'core', weight: 2, wall: 900, timeout: 3600_000 },   // Game 30 Dec, WS-859: the dirt grid made in slices (0.5-4 ms a picture, PACE's room), the same bytes as the one-shot; RUNS three starts on the node page (home, w14, the ?gdslice=0 negative) + six breaks in every run
  { id: 'TREEROOM', file: '_treeroom_check.js', tier: 'core', wall: 5 },   // WS-836 Perf Lead 29 Dec: the forest fill's 'room' mode (?treepace=room) takes the room left in the picture - at least 1 ms, at most 4 moving, never more for a slower picture; the flat 4 ms stays the default
  { id: 'SHMOVE', file: '_shmove_check.js', tier: 'core', wall: 5 },   // WS-384 Perf Lead 29 Dec: ?shmove=1 redraws the big sun map when the aeroplane moved 6 m, the sun turned, a near animal moved or 30 frames passed - never more often than today; off = today's count
  { id: 'MIRROWN', file: '_mirrown_check.js', tier: 'core', wall: 20 },   // PERF-LEAD 10 Dec: the water's mirror captured only for the water that can read it (?mirown=1, off)
  { id: 'HULLOVER', file: '_hullover_check.js', tier: 'core', wall: 20 },   // PERF-LEAD 16 Dec: the aeroplane's own reflection only where the drawn water can show it (?hullover=0: the lake's whole box, as before)
  { id: 'MUDDEPOSIT', file: '_muddeposit_check.js', tier: 'core', wall: 45 },
  { id: 'GFXLOOK', file: '_gfxlook_check.js', tier: 'core', wall: 10 },   // GROUND-FX: the dust and the mud in the world editor (16 Nov)
  // SNOW-MUD FINISH (15 Nov): THE CUB, THE C172 (list:50) AND THE PC-6 FLOWN ON MUD - the pilot's circuits from HOME on
  // grass, firm and soft mud (take-off roll, landing roll, outcome) and the stuck limits (soft mud's k scaled down, full power
  // from rest); the table printed. Three child processes; ~9 min - the full tier's, as the archetype sweeps
  { id: 'MUDFLY', file: '_mudfly_check.js', tier: 'full', timeout: 1800_000, wall: 600 },
  // DEEP SNOW (the user, 15 Nov: "wheels in deep snow ... fail without skis. That's the whole point"): the Cub, the C172 and the
  // PC-6 on WHEELS - packed snow flies; deep powder and wet snow do not (the pilot rejects, full power held under 0.9 Vs: the
  // tyre's bulldozing); a ski of their class gets through (the law); the PC-6 ON SKIS flown when SKIS' fixture is in the tree
  { id: 'SNOWFLY', file: '_snowfly_check.js', tier: 'full', timeout: 1800_000, wall: 600 },
  // SNOW-MUD (the user, 15 Nov: "small wheels should struggle more than large wheels"): the Cub's main wheels 0.15 / 0.22 /
  // 0.30 m and 0.36 m tundra, full power from rest on grass, firm and soft mud - the mud's penalty falls as the wheel grows,
  // the smallest is stuck in soft mud, the sinkage falls, firm mud is every wheel's ground, grass the control (~45 s)
  { id: 'WHEELSIZE', file: '_wheelsize_check.js', tier: 'core', wall: 60 },
  // SNOW-MUD (the user, 15 Nov: "does a large tundra wheel help on a bumpy road with stones?"): the tandem cam on a bumpy
  // strip (30_solver: two cams a footprint apart, Schmeitz & Pacejka) - the Cub's 0.15 / 0.22 / 0.30 / 0.36 tundra wheels
  // against the strip's own stones: the small one stops, the bigger keeps more speed and jolts less; the old point read as
  // the self-test; flat ground the same bits; the strip's field taxied, its reads counted (~110 s)
  { id: 'ROUGHWHEEL', file: '_roughwheel_check.js', tier: 'core', wall: 150 },
  // SNOW-MUD LADDER (15 Nov, the user: "a mud ladder? Dirt to firm mud to soft mud as a function of the weather ... and maybe an
  // auto setting"): the weather looks (dirt / grass / sand (weather)) on their rung off the soil's water (07f GROUND_WX) - the
  // rungs, the island's two (Old Community, Hiking), the season's storm and its drying, the Cub on every rung bit for bit as the
  // fixed code, the worn relief scaled on the box and nowhere else, the colour one law for the ground and its projections, the
  // override on the worker (~65 s)
  { id: 'MUDLADDER', file: '_mudladder_check.js', tier: 'core', wall: 120 },
  // WATER-DAMP G2105: a ditched aeroplane settles (the user's Cub, the metal Cessna under 1 cm p-p by 10 s; the old law's
  // limit cycle as the control); the held 360 Hz force is the force; a prop that meets the water stops; the crash ending
  // closes the throttle (~60 s on 2 threads)
  { id: 'WATERDAMP', file: '_waterdamp_check.js', tier: 'core', wall: 70, weight: 3 },
  { id: 'WETFX', file: '_wetfx_check.js', tier: 'core' },   // G2090 WATER-LOOK: the wet body's contacts for the spray / wake / bubbles - write-only (the base's bits), the records, the worker's path
  { id: 'WETFX-PAGE', file: '_wetfx_page_check.js', tier: 'full', weight: 2, wall: 300 },   // G2090: the page in node over a wheeled ditch - the pool hidden when dry, the splash / plough / field, warmed programs, no error
  // THE PAVEMENT (roads & runways, 2026-09-21): the one material every strip and road wears - the
  // builders' attributes, the markings recorded off sitePaintStrip, the hook rules, the recipe (~5 s)
  { id: 'PAVEMENT', file: '_pavement_check.js', tier: 'core' },
  { id: 'MICRO', file: '_micro_check.js', tier: 'core', wall: 60 },   // DIRT-STRIP: a bush strip's micro-height - off is bit-identical, the ISO 8608 field, terrainH and the drawn ribbon carry it, the Cub rides it
  { id: 'AFB0220', file: '_afb0220_check.js', tier: 'core', wall: 480 },   // AFB-0220: Jolene 02/20 the derelict strip - the band, the rough lane, the playground's props and ground pieces colliding (OBSTACLES, TREE_HITS.lying, the solver), the cost
  // G1091 (POLISH-2): THE TREES BY THE RUNWAYS - the three variants (?rwytrees=today|map|mapx): the map's nearest TREE cell
  // against the nearest collidable tree per runway side, nothing on paving, the one rule the woodland and the fill share,
  // the ground paths and a 5 % surface in 'map' (core, ~1 min); under --all the fill's own trees in the page harness per
  // variant and the circuits flown in 'map' (~20 min). WEIGHT 4, THE WHOLE POOL: its page children (up to 6 GB heap each,
  // one at a time) beside ROUNDTRIP's page and an ARCHETYPES shard took a 15 GB cloud box out of memory (measured)
  { id: 'RWYTREES', file: '_rwytrees_check.js', tier: 'core', weight: 4, shards: 5, wall: 1200 },   // (AFB39: the whole met the 1 800 s limit on a cloud worker; REDS 19 Dec: shard 0 the core, 1 the pages, 2-4 a circuit each - the core and the pages together took 1 775 s)
  { id: 'COVERBOOT', file: '_coverboot_check.js', tier: 'core', weight: 4, wall: 1200 },   // WS-152: the cover ring's boot block runs to its end (rockSync lost in L40F, 17 Nov)
  { id: 'ROCKMAP', file: '_rockmap_check.js', tier: 'core', weight: 4, wall: 1200 },
  { id: 'TREEWALK', file: '_treewalk_check.js', tier: 'core', weight: 4, wall: 1200 },   // TREE-WALK: the fill's walk asks a point once - the same trees, number for number   // WS-139: the far rock map awake, the ring's own rocks, its cost
  { id: 'ROCKDARK', file: '_rockdark_check.js', tier: 'core' },   // R1 (19 Dec): a far stone's mark and a strip stone's shade, at most 15 % under the ground round them; the shade fits its stone
  { id: 'IMPHOLD', file: '_imphold_check.js', tier: 'core', wall: 30 },   // WS-171: a forced EMPTY / BLACK impostor bake keeps its species' far cards hidden (never black), the retry scheduled
  { id: 'NOCONES', file: '_nocones_check.js', tier: 'core', wall: 1200 },   // WS-171 reopened (7 Dec): the game never draws the cone trees - the fill's settle hook always registered (before / inside / after the build's fill yield), a SwiftShader boot with the tree maps held: no cone drawn, the real trees take over
  { id: 'TREESHEETS', file: '_treesheets_check.js', tier: 'core', timeout: 2 * 3600_000, wall: 3600 },   // A0 15 Dec: the far trees' sheets are the ones a tree can be planted with, all of them and no other (32 on the island, were 49 after IMP-SHARE); a planted tree without its sheet fails; the developer slider makes the stand sheets
  { id: 'IMPSHARE', file: '_impshare_check.js', tier: 'core', wall: 1200 },   // IMP-SHARE (Perf Lead 16 Dec, the 3 GB card): the dead trees' stand and snag draw the rungs' flat picture - each baked afresh equals it byte for byte - no empty layer held, every row its own cut and size
  // THE SCENERY'S LIFE (2026-09-23): the procedural kit, the placement laws on a synthetic premises, the draw's
  // distances, the hooks (~1 s)
  { id: 'LIFE', file: '_life_check.js', tier: 'core' },
  // THE FLOAT IN THE SOLVER (H1, G382): the ultralight on floats settled,
  // taken off and landed on the sea, headless (~95 s)
  { id: 'FLOATS', file: '_floats_check.js', tier: 'core', wall: 140 },
  // THE WIPLINE FLOATS (G451): the catalogue's fifteen rows on their four
  // numbers each, the drawn hull closed and equal to the flown one, the
  // rudder blade and the paddle where they belong, the user's 172 on 2350s
  // settled on the sea (~2 min)
  { id: 'WIPLINE', file: '_wipline_check.js', tier: 'core', wall: 200 },
  // THE FLYING BOAT (HULL-B1..B3): the hull off invisible on every saved build; the Cessna made a boat through the
  // game's load chain - one centreline hull from the drawn rings, two strut tip floats; settled, and the pilot takes
  // it off the SEA lane (~2 min)
  { id: 'HULL', file: '_hull_check.js', tier: 'core', wall: 150 },
  // FLOATS-CLASSIC (2026-11-03): the EDO-style rounded deck - the Wipline line pinned to master's bits, the EDO
  // catalogue fitted and drawn WYSIWYG, the style through the join (core, ~1 min); the DC-3 on EDO 78-28000s and the
  // PA-18 in the classic style stand, float at gross, taxi and lift off (full, ~6 min)
  { id: 'FLOATSCLASSIC', file: '_floatsclassic_check.js', tier: 'core', wall: 60 },
  { id: 'ANGLEDLEG', file: '_angledleg_check.js', tier: 'core', wall: 240 },   // WS-482 (22 Dec, the user: "the petrel still has the horizontal part of its angle leg not moving with retract ... a new option in the leg types"): the mains' leg 5 - the Petrel's retracts as one assembly, its sections and angle reach the drawing and the physics, old cards keep their leg
  // b01 (the user 26 Dec, the Cherokee and the Cessna STOL): the nose leg stands on the frame and runs through the cowl - the
  // gear built with the cowl drawn = the gear on the body alone, to the bit (the page before COWL-FRAME); NOSE-ANCHOR (the
  // user 26 Dec): + the anchor row's cowl choice (it reads the cowl, nothing else) and its save opened again; ~6 page boots
  { id: 'NOSELEG', file: '_noseleg_check.js', tier: 'core', shardAlone: true, wall: 2400 },
  // WS-752 (29 Dec): A SAVE GIVES BACK ITS OWN INPUT - per card, built twice, its save opened again (s1 = s0), the nose leg put on
  // the cowl and a station's drop moved by their own controls (the floor and the save a fresh open's: app.js floorSettle); a page a
  // card, a card a shard (the four core cards; the whole list, --all, ~10 h of work, by hand in 36 shards before a card lands and after a
  // join change - A0 29 Dec, never in the count). SAMEBITSSELF: plain green and its three mutants red, a shard each
  { id: 'SAMEBITS', file: '_samebits_check.js', tier: 'core', shards: 4, shardAlone: true, timeout: 3600_000, wall: 2700 },   // (a card a shard: 1000-2000+ s each on a worker - samebits-2: the 1800 s cap cut three)
  { id: 'SAMEBITSSELF', file: '_samebits_check.js', argv: ['--selftest'], tier: 'core', shards: 9, shardAlone: true, timeout: 3600_000, wall: 2700 },
  { id: 'PETRELTRIM', file: '_petrel_trim_check.js', tier: 'core', wall: 90 },   // SEAPLANES: the Super Petrel LS (V4.2) on the water - rest, run, level, away
  // LOOKS-ROUND2 (the user 4 Nov): a float keeps its paint and takes no letters: the table, the shader, the join, the three doors. ~1 s
  { id: 'FLOATLETTERS', file: '_float_letters_check.js', tier: 'core', wall: 2 },
  // AIRCRAFT-BOARD (the user 4 Nov: the fiche, awarded on passed certification): plane_fiche.js's views, award, matte, clone, target. ~1 s
  { id: 'PLANEFICHE', file: '_plane_fiche_check.js', argv: ['--selftest'], tier: 'core', wall: 2 },
  // PHYSICS-PAGES (the user 11 Nov: the physics a player never sees, as fiche pages): 66c genFichePages' data held to the
  // functions it reads (a second load test, bench_worker's own test to destruction, the drag rows, genSystemsResolve and
  // makeBus, the tanks, the model) on the Cub, the Cessna and the Twin; fiche_physics.js's fit and its pages in both themes. ~90 s
  { id: 'PHYSPAGES', file: '_physpages_check.js', argv: ['--selftest'], tier: 'full', wall: 100 },
  // WING-STRUCTURE (the user 9 Nov: the cutaway's missing wing, its structure in its place): wing_struct.js on the validated
  // aeroplanes - the spars on their nodes and the printed rails, the ribs at the field's stations, the wires on the
  // solver's members, the stringers at the grammar's pitch, the budget, inside the covering, no physics. ~10 s
  { id: 'WINGSTRUCT', file: '_wingstruct_check.js', argv: ['--selftest'], tier: 'core', wall: 60 },
  { id: 'FLOATSCLASSIC-WATER', file: '_floatsclassic_check.js', argv: ['--only=water'], tier: 'full', wall: 400 },
  // THE PILOT ON THE WATER (H4, G393): the sea lane's circuit, a crosswind
  // take-off, an idle taxi on the water rudder — three flights (~8 min)
  { id: 'SEAPLANE', file: '_seaplane_check.js', tier: 'full', wall: 480 },
  // THE HUMP (G3442, HYDRO-TRIM): the afterbody in the forebody's wake (the 2350 hull in the tank), and the stock
  // 172R on Wipaire's exact float over its hump and off the water at the STC gross (~3 min)
  { id: 'HYDROTRIM', file: '_hydrotrim_check.js', tier: 'full', wall: 200 },
  // THE PLAYER (HANGARS S1): the player's property as ONE document — its own
  // version and migrator walk beside the spec's (G105's ruling: state that is
  // not the aeroplane costs no spec version), the one-time lift of the two
  // shed prefs, the composition rule that keeps the world's shed and the room
  // you stand in the same size, and the vintage shelf that makes ruling 4
  // hold for property the way it holds for builds. Source-scans app.js for
  // the write-stop: nothing may quietly write the old pref keys again.
  { id: 'PLAYER', file: '_player_check.js', tier: 'core' },
  // THE GAME PREMISES (G2095, GAME-PREMISES-2026-10-06.md): the player's bases,
  // hangars and fleet as data (PLAYER_V 2) and the rules - the v1 -> v2 walk
  // leaves every old shed byte-identical, the door is hangar.js's own, the
  // packer's contract (placed or reported, no overlap, no wall, no fit-out,
  // order-free), the fleet lift refuses nothing, moving is flying, every
  // refusal leaves the document as it came; 16 doctored rules. ~2 s
  { id: 'GAMEPREM', file: '_gameprem_check.js', tier: 'core' },
  // WS-156 (the user 1 Dec: the DC-3 loaded in the club "updates the OUTSIDE mesh rather than transferring me"): a build the
  // room's door cannot take goes to a hangar of yours that takes it (the sandbox's HOME.2), the player with it - no building
  // re-shelled; a sandbox HOME left re-shelled as the works comes back the club; the page's sandboxWideRoom scanned. ~1 s
  { id: 'WS156', file: '_ws156_check.js', tier: 'core' },
  // HANGAR-STORAGE (G2690, futureDesigns/game/HANGAR-STORAGE-2026-10-10.md): every building's slots from its shell (club
  // 2 / works 4 / field 0 inside; the apron to the cooked spots, max 6), the ONE move (floor / inside / outside / long,
  // free; a full target refused with its reason), the PLAYER_V 3 migration both ways (nothing lost), long-term never
  // drawn (fleet_stand.js run; the residents), a Fly from each kind resolved to its start (lined up / the stand / the
  // door) through the existing roll-out, the storage panel in the garage's look; --selftest 13 breaks. ~5 s
  { id: 'STORAGE', file: '_storage_check.js', tier: 'core' },
  // STORESPOT (G2701, HANGAR-STORAGE-2): an apron aeroplane's storage Fly starts on its own tie-down spot (HOME's first
  // six, the drawn cap): its nose along the prop's, the pilot taxis from there to its roll and lifts off on the runway. ~7 min
  { id: 'STORESPOT', file: '_store_spot_check.js', tier: 'full', wall: 420 },   // FULL since 8 Dec (the user's yes, REDS' passing-gates audit): 8.6 min a core run for a narrow check; the nightly --all runs it
  // STOREDRAW (G2703): the fleet bake bound admits the garage's drawn residents (the inside slots, the floor's), never a
  // long-term one - an airframe saved on the floor and moved inside had its bake refused, its resident never filled. ~1 s
  { id: 'STOREDRAW', file: '_store_draw_check.js', tier: 'core' },
  // ACCEPT (G2274, GAME-2026-10-06 §6.2): a build's acceptance - the static checks (no simulation: the phone's),
  // the flown leg (a 5-min stabilised cruise on the AP box, TAS calm-air, the flow, the endurance and range) on the
  // Cub, Jodel, C172 and metal Cessna, run to run deterministic, a disturbed leg refused, the wind taken out, the
  // logbook's stop at a strip, the page's wrapper and the worker's door, acceptVerdict per kind; --selftest 24 rules
  { id: 'ACCEPT', file: '_accept_check.js', tier: 'core', wall: 300 },
  // THE BELLY POD (G2416, BELLY-POD, FREIGHT-2026-10-07.md §4): off = every validated build's def and shakedown to the
  // base's bytes (tools/_pod_base.json); the part (its cargo space, door, ledger rows, shell); its ground / water
  // clearance per attitude re-derived off its own shell; its drag (Raymer's build-up) in the axial row and its cost
  // in cruise and climb; the bench's row (a strike refused with its number); the mounts under a real certificate;
  // the CG full; the acceptance leg off / on / full (reports/evidence/POD/flights.json); --selftest 21 doctored rules
  // G2679 (BELLY-POD-2): + the editor's volume mapped by the core, its readouts the core's and its red reasons; the
  // flown pod (four scraping nodes at its lowest points, its mass on them, no substep paid, a deep pod resting and
  // sliding on them); no pod = the base core's certificate and 300 flown steps to the bit (tools/_pod_bytes.js, a
  // process a build); a pod on a BOUGHT aeroplane is a modification (procureOnSave); the drawn pod headless (one
  // mesh, the join's datums and snapshot bucket, 2 draws; absent: nothing) - --selftest 30 doctored rules
  { id: 'POD', file: '_pod_check.js', tier: 'core', wall: 130 },
  // THE BELLY POD'S SECTION IN THE GARAGE EDITOR (G2679, BELLY-POD-2): tools/_cage_pod.js driven through its own rows
  // (ranges, the fitted box, the door, the double-click resets) over the core's text evaluated the page's way: off
  // writes nothing, a drag nothing, a release once (genPodFromVolume's dims inside GEN_POD.clamp), the readouts the
  // core's, red with the reason, unticked = the key removed; the wiring's sources; --selftest 10 doctored rules
  { id: 'PODEDITOR', file: '_pod_editor_check.js', tier: 'core', wall: 20 },
  // THE BELLY POD WITH THE DAMAGE LAYER ON (G3463 / G3464, BELLY-POD-2): its own break group (pod:mount, the 16 hangers),
  // the hangers / braces as steel fittings and the glass shell; belly landings on the metal Cessna and the Jodel (gear
  // down: untouched; gear up 1.5 m/s: crushed, freight at risk; 3 m/s: torn off, freight lost) in the integrity
  // record's words; the scrape's wear; the pod's freight on its own nodes and lost with it in the career's stop record
  { id: 'DMGPOD', file: '_dmg_pod_check.js', tier: 'core', weight: 2, wall: 90 },
  // THE CONTRACTS (G2240 CONTRACT-MODEL, GAME-2026-10-06.md §6/§7/§13.2): the record, the providers, the seeded job
  // generator, a stage's acceptance from a STOPPED, the follow-up build contract, the career document; every job and
  // arc stage flyable by a validated design, none doing every class (az); (G2430 CONTRACT-ROUTES) THE ROUTES: >= 60 % of
  // the jobs with 2+ destinations, <= 30 % from Jolene AFB, every chain one design's, a new site joining by data, a
  // 3-stop chain flown through the stop records; 64 doctored rules. ~2 s (20 s cold: the five designs' shakedown,
  // cached in the OS temp dir by content)
  { id: 'CONTRACTS', file: '_contracts_check.js', tier: 'core' },
  // MISSIONS-P0 (futureDesigns/MISSIONS-2026-10-25.md): the mission packs (src/missions/*.json, 73b_missions.js) - every
  // pack validates (the tree, the orders, the places, the people, each record through contractValidate), the editor's
  // core judges them as the full core; the BUILT-IN pack is today's contracts (each record, its pay, the install, the
  // offers and documents of two careers walked under both); the tutorial listed read-only; the new model's rules each
  // refused alone; the rally's derived checkpoints; (P1/P2) the runtime end to end through a career - orders sold + profit,
  // preferences, the client's airframe, the failure rules + restart, the in-flight tracker, timers, markers. ~40 s.
  // `--selftest`: 37 doctored rules, each red (~25 min)
  { id: 'MISSIONS', file: '_missions_check.js', tier: 'core', wall: 45 },
  // PERF-BENCH (17 Nov): the in-game benchmark (src/viewer/perf_bench.js) - wired, runPage's step rules, the frame stats, the default
  // scenario library, the trace's keys; --selftest breaks each rule
  { id: 'PERFBENCH', file: '_perfbench_check.js', argv: ['--selftest'], tier: 'core', wall: 5 },
  { id: 'PROJECTS', file: '_projects_check.js', tier: 'core', wall: 15 },   // PROJECTS (13 Nov): a pack's projects - steps, works, site states, abilities (73b_missions.js, 74_career.js)
  { id: 'STORYPACK', file: '_storypack_check.js', tier: 'core', wall: 15 },   // STORY-REVAMP (22 Nov): the career's rules on the pack - no drawn job, repeats, a step's world stage, what is given (73b_missions.js, 74_career.js)
  { id: 'TUTORWALK', file: '_tutorfly_check.js', argv: ['--dry'], tier: 'core', wall: 120 },   // STORY-REVAMP (22 Nov): the tutorial walked T0 -> the checkpoint on node, the page's events, the builds' rows, the hand-over to the story pack (tools/story_run.js --dry)
  { id: 'TUTORFLY', file: '_tutorfly_check.js', tier: 'full', weight: 1, wall: 2400, timeout: 5400_000 },   // ...and PLAYED: its four flights and its one job flown through the game's host (the stand, the taxi, the pilot, the load)
  // MISSION-FEASIBILITY: the harness that flies every mission the game's way (tools/mission_feas.js, mission_feas_lib.js:
  // the career stand, the taxi, the take-off, the landing, the taxi in, the load, the career's stop) held on three demo
  // missions (tools/fixtures/missionfeas/demo.json): one feasible - flown, stand to stand -, one infeasible on purpose
  // (900 kg), one broken on purpose (a bad place id); and the rig places nothing itself (no shortcut). ~8-10 min
  { id: 'MISSIONFEAS', file: '_missionfeas_check.js', tier: 'full', weight: 1, wall: 600, timeout: 1800_000 },
  // THE MISSION PROPS (MISSIONS-PROPS): tools/_mission_gen.js - the air-race pylon, the balloon column, the ring, the marker
  // flag, the tie-down spot, the site's stages; their strike dimensions are the core's (73c MISSION_PROP_DIMS)
  { id: 'MISSIONPROPS', file: '_mission_props_check.js', tier: 'core' },
  // MISSIONS-LIVE (13 Nov): A MISSION IN FLIGHT - src/viewer/mission_live.js over the real core with the demo pack in use:
  // the demo gates mission flown by a scripted path (the page's frames, the tracker's 4 Hz) passes every gate in order, a
  // missed gate reported, a strike's penalty, the rally's splits recorded, each through the stop record and careerOnStop;
  // the drawing headless on three.js (mounted only while armed, the beacon on the next objective, the done ones hidden,
  // gone at end); the page's wiring. ~2 s. `--selftest`: 9 doctored rules, each red
  { id: 'MISSIONLIVE', file: '_mission_live_check.js', tier: 'core' },
  // THE STAGES (G2300 STAGES, contract v1.33, GAME-2026-10-06.md §11): the sandbox's composed record = the island cook's
  // hash (today's island, byte for byte, both variants); every stage value of every track composes (valid, the village
  // unmoved, the altiport and East Point by their stage); MILL-TAXI's census at every stage with the kits' solids; never
  // in flight (the queue + the page's source); every arc unlock mapped; the kits existing props; the editor's save
  // restores the whole record. ~70 s. `--selftest`: 18 doctored rules, each red (~15 s)
  { id: 'STAGES', file: '_stages_check.js', tier: 'core', wall: 70 },
  // G2741 STORY-CORE: the tutorial's beats, pure; G2742 STORY-PAGE: + the page half (app.js's story half run headless over
  // the core: a New career at the cabin, the card, an ack, a stop at HOME -> the client's Cub in the hangar; Q1; the occasions)
  { id: 'STORY', file: '_story_check.js', tier: 'core', wall: 20 },
  { id: 'TUTORLOCK', file: '_tutorlock_check.js', argv: ['--selftest'], tier: 'core', wall: 15 },   // TUTORIAL-LOCK (13 Nov): the end checkpoint, Skip, the exact-build diff (79_story.js)
  // CANDIDATE OFFICIAL (the user, 2 Nov): the staging pool builds/candidates/ - the index and its files (the user's names,
  // no orphan, no plaque), every candidate through the page's own load door headless (_load_build.js) and buildGen, the
  // review/ folder not offered (none in the index, each in REVIEW.md; its load chain reported, never red), the garage's
  // rack group / new-aeroplane cards / EXPORT ALL source rows, the core never naming the pool; `--selftest`: eleven
  // breaks, each red. ~1 s static, the load chain ~20 s a candidate uncached (tools/.joincache/ after)
  { id: 'CANDIDATES', file: '_candidates_check.js', argv: ['--selftest'], tier: 'core', wall: 300 },
  // CERT-GATES (the user 3 Nov): certification gates the career's missions - the need, the plane, accept, the stop, shady
  { id: 'CERTGATES', file: '_certgates_check.js', argv: ['--selftest'], tier: 'core', wall: 120 },
  // G3240-G3249 NAMES (GAME-PLAN §13, the user 15 Oct: "Everything should have a fictional name"): no real person,
  // organisation or place it lists is shown - the source's string literals (comments skipped), the island record, the
  // built page (index.html + its chunks), the evaluated text tables (GAME_NAMES, the contracts, the plots, the story,
  // the boot cards, MAP_PACK) and a saved record still carrying an old name (it shows the table's); the HOLDS (a painted
  // sign, a recorded voice line) printed, a stale one red. ~2 s; `--selftest`: eight breaks red, a comment kept green (~10 s)
  { id: 'NAMES', file: '_names_check.js', argv: ['--selftest'], tier: 'core', wall: 12 },
  // G3260-G3269 ROUTES: a plane + a hired pilot + an A <-> B schedule (78b_routes.js, pure): sign / settle / end on clones,
  // the terms against a hand-computed case, no pay without sim time, the lock (playerMove / playerSendTo refuse it), the
  // save, the sandbox untouched, STORY's T6 signing a real route (app.js's story half headless: the arrival card's line);
  // ~2 s. `--selftest`: four breaks, each red
  { id: 'ROUTES', file: '_routes_check.js', tier: 'core', wall: 5 },
  // G3230-G3239 TECH-MASK: the machine shop's three segments (79b_tech.js, pure): every GEN option has a segment, the
  // validated builds' stages (TECH_DESIGNS re-derived from the files), the career's segment, the sandbox unchanged, the
  // editor's own TECH-MASK block headless over the real cage rows and design table (exactly the above-segment options
  // greyed, the story's lock first), the makers' and the used market's filter, the story's occasions at T7; ~2 s.
  // `--selftest`: six breaks, each red
  { id: 'TECH', file: '_tech_check.js', tier: 'core', wall: 5 },
  // G2260 (ECONOMY): one price book, the career wallet's rules, the calibration bands, az through physical gates (~26 s)
  { id: 'ECON', file: '_econ_check.js', tier: 'core' },
  // PRICE-CAL (2026-11, futureDesigns/PRICE-STUDY-2026-11.md): credits are USD 2025-26 at parity, every priced row
  // within x1.5 of a sourced benchmark, the pay riding the reference Cub, one margin, the used market's age curve and the
  // sale's cap, the ledger's fixes (a prop per engine, one seat line, an empty tank, paint by area) (~40 s)
  { id: 'PRICE', file: '_price_check.js', tier: 'core' },
  // WEAR-TAB (2026-11-05, futureDesigns/WEAR-SYSTEM-2026-11.md): the garage's third view - structure / finish / wear, the
  // wear rows moved out of FINISH with their keys, spec.aging's sliders (absent at 0 / 0, read-only in a career), every
  // saved build's def the same bits, an age withdrawing the certificate named (~3 s)
  { id: 'WEARTAB', file: '_wear_tab_check.js', tier: 'core', wall: 5 },
  // WEAR-PRICE (2026-11-05, the user's answers to WEAR-SYSTEM §8): the age outside the certificate (and the used airframes
  // signed while it hashed re-signed), the airframe's age on the career's clock and the hours flown, the breakage repaired
  // at the parts price at the flight's end (free in the tutorial), the repaint and the overhaul as paid refresh tasks (~5 s)
  { id: 'WEARPRICE', file: '_wear_price_check.js', tier: 'core', wall: 8 },
  // PROCUREMENT (G2280 PROCURE, GAME-2026-10-06.md §5, §R GQ2): the makers' catalogues over the validated builds only,
  // every option a real spec row that changes the spec and certifies as its base does (its effect re-measured), the
  // factory certificate withdrawn by a modification (dm11's bill), the used market deterministic and flyable from where
  // each listing stands, buying stations it there, the sandbox unchanged. ~2 s (~4.5 min cold: 33 shakedowns, cached
  // in the OS temp dir by content)
  { id: 'PROCURE', file: '_procure_check.js', tier: 'core', wall: 400 },
  // ENGINE-DIALS C (9 Nov): the validated builds' snapshots (CONTRACT_DESIGNS, FREIGHT_CARDS, PROCURE eff) are of the
  // build files as they are - an edit is red until `node tools/snapshots.js --write` follows it
  { id: 'SNAPSHOTS', file: 'snapshots.js', argv: ['--check'], tier: 'core', wall: 1 },
  // FREIGHT (G2340 FREIGHT-MODEL, futureDesigns/game/FREIGHT-2026-10-07.md): every validated build's hold, doors,
  // seats and plaque re-measured off its mesh = FREIGHT_CARDS (one build twice: deterministic); items with dims,
  // bulk split into bags; the door rule (a door too small refused; the 2.0 m stretcher as the geometry says); the
  // packer deterministic, order-free, inside, clear, supported, its CG = the moments; the generated jobs' proposals
  // all placed within the CG range / floors / placard / MTOW; limits reported never refused; jobs carry items, the
  // map's mark (no door fits), the stop record's items; 23 doctored rules. ~20 s warm (~90 s cold: five meshes)
  { id: 'FREIGHT', file: '_freight_check.js', tier: 'core', wall: 300 },
  // THE PILOTS YOU HIRE (G2290 PILOTS, GAME-2026-10-06.md §9, §R GQ13/GQ14/GQ30): the roster IS the narrative pack's
  // Block 3 (parsed off the pack's table: bodies, knobs, traits, ceilings, the sign-on order); every body a shipped
  // chars_table key (no download); every profile clamps through PILOT-PERSONA's path; refusals fire exactly; growth
  // deterministic and capped; a pilot follows their aeroplane; hire / fire / the boat; the sandbox's doors inert;
  // 36 doctored rules. ~2 s
  { id: 'PILOTS', file: '_pilots_check.js', tier: 'core' },
  // G3700 (the user, 25 Oct): the racer is the only pilot - no reference to the retired figure outside the load migration
  { id: 'NODUMMY', file: '_nodummy_check.js', tier: 'core' },
  // THE HANGAR (HANGARS S2/S3): shells, kits, capabilities and the placement
  // contract. The kit tables partition the declared prop tables exactly once,
  // every capability verb is grantable, every kit places into every shell OR
  // REPORTS — never silently — the club's golden room is frozen to the
  // authored layout through the identity conversion, and every live shell
  // BUILDS, interior and exterior, at its dims and its slider corners with
  // no negative geometry (the instrumented stub caught the glazing band and
  // the stem course inside-out at the old slider floor).
  { id: 'HANGAR', file: '_hangar_check.js', tier: 'core' },
  // THE DERELICT HANGAR (DERELICT-HANGAR, 9 Nov 2026): the works hangar as the derelict WWII hangar and the story's
  // stages back to the works - the envelope is the works', every stage x lod inside its budget, place-keyed randomness,
  // stage 3 IS the works build (futureDesigns/DERELICT-HANGAR-2026-11-09.md).
  { id: 'DERELICT', file: '_derelict_check.js', tier: 'core' },
  // THE ENERGY MODULE (G97-G101): fourteen aeroplanes frozen as numbers —
  // cg0, every node mass and position, the ledger's empty/payload split and
  // the fitting list — BEFORE `spec.fuel` grows into a section with a v5->v6
  // migrator. The migration must move none of them, and "moved" is invisible:
  // a tank landing two rings aft shifts the CG, and genFrame then places the
  // main gear against that CG, and the aeroplane still looks completely normal
  { id: 'ENERGYBASE', file: '_energy_base.js', tier: 'core' },
  // ...and the module itself. G97: the INTERIOR VOLUME — the swept section,
  // the wall taken off along the edge normals, and whether a given solid
  // actually fits. Every way it can be wrong is silent and reads as a slightly
  // roomier aeroplane, so every one of them has a check
  { id: 'ENERGY', file: '_energy_check.js', tier: 'core' },
  // TANK-TAIL (PERF-LEAD 23 Dec, the user: "The slow fuel tank recalculation is also a priority"): the garage's readouts
  // worker runs its own source with the real core and answers the core's own numbers (it had died on its first job since
  // 8 Nov - MathL - and the page computed every readout and balance job itself); the balance answer is the page's own;
  // no function serialised into a worker reads a renamed global
  { id: 'TANKTAIL', file: '_tanktail_check.js', tier: 'core', wall: 60 },
  // G1106 (CUB-COCKPIT): no tank support through the skin - every archetype
  // built as the game flies it, the energy layer drawn headless at three tank
  // sizes; the mount is gone and each vessel's hardware is raycast from its
  // centre against every other surface (the fuselage sheet included)
  { id: 'TANKMOUNT', file: '_tank_mount_check.js', tier: 'core' },
  // TANK-BAYS (the user 24 Nov, a Lazair: "the fuel tanks ... stick to the back face of a pod ... Anywhere in the boom,
  // attached to the aft pod, inside an aft cowl or aero pods is fine ... I'd need a clean plastic one"): the four mounted
  // bays (behind the pod, on the boom, in the aft fairing, in the aero nose) placed, judged, drawn and said in the page's
  // own chain, billed where drawn; the clean translucent jug (no grunge, its owner, no new program)
  { id: 'TANKBAYS', file: '_tank_bays_check.js', tier: 'core', wall: 240 },
  // THE PANEL ARC, session 1 (2026-09-11): the sources the instruments read
  // — the shaft speed against the J-3's real numbers, the burn against the
  // thermo sheet, nz at rest and in free fall, the key and the starter
  { id: 'RPM', file: '_rpm_check.js', tier: 'core' },
  // G2080 ENGINE-TORQUE: the propeller's reaction torque, gyroscopic couple, P-factor and swirl - each effect's sign
  // off a physical response on the user's Cub (both hands mirrored), the couples force-free, the twin's hands
  { id: 'ENGTORQUE', file: '_engtorque_check.js', tier: 'core', wall: 90 },
  // G2470 JODEL-PITCH: the air has no preferred heading - the same open-loop 3 s on eight headings, the five validated
  // builds, flown the same to round-off (the Munk couple's arm was measured in the world's x-y plane); --selftest
  { id: 'HEADING', file: '_heading_check.js', tier: 'core', wall: 60 },
  // ...and session 2: the fit as a list — catalogues, tiers, the resolver,
  // the ledger billing exactly its rows, the aerials reading the radios
  { id: 'PANEL', file: '_panel_check.js', tier: 'core' },
  // G3340 DASH-REDESIGN: the arch dash - a saved build keeps its box byte for byte, a new build gets the arch; open
  // under the plate, one vertical forward edge, no further through the skin than the box, the real tanks clear of it
  // (the box's count > 0: not vacuous), the joined card's mass and CG the same with either dash. ~35 s.
  { id: 'DASH', file: '_dash_check.js', tier: 'core' },
  // ...and session 4: the bus — a battery that drains, an alternator that
  // cuts in, a starter that asks, loads that sum
  { id: 'ELEC', file: '_elec_check.js', tier: 'core' },
  // G2805 AVIONICS-GPS phase 2: the GPS on the panel and the power behind it - the breakers and the avionics bus, the
  // cockpit's switches reaching them, the face's 4 Hz repaint (no readback, no allocation: a --expose-gc child), the
  // unit and the breakers on the validated dashes, the bay's battery at the fit's size; --selftest. ~30 s.
  { id: 'GPSFACE', file: '_gpsface_check.js', tier: 'core', wall: 160 },
  // WS-553 PANELRULES: the dash's v2 layout rules on six cards (the GPS first, the controls in low groups, the flaps in
  // the pilot's reach, the flight group before the pilot and the engine before the passenger, the compass off a tier's
  // list, two clusters on the DC-3's board, deterministic; layoutV only at 2); --selftest. ~1 min.
  { id: 'PANELRULES', file: '_panelrules_check.js', tier: 'core', wall: 180 },
  // world contract (appended: keeps the battery log prefix diffable)
  { id: 'WORLD', file: 'test_world.js', tier: 'core' },
  { id: 'HYDRO', file: 'test_hydro.js', tier: 'core' },
  { id: 'BIOME', file: 'test_biome.js', tier: 'core' },
  { id: 'SETTLE', file: 'test_settle.js', tier: 'core' },
  { id: 'AERO', file: 'test_aero.js', tier: 'core' },
  // HOT AND HIGH (G72): the atmosphere with an aeroplane in it. GATE ATMOS
  // proves the model, this proves it reaches the wing and the engine — two
  // flown take-offs off a 113 m strip on two different days, the electric-
  // vs-piston split the `aspiration` field buys, and a full circuit in that
  // air. Full tier: it flies (the garage build, since the fleet retired).
  { id: 'HOTHIGH', file: 'test_hothigh.js', tier: 'full', wall: 300 },
  // SOARING (CLIMATE K1, 2026-09-22): the motorglider engine-off in the climate's air - the flown sink
  // against the sheet's polar, and a ridge beat that GAINS height where the same beat without the
  // terrain term is on the ground inside the run
  { id: 'SOAR', file: 'test_soar.js', tier: 'full', wall: 240 },
  // G1460 (SOFT-GPU): THE GAME DRAWS ITS WORLD ON A SOFTWARE GPU - headless Chromium on SwiftShader (every cloud
  // session's browser), the real page: the garage boot to its end, Roll out, the stand, one drawn frame with the ground
  // and the aeroplane in it (not the clear colour; the aeroplane hidden changes it). Full tier: a software GL boots in
  // ~15-20 min on a 4-core box; the whole machine's cores (weight 4). SKIP where there is no Playwright (the box)
  { id: 'SOFTGPU', file: '_softgpu_check.js', tier: 'full', timeout: 2 * 3600_000, weight: 4, wall: 1800 },
  // PAGE-RIG (15 Nov, the user: "they all reinvent their harness"): tools/page_rig.js, the ONE page harness
  // (RIG-PROCEDURE.md): its module, views check, GPU test and the procedure's rules in its source, in node, seconds.
  // The page half (boot, fly, one grab that is not blank) is `--gpu`, by hand in A0's GPU slot - never in the battery
  { id: 'PAGERIG', file: '_pagerig_check.js', tier: 'core', wall: 10 },
  // structural realism instrument (appended: keeps the battery log prefix
  // diffable). Measures only — it asserts finiteness and determinism, not
  // bounds. See test_flex.js's header and HANDOVER's STRUCTURAL REALISM.
  { id: 'FLEX', file: 'test_flex.js', tier: 'core', shards: 3, wall: 900 },
  // the sandbag test: FAR 23 normal category limit + ultimate, on the rig.
  { id: 'LOAD', file: 'test_load.js', tier: 'core', wall: 190 },
  // WS-122: every validated card's and archetype's wing tip, parked -> 1 g -> 2 g, static, against reality's band for
  // its construction (braced / cantilever / sailplane), linear, and every strut foot held in three directions; the
  // T-RUEX without its carry-through planted every run
  { id: 'WINGFLEX', file: '_wingflex_check.js', tier: 'core', wall: 600 },
  // WS-124: the wing's control rods ride the wing's flex - the page in node, the T-RUEX's wing at 2 g on the stand, the
  // rod's horn end against its aileron's (a negative control without the binding)
  { id: 'LINKFLEX', file: '_linkflex_check.js', tier: 'core', wall: 400 },
  // THE ENGINE BEARER (G179): every mount kind parked and settled — the
  // engine stays on its bearer, the bearer stops ringing, the wing root
  // stays put against the firewall. Negative control on the twin fixture.
  { id: 'MOUNT', file: '_mount_check.js', tier: 'core', wall: 130 },
  // G2790-G2799 ENGINE-CONFIGS (the user, 10 Oct: the Skymaster's nose + pusher, the 3 and 4 engines): the layouts
  // (60_gen_spec GEN_ENG_LAYOUTS) - the saved builds and single mounts bit-identical to master, the clamp, each layout's
  // lattice and balance, a Skymaster-alike / three / four flown level and each engine cut on a straight downwind
  // (centreline: no yaw; the twin fixture the control), the three certify (bench to the ultimate HELD), the join and
  // the design tiles. Flights and certificates in parallel children (~3-4 min at --jobs=4).
  { id: 'ENGCONFIG', file: '_engconfig_check.js', tier: 'core', wall: 240 },
  // G3912: THE OVER-THE-WING ENGINE IS DRAWN WHERE IT FLIES on every wing centre a cabin wears (the user's Cessna:
  // a removed centre drew none and filed "not drawn" where no gate looked) - through the game's load chain (~70 s)
  { id: 'ENGDRAWN', file: '_engdrawn_check.js', tier: 'core', wall: 90 },
  // SND-ENGINE (G1613): the engine part of GATE AUDIO - the worklet run in node under a shim: the
  // firing frequency within 3 % across idle..rated on the five validated engines (48 and 44.1 kHz), no
  // NaN/clip/DC/subnormal, process() allocation-free, seeded, the life driven by the solver, the sound
  // row physics-inert; every assertion negative-verified. SND-CORE's _audio_check.js absorbs it; ~3 min
  { id: 'AUDIOENG', file: 'audio/_engine_check.js', tier: 'core', wall: 320 },
  // REVIEW 2026-10-04 (A6): the settlement houses' hitboxes stand where the houses are drawn - the registry's frame
  // against the renderer's, sampled inside and outside every footprint; ~2 s. A sibling gate written by the same
  // review is NOT registered because it is red on master until its finding is fixed: _genpairs_check.js (B10: the
  // lattice over paired configurations - the twin boom's two zero-length beams)
  { id: 'OBSTFRAME', file: '_obstframe_check.js', tier: 'core', wall: 5 },
  // WS-258 (the Steam art, the user 7 Dec): the saved scenes (?scene=dock | apron) held to the world they were written
  // for - the float's site and preset, the mooring station, the cargo on the deck off the lane and in the prop packs, the
  // place hook's turn, the page's wiring; files only, ~1 s
  { id: 'SCENES', file: '_scenes_check.js', tier: 'core', wall: 3 },
  // REVIEW 2026-10-04 (A5), registered with G1560 WORLD-STRIPS: every generated strip on the ground its record says -
  // walked at 2 m down its centreline and both edges, |elev - terrainH| < 0.5 m and no water, seeds 0-3 (seed 0's
  // A2 Pelham Field sat across a river); ~6 s
  { id: 'STRIPGROUND', file: '_stripground_check.js', tier: 'core', wall: 8 },
  // GEN-PAIRS G1580 (REVIEW 2026-10-04 B10 / E7): the lattice over seventeen single and paired configurations
  // (tricycle, pusher, wingTop, twin boom, V-tail, biplane, floats and their pairs) - every node finite, every
  // mass positive, every member over 1 mm and none refused by B() (parts.degenerate), the lattice mirrored; ~5 s.
  // Red before G1580 on every twin-boom combination. GATE GEN's PAIRS block holds the same pairs' rank and stance.
  { id: 'GENPAIRS', file: '_genpairs_check.js', tier: 'core', wall: 10 },
  // RELEASE-CHECKS G1591 (review B27): the committed index.html / dev.html / sw.js / flight_core.js / version.json are
  // a build of the sources - rebuilt into a temp dir and compared; a stale "(built)" commit is red, a source commit's
  // lag is named (BUILT_STRICT=1: red too - A0's landing runs it so on the (built) commit). ~2 s.
  { id: 'BUILT', file: '_built_check.js', tier: 'core', wall: 5 },
  // G2685-G2689 (CAREER-LAZY): the career-only core (MANIFEST.career, nine modules) is career_core.<h8>.js, not the
  // sandbox's page - index.html inlines none of it, flight_core.js keeps it all, the split core runs and equals
  // flight_core's, sw.js keeps this build's file for an offline career; then headless Chromium's request lists: a default
  // boot never requests it, ?career=1 / ?map=1 / ?freight=1 fetch and run it before app.js, an offline career boots from
  // the worker's cache (SKIPPED without Playwright); ~2 s static + ~3-6 min of SwiftShader boots. G3070 (ROUTE-LAZY): the
  // drawn route's drawing (route_draw.<h8>.js) the same - not in the page, the door's first demand fetches it, an armed
  // route's boot runs it before app.js (and offline from the worker's cache). HANDBOOK-5: the handbook's file
  // (handbook.<h8>.js) - not in the page, the loader's async tag asks for it once, sw.js keeps it
  { id: 'LAZY', file: '_lazy_check.js', tier: 'core', wall: 360 },
];

const args = process.argv.slice(2);
const onlyArg = args.find(a => a.startsWith('--only='));
const only = onlyArg ? onlyArg.slice(7).toUpperCase().split(',').filter(Boolean) : null;
const verbose = args.includes('--verbose');
const all = args.includes('--all');
const jobsArg = args.find(a => a.startsWith('--jobs='));
const jobs = Math.max(1, jobsArg ? +jobsArg.slice(7) : (+process.env.GATES_JOBS || 4));
// GATES_CORE is read by the gates themselves, not just the runner (a gate may
// scope a sweep by it). --only=... is an explicit request for those gates, so
// it implies full.
const coreOnly = !all && !only;
if (coreOnly) process.env.GATES_CORE = '1';
const mode = coreOnly ? 'core' : 'all';

if (!args.includes('--no-build')) require('./build.js').build();

// the wall each job took last time, for the longest-first order
const WALL_FILE = path.join(__dirname, 'perf', 'gate_wall.json');
let wallTab = {};
try { wallTab = JSON.parse(fs.readFileSync(WALL_FILE, 'utf8')); } catch (e) {}

const selected = GATES.filter(g => !(only && !only.includes(g.id)) && !(coreOnly && g.tier !== 'core'));
// REVIEW 2026-10-04 (B26): an --only id that names no gate selected nothing and the summary printed BATTERY: PASS
if (only) {
  const unknown = only.filter(id => !GATES.some(g => g.id === id));
  if (unknown.length || !selected.length) {
    console.error(`run_gates: unknown gate id(s) in --only: ${unknown.join(', ') || '(none selected)'}`);
    process.exit(2);
  }
}
const skipped = GATES.filter(g => !(only && !only.includes(g.id)) && coreOnly && g.tier !== 'core').length;

// one job per gate, or per shard when the pool can use them
const jobList = [];
for (const g of selected) {
  const n = (jobs > 1 || g.shardAlone) && g.shards > 1 ? g.shards : 1;   // (shardAlone: the header - REDS 14 Dec)
  for (let i = 0; i < n; i++) {
    const key = n > 1 ? `${g.id}/${i}` : g.id;
    const rec = wallTab[key] && wallTab[key][mode];
    jobList.push({ gate: g, key, shard: n > 1 ? { i, n } : null,
                   argv: (n > 1 ? [`--shard=${i}/${n}`] : []).concat(g.argv || []),   // G2104: a row's own arguments (UISMOKE-PHONE)
                   weight: Math.min(jobs, g.weight || 1),
                   expect: rec != null ? rec : (g.wall || 5) / n });
  }
}
// 1800 s, not 900 and certainly not 300: a timeout is not a verdict, and a
// false red is worse than a slow one. The old fleet's WIND gate was the
// original reason (~226 s quiet, ~297 s busy) and a 300 s cap turned an
// ordinary slow machine into a red battery with no failed check to point at.
//
// RAISED 900 -> 1800 (2026-08-29). GEN had crept to 872/883/882 s over three
// runs in one afternoon and then took 901 — and was killed one second short
// of its own verdict. Run uncapped it is GATE GEN: PASS, 74/74 checks, in
// 901 s. That is a false red of the exact kind the paragraph above is about,
// and it will recur every time the generator gains a case, so the headroom
// is doubled rather than shaved. If a gate ever genuinely hangs, this still
// catches it.
function runJob(job) {
  return new Promise(resolve => {
    const t0 = Date.now();
    const timeoutMs = job.gate.timeout || 1800_000;
    // THE CHILD WRITES TO FILES, NOT PIPES (G577): on Linux Node writes a
    // pipe asynchronously, so a gate that ends with process.exit() loses
    // whatever is still queued - ENGINE came back as its first line and exit
    // 0 (16 runs in 40 at 8 in parallel, cut at ~9.5 KB; 0 in 120 through a
    // file). A file is written synchronously on every platform, Windows
    // included, where pipes already were, so the output is byte for byte
    // what it was there
    const tag = `${job.gate.id}_${job.shard ? job.shard.i : 0}_${process.pid}_${t0}`;
    const outF = path.join(os.tmpdir(), `gate_${tag}.out`), errF = path.join(os.tmpdir(), `gate_${tag}.err`);
    const outFd = fs.openSync(outF, 'w'), errFd = fs.openSync(errF, 'w');
    const child = spawn(process.execPath, [job.gate.file, ...job.argv],
                        { cwd: __dirname, stdio: ['ignore', outFd, errFd], env: process.env });
    fs.closeSync(outFd); fs.closeSync(errFd);
    const slurp = f => { try { const t = fs.readFileSync(f, 'utf8'); fs.unlinkSync(f); return t; } catch (e) { return ''; } };
    let error = null;
    const timer = setTimeout(() => { error = { message: `ETIMEDOUT after ${timeoutMs} ms` }; child.kill(); }, timeoutMs);
    child.on('error', e => { error = e; });
    child.on('close', status => {
      clearTimeout(timer);
      resolve({ job, stdout: slurp(outF), stderr: slurp(errF),
                status, error, secs: ((Date.now() - t0) / 1000).toFixed(1) });
    });
  });
}

// the pool: start a job when its weight fits (or when nothing runs), longest first
async function runPool(list, slots, onStart, onDone) {
  const queue = slots > 1 ? list.slice().sort((a, b) => b.expect - a.expect) : list.slice();
  const running = new Set();
  let free = slots;
  await new Promise(resolve => {
    const pump = () => {
      while (queue.length) {
        const idx = queue.findIndex(j => j.weight <= free || running.size === 0);
        if (idx < 0) break;
        const job = queue.splice(idx, 1)[0];
        free -= job.weight; running.add(job); onStart(job);
        runJob(job).then(r => { free += job.weight; running.delete(job); onDone(r); pump(); });
      }
      if (!queue.length && !running.size) resolve();
    };
    pump();
  });
}

// a shard's partition line: SHARD i/N: k of K heavy jobs
const partOf = r => { const m = /^SHARD (\d+)\/(\d+): (\d+) of (\d+) heavy jobs$/m.exec(r.stderr || ''); return m ? { k: +m[3], K: +m[4] } : null; };

function printGate(g, results) {
  let pass = true, skipped = false;
  console.log(`=== ${g.id} ===`);
  const parts = results.map(partOf);
  const partitionOk = results.length === 1 ||
    (parts.every(Boolean) && parts.every(p => p.K === parts[0].K) && parts.reduce((s, p) => s + p.k, 0) === parts[0].K);
  for (const r of results) {
    const stdout = r.stdout || '';
    // train 31 (A0): `GATE <ID>: SKIP` with exit 0 is a gate that cannot run on this machine (SOFTGPU: no Playwright on
    // the box) - shown as SKIP, never as a PASS and never as a FAIL
    const skip = r.status === 0 && !r.error && new RegExp(`^GATE ${g.id}: SKIP$`, 'm').test(stdout);
    if (skip) skipped = true;
    const ok = skip || (r.status === 0 && !r.error && new RegExp(`^GATE ${g.id}: PASS$`, 'm').test(stdout));
    if (!ok) pass = false;
    if (r.job.shard) console.log(`--- shard ${r.job.shard.i}/${r.job.shard.n} (${r.secs} s) ---`);
    if (ok && !verbose && partitionOk) {
      console.log(stdout.trim().split('\n').slice(-3).join('\n'));
    } else {
      // failing gates get their FULL output — nothing swallowed
      console.log(stdout.trim());
      if (r.stderr && r.stderr.trim()) console.log('[stderr]\n' + r.stderr.trim());
      if (r.error) console.log('[spawn error] ' + r.error.message);
      if (!ok) console.log(`(exit code ${r.status})`);
    }
  }
  if (!partitionOk) {
    pass = false;
    console.log(`(shard partition disagrees: ${parts.map(p => p ? `${p.k}/${p.K}` : 'none').join(' ')} — a heavy job was dropped or flown twice)`);
  }
  const secs = results.reduce((m, r) => Math.max(m, +r.secs), 0).toFixed(1);
  // (the user, 20 Dec 2026) a gate with a PARKED row says so in the summary: the row is measured and printed, and fails nothing
  const parked = results.reduce((s, r) => s + +((/^PARKED ROWS: (\d+)/m.exec(r.stdout || '') || [0, 0])[1]), 0);
  return { pass, skipped, secs, shards: results.length, parked };
}

(async () => {
  const t0 = Date.now();
  const byGate = new Map(selected.map(g => [g.id, []]));
  const done = new Map();
  let cursor = 0, nDone = 0;
  const flush = () => {   // print in GATES order, a gate as soon as it and every earlier one is done
    while (cursor < selected.length) {
      const g = selected[cursor];
      const rs = byGate.get(g.id);
      const need = jobList.filter(j => j.gate === g).length;
      if (rs.length < need) break;
      rs.sort((a, b) => (a.job.shard ? a.job.shard.i : 0) - (b.job.shard ? b.job.shard.i : 0));
      done.set(g.id, printGate(g, rs));
      cursor++;
    }
  };
  const running = new Map();
  const ticker = jobs > 1 ? setInterval(() => {
    const now = Date.now();
    const live = [...running.entries()].map(([k, t]) => `${k} ${((now - t) / 1000).toFixed(0)} s`).join(', ');
    process.stderr.write(`[run_gates] ${nDone}/${jobList.length} jobs done · running ${live}\n`);
  }, 30_000) : null;
  await runPool(jobList, jobs, j => running.set(j.key, Date.now()), r => {
    nDone++;
    running.delete(r.job.key);
    byGate.get(r.job.gate.id).push(r);
    if (!wallTab[r.job.key]) wallTab[r.job.key] = {};
    wallTab[r.job.key][mode] = +r.secs;
    flush();
  });
  if (ticker) clearInterval(ticker);
  flush();
  try { fs.mkdirSync(path.dirname(WALL_FILE), { recursive: true }); fs.writeFileSync(WALL_FILE, JSON.stringify(wallTab, null, 1) + '\n'); } catch (e) {}

  let anyFail = false;
  console.log('\n──────── summary ────────');
  for (const g of selected) {
    const d = done.get(g.id);
    console.log(`${g.id.padEnd(9)} ${d.skipped ? 'SKIP' : d.pass ? 'PASS' : 'FAIL'}  ${d.secs.padStart(6)} s${d.shards > 1 ? `  [${d.shards} shards]` : ''}${d.parked ? `  [${d.parked} row${d.parked > 1 ? 's' : ''} PARKED]` : ''}`);
    if (!d.pass) anyFail = true;
  }
  const total = selected.reduce((s, g) => s + Number(done.get(g.id).secs), 0).toFixed(1);
  console.log(`${'total'.padEnd(9)}       ${total.padStart(6)} s`);
  if (jobs > 1) console.log(`${'wall'.padEnd(9)}       ${((Date.now() - t0) / 1000).toFixed(1).padStart(6)} s  (jobs ${jobs})`);
  // The verdict NAMES the tier. A core pass proves the garage; it says nothing
  // about the slow full-tier sweeps, and calling both "BATTERY: PASS" is exactly
  // how a green run stops meaning anything.
  if (anyFail) console.log(`\n${coreOnly ? 'CORE ' : ''}BATTERY: FAIL — never deliver red.`);
  else if (coreOnly)
    console.log(`\nCORE BATTERY: PASS — ${skipped} full-tier gates SKIPPED.` +
                '\nNOT a delivery verdict: run `node tools/run_gates.js --all` before delivering.');
  else console.log('\nBATTERY: PASS');
  process.exitCode = anyFail ? 1 : 0;
})();

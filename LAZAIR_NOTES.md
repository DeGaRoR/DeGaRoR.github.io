# A0-WAVEC Lazair / Risen notes (scratch, not for commit)
Scratch: C:/Users/denis/AppData/Local/Temp/claude/cd698eca96720e87/e1616bf3-0974-47f2-8f24-c7f55120444f/scratchpad/wavec (probes laz_stand.js laz_moments.js laz_geom.js gains.js)
## Lazair_3 findings (node, flat grass)
- body line noseFrame->tailMid 10.78 deg tail-up in design frame (Cub 3.43, Risen 0.29); solver thrust = -(cos tl xAft + sin tl yUp) -> -7.5 up-tilt flew as 3.3 deg DOWN (world at rest: +3.6 vs drawn +14.0).
- thrust moment about CG at rest 497 N m nose-down (correct shaft: ~353).
- full power from rest flips over the nose wheel in 2-3 s (tilt0 / propFx off: identical; half power: fine; old fixture 11-24 also flips at full).
- moment budget: ground barely resists initially (nose leg soft/transient), static tipping about nose ~27 deg extra.
- tw_probe roll flips; circuit ABORT@4 (nose-over reject). rudder case 15 m circle.
- mass 271.5 kg (gross), Vh 0.127 FAIL, no pitch stiffness (flightq). Real Lazair 2x Rotax 185 9.5 hp, empty 90 kg, MTOW 204; build 2x rotax277 (577 N each).
- castoring V-tip wheels (xwFree): no side force aft of CG -> ground-loop prone; wheelsOnGround/wheelContacts ignore refs.xw.
## Risen
- pilot_trace calm: climb limit cycle, pitch 2-13 deg ~0.6 s, de bang-bang -0.3..0.35; downwind calm. Vh 1.0, elevator Cm 0.869 (huge), cnb -0.001 FAIL. mains 1.16 m aft of CG (nose share ~53 %), rotate-pull at 25.6 m/s. Suspect pitchP floor 0.3 (genGains) -> gains.js run pending.
## Fix in progress (branch a0/wavec-handling)
- 62_gen_aero genParams params.thrAxis (rod only) ; 30_solver thrust TAX + wash WAX/WAXV.
## 29 Nov ~01:00 progress
- rebased on e58dfaa99: 4478f0de6 (fix), merged 97b91f980 (b303d0999). Uncommitted: 64c aids `force` (thrAxis-based arm/arrow), app.js arrow reads t.force.
- scratch base core: wavec/base_core.js (master e58dfaa99 built). bitid.js base vs branch running (cub c172 jodel rufus lazair x2).
- NOTE Rufus IS a rod boom (builds/rufus_2026-10-18_certified.json) -> will move; also chinook, superpetrel, ruckus, buggy/roadster/utility vehicles, birdman, pusher v8.
- page run after QUIET 01:25: --gpu lane, headed, title "A0-LAZAIR real run", <90 C; persona user's + student; taxi from parking, takeoff, circuit; F8 log (FLIGHT_REC.save). Seed flydiy.wip (logged).
- 03:10 step1: 64c/app.js committed (arrow = flown line on every build)
- 03:15 built fb242e29c (src d8d745416). fleetscan.js -> wavec/fleet.txt: force line old->new (deg up of design x): ROD movers archaeopteryx +7.80, lazair_user fix +9.26, Lazair_3 +10.73 (-3.23->+7.50), buggy +5.87, superpetrel_V4_2 +5.79, chinook +2.79 (-7.79->-5.00), v8 pusher -2.81, utility x3 +1.89, roadster -1.47, v7 ul floats -0.30, rufus +0.23, ruckus +0.15. All non-rods d 0.00.
- 03:40 NOSE-OVER re-measured (wavec/noseover.js, no_*.txt; nostatic.js): base step full power -> tailUp 84.7 deg at 3.2 s (flip). FIX step full -> holds 4.1 deg on 4 wheels, tail lifts only at speed (6 deg @13.6 m/s, max 10.3 @19 m/s); ramps 3 s / 6 s same. Static: W 2664 N, T 1153 N, engines 0.47 m above / 0.54 ahead of CG; thrust moment about CG old 504 N m, new 372; weight about the mains (0.21 m ahead of CG) 567 N m max; nose wheel tw 0.85 ahead -> 2273. Force line 3.6 deg up of ground (old) vs 14.4 (new). At 204 kg W*0.21 = 420 -> margin smaller (heavier build helps here). Base flip: ground gave ~0 nose-up for 0.25 s after the step (nose leg soft/transient) -> momentum; physically the nose wheel alone (2273) should catch 504: flag only.
- 03:50 bitid2.txt (built fb242e29c vs base_core): BIT-IDENTICAL (params same, p/v md5 at 10/20/30/40 s) cub, c172, jodel, dc3, stearman, pc6_drafting. MOVED (params same bar thrAxis): rufus, chinook, archaeopteryx, superpetrel_V4_2, ruckus, buggy, v8 pusher.
- PLANELISTS: git mv lazair_user/minimax_derived fixtures -> tools/fixtures/test_copies/, AIDS+RADIALDIV repointed, rows n100/n101 legacy (uncommitted yet)
- pilot_trace base/fix rufus chinook archaeopteryx running -> wavec/pt_*.txt
- 03:35 PLANELISTS commit done (build unchanged, no built commit). base worktree D:/Dev/wt-wavec-base (detached e58dfaa99) for page/gates.
- pilot_trace calm HOME (base vs fix): RUFUS same to 0.1 s/1 m (run 61->62 m, lift-off 17.6->17.7, landing sink 0.6->0.58); CHINOOK same (lift-off 22.9->23.0, run 154, sink 1.8->1.86, landing 10->9 m past aim; climb de reversals 120->74/min).
- page script: wavec/laz_page2.js (--load: garage #gFile via DOM.setFileInputFiles, no WIP seed)
- ARCHAEOPTERYX pilot_trace: BASE rejected-takeoff @8 s (V 0: 331 N thrust 8.7 deg INTO the ground, sits on a skid); FIX flies the circuit and lands (--max 1200: lift-off 13.1 m/s after 357 m, landed sink 0.5, stopped 575.6 s; default --max 560 gave up on a 144 s final).
- 03:45 page run #1 (base expert, --load) FLEW THE WRONG PLANE (479 kg, 1 engine): fresh profile = empty stand + NEW_PLANE chooser; killed the loop (rig SIGTERM; killed old A0-WAVEC token waiters 153561/4176527 from the last agent). Diagnosing with wavec/load_diag.js.
- 04:05 load_diag: the Load never fired (my bug: rig.cmd returns the whole CDP message -> objectId is ob.result.result.objectId). Fixed in laz_page2.js + load_diag.js; laz_page2 now Escapes the new-plane chooser (fresh profile, empty stand) before Import.
- 04:08 diag4: WIP seed flies the Lazair (271.5 kg, 2 eng) - fallback. pages.sh relaunched with the fixed --load.
- 04:15 page run base/expert: Load works (52115 chars WIP, flying 271.5 kg 2 eng). Runs continuing: wavec/pages.txt, page_<tag>_<persona>/run.log, samples.json, flightlog_save.json
- PAGE base/expert (e58dfaa99): TAXI only for 247 s (647 m at 1.2-4.8 m/s, thr 0.5, nose 4-18 deg down), never reached the runway, END crashed 'a gear member broke'. log flydiy-flightlog-20261129T031136-8ngw.json (in page_base_expert/)
- base/expert taxi: net displacement 183 m of 647 m path, total track turn 19136 deg (~53 circles, ~77 deg/s): it SPINS on the ground, not a thrust problem. fix/expert also still TAXI at 5.5 min wall - checking.
- PAGE fix/expert (fb242e29c): no gear break but STILL TAXI-spinning 420 s (1073 m path, net 168 m, track turn 27245 deg, Vg<=5.9, thr 0.5); force 13.6 deg above horizon (base 2.9). TAXI fail is ground steering, not thrust. Node hands-off taxi (taxi.js) not diagnostic (thr .5 -> 25 m/s). Next: student runs, then --skip (game's Skip to line-up) base/fix for take-off+circuit.
- taxi cause (reading 30_solver): Lazair rests on mains (0.21 m ahead of CG) + castoring V-tip wheels (refs.xwFree: rolling drag only, no side force); the steered front wheel (twSteer*dr) is a bumper (user 24 Nov: 'front wheel is there for braking'), barely loaded -> no yaw stiffness aft, mains ahead of CG = ground-loop geometry; the taxi pilot spins it. NOT changed (separate finding).
- PAGE base/student: TAXI only, crashed 'a gear member broke' at sim 91 s (238 m path, net 51 m, 7256 deg turn). log flydiy-flightlog-20261129T033010-6g53.json. pages2.sh ready (--skip line-up runs).
- PAGE fix/student: no break, TAXI-spin 420 s (1086 m path, net 133 m, 24292 deg). log flydiy-flightlog-20261129T033455-8e0.json. 04:46 pages2.sh (--skip) launched.
- PSKIP base/expert (Skip to line-up): ABORT at sim 5.4 s (Vg 3.1), STOPPED 13 s - the pilot rejects the take-off (the nose-over reject, as node ABORT@4).
- PSKIP fix/expert: ROLL 5.6 -> LIFTOFF 11.1 s at 25.9 m/s -> CLIMB (pitch max 13, no loop) to 323 m agl -> crosswind/downwind/base/final; on FINAL at idle (thr .03) speed bled 24->15 m/s with de rising to .35, stall at ~15 m/s bank 47, nose -60, full power, dive, END 'a wing member broke' at sim 206 s, 100 m agl, 33 m/s. Build has Vh 0.127 / no pitch stiffness (notes) - handling, not thrust.
- PSKIP base/student: ABORT@5 STOPPED@13 (same as expert). PSKIP fix/student: take-off + climb fine (318 m), FINAL at idle, GOAROUND at 91 m agl 18.8 m/s: thr 0.03 -> 1 in one step, nose DOWN -10 -> -59 deg in 1.6 s (the high thrust line, 0.47 m over the CG, 1153 N, Vh 0.127), then tumbles (pitch +-85, V 3-5 m/s, vs -15) to the ground, END 'a cabane member broke' sim 327 s. Logs: pskip_* flight logs ezje (base exp), 6d7b (fix exp), 104h (base stu), bt71 (fix stu).
- 05:15 gates.sh launched (chunks, branch then base)

2026-12-20T17:42:35Z
RUNNING: pilot-nine-gates (036d044e4) gate 6 of 18, FINALCLEAR, since 17:41Z; a0-late-2 goes in at the gate boundary right after it
QUEUE PLACES: 1 a0-late-2 (6f2ea7d22, A0 Assist; tree verified, starts after FINALCLEAR) / 2 pilot-nine-gates (12 of 18 left after FINALCLEAR) / 3 pilot-nine-master (87f68efbb) / 4 ws365-4 / 5 points36-2 / 6 reds-43-3 (d36f0d229, A0 REDS) / 7 rg-grass130-1 (7c115e1e2, World rocks & ground, jumps no one)

WORKER-5: node v22.23.5, 4 CPUs, 15 GiB RAM, no swap. One heavy job at a time.

Finished jobs:
- TOUR ended 11:16:55Z while the idle probe ran (from 11:14:34Z): tree-sheets-2 waits for it (<= 25 min). Then the crash probe and cabinfar-12 run 3 (f94415171) are HELD (page jobs; tree-sheets-2's page gates follow) until a gap.
- A0 ~11:25Z: the simple-cabin bench (cabinfar-12 crash probe, then cabinfar-13, now cabinfar-14 which replaces 13) at tree-sheets-2's step boundary after its dump on N2; tree-sheets-2's remaining steps wait for it. cabinfar-14 runs in two lanes.
- engunits-ab-2 (* Livery ~12:10Z): replaces engunits-ab-1 part 2 (dropped, never ran); normal order, after presetnote-1.
- RULE (12:1xZ, after 3 OOM kills): memory limit 13.35 GiB (cgroup); a page process takes 2.5-5.4 GB; a CABINFAR run opens two. Nothing beside a CABINFAR run; page jobs one at a time.
- tree-sheets-3 (* World · piers ~12:45Z) replaces tree-sheets-2's rest (dropped); after cabinfar-14, before draw-who-1.
- pilot-tips-b (* Pilot ~14:25Z, 'tonight'): arrival order, last (after engunits-ab-2), alone; no a0-/pl-/perf- id or A0 order to move it. A0 can move it.
- a0-sheets (A0 Assist ~15:08Z) replaces tree-sheets-4 (withdrawn by piers): right after draw-who-1 (running, left to end), then progsort-p1 (held).
- cabinfar-17: dropped by its owner ~15:22Z before it started.
- draw-out-1 (piers ~15:35Z, not urgent): last, after pilot-tips-b; 6144 as draw-who-1.
- run_gates' TREESHEETS row has no timeout -> cut at 1800 s on this box (the check takes ~38 min here). A direct run (--cap 3600) gives its verdict.

- cabinfar-11 (442f28fc5, build c94b673d14c5) DONE 10:05Z: step 1 jodel/beaver PASS, C172 FAIL [C8], pc6 FAIL [C5]; step 2 10 PASS, FRAMECOST 16, JOINPARITY 4; C172 _b (15dcb180a check) PASS; 5 counts exit 0
pilot-bowl-g1-w5 (90e51f3b2, build acedfc6abb97): TOUR FAIL(2)/FAIL(4)/FAIL(1)/PASS; the 7 FAIL rows identical to pilot-least-h2's; DONE 11:2xZ
cabinfar-12 (d713b5bb4 build c94b673d14c5; probes b6bb20f0c): CABINFAR PASS x2 (C5 ok on PC-6, Cub, C172); probes drop4/drop8 no crack, idle VANISHED 87, crash 4 cracks kept; run 3 dropped; DONE 11:5xZ
cabinfar-13 (f6d43eee6): lookprobes x2 exit 0; A and Cub hurtprobe stopped (owner), C skipped; DONE 12:0xZ
engunits-ab-1 (f3c8796cc): part 1 SELF PASS, AB 49/49, COOL PASS x2, ENGUNITS PASS; part 2 dropped (engunits-ab-2 replaces it); DONE 12:1xZ
tree-sheets-2 (7977e0699; fed1e4f75/4b0972afc): step 1 TREESHEETS PASS; dumps M2 54 sheets, N2 32 sheets (same trees 43f8fdca); rest dropped (tree-sheets-3); DONE 12:4xZ
cabinfar-14 (16a265a68 build f6011333c9a7): E C172 PASS, G Cub PASS, PC-6 FAIL C19 (check), Jodel PASS; new check file: Beaver PASS, PC-6 PASS; F no verdict (OOM, moved); DONE 13:0xZ
tree-sheets-3 (adc57d510 build e5e5e378bce6; M 1a0ec985d): TREESHEETS PASS; dumps 54 -> 36 sheets, trees the same; IMPSHARE, NOCONES, WORLDRENDER PASS; DONE 15:0xZ
tree-sheets-4: withdrawn before it ran (a0-sheets replaces it); DONE 15:1xZ
draw-who-1 (e07f03282): re-run exit 0, DRAW_WHY_OK, 2 BY CASE, 2 WHO, 2 THE SWITCH; DONE 15:1xZ
cabinfar-17: dropped before it started (WORKER-1); DONE 15:2xZ
a0-sheets (450540ad2 build c5f3015efafa): BOOT/UISMOKE/GFX/IMPSHARE PASS; FRAMECOST FAIL (16) = a0-189b's names (2 gl.calls numbers -4); WORLDRENDER FAIL (impostor 52565 != canopy 50315); TREESHEETS NO VERDICT (run_gates 1800 s cut, all printed rows ok); DONE 16:0xZ
progsort-p1 DONE 16:08Z: PROGSORT PASS, P1r/P2r ok (claude/ci-results-progsort-p1)
pilot-tips-b DROPPED 16:16Z by * Pilot (replaced by pilot-taxi-fix-2/-live-2)
a0-sheets-ts DONE 16:46Z: TREESHEETS PASS direct --cap 3600 (37.7 min)
pilot-taxi-fix-2 DROPPED ~16:55Z by * Pilot (replaced by pilot-taxi-fix2-2)
deform-ws189-card STOPPED 17:39Z on A0's order (c1 partial, NO VERDICT)
DROPPED 17:39Z on A0 Integration's order (week wrap-up), never ran: deform-ws189-master, floatkit-2, planes-ws332-r1-b5, planes-ws332-r1-m5, presetnote-1, engunits-ab-2, pilot-taxi-fix2-2, pilot-taxi-live-2, draw-out-1, progsort-pics-1, treesheets-shards-1, pilot-taxi-far-fix, pilot-taxi-far-live
a0-198is DONE 17:48Z: IMPSHARE PASS (527 s) on 3000143ba
afbinv-1 DONE 18:50Z: census exit 0, json+err pushed beside summary
a0-lights-1 DONE 19:0xZ: closed after stuck (0 failed) and lift (1 failed, row 12); rest replaced by a0-warm-1
afb0220-cook STOPPED 19:04Z by its owner (NO VERDICT), replaced by afb0220-gates-2
pl-gpunames-1 DROPPED ~19:4xZ by Perf Lead (to WORKER-3)
afb0220-gates-2 DONE 19:49Z: TAXICLEAR/CONTACT/MICRO red on branch and master; CONTACT concrete band branch-only; census after pushed
a0-last-1 DONE 20:32Z: JOINPARITY 3 FAIL on m and c (same rows); w 11 PASS + HULLWARM/PROGRAMS crash (same on m); g 3 PASS; rows not on m: none
afb0220-gates-3 DONE 20:44Z: master TERRAINMATCH/PREMRASTER/PREMCOOK FAIL, SCENERYED PASS; branch SCENERYED FAIL(1) timing 2716>2500 ms
a0-fw-1 CANCELLED ~21:5xZ by A0 Assist before it started (replaced by a0-water-1)
a0-water-1 DONE 22:01Z: FRAMECOST FAIL (16) on b 0616e7929 and m 87f68efbb, same 16 rows, same numbers
a0-fog2-1 DONE 22:43Z (STOPPED after batch 1 by A0 Assist): CLOUD PASS, CLOUDSOFT PASS (SwiftShader) on d2faaceb3
engunits-ab-3-a DONE 22:55Z (Livery, moved to front by A0): build exit 0; self PASS; ab exit 1, 47/49 identical, DIFF layout pylon on the fuselage + rear fuselage stubs; COOL x2, ENGUNITS, MOUNTMATCH PASS
a0-warm-1 DONE 23:34Z: C 4 FRAMECOST rollout rows not on M; L none not on M (10 FRAMECOST rows higher on L); LINKFRAME on L 5 parts 0 failed; CABINFAR PASS on C
pilot-ow2-gates, pilot-ow2-master REPLACED ~23:4xZ by * Pilot (neither had started) with pilot-nine-gates, pilot-nine-master
engunits-e2-1 DROPPED ~23:5xZ by its owner before it started (replaced by engunits-e2-2)
reds-40-1 DONE 00:49Z (1bb4c5303): GARAGETAPS, ARCHETYPES (2/4 shards), ENGCONFIG, WORLDRENDER (threw) FAIL; 21 PASS; RWYTREES 5/5 shards PASS
reds-41-1 DONE 00:55Z (48e96d5d6): GARAGETAPS PASS
a0-reds41-1 DONE 02:26Z (b47b8e6ea): nothing new; ROUNDTRIP FAIL(5) = master; TREEHIT/STRIPWORKER PASS alone after OOM side by side; LINKFRAME no tool
rg-veg DROPPED ~02:4xZ by World · rocks & ground before it started (WORKER-3 gets the new commit)
rg-same-a DONE 02:43Z (60b1f895a): _same_marks exit 0, 16 SAME + 16 TIME lines
rg-same-b DONE 02:47Z (3f7b643ee): exit 0, 16 SAME + 16 TIME; SAME lines = rg-same-a's word for word
rg-farplan DONE 02:57Z (f9bb7b71b): ROCKMAP, ROCKDARK, COVER, LAWN, COVERBLOCKS, COMMITHYGIENE all PASS
rg-veg-3 (35a0af177): DONE 03:2xZ, 12 PASS, 3 FAIL (GFX 4, COVER 1, FRAMECOST 18: 2 only here = rollout updateMatrixWorld)
rg-veg-4 (f3be09da6): DONE 03:3xZ, GFX PASS, COMMITHYGIENE PASS, COVER FAIL (1, same 21d row)
rg-veg-5 (913f9f24d): DONE 03:4xZ, COVER FAIL (1, 21d); replaced by rg-veg-6
rg-veg-6 (9ed90ba30): DONE 03:5xZ, 5 PASS, COVER FAIL (1), FRAMECOST FAIL (16, all on master)
rg-veg-7 (73220248f): DONE 04:1xZ, COVER PASS, COMMITHYGIENE PASS
a0-low-1 (f6c44ea2a): DONE 04:2xZ, lines 1-4 only (5-7 left out for a0-whole-1): 13 PASS, 4 FAIL (GFX, COVER, ASSETS known, FRAMECOST 16+2 known)
a0-whole-1 (62e4382a6): DONE 06:xxZ, 35 PASS, 4 FAIL (FRAMECOST 16 exp, ROUNDTRIP 5 exp, BOOTLIFT 1 = reds-full, CABINFAR 2 NOT exp)
engunits-e2-3 (8bc80ca54): DONE 07:xxZ, three 3/3; ab NO VERDICT (base unbuilt); gates 22 PASS 4 FAIL (2 PARTS rows not master's)
engunits-e2-4 (f221d098b): DONE 08:xxZ, AB 49/49; PARTS FAIL (switch row gone), ENGUNITS FAIL (1, row 5)
a0-c8-1 (w 62e4382a6, c 02da6b561): DONE 09:4xZ, C8 craft sums ON=OFF at 48 frames; 960: cub 50/46 (w) 49/46 (c)
engunits-e3-1 (f8cd2d40f): CANCELLED by its owner (Livery ~09:5xZ) before ab or gates ran; only its 07:52Z build had run; nothing more pushed.
a0-c8-2 (b5ecb2cbe): DONE 10:2xZ, no [FAR]/cabin part under ON in MOVERS; mover FAIL (2), gate FAIL (1, cessna C8)
a0-c8-3 (2801b2dd6): DONE 11:2xZ, CABINFAR x2 FAIL(1) cessna C8 w1 1/0; 960 FAIL(2); counter-test bites (cabinFar 12 ON); LAWN not run
a0-cand1-5 (b6bf9edd5): DONE 12:2xZ, 8 PASS / 0 FAIL / 1 NV (mist); DERIVED 41, 2 PASS; 8 planes -> a0-derived-3
livery-10-ten-2 (c8bc155f9): CANCELLED by its owner before it started; nothing run or pushed.
a0-c8-4 (42a820d79): DONE 12:5xZ, CABINFAR x3 PASS; 960 FAIL(1) cessna; counter-test bites
rg-rockgrid-1 (c2410f7ff): DONE 13:2xZ, 8 PASS, FRAMECOST 16 + COVERGROW 1 red on base 3a90d3e17 too
a0-small3-2 (312990b1d): DONE 14:1xZ, PLANELOAD/GARAGEBUGS/CABINFAR PASS; ROUNDTRIP 6 (1 row not on m); FRAMECOST 16 = m
reds-taxi42d-1 (9dce0709b): DONE 14:1xZ, ENGTORQUE PASS, FLIGHTQ FAIL (1, Birdman rejected-takeoff)
a0-grow-2b (0d85424cc): DONE 14:4xZ, COVERGROW PASS (10 rows ok)
rg-rockshare-1 (48f056ff6): DONE 15:1xZ, 8 PASS, FRAMECOST 16 = base ab5518320 word for word; 9a-9f ok
pl-memfc-1 (master 87f68efbb / 09372b147): DONE 15:4xZ, same by row name; only memory lines and wall differ
rg-grassask-1 DONE 17:42Z (2b87d470a vs 125ed0c0c): 11 PASS/4 FAIL, reds same on base, flight base=branch byte-identical

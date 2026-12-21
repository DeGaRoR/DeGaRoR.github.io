2026-12-21T20:19:10Z
RUNNING: a0-lights-2 since 19:40:50Z (LINKFRAME whole, 6 shards each alone)
QUEUE PLACES: 1 a0-lights-2 (115870502, LINKFRAME whole; running) / 2 nc3-node-base (fcc24a5eb, batch 5 of 5; after a0-lights-2) / 3 width-1-ab (A 4ecdcd9a1 vs B master, 30 gates; ENGN no gate, left out) / 4 ws395-1 (96364e281, 8 gates one at a time, then master) / 5 engrows-1-ab (A dc1f340a8 per the update, B master 6167a7873; emit, before/after probe 2fa3072f0, 40 gates each; arrival order)

WORKER-5: node v22.23.5, 4 CPUs, 15 GiB RAM, no swap. One heavy job at a time.

Finished jobs:
(last 36 of 84; every result is on its claude/ci-results-<id> branch)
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
a0-late-2 STOPPED 18:03Z by its owner (6f2ea7d22): L1 killed, no GATE line, L2-L4 dropped; covered by a0-cand2-5
a0-cand2-5 DONE 21:41Z (9e1e85e75): 7 PASS/1 FAIL (DERIVED list:106 Spitfire WIP, red on base 6167a7873 too)/3 NO VERDICT (mist, LINKFRAME x2 module missing)
a0-cand3-5 DONE 21:44Z (fcc24a5eb): 3 PASS/0 FAIL/0 NO VERDICT (ROCKDARK, COMMITHYGIENE, BUILT)
cut2-r43-1 DONE 01:05Z: 9 PASS / 4 FAIL (TOUR, ALTIPORT, FRAMECOST, ROUNDTRIP) / 0 NV; mist exit 0 -> claude/ci-results-cut2-r43-1 5e9871cf4
pilot-nine-gates DONE 03:36Z: 4 PASS / 14 FAIL / 0 NV (red only here: ONEWAYLAND, SPAWNSEAT, CITYCOOK, MAPBAKE, WS109) -> claude/ci-results-pilot-nine-gates 827346939
pilot-nine-master DONE 03:36Z: 9 PASS / 9 FAIL / 0 NV, by-row comparison included -> claude/ci-results-pilot-nine-master b180750c8
ws365-4 DONE 03:38Z: FLIGHTREC PASS, LAZY FAIL (1), same row on master -> claude/ci-results-ws365-4
points36-2 DONE 04:23Z: 5 PASS / 4 FAIL (WORLDRENDER, CONTACT, MICRO, FRAMECOST) / 1 NV (PROGRAMS crash), same on master -> claude/ci-results-points36-2 e362c968b
ws405-2 DONE 04:56Z: 3 PASS (CLOUD, CLOUDSOFT, ASSETS) -> claude/ci-results-ws405-2
rg-grasslog-1 DONE 05:06Z: 78591a99d COVER/GREENGRASS/LAWN/COMMITHYGIENE PASS, COVERGROW FAIL (2); parent COVER FAIL (1, GRASS-GAPS only) -> claude/ci-results-rg-grasslog-1
rg-grass130-1 DONE 2026-12-21T06:18Z 0e39bbf0f (7c115e1e2: 5 PASS / 4 FAIL COVER 1, COVERGROW 2, COVERBLOCKS 1, FRAMECOST 16; base 088dd1e3b: COVER PASS, others same reds)
rg-treewalk-2 DONE 2026-12-21T07:21Z c8efa81c1 (b280efcf1: 11 PASS / 2 FAIL SCENERYED 1, FRAMECOST 15; base fcc24a5eb: same reds)
rg-treerows-1 DONE 2026-12-21T08:26Z 09bab1ea0 (ea1845e3d: 9 PASS / 1 FAIL FRAMECOST 19; base b280efcf1 FRAMECOST 15; 4 rows branch only: stand/world grHeight+terrainH)
rg-treerows-probe DONE 2026-12-21T11:28Z c42c9cb97 (stand: A fill BUSY, B QUIET; grHeight A 1435.5 / B none; no SETTLE, not set)
a0-cand5-4 DONE 2026-12-21T12:04Z 6a4ad4518 (1f6d12a7f: 4 PASS / 2 FAIL ROLLANIM 1, INSTANT 4; nothing skipped)
ws405-3 DONE 2026-12-21T14:18Z (93f6b3262: 4 PASS; CLOUDSOFT page ran)
a0-rollanim-1 DONE 2026-12-21T14:43Z bc76b27a6 (ROLLANIM x6: ours P/F/P, base F/P/P; each FAIL 64.1 vs 64)
a0-cand7-2 DONE 2026-12-21T15:50Z (28eb53644 CLOUDSOFT PASS 1348 s, pages ran)
rg-treerows-2 DROPPED by owner before start, 18:42Z (nothing ran)
rg-treerows-3 DROPPED by owner before start, 18:42Z (nothing ran)
reds-jp-1 DONE 2026-12-21T19:41Z (3ce52a883: JOINPARITY 3 FAIL; page ran, google-chrome SwiftShader, page_c7.json pushed)

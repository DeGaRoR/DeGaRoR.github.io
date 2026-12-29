# WORKER-4 status
2026-12-29T23:50:08Z
RUNNING: evenpres-1 (A0 REDS) since 23:50Z
QUEUE PLACES: 1 WS-847 job (A0 REDS, Perf): slot kept free for it until 01:00Z, ref not yet sent / 2 c30tv-W4 (A0 REDS, TV2b catch-up count, 9fa6d83302, 51 gates + 7 DERIVED, ~3.9 h): starts 01:00Z, or after WS-847 if that comes first / 3 PARKED reds-c2-4 / 4 PARKED planes-ws657-g2 ARCHETYPES rerun / 5 helpers 9, 19, 27 idle; 26 disconnected
PROGRESS (refreshed every 20 min while a job runs): pl-edit-d0 at 01:54Z: 
LIGHT: closed while a heavy job runs (no light jobs queued)

Machine: 4 CPUs, 15 GiB RAM, no swap, node v22.23.5. Full (unshallow) clone.

## Finished jobs
ptmemo-1a DONE 07:01Z (A0 REDS): COMMITHYGIENE PASS, build 0, COVERBLOCKS PASS (711 s); run.sh exit 1, its summary DONE ALL PASS (c65a7cfb9c)
c28-2 DONE 10:02Z (A0 REDS release count, lines 1-9): PASS 7 / FAIL 1 (DMGSCAR 2 of 111) / NV 0 (4c07b53e4c)
deform-ws681h-rc-a DONE 12:48Z (A0 REDS, Deform H on the RC part A): STANDYIELD NO VERDICT (1800 s cap; -> ws681h-sy4); damage gates 17 PASS / 7 FAIL; DMGCERT, COMMITHYGIENE, ARMLOAD, FLATPOST PASS; JOINPARITY FAIL (the 3 base rogues) (d6826d5cee)
ws681h-sy4 DONE 13:14Z (A0 REDS, STANDYIELD in 4 shards): COMMITHYGIENE PASS, build 0, STANDYIELD PASS (4 shards, 1506 s); run.sh exit 1 though its summary says DONE ALL PASS (c285625e22)
deform-gwhy-2 DONE 14:09Z (A0 REDS, Deform analysis): DONE, builds 0/0, plain and diag rc 0, all 4 end hashes SAME (f6b9c90bd1)
deform-cutms-2 DONE 14:15Z (A0 REDS, Deform analysis): DONE, builds 0/0, 3 runs rc 0 (35eaa8aba3)
fseed2 DONE 14:27Z (A0 REDS): DONE ALL PASS (COMMITHYGIENE, build, UPDATE, PLANETHUMB, CANDIDATES, WEARTAB) (2844c5cfdc)
fseed2-rc DONE 14:31Z (A0 REDS, control on the RC tree): DONE ALL PASS, same 6 as fseed2 (a148cc98a9)
stolprobe-1 DONE 14:33Z (A0 REDS, Pilot's STOL probe): build 0, both probes exit 0 (C172 rejected-takeoff at 9 s; STOL Cub liftoff 8 s) (3e89cf7fed)
deform-perfrest-a DONE 14:47Z (A0 REDS, Deform): DONE; build 0, 4 gates PASS, probe PASS with 1 PERFS line (4f9ff4a0bd)
deform-perfrest-b DONE 16:04Z (A0 REDS, Deform): DONE ALL PASS (COMMITHYGIENE, build, SIMWORKER-EDGES 1745 s, -PAGE, -PLACE, -FLOAT) (75afbffb8f)
deform-perfrest-a2 DONE 16:18Z (A0 REDS, Deform): DONE; build 0, 4 gates PASS, probe PASS, 1 PERFS line (ageMs now 13-18) (21b2ac5c7e)
mw4-d DONE 17:44Z (A0 REDS, tonight's test tree, deadline 18:05Z): DONE ALL PASS (COMMITHYGIENE, build, CABIN, SWAY, STAGES, PREMISES, PARKED, TURNPAD) (557e550bfb)
deform-perfrest-b2 DONE 19:03Z (A0 REDS, Deform; rerun from its start after mw4-d): DONE ALL PASS (COMMITHYGIENE, build, SIMWORKER-EDGES 1777 s, -PAGE, -PLACE, -FLOAT) (59b2cecb5a)
deform-quietcut DONE 19:19Z (A0 REDS, Deform): DONE; builds 0/0, quietcut rc 0, 12 rows (ea597ee863)
drawcensus-1 DONE 19:27Z (A0 REDS, top priority): CHECK 0; live exit 0 DRAWCENSUS_OK; tree1 and tree1-nomirror exit 1 (3959b95e17 not on origin)
deform-restcareful DONE 19:34Z (A0 REDS, Deform): DONE; RESTCAREFUL PASS, COMMITHYGIENE PASS, eqv dive 3 of 3 IDENTICAL (685219ed9c)
liftoff-10 DROPPED 19:50Z (A0 REDS: superseded by liftoff-13p; stopped in its plateau check) (23a2e4fbd1)
liftoff-9s-b DROPPED 19:50Z (A0 REDS: superseded by liftoff-13s; never started) (8ee9aac2f7)
liftoff-13s-b DONE 20:39Z (A0 REDS, LIFTOFF shards 6-11 of 24): FAIL in all 6 (4/6/3/2/3/1 = 19 rows), build 0
liftoff-13p DONE 20:50Z (A0 REDS): build 0, PLATEAU exit 0, GATE LIFTOFF (plateau): DONE (ab3c8d5021)
drawcensus-1b DONE 20:51Z (A0 REDS): CHECK 0; tree1 and tree1-nomirror exit 1 (3959b95e17 still not on origin): NO CENSUS
rwycone-1 DONE 20:52Z (A0 REDS): build 0; RWYCONE exit 1 - the census crashed: ENOENT flyDiy/builds/dc3_2026-10.json; MATTERS 0 (769906ed4c)
obstarm-1 DONE 21:59Z (A0 REDS): run.sh 0; all 12 pages exit 0; C vs A and B vs A SAME (20 ticks) at tw_ski, HOME, w20, w8 (ef80e7b52d)
t29b-2 DONE 02:00Z (A0 REDS release count, 3da136bf97): gates PASS 54 / FAIL 2 (DMGSCAR 2 of 111, LINEUP 1) / NV 0; DERIVED 5 PASS, list:27 FAIL (0e1eae863c, shared branch t29b-count)
drawcensus-1c DONE 02:01Z (A0 REDS): FETCH FAIL tree1 (claude/scratch/reds-tree1-3959b95e17 not on origin, 3 tries); CHECK 0; both censuses exit 1: NO CENSUS (699985db63)
drawcensus-1d DONE 02:17Z (A0 REDS, rerun of 1c): FETCH ok; tree1 + tree1-nomirror at 3959b95e17 both exit 0 DRAWCENSUS_OK; fetch.txt empty (69e0423c15)
ws836-1 DONE 04:22Z (A0 REDS, Perf WS-836, 3fc7a65e50): DONE ALL PASS (COMMITHYGIENE, build, 9 gates incl. new TREEROOM, node --check x3) (43c6beec16)
ws772-8 DONE 04:48Z (A0 REDS, seaplanes probe, scratch): build 0, probe8 0, modes A B D E F exit 0 (1df6ab6814)
ceilgrid-8 STOPPED BY REDS 05:27Z (superseded by ceilgrid-9): straight GROUNDCEIL FAIL (1 row: 11e mk_sea Petrel, shore not reached); run_gates copy killed: NO VERDICT (c2e487625e)
ceilgrid-9 DONE 05:58Z (A0 REDS): build 0; GROUNDCEIL FAIL in both the straight run and run_gates_long (1 row: 11e mk_sea Petrel, 6.02 m from the shore) (a49aec3c75)
c1delta-d DONE 06:50Z (A0 REDS, BRUTUS-5 cand 1 delta d): COMMITHYGIENE+build 0; 21 gates: 17 PASS, 4 FAIL (TREECRASH, DMGSCAR 2/111, PAGEPIN - Chrome never opened its port, GE island ceiling); EXTRA 0 (7302354728)
ceilgrid-10 DONE ~06:57Z (A0 REDS): build 0; 3 path runs exit 0 (Petrel mk_sea veers to 139 deg; Petrel SEA ends 0.01 m over the ground 10 m across; PA-18 floats mk_sea straight, 13.5 m along, stops 6.5 m short)
w8probe-2 DONE 06:56Z (A0 REDS, timed, alone): master build 0; w8,w1 / w1,w8 / w20 each exit 0 (w8 8.5-8.9 ms a step, w1 6.3-6.4, w20 8.4)
ceilgrid-11 STOPPED 07:00Z for tv2pre-n (A0 priority): built 0, straight run cut: NO VERDICT; requeued (430aed0d1d)
tv2pre-n DONE 07:48Z (A0 REDS, test version 2): COMMITHYGIENE+build 0; 18 gates 15 PASS, 3 FAIL (MATONCE 3, SEATCULL 1 - impostor cone sheet EMPTY, FRAMECOST 4 - texSubImage2D bytes/grow rose); EXTRA 0 (91e38487f2)
tv2ws834 DONE 07:50Z (A0 REDS): DONE ALL PASS (COMMITHYGIENE, build, NEWPLANE STORY STORAGE BOOT, extra) (b7e19b4a46)
surfge-c1 DONE 07:57Z (A0 REDS): COMMITHYGIENE+build 0; GE FAIL (410 s); extra 0 (4dd39887ea)
ceilgrid-11 DONE 08:33Z (A0 REDS, rerun): build 0; GROUNDCEIL straight PASS 58/0 (1029.5 s, 11e now passes); run_gates_long --only=GROUNDCEIL PASS 1094.8 s, BATTERY: PASS (2094f878ae)
pacetrap-1 DONE 08:58Z (A0 REDS): build 0; PACETRAP FAIL (2), STEADY20 NO VERDICT (TRAP is not defined), EVENWAIT PACE FLIGHTREC UISMOKE MATONCE PASS; mutant exit 1 by a crash (paceTrap is not a function), no GATE line (54f07d0113)
pacetrap-2 DONE 09:17Z (A0 REDS): DONE ALL PASS (build, 7 gates); mutant: GATE PACETRAP: FAIL (3) as meant (0ec5a7baf9)
ws846-1p DONE 12:50Z (A0 REDS): DONE ALL PASS (build, PREMISES 91 s, extra) (a6896c26f1)
grassvals-2c DONE 13:01Z (A0 REDS, World-rocks): DONE ALL PASS (build, 8 gates, extra) (c325295b84)
surf4-door DONE 14:15Z (A0 REDS): DONE ALL PASS (build, COMMITHYGIENE, REGGRID 66 s, extra) (9a42a87386)
surf4-door2 DONE 14:17Z (A0 REDS): DONE ALL PASS (build, COMMITHYGIENE, REGGRID 72 s, extra) (cb845039e7)
ws784-6-diag DONE 16:56Z (A0 REDS gap job): build 0, diag 0, DIAG DONE (1975df42d3)
floatcraft-1 DONE 17:17Z (A0 REDS gap job): build 0; FLOATBITS 27,58 exit 1, GATE FLOATBITS: FAIL; LOADED rows: list:27 0 objects ok, list:58 2 objects FAIL (b7687c66ec)
known-rec-1 DONE 20:52Z (A0 REDS, recording run): build 0; SAMEBITS --only SAVED list:11 FAIL (BUILT, edVessel shell), list:95 FAIL (BUILT, export energy.vessels lv), list:109 PASS (68ea353212)

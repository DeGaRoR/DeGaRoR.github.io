# WORKER-4 status
2026-12-30T19:38:37Z
RUNNING: b5-final2-WT (A0 REDS, b5-final2 timed gates, due 07:00Z) since 19:38Z
QUEUE PLACES: 1 b5-final2-WT RUNNING since 19:38Z (A0 REDS, the Brutus-5 RC's built commit cd3d1f5c6d, NO build: FLIGHTREC PAVEMENT FRAMECOST alone, due 07:00Z) / 2 PARKED reds-c2-4 / 3 PARKED planes-ws657-g2 ARCHETYPES rerun / 4 helpers 9, 19, 27 idle; 26 disconnected
PROGRESS (refreshed every 20 min while a job runs): pl-edit-d0 at 01:54Z: 
LIGHT: closed while a heavy job runs (no light jobs queued)

Machine: 4 CPUs, 15 GiB RAM, no swap, node v22.23.5. Full (unshallow) clone.

## Finished jobs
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
c30tv-W4 DROPPED 23:51Z (A0 REDS: moved to another worker; never started here, 0 lines)
evenpres-1 DONE 23:52Z (A0 REDS, WS-847): node --check 0; SELFTEST FAIL (1) - must PASS: 'NEGATIVE for row 2 ... row 2 goes GREEN'; gate + run_gates EVENPRES FAIL as expected (d62bf0b3d6)
evenpres-2 DONE 23:59Z (A0 REDS, WS-847 row-2 fix): node --check 0; SELFTEST still FAIL (1) - must PASS: NEGATIVE for row 2 (work over a refresh kept too...) goes GREEN; gate + run_gates FAIL as expected (15e531b67f)
evenpres-3 DONE 00:11Z (A0 REDS, WS-847, cut into tv3def-W4): node --check 0; SELFTEST PASS (33 rows); gate + run_gates FAIL as expected (ac39ff4672)
mirw2-W4 DONE 00:43Z (A0 REDS, cut into tv3def-W4): PASS 2 / FAIL 0 / NO VERDICT 0 (COMMITHYGIENE, MIRROWN) (13d012ad24)
tv3def-W4 DONE 01:05Z (A0 REDS, TV3 defaults): PASS 18 / FAIL 0 / NO VERDICT 0, all 18 command lines exit 0 (a7f459043c)
stepcost-3 STOPPED 02:12Z (A0 REDS: withdrawn by its owner): leg A build 0; SHOW A 20000 and A 60000 PILOTSTEP FAIL; leg B, tracks, run_gates not run (74dc9eb170)
stepcost-4 DONE 03:37Z (A0 REDS): probe flies at 0 trees; PILOTSTEP FAIL (4/7/7/7/7) at A0, A20000, B20000, A60000, B60000; TRACKS 20000 SAME, 60000 SAME; w14 circuit never airborne with trees; run_gates line skipped (c245488c14)
stepcost-7 STOPPED 04:20Z (A0 REDS): door PILOTSTEP PASS (740 s); SHOW A 20000 PASS, A 60000 PASS; B 20000 FAIL (error, gate bug); B 60000 + TRACKS 60000 skipped (af13e3deac)
cr4-WN DONE 05:06Z (A0 REDS, TV3): COMMITHYGIENE PASS, COVERBLOCKS PASS (699 s): PASS 2 / FAIL 0 / NO VERDICT 0 (8181e6d874)
sm5-WN DONE 05:27Z (A0 REDS, TV3 step 5): COMMITHYGIENE, COVERBLOCKS, COVER, LAWN, COVERBOOT all PASS: PASS 5 / FAIL 0 / NO VERDICT 0 (58ab242012)
smr-WN DONE 06:01Z (A0 REDS, TV3 final tip): STRIPINC, PAVEXACT, COMPSTEPS, PAVEMENT all PASS, jobs=1: PASS 4 / FAIL 0 / NO VERDICT 0; no OOM, no kill line in dmesg (2f6bf7355a)
c30tv-W4 DONE 08:44Z (A0 REDS, the count, 9fa6d83302): PASS 49 / FAIL 2 (UNIFY 1 row, DMGTYRE 3 rows) / NO VERDICT 0; DERIVED 7/7 PASS; note: WORKER-10 runs the same job onto the same branch since 08:19Z (root folder out-c30tv-4/); merged, no clash (2a53161cd6)
c30f-W4 DONE 16:03Z (A0 REDS, Brutus-5 full count, 17e8389824): PASS 48 / FAIL 2 (ALTIPORT 4 rows, DESIGNCHECK 1 row) / NO VERDICT 0; DERIVED 4/4 PASS (ae97ccec0c)
treelight-4-WT STOPPED 16:05Z (A0 REDS's change: the grass row changes): attempt 1 no verdict (WORKER-4's /usr/bin/time error), attempt 2 stopped 20 s in: COVERBLOCKS, COVERGROW NO VERDICT (ca5ba4dd92)
final-V-WT DONE 16:18Z (A0 REDS, ae4a7c9b3d): COVERBLOCKS PASS, 603 s, peak RSS 5988 MiB tree / 5948 MiB largest process (ebb64ad1b3)
final-V160-WT DONE 16:44Z (A0 REDS, 19c27d9b65): COVERBLOCKS PASS, 486 s, peak RSS 4445 MiB tree / 4417 MiB largest (b27563afda)
final-V160-WT2 DONE 16:51Z (A0 REDS, brutus5-final-1 19c27d9b65): LOOKS PASS 7.6 s, SCENERYED PASS 44.8 s, PREMISES PASS 72.4 s (238247e452)
evenpres3-WT DONE 19:03Z (A0 REDS, claude/game-evenpres3 f9da9efe6e): checks 0, build 0, COMMITHYGIENE FLIGHTREC AA INTROSCENE UISMOKE all PASS (0cabcb80b1)

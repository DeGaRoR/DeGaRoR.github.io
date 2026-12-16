2026-12-16T16:03:49Z
RUNNING: progsort-p1 since 16:02:23Z
QUEUE PLACES: 1 deform-ws189-card / 2 deform-ws189-master / 3 floatkit-2 / 4 planes-ws332-r1-b5 / 5 planes-ws332-r1-m5 / 6 presetnote-1 / 7 engunits-ab-2 / 8 pilot-tips-b / 9 draw-out-1

WORKER-5: node v22.23.5, 4 CPUs, 15 GiB RAM, no swap. One heavy job at a time.

Finished jobs:
- pl-base186-1 (* Perf Lead, ~05:05Z): runs right after cabinfar-7 step 2, ahead of cabinfar-8 (user's rule: a0- > pl-/perf- > others). Its cmd's '&&' before FRAMECOST becomes ';' as the job asks (FRAMECOST even if the first set is red).
- pavmem-2: its ref reached origin before 07:09Z; it ran right after cabinfar-7 steps 3-4 (A0 Integration's order).
- a0-189a (* A0 Assist, ~05:35Z; a landing waits): right after tree-sheets-1 step 1 (its steps 2-4 held by wait_tree-sheets-1 until a0-189a ends).
- A0 Integration ~05:40Z: after tree-sheets-1 step 1 and a0-189a: cabinfar-7 steps 3-4 (one gate per run_gates call, pushed as each ends), pavmem-2 if its ref is there, then tree-sheets-1 steps 2-4, then the rest.
- cabindraws-6 (fleet fixes ~05:45Z, replaces cabindraws-5 part 3): after cabinfar-7 steps 3-4 and pavmem-2 (A0's explicit #2, if its ref is there), before tree-sheets-1 steps 2-4. A0 can move it.
- tree-sheets-2 (* World · piers ~06:15Z) REPLACES tree-sheets-1 steps 2-4, same place (after cabindraws-6). Its M FRAMECOST is not run: pl-base186-1 holds one for 008d91cf1 (--jobs=1).
- presetnote-1 (* World ~07:20Z, 'after pavmem-2, not urgent'): pavmem-2 already done, so at the end of the queue in arrival order; A0 can move it.
- A0 Integration ~07:50Z: cabinfar-9 first after the running job (tree-sheets-2 step 1, not stopped), then tree-sheets-2 steps 2-4. Fleet fixes: cabinfar-9 -> only its Jodel check (on acbfbfba6); cabinfar-10 held, then replaced by cabinfar-11 (~07:55Z) in the same place: after the Jodel check, before tree-sheets-2 steps 2-4. Step 2 one gate per call, each pushed as it ends.
- cabinfar-11: after step 2, the C172 run with 15dcb180a's check file (_b), and PC-6/Beaver again if their only red was C8 (fleet fixes ~08:40Z).
- cabinfar-12 (fleet fixes ~10:30Z, by 12:00Z; + A0's PC-6 glass probes): LIGHT job beside TOUR (a node gate, opens no page), from 10:34Z. Probes start only while TOUR runs; tree-sheets-2 waits for the probe running when TOUR ends; probes left then are held.
- mirfar-1 (* World): WITHDRAWN ~10:46Z before it started; taken out of the queue.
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

- rockdraw-2 (99bf59298): exit 0 x2; only I:coverRing | grass_wide3 differs (1 -> 2) in all 36 stand frame pairs
- rockdraw-3 (99bf59298): STOPPED 8 min into its first arm, replaced by rockdraw-4 (NO VERDICT)
- rockdraw-4 (a866be199) DONE 04:42Z: both counts exit 0, 4 files pushed; first look: main 1044/1045, only cover:rock 5->6 (brackets stripped)
- cabinfar-7 step 2 (g 07128c0f7) 05:00Z, pushed: FRAMECOST FAIL (16), GAUGECULL PASS, JOINPARITY '4 FAIL' (row names _walkskip_check.js)
- pavmem-1 (a079723a9) CLOSED 05:12Z: run 1 only (PAVMEM DONE meshes 44 errors 63); runs 2-3 dropped by the owner -> pavmem-2
- pl-base186-1 (hotfix 186 008d91cf1) DONE 05:15Z: first set 12/12 PASS; FRAMECOST FAIL (16)
- cabinfar-8 (acbfbfba6) DONE 05:28Z: GATE CABINFAR: PASS (29 ok), pushed whole
- cabindraws-5 CLOSED 05:47Z: parts 1+2 pushed; part 3 dropped by fleet fixes -> cabindraws-6
- tree-sheets-1 step 1 (N c82decb93) 06:09Z, pushed: NO VERDICT (the tool's own 2400 s cap, no GATE line); rows T1-T5 ok, P1 FAIL, P2-P3 ok
- tree-sheets-1 CLOSED 06:30Z: step 1 only (NO VERDICT, own cap); steps 2-4 dropped by the owner -> tree-sheets-2
- a0-189a (b 259a9552f / m 3edb8d736) DONE 06:47Z: b UISMOKE FAIL (stops at app.js:22217), PARTS FAIL (2), ENGUNITS PASS 49/49, FRAMECOST FAIL (16); m PARTS same 2 rows, UISMOKE PASS
- gaugecull-smoke-1 (a8b24362d) 07:10Z: exit 0, GATE UISMOKE: PASS; cancelled by the owner after it ran; pushed as is
- cabinfar-7 (b 6b7dcb18e / g 07128c0f7 / m e723d4d08) DONE 07:12Z: steps 3-4 b and m the same verdicts and FAIL rows (JOINPARITY 4 both; FRAMECOST 16 = master's 16, same numbers)
- pavmem-2 (9926fb3b2) DONE 07:15Z: retro x4, gamer x1, both exit 0, PAVMEM DONE meshes 44 errors 63
- cabindraws-6 (acbfbfba6) DONE 07:40Z: five counts (cub, c172, jodel, pc6, beaver) all exit 0, none threw
- cabinfar-9 (acbfbfba6, Jodel only) DONE 08:27Z: GATE CABINFAR: PASS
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

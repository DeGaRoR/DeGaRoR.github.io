2026-12-16T07:53:05Z
RUNNING: tree-sheets-2 step 1 (_treesheets_check.js --cap 3600 on N 7977e0699) since 07:40:55Z
QUEUE PLACES: 1 tree-sheets-2 step 1 (running) / 2 cabinfar-9 (Jodel check only) / 3 cabinfar-11 when it arrives (cabinfar-10 on HOLD, its place kept) / 4 tree-sheets-2 steps 2-4 / 5 draw-who-1 / 6 progsort-p1 / 7 deform-ws189-card / 8 deform-ws189-master / 9 floatkit-2 / 10 engunits-ab-1 part 2 / 11 planes-ws332-r1-b5 / 12 planes-ws332-r1-m5 / 13 presetnote-1

WORKER-5: node v22.23.5, 4 CPUs, 15 GiB RAM, no swap. One heavy job at a time.

Finished jobs:
- pl-base186-1 (* Perf Lead, ~05:05Z): runs right after cabinfar-7 step 2, ahead of cabinfar-8 (user's rule: a0- > pl-/perf- > others). Its cmd's '&&' before FRAMECOST becomes ';' as the job asks (FRAMECOST even if the first set is red).
- pavmem-2: its ref reached origin before 07:09Z; it ran right after cabinfar-7 steps 3-4 (A0 Integration's order).
- a0-189a (* A0 Assist, ~05:35Z; a landing waits): right after tree-sheets-1 step 1 (its steps 2-4 held by wait_tree-sheets-1 until a0-189a ends).
- A0 Integration ~05:40Z: after tree-sheets-1 step 1 and a0-189a: cabinfar-7 steps 3-4 (one gate per run_gates call, pushed as each ends), pavmem-2 if its ref is there, then tree-sheets-1 steps 2-4, then the rest.
- cabindraws-6 (fleet fixes ~05:45Z, replaces cabindraws-5 part 3): after cabinfar-7 steps 3-4 and pavmem-2 (A0's explicit #2, if its ref is there), before tree-sheets-1 steps 2-4. A0 can move it.
- tree-sheets-2 (* World · piers ~06:15Z) REPLACES tree-sheets-1 steps 2-4, same place (after cabindraws-6). Its M FRAMECOST is not run: pl-base186-1 holds one for 008d91cf1 (--jobs=1).
- presetnote-1 (* World ~07:20Z, 'after pavmem-2, not urgent'): pavmem-2 already done, so at the end of the queue in arrival order; A0 can move it.
- A0 Integration ~07:50Z: cabinfar-9 first after the running job (tree-sheets-2 step 1, not stopped), then tree-sheets-2 steps 2-4. Fleet fixes then replaced cabinfar-9 by cabinfar-10 (07:52Z) and put cabinfar-10 ON HOLD (07:55Z, nothing of it ran, no build): its place is kept for cabinfar-11 (new SHA, same steps, "within the hour"); meanwhile only the Jodel check of cabinfar-9 runs there (acbfbfba6). If cabinfar-11 is not here when the Jodel run ends, tree-sheets-2 goes on and cabinfar-11 runs at the next boundary.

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

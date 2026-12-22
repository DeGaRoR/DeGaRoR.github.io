# WORKER-8 STATUS

- state: busy
- updated: 2026-12-22T15:43:12Z (UTC)
- nproc: 4 (gate jobs = 3)
- node: v22.24.0
- running job: reds-43m-1 (from * A0 REDS; ref 3fa6b906fa03, build + 8 gates --jobs=2)
- last progress: 15:43Z reds-43m-1: 13/14 jobs done · running BOOTLIFT 293 s
- queue: empty

## Finished jobs
- reds-eng-bake-1 (from * A0 REDS, ref c6a78cd33b43, HEAD==ref YES): no gates (bake job); 18/18 SHAs processed: 10 OK, 8 STALE CORE. out: claude/ci-results-reds-eng-bake-1 @ d4fca9b11190
- reds-eng-bake-2 (from * A0 REDS, ref 811f9720bd2f, HEAD==ref YES): no gates (bake job); 48/48 SHAs: 48 OK, all asis (0 built). 03:14Z-03:34:08Z. out: claude/ci-results-reds-eng-bake-2 @ adcb6ad36005
- cars-shape-1g (LANDING, from * World; branch 1f3d34627 vs master 28eb53644, built, jobs=1): branch 4 FAIL 7 PASS | master 4 FAIL 7 PASS. OBSTACLE, PREMRASTER, PREMCOOK red on BOTH (same rows); SIMWORKER-EDGES red on both with DIFFERENT rows (master: crash in TAXI at step 1688; branch: capsized/broke up at step 3696; both after the af_car2 edit) - from re-runs alone on helper sessions after OOM here. out: claude/ci-results-cars-shape-1g @ 0aa33a5860a2
- reds-eng-bake-3 (from * A0 REDS, ref 811f9720bd2f, HEAD==ref YES): no gates (bake job); 63/63 SHAs: 63 OK, 10 built, 53 asis, 0 worktree failures. Cut once by a worker restart (resumed, 1 SHA re-run) and paused 03:58-05:04Z for the landing job. out: claude/ci-results-reds-eng-bake-3 @ 38087d545845
- reds-eng-bake-4 (from * A0 REDS, ref 811f9720bd2f, HEAD==ref YES): no gates (bake job); 37/37 SHAs processed: 37 OK, 0 non-zero write exit, 19 built, 18 asis, 0 worktree failures; DONE. out: claude/ci-results-reds-eng-bake-4 @ 9959f0dce94f
- reds-eng-bake-5 (from * A0 REDS, ref 8e54dd7bab7e, HEAD==ref YES): no gates (bake job); 111/111 SHAs: 111 OK, 68 built, 43 asis, 0 worktree failures; DONE. out: claude/ci-results-reds-eng-bake-5 @ 67c47adb3ee2
- deform-cert-a (from * Deform; c5fa383ed built, run_gates_long 10800 s): 41 PASS, 15 FAIL, 0 NO VERDICT (rows; GLIDE 4 shards, DMGUPLOAD 3 shards), SKIPPED-TIMING BENCHTIME, SKIPPED-BROWSER DMGGLASS. FAIL: ARCHETYPES DMGCLUSTERS DMGGEAR DMGSCAR ENGTORQUE HITBOX JOINPARITY LINEUP MISSIONFEAS OBSTACLE POD RADIALDIV SKIS STOL (HITBOX's red row is a wall-clock comparison, run beside a bake - see summary NOTE). Line g2 cut once by a worker restart and re-run whole. out: claude/ci-results-deform-cert-a @ be8b2f6cbc12
- sidelate-1 (from * World, WS-369; world/road-side ac0ea8277 vs master 8dec759d6, built, --jobs=2, sides in turn): branch 8 PASS 5 FAIL | master 8 PASS 5 FAIL; NO row red on the branch only; CONTACT 'Jolene road side' red on master only (cured); CONTACT (6 rows), TERRAINMATCH, PREMRASTER, PREMCOOK, FRAMECOST red on both; PATCHWORKER from solo re-runs (OOM at --jobs=2), PASS both. out: claude/ci-results-sidelate-1 @ 9f5713e844e3
- sidecap-1 (from * World, WS-369; world/road-side f8e7df6dc, built; vs sidelate-1): 3 FAIL, 5 PASS. CONTACT 'Jolene road side' stays CURED. NEW red only here: PAVEMENT 'beside an 8 m drop no vertex climbs more than SIDE.cap 0.5 m (584 raised, the most 1000 mm)'; lift.js log max lift 1.000 m (many roads). CONTACT (6 rows), TERRAINMATCH unchanged (red on master too); PATCHWORKER alone PASS. out: claude/ci-results-sidecap-1 @ 619cba79e333
- reds-hp3t2-tc3 (from * A0 REDS; ref 100397105331, build b84c8a8a5702 as expected): TREECRASH K=default shard0 PASS, shard1 FAIL (cub/trunk25, metal/trunk0 vs reference), shard2 FAIL (load test); K=1 the same shape (shard0 PASS, 1+2 FAIL, rows word for word in summary). out: claude/ci-results-reds-hp3t2-tc3 @ a067f438b49b
- sidecap-2 (from * World, WS-369; world/road-side 28f412816; vs sidecap-1 + master): 3 FAIL, 5 PASS. PAVEMENT '8 m drop' row now PASS (most 500 mm); NEW red only here: PAVEMENT 'over the drawn ground beside a bank (719 of 15360 samples under it ... to 196 mm)'; CONTACT 'Jolene road side' stays cured; CONTACT/TERRAINMATCH as before; PATCHWORKER alone PASS; lift.js DROPPED on World's word. out: claude/ci-results-sidecap-2 @ beb9c3e98651
- sidecap-3 (from * World, WS-369; world/road-side 10914f8f8; vs sidecap-1/-2 + master): PAVEMENT PASS (bank 31 of 15360, drop capAll 1 m, both 'laid later' rows); CONTACT and TERRAINMATCH FAIL with exactly master's rows (no new red); CONTACT 'Jolene road side' stays cured. out: claude/ci-results-sidecap-3 @ 61ce8e9fa97e
- reds-jp4-bis-1 (from * A0 REDS; ref ac6a6b6e2, bisect; RAN ON WORKER-8 ITSELF - helper session_01RorUqGi1CUpyb8p1jLohhx was refused a start for a session limit, then archived): END 0, 15 steps, 0 build-fail/skip. GOOD end 2b2a52772 (cb7d86fa4 probed bad). stage 1 first bad: e194dd69ae11 train L40M: merge origin/claude/ready/user-fixes-1121-2; stage 2 first bad: 09589ee3e2d9 USER-FIXES 21 Nov (the user's bug list via A0). out: claude/ci-results-reds-jp4-bis-1 @ 830320f17db0
- reds-jp4-pair-1 (from * A0 REDS; ref ac6a6b6e2; ran on WORKER-8 itself): END 0. 8aaeb30aa step exit 1 (MOVED maxdiff 0.026355 mass 474.575); 2764ea09a step exit 1 (MOVED maxdiff 0.026221 mass 474.573). out: claude/ci-results-reds-jp4-pair-1 @ 060233ad3a51

## Declined
- reds-jp5-1 (from * A0 REDS, 15:43Z): DECLINED, not run. Its first step, flyDiy/tools/join_parity_page.js at 8dec759d6, spawns headless Chromium (--headless=new, --remote-debugging-port, lines 3-43), and WORKER-8's standing rules are NODE ONLY: browser jobs (Chrome/headless/CDP) are refused. A Chromium-capable runner (as reds-jp-1 on W5, or a PC session) has to take it.

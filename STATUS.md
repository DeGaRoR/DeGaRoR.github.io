# WORKER-4 status
2026-12-20T09:52:29Z
RUNNING: band25-1 second half since 08:32Z (resumed 09:49Z after a0-mown-1; n4 reds on B since 09:49Z)
QUEUE PLACES: 1 a0-mown-1 addition (* A0 Assist ~09:50Z: LAWN alone with the corrected check b4361ccfb on n, row 5 word for word; then mownK 0.1 in cover_ring.js's default line, LAWN again, file put back; at band25-1's next step boundary, after its 4 reds on B) / 2 band25-1 (* World · airfields for WS-389; second half on the owner's new order: A changed to 3d403f4f7 (claude/afb0220-redo-wip, no build), B stays master 87f68efbb; old-A steps 1-3 kept as data, old step 4 on B stopped with no gate finished; now: 11 gates on new A, STRIPINC alone on new A (on B too if it stops), RWYTREES shard 0 on B, n1's reds on B, census B then A; alone) / 3 home30-4 (A0 Integration: home30-3 + one commit (water.js, _mirrown_check.js) on db1565091; build + 23 gates (FRAMECOST dropped ~08:55Z; DRYSTRIP: no such gate); moved right after band25-1 by A0 Integration ~08:55Z; full log of each red gate; this line will say PUSHED; alone) / 4 reds-quad-m-1 (A0 REDS via A0 · Assist: ENGCONFIG,ROUTE,PILOTMATRIX on master 87f68efbb, no build; alone; alone) / 5 reds-quad-f-1 (A0 REDS via A0 · Assist: the other side, same 3 gates on fccab8e4c, no build; rows that differ from reds-quad-m-1 both ways) / 6 home30-base (A0 Integration: base side of home30-4 (was home30-3); build + home30-3's 24 gates on f6c44ea2a (list replaced 07:20Z; DRYSTRIP dropped: no such gate on either ref); now runs after reds-quad-f-1 and carries the comparison with home30-4; alone) / 7 band25-2 (* World · airfields for A0 Integration: 7 gates on bafc3371f (claude/afb0220-redo-wip, no build), FRAMECOST alone on it and on master 87f68efbb with draw counts side by side, its reds on B unless band25-1 has them; after band25-1, by arrival after home30-base; alone) / 8 reds-tyre-hunt-1 (A0 REDS via A0 · Assist, LOWEST priority: DMGTYRE bisect on b0a7d1e44, ~10-20 tries of ~6 min; alone; a later candidate job goes ahead between two tries)
LIGHT: CLOSED for band25-1 (alone); nothing queued

Machine: 4 CPUs, 15 GiB RAM, no swap, node v22.23.5. Full (unshallow) clone.

## Finished jobs
- pl-housebc-3 DONE 05:5xZ: GFX FAIL (1), ASSETS FAIL (1), 10 PASS; FRAMECOST FAIL (16) = hotfix 185 rows -> claude/ci-results-pl-housebc-3
- pl-housebc-3 DONE 05:5xZ: GFX FAIL (1), ASSETS FAIL (1), 10 PASS; FRAMECOST FAIL (16) = hotfix 185 rows -> claude/ci-results-pl-housebc-3
- pl-foldwarm-3 DONE 06:4xZ: ROUNDTRIP CAND FAIL (4) vs BASE FAIL (5) (first-40 links 0/0/0 vs 3/0/0); BOOT, HWCOV, PROGRAMS, SHADOWSKY PASS -> claude/ci-results-pl-foldwarm-3
- planes-ws347-tow4 DONE 07:25Z: 8 runs, GATE TOW FAIL each (ALTIPORT row), PERF rows in summary -> claude/ci-results-planes-ws347-tow4
- pl-foldwarm-4 DONE 07:56Z: ROUNDTRIP CAND FAIL (2) / BASE FAIL (3); first-40 links CAND 0/0/0 ok, BASE 3/0/0; SHEDSHADOW 2 FAIL (CAND), 4 others PASS; FRAMECOST FAIL (16) both, same rows
- pilot-least-h3 (light) done: finalclear|exit 1 onewayland|exit 0  -> claude/ci-results-pilot-least-h3
- pilot-w8-live (light) done: fly_c172_w8_away|exit 0  -> claude/ci-results-pilot-w8-live
- pilot-bowl5 (light) done: fly_c172_w11|exit 0 fly_cub_w11_day|exit 0  -> claude/ci-results-pilot-bowl5
- edges-hand-2 DONE 08:39Z: step1 cessna SIMWORKER-EDGES FAIL (2), step2 cars_study exit 0 (study.json), step3 cub SIMWORKER-EDGES PASS -> claude/ci-results-edges-hand-2
- edges-hand-2 DONE 08:39Z: step1 cessna SIMWORKER-EDGES FAIL (2), step2 cars_study exit 0 (study.json), step3 cub SIMWORKER-EDGES PASS -> claude/ci-results-edges-hand-2
- pilot-bowl6 (light) done: fly_cub_w11_day|exit 0  -> claude/ci-results-pilot-bowl6
- pl-foldwarm-5 DONE 08:49Z: ROUNDTRIP FAIL (2), same 2 rows and numbers as fw4 CAND; first-40 links 0/0/0 ok; ASSETS, PROGRAMS, MATLIB, BOOT, SHADOWSKY, HWCOV PASS -> claude/ci-results-pl-foldwarm-5
- planes-pilot-sheet-1 DONE 08:52Z: plane_shot exit 0, probe decoded per key (ch20, ch01, ch02, ch22, ch42, remy; PNGs) -> claude/ci-results-planes-pilot-sheet-1
- pilot-bowl7 (light) done: fly_cub_w11_day|exit 0 fly_cub_w17|exit 0 fly_beaver_w11|exit 0 finalclear|exit 1  -> claude/ci-results-pilot-bowl7
- pavexit-pavement-1 DONE 09:16Z: GATE PAVEMENT: PASS on 5c3501d37 (pave-exit-2-w) -> claude/ci-results-pavexit-pavement-1
- a0-191p DONE 09:56Z: BUILT, COMMITHYGIENE, BOOT, UISMOKE, SIMWORKER, SIMWORKER-START, ONEWAYLAND all PASS on b77882efe -> claude/ci-results-a0-191p
- pilot-bowl8 (light) done: slopes|exit 0 fly_cub_w17_day|exit 0 fly_cub_w17|STOPPED (owner ~10:00Z), no exit code  -> claude/ci-results-pilot-bowl8
- pilot-circ-new (light) done: circ_cub_w11_a|exit 0 circ_cub_w11_b|exit 0 circ_cub_w17|exit 0  -> claude/ci-results-pilot-circ-new
- a0-192a DONE 11:12Z: step1 8 gates PASS; FRAMECOST FAIL (16) = a0-189b's 16 rows; ROUNDTRIP FAIL (2) known, links 0/0/0; SHEDSHADOW 2 FAIL known (9); nothing to m -> claude/ci-results-a0-192a
- pilot-f2b (light) done: finalclear|exit 1 circ_stol_w11|exit 0 circ_cub_w11|exit 0 circ_jodel_w11|exit 0  -> claude/ci-results-pilot-f2b
- pilot-f2-fly (light) done: fly_cub_w11_day|exit 0 fly_cub_mn_day|exit 0 fly_cub_w4_day|exit 0 fly_cub_w17_day|exit 0  -> claude/ci-results-pilot-f2-fly
- pilot-f2-roll (light) done: roll_cub_w11|exit 0  -> claude/ci-results-pilot-f2-roll
- pilot-least-new (light) done: fly_cub_w4|exit 0 fly_cub_mn|exit 0 fly_c172_w8|exit 0 finalclear|exit 1 fly_cub_w17|exit 0 onewayland|exit 0  -> claude/ci-results-pilot-least-new
- pilot-least-old (light) done: finalclear|exit 1  -> claude/ci-results-pilot-least-old
- pilot-finals (light) done: ground|exit 0 sweep|exit 0 fly_cub|exit 0 (fly c172, fly stol dropped) -> claude/ci-results-pilot-finals
- pilot-w11-old (light) done: cub|exit 0  -> claude/ci-results-pilot-w11-old
- pilot-bowl-final-page (light) done: run|exit 0 -> claude/ci-results-pilot-bowl-final-page
- pilot-roll70 (light) done: w11 completed 111 m, w17 completed 101 m, both exit 0, summary pushed -> claude/ci-results-pilot-roll70
- pilot-trunks (light) done: trunks exit 0, summary pushed -> claude/ci-results-pilot-trunks
- pilot-bvcut (light) done: _p_bv.sh exit 0, 5 flights landed on the strip, summary pushed -> claude/ci-results-pilot-bvcut
- pilot-trunks2 (light) done: trunks2 exit 0 (ft flight paused 8 s for it), summary pushed -> claude/ci-results-pilot-trunks2
- pilot-fill (light) done: fill exit 0 (ft flight paused 5.5 min for it), summary pushed -> claude/ci-results-pilot-fill
- deform-bfin-master: 13 FAIL, 55 PASS of 68 gates, no NO VERDICT (TAXICLEAR shard 0/4 rerun FAIL (2)); summary with the by-name compare to deform-bfin-card pushed -> claude/ci-results-deform-bfin-master
- pilot-drift1, pilot-drift2 DROPPED ~16:55Z on the owner's ask (never started); pilot-taxi-fix-3 DROPPED (never started), replaced by pilot-taxi-fix2-3
- pl-fcbis-7 done: FRAMECOST FAIL on all 4 refs (50d13c493 FAIL (10), 0aba98bf3 FAIL (11), 83ecc3f57 FAIL (2), e6f28a133 FAIL (2)); summary pushed -> claude/ci-results-pl-fcbis-7
- reds-derived187-4 WITHDRAWN ~17:30Z by A0 REDS (never started): reds-full-4 replaces it
- rev40-m2 STOPPED 17:40Z on A0 Integration's ask: batch a cut mid-run (TAKEOFF FAIL, LINEUP FAIL (6), 6 gates NO VERDICT); the rest dropped; PARTIAL pushed -> claude/ci-results-rev40-m2
- (19 Dec) the queue of 16 Dec was dropped at 17:40Z on A0 Integration's ask; nothing ran 16 Dec 17:40Z - 19 Dec 18:09Z
- ws365-3: WITHDRAWN by its owner * World at 21:18Z before it started; nothing run, nothing pushed
- pilot-nine-w1 + pilot-nine-w3: DROPPED by their owner * Pilot at 23:44Z before they started (the code they fly was replaced); nothing run, nothing pushed
- reds-full-4 DONE: REDS FULL 4 DONE: PASS 109 / FAIL 14 / NO VERDICT 0 -> claude/ci-results-reds-full-4
- engunits-ab-3-b DONE: step 3 PASS 21 / FAIL 7; all 7 red on master too (23 rows both, 0 only branch); 2 Lazair far views cut off -> claude/ci-results-engunits-ab-3-b
- a0-cand1-4 DONE: SS 112 / FAIL 11 / NO VERDICT 0; red rows not in reds-full (94d5db388): 0 (listed at the end) -> claude/ci-results-a0-cand1-4
- home30-3: SKIPPED at A0 Integration's order (~07:40Z, superseded by home30-4 before it started); nothing run, nothing pushed
- home30-nocalm: DROPPED by A0 Integration (~08:55Z) before it started (WORKER-2 runs those tables as home30-tex); home30-3 dropped too (superseded)
- a0-mown-1 DONE a0-mown-1: n 7 PASS / 2 FAIL / 0 NO VERDICT of 9 (red: LAWN, FRAMECOST); b not rerun (a0-whole-1); addition: corrected LAWN check PASS (row 5 ok), with mownK 0.1 FAIL (row 5 FAIL) -> claude/ci-results-a0-mown-1

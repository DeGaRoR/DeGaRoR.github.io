# WORKER-8 STATUS

- state: ALIVE, busy
- updated: 2026-12-22T05:09:50Z (UTC)
- nproc: 4 (gate jobs = 3)
- node: v22.24.0
- running job: cars-shape-1g (waiting for the 2 SIMWORKER-EDGES helper sessions) AND deform-cert-a (from * Deform; c5fa383ed built; 8 gate lines) AND reds-eng-bake-3 (from * A0 REDS; 63 SHAs, resumed)
- last progress: 2026-12-22T05:09:50Z cars-shape-1g: totals: branch 3 FAIL, 7 PASS, 1 RE-RUN | master 4 FAIL, 7 PASS; RUNNING; cert: lineg3 - totals: 15 PASS, 1 FAIL, 0 NO VERDICT, 0 SKIP (gate's own), 2 SKIPPED by W8, 32 pending (rows; a sharded gate counts each shard); bake-3: totals: 26/63 SHAs processed: 26 OK, 0 non-zero write exit, 10 built, 16 asis, 0 worktree failures; RUNNING
- queue: empty

## Finished jobs
- reds-eng-bake-1 (from * A0 REDS, ref c6a78cd33b43, HEAD==ref YES): no gates (bake job); 18/18 SHAs processed: 10 OK, 8 STALE CORE. out: claude/ci-results-reds-eng-bake-1 @ d4fca9b11190
- reds-eng-bake-2 (from * A0 REDS, ref 811f9720bd2f, HEAD==ref YES): no gates (bake job); 48/48 SHAs: 48 OK, all asis (0 built). 03:14Z-03:34:08Z. out: claude/ci-results-reds-eng-bake-2 @ adcb6ad36005

## Declined
(none)

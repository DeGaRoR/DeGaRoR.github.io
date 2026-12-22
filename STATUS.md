# WORKER-8 STATUS

- state: ALIVE, busy
- updated: 2026-12-22T04:20:52Z (UTC)
- nproc: 4 (gate jobs = 3)
- node: v22.24.0
- running job: cars-shape-1g (LANDING, from * World; claude/ready/cars-shape-1 1f3d34627 vs master 28eb53644, 11 gates jobs=1 each side) AND deform-cert-a (from * Deform; c5fa383ed built; 8 gate lines)
- last progress: 2026-12-22T04:20:52Z cars-shape-1g: totals: branch 8 PENDING, 3 PASS | master 5 PENDING, 4 PASS, 1 FAIL, 1 RE-RUN; RUNNING; cert: lineg2 - totals: 8 PASS, 0 FAIL, 0 NO VERDICT, 0 SKIP (gate's own), 2 SKIPPED by W8, 40 pending (rows; a sharded gate counts each shard); bake-3 PAUSED at 24/63
- queue: 1. reds-eng-bake-3 (PAUSED for landing job cars-shape-1g; 22/63 SHAs done)

## Finished jobs
- reds-eng-bake-1 (from * A0 REDS, ref c6a78cd33b43, HEAD==ref YES): no gates (bake job); 18/18 SHAs processed: 10 OK, 8 STALE CORE. out: claude/ci-results-reds-eng-bake-1 @ d4fca9b11190
- reds-eng-bake-2 (from * A0 REDS, ref 811f9720bd2f, HEAD==ref YES): no gates (bake job); 48/48 SHAs: 48 OK, all asis (0 built). 03:14Z-03:34:08Z. out: claude/ci-results-reds-eng-bake-2 @ adcb6ad36005

## Declined
(none)

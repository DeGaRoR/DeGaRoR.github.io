# WORKER-8 STATUS

- state: ALIVE, busy (2 jobs side by side)
- updated: 2026-12-22T03:37:55Z (UTC)
- nproc: 4 (gate jobs = 3)
- node: v22.24.0
- running job: deform-cert-a (from * Deform; c5fa383ed built; 8 gate lines, run_gates_long --jobs=2/1) AND reds-eng-bake-3 (from * A0 REDS; ref 811f9720bd2f, bake2.sh over 63 SHAs; concurrent: no verdicts to perturb)
- last progress: 2026-12-22T03:37:55Z cert: line g1 running; bake-3: started
- queue: empty

## Finished jobs
- reds-eng-bake-1 (from * A0 REDS, ref c6a78cd33b43, HEAD==ref YES): no gates (bake job); 18/18 SHAs processed: 10 OK, 8 STALE CORE. out: claude/ci-results-reds-eng-bake-1 @ d4fca9b11190
- reds-eng-bake-2 (from * A0 REDS, ref 811f9720bd2f, HEAD==ref YES): no gates (bake job); 48/48 SHAs: 48 OK, all asis (0 built). 03:14Z-03:34:08Z. out: claude/ci-results-reds-eng-bake-2 @ adcb6ad36005

## Declined
(none)

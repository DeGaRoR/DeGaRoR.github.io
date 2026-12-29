W8: run_gates cut these shards at its 1800 s per-job limit (ETIMEDOUT, no GATE line = NO VERDICT):
plain 0/36
plain 1/36
plain 2/36
self 0/4
self 3/4
Each is run again ALONE, once (A0's default), as run_gates spawns it - cwd flyDiy/tools, GATES_CORE=1, node _samebits_check.js [--selftest] --shard=N/M - with no 1800 s cut (no gate or runner file changed). One at a time. Worktree /workspace/wt-sbr at 54578920837191e8f6725c4e04d053a5daa3ca79, built fresh (never committed). Verdict = the shard's own GATE line in shard_<kind>_<N>.log.
HEAD 54578920837191e8f6725c4e04d053a5daa3ca79
build exit 0
== plain shard 0/36 start 18:10:24
W8: samebits-1 retry loop paused (its running shard goes on to its end; the next waits) 18:25:50
   plain shard 0/36 exit 1 18:45:51: GATE SAMEBITS: FAIL;

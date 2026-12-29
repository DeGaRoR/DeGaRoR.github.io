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
== plain shard 1/36 start 18:45:54
W8: retry shard 1/36 FROZEN (SIGSTOP) 18:55:28 - the retry loop's pause missed its pipeline subshell, so 1/36 had started beside tank-diag-9 at 18:45:54; the check has no timer, so nothing is lost; it resumes when tank-diag-9 ends
W8: samebits-1 retry loop resumed 19:01:14 (tank-diag-9 ran in the gap, alone)
W8: (the 19:01:14 resume reached only the loop's parent; shard 1/36 itself resumed (SIGCONT) at 19:04:04)
W8: samebits-1 retry loop paused for tank-cure-1 (its running shard goes on to its end; the next waits - this time the loop subshell itself is stopped) 19:14:23
W8: samebits-1 retry loop resumed 20:14:32 (tank-cure-1 ran in the gap, alone)
   plain shard 1/36 exit 0 20:14:32: GATE SAMEBITS: PASS;
== plain shard 2/36 start 20:14:34
   plain shard 2/36 exit 0 20:50:14: GATE SAMEBITS: PASS;
== self shard 0/4 start 20:50:16
   self shard 0/4 exit 1 21:25:11: GATE SAMEBITS: FAIL;
== self shard 3/4 start 21:25:13
   self shard 3/4 exit 0 21:53:46: GATE SAMEBITS: PASS;
DONE retries 21:53:48

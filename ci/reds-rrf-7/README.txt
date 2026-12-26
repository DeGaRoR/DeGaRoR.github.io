REDS FULL COUNT OF THE REDS RELEASE, FROZEN TREE 26 Dec 23:15 (A0): ALL 536 registered gates once each on ONE commit,
3774b173dfda0b20123646bda30abf49dc4914f7 (claude/a0-reds-1, frozen = brutus-3 live e1957d192a + reds-nodummy-1 + planes-ws404-decals-1
+ the ALTIPORT contract + programs-row3-1 + planes-floatcg-1-1 + garage-picfresh-1). The ref is SOURCES ONLY: every list BUILDS first (testing only, never committed);
each list runs BUILT,COMMITHYGIENE before its build (BUILT is expected red until Assist builds). The BOX set (49 gates: the GPU
set + the timing gates + PILOTPAGE) is Assist's, in box_rr.txt, never in the cloud. The base side is the brutus-3 count (fullb3/).

reds-rrf-N.txt is one list (rrf/), one worker each. Every line that does not start with # is one command, run with bash from flyDiy/,
in the order given.
- Fetch, check out exactly the ref above (checkout -f); `git rev-parse HEAD` goes in meta.txt.
- Run every line, even when one is red. After every line, push the logs and summary.txt to claude/ci-results-reds-rrf-N (hyphen).
- summary.txt: one row per gate, its own GATE line (PASS / FAIL), and every FAIL row word for word. A gate with no GATE line
  is NO VERDICT with the reason (CUT, THROW, OOM, SKIP), never FAIL and never PASS. A gate split in shards: every shard's line.
- Killed for memory (OOM), or no GATE line: run that gate once more, alone with --jobs=1, and report both runs.
- One lane only, nothing beside it. NO HELPER, OWN CONTAINER.
- After a container restart, go on from the last pushed line, on the same ref, and make tools/run_gates_long.js again.
- tools/run_gates_long.js is an uncommitted copy of run_gates.js whose timer is 3 h; nothing else changes. Never commit it.
- At the end write "REDS RRF N DONE" in summary.txt with the counts PASS / FAIL / NO VERDICT.
- Made by gen_rr.js REF 9: 536 run_gates ids on the ref, none missing, none extra.

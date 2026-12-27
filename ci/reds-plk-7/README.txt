REDS FULL COUNT OF claude/plant-look-1 (World rocks, for Brutus-4; A0 26 Dec): ALL 534 registered gates once each on ONE commit,
7d8ae4b9188664a39cbaecbaeda25fe208c19350 (claude/plant-look-1 = brutus-3 live e1957d192a + 7 commits, the user's plant look
; master side = the brutus-3 count). The ref is SOURCES ONLY: every list BUILDS first (testing only, never committed);
each list runs BUILT,COMMITHYGIENE before its build (BUILT is expected red until Assist builds). The BOX set (49 gates: the GPU
set + the timing gates + PILOTPAGE) is Assist's, in box_rr.txt, never in the cloud. The base side is the brutus-3 count (fullb3/).

reds-plk-N.txt is one list (plk/), one worker each. Every line that does not start with # is one command, run with bash from flyDiy/,
in the order given.
- Fetch, check out exactly the ref above (checkout -f); `git rev-parse HEAD` goes in meta.txt.
- Run every line, even when one is red. After every line, push the logs and summary.txt to claude/ci-results-reds-plk-N (hyphen).
- summary.txt: one row per gate, its own GATE line (PASS / FAIL), and every FAIL row word for word. A gate with no GATE line
  is NO VERDICT with the reason (CUT, THROW, OOM, SKIP), never FAIL and never PASS. A gate split in shards: every shard's line.
- Killed for memory (OOM), or no GATE line: run that gate once more, alone with --jobs=1, and report both runs.
- One lane only, nothing beside it. NO HELPER, OWN CONTAINER.
- After a container restart, go on from the last pushed line, on the same ref, and make tools/run_gates_long.js again.
- tools/run_gates_long.js is an uncommitted copy of run_gates.js whose timer is 3 h; nothing else changes. Never commit it.
- At the end write "REDS PLK N DONE" in summary.txt with the counts PASS / FAIL / NO VERDICT.
- Made by gen_rr.js REF 9: 534 run_gates ids on the ref, none missing, none extra.

RELEASE CANDIDATE a0-cand-204, 20 Dec 2026: every registered gate, once, on ONE commit, b6bf9edd50b1bfafb62394be4d17a49adddcfe3c (claude/a0-cand-204). Ordered by A0 Integration.
Sources only: the first line builds, the build stays uncommitted. BUILT and COMMITHYGIENE are not on the lists (they need the built commit).
a0-cand1-N.txt is WORKER-N's list. Every line that does not start with # is one command, run with bash from flyDiy/, in the order given.

- Run every line, also when one is red. After every line push logs + summary.txt to claude/ci-results-a0-cand1-N, files under ci/a0-cand1-N/.
- summary.txt: one row per gate = its own GATE line (PASS / FAIL); for a FAIL every FAIL row word for word. No GATE line = NO VERDICT with the reason (CUT, THROW, OOM, SKIP), never FAIL and never PASS.
- Killed for memory, or no GATE line: run that gate once more, alone, --jobs=1, and report both.
- A gate that opens a page needs its browser: do not skip it. If it cannot run there, write SKIPPED-BROWSER and say so in STATUS.md at once.
- One lane: nothing beside it. A container restart: go on after the last pushed line, on the same ref; build and make tools/run_gates_long.js again. Never commit either.
- At the end, or on a new order from A0 · Assist, write DONE on the summary's first line with the counts PASS / FAIL / NO VERDICT and the red rows that are NOT in the same gate's result of reds-full (94d5db388).

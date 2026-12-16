REDS FULL COUNT, 16-17 Dec 2026: one count of ALL registered gates on ONE commit, 3000143ba57b92ab8e8e74c7a2af31e49051d727 (hotfix 198). No build: the ref is built.
reds-full-N.txt is WORKER-N's list. Every line that does not start with # is one command, run with bash from flyDiy/, in the order given.

- Run every line, also when one is red. After every line push logs + summary.txt to claude/ci-results-reds-full-N.
- summary.txt: one row per gate = its own GATE line (PASS / FAIL); for a FAIL every FAIL row word for word. No GATE line = NO VERDICT with the reason (CUT, THROW, OOM, SKIP), never FAIL and never PASS.
- Killed for memory (OOM), or no GATE line: run that gate once more, alone, --jobs=1, and report both.
- A gate that opens a page needs its browser: do not skip it. If it cannot run there, write SKIPPED-BROWSER and say so in STATUS.md at once.
- One lane: nothing beside it, no light lane. An a0- job may go between two lines, never beside one.
- A container restart: go on after the last pushed line, on the same ref, and make tools/run_gates_long.js again (the node -e line).
- tools/run_gates_long.js is an uncommitted copy of run_gates.js whose timer is 3 h; nothing else changes. Never commit it.
- At the end write the line "REDS FULL N DONE" in summary.txt with the counts PASS / FAIL / NO VERDICT.

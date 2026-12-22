REDS FULL COUNT, 22 Dec 2026: one count of ALL registered gates on ONE commit, 8dec759d69ab53a0ca2d5745bd10ef3e4429c302 (master after hotfix 2, 22 Dec). No build: the ref is built.
reds-full8d-N.txt is WORKER-N's list. Every line that does not start with # is one command, run with bash from flyDiy/, in the order given.

- Run every line, also when one is red. After every line push logs + summary.txt to claude/ci-results-reds-full8d-N.
- summary.txt: one row per gate = its own GATE line (PASS / FAIL); for a FAIL every FAIL row word for word. No GATE line = NO VERDICT with the reason (CUT, THROW, OOM, SKIP), never FAIL and never PASS.
- Killed for memory (OOM), or no GATE line: run that gate once more, alone, --jobs=1, and report both.
- A gate that opens a page needs its browser: do not skip it. If it cannot run there, write SKIPPED-BROWSER and say so in STATUS.md at once.
- One lane: nothing beside it, no light lane. An a0- job may go between two lines, never beside one.
- A container restart: go on after the last pushed line, on the same ref, and make tools/run_gates_long.js again (the node -e line).
- tools/run_gates_long.js is an uncommitted copy of run_gates.js whose timer is 3 h; nothing else changes. Never commit it.
- At the end write the line "REDS FULL N DONE" in summary.txt with the counts PASS / FAIL / NO VERDICT.
- START: at once. Six lists (WORKER order as sent), 500 gates once each, ~6.4 h a worker.
- If the container has an old master, fetch first and check out exactly the ref above: `git rev-parse HEAD` goes in meta.txt.

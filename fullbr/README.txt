REDS FULL COUNT, 24 Dec 2026: one count of ALL 527 registered gates on ONE commit, c6ff5cd984a9740ffb00f384d63034bfb78b96f5 (claude/a0-brutus-1 tip, train brutus-1, before its publish). The tip is NOT built: every list builds first (node tools/build.js, testing only, NEVER committed); list 1 runs BUILT,COMMITHYGIENE once BEFORE that build (the tip as committed).
reds-fullbr-N.txt is the Nth worker's list (the workers named in the message). Every line that does not start with # is one command, run with bash from flyDiy/, in the order given.

- Run every line, also when one is red. After every line push logs + summary.txt to claude/ci-results-reds-fullbr-N.
- summary.txt: one row per gate = its own GATE line (PASS / FAIL); for a FAIL every FAIL row word for word. No GATE line = NO VERDICT with the reason (CUT, THROW, OOM, SKIP), never FAIL and never PASS.
- Killed for memory (OOM), or no GATE line: run that gate once more, alone, --jobs=1, and report both.
- A gate that opens a page needs its browser: do not skip it. If it cannot run there, write SKIPPED-BROWSER and say so in STATUS.md at once.
- One lane: nothing beside it, no light lane. An a0- job may go between two lines, never beside one.
- A container restart: go on after the last pushed line, on the same ref, and make tools/run_gates_long.js again (the node -e line).
- tools/run_gates_long.js is an uncommitted copy of run_gates.js whose timer is 3 h; nothing else changes. Never commit it.
- At the end write the line "REDS FULL N DONE" in summary.txt with the counts PASS / FAIL / NO VERDICT.
- START: at once. Six lists, 527 gates once each (DERIVED as 46 aeroplanes, a process each), ~6.5 h a worker.
- If the container has an old master, fetch first and check out exactly the ref above: `git rev-parse HEAD` goes in meta.txt.

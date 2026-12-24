REDS FULL COUNT ON BRUTUS-2, 24 Dec 2026 (Assist and A0: one node table against master): ALL 530 registered gates once
each on ONE commit, 3d854a84c27e3d19210c3d96f2d6763cb9284177 (claude/a0-brutus-2 = master 88761dc5a + 15 merges). The ref
is SOURCES ONLY: every list BUILDS first (testing only, never committed); list 1 runs BUILT,COMMITHYGIENE before its build.
The base side is the brutus-1 count on 88761dc5a (fulltip/).

reds-fullb2-N.txt is the Nth worker's list (the workers named in the message). Every line that does not start with # is
one command, run with bash from flyDiy/, in the order given.

- Check out exactly the ref above (fetch first if the container is old); `git rev-parse HEAD` goes in meta.txt.
- Run every line, even when one is red. After every line, push the logs and summary.txt to claude/ci-results-reds-fullb2-N.
- summary.txt: one row per gate, its own GATE line (PASS / FAIL), and every FAIL row word for word. A gate with no GATE
  line is NO VERDICT with the reason (CUT, THROW, OOM, SKIP), never FAIL and never PASS.
- Killed for memory (OOM), or no GATE line: run that gate once more, alone with --jobs=1, and report both runs.
- A gate that opens a page needs its browser: don't skip it. If it can't run there, write SKIPPED-BROWSER and say so
  in STATUS.md at once.
- Run one lane only, with nothing beside it. A short a0- or reds- job may go between two lines, never beside one.
- After a container restart, go on from the last pushed line, on the same ref, and make tools/run_gates_long.js again
  (the node -e line).
- tools/run_gates_long.js is an uncommitted copy of run_gates.js whose timer is 3 h; nothing else changes. Never commit it.
- At the end, write the line "REDS FULL B2 N DONE" in summary.txt, with the counts PASS / FAIL / NO VERDICT.
- Five lists: the fulltip/ lists (untrimmed) with a build line, plus EDITFAST, EDITFASTEQ and SNAPSAME (new on brutus-2) on list 5. 529 run_gates gates + DERIVED as 46 aeroplanes = 530; ~4.5-5 h a worker.

REDS FULL COUNT ON THE BRUTUS-1 TIP, 24 Dec 2026 (the user's ask via A0: an accurate red count, measured): ALL 527
registered gates once each on ONE commit, 88761dc5ad6603124e130cdbaa07d5c7babbafe1 (claude/a0-brutus-1, "brutus-1
(built)"). The ref IS the train's built commit: NO build anywhere, the core as committed.

reds-fulltip-N.txt is the Nth worker's list (the workers named in the message). Every line that does not start with # is
one command, run with bash from flyDiy/, in the order given.

- Check out exactly the ref above (fetch first if the container is old); `git rev-parse HEAD` goes in meta.txt.
- Run every line, even when one is red. After every line, push the logs and summary.txt to claude/ci-results-reds-fulltip-N.
- summary.txt: one row per gate, its own GATE line (PASS / FAIL), and every FAIL row word for word. A gate with no GATE
  line is NO VERDICT with the reason (CUT, THROW, OOM, SKIP), never FAIL and never PASS.
- Killed for memory (OOM), or no GATE line: run that gate once more, alone with --jobs=1, and report both runs.
- A gate that opens a page needs its browser: don't skip it. If it can't run there, write SKIPPED-BROWSER and say so
  in STATUS.md at once.
- Run one lane only, with nothing beside it. A short a0- or reds- job may go between two lines, never beside one.
- After a container restart, go on from the last pushed line, on the same ref, and make tools/run_gates_long.js again
  (the node -e line).
- tools/run_gates_long.js is an uncommitted copy of run_gates.js whose timer is 3 h; nothing else changes. Never commit it.
- At the end, write the line "REDS FULL TIP N DONE" in summary.txt, with the counts PASS / FAIL / NO VERDICT.
- Five lists, 526 run_gates gates + DERIVED as 46 aeroplanes (one process each); ~105 gates a list, ~4.5-5 h a worker.
- The lists are the six c6ff5cd98 lists (fullbr/) with list 6's lines dealt to lists 1-5 and the build lines dropped
  (gen2.js). The gate set is identical: 527 ids at c6ff5cd98 and at 88761dc5a.

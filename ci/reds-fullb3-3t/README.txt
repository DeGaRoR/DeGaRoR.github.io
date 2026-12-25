REDS FULL COUNT ON BRUTUS-3, 25 Dec 2026 (A0: Brutus-3's first wave, the plane list in): ALL 532 registered gates once each
on ONE commit, 4ca2120cbf4b71b94dc0e3b45f92245196ed9684 (claude/a0-brutus-3). The ref is SOURCES ONLY: every list BUILDS first (testing only, never committed);
list 1 runs BUILT,COMMITHYGIENE before its build. The base side is the brutus-2 count (fullb2/) and the brutus-1 count (fulltip/).

reds-fullb3-N.txt is one list; three per worker: WORKER-1 lists 1-3, WORKER-8 lists 4-6, WORKER-9 lists 7-9, one after another.
Every line that does not start with # is one command, run with bash from flyDiy/, in the order given.

- Check out exactly the ref above (fetch first); `git rev-parse HEAD` goes in meta.txt. One tree per worker serves its three
  lists: each list builds again (cheap) and remakes tools/run_gates_long.js.
- Run every line, even when one is red. After every line, push the logs and summary.txt to claude/ci-results-reds-fullb3-N.
- summary.txt: one row per gate, its own GATE line (PASS / FAIL), and every FAIL row word for word. A gate with no GATE line
  is NO VERDICT with the reason (CUT, THROW, OOM, SKIP), never FAIL and never PASS.
- Killed for memory (OOM), or no GATE line: run that gate once more, alone with --jobs=1, and report both runs.
- A gate that opens a page needs its browser: don't skip it. If it can't run there, write SKIPPED-BROWSER and say so in
  STATUS.md at once.
- One lane only, nothing beside it. A short a0- or reds- job may go between two lines, never beside one.
- After a container restart, go on from the last pushed line of the list you were on, on the same ref, and make
  tools/run_gates_long.js again (the node -e line). Never restart a list from its top.
- tools/run_gates_long.js is an uncommitted copy of run_gates.js whose timer is 3 h; nothing else changes. Never commit it.
- At the end of each list, write "REDS FULL B3 N DONE" in its summary.txt, with the counts PASS / FAIL / NO VERDICT.
- FIRST in lists 1 / 4 / 7 (A0): JOIN + JOINPARITY / UISMOKE / GARAGEIDS and a third of DERIVED each: they have not run on the
  plane list yet. New since brutus-2: HEATNET, ZONES. DERIVED = 44 aeroplanes (the plane list's player lists, files present).
- Made by gen_b3.js REF from the brutus-2 halves (b2_*.txt); 532 run_gates ids checked, none missing, none extra.

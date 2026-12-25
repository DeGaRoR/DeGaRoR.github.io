REDS FULL COUNT ON PHYSICS-TRIAL-4, 25 Dec 2026 (A0: physics on Brutus-3): ALL registered gates once each on ONE commit,
62f3d143a52b2a117ef73012fef209ad8addbca8 (claude/physics-trial-4 = Brutus-3 2da4199fd9 + physics-trial-3 + Deform V6 c50cf8d9c9).
A test branch, never lands. SOURCES ONLY: every list BUILDS first (testing only, never committed); list 1 runs BUILT,COMMITHYGIENE
before its build. The base side is Brutus-3's own count on 4ca2120cbf (fullb3/), running beside it.

reds-fullt4-N.txt is one list. Workers, two lists each, one after the other: WORKER-10 lists 1-2, WORKER-2 lists 3-4, WORKER-5
lists 5-6, WORKER-6 lists 7-8, WORKER-3 list 9 (A0 REDS may move a list to whichever worker frees first).
Every line that does not start with # is one command, run with bash from flyDiy/, in the order given.

- Check out exactly the ref above (fetch first); `git rev-parse HEAD` goes in meta.txt.
- Run every line, even when one is red. After every line, push the logs and summary.txt to claude/ci-results-reds-fullt4-N.
- summary.txt: one row per gate, its own GATE line (PASS / FAIL), and every FAIL row word for word. A gate with no GATE line
  is NO VERDICT with the reason (CUT, THROW, OOM, SKIP), never FAIL and never PASS.
- Killed for memory (OOM), or no GATE line: run that gate once more, alone with --jobs=1, and report both runs.
- A gate that opens a page needs its browser: don't skip it. If it can't run there, write SKIPPED-BROWSER and say so in
  STATUS.md at once.
- One lane only, nothing beside it. A short a0- or reds- job may go between two lines, never beside one.
- After a container restart, go on from the last pushed line of the list you were on, on the same ref, and make
  tools/run_gates_long.js again (the node -e line). Never restart a list from its top.
- tools/run_gates_long.js is an uncommitted copy of run_gates.js whose timer is 3 h; nothing else changes. Never commit it.
- At the end of each list, write "REDS FULL T4 N DONE" in its summary.txt, with the counts PASS / FAIL / NO VERDICT.
- FIRST (A0, the must-greens): TOUR opens list 1, SIZECORE+SIZING+CERTGATES list 3, FINKEEL+DMGMEMBERS list 5; push their
  GATE lines the moment they end. DERIVED's aeroplanes are split over lists 2 / 4 / 6. DMGCERT runs on the box (A0 REDS),
  also in list order here as a node reading.
- Made by gen_t4.js REF from the brutus-2 halves (b2_*.txt); every run_gates id checked, none missing, none extra.

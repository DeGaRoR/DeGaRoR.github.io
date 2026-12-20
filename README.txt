RELEASE CANDIDATE a0-cand2 (first cut of hotfix 209), 20 Dec 2026: every registered gate, once, on ONE commit, 9e1e85e75e8f72c11dd86366d66e185f70fd410f (claude/a0-prep-next1). Ordered by A0 Integration and A0 Assist.
THE BUILD IS COMMITTED: do NOT build. BUILT and COMMITHYGIENE are on list 5.
a0-cand2-N.txt is WORKER-N's list. Every line that does not start with # is one command, run with bash from flyDiy/, in the order given. The first line checks HEAD: on WRONG HEAD stop, check out the right commit, start again. Write "HEAD <sha>, checked" into meta.txt, after every restart too.

- Run every line, also when one is red. After every line push logs + summary.txt to claude/ci-results-a0-cand2-N, files under ci/a0-cand2-N/.
- summary.txt: one row per gate = its own GATE line (PASS / FAIL); for a FAIL every FAIL row word for word. No GATE line = NO VERDICT with the reason (CUT, THROW, OOM, SKIP), never FAIL and never PASS.
- Killed for memory, or no GATE line: run that gate once more, alone, --jobs=1, and report both.
- A gate that opens a page needs its browser: do not skip it. If it cannot run there, write SKIPPED-BROWSER and say so in STATUS.md at once.
- One lane: nothing beside it. Never commit run_gates_long.js or a build.
- At the end run the red gates once on the base 6167a7873 (the live release, built as it is, HEAD checked), unless you have their full log on exactly that commit: then name it. Then write DONE on the summary's first line with the counts PASS / FAIL / NO VERDICT, and for every red gate: our rows, the base's rows, the rows that are NOT word for word on the base.

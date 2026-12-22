HOTFIX CANDIDATE a0-hp (A0's laptop-test release for the public web: Workshop look + test field, names Wingsmith Lab / Wingsmith, AEROSTEP (PHYSICS_V 11), perf-experience-1, perf-litegarage-1, perf-certpace-1, width-1 + width-1-2 + bootbar), 22 Dec 2026: every registered gate, once, on ONE commit, a295de805b3d3b7c06ebd1bcdbc61f8c80f63ae4 (claude/ready/a0-hp-test-1, build 5e2c1bb13192). Ordered by A0 Integration and A0 Assist. AHEAD of every queued job (a job already running finishes first).
THE BUILD IS COMMITTED: do NOT build. BUILT and COMMITHYGIENE are on list 5.
a0-hp-N.txt is WORKER-N's list. Every line that does not start with # is one command, run with bash from flyDiy/, in the order given. The first line checks HEAD: on WRONG HEAD stop, check out the right commit, start again. Write "HEAD <sha>, checked" into meta.txt, after every restart too.

- Run every line, also when one is red. After every line push logs + summary.txt to claude/ci-results-a0-hp-N, files under ci/a0-hp-N/.
- summary.txt: one row per gate = its own GATE line (PASS / FAIL); for a FAIL every FAIL row word for word. No GATE line = NO VERDICT with the reason (CUT, THROW, OOM, SKIP), never FAIL and never PASS.
- Killed for memory, or no GATE line: run that gate once more, alone, --jobs=1, and report both.
- A gate that opens a page needs its browser: do not skip it. If it cannot run there, write SKIPPED-BROWSER and say so in STATUS.md at once.
- One lane: nothing beside it. Never commit run_gates_long.js or a build.
- At the end run the red gates once on the base 28eb53644 (master, the live release) (the live release, built as it is, HEAD checked), unless you have their full log on exactly that commit: then name it. Then write DONE on the summary's first line with the counts PASS / FAIL / NO VERDICT, and for every red gate: our rows, the base's rows, the rows that are NOT word for word on the base.

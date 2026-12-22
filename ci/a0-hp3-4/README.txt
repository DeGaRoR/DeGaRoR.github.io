HOTFIX CANDIDATE a0-hp3 (A0's laptop-test release, third cut: hp-test gate tree + perf-aerostep-3 + a0-skis-1 + a0-slope-1 + a0-remote-gpu-2 + width-1-3 + sound-lab-1 + engrows-1 + reds-hp3-1, POD re-blessed), 22 Dec 2026: every registered gate, once, on ONE commit, 579fb232f62113cce0a2ee6207a11171e43aea23 (claude/a0-hp-test-3, build ff02daf9c9f2). Ordered by A0 Integration and A0 Assist. AHEAD of every queued job (a job already running finishes first).
THE BUILD IS COMMITTED: do NOT build. BUILT and COMMITHYGIENE are on list 5.
The list below is yours (a0-hp3-N, N as named in its JOB line). Every line that does not start with # is one command, run with bash from flyDiy/, in the order given. The first line checks HEAD: on WRONG HEAD stop, check out the right commit, start again. Write "HEAD <sha>, checked" into meta.txt, after every restart too.

- Run every line, also when one is red. After every line push logs + summary.txt to claude/ci-results-a0-hp3-N, files under ci/a0-hp3-N/.
- summary.txt: one row per gate = its own GATE line (PASS / FAIL); for a FAIL every FAIL row word for word. No GATE line = NO VERDICT with the reason (CUT, THROW, OOM, SKIP), never FAIL and never PASS.
- Killed for memory, or no GATE line: run that gate once more, alone, --jobs=1, and report both.
- A gate that opens a page needs its browser: do not skip it. If it cannot run there, write SKIPPED-BROWSER and say so in STATUS.md at once.
- One lane: nothing beside it. Never commit run_gates_long.js or a build.
- At the end run the red gates once on the base 8dec759d6 (master, the live release) (the live release, built as it is, HEAD checked), unless you have their full log on exactly that commit: then name it. Then write DONE on the summary's first line with the counts PASS / FAIL / NO VERDICT, and for every red gate: our rows, the base's rows, the rows that are NOT word for word on the base.

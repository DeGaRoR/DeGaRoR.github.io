HOTFIX CANDIDATE a0-cut4 (cut 4 on master 8dec759d6: perf-mem-1 + perf-transfree-1 + perf-wslice-1 + road-side-1 + points36-2 + afb0220-1 + rock-hitbox-2, the 21 Dec second cut that never landed), 22 Dec 2026: every registered gate, once, on ONE commit, 4320f7a86ee187261baa56f78bc0d87eb6ba392f (claude/a0-cut4, build 3c7b76023fa9). Ordered by A0 Integration and A0 Assist.
THE BUILD IS COMMITTED: do NOT build. BUILT and COMMITHYGIENE are on list 5.
The list below is yours (a0-cut4-N, N as named in its JOB line). Every line that does not start with # is one command, run with bash from flyDiy/, in the order given. The first line checks HEAD: on WRONG HEAD stop, check out the right commit, start again. Write "HEAD <sha>, checked" into meta.txt, after every restart too.

- Run every line, also when one is red. After every line push logs + summary.txt to claude/ci-results-a0-cut4-N, files under ci/a0-cut4-N/.
- summary.txt: one row per gate = its own GATE line (PASS / FAIL); for a FAIL every FAIL row word for word. No GATE line = NO VERDICT with the reason (CUT, THROW, OOM, SKIP), never FAIL and never PASS.
- Killed for memory, or no GATE line: run that gate once more, alone, --jobs=1, and report both.
- A gate that opens a page needs its browser: do not skip it. If it cannot run there, write SKIPPED-BROWSER and say so in STATUS.md at once.
- One lane: nothing beside it. Never commit run_gates_long.js or a build.
- At the end run the red gates once on the base 8dec759d6 (master, the live release) (the live release, built as it is, HEAD checked), unless you have their full log on exactly that commit: then name it. Then write DONE on the summary's first line with the counts PASS / FAIL / NO VERDICT, and for every red gate: our rows, the base's rows, the rows that are NOT word for word on the base.
- The base side: the same gates on 8dec759d6 were already run for a0-hp3 (claude/ci-results-a0-hp3-1..7 base re-runs). Name and use those when the gate is there; run the base only for the rest.
- Lists 6 and 7 are timing gates: one gate at a time per machine, nothing beside them.

- HITBOX: also run it ALONE once more, --jobs=1 (rocks & ground: twice if it goes red once).

- List 8 (added 21:40): tree-walk-1 merged on top of 4320f7a86 = 65ce3a2321689e8240975a7f9e6c701a297290a3; the tree/world gates (FRAMECOST by row vs master) plus BUILT and COMMITHYGIENE on the new tip. Lists 1-7 stay on 4320f7a86.
- a0-reds-1: the reds hotfix 7dae9881ebd10abf1110b6dc0237e037324fde8e (claude/a0-reds-h): BUILT, COMMITHYGIENE + ENGCONFIG and INSTANT on the committed build (REDS ran the rest on the worker build).

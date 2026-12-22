HOTFIX CANDIDATE a0-cut3 (cut 3 on master 8dec759d6: perf-garage-layout-1 + openfus-1 + engunits-6 + sharkmouth-1), 22 Dec 2026: every registered gate, once, on ONE commit, 1bcac9b094a611a7f434e84d58b5aa15277133da (claude/a0-cut3, build 96f62a2b669a). Ordered by A0 Integration and A0 Assist.
THE BUILD IS COMMITTED: do NOT build. BUILT and COMMITHYGIENE are on list 5.
The list below is yours (a0-cut3-N, N as named in its JOB line). Every line that does not start with # is one command, run with bash from flyDiy/, in the order given. The first line checks HEAD: on WRONG HEAD stop, check out the right commit, start again. Write "HEAD <sha>, checked" into meta.txt, after every restart too.

- Run every line, also when one is red. After every line push logs + summary.txt to claude/ci-results-a0-cut3-N, files under ci/a0-cut3-N/.
- summary.txt: one row per gate = its own GATE line (PASS / FAIL); for a FAIL every FAIL row word for word. No GATE line = NO VERDICT with the reason (CUT, THROW, OOM, SKIP), never FAIL and never PASS.
- Killed for memory, or no GATE line: run that gate once more, alone, --jobs=1, and report both.
- A gate that opens a page needs its browser: do not skip it. If it cannot run there, write SKIPPED-BROWSER and say so in STATUS.md at once.
- One lane: nothing beside it. Never commit run_gates_long.js or a build.
- At the end run the red gates once on the base 8dec759d6 (master, the live release) (the live release, built as it is, HEAD checked), unless you have their full log on exactly that commit: then name it. Then write DONE on the summary's first line with the counts PASS / FAIL / NO VERDICT, and for every red gate: our rows, the base's rows, the rows that are NOT word for word on the base.
- The base side: the same gates on 8dec759d6 were already run for a0-hp3 (claude/ci-results-a0-hp3-1..7 base re-runs). Name and use those when the gate is there; run the base only for the rest.
- Lists 6 and 7 are timing gates: one gate at a time per machine, nothing beside them.

- List 8 (added 18:00): the house-bc7 race fix merged on top of 1bcac9b09 = bc6551fe3b279e6913bb71b89ae44e8d2b154b93 (only house_tarr.js + _bc7_check.js + built files differ): the gates that read house_tarr, plus BUILT and COMMITHYGIENE, on the new tip. Lists 1-7 stay on 1bcac9b09.

HOTFIX CANDIDATE a0-sound (A0's sound note: the sound panel and the console say why the engine is silent on a page that is not secure - no AudioWorklet over plain http on a LAN address). Base: claude/ready/a0-hp-test-1 a295de805.
THE BUILD IS COMMITTED: do NOT build.
a0-sound-1.txt is the list. Every line that does not start with # is one command, run with bash from flyDiy/, in the order given. The first lines check HEAD: on WRONG HEAD stop, check out the ref named on the JOB line, and start again.
- Run every line, also when one is red. After every line push logs + summary.txt to claude/ci-results-a0-sound-1, files under ci/a0-sound-1/.
- summary.txt: one row per gate = its own GATE line (PASS / FAIL); for a FAIL every FAIL row word for word. No GATE line = NO VERDICT with the reason, never FAIL and never PASS.
- A gate that opens a page needs its browser: do not skip it; if it cannot run, write SKIPPED-BROWSER.
- At the end run any red gate once on a295de805 (the base, built as it is, HEAD checked) and once on master 28eb53644, and give the table by check name.

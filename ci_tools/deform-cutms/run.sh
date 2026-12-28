#!/bin/bash
# [CLOUD] DEFORM deform-cutms: THE CUT PASS'S COST SPLIT (A0 28 Dec), on claude/deform-ws681h-rc-2 1733560589 (this ref's parent). One diag
# core: ci_tools/deform-cutms/solver_cut.js = rc-2's 30_solver.js + timers behind globalThis.__CT (never a ready), built here; cutms.js
# flies dc3 / truex land and crash, three runs each in a row (the noise read). Node only, ~10 min. Relative figures only. Deletes nothing.
[ -f flyDiy/tools/build.js ] || { echo "run from the repo root"; exit 2; }
R=$(pwd); O=$R/ci/deform-cutms; G=$R/ci_tools/deform-cutms; mkdir -p $O $G/work; : > $O/steps.txt
echo "HEAD $(git rev-parse --short=10 HEAD) parent $(git rev-parse --short=10 HEAD~1)" >> $O/steps.txt
cd flyDiy; cp $G/solver_cut.js src/core/30_solver.js
rm -rf tools/.joincache; node tools/build.js > $O/build.txt 2>&1; RB=$?; echo "build diag rc $RB" >> $O/steps.txt; cp tools/flight_core.js $G/work/cut.js
git -C $R checkout -q -- flyDiy
# the clean sources built LAST: _load_build asserts tools/flight_core.js is fresh against src/core (a ready is sources only, its committed core stale)
rm -rf tools/.joincache; node tools/build.js > $O/build_plain.txt 2>&1; RBP=$?; echo "build plain rc $RBP" >> $O/steps.txt; [ $RBP = 0 ] || RB=$RBP
for k in 1 2 3; do FLYDIY_CORE=$G/work/cut.js timeout 1500 node --max-old-space-size=6144 $G/cutms.js >> $O/cutms.jsonl 2>> $O/cutms.err; echo "run $k rc $? $(date +%T)" >> $O/steps.txt; done
ST=DONE; [ $RB = 0 ] && [ -s $O/cutms.jsonl ] && ! grep -q '"err"' $O/cutms.jsonl || ST=FAIL
cd $R; git checkout -q -- flyDiy
{ echo "$ST deform-cutms"; cat $O/steps.txt; echo "== cutms (ms per frame; sub* ms per substep)"; cat $O/cutms.jsonl; [ -s $O/cutms.err ] && { echo "== err"; head -5 $O/cutms.err; }; } > $O/summary.txt; cat $O/summary.txt; [ $ST = DONE ]

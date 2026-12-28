#!/bin/bash
# [CLOUD] DEFORM deform-quietcut (WS-745 step 1, A0 28 Dec): when can a bent but quiet plane go back to the cheap step? This ref's parent =
# claude/deform-ws681h-rc-2 1733560589. Two cores: diag (ci_tools/deform-quietcut/solver_qc.js = rc-2's 30_solver.js + the quiet-frame
# counters and the candidate rule behind globalThis.__QC, never a ready) built FIRST, then the clean sources built LAST (plain - and
# tools/flight_core.js fresh for _load_build). quietcut.js flies 12 runs plain / diag / rule@0.5 / rule@0.25. Node only, ~40 min.
# Deletes nothing; restores flyDiy/ at the end.
[ -f flyDiy/tools/build.js ] || { echo "run from the repo root"; exit 2; }
R=$(pwd); O=$R/ci/deform-quietcut; G=$R/ci_tools/deform-quietcut; CO=$G/work; mkdir -p $O $CO; : > $O/steps.txt
echo "HEAD $(git rev-parse --short=10 HEAD) parent $(git rev-parse --short=10 HEAD~1)" >> $O/steps.txt
cd flyDiy
cp $G/solver_qc.js src/core/30_solver.js
rm -rf tools/.joincache; node tools/build.js > $O/build_diag.txt 2>&1; RB2=$?; echo "build diag rc $RB2 solver $(git hash-object src/core/30_solver.js)" >> $O/steps.txt; cp tools/flight_core.js $CO/diag.js
git -C $R checkout -q -- flyDiy
rm -rf tools/.joincache; node tools/build.js > $O/build_plain.txt 2>&1; RB1=$?; echo "build plain rc $RB1 solver $(git hash-object src/core/30_solver.js)" >> $O/steps.txt; cp tools/flight_core.js $CO/plain.js
timeout 5400 node --max-old-space-size=6144 $G/quietcut.js $CO/plain.js $CO/diag.js > $O/quietcut.jsonl 2> $O/quietcut.err; RQ=$?; echo "quietcut rc $RQ $(date +%T)" >> $O/steps.txt
ST=DONE; [ $RB1 = 0 ] && [ $RB2 = 0 ] && [ $RQ = 0 ] && [ -s $O/quietcut.jsonl ] && ! grep -q '"err"' $O/quietcut.jsonl || ST=FAIL
cd $R; git checkout -q -- flyDiy
{ echo "$ST deform-quietcut"; cat $O/steps.txt; echo "== quietcut.jsonl"; cut -c1-3000 $O/quietcut.jsonl; [ -s $O/quietcut.err ] && { echo "== err"; head -8 $O/quietcut.err; }; } > $O/summary.txt; cat $O/summary.txt; [ $ST = DONE ]

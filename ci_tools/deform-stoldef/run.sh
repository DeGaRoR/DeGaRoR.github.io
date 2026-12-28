#!/bin/bash
# [CLOUD] DEFORM deform-stoldef: da62 / twinBush, every beam and its caps, base vs new (as deform-stolwhy's two cores) on the RC 2cd9f6f185
# (this ref's parent). Node only, ~3 min. Restores flyDiy/.
[ -f flyDiy/tools/build.js ] || { echo "run from the repo root"; exit 2; }
R=$(pwd); O=$R/ci/deform-stoldef; G=$R/ci_tools/deform-stoldef; mkdir -p $O $G/work; : > $O/steps.txt
echo "HEAD $(git rev-parse --short=10 HEAD) parent $(git rev-parse --short=10 HEAD~1)" >> $O/steps.txt
cd flyDiy
rm -rf tools/.joincache; node tools/build.js > $O/build_new.txt 2>&1; R1=$?; cp tools/flight_core.js $G/work/new.js; echo "build new rc $R1" >> $O/steps.txt
git -C $R show 2447f1459d:flyDiy/src/core/61_gen_frame.js > src/core/61_gen_frame.js
rm -rf tools/.joincache; node tools/build.js > $O/build_base.txt 2>&1; R2=$?; cp tools/flight_core.js $G/work/base.js; echo "build base rc $R2" >> $O/steps.txt
git -C $R checkout -q -- flyDiy
for c in base new; do timeout 600 node --max-old-space-size=4096 $G/stoldef.js $G/work/$c.js $O/$c.json > $O/run_$c.txt 2>&1; echo "stoldef $c rc $? $(date +%T)" >> $O/steps.txt; done
node $G/cmp.js $O/base.json $O/new.json > $O/cmp.txt 2>&1
ST=DONE; [ $R1 = 0 ] && [ $R2 = 0 ] && [ -s $O/cmp.txt ] || ST=FAIL
cd $R; git checkout -q -- flyDiy
{ echo "$ST deform-stoldef"; cat $O/steps.txt; echo "== cmp"; cut -c1-4000 $O/cmp.txt; } > $O/summary.txt; cat $O/summary.txt; [ $ST = DONE ]

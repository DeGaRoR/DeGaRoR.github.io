#!/bin/bash
# [CLOUD] DEFORM deform-stolwhy: GATE STOL's five wing-engine rows on the RC 2cd9f6f185 (this ref's parent) - does MOUNT-2 fly da62 and
# twinBush differently, and only through a yield of a member it lumps? Two cores (build.js each): new = the tree as is; base = the same
# tree with 61_gen_frame.js from 2447f1459d. stolwhy.js on both (STOL's own fingerprints + its 4 s step by step, damage as built and
# off); cmp.js per card. Also writes the five rows' new fingerprints (the re-pin's values, the gate's own functions). Node only.
[ -f flyDiy/tools/build.js ] || { echo "run from the repo root"; exit 2; }
R=$(pwd); O=$R/ci/deform-stolwhy; G=$R/ci_tools/deform-stolwhy; mkdir -p $O $G/work; : > $O/steps.txt
echo "HEAD $(git rev-parse --short=10 HEAD) parent $(git rev-parse --short=10 HEAD~1)" >> $O/steps.txt
cd flyDiy
rm -rf tools/.joincache; node tools/build.js > $O/build_new.txt 2>&1; R1=$?; cp tools/flight_core.js $G/work/new.js; echo "build new rc $R1" >> $O/steps.txt
git -C $R show 2447f1459d:flyDiy/src/core/61_gen_frame.js > src/core/61_gen_frame.js
rm -rf tools/.joincache; node tools/build.js > $O/build_base.txt 2>&1; R2=$?; cp tools/flight_core.js $G/work/base.js; echo "build base rc $R2" >> $O/steps.txt
git -C $R checkout -q -- flyDiy
for c in base new; do timeout 900 node --max-old-space-size=4096 $G/stolwhy.js $G/work/$c.js $O/$c.json > $O/run_$c.txt 2>&1; echo "stolwhy $c rc $? $(date +%T)" >> $O/steps.txt; done
node $G/cmp.js $O/base.json $O/new.json > $O/cmp.txt 2>&1
node -e "const N=JSON.parse(require('fs').readFileSync(process.argv[1],'utf8'));const o={};for(const k in N)o[k]=N[k].fp;console.log(JSON.stringify(o))" $O/new.json > $O/repin_values.json 2>&1
ST=DONE; [ $R1 = 0 ] && [ $R2 = 0 ] && [ -s $O/base.json ] && [ -s $O/new.json ] && [ -s $O/cmp.txt ] || ST=FAIL
cd $R; git checkout -q -- flyDiy
{ echo "$ST deform-stolwhy"; cat $O/steps.txt; echo "== cmp"; cat $O/cmp.txt | cut -c1-700; echo "== re-pin values (new, STOL's own fpDef / fpFly / fpDraw)"; cat $O/repin_values.json; for c in base new; do grep -v '^ok ' $O/run_$c.txt | head -5; done; } > $O/summary.txt; cat $O/summary.txt; [ $ST = DONE ]
